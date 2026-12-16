// Framsida: ein fargerik, blinkande tittelskjerm i 90-talsstil før profilvalet.

import { el } from './dom';
import { figurnamn, lagFigur, type Figurtype } from './figurar';

const NS = 'http://www.w3.org/2000/svg';
const TITTEL = 'KATTEKAOS';
const RULLETEKST =
  '★ SKYV KATTANE UNNA ★ FÅ HUNDEN UT DØRA ★ FØR DET SKJER EIT UHELL ★ BYGG DINE EIGNE BRETT ★ PASS DEG FOR SKURKEKATTEN ★ ';

/** Figurane på rad nedst på framsida: x, y og storleik i scenen (330 × 100). */
const SCENE: { type: Figurtype; x: number; y: number; b: number; h: number }[] = [
  { type: 'katt-liggjande', x: 0, y: 66, b: 64, h: 32 },
  { type: 'katt-staande', x: 70, y: 34, b: 32, h: 64 },
  { type: 'hund', x: 133, y: 34, b: 64, h: 64 },
  { type: 'katt-stor', x: 204, y: 34, b: 64, h: 64 },
  { type: 'katt-liten', x: 276, y: 66, b: 32, h: 32 },
];

function svg<K extends keyof SVGElementTagNameMap>(namn: K, attr: Record<string, string | number> = {}): SVGElementTagNameMap[K] {
  const e = document.createElementNS(NS, namn);
  for (const [k, v] of Object.entries(attr)) e.setAttribute(k, String(v));
  return e;
}

/** Vis framsida. `vidare` blir kalla når spelaren trykkjer, og framsida blir då borte. */
export function visFramside(rot: HTMLElement, vidare: () => void): void {
  // Stjernehimmel: små pikselstjerner som blinkar i kvar sin takt
  const stjerner = el('div', { class: 'fs-stjerner', 'aria-hidden': 'true' });
  for (let i = 0; i < 46; i++) {
    const s = el('span', { class: i % 5 === 0 ? 'fs-stjerne stor' : 'fs-stjerne' });
    s.style.left = `${(Math.random() * 100).toFixed(1)}%`;
    s.style.top = `${(Math.random() * 70).toFixed(1)}%`;
    s.style.animationDelay = `${(Math.random() * 2).toFixed(2)}s`;
    stjerner.append(s);
  }

  // Logoen: kvar bokstav hoppar for seg, i ei bølgje
  const logo = el('h1', { class: 'fs-logo', 'aria-label': 'Kattekaos' });
  [...TITTEL].forEach((c, i) => {
    const b = el('span', { class: 'fs-bokstav', 'aria-hidden': 'true' }, c);
    b.style.setProperty('--i', String(i));
    logo.append(b);
  });

  const banner = el('p', { class: 'fs-banner' }, 'Få hunden ut!');

  // Figurane: dei same SVG-figurane og animasjonane som i spelet
  const scene = svg('svg', { viewBox: '0 0 310 100', class: 'fs-scene', 'aria-hidden': 'true', 'shape-rendering': 'crispEdges' });
  const kattar: SVGGElement[] = [];
  let hund: SVGGElement | null = null;
  for (const f of SCENE) {
    const g = svg('g', { class: `brikke ${f.type === 'hund' ? 'hund' : 'katt'} ${f.type}` });
    const tittel = svg('title');
    tittel.textContent = figurnamn(f.type);
    const innhald = svg('g', { class: 'innhald' });
    innhald.append(lagFigur(f.type, f.x, f.y, f.b, f.h));
    g.style.setProperty('--blink-forsinking', `${(Math.random() * 6).toFixed(2)}s`);
    g.append(tittel, innhald);
    scene.append(g);
    if (f.type === 'hund') {
      hund = g;
      g.dataset.uro = '1'; // lograr
    } else kattar.push(g);
  }
  // Golvet under figurane
  const golv = el('div', { class: 'fs-golv', 'aria-hidden': 'true' });

  const start = el('button', { class: 'fs-start', type: 'button' }, '▶ TRYKK FOR Å STARTE');
  const rulle = el('div', { class: 'fs-rulle', 'aria-hidden': 'true' }, el('span', {}, RULLETEKST.repeat(3)));

  const side = el(
    'main',
    { class: 'framside' },
    el('div', { class: 'fs-straalar', 'aria-hidden': 'true' }),
    stjerner,
    el('div', { class: 'fs-topp' }, logo, banner),
    el('div', { class: 'fs-botn' }, el('div', { class: 'fs-figurar' }, scene, golv), start, rulle),
  );
  rot.replaceChildren(side);

  // Kaos på scena: ein tilfeldig katt skvett eller fresar, og hunden hoppar av og til
  let n = 0;
  const animer = (g: SVGGElement, klasse: string, varigheit: number) => {
    g.classList.remove(klasse);
    void g.getBoundingClientRect();
    g.classList.add(klasse);
    window.setTimeout(() => g.classList.remove(klasse), varigheit);
  };
  const kaos = window.setInterval(() => {
    n++;
    if (n % 3 === 0 && hund) animer(hund, 'jubel', 420);
    const katt = kattar[Math.floor(Math.random() * kattar.length)]!;
    if (Math.random() < 0.6) animer(katt, 'sjokk', 900);
    else animer(katt, 'fresar', 700);
  }, 1100);

  let ferdig = false;
  const gaaVidare = () => {
    if (ferdig) return;
    ferdig = true;
    window.clearInterval(kaos);
    window.removeEventListener('keydown', tast);
    side.classList.add('blits');
    window.setTimeout(vidare, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 260);
  };
  const tast = (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') {
      e.preventDefault();
      gaaVidare();
    }
  };
  side.addEventListener('click', gaaVidare);
  window.addEventListener('keydown', tast);
}
