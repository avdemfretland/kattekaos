// Spelskjermen: brettet som SVG med pikselfigurar, dra-og-slepp, animasjonar og lyd.

import { gjerTrekk, startSpel, type Spel } from '../engine/spel';
import { finnHund, opningsbreidd } from '../engine/siger';
import { naboarIRetning, rekkjevidd, trekkFraForskyving, type Akse } from '../engine/trekk';
import { RETNINGSVEKTOR, type Brikke, type Level, type Retning } from '../engine/typar';
import { uroniva } from '../engine/uhellometer';
import { el, knapp } from './dom';
import { stjernerad } from './ikon';
import { klem, smett, velAkse } from './dra';
import { figurnamn, figurtype, lagDor, lagFigur, lagFlissymbol } from './figurar';
import { lyd } from './lyd';
import { lagUhellometer } from './uhellometer';

const SVG = 'http://www.w3.org/2000/svg';
/** Storleiken på éi rute i SVG-einingar. */
export const C = 100;
/** Éin piksel i figurane: ei rute er 32 pikslar. */
export const P = C / 32;
/** Tjukna på veggen rundt brettet (7 pikslar). */
export const VEGG = 7 * P;
/** Luft rundt brettet, så hunden kan springe ut av døra. Vegg + luft = høgda på dør-figuren. */
export const LUFT = 13 * P;

const SMETT_MS = 140;
const UT_MS = 1100;
/** Det glade hoppet før hunden spring */
const JUBEL_MS = 380;
/** Kor ofte det kjem ei støvsky bak hunden når han spring */
const STOV_MS = 110;
const UHELL_MS = 1600;
const FRES_MS = 700;
const SJOKK_MS = 900;
/** Kor langt forbi hinderet (i ruter) spelaren må dra før det tel som å støyte borti */
const STOT_TERSKEL = 0.15;

export interface SpelVal {
  tilbake: () => void;
  /** Teksten på tilbakeknappane (standard: til brettvalet) */
  tilbaketekst?: { topp: string; melding: string };
  /** Gjev handlinga for «Neste»-knappen, spurt etter siger (då kan ei ny pakke vere opna) */
  neste?: () => (() => void) | undefined;
  /** Ekstra linje på siger-skjermen, til dømes om ei ny pakke er opna */
  sigertillegg?: () => string | undefined;
  /** Eit lagra spel å halde fram med i staden for å starte frå byrjinga */
  fortset?: Spel;
  /** Faktor for animasjonstider (1 = normal, høgare = saktare) */
  fart?: number;
  /** Lyd på eller av */
  lyd?: boolean;
  /** Kalla etter kvart trekk som ikkje avsluttar spelet, og ved «Start på nytt» */
  vedEndring?: (spel: Spel) => void;
  vedSiger?: (spel: Spel) => void;
  vedUhell?: (spel: Spel) => void;
}

export function svg<K extends keyof SVGElementTagNameMap>(
  namn: K,
  attr: Record<string, string | number> = {},
): SVGElementTagNameMap[K] {
  const e = document.createElementNS(SVG, namn);
  for (const [k, v] of Object.entries(attr)) e.setAttribute(k, String(v));
  return e;
}

/** Retninga hunden spring ut i når han går gjennom døra. */
const UT_RETNING: Record<Level['dor']['side'], Retning> = {
  top: 'opp',
  bottom: 'ned',
  left: 'venstre',
  right: 'hogre',
};

interface Drag {
  id: string;
  g: SVGGElement;
  peikar: number;
  startX: number;
  startY: number;
  /** Skjermpikslar per rute */
  rutePx: number;
  akse: Akse | null;
  rekk: { min: number; max: number };
  forskyving: number;
  /** -1/1 når brikka blir pressa mot eit hinder i den retninga, elles 0 */
  stot: number;
  /** Katten har alt fresa i dette draget */
  fresa: boolean;
}

