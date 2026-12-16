// Lagar figurane i src/assets/ som pikselkunst i 90-tals-stil.
// Bruk: npm run lag-figurar
//
// Kvar figur er bygd av lag. Eit lag har former (mangekantar) som blir fylte med
// ein fargerampe, skugga med ordna dithering (lyset kjem frå øvst til venstre),
// og får eit omriss på éin piksel. Små detaljar (auge, bryn, munn) blir sette inn
// piksel for piksel med «stempel». Kvart lag blir ei <g class="…"> i SVG-fila, så
// animasjonane i appen kan flytte på hale, bein, munn osv.
//
// Ei rute er 32 × 32 pikslar.

import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

type Punkt = [number, number];

interface Rampe {
  omriss: string;
  mork: string;
  base: string;
  lys: string;
}

interface Form {
  punkt: Punkt[];
  rampe: Rampe;
  /** Indre former (bles, bryst) får ikkje eige omriss og endrar ikkje lagomrisset */
  indre?: boolean;
  /** Ingen skugging, berre basefargen */
  flat?: boolean;
}

interface Stempel {
  x: number;
  y: number;
  rader: string[];
  /** Teikn → farge. '.' er gjennomsiktig. */
  fargar: Record<string, string>;
}

interface Lag {
  klasse: string;
  former?: Form[];
  stempel?: Stempel[];
  /** Usynleg til å byrje med (vist av animasjonane) */
  skjult?: boolean;
  /** Teikn omriss rundt laget (standard: ja når laget har former) */
  omriss?: boolean;
  /**
   * Bust pels: piggar ut frå omrisset av alle synlege lag over (siluetten), som når
   * ein katt skvett. `avstand` styrer kor tett piggane står.
   */
  bust?: { farge: string; avstand?: number };
}

// Bayer 4×4 for ordna dithering
const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
].map((r) => r.map((v) => (v + 0.5) / 16));

function inni(p: Punkt[], x: number, y: number): boolean {
  let inne = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [xi, yi] = p[i]!;
    const [xj, yj] = p[j]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inne = !inne;
  }
  return inne;
}

/** Piggar ut frå siluetten: kvar `avstand`-te kantpiksel får ein pigg på 2–3 pikslar. */
function bustPiggar(silhuett: boolean[], b: number, h: number, farge: string, avstand: number, px: (string | null)[]): void {
  const fylt = (x: number, y: number) => x >= 0 && y >= 0 && x < b && y < h && silhuett[y * b + x]!;
  let n = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < b; x++) {
      if (!fylt(x, y)) continue;
      // Retninga ut: summen av vektorane til tomme naboar
      let nx = 0;
      let ny = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if ((dx || dy) && !fylt(x + dx, y + dy)) {
            nx += dx;
            ny += dy;
          }
        }
      }
      if (nx === 0 && ny === 0) continue;
      if (n++ % avstand !== 0) continue;
      const len = Math.hypot(nx, ny);
      const sx = Math.round(nx / len);
      const sy = Math.round(ny / len);
      const lengd = n % 3 === 0 ? 3 : 2;
      for (let k = 1; k <= lengd; k++) {
        const qx = x + sx * k;
        const qy = y + sy * k;
        if (qx < 0 || qy < 0 || qx >= b || qy >= h || fylt(qx, qy)) break;
        px[qy * b + qx] = farge;
      }
    }
  }
}

function lagSvg(b: number, h: number, lag: Lag[], kommentar: string): string {
  const grupper: string[] = [];
  const silhuett: boolean[] = new Array(b * h).fill(false);
  for (const l of lag) {
    const px: (string | null)[] = new Array(b * h).fill(null);
    if (l.bust) bustPiggar(silhuett, b, h, l.bust.farge, l.bust.avstand ?? 3, px);
    const omrissFarge: (string | null)[] = new Array(b * h).fill(null);
    for (const f of l.former ?? []) {
      // Midtpunkt og storleik for skugginga
      const xs = f.punkt.map((p) => p[0]);
      const ys = f.punkt.map((p) => p[1]);
      const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
      const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
      const r = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) / 2 || 1;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < b; x++) {
          if (!inni(f.punkt, x + 0.5, y + 0.5)) continue;
          let farge = f.rampe.base;
          if (!f.flat) {
            // v > 0 mot lyset (øvst til venstre), v < 0 i skuggen
            const v = (-(x + 0.5 - cx) * 0.55 - (y + 0.5 - cy) * 0.85) / r;
            const t = BAYER[y % 4]![x % 4]!;
            if (v > 0.35 + t * 0.3) farge = f.rampe.lys;
            else if (v < -0.25 - t * 0.35) farge = f.rampe.mork;
          }
          px[y * b + x] = farge;
          if (!f.indre) omrissFarge[y * b + x] = f.rampe.omriss;
        }
      }
    }
    // Omriss: tomme pikslar som grensar til laget (4-naboskap)
    if (l.omriss ?? (l.former?.length ?? 0) > 0) {
      const med = px.slice();
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < b; x++) {
          if (px[y * b + x]) continue;
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
            const nx = x + dx;
            const ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= b || ny >= h) continue;
            const o = omrissFarge[ny * b + nx];
            if (o && px[ny * b + nx]) {
              med[y * b + x] = o;
              break;
            }
          }
        }
      }
      px.splice(0, px.length, ...med);
    }
    // Synlege former blir ein del av siluetten som bust pels veks ut frå
    if (!l.skjult && l.former?.length) px.forEach((f, i) => f && (silhuett[i] = true));
    for (const s of l.stempel ?? []) {
      s.rader.forEach((rad, dy) => {
        [...rad].forEach((c, dx) => {
          const farge = s.fargar[c];
          const x = s.x + dx;
          const y = s.y + dy;
          if (farge && x >= 0 && y >= 0 && x < b && y < h) px[y * b + x] = farge;
        });
      });
    }
    // Slå saman like pikslar på same rad til éin rect
    const rektar: string[] = [];
    for (let y = 0; y < h; y++) {
      let x = 0;
      while (x < b) {
        const f = px[y * b + x];
        if (!f) {
          x++;
          continue;
        }
        let x2 = x + 1;
        while (x2 < b && px[y * b + x2] === f) x2++;
        rektar.push(`<rect x="${x}" y="${y}" width="${x2 - x}" height="1" fill="${f}"/>`);
        x = x2;
      }
    }
    if (rektar.length) {
      const skjult = l.skjult ? ' opacity="0"' : '';
      grupper.push(`  <g class="${l.klasse}"${skjult}>\n    ${rektar.join('\n    ')}\n  </g>`);
    }
  }
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${b} ${h}" shape-rendering="crispEdges">\n` +
    `  <!-- ${kommentar} Laga av scripts/lag-figurar.ts. -->\n${grupper.join('\n')}\n</svg>\n`
  );
}

