import type { App } from './app';
import { el, knapp } from './dom';
import { avatarbilete } from './ikon';
import { visInnstillingar } from './innstillingar';
import { visProfilval } from './profilval';

/** Topplinja med avatar, namn, statistikk og knappar til innstillingar og profilval. */
export function profiltopp(app: App): HTMLElement {
  const p = app.profil!;
  return el(
    'header',
    { class: 'profiltopp' },
    el('span', { class: 'avatar', 'aria-hidden': 'true' }, avatarbilete(p.avatar)),
    el(
      'div',
      {},
      el('strong', {}, p.namn),
      el('div', { class: 'statistikk' }, `Løyste brett: ${p.statistikk.loysteLevel} · Uhell: ${p.statistikk.uhell}`),
    ),
    knapp('Innstillingar', () => visInnstillingar(app), 'liten'),
    knapp('Byt profil', () => void visProfilval(app), 'liten'),
  );
}
