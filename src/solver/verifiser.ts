// Kontroll av level-pakkar: brukt av `npm run verify-levels`.

import type { LevelPakke } from '../engine/typar';
import { validerLevel } from '../engine/validering';
import { loys, type LoysarVal } from './loysar';

export interface LevelRapport {
  pakkeId: string;
  levelId: string;
  feil: string[];
  /** Minste tal på trekk funne av løysaren, om levelet blei løyst */
  minTrekk?: number;
  stillingarSokte?: number;
}

/**
 * Sjekkar alle level i pakkane: struktur, unike ID-ar, løysbarheit og at
 * `minTrekk` stemmer med løysaren. Returnerer éin rapport per level, pluss
 * rapportar for feil på pakkenivå (levelId tom).
 */
export function verifiserPakkar(pakkar: LevelPakke[], val: LoysarVal = {}): LevelRapport[] {
  const rapportar: LevelRapport[] = [];
  const pakkeIdar = new Map<string, number>();
  const levelIdar = new Map<string, string>();

  for (const pakke of pakkar) {
    const pakkeFeil: string[] = [];
    if (typeof pakke.id !== 'string' || pakke.id === '') pakkeFeil.push('Pakka manglar id');
    else if (pakkeIdar.has(pakke.id)) pakkeFeil.push(`Pakke-id-en «${pakke.id}» er brukt fleire gonger`);
    pakkeIdar.set(pakke.id, 1);
    if (!Array.isArray(pakke.level)) pakkeFeil.push('Pakka manglar levelliste');
    if (pakkeFeil.length) rapportar.push({ pakkeId: pakke.id, levelId: '', feil: pakkeFeil });
    if (!Array.isArray(pakke.level)) continue;

    for (const level of pakke.level) {
      const feil = validerLevel(level);
      const r: LevelRapport = { pakkeId: pakke.id, levelId: level.id, feil };
      rapportar.push(r);

      const forrige = levelIdar.get(level.id);
      if (forrige !== undefined) {
        feil.push(`Level-id-en «${level.id}» er alt brukt i pakka «${forrige}»`);
      }
      levelIdar.set(level.id, pakke.id);

      if (level.minTrekk == null) feil.push('minTrekk manglar');
      if (validerLevel(level).length) continue; // løysaren treng eit gyldig brett

      const l = loys(level, val);
      r.stillingarSokte = l.stillingarSokte;
      if (l.status === 'uloysbar') feil.push('Ikkje løysbart');
      else if (l.status === 'for-stort') feil.push(`For stort til å sjekke (${l.stillingarSokte} stillingar)`);
      else {
        r.minTrekk = l.minTrekk;
        if (l.minTrekk === 0) feil.push('Brettet er alt løyst i startstillinga');
        if (level.minTrekk != null && level.minTrekk !== l.minTrekk) {
          feil.push(`minTrekk er ${level.minTrekk}, men løysaren fann ${l.minTrekk}`);
        }
      }
    }
  }
  return rapportar;
}