// --- Fargar -------------------------------------------------------------------

const R = (omriss: string, mork: string, base: string, lys: string): Rampe => ({ omriss, mork, base, lys });

const ORANSJE = R('#4a1d0c', '#a3421a', '#d0642a', '#ee8f4a');
const ORANSJE_MORK = R('#3d170a', '#8a3514', '#b2501f', '#d0642a');
const KVIT_HUND = R('#4a1d0c', '#d8cbbd', '#f2ebe2', '#ffffff');
const TABBY = R('#25272d', '#666b76', '#8c929e', '#b0b5bf');
const MORKGRA = R('#1d1f24', '#4c515c', '#646a77', '#808795');
const SVARTKATT = R('#121317', '#33363d', '#454851', '#5d616c');
const KVIT_KATT = R('#25272d', '#bfc2ca', '#dcdee3', '#f4f5f7');
const KVITUNGE = R('#6b6578', '#d3cfdd', '#f1eff6', '#ffffff');
const KVITUNGE_MORK = R('#6b6578', '#c4bfd0', '#e2dee9', '#f1eff6');

const K = '#1a1410'; // svart for auge og nase
const KVIT = '#ffffff';
const ROSA = '#ef8ea0';
const ROSA_MORK = '#b8566b';
const RAUDMUNN = '#6e1f2e';

// --- Hunden (64 × 64) ---------------------------------------------------------

