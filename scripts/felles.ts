// Felles hjelparar for skripta: lesing og skriving av level-pakkar.

import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { Level, LevelPakke } from '../src/engine/typar';

export const LEVELMAPPE = resolve(process.cwd(), 'levels');

export interface Pakkefil {
  fil: string;
  pakke: LevelPakke;
}

export function lesPakkar(): Pakkefil[] {
  return readdirSync(LEVELMAPPE)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((fil) => ({ fil, pakke: JSON.parse(readFileSync(join(LEVELMAPPE, fil), 'utf8')) as LevelPakke }));
}

const j = (v: unknown) => JSON.stringify(v);

/** Kompakt og lesbar JSON: éi brikke per linje. */
export function formaterLevel(l: Level, inn = '    '): string {
  const felt = [
    `"id": ${j(l.id)}`,
    `"namn": ${j(l.namn)}`,
    `"brett": ${j(l.brett)}`,
    `"dor": ${j(l.dor)}`,
    `"brikker": [\n${l.brikker.map((p) => `${inn}    ${j(p)}`).join(',\n')}\n${inn}  ]`,
    `"minTrekk": ${j(l.minTrekk ?? null)}`,
    `"uhellometerKapasitet": ${j(l.uhellometerKapasitet ?? null)}`,
  ];
  return `${inn}{\n${felt.map((f) => `${inn}  ${f}`).join(',\n')}\n${inn}}`;
}

export function formaterPakke(p: LevelPakke): string {
  return `{\n  "id": ${j(p.id)},\n  "namn": ${j(p.namn)},\n  "level": [\n${p.level.map((l) => formaterLevel(l)).join(',\n')}\n  ]\n}\n`;
}

export function skrivPakke(fil: string, pakke: LevelPakke): void {
  writeFileSync(join(LEVELMAPPE, fil), formaterPakke(pakke));
}

/** Les --namn verdi og --flagg frå kommandolinja. */
export function lesArgument(argv: string[]): Map<string, string | true> {
  const ut = new Map<string, string | true>();
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!;
    if (!a.startsWith('--')) continue;
    const neste = argv[i + 1];
    if (neste !== undefined && !neste.startsWith('--')) {
      ut.set(a.slice(2), neste);
      i++;
    } else ut.set(a.slice(2), true);
  }
  return ut;
}

export function stopp(melding: string): never {
  console.error(melding);
  process.exit(1);
}
