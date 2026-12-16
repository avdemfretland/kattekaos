// Level-editoren: byggje eigne brett, sjekke dei med løysaren, prøve dei og lagre dei.

import {
  BRIKKEMALAR,
  MIN_BRETTSIDE,
  brettfilnamn,
  eksporterBrett,
  endraStorleik,
  feilIBrett,
  fjern,
  flytt,
  harHund,
  leggTil,
  ledig,
  maksForskyving,
  medSjekk,
  settDor,
  settNamn,
  type Brikkemal,
} from '../editor/utkast';
import { MAKS_BRETTSIDE, type DorSide } from '../engine/typar';
import type { MittBrett } from '../storage/modell';
import { lagreMittBrett } from '../storage/profil';
import type { App } from './app';
import { melding, spor } from './dialog';
import { el, knapp, lastNed } from './dom';
import { figurnamn, figurtype, lagFigur } from './figurar';
import { visMineBrett } from './minebrett';
import { sjekkBrett, sjekktekst, type Sjekking } from './sjekk';
import { C, LUFT, P, VEGG, svg, teiknGolvVeggOgDor, visSpel } from './spelskjerm';

const SIDENAMN: Record<DorSide, string> = { top: 'Øvst', bottom: 'Nedst', left: 'Til venstre', right: 'Til høgre' };
/** Skjermpikslar før eit trykk blir rekna som eit drag */
const DRAGTERSKEL = 6;

/** Brettet utan felt som ikkje påverkar innhaldet, for å sjå om det er endra sidan lagring. */
/** Held fast peikaren om nettlesaren kan; vindauget fangar hendingane uansett. */
function fangPeikar(e: Element, peikar: number): void {
  try {
    e.setPointerCapture(peikar);
  } catch {
    // ikkje støtta på dette elementet
  }
}

function innhald(b: MittBrett | undefined): string {
  if (!b) return '';
  const { endra: _e, ...resten } = b;
  return JSON.stringify(resten);
}

interface Brikkedrag {
  kjelde: 'brett';
  id: string;
  peikar: number;
  startX: number;
  startY: number;
  /** Avstand frå peikaren til øvre venstre hjørne av brikka, i SVG-einingar */
  dx: number;
  dy: number;
  flytta: boolean;
}

interface Palettdrag {
  kjelde: 'palett';
  mal: Brikkemal;
  peikar: number;
  startX: number;
  startY: number;
  flytta: boolean;
  skugge: HTMLElement | null;
}