const hund = lagSvg(64, 64, [
  {
    klasse: 'hale',
    former: [
      { punkt: [[44, 54], [50, 52], [55, 47], [58, 40], [59, 33], [58, 27], [55, 24], [53, 27], [53, 34], [51, 41], [47, 46], [43, 48]], rampe: ORANSJE },
      { punkt: [[58, 30], [58, 27], [55, 24], [53, 27], [53, 31]], rampe: KVIT_HUND, indre: true },
    ],
  },
  {
    klasse: 'kropp',
    former: [
      { punkt: [[11, 61], [11, 55], [15, 50], [22, 50], [26, 55], [26, 61]], rampe: ORANSJE_MORK },
      { punkt: [[53, 61], [53, 55], [49, 50], [42, 50], [38, 55], [38, 61]], rampe: ORANSJE_MORK },
      { punkt: [[17, 60], [16, 50], [19, 41], [24, 35], [32, 33], [40, 35], [45, 41], [48, 50], [47, 60]], rampe: ORANSJE },
      { punkt: [[26, 37], [32, 35], [38, 37], [37, 46], [32, 52], [27, 46]], rampe: KVIT_HUND, indre: true },
    ],
  },
  {
    klasse: 'bein bein-v',
    former: [
      { punkt: [[23, 44], [30, 44], [30, 58], [23, 58]], rampe: ORANSJE },
      { punkt: [[22, 57], [31, 57], [31, 61], [22, 61]], rampe: KVIT_HUND },
    ],
  },
  {
    klasse: 'bein bein-h',
    former: [
      { punkt: [[34, 44], [41, 44], [41, 58], [34, 58]], rampe: ORANSJE },
      { punkt: [[33, 57], [42, 57], [42, 61], [33, 61]], rampe: KVIT_HUND },
    ],
  },
  {
    klasse: 'oyre oyre-v',
    former: [{ punkt: [[21, 9], [14, 11], [10, 17], [11, 24], [15, 26], [19, 22], [22, 15]], rampe: ORANSJE_MORK }],
  },
  {
    klasse: 'oyre oyre-h',
    former: [{ punkt: [[43, 9], [50, 11], [54, 17], [53, 24], [49, 26], [45, 22], [42, 15]], rampe: ORANSJE_MORK }],
  },
  {
    klasse: 'hovud',
    former: [
      { punkt: [[18, 15], [22, 9], [28, 6], [36, 6], [42, 9], [46, 15], [46, 22], [43, 28], [38, 32], [32, 34], [26, 32], [21, 28], [18, 22]], rampe: ORANSJE },
      { punkt: [[31, 7], [33, 7], [34, 18], [38, 23], [39, 28], [36, 32], [32, 33], [28, 32], [25, 28], [26, 23], [30, 18]], rampe: KVIT_HUND, indre: true },
    ],
    stempel: [
      // nase
      { x: 29, y: 23, rader: ['.kkkk.', 'kkkkkk', '.kkkk.'], fargar: { k: K } },
      { x: 30, y: 23, rader: ['w'], fargar: { w: '#6b5a50' } },
    ],
  },
  {
    klasse: 'auge',
    stempel: [
      { x: 23, y: 16, rader: ['.kk.', 'kkwk', 'kkkk', '.kk.'], fargar: { k: K, w: KVIT } },
      { x: 37, y: 16, rader: ['.kk.', 'kkwk', 'kkkk', '.kk.'], fargar: { k: K, w: KVIT } },
    ],
  },
  {
    klasse: 'raudme',
    skjult: true,
    stempel: [
      { x: 20, y: 22, rader: ['.pp.', 'pppp'], fargar: { p: '#ff8f8f' } },
      { x: 40, y: 22, rader: ['.pp.', 'pppp'], fargar: { p: '#ff8f8f' } },
    ],
  },
  {
    klasse: 'bryn',
    skjult: true,
    stempel: [
      { x: 21, y: 10, rader: ['....bb', '..bbbb', 'bbbb..', 'bb....'], fargar: { b: '#2a1208' } },
      { x: 37, y: 10, rader: ['bb....', 'bbbb..', '..bbbb', '....bb'], fargar: { b: '#2a1208' } },
    ],
  },
  {
    klasse: 'munn',
    stempel: [{ x: 27, y: 27, rader: ['k........k', '.kk....kk.', '...kkkk...'], fargar: { k: K } }],
  },
  {
    klasse: 'tunge',
    stempel: [{ x: 30, y: 29, rader: ['pppp', 'pqqp', 'pppp', '.pp.'], fargar: { p: ROSA, q: ROSA_MORK } }],
  },
  {
    klasse: 'sveitte',
    skjult: true,
    stempel: [{ x: 48, y: 6, rader: ['.o.', 'olo', 'lll', 'oll', '.o.'], fargar: { o: '#2f6f9c', l: '#9fdcff' } }],
  },
], 'Tollerhunden, 2×2 ruter.');

// --- Felles kattefjes ---------------------------------------------------------

/** Surt auge: tungt, flatt augelok over eit gult auge med smal pupill. */
function kattauge(x: number, y: number, gul: string, pels: string, brei = 5): Stempel[] {
  const lok = 'k'.repeat(brei);
  const midt = Math.floor(brei / 2);
  const auge = [...'y'.repeat(brei)].map((c, i) => (i === midt ? 'p' : c)).join('');
  const nedre = '.' + [...'y'.repeat(brei - 2)].map((c, i) => (i + 1 === midt ? 'p' : c)).join('') + '.';
  return [
    { x, y, rader: [lok, auge, nedre], fargar: { k: '#15161a', y: gul, p: '#15161a' } },
    // augelok som blinkar: dekkjer heile auget når animasjonen skalerer det
    { x, y: y - 1, rader: ['.' + 'l'.repeat(brei - 2) + '.'], fargar: { l: pels } },
  ];
}

function fres(x: number, y: number, brei: number): Stempel {
  const indre = brei - 2;
  return {
    x,
    y,
    rader: [
      '.' + 'k'.repeat(indre) + '.',
      'k' + 'w' + 'r'.repeat(indre - 2) + 'w' + 'k',
      'k' + 'r'.repeat(indre) + 'k',
      '.' + 'k'.repeat(indre) + '.',
    ],
    fargar: { k: '#15161a', w: KVIT, r: RAUDMUNN },
  };
}

/** Store, kvite, runde sjokkauge med bitte små pupillar. `d` er 6, 7 eller 9. */
function sjokkauge(x: number, y: number, d: 6 | 7 | 9): Stempel {
  const rader =
    d === 9
      ? ['..kkkkk..', '.kwwwwwk.', 'kwwwwwwwk', 'kwwwwwwwk', 'kwwwkwwwk', 'kwwwwwwwk', 'kwwwwwwwk', '.kwwwwwk.', '..kkkkk..']
      : d === 7
      ? ['..kkk..', '.kwwwk.', 'kwwwwwk', 'kwwkwwk', 'kwwwwwk', '.kwwwk.', '..kkk..']
      : ['.kkkk.', 'kwwwwk', 'kwwkwk', 'kwwwwk', 'kwwwwk', '.kkkk.'];
  return { x, y, rader, fargar: { k: '#15161a', w: KVIT } };
}

