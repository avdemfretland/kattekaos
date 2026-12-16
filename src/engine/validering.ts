import { opningsbreidd, sidelengd } from './siger';
import { MAKS_BRETTSIDE, type Level } from './typar';

const SIDER = ['top', 'bottom', 'left', 'right'];

const erPosHeiltal = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 1;
const erIkkjeNeg = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 0;

/**
 * Sjekkar at eit level er strukturelt gyldig. Returnerer ei liste med feilmeldingar
 * (tom liste = gyldig). Sjekkar ikkje om levelet er løysbart; det gjer løysaren.
 */
export function validerLevel(level: Level): string[] {
  const feil: string[] = [];

  if (typeof level.id !== 'string' || level.id.trim() === '') feil.push('Levelet manglar id');
  if (typeof level.namn !== 'string') feil.push('Levelet manglar namn');

  const { brett, dor, brikker } = level;
  if (
    !brett ||
    !erPosHeiltal(brett.b) ||
    !erPosHeiltal(brett.h) ||
    brett.b > MAKS_BRETTSIDE ||
    brett.h > MAKS_BRETTSIDE
  ) {
    feil.push(`Brettet må vere mellom 1×1 og ${MAKS_BRETTSIDE}×${MAKS_BRETTSIDE} ruter`);
    return feil; // resten gjev ikkje meining utan gyldig brett
  }
  if (!Array.isArray(brikker)) {
    feil.push('Levelet manglar brikkeliste');
    return feil;
  }

  const idar = new Set<string>();
  const nett: (string | null)[] = new Array(brett.b * brett.h).fill(null);
  for (const p of brikker) {
    const namn = `«${p.id}»`;
    if (typeof p.id !== 'string' || p.id === '') feil.push('Ei brikke manglar id');
    else if (idar.has(p.id)) feil.push(`Brikke-id-en ${namn} er brukt fleire gonger`);
    idar.add(p.id);

    if (!erPosHeiltal(p.b) || !erPosHeiltal(p.h)) {
      feil.push(`Brikka ${namn} har ugyldig storleik`);
      continue;
    }
    if (!erIkkjeNeg(p.x) || !erIkkjeNeg(p.y) || p.x + p.b > brett.b || p.y + p.h > brett.h) {
      feil.push(`Brikka ${namn} ligg utanfor brettet`);
      continue;
    }
    for (let y = p.y; y < p.y + p.h; y++) {
      for (let x = p.x; x < p.x + p.b; x++) {
        const i = y * brett.b + x;
        const der = nett[i];
        if (der != null) feil.push(`Brikkene «${der}» og ${namn} overlappar i rute (${x},${y})`);
        else nett[i] = p.id;
      }
    }
  }

  const hundar = brikker.filter((p) => p.type === 'hund');
  if (hundar.length !== 1) feil.push(`Levelet må ha nøyaktig éin hund (har ${hundar.length})`);

  if (!dor || !SIDER.includes(dor.side)) {
    feil.push('Døra må ha side top, bottom, left eller right');
  } else if (!erIkkjeNeg(dor.forskyving)) {
    feil.push('Døra har ugyldig forskyving');
  } else if (hundar.length === 1) {
    const hund = hundar[0]!;
    if (dor.forskyving + opningsbreidd(dor, hund) > sidelengd(brett, dor)) {
      feil.push('Døropninga går utanfor brettkanten');
    }
  }

  if (level.minTrekk != null && !erIkkjeNeg(level.minTrekk)) {
    feil.push('minTrekk må vere eit heiltal ≥ 0');
  }
  if (level.uhellometerKapasitet != null && !erPosHeiltal(level.uhellometerKapasitet)) {
    feil.push('uhellometerKapasitet må vere eit heiltal ≥ 1');
  }

  return feil;
}