export function visEditor(app: App, start: MittBrett): void {
  let utkast = start;
  let valt: string | null = null;
  let malValt: Brikkemal | null = null;
  let sjekking: Sjekking | null = null;
  let drag: Brikkedrag | Palettdrag | null = null;

  const erLagra = () => innhald(app.profil!.mineBrett.find((b) => b.id === utkast.id)) === innhald(utkast);

  // --- Oppbygging -------------------------------------------------------------

  const namn = el('input', {
    id: 'brettnamn',
    type: 'text',
    maxlength: 30,
    value: utkast.namn,
    autocomplete: 'off',
  }) as HTMLInputElement;
  namn.addEventListener('change', () => {
    utkast = settNamn(utkast, namn.value);
    namn.value = utkast.namn;
  });

  const talval = (id: string, fra: number, til: number) => {
    const s = el('select', { id }) as HTMLSelectElement;
    for (let i = fra; i <= til; i++) s.append(el('option', { value: i }, String(i)));
    return s;
  };
  const breidd = talval('breidd', MIN_BRETTSIDE, MAKS_BRETTSIDE);
  const hogd = talval('hogd', MIN_BRETTSIDE, MAKS_BRETTSIDE);
  const dorside = el('select', { id: 'dorside' }) as HTMLSelectElement;
  for (const [k, v] of Object.entries(SIDENAMN)) dorside.append(el('option', { value: k }, v));
  const dorplass = el('select', { id: 'dorplass', 'aria-label': 'Plass langs kanten' }) as HTMLSelectElement;

  const endraStorleiken = () => {
    const for_ = utkast.brikker.length;
    endre(endraStorleik(utkast, Number(breidd.value), Number(hogd.value)));
    const borte = for_ - utkast.brikker.length;
    if (borte > 0) visHint(`${borte} ${borte === 1 ? 'brikke' : 'brikker'} fekk ikkje plass og blei fjerna.`);
  };
  breidd.addEventListener('change', endraStorleiken);
  hogd.addEventListener('change', endraStorleiken);
  dorside.addEventListener('change', () => endre(settDor(utkast, dorside.value as DorSide, utkast.dor.forskyving)));
  dorplass.addEventListener('change', () => endre(settDor(utkast, utkast.dor.side, Number(dorplass.value))));

  const palett = el('div', { class: 'palett', role: 'group', 'aria-label': 'Brikker' });
  const palettknappar = BRIKKEMALAR.map((mal) => {
    const t = figurtype(mal);
    const bilete = svg('svg', { viewBox: `0 0 ${mal.b * C} ${mal.h * C}`, 'aria-hidden': 'true' });
    bilete.append(lagFigur(t, 0, 0, mal.b * C, mal.h * C));
    bilete.style.width = `${mal.b * 2.2}rem`;
    const b = el('button', { type: 'button', class: 'palettbrikke', 'aria-pressed': 'false' });
    b.append(bilete, el('span', {}, figurnamn(t)));
    b.addEventListener('pointerdown', (e) => byrjPalettdrag(e, mal, b));
    b.addEventListener('click', (e) => {
      // Tastatur (Enter/mellomrom) gjev click utan pointerdown
      if (e.detail === 0) velMal(malValt === mal ? null : mal);
    });
    palett.append(b);
    return { mal, b };
  });

  const hint = el('p', { class: 'hint', 'aria-live': 'polite' });
  const sjekksvar = el('p', { class: 'sjekksvar', 'aria-live': 'polite' });

  const brettEl = svg('svg', {
    class: 'brett editorbrett',
    role: 'application',
    'aria-label': 'Brettet du lagar',
    'shape-rendering': 'crispEdges',
  });

  const fjernknapp = knapp('Fjern brikka', () => {
    if (valt) {
      const id = valt;
      valt = null;
      endre(fjern(utkast, id));
    }
  });
  const sjekkknapp = knapp('Sjekk', () => void sjekk());
  const provknapp = knapp('Prøv brettet', () => void prov(), 'hovud');
  const lagreknapp = knapp('Lagre', () => void lagre());
  const eksportknapp = knapp('Eksporter', () => lastNed(brettfilnamn(utkast), eksporterBrett(utkast)));

  const main = el(
    'main',
    { class: 'editor' },
    el('header', {}, knapp('← Mine brett', () => void tilbake(), 'tilbake'), el('h1', {}, 'Lag eit brett')),
    el(
      'section',
      { class: 'verktoy' },
      el('div', { class: 'felt namnefelt' }, el('label', { for: 'brettnamn' }, 'Namn'), namn),
      el('div', { class: 'felt' }, el('label', { for: 'breidd' }, 'Breidd'), breidd),
      el('div', { class: 'felt' }, el('label', { for: 'hogd' }, 'Høgd'), hogd),
      el('div', { class: 'felt' }, el('label', { for: 'dorside' }, 'Døra'), dorside, dorplass),
    ),
    palett,
    hint,
    brettEl,
    el('div', { class: 'knappar' }, fjernknapp, sjekkknapp, provknapp, lagreknapp, eksportknapp),
    sjekksvar,
  );
  app.rot.replaceChildren(main);

  const tasteFjern = (e: KeyboardEvent) => {
    if (!main.isConnected) {
      document.removeEventListener('keydown', tasteFjern);
      return;
    }
    if ((e.key === 'Delete' || e.key === 'Backspace') && valt && document.activeElement?.tagName !== 'INPUT') {
      e.preventDefault();
      fjernknapp.click();
    }
    if (e.key === 'Escape') {
      valt = null;
      velMal(null);
    }
  };
  document.addEventListener('keydown', tasteFjern);

  // --- Tilstand og teikning ---------------------------------------------------

  function endre(ny: MittBrett): void {
    if (ny === utkast) return;
    if (sjekking) {
      sjekking.avbryt();
      sjekking = null;
    }
    utkast = ny;
    if (valt && !utkast.brikker.some((p) => p.id === valt)) valt = null;
    teikn();
  }

  function velMal(mal: Brikkemal | null): void {
    malValt = mal;
    if (mal) valt = null;
    teikn();
  }

  let hintTimer = 0;
  function visHint(tekst: string): void {
    hint.textContent = tekst;
    hint.classList.add('aatvaring');
    window.clearTimeout(hintTimer);
    hintTimer = window.setTimeout(() => {
      hint.classList.remove('aatvaring');
      oppdaterHint();
    }, 2500);
  }

  function oppdaterHint(): void {
    if (hint.classList.contains('aatvaring')) return;
    const p = utkast.brikker.find((q) => q.id === valt);
    hint.textContent = malValt
      ? `Trykk på ruta der ${figurnamn(figurtype(malValt)).toLowerCase()} skal stå.`
      : p
        ? `${figurnamn(figurtype(p))} er vald. Dra for å flytte, eller fjern ho.`
        : !harHund(utkast)
          ? 'Brettet treng ein hund. Dra hunden frå paletten inn på brettet.'
          : 'Dra brikker frå paletten inn på brettet. Dra dei ut av brettet for å fjerne dei.';
  }

  const vbBreidd = () => utkast.brett.b * C + 2 * (VEGG + LUFT);

  function teikn(): void {
    const { b: B, h: H } = utkast.brett;
    breidd.value = String(B);
    hogd.value = String(H);
    dorside.value = utkast.dor.side;
    dorplass.replaceChildren();
    for (let i = 0; i <= maksForskyving(utkast, utkast.dor.side); i++) {
      dorplass.append(el('option', { value: i }, `Plass ${i + 1}`));
    }
    dorplass.value = String(utkast.dor.forskyving);

    for (const { mal, b } of palettknappar) {
      b.setAttribute('aria-pressed', String(mal === malValt));
      const opptatt = mal.type === 'hund' && harHund(utkast);
      b.disabled = opptatt;
      b.title = opptatt ? 'Brettet har alt ein hund' : '';
    }
    fjernknapp.disabled = !valt;

    brettEl.setAttribute(
      'viewBox',
      `${-VEGG - LUFT} ${-VEGG - LUFT} ${vbBreidd()} ${H * C + 2 * (VEGG + LUFT)}`,
    );
    brettEl.replaceChildren();
    teiknGolvVeggOgDor(brettEl, utkast);
    brettEl.append(dorplassar(), rutelag(), brikkelag(), svg('rect', { class: 'markor', visibility: 'hidden' }));
    brettEl.classList.toggle('plasserer', malValt !== null);

    sjekksvar.className = `sjekksvar ${utkast.sjekk}`;
    sjekksvar.textContent =
      utkast.sjekk === 'usjekka'
        ? ''
        : sjekktekst({ status: utkast.sjekk, minTrekk: utkast.minTrekk ?? null }) +
          (utkast.sjekk === 'uloysbar' ? '. Du kan lagre det som utkast, men ikkje spele det.' : '.');
    oppdaterHint();
  }

  /** Usynlege felt langs kanten: trykk for å flytte døra dit. */
  function dorplassar(): SVGGElement {
    const { b: B, h: H } = utkast.brett;
    const g = svg('g', { class: 'dorplassar', 'aria-hidden': 'true' });
    const d = VEGG + LUFT;
    const felt: [DorSide, number, number, number, number, number][] = [];
    for (let i = 0; i < B; i++) {
      felt.push(['top', i, i * C, -d, C, d], ['bottom', i, i * C, H * C, C, d]);
    }
    for (let i = 0; i < H; i++) {
      felt.push(['left', i, -d, i * C, d, C], ['right', i, B * C, i * C, d, C]);
    }
    for (const [side, i, x, y, w, h] of felt) {
      const r = svg('rect', { x, y, width: w, height: h, class: 'dorplass' });
      const t = svg('title');
      t.textContent = 'Flytt døra hit';
      r.append(t);
      r.addEventListener('click', () => endre(settDor(utkast, side, Math.min(i, maksForskyving(utkast, side)))));
      g.append(r);
    }
    return g;
  }

  /** Klikkbare ruter for å setje ut ei vald palettbrikke. */
  function rutelag(): SVGGElement {
    const g = svg('g', { class: 'ruter' });
    for (let y = 0; y < utkast.brett.h; y++) {
      for (let x = 0; x < utkast.brett.b; x++) {
        const r = svg('rect', { x: x * C, y: y * C, width: C, height: C, class: 'rute' });
        r.addEventListener('click', () => trykkRute(x, y));
        g.append(r);
      }
    }
    return g;
  }

  function brikkelag(): SVGGElement {
    const lag = svg('g');
    for (const p of utkast.brikker) {
      const t = figurtype(p);
      const g = svg('g', {
        class: `brikke ${p.type === 'hund' ? 'hund' : 'katt'} ${t}${p.id === valt ? ' valt' : ''}`,
        'data-id': p.id,
        transform: `translate(${p.x * C} ${p.y * C})`,
      });
      const tittel = svg('title');
      tittel.textContent = figurnamn(t);
      const m = 2 * P;
      g.append(
        tittel,
        svg('rect', { class: 'base', x: m, y: m, width: p.b * C - 2 * m, height: p.h * C - 2 * m, rx: 3 * P }),
        lagFigur(t, m, m, p.b * C - 2 * m, p.h * C - 2 * m),
      );
      g.addEventListener('pointerdown', (e) => byrjBrikkedrag(e, p.id, g));
      lag.append(g);
    }
    return lag;
  }

  function trykkRute(x: number, y: number): void {
    if (!malValt) {
      valt = null;
      teikn();
      return;
    }
    const mal = malValt;
    const nx = Math.min(x, utkast.brett.b - mal.b);
    const ny = Math.min(y, utkast.brett.h - mal.h);
    const resultat = leggTil(utkast, mal, nx, ny);
    if (!resultat) {
      visHint('Det er ikkje plass der.');
      return;
    }
    if (mal.type === 'hund') malValt = null;
    endre(resultat);
  }

  // --- Dra-og-slepp -----------------------------------------------------------

  function tilSvg(e: { clientX: number; clientY: number }): { x: number; y: number } {
    const m = brettEl.getScreenCTM();
    if (!m) return { x: -1e9, y: -1e9 };
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    return { x: pt.x, y: pt.y };
  }

  /** Er punktet (SVG-einingar) innanfor golvet eller veggen? Elles blir brikka fjerna. */
  function paBrettet(pt: { x: number; y: number }): boolean {
    const { b: B, h: H } = utkast.brett;
    return pt.x > -VEGG && pt.y > -VEGG && pt.x < B * C + VEGG && pt.y < H * C + VEGG;
  }

  function visMarkor(x: number, y: number, b: number, h: number, ok: boolean): void {
    const m = brettEl.querySelector<SVGRectElement>('.markor');
    if (!m) return;
    m.setAttribute('x', String(x * C + P));
    m.setAttribute('y', String(y * C + P));
    m.setAttribute('width', String(b * C - 2 * P));
    m.setAttribute('height', String(h * C - 2 * P));
    m.setAttribute('class', `markor ${ok ? 'ok' : 'feil'}`);
    m.setAttribute('visibility', 'visible');
  }

  function gøymMarkor(): void {
    brettEl.querySelector('.markor')?.setAttribute('visibility', 'hidden');
  }

  function byrjBrikkedrag(e: PointerEvent, id: string, g: SVGGElement): void {
    if (!e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
    if (drag) return;
    e.preventDefault();
    e.stopPropagation();
    const p = utkast.brikker.find((q) => q.id === id)!;
    const pt = tilSvg(e);
    drag = {
      kjelde: 'brett',
      id,
      peikar: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      dx: pt.x - p.x * C,
      dy: pt.y - p.y * C,
      flytta: false,
    };
    fangPeikar(g, e.pointerId);
    const flyttBrikke = (ev: PointerEvent) => {
      const d = drag;
      if (!d || d.kjelde !== 'brett' || ev.pointerId !== d.peikar) return;
      if (!d.flytta && Math.hypot(ev.clientX - d.startX, ev.clientY - d.startY) < DRAGTERSKEL) return;
      d.flytta = true;
      g.classList.add('dreg');
      const q = tilSvg(ev);
      g.setAttribute('transform', `translate(${q.x - d.dx} ${q.y - d.dy})`);
      const x = Math.round((q.x - d.dx) / C);
      const y = Math.round((q.y - d.dy) / C);
      const ute = !paBrettet(q);
      g.classList.toggle('fjernast', ute);
      if (ute) gøymMarkor();
      else visMarkor(x, y, p.b, p.h, ledig(utkast, x, y, p.b, p.h, id));
    };
    const slepp = (ev: PointerEvent) => {
      const d = drag;
      if (!d || d.kjelde !== 'brett' || ev.pointerId !== d.peikar) return;
      window.removeEventListener('pointermove', flyttBrikke);
      window.removeEventListener('pointerup', slepp);
      window.removeEventListener('pointercancel', slepp);
      drag = null;
      gøymMarkor();
      if (ev.type === 'pointercancel') return teikn();
      if (!d.flytta) {
        valt = valt === id ? null : id;
        malValt = null;
        return teikn();
      }
      const q = tilSvg(ev);
      if (!paBrettet(q)) {
        valt = null;
        return endre(fjern(utkast, id));
      }
      const ny = flytt(utkast, id, Math.round((q.x - d.dx) / C), Math.round((q.y - d.dy) / C));
      if (ny) {
        valt = id;
        endre(ny);
      }
      teikn();
    };
    // På heile vindauget, så draget ikkje heng seg opp om peikaren forlèt brikka
    window.addEventListener('pointermove', flyttBrikke);
    window.addEventListener('pointerup', slepp);
    window.addEventListener('pointercancel', slepp);
  }

  function byrjPalettdrag(e: PointerEvent, mal: Brikkemal, knappEl: HTMLButtonElement): void {
    if (drag || !e.isPrimary || knappEl.disabled || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault();
    drag = {
      kjelde: 'palett',
      mal,
      peikar: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      flytta: false,
      skugge: null,
    };
    fangPeikar(knappEl, e.pointerId);

    const rutePx = () => (brettEl.getBoundingClientRect().width / vbBreidd()) * C;
    const plass = (ev: PointerEvent) => {
      const q = tilSvg(ev);
      return { q, x: Math.round(q.x / C - mal.b / 2), y: Math.round(q.y / C - mal.h / 2) };
    };

    const flyttSkugge = (ev: PointerEvent) => {
      const d = drag;
      if (!d || d.kjelde !== 'palett' || ev.pointerId !== d.peikar) return;
      if (!d.flytta && Math.hypot(ev.clientX - d.startX, ev.clientY - d.startY) < DRAGTERSKEL) return;
      if (!d.flytta) {
        d.flytta = true;
        const r = rutePx();
        const bilete = svg('svg', { viewBox: `0 0 ${mal.b * C} ${mal.h * C}`, width: mal.b * r, height: mal.h * r });
        bilete.append(lagFigur(figurtype(mal), 0, 0, mal.b * C, mal.h * C));
        d.skugge = el('div', { class: 'palettskugge', 'aria-hidden': 'true' });
        d.skugge.append(bilete);
        document.body.append(d.skugge);
      }
      const s = d.skugge!;
      s.style.left = `${ev.clientX - s.offsetWidth / 2}px`;
      s.style.top = `${ev.clientY - s.offsetHeight / 2}px`;
      const { q, x, y } = plass(ev);
      if (paBrettet(q)) visMarkor(x, y, mal.b, mal.h, ledig(utkast, x, y, mal.b, mal.h));
      else gøymMarkor();
    };
    const slepp = (ev: PointerEvent) => {
      const d = drag;
      if (!d || d.kjelde !== 'palett' || ev.pointerId !== d.peikar) return;
      window.removeEventListener('pointermove', flyttSkugge);
      window.removeEventListener('pointerup', slepp);
      window.removeEventListener('pointercancel', slepp);
      d.skugge?.remove();
      drag = null;
      gøymMarkor();
      if (ev.type === 'pointercancel') return;
      if (!d.flytta) return velMal(malValt === mal ? null : mal);
      const { q, x, y } = plass(ev);
      if (!paBrettet(q)) return;
      const ny = leggTil(utkast, mal, x, y);
      if (ny) {
        malValt = null;
        endre(ny);
      } else visHint('Det er ikkje plass der.');
    };
    window.addEventListener('pointermove', flyttSkugge);
    window.addEventListener('pointerup', slepp);
    window.addEventListener('pointercancel', slepp);
  }

  // --- Sjekk, prøv, lagre -----------------------------------------------------

  /** Køyrer løysaren om brettet ikkje alt er sjekka. Gjev false om brettet har feil eller sjekken blei avbroten. */
  async function sjekk(): Promise<boolean> {
    namn.dispatchEvent(new Event('change'));
    const feil = feilIBrett(utkast);
    if (feil.length) {
      sjekksvar.className = 'sjekksvar feil';
      sjekksvar.textContent = feil.join(' ');
      return false;
    }
    if (utkast.sjekk !== 'usjekka') {
      teikn();
      return true;
    }
    const versjon = utkast;
    sjekking?.avbryt();
    const s = sjekkBrett(versjon);
    sjekking = s;
    sjekksvar.className = 'sjekksvar sjekkar';
    sjekksvar.textContent = 'Sjekkar …';
    for (const k of [sjekkknapp, provknapp, lagreknapp]) k.disabled = true;
    try {
      const svar = await s.svar;
      if (utkast !== versjon) return false;
      utkast = medSjekk(utkast, svar.status, svar.minTrekk);
      return true;
    } catch (e) {
      if ((e as Error).name !== 'AbortError') {
        sjekksvar.className = 'sjekksvar feil';
        sjekksvar.textContent = 'Løysaren stoppa uventa.';
        console.error(e);
      }
      return false;
    } finally {
      if (sjekking === s) sjekking = null;
      for (const k of [sjekkknapp, provknapp, lagreknapp]) k.disabled = false;
      if (main.isConnected && utkast !== versjon) teikn();
    }
  }

  async function prov(): Promise<void> {
    if (!(await sjekk())) return;
    if (utkast.sjekk === 'uloysbar') {
      await melding('Brettet kan ikkje løysast', 'Hunden kjem seg aldri ut. Flytt litt på brikkene og sjekk på nytt.');
      return;
    }
    const level = utkast;
    visSpel(app.rot, level, {
      tilbake: () => visEditor(app, level),
      tilbaketekst: { topp: '← Editor', melding: 'Tilbake til editoren' },
      fart: app.fart,
      lyd: app.profil!.innstillingar.lyd,
    });
  }

  async function lagre(): Promise<boolean> {
    if (!(await sjekk())) return false;
    app.endra((p) => lagreMittBrett(p, utkast));
    utkast = app.profil!.mineBrett.find((b) => b.id === utkast.id)!;
    teikn();
    sjekksvar.textContent += ' Lagra i Mine brett.';
    return true;
  }

  async function tilbake(): Promise<void> {
    namn.dispatchEvent(new Event('change'));
    if (!erLagra()) {
      const svar = await spor('Lagre brettet?', 'Du har endringar som ikkje er lagra.', [
        { tekst: 'Lagre', verdi: 'lagre', klasse: 'hovud' },
        { tekst: 'Ikkje lagre', verdi: 'forkast' },
        { tekst: 'Avbryt', verdi: null },
      ]);
      if (svar === null) return;
      if (svar === 'lagre' && !(await lagre())) return;
    }
    sjekking?.avbryt();
    document.removeEventListener('keydown', tasteFjern);
    visMineBrett(app);
  }

  teikn();
}
