// Skjerm 8: Innstillingar. Lyd, animasjonsfart og eksport av profil.

import { ANIMASJONSFARTAR, type Animasjonsfart } from '../storage/modell';
import { eksportfilnamn, eksporterProfil, settInnstillingar } from '../storage/profil';
import type { App } from './app';
import { el, knapp, lastNed } from './dom';
import { visPakkar } from './pakkeoversikt';

const FARTNAMN: Record<Animasjonsfart, string> = { sakte: 'Sakte', normal: 'Normal', rask: 'Rask' };

export function visInnstillingar(app: App): void {
  const p = app.profil;
  if (!p) return;

  const lyd = el('input', { type: 'checkbox', id: 'lyd', checked: p.innstillingar.lyd }) as HTMLInputElement;
  lyd.addEventListener('change', () => app.endra((x) => settInnstillingar(x, { lyd: lyd.checked })));

  const fart = el('select', { id: 'fart' }) as HTMLSelectElement;
  for (const f of ANIMASJONSFARTAR) {
    fart.append(el('option', { value: f, selected: f === p.innstillingar.animasjonsfart }, FARTNAMN[f]));
  }
  fart.addEventListener('change', () =>
    app.endra((x) => settInnstillingar(x, { animasjonsfart: fart.value as Animasjonsfart })),
  );

  const eksporter = () => lastNed(eksportfilnamn(app.profil!), eksporterProfil(app.profil!));


  app.rot.replaceChildren(
    el(
      'main',
      { class: 'innstillingar' },
      el('header', {}, knapp('← Tilbake', () => visPakkar(app), 'tilbake'), el('h1', {}, 'Innstillingar')),
      el(
        'section',
        {},
        el('div', { class: 'rad' }, lyd, el('label', { for: 'lyd' }, 'Lyd')),
        el('div', { class: 'rad' }, el('label', { for: 'fart' }, 'Animasjonsfart'), fart),
      ),
      el(
        'section',
        {},
        el('h2', {}, 'Tryggleikskopi'),
        el(
          'p',
          {},
          'Framgangen blir berre lagra i denne nettlesaren. Eksporter profilen til ei fil for å ta vare på han, ' +
            'eller for å flytte han til ei anna eining. Fila kan hentast inn att frå profilvalet.',
        ),
        knapp(`Eksporter «${p.namn}» til fil`, eksporter, 'hovud'),
      ),
    ),
  );
}