export function visSpel(rot: HTMLElement, level: Level, val: SpelVal): void {
  let spel: Spel = val.fortset ?? startSpel(level);
  const fart = val.fart ?? 1;
  const ms = (t: number) => Math.round(t * fart);
  const medLyd = val.lyd ?? true;
  const { b: B, h: H } = level.brett;

  let laast = false; // under siger- og uhell-animasjonane
  let drag: Drag | null = null;

  // Topplinje
  const teljar = el('div', { class: 'teljar', 'aria-live': 'polite' });
  const topp = el('header', {}, knapp(val.tilbaketekst?.topp ?? '← Brett', val.tilbake, 'tilbake'), el('h1', {}, level.namn), teljar);

  // Brettet
  const brettEl = svg('svg', {
    viewBox: `${-VEGG - LUFT} ${-VEGG - LUFT} ${B * C + 2 * (VEGG + LUFT)} ${H * C + 2 * (VEGG + LUFT)}`,
    class: 'brett',
    role: 'img',
    'aria-label': `Brett ${B} gonger ${H} ruter`,
    'shape-rendering': 'crispEdges',
  });
  teiknGolvVeggOgDor(brettEl, level);
  const damlag = svg('g', { class: 'damlag' });
  const brikkelag = svg('g');
  const utroplag = svg('g', { class: 'utroplag' });
  brettEl.append(damlag, brikkelag, utroplag);

  const malar = lagUhellometer(level);

  const botn = el(
    'div',
    { class: 'botn' },
    knapp('Start på nytt', () => {
      if (!laast && !drag) nullstill();
    }),
  );

  // Siger- og uhell-skjermen ligg over spelet
  const meldingsboks = el('div', { class: 'meldingsboks' });
  const melding = el('div', { class: 'melding', role: 'dialog', 'aria-modal': 'true' }, meldingsboks);
  melding.hidden = true;

  // Uhell: dammen som fyller skjermen og «PRØV OPPATT»-skiltet
  const uhellskjerm = el('div', { class: 'uhellskjerm' });
  uhellskjerm.hidden = true;

  rot.replaceChildren(el('main', { class: 'spel' }, topp, malar.el, brettEl, botn, melding, uhellskjerm));

  const brikkeEl = new Map<string, SVGGElement>();

  function plasser(g: SVGGElement, x: number, y: number, t = 0): void {
    g.style.transition = t ? `transform ${t}ms ease-out` : 'none';
    g.style.transform = `translate(${x * C}px, ${y * C}px)`;
  }

  function teiknBrikker(): void {
    brikkelag.replaceChildren();
    brikkeEl.clear();
    for (const p of spel.stilling) {
      const type = figurtype(p);
      const g = svg('g', { class: `brikke ${p.type === 'hund' ? 'hund' : 'katt'} ${type}`, 'data-id': p.id });
      const tittel = svg('title');
      tittel.textContent = figurnamn(type);
      const innhald = svg('g', { class: 'innhald' });
      const m = 2 * P;
      innhald.append(
        svg('rect', { class: 'base', x: m, y: m, width: p.b * C - 2 * m, height: p.h * C - 2 * m, rx: 3 * P }),
        lagFigur(type, m, m, p.b * C - 2 * m, p.h * C - 2 * m),
      );
      // Kvar katt blinkar i sin eigen takt
      g.style.setProperty('--blink-forsinking', `${(Math.random() * 6).toFixed(2)}s`);
      g.append(tittel, innhald);
      plasser(g, p.x, p.y);
      g.addEventListener('pointerdown', (e) => byrjDrag(e, p.id, g));
      brikkelag.append(g);
      brikkeEl.set(p.id, g);
    }
  }

  function oppdaterTeljar(): void {
    teljar.textContent = `Trekk: ${spel.trekk}`;
    malar.oppdater(spel.trekk);
    const hund = brikkeEl.get(finnHund(spel.stilling).id);
    if (hund) hund.dataset.uro = String(uroniva(spel.trekk, level));
  }

  // --- Fres -------------------------------------------------------------------

  /** Spel ein CSS-animasjon på brikka på nytt, og ta klassen bort att etterpå. */
  function animer(g: SVGGElement, klasse: string, varigheit: number): void {
    g.classList.remove(klasse);
    void g.getBoundingClientRect(); // start animasjonen på nytt
    g.classList.add(klasse);
    window.clearTimeout(Number(g.dataset[klasse] ?? 0));
    g.dataset[klasse] = String(window.setTimeout(() => g.classList.remove(klasse), ms(varigheit)));
  }

  /** Katten som blir flytta, fresar misnøgd. */
  function fres(id: string): void {
    const g = brikkeEl.get(id);
    if (!g) return;
    animer(g, 'fresar', FRES_MS);
    if (medLyd) lyd.fres();
  }

  /** Kattane som blir dulta borti, skvett: store auge, skrik, bust pels og utropsteikn. */
  function sjokk(idar: string[], fraHund: boolean): void {
    const kattar = idar.filter((id) => posisjon(id).type !== 'hund');
    if (kattar.length === 0) return;
    for (const id of kattar) {
      const g = brikkeEl.get(id);
      if (!g) continue;
      g.classList.remove('fresar');
      animer(g, 'sjokk', SJOKK_MS);
      utropsteikn(posisjon(id));
    }
    if (medLyd) {
      lyd.mjau();
      if (fraHund) window.setTimeout(() => lyd.gneldring(), 160);
    }
  }

  /** Tre gule utropsteikn som spretter ut i ei vifte over hovudet til katten. */
  function utropsteikn(k: Brikke): void {
    const gruppe = svg('g', { class: 'utrop' });
    // Den liggjande katten har hovudet i venstre rute; elles sit hovudet øvst på midten
    const hovudX = (k.b > k.h ? k.x + 0.5 : k.x + k.b / 2) * C;
    const hovudY = k.y * C + C * 0.15;
    const r = C * (k.b === 2 && k.h === 2 ? 0.6 : 0.42);
    [-40, 0, 40].forEach((v, i) => {
      const rad = (v * Math.PI) / 180;
      const x = hovudX + Math.sin(rad) * r;
      const y = hovudY - Math.cos(rad) * r * 0.55;
      const teikn = svg('g', { class: 'utropsteikn' });
      teikn.append(pikselbilete(UTROP, { k: '#15161a', y: '#ffd23a', l: '#fff3a8' }, x, y, ''));
      teikn.style.setProperty('--vinkel', `${v}deg`);
      teikn.style.setProperty('--forseinking', `${i * 40}ms`);
      gruppe.append(teikn);
    });
    utroplag.append(gruppe);
    window.setTimeout(() => gruppe.remove(), ms(SJOKK_MS + 120));
  }

  // --- Dra-og-slepp -----------------------------------------------------------

  function byrjDrag(e: PointerEvent, id: string, g: SVGGElement): void {
    if (!e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
    // Eit drag som framleis heng med same peikar (eller mus) har mista slepp-hendinga: rydd det bort
    if (drag && (drag.peikar === e.pointerId || e.pointerType === 'mouse')) avbrytDrag();
    if (drag || laast || spel.status !== 'spelar') return;
    e.preventDefault();
    const boks = brettEl.getBoundingClientRect();
    const vbBreidd = B * C + 2 * (VEGG + LUFT);
    drag = {
      id,
      g,
      peikar: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      rutePx: (boks.width / vbBreidd) * C,
      akse: null,
      rekk: { min: 0, max: 0 },
      forskyving: 0,
      stot: 0,
      fresa: false,
    };
    try {
      g.setPointerCapture(e.pointerId);
    } catch {
      // Ikkje alle nettlesarar kan halde fast peikaren på SVG-element; vindauget fangar hendingane uansett
    }
    g.classList.add('dreg');
    // Lytt på heile vindauget, så draget held fram og blir avslutta sjølv om peikaren
    // forlèt brikka eller nettlesaren slepp taket
    window.addEventListener('pointermove', flytt);
    window.addEventListener('pointerup', slepp);
    window.addEventListener('pointercancel', avbryt);
    window.addEventListener('blur', avbrytDrag);
  }

  function posisjon(id: string): Brikke {
    return spel.stilling.find((p) => p.id === id)!;
  }

  function flytt(e: PointerEvent): void {
    if (!drag || e.pointerId !== drag.peikar) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (!drag.akse) {
      drag.akse = velAkse(dx, dy);
      if (!drag.akse) return;
      drag.rekk = rekkjevidd(level.brett, spel.stilling, drag.id, drag.akse);
    }
    const ra = (drag.akse === 'x' ? dx : dy) / drag.rutePx;
    drag.forskyving = klem(ra, drag.rekk);

    // Katten fresar når han blir flytta (éin gong per drag)
    if (!drag.fresa && Math.abs(drag.forskyving) > 0.05 && posisjon(drag.id).type !== 'hund') {
      drag.fresa = true;
      fres(drag.id);
    }

    // Støyter brikka borti noko? Då fresar katten (éin gong per støyt)
    const stot = ra > drag.rekk.max + STOT_TERSKEL ? 1 : ra < drag.rekk.min - STOT_TERSKEL ? -1 : 0;
    if (stot !== 0 && stot !== drag.stot) {
      const retning: Retning =
        drag.akse === 'x' ? (stot > 0 ? 'hogre' : 'venstre') : stot > 0 ? 'ned' : 'opp';
      const steg = stot > 0 ? drag.rekk.max : -drag.rekk.min;
      sjokk(naboarIRetning(level.brett, spel.stilling, drag.id, retning, steg), posisjon(drag.id).type === 'hund');
    }
    drag.stot = stot;

    const p = posisjon(drag.id);
    plasser(
      drag.g,
      p.x + (drag.akse === 'x' ? drag.forskyving : 0),
      p.y + (drag.akse === 'y' ? drag.forskyving : 0),
    );
  }

  function avsluttDrag(): Drag | null {
    const d = drag;
    if (!d) return null;
    window.removeEventListener('pointermove', flytt);
    window.removeEventListener('pointerup', slepp);
    window.removeEventListener('pointercancel', avbryt);
    window.removeEventListener('blur', avbrytDrag);
    d.g.classList.remove('dreg');
    try {
      if (d.g.hasPointerCapture(d.peikar)) d.g.releasePointerCapture(d.peikar);
    } catch {
      // peikaren finst ikkje lenger
    }
    drag = null;
    return d;
  }

  function slepp(e: PointerEvent): void {
    if (!drag || e.pointerId !== drag.peikar) return;
    const d = avsluttDrag()!;
    const steg = d.akse ? smett(d.forskyving, d.rekk) : 0;
    const trekk = d.akse ? trekkFraForskyving(d.id, d.akse, steg) : null;
    if (trekk) spel = gjerTrekk(spel, trekk);
    const p = posisjon(d.id);
    plasser(d.g, p.x, p.y, ms(SMETT_MS));
    oppdaterTeljar();
    if (!trekk) return;
    if (spel.status === 'loyst') {
      val.vedSiger?.(spel);
      siger();
    } else if (spel.status === 'uhell') {
      val.vedUhell?.(spel);
      uhell();
    } else val.vedEndring?.(spel);
  }

  function avbryt(e: PointerEvent): void {
    if (!drag || e.pointerId !== drag.peikar) return;
    avbrytDrag();
  }

  /** Avsluttar draget utan trekk: brikka glir tilbake dit ho stod. */
  function avbrytDrag(): void {
    const d = avsluttDrag();
    if (!d) return;
    const p = posisjon(d.id);
    plasser(d.g, p.x, p.y, ms(SMETT_MS));
  }

  // --- Siger ------------------------------------------------------------------

  function siger(): void {
    laast = true;
    const hund = finnHund(spel.stilling);
    const g = brikkeEl.get(hund.id)!;
    const { dx, dy } = RETNINGSVEKTOR[UT_RETNING[level.dor.side]];
    const lengd = dx !== 0 ? hund.b : hund.h;
    const til = { x: hund.x + dx * (lengd + 0.6), y: hund.y + dy * (lengd + 0.6) };
    window.setTimeout(() => {
      if (medLyd) lyd.siger();
      // Først eit glad hopp på staden …
      g.dataset.uro = '0';
      g.classList.add('jubel');
      window.setTimeout(() => {
        // … så spring han ut døra, lent i fartsretninga, med støv bak seg
        g.classList.remove('jubel');
        g.classList.add('ut');
        g.style.setProperty('--ut-ms', `${ms(UT_MS)}ms`);
        g.style.setProperty('--helling', dx > 0 ? '7deg' : dx < 0 ? '-7deg' : '0deg');
        plasser(g, til.x, til.y, ms(UT_MS));
        stovsky(hund, til, dx, dy);
        window.setTimeout(visSigermelding, ms(UT_MS));
      }, ms(JUBEL_MS));
    }, ms(SMETT_MS));
  }

  /** Små støvskyer ved føtene, bak hunden, medan han spring frå `hund` til `til`. */
  function stovsky(hund: Brikke, til: { x: number; y: number }, dx: number, dy: number): void {
    const tal = Math.floor((UT_MS * 0.75) / STOV_MS);
    for (let i = 0; i < tal; i++) {
      window.setTimeout(() => {
        const t = (i * STOV_MS) / UT_MS;
        const x = hund.x + (til.x - hund.x) * t;
        const y = hund.y + (til.y - hund.y) * t;
        // Ved bakbeina: midt under hunden, flytt litt bakover i forhold til fartsretninga
        const cx = (x + hund.b / 2 - dx * 0.45 + (i % 2 ? 0.18 : -0.18) * (dy !== 0 ? 1 : 0)) * C;
        const cy = (y + hund.h - 0.12 - dy * 0.35) * C;
        const sky = pikselbilete(STOVSKY, { o: '#8f7656', w: '#fbf4e6', m: '#e3d3b4', s: '#c4ab84' }, cx, cy, 'stov');
        damlag.append(sky);
        window.setTimeout(() => sky.remove(), ms(500));
      }, ms(i * STOV_MS));
    }
  }

  function visMelding(...innhald: HTMLElement[]): void {
    meldingsboks.replaceChildren(...innhald);
    melding.hidden = false;
    meldingsboks.querySelector<HTMLButtonElement>('button.hovud')?.focus();
  }

  function visSigermelding(): void {
    const min = level.minTrekk;
    const neste = val.neste?.();
    const knappar = el('div', { class: 'knappar' }, knapp('Prøv igjen', nullstill, neste ? '' : 'hovud'));
    if (neste) knappar.append(knapp('Neste', neste, 'hovud'));
    knappar.append(knapp(val.tilbaketekst?.melding ?? 'Til brettvalet', val.tilbake));
    const tillegg = val.sigertillegg?.();
    visMelding(
      el('h2', {}, 'Hunden kom seg ut i tide!'),
      el('p', { class: 'stjerner' }, stjernerad(spel.stjerner)),
      el('p', {}, `Du brukte ${spel.trekk} trekk` + (min != null ? `. Det minste moglege er ${min}.` : '.')),
      ...(tillegg ? [el('p', { class: 'tillegg' }, tillegg)] : []),
      knappar,
    );
  }

  // --- Uhell ------------------------------------------------------------------

  function uhell(): void {
    laast = true;
    const hund = finnHund(spel.stilling);
    brikkeEl.get(hund.id)!.classList.add('flau');
    const dam = lagDam((hund.x + hund.b / 2) * C, (hund.y + hund.h) * C);
    damlag.append(dam);
    if (medLyd) lyd.uhell();
    // Etter ei lita stund veks dammen ut over heile skjermen
    window.setTimeout(() => flaum(dam), ms(UHELL_MS * 0.45));
  }

  /** Den gule dammen veks frå hunden til han dekkjer skjermen, og så kjem skiltet. */
  function flaum(dam: SVGSVGElement): void {
    const boks = dam.getBoundingClientRect();
    const cx = boks.left + boks.width / 2;
    const cy = boks.top + boks.height / 2;
    const vb = window.innerWidth;
    const vh = window.innerHeight;
    // Kor stor dammen må bli for å nå det fjernaste hjørnet
    const radius = Math.hypot(Math.max(cx, vb - cx), Math.max(cy, vh - cy));
    const start = Math.max(boks.width, 8);
    const skala = (2.2 * radius) / start;

    const stor = lagDam(0, 0, RUND_DAM);
    stor.removeAttribute('x');
    stor.removeAttribute('y');
    stor.setAttribute('class', 'flaumdam');
    stor.setAttribute('shape-rendering', 'crispEdges');
    stor.setAttribute('width', String(start));
    stor.setAttribute('height', String(start));
    stor.style.left = `${cx - start / 2}px`;
    stor.style.top = `${cy - start / 2}px`;
    stor.style.setProperty('--skala', String(skala));
    stor.style.setProperty('--flaum-ms', `${ms(1400)}ms`);

    uhellskjerm.replaceChildren(stor);
    uhellskjerm.hidden = false;
    window.setTimeout(() => {
      uhellskjerm.classList.add('full');
      visUhellskilt();
    }, ms(1400));
  }

  function visUhellskilt(): void {
    const prov = knapp('Prøv igjen', nullstill, 'hovud');
    const lys = el('div', { class: 'skiltlys', 'aria-hidden': 'true' });
    // Lamper rundt kanten: 9 øvst og nedst, 5 på kvar side
    const lampe = (l: number, t: number) => {
      const sp = el('span');
      sp.style.left = `calc(${l}% - 4px)`;
      sp.style.top = `calc(${t}% - 4px)`;
      lys.append(sp);
    };
    for (let i = 0; i < 9; i++) {
      lampe((i / 8) * 100, 0);
      lampe(100 - (i / 8) * 100, 100);
    }
    for (let i = 1; i <= 5; i++) {
      lampe(100, (i / 6) * 100);
      lampe(0, 100 - (i / 6) * 100);
    }
    uhellskjerm.append(
      el(
        'div',
        { class: 'uhellskilt', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'uhelltittel' },
        lys,
        el('h2', { id: 'uhelltittel' }, el('span', {}, 'PRØV'), el('span', {}, 'OPPATT')),
        el('p', {}, 'Hunden rakk ikkje ut. Det blei ein dam på golvet!'),
        el('div', { class: 'knappar' }, prov, knapp(val.tilbaketekst?.melding ?? 'Til brettvalet', val.tilbake)),
      ),
    );
    prov.focus();
  }

  function nullstill(): void {
    spel = startSpel(level);
    val.vedEndring?.(spel);
    vis();
  }

  function vis(): void {
    laast = false;
    melding.hidden = true;
    uhellskjerm.hidden = true;
    uhellskjerm.classList.remove('full');
    uhellskjerm.replaceChildren();
    damlag.replaceChildren();
    teiknBrikker();
    oppdaterTeljar();
  }

  vis();
}

const DAM = [
  '..........yyyyyyyyyyyy..........',
  '.....yyyyyyyyyyyyyyyyyyyyyy.....',
  '..yyyyyyyyyllllyyyyyyyyyyyyyyy..',
  '.yyyyyyyyyyyyyyyyyyyyyyyyyyyyyy.',
  'yyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyy',
  '.yyyyyyyyyyyyyyyyyyyyyyyyyyyyyy.',
  '...yyyyyyyyyyyyyyyyyyyyyyyyyy...',
  '.......yyyyyyyyyyyyyyyyyy.......',
];

/** Ein rund dam til flaumen som fyller skjermen. */
const RUND_DAM = [
  '.....yyyyyy.....',
  '...yyyyyyyyyy...',
  '..yyyylllyyyyy..',
  '.yyyllyyyyyyyyy.',
  '.yyyyyyyyyyyyyy.',
  'yyyyyyyyyyyyyyyy',
  'yyyyyyyyyyyyyyyy',
  'yyyyyyyyyyyyyyyy',
  'yyyyyyyyyyyyyyyy',
  'yyyyyyyyyyyyyyyy',
  'yyyyyyyyyyyyyyyy',
  '.yyyyyyyyyyyyyy.',
  '.yyyyyyyyyyyyyy.',
  '..yyyyyyyyyyyy..',
  '...yyyyyyyyyy...',
  '.....yyyyyy.....',
];

/** Eit lite, gult pikselutropsteikn med svart omriss. */
const UTROP = [
  'kkkk',
  'kllk',
  'kyyk',
  'kyyk',
  'kyyk',
  'kyyk',
  '.kk.',
  'kkkk',
  'kyyk',
  'kkkk',
];

/** Ei lita støvsky når hunden spring. */
const STOVSKY = [
  '...oooo.....',
  '..owwwwo.oo.',
  '.owwwwwwowwo',
  'owwmmwwwwwmo',
  'ommmmmmmmmmo',
  '.osssssssso.',
  '..oooooooo..',
];

/** Eit pikselbilete frå rader og fargar, sentrert på (cx, cy). Éin piksel = P einingar. */
function pikselbilete(
  rader: string[],
  fargar: Record<string, string>,
  cx: number,
  cy: number,
  klasse: string,
): SVGSVGElement {
  const b = rader[0]!.length;
  const d = svg('svg', {
    x: cx - (b * P) / 2,
    y: cy - (rader.length * P) / 2,
    width: b * P,
    height: rader.length * P,
    viewBox: `0 0 ${b} ${rader.length}`,
    class: klasse,
    'shape-rendering': 'crispEdges',
  });
  rader.forEach((rad, ry) => {
    let rx = 0;
    while (rx < b) {
      const f = fargar[rad[rx]!];
      if (!f) {
        rx++;
        continue;
      }
      let slutt = rx + 1;
      while (slutt < b && rad[slutt] === rad[rx]) slutt++;
      d.append(svg('rect', { x: rx, y: ry, width: slutt - rx, height: 1, fill: f }));
      rx = slutt;
    }
  });
  return d;
}

/** Ein liten gul pikseldam, sentrert vassrett på cx, med overkanten litt over y. */
function lagDam(cx: number, y: number, rader = DAM): SVGSVGElement {
  return pikselbilete(rader, { y: '#f0d84e', l: '#fff6b8' }, cx, y - 3 * P + (rader.length * P) / 2, 'dam');
}

/** Kjøkkengolv med pikselfliser, trevegg rundt og ytterdøra. */
export function teiknGolvVeggOgDor(el: SVGSVGElement, level: Level): void {
  const { b: B, h: H } = level.brett;

  const defs = svg('defs');
  defs.append(...lagFlissymbol());
  el.append(defs);

  // Veggen: mørkt tre med lys kant ytst, skugge inst og skøytar mellom plankane
  const vegg = svg('g', { class: 'vegg' });
  const full = { x: -VEGG, y: -VEGG, w: B * C + 2 * VEGG, h: H * C + 2 * VEGG };
  vegg.append(
    svg('rect', { x: full.x, y: full.y, width: full.w, height: full.h, fill: '#6b4a30' }),
    svg('rect', { x: full.x, y: full.y, width: full.w, height: P, fill: '#8d6643' }),
    svg('rect', { x: full.x, y: full.y, width: P, height: full.h, fill: '#8d6643' }),
    svg('rect', { x: full.x, y: full.y + full.h - P, width: full.w, height: P, fill: '#3e2918' }),
    svg('rect', { x: full.x + full.w - P, y: full.y, width: P, height: full.h, fill: '#3e2918' }),
  );
  const skoyt = '#4f3520';
  for (let i = 1; i < B; i++) {
    vegg.append(svg('rect', { x: i * C, y: -VEGG + P, width: P, height: VEGG - P, fill: skoyt }));
    vegg.append(svg('rect', { x: i * C, y: H * C, width: P, height: VEGG - P, fill: skoyt }));
  }
  for (let i = 1; i < H; i++) {
    vegg.append(svg('rect', { x: -VEGG + P, y: i * C, width: VEGG - P, height: P, fill: skoyt }));
    vegg.append(svg('rect', { x: B * C, y: i * C, width: VEGG - P, height: P, fill: skoyt }));
  }
  el.append(vegg);

  // Golvet, med skugge frå veggen langs øvre og venstre kant
  const golv = svg('g', { class: 'golv' });
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < B; x++) {
      golv.append(
        svg('use', { href: (x + y) % 2 ? '#flis-mork' : '#flis-lys', x: x * C, y: y * C, width: C, height: C }),
      );
    }
  }
  golv.append(
    svg('rect', { x: 0, y: 0, width: B * C, height: 2 * P, fill: 'rgb(60 35 15 / 0.22)' }),
    svg('rect', { x: 0, y: 0, width: 2 * P, height: H * C, fill: 'rgb(60 35 15 / 0.22)' }),
  );
  el.append(golv);

  // Ytterdøra. Figuren er teikna for botnsida (innsida øvst) og blir rotert for dei andre.
  const { side, forskyving } = level.dor;
  // I editoren kan hunden mangle: då blir døra laga for ein vanleg 2×2-hund
  const hund = level.brikker.find((p) => p.type === 'hund') ?? { b: 2, h: 2 };
  const breidd = opningsbreidd(level.dor, hund) * C;
  const start = forskyving * C;
  const transform = {
    bottom: `translate(${start} ${H * C})`,
    top: `translate(${start + breidd} 0) rotate(180)`,
    left: `translate(0 ${start}) rotate(90)`,
    right: `translate(${B * C} ${start + breidd}) rotate(-90)`,
  }[side];
  const dor = svg('g', { class: 'dor', transform });
  dor.append(lagDor(breidd, VEGG + LUFT));
  el.append(dor);
}
