// Køyrer løysaren på alle level i levels/*.json. Avsluttar med feilkode om noko er gale.
// Bruk: npm run verify-levels [-- --fiks]   (--fiks skriv inn minTrekk frå løysaren)

import { verifiserPakkar } from '../src/solver/verifiser';
import { lesPakkar, skrivPakke, type Pakkefil } from './felles';

const fiks = process.argv.includes('--fiks');
let pakkar: Pakkefil[] = [];
let lesefeil = 0;
try {
  pakkar = lesPakkar();
} catch (e) {
  console.error(`✗ Ei pakkefil kunne ikkje lesast: ${(e as Error).message}`);
  lesefeil++;
}

for (const { fil, pakke } of pakkar) {
  if (Array.isArray(pakke.level) && pakke.level.length !== 10) {
    console.warn(`! ${fil}: pakka har ${pakke.level.length} level (venta 10)`);
  }
}

const t0 = performance.now();
const rapportar = verifiserPakkar(pakkar.map((p) => p.pakke));
const ms = Math.round(performance.now() - t0);

let feil = lesefeil;
for (const r of rapportar) {
  const namn = r.levelId ? `${r.pakkeId}/${r.levelId}` : r.pakkeId;
  const detaljar = r.minTrekk != null ? ` (${r.minTrekk} trekk, ${r.stillingarSokte} stillingar)` : '';
  if (r.feil.length === 0) console.log(`✓ ${namn}${detaljar}`);
  else {
    feil++;
    console.error(`✗ ${namn}${detaljar}`);
    for (const f of r.feil) console.error(`    ${f}`);
  }
}

if (fiks) {
  for (const { fil, pakke } of pakkar) {
    let endra = false;
    for (const level of pakke.level ?? []) {
      const r = rapportar.find((x) => x.pakkeId === pakke.id && x.levelId === level.id);
      if (r?.minTrekk != null && level.minTrekk !== r.minTrekk) {
        level.minTrekk = r.minTrekk;
        endra = true;
      }
    }
    if (endra) {
      skrivPakke(fil, pakke);
      console.log(`Oppdaterte minTrekk i ${fil}`);
    }
  }
}

const tal = rapportar.filter((r) => r.levelId).length;
console.log(`\n${tal} level i ${pakkar.length} pakkar sjekka på ${ms} ms.`);
if (feil && !fiks) {
  console.error(`${feil} feil.`);
  process.exit(1);
}
