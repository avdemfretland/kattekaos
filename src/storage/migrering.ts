// Migrering og normalisering av lagra profilar. Alle migreringar ligg samla her.
//
// Når datamodellen endrar seg: auk SCHEMA_VERSJON i modell.ts og legg til ein
// funksjon i MIGRERINGAR som gjer om ein profil frå førre versjon til den nye.
// Til dømes: MIGRERINGAR[1] gjer versjon 1 om til versjon 2.

import {
  ANIMASJONSFARTAR,
  AVATAR_IDAR,
  MAKS_NAMNELENGD,
  SCHEMA_VERSJON,
  type AvatarId,
  type GjeldandeSpel,
  type LevelFramgang,
  type Profil,
} from './modell';

import { reinskBrett } from '../editor/utkast';

type Ukjend = Record<string, unknown>;
export type Migrering = (p: Ukjend) => Ukjend;

export const MIGRERINGAR: Readonly<Record<number, Migrering>> = {
  // 1: (p) => ({ ...p, schemaVersion: 2, nyttFelt: ... }),
};

export class ProfilFeil extends Error {}

const erObjekt = (v: unknown): v is Ukjend => typeof v === 'object' && v !== null && !Array.isArray(v);
const erIkkjeNeg = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0;

/**
 * Gjer om ein lagra eller importert profil til gjeldande versjon, og sjekkar
 * og reinskar innhaldet. Kastar ProfilFeil om dataa ikkje kan brukast.
 */
export function migrer(
  raw: unknown,
  migreringar: Readonly<Record<number, Migrering>> = MIGRERINGAR,
  malVersjon: number = SCHEMA_VERSJON,
): Profil {
  if (!erObjekt(raw)) throw new ProfilFeil('Fila inneheld ikkje ein profil');
  let p: Ukjend = raw;
  if (!erIkkjeNeg(p.schemaVersion) || p.schemaVersion < 1) {
    throw new ProfilFeil('Profilen manglar gyldig schemaVersion');
  }
  let v: number = p.schemaVersion;
  if (v > malVersjon) {
    throw new ProfilFeil('Profilen er laga med ein nyare versjon av spelet. Oppdater spelet først.');
  }
  while (v < malVersjon) {
    const m = migreringar[v];
    if (!m) throw new ProfilFeil(`Manglar migrering frå versjon ${v}`);
    p = m(p);
    if (p.schemaVersion !== v + 1) throw new ProfilFeil(`Migreringa frå versjon ${v} sette feil versjon`);
    v = v + 1;
  }
  return normaliser(p);
}

/** Sjekkar felta og fyller inn standardverdiar der noko manglar. */
function normaliser(p: Ukjend): Profil {
  if (typeof p.id !== 'string' || p.id === '') throw new ProfilFeil('Profilen manglar id');
  if (typeof p.namn !== 'string' || p.namn.trim() === '') throw new ProfilFeil('Profilen manglar namn');

  const avatar: AvatarId = AVATAR_IDAR.includes(p.avatar as AvatarId) ? (p.avatar as AvatarId) : 'rev';

  const framgang: Record<string, LevelFramgang> = {};
  if (erObjekt(p.framgang)) {
    for (const [levelId, f] of Object.entries(p.framgang)) {
      if (!erObjekt(f) || f.loyst !== true) continue;
      const stjerner = f.stjerner;
      framgang[levelId] = {
        loyst: true,
        besteTrekk: erIkkjeNeg(f.besteTrekk) ? f.besteTrekk : 0,
        stjerner: stjerner === 1 || stjerner === 2 || stjerner === 3 ? stjerner : 1,
        dato: typeof f.dato === 'string' ? f.dato : '',
      };
    }
  }

  let gjeldandeSpel: GjeldandeSpel | null = null;
  const g = p.gjeldandeSpel;
  if (
    erObjekt(g) &&
    typeof g.levelId === 'string' &&
    erIkkjeNeg(g.trekk) &&
    Array.isArray(g.brikker) &&
    g.brikker.every((b) => erObjekt(b) && typeof b.id === 'string' && erIkkjeNeg(b.x) && erIkkjeNeg(b.y))
  ) {
    gjeldandeSpel = {
      levelId: g.levelId,
      trekk: g.trekk,
      brikker: (g.brikker as Ukjend[]).map((b) => ({ id: b.id as string, x: b.x as number, y: b.y as number })),
    };
  }

  const stat = erObjekt(p.statistikk) ? p.statistikk : {};
  const inn = erObjekt(p.innstillingar) ? p.innstillingar : {};

  return {
    schemaVersion: SCHEMA_VERSJON,
    id: p.id,
    namn: p.namn.trim().slice(0, MAKS_NAMNELENGD),
    avatar,
    oppretta: typeof p.oppretta === 'string' ? p.oppretta : new Date(0).toISOString(),
    framgang,
    gjeldandeSpel,
    // Brett som ikkje lenger er gyldige, blir hoppa over i staden for å øydeleggje heile profilen
    mineBrett: Array.isArray(p.mineBrett)
      ? p.mineBrett.map((b) => reinskBrett(b)).filter((b): b is Profil['mineBrett'][number] => b !== null)
      : [],
    statistikk: {
      uhell: erIkkjeNeg(stat.uhell) ? stat.uhell : 0,
      loysteLevel: Object.keys(framgang).length,
    },
    innstillingar: {
      lyd: typeof inn.lyd === 'boolean' ? inn.lyd : true,
      animasjonsfart: ANIMASJONSFARTAR.includes(inn.animasjonsfart as never)
        ? (inn.animasjonsfart as Profil['innstillingar']['animasjonsfart'])
        : 'normal',
    },
  };
}