/** Stor, open skrikemunn: tenner øvst, raud munn og rosa tunge. */
function skrik(x: number, y: number, b: number, h: number): Stempel {
  const i = b - 2;
  const rader = ['.' + 'k'.repeat(i) + '.', 'k' + 'w'.repeat(i) + 'k'];
  for (let r = 0; r < h - 4; r++) rader.push('k' + 'r'.repeat(i) + 'k');
  rader.push('k' + (i > 2 ? 'r' + 'p'.repeat(i - 2) + 'r' : 'r'.repeat(i)) + 'k', '.' + 'k'.repeat(i) + '.');
  return { x, y, rader, fargar: { k: '#15161a', w: KVIT, r: RAUDMUNN, p: ROSA } };
}

// --- Katt som sit (32 × 64) ----------------------------------------------------

const staandeAuge = '#a6d64a';
const kattStaande = lagSvg(32, 64, [
  {
    klasse: 'hale',
    former: [{ punkt: [[22, 61], [27, 58], [30, 51], [29, 43], [26, 42], [26, 46], [27, 52], [24, 56], [20, 57]], rampe: MORKGRA }],
  },
  {
    klasse: 'kropp',
    former: [
      { punkt: [[6, 62], [5, 52], [7, 42], [10, 32], [16, 28], [22, 32], [25, 42], [27, 52], [26, 62]], rampe: MORKGRA },
      { punkt: [[13, 40], [19, 40], [21, 50], [19, 60], [13, 60], [11, 50]], rampe: KVIT_KATT, indre: true },
      { punkt: [[8, 59], [14, 59], [14, 62], [8, 62]], rampe: KVIT_KATT, indre: true },
      { punkt: [[18, 59], [24, 59], [24, 62], [18, 62]], rampe: KVIT_KATT, indre: true },
    ],
  },
  {
    klasse: 'hovud',
    former: [
      { punkt: [[4, 16], [4, 3], [11, 9], [21, 9], [28, 3], [28, 16], [28, 23], [25, 29], [19, 32], [13, 32], [7, 29], [4, 23]], rampe: MORKGRA },
      { punkt: [[12, 21], [20, 21], [22, 27], [16, 30], [10, 27]], rampe: KVIT_KATT, indre: true },
    ],
    stempel: [
      { x: 6, y: 6, rader: ['p.', 'pp', 'pp'], fargar: { p: '#c98393' } },
      { x: 24, y: 6, rader: ['.p', 'pp', 'pp'], fargar: { p: '#c98393' } },
      { x: 15, y: 21, rader: ['pp'], fargar: { p: ROSA } },
      // værhår
      { x: 2, y: 24, rader: ['lll.......................lll', '.lll.....................lll.'], fargar: { l: '#c9ccd3' } },
    ],
  },
  { klasse: 'auge', stempel: kattauge(7, 16, staandeAuge, '#646a77').concat(kattauge(20, 16, staandeAuge, '#646a77')) },
  {
    klasse: 'bryn',
    stempel: [
      { x: 6, y: 12, rader: ['kk....', '..kk..', '....kk'], fargar: { k: '#15161a' } },
      { x: 20, y: 12, rader: ['....kk', '..kk..', 'kk....'], fargar: { k: '#15161a' } },
    ],
  },
  { klasse: 'munn', stempel: [{ x: 13, y: 25, rader: ['..kk..', '.k..k.', 'k....k'], fargar: { k: '#15161a' } }] },
  { klasse: 'fresemunn', skjult: true, stempel: [fres(12, 24, 8)] },
  { klasse: 'sjokk-auge', skjult: true, stempel: [sjokkauge(6, 14, 6), sjokkauge(20, 14, 6)] },
  { klasse: 'sjokk-munn', skjult: true, stempel: [skrik(12, 23, 8, 7)] },
  { klasse: 'bust', skjult: true, bust: { farge: '#1d1f24', avstand: 3 } },
], 'Katt som sit rak og stirer, 1×2 ruter.');

// --- Katt som ligg (64 × 32) ---------------------------------------------------

