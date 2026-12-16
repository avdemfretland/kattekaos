// Reine funksjonar for å endre ein profil. Ingen lagring her; sjå db.ts.

import type { Spel } from '../engine/spel';
import { validerLevel } from '../engine/validering';
import type { Level, Stilling } from '../engine/typar';
import { migrer, ProfilFeil } from './migrering';
import { MAKS_NAMNELENGD, SCHEMA_VERSJON, type AvatarId, type MittBrett, type Profil } from './modell';

export function nyProfilId(): string {
  const tilfeldig = globalThis.crypto?.randomUUID?.() ?? Math.random().toString(16).slice(2);
  return 'p-' + tilfeldig.replace(/-/g, '').slice(0, 8);
}

export function reinskNamn(namn: string): string {
  const rein = namn.replace(/\s+/g, ' ').trim().slice(0, MAKS_NAMNELENGD);
  if (!rein) throw new ProfilFeil('Namnet kan ikkje vere tomt');
  return rein;
}

export function lagProfil(namn: string, avatar: AvatarId, id = nyProfilId(), no = new Date()): Profil {
  return {
    schemaVersion: SCHEMA_VERSJON,
    id,
    namn: reinskNamn(namn),
    avatar,
    oppretta: no.toISOString(),
    framgang: {},
    gjeldandeSpel: null,
    mineBrett: [],
    statistikk: { uhell: 0, loysteLevel: 0 },
    innstillingar: { lyd: true, animasjonsfart: 'normal' },
  };
}

export function endraProfil(p: Profil, endring: { namn?: string; avatar?: AvatarId }): Profil {
  return {
    ...p,
    namn: endring.namn !== undefined ? reinskNamn(endring.namn) : p.namn,
    avatar: endring.avatar ?? p.avatar,
  };
}

const dagsdato = (no: Date) => no.toISOString().slice(0, 10);

/**
 * Registrerer eit løyst brett. Beste resultat blir teke vare på: fleire stjerner
 * vinn, og ved like mange stjerner vinn færre trekk. Gjeldande spel blir fjerna.
 */
export function registrerSiger(p: Profil, spel: Spel, no = new Date()): Profil {
  if (spel.status !== 'loyst') throw new Error('Spelet er ikkje løyst');
  const levelId = spel.level.id;
  const forrige = p.framgang[levelId];
  const betre =
    !forrige ||
    spel.stjerner > forrige.stjerner ||
    (spel.stjerner === forrige.stjerner && spel.trekk < forrige.besteTrekk);
  const framgang = betre
    ? {
        ...p.framgang,
        [levelId]: { loyst: true, besteTrekk: spel.trekk, stjerner: spel.stjerner, dato: dagsdato(no) },
      }
    : p.framgang;
  return {
    ...p,
    framgang,
    gjeldandeSpel: null,
    statistikk: { ...p.statistikk, loysteLevel: Object.keys(framgang).length },
  };
}

/** Tel opp eitt uhell og fjernar gjeldande spel. */
export function registrerUhell(p: Profil): Profil {
  return { ...p, gjeldandeSpel: null, statistikk: { ...p.statistikk, uhell: p.statistikk.uhell + 1 } };
}

/** Lagrar stillinga i eit pågåande spel, så spelaren kan halde fram seinare. */
export function lagreGjeldandeSpel(p: Profil, spel: Spel): Profil {
  if (spel.status !== 'spelar' || spel.trekk === 0) return { ...p, gjeldandeSpel: null };
  return {
    ...p,
    gjeldandeSpel: {
      levelId: spel.level.id,
      brikker: spel.stilling.map(({ id, x, y }) => ({ id, x, y })),
      trekk: spel.trekk,
    },
  };
}

export function fjernGjeldandeSpel(p: Profil): Profil {
  return p.gjeldandeSpel ? { ...p, gjeldandeSpel: null } : p;
}

/**
 * Byggjer stillinga frå eit lagra spel. Gjev null om det lagra ikkje passar til
 * levelet lenger (til dømes om levelet er endra sidan).
 */
export function lagraStilling(p: Profil, level: Level): Stilling | null {
  const g = p.gjeldandeSpel;
  if (!g || g.levelId !== level.id || g.brikker.length !== level.brikker.length) return null;
  const pos = new Map(g.brikker.map((b) => [b.id, b]));
  const stilling = level.brikker.map((b) => {
    const lagra = pos.get(b.id);
    return lagra ? { ...b, x: lagra.x, y: lagra.y } : null;
  });
  if (stilling.some((b) => b === null)) return null;
  const s = stilling as Level['brikker'];
  return validerLevel({ ...level, brikker: s }).length === 0 ? s : null;
}

export function settInnstillingar(p: Profil, inn: Partial<Profil['innstillingar']>): Profil {
  return { ...p, innstillingar: { ...p.innstillingar, ...inn } };
}

// --- Mine brett ------------------------------------------------------------

/** Lagrar eit eige brett: erstattar det med same id, eller legg det til først i lista. */
export function lagreMittBrett(p: Profil, brett: MittBrett, no = new Date()): Profil {
  const lagra = { ...brett, endra: no.toISOString() };
  const andre = p.mineBrett.filter((b) => b.id !== brett.id);
  return { ...p, mineBrett: [lagra, ...andre] };
}

export function slettMittBrett(p: Profil, id: string): Profil {
  return { ...p, mineBrett: p.mineBrett.filter((b) => b.id !== id) };
}

// --- Eksport og import ------------------------------------------------------

const FORMAT = 'skyvepuslespel-profil';

export function eksporterProfil(p: Profil, no = new Date()): string {
  return JSON.stringify({ format: FORMAT, eksportert: no.toISOString(), profil: p }, null, 2);
}

/** Les ei eksportfil. Kastar ProfilFeil med ei forståeleg melding om noko er gale. */
export function importerProfil(tekst: string): Profil {
  let data: unknown;
  try {
    data = JSON.parse(tekst);
  } catch {
    throw new ProfilFeil('Fila er ikkje gyldig JSON');
  }
  if (typeof data !== 'object' || data === null || (data as { format?: unknown }).format !== FORMAT) {
    throw new ProfilFeil('Fila er ikkje ein eksportert profil frå dette spelet');
  }
  return migrer((data as { profil?: unknown }).profil);
}

export function eksportfilnamn(p: Profil, no = new Date()): string {
  const namn = p.namn
    .toLowerCase()
    .replace(/[æ]/g, 'ae')
    .replace(/[ø]/g, 'o')
    .replace(/[å]/g, 'a')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `profil-${namn || 'utan-namn'}-${dagsdato(no)}.json`;
}
