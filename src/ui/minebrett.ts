// Skjerm 7: Mine brett. Eigne brett frå editoren: spel, rediger, eksporter, importer og slett.

import { BrettFeil, brettfilnamn, eksporterBrett, importerBrett, medSjekk, nyttUtkast } from '../editor/utkast';
import { kanSpelast, type MittBrett } from '../storage/modell';
import { lagreMittBrett, slettMittBrett } from '../storage/profil';
import type { App } from './app';
import { melding, spor } from './dialog';
import { el, knapp, lastNed } from './dom';
import { visEditor } from './editor';
import { figurtype, lagFigur } from './figurar';
import { visPakkar } from './pakkeoversikt';
import { sjekkBrett, sjekktekst } from './sjekk';
import { C, LUFT, P, VEGG, svg, teiknGolvVeggOgDor, visSpel } from './spelskjerm';

function statustekst(b: MittBrett): string {
  if (b.sjekk === 'usjekka') return 'Ikkje sjekka';
  if (b.sjekk === 'uloysbar') return 'Utkast: ikkje løysbart';
  return sjekktekst({ status: b.sjekk, minTrekk: b.minTrekk ?? null });
}

/** Eit lite bilete av brettet i startstillinga. */
export function brettbilete(l: MittBrett): SVGSVGElement {
  const { b: B, h: H } = l.brett;
  const k = VEGG + LUFT;
  const s = svg('svg', {
    viewBox: `${-k} ${-k} ${B * C + 2 * k} ${H * C + 2 * k}`,
    class: 'brettbilete',
    'aria-hidden': 'true',
    'shape-rendering': 'crispEdges',
  });
  teiknGolvVeggOgDor(s, l);
  for (const p of l.brikker) {
    const m = 2 * P;
    s.append(lagFigur(figurtype(p), p.x * C + m, p.y * C + m, p.b * C - 2 * m, p.h * C - 2 * m));
  }
  return s;
}

function spel(app: App, b: MittBrett): void {
  visSpel(app.rot, b, {
    tilbake: () => visMineBrett(app),
    tilbaketekst: { topp: '← Mine brett', melding: 'Til Mine brett' },
    fart: app.fart,
    lyd: app.profil!.innstillingar.lyd,
  });
}

export function visMineBrett(app: App): void {
  const profil = app.profil;
  if (!profil) return visPakkar(app);

  const fil = el('input', { type: 'file', accept: '.json,application/json', hidden: true }) as HTMLInputElement;
  fil.addEventListener('change', () => {
    const f = fil.files?.[0];
    fil.value = '';
    if (f) void importer(f);
  });

  async function importer(f: File): Promise<void> {
    let b: MittBrett;
    try {
      b = importerBrett(await f.text());
    } catch (e) {
      await melding('Kunne ikkje hente brettet', e instanceof BrettFeil ? e.message : 'Fila kunne ikkje lesast.');
      return;
    }
    try {
      const svar = await sjekkBrett(b).svar;
      b = medSjekk(b, svar.status, svar.minTrekk);
    } catch (e) {
      console.error(e); // lagrast usjekka; kan sjekkast i editoren
    }
    app.endra((p) => lagreMittBrett(p, b));
    visMineBrett(app);
  }

  async function slett(b: MittBrett): Promise<void> {
    const ja = await spor(`Slette brettet «${b.namn}»?`, 'Brettet blir borte frå Mine brett. Dette kan ikkje angrast.', [
      { tekst: 'Slett', verdi: true, klasse: 'fare hovud' },
      { tekst: 'Avbryt', verdi: false },
    ]);
    if (!ja) return;
    app.endra((p) => slettMittBrett(p, b.id));
    visMineBrett(app);
  }

  const liste = el('ul', { class: 'minebrett-liste' });
  for (const b of profil.mineBrett) {
    const spelknapp = knapp('Spel', () => spel(app, b), 'hovud liten');
    if (!kanSpelast(b)) {
      spelknapp.disabled = true;
      spelknapp.title = b.sjekk === 'uloysbar' ? 'Brettet kan ikkje løysast' : 'Sjekk brettet i editoren først';
    }
    liste.append(
      el(
        'li',
        { class: 'mittbrett' },
        brettbilete(b),
        el(
          'div',
          { class: 'mittbrett-tekst' },
          el('strong', {}, b.namn),
          el('span', {}, `${b.brett.b}×${b.brett.h} ruter · ${b.brikker.length - 1} kattar`),
          el('span', { class: `status ${b.sjekk}` }, statustekst(b)),
        ),
        el(
          'div',
          { class: 'knappar' },
          spelknapp,
          knapp('Rediger', () => visEditor(app, b), 'liten'),
          knapp('Eksporter', () => lastNed(brettfilnamn(b), eksporterBrett(b)), 'liten'),
          knapp('Slett', () => void slett(b), 'liten fare'),
        ),
      ),
    );
  }

  app.rot.replaceChildren(
    el(
      'main',
      { class: 'minebrett' },
      el('header', {}, knapp('← Pakkar', () => visPakkar(app), 'tilbake'), el('h1', {}, 'Mine brett')),
      el(
        'div',
        { class: 'knappar' },
        knapp('+ Lag nytt brett', () => visEditor(app, nyttUtkast()), 'hovud'),
        knapp('Hent brett frå fil', () => fil.click()),
        fil,
      ),
      profil.mineBrett.length
        ? liste
        : el('p', { class: 'tom' }, 'Du har ikkje laga nokon brett enno. Trykk «Lag nytt brett» for å byrje!'),
    ),
  );
}