const tabbyAuge = '#dbe04a';
const kattLiggjande = lagSvg(64, 32, [
  {
    klasse: 'hale',
    former: [{ punkt: [[52, 25], [58, 23], [62, 16], [61, 9], [58, 9], [58, 15], [55, 19], [50, 20]], rampe: TABBY }],
  },
  {
    klasse: 'kropp',
    former: [{ punkt: [[20, 29], [19, 20], [25, 14], [36, 12], [48, 13], [55, 18], [56, 25], [50, 29], [36, 30]], rampe: TABBY }],
    stempel: [
      { x: 31, y: 13, rader: ['dd', 'dd', '.dd', '.dd', '..dd', '..d'], fargar: { d: '#5d626c' } },
      { x: 38, y: 13, rader: ['dd', 'dd', '.dd', '.dd', '..dd', '..d'], fargar: { d: '#5d626c' } },
      { x: 45, y: 14, rader: ['dd', 'dd', '.dd', '.dd', '..d'], fargar: { d: '#5d626c' } },
    ],
  },
  {
    klasse: 'potar',
    former: [
      { punkt: [[3, 27], [15, 27], [16, 31], [3, 31]], rampe: KVIT_KATT },
      { punkt: [[14, 28], [26, 28], [26, 31], [14, 31]], rampe: KVIT_KATT },
    ],
  },
  {
    klasse: 'hovud',
    former: [
      { punkt: [[4, 13], [3, 1], [10, 6], [20, 6], [27, 1], [26, 13], [26, 20], [22, 25], [15, 26], [8, 25], [4, 20]], rampe: TABBY },
      { punkt: [[10, 17], [20, 17], [21, 23], [15, 25], [9, 23]], rampe: KVIT_KATT, indre: true },
    ],
    stempel: [
      { x: 13, y: 6, rader: ['d.d.d', 'd.d.d'], fargar: { d: '#5d626c' } },
      { x: 14, y: 17, rader: ['pp'], fargar: { p: ROSA } },
      { x: 0, y: 19, rader: ['lll.......................lll', '.lll.....................lll.'], fargar: { l: '#dfe1e6' } },
    ],
  },
  { klasse: 'auge', stempel: kattauge(6, 12, tabbyAuge, '#8c929e').concat(kattauge(18, 12, tabbyAuge, '#8c929e')) },
  {
    klasse: 'bryn',
    stempel: [
      { x: 5, y: 8, rader: ['kk....', '..kk..', '....kk'], fargar: { k: '#15161a' } },
      { x: 18, y: 8, rader: ['....kk', '..kk..', 'kk....'], fargar: { k: '#15161a' } },
    ],
  },
  { klasse: 'munn', stempel: [{ x: 12, y: 20, rader: ['..kk..', '.k..k.', 'k....k'], fargar: { k: '#15161a' } }] },
  { klasse: 'fresemunn', skjult: true, stempel: [fres(11, 19, 8)] },
  { klasse: 'sjokk-auge', skjult: true, stempel: [sjokkauge(5, 10, 6), sjokkauge(18, 10, 6)] },
  { klasse: 'sjokk-munn', skjult: true, stempel: [skrik(11, 19, 8, 6)] },
  { klasse: 'bust', skjult: true, bust: { farge: '#25272d', avstand: 3 } },
], 'Katt som ligg utstrekt, 2×1 ruter.');

// --- Kattunge (32 × 32): blid og søt, i motsetnad til dei sure vaksne kattane ---

const kattLiten = lagSvg(32, 32, [
  {
    klasse: 'kropp',
    former: [{ punkt: [[5, 15], [7, 8], [13, 4], [21, 4], [27, 8], [30, 15], [29, 23], [24, 28], [15, 29], [8, 27], [5, 21]], rampe: KVITUNGE }],
  },
  {
    klasse: 'hale',
    former: [{ punkt: [[28, 18], [30, 24], [25, 29], [14, 30], [6, 28], [8, 26], [17, 27], [24, 24], [26, 19]], rampe: KVITUNGE_MORK }],
  },
  {
    klasse: 'hovud',
    former: [{ punkt: [[2, 20], [1, 5], [6, 9], [9, 8], [14, 8], [17, 9], [22, 5], [22, 13], [23, 19], [20, 25], [12, 28], [4, 25]], rampe: KVITUNGE }],
    stempel: [
      // rosa inni øyra
      { x: 3, y: 9, rader: ['p.', 'pp'], fargar: { p: '#f4b3c2' } },
      { x: 18, y: 9, rader: ['.p', 'pp'], fargar: { p: '#f4b3c2' } },
      // raude kinn
      { x: 2, y: 20, rader: ['rrr'], fargar: { r: '#f7a8ba' } },
      { x: 17, y: 20, rader: ['rrr'], fargar: { r: '#f7a8ba' } },
      // nase
      { x: 10, y: 20, rader: ['pp'], fargar: { p: '#ee8ea2' } },
    ],
  },
  {
    // Store, blanke kawaii-auge
    klasse: 'auge',
    stempel: [
      { x: 3, y: 13, rader: ['.kkkk.', 'kwwkkk', 'kwwkkk', 'kkkkkk', 'kkkkwk', '.kkkk.'], fargar: { k: '#1f1b26', w: KVIT } },
      { x: 13, y: 13, rader: ['.kkkk.', 'kwwkkk', 'kwwkkk', 'kkkkkk', 'kkkkwk', '.kkkk.'], fargar: { k: '#1f1b26', w: KVIT } },
    ],
  },
  {
    // Forskrekka: kvite ringar rundt små pupillar når kattungen blir støytt borti
    klasse: 'auge-opne',
    skjult: true,
    stempel: [
      { x: 3, y: 13, rader: ['.kkkk.', 'kwwwwk', 'kwkkwk', 'kwkkwk', 'kwwwwk', '.kkkk.'], fargar: { k: '#1f1b26', w: KVIT } },
      { x: 13, y: 13, rader: ['.kkkk.', 'kwwwwk', 'kwkkwk', 'kwkkwk', 'kwwwwk', '.kkkk.'], fargar: { k: '#1f1b26', w: KVIT } },
    ],
  },
  // Bitteliten «:3»-munn
  { klasse: 'munn', stempel: [{ x: 8, y: 22, rader: ['k.k.k', '.k.k.'], fargar: { k: '#4a4458' } }] },
  {
    klasse: 'fresemunn',
    skjult: true,
    stempel: [{ x: 9, y: 22, rader: ['.kk.', 'krrk', '.kk.'], fargar: { k: '#4a4458', r: RAUDMUNN } }],
  },
  { klasse: 'sjokk-auge', skjult: true, stempel: [sjokkauge(2, 12, 7), sjokkauge(12, 12, 7)] },
  { klasse: 'sjokk-munn', skjult: true, stempel: [skrik(9, 22, 4, 4)] },
  { klasse: 'bust', skjult: true, bust: { farge: '#6b6578', avstand: 3 } },
], 'Kattunge, 1×1 rute. Kvit, blid og søt.');

