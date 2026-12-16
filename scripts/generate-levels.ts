// Lagar kandidatar til nye level.
//
// Døme:
//   npm run generate-levels -- --brett 4x5 --tomme 2 --min 20 --max 40
//
// Val:
//   --brett BxH        brettstorleik (påkravd)
//   --tomme N          talet på tomme ruter (påkravd)
//   --min N --max N    intervall for minTrekk (påkravd)
//   --antal N          kor mange kandidatar (standard 10)
//   --forsok N         kor mange tilfeldige oppstillingar som blir prøvde (standard 3000)
//   --dor side:N       fast dør, t.d. bottom:1 (standard: tilfeldig)
//   --store N          talet på store 2×2-kattar (standard 0)
//   --hardast          vel den vanskelegaste stillinga i intervallet
//   --seed N           for å kunne gjenta ei køyring
//   --ut fil.json      kvar kandidatane blir lagra (standard kandidatar/<brett>-<tid>.json)

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import type { DorSide } from '../src/engine/typar';
import { generer, lagTilfeldig, teiknTekst, type GeneratorVal } from '../src/solver/generator';
import { lesArgument, stopp } from './felles';

const arg = lesArgument(process.argv.slice(2));
const tal = (namn: string, standard?: number): number => {
  const v = arg.get(namn);
  if (v === undefined && standard !== undefined) return standard;
  const n = Number(v);
  if (!Number.isInteger(n) || n < 0) stopp(`--${namn} må vere eit heiltal ≥ 0`);
  return n;
};

const brett = String(arg.get('brett') ?? '').match(/^(\d)x(\d)$/);
if (!brett) stopp('Bruk: npm run generate-levels -- --brett 4x5 --tomme 2 --min 20 --max 40');
const val: GeneratorVal = {
  brett: { b: Number(brett[1]), h: Number(brett[2]) },
  tomme: tal('tomme'),
  min: tal('min'),
  max: tal('max'),
  storeKattar: tal('store', 0),
  hardast: arg.has('hardast'),
};
if (val.min > val.max) stopp('--min kan ikkje vere større enn --max');
const dor = arg.get('dor');
if (typeof dor === 'string') {
  const m = dor.match(/^(top|bottom|left|right):(\d)$/);
  if (!m) stopp('--dor må vere på forma side:N, t.d. bottom:1');
  val.dor = { side: m[1] as DorSide, forskyving: Number(m[2]) };
}
const seed = tal('seed', Math.floor(Math.random() * 2 ** 31));
const antal = tal('antal', 10);
const forsok = tal('forsok', 3000);

console.log(`Lagar ${antal} kandidatar: ${val.brett.b}×${val.brett.h}, ${val.tomme} tomme, ${val.min}–${val.max} trekk (seed ${seed})`);
const t0 = performance.now();
const kandidatar = generer(val, lagTilfeldig(seed), antal, forsok, (i, funne) => {
  if (i % 100 === 0) process.stderr.write(`\r  ${i} forsøk, ${funne} funne `);
});
process.stderr.write('\n');

kandidatar.forEach((k, i) => {
  console.log(`\n#${i + 1}  ${k.minTrekk} trekk  (rom: ${k.romstorleik} stillingar)`);
  console.log(teiknTekst(k.level));
});
console.log(`\n${kandidatar.length} kandidatar på ${Math.round((performance.now() - t0) / 1000)} s.`);

if (kandidatar.length) {
  const tid = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
  const ut = typeof arg.get('ut') === 'string' ? String(arg.get('ut')) : `kandidatar/${val.brett.b}x${val.brett.h}-${tid}.json`;
  mkdirSync(dirname(ut), { recursive: true });
  writeFileSync(
    ut,
    JSON.stringify({ val, seed, kandidatar: kandidatar.map((k, i) => ({ nr: i + 1, minTrekk: k.minTrekk, level: k.level })) }, null, 1) + '\n',
  );
  console.log(`Lagra i ${ut}. Legg ein kandidat inn i ei pakke med:`);
  console.log(`  npm run legg-til-level -- --kandidat ${ut} --nr 1 --pakke <pakke-id> --namn "Namn på brettet"`);
}
