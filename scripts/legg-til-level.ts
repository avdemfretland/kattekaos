// Legg ein kandidat frå generate-levels inn i ei level-pakke, med namn og fast ID.
//
// Døme:
//   npm run legg-til-level -- --kandidat kandidatar/4x5-….json --nr 3 --pakke p-02 --namn "Kattunge-kaos"
//
// Finst ikkje pakka, blir ho oppretta om du gjev --pakkenamn "Namn på pakka".

import { readFileSync } from 'node:fs';
import type { Level } from '../src/engine/typar';
import { validerLevel } from '../src/engine/validering';
import { loys } from '../src/solver/loysar';
import { lesArgument, lesPakkar, skrivPakke, stopp } from './felles';

const arg = lesArgument(process.argv.slice(2));
const s = (namn: string): string => {
  const v = arg.get(namn);
  if (typeof v !== 'string' || !v.trim()) stopp(`--${namn} manglar`);
  return v.trim();
};

const fil = JSON.parse(readFileSync(s('kandidat'), 'utf8')) as { kandidatar: { nr: number; level: Level }[] };
const nr = Number(s('nr'));
const kandidat = fil.kandidatar.find((k) => k.nr === nr);
if (!kandidat) stopp(`Fann ikkje kandidat nr. ${nr}`);

const pakkar = lesPakkar();
const pakkeId = s('pakke');
let pf = pakkar.find((p) => p.pakke.id === pakkeId);
if (!pf) {
  const pakkenamn = arg.get('pakkenamn');
  if (typeof pakkenamn !== 'string') stopp(`Fann ikkje pakka «${pakkeId}». Gje --pakkenamn for å opprette ho.`);
  const nummer = String(pakkar.length + 1).padStart(2, '0');
  pf = { fil: `pakke-${nummer}.json`, pakke: { id: pakkeId, namn: pakkenamn, level: [] } };
}

// Neste ledige ID l-NNN over alle pakkar
const brukte = new Set(pakkar.flatMap((p) => p.pakke.level.map((l) => l.id)));
let n = 1;
while (brukte.has(`l-${String(n).padStart(3, '0')}`)) n++;
const id = typeof arg.get('id') === 'string' ? String(arg.get('id')) : `l-${String(n).padStart(3, '0')}`;
if (brukte.has(id)) stopp(`ID-en ${id} er alt i bruk`);

const level: Level = { ...kandidat.level, id, namn: s('namn'), uhellometerKapasitet: null };
const feil = validerLevel(level);
if (feil.length) stopp(`Ugyldig level:\n  ${feil.join('\n  ')}`);
const l = loys(level);
if (l.status !== 'loyst') stopp(`Løysaren svarte «${l.status}»`);
level.minTrekk = l.minTrekk;

pf.pakke.level.push(level);
skrivPakke(pf.fil, pf.pakke);
console.log(`La «${level.namn}» (${id}, ${l.minTrekk} trekk) til i ${pf.fil} som nr. ${pf.pakke.level.length}.`);
if (pf.pakke.level.length > 10) console.warn(`Merk: pakka har no ${pf.pakke.level.length} level (venta 10).`);