// --- Stor katt (64 × 64) -------------------------------------------------------

const kattStor = lagSvg(64, 64, [
  {
    klasse: 'hale',
    former: [{ punkt: [[50, 61], [58, 56], [62, 46], [60, 37], [56, 37], [57, 45], [54, 52], [47, 56]], rampe: SVARTKATT }],
  },
  {
    klasse: 'kropp',
    former: [
      { punkt: [[6, 58], [4, 47], [9, 37], [19, 31], [45, 31], [55, 37], [60, 47], [58, 58], [50, 62], [14, 62]], rampe: SVARTKATT },
      { punkt: [[20, 38], [44, 38], [46, 50], [40, 60], [24, 60], [18, 50]], rampe: KVIT_KATT, indre: true },
    ],
  },
  {
    klasse: 'potar',
    former: [
      { punkt: [[15, 58], [27, 58], [27, 63], [15, 63]], rampe: KVIT_KATT },
      { punkt: [[37, 58], [49, 58], [49, 63], [37, 63]], rampe: KVIT_KATT },
    ],
  },
  {
    klasse: 'hovud',
    former: [
      { punkt: [[8, 19], [9, 3], [20, 11], [44, 11], [55, 3], [56, 19], [57, 26], [51, 33], [41, 36], [23, 36], [13, 33], [7, 26]], rampe: SVARTKATT },
      { punkt: [[22, 24], [42, 24], [44, 31], [32, 35], [20, 31]], rampe: KVIT_KATT, indre: true },
    ],
    stempel: [
      { x: 11, y: 7, rader: ['p..', 'pp.', 'ppp'], fargar: { p: '#c07d8c' } },
      { x: 50, y: 7, rader: ['..p', '.pp', 'ppp'], fargar: { p: '#c07d8c' } },
      { x: 30, y: 24, rader: ['pppp', '.pp.'], fargar: { p: ROSA } },
      { x: 4, y: 27, rader: ['wwww.................................................wwww'.slice(0, 56), '.wwww...............................................wwww.'.slice(0, 56)], fargar: { w: '#e6e7ea' } },
    ],
  },
  {
    // Smale, ondskapsfulle auge: tungt lok som skrår inn mot midten
    klasse: 'auge',
    stempel: [
      { x: 15, y: 19, rader: ['kk......', 'kkkkkkk.', '.yyykyyk', '..yykyy.'], fargar: { k: '#0b0c0e', y: '#ffb020' } },
      { x: 41, y: 19, rader: ['......kk', '.kkkkkkk', 'kyykyyy.', '.yykyy..'], fargar: { k: '#0b0c0e', y: '#ffb020' } },
    ],
  },
  {
    // Skurkebryn: tjukke inn mot nasen, smalnar ut til ein oppbøygd tupp, lys kant på oversida
    klasse: 'bryn',
    stempel: [
      { x: 11, y: 11, rader: ['g...............', 'kg..............', '.kkgg...........', '..kkkkgg........', '....kkkkkgg.....', '......kkkkkkg...', '........kkkkkkk.', '..........kkkkkk'], fargar: { k: '#0b0c0e', g: '#8a8f99' } },
      { x: 37, y: 11, rader: ['...............g', '..............gk', '...........ggkk.', '........ggkkkk..', '.....ggkkkkk....', '...gkkkkkk......', '.kkkkkkk........', 'kkkkkk..........'], fargar: { k: '#0b0c0e', g: '#8a8f99' } },
    ],
  },
  {
    // Skurkebart med krøll i endane, teikna piksel for piksel på den kvite snuta
    klasse: 'bart',
    stempel: [{ x: 23, y: 25, rader: ['.k..............k.', 'k................k', 'k...kkkkkkkkkk...k', 'kkkkgkkkkkkkkgkkkk', '.kkkkkkk..kkkkkkk.'], fargar: { k: '#0b0c0e', g: '#6a6f7a' } }],
  },
  // Hånleg smil med hoggtenner
  { klasse: 'munn', stempel: [{ x: 28, y: 31, rader: ['........k', 'kk....kk.', '..kkkk...', '..w..w...'], fargar: { k: '#15161a', w: KVIT } }] },
  { klasse: 'fresemunn', skjult: true, stempel: [fres(27, 30, 10)] },
  { klasse: 'sjokk-auge', skjult: true, stempel: [sjokkauge(14, 14, 9), sjokkauge(41, 14, 9)] },
  { klasse: 'sjokk-munn', skjult: true, stempel: [skrik(26, 30, 12, 6)] },
  { klasse: 'bust', skjult: true, bust: { farge: '#121317', avstand: 3 } },
], 'Stor, feit skurkekatt, 2×2 ruter.');

// --- Døra (64 × 20), sett ovanfrå: innsida øvst -------------------------------

const dor = lagSvg(64, 20, [
  {
    klasse: 'ute',
    former: [{ punkt: [[0, 7], [64, 7], [64, 20], [0, 20]], rampe: R('#3f6b2a', '#6fa84f', '#86c065', '#a3d67f') }],
    omriss: false,
  },
  {
    klasse: 'dorstokk',
    former: [{ punkt: [[0, 0], [64, 0], [64, 7], [0, 7]], rampe: R('#4e3320', '#9c7444', '#b88a55', '#d1a66f'), flat: true }],
    omriss: false,
    stempel: [{ x: 0, y: 2, rader: ['d'.repeat(64), '', '', 'd'.repeat(64)], fargar: { d: '#8d6639' } }],
  },
  {
    klasse: 'dormatte',
    former: [{ punkt: [[11, 9], [53, 9], [53, 16], [11, 16]], rampe: R('#5c1f15', '#963524', '#b5452f', '#c95a42'), flat: true }],
    stempel: [{ x: 13, y: 10, rader: ['y.y.y.y.y.y.y.y.y.y.y.y.y.y.y.y.y.y.y.y', '', '', '', '', 'y.y.y.y.y.y.y.y.y.y.y.y.y.y.y.y.y.y.y.y'], fargar: { y: '#e8b26b' } }],
  },
  {
    klasse: 'dorblad',
    former: [{ punkt: [[60, 7], [63, 7], [56, 20], [53, 20]], rampe: R('#3a2414', '#6b4527', '#80552f', '#99693e'), flat: true }],
  },
], 'Ytterdøra sett ovanfrå. Øvst er innsida (kjøkkenet), nedst er ute. Brukt på botnsida; appen roterer ho.');

// --- Golvflis (32 × 32): to variantar til sjakkmønsteret ---------------------

function flis(base: string, lys: string, mork: string, fuge: string, prikk: string, kommentar: string): string {
  const prikkar: Stempel[] = [
    [6, 9], [21, 5], [13, 18], [25, 22], [8, 25], [18, 12],
  ].map(([x, y]) => ({ x: x!, y: y!, rader: ['p'], fargar: { p: prikk } }));
  return lagSvg(32, 32, [
    {
      klasse: 'flis',
      former: [{ punkt: [[0, 0], [32, 0], [32, 32], [0, 32]], rampe: R(fuge, mork, base, lys) }],
      omriss: false,
      stempel: [
        { x: 0, y: 0, rader: ['f'.repeat(32)], fargar: { f: fuge } },
        ...Array.from({ length: 31 }, (_, i) => ({ x: 0, y: i + 1, rader: ['f'], fargar: { f: fuge } })),
        { x: 1, y: 1, rader: ['l'.repeat(30)], fargar: { l: lys } },
        ...prikkar,
      ],
    },
  ], kommentar);
}

const flisLys = flis('#efe4cf', '#f8f0df', '#e1d3b8', '#c9b796', '#e2d5bc', 'Lys kjøkkenflis, 1×1 rute.');
const flisMork = flis('#d9c7a6', '#e6d6b8', '#c9b48f', '#b8a27c', '#cbb893', 'Mørk kjøkkenflis, 1×1 rute.');

// --- Ikon: stjerner, lås og avatarar ----------------------------------------

/** Lagar eit ikon frå pikselrader. Med `spegl` er radene venstre halvdel og blir spegla. */
function ikon(rader: string[], fargar: Record<string, string>, kommentar: string, spegl = true): string {
  const fulle = spegl ? rader.map((r) => r + [...r].reverse().join('')) : rader;
  const b = fulle[0]!.length;
  fulle.forEach((r, i) => {
    if (r.length !== b) throw new Error(`${kommentar}: rad ${i} har ${r.length} teikn, venta ${b}`);
  });
  return lagSvg(b, fulle.length, [{ klasse: 'ikon', stempel: [{ x: 0, y: 0, rader: fulle, fargar }] }], kommentar);
}

const STJERNE = [
  '......o',
  '.....oy',
  '.....oy',
  '....oyy',
  'oooooly',
  'oyylyyy',
  '.oyyyyy',
  '..oyyyy',
  '...oyyy',
  '...oyyy',
  '..oyydo',
  '..oydo.',
  '..ooo..',
]
const stjerne = ikon(STJERNE, { o: '#5a3410', y: '#f7c51e', l: '#fff3a0', d: '#d38c0c' }, 'Stjerne, full.');
const stjerneTom = ikon(STJERNE, { o: '#9c8b76', y: '#e9dfcf', l: '#f6f0e6', d: '#d6c8b3' }, 'Stjerne, tom.');

const las = ikon(
  ['..ooo', '.o...', 'o..oo', 'o.o..', 'o.o..', 'ooooo', 'oylyy', 'oyyyy', 'oyyyo', 'oyyyo', 'oyyyy', 'oyyyy', 'odddd', 'ooooo'],
  { o: '#3a2a1a', y: '#e8b21c', l: '#fff0a0', d: '#b07a08' },
  'Lås.',
)

const AVATARIKON: Record<string, { rader: string[]; fargar: Record<string, string>; namn: string }> = {
  rev: {
    namn: 'Rev',
    fargar: { o: '#4a1d0c', O: '#e0702a', d: '#8a3514', W: '#fff4ea', k: '#1a1410' },
    rader: ['.o......', 'oOo.....', 'oddo....', 'oddOoooo', 'oOOOOOOO', '.oOOOOOO', '.oOOkOOO', '.oOOkOOO',
      'oWWOOOOO', 'oWWWWOOO', '.oWWWWWW', '..oWWWWW', '...ooWWk', '.....ooW', '.......o', '........'],
  },
  ugle: {
    namn: 'Ugle',
    fargar: { o: '#3a2414', B: '#8a5a34', L: '#d9b98c', W: '#ffffff', Y: '#ffc21a', k: '#1a1410', b: '#e08a1a' },
    rader: ['........', '.o......', '.oBo....', '.oBBoooo', '.oBBBBBB', 'oBWWWWBB', 'oWWYYWWB', 'oWYkkYWB',
      'oWYkkYWB', 'oBWYYWBb', 'oBBWWBBb', 'oBLLLLBB', 'oBLBLLBL', '.oBLLBLB', '..oBBBBB', '...ooooo'],
  },
  ekorn: {
    namn: 'Ekorn',
    fargar: { o: '#4a2410', T: '#c46a2e', L: '#f0c89a', k: '#1a1410', w: '#ffffff' },
    rader: ['..o.....', '.oTo....', '.oTTo...', '.oTToooo', 'oTTTTTTT', 'oTTTTTTT', 'oTTkkTTT', 'oTTkkTTT',
      'oTLLTTTT', 'oLLLLTTT', '.oLLLLLL', '.oLLLLLk', '..oLLLLL', '...oLLLw', '....oooo', '........'],
  },
  bjorn: {
    namn: 'Bjørn',
    fargar: { o: '#2e1a0c', B: '#7a4a26', M: '#d8b089', k: '#1a1410' },
    rader: ['........', '.ooo....', 'oBBBo...', 'oBMBoooo', 'oBBBBBBB', '.oBBBBBB', '.oBBBBBB', '.oBBkBBB',
      '.oBBBBBB', '.oBBBBMM', '.oBBBMMM', '.oBBMMMk', '..oBMMMM', '...oBMMM', '....oooo', '........'],
  },
  hare: {
    namn: 'Hare',
    fargar: { o: '#6b6578', G: '#ece8f0', P: '#f2a6b8', k: '#1f1b26', p: '#ef8ea0' },
    rader: ['..oo....', '.oGPo...', '.oGPo...', '.oGPo...', '.oGPo...', '.oGGoooo', 'oGGGGGGG', 'oGGGGGGG',
      'oGGkkGGG', 'oGGkkGGG', 'oGPGGGGG', '.oGGGGGp', '.oGGGGGG', '..oGGGGG', '...ooooo', '........'],
  },
  frosk: {
    namn: 'Frosk',
    fargar: { o: '#1e4a12', F: '#5cb83a', D: '#3a8a26', W: '#ffffff', k: '#1a1410', p: '#f2a0a0' },
    rader: ['........', '..oooo..', '.oWWWWo.', 'oWWkkWWo', 'oWWkkWWo', 'oFWWWWFF', 'oFFFFFFF', 'oFFFFFFF',
      'oFpFFFFF', 'oFFFFFFF', 'oFoFFFFF', 'oFFooooo', '.oFFFFFF', '..oooooo', '........', '........'],
  },
  pingvin: {
    namn: 'Pingvin',
    fargar: { o: '#0c0e14', B: '#1f2330', W: '#ffffff', Y: '#f2a21a', k: '#0c0e14', p: '#f4b3c2' },
    rader: ['........', '...ooooo', '..oBBBBB', '.oBBBBBB', '.oBBBBBB', 'oBBWWWBB', 'oBWWWWWW', 'oBWkkWWW',
      'oBWkkWWW', 'oBWWWWWY', 'oBWWWWYY', 'oBWpWWWW', '.oBWWWWW', '..oBBWWW', '...ooooo', '........'],
  },
  skjelpadde: {
    namn: 'Skjelpadde',
    fargar: { o: '#1e3a12', G: '#7cc05a', S: '#9a6430', s: '#5e3c1a', k: '#1a1410' },
    rader: ['........', '....oooo', '...oGGGG', '..oGGGGG', '..oGkkGG', '..oGkkGG', '..oGGGGG', '..oGGooo',
      '..ooGGGG', '.oSSoooo', 'oSsSSsSS', 'oSSsSSsS', 'oSsSSsSS', 'oSSSSSSS', '.ooooooo', '........'],
  },
};

const mappe = resolve(process.cwd(), 'src/assets');
const filer: Record<string, string> = {
  'hund.svg': hund,
  'katt-staande.svg': kattStaande,
  'katt-liggjande.svg': kattLiggjande,
  'katt-liten.svg': kattLiten,
  'katt-stor.svg': kattStor,
  'dor.svg': dor,
  'flis-lys.svg': flisLys,
  'flis-mork.svg': flisMork,
  'stjerne.svg': stjerne,
  'stjerne-tom.svg': stjerneTom,
  'las.svg': las,
  ...Object.fromEntries(
    Object.entries(AVATARIKON).map(([id, a]) => [`avatar-${id}.svg`, ikon(a.rader, a.fargar, `Avatar: ${a.namn}.`)]),
  ),
};
for (const [namn, innhald] of Object.entries(filer)) {
  writeFileSync(resolve(mappe, namn), innhald);
  console.log(`Skreiv src/assets/${namn} (${Math.round(innhald.length / 1024)} kB)`);
}
