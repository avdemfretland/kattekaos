// Skjerm 2: Pakkeoversikt. Pakkar med lås eller stjernesum.

import { pakkestatus } from '../engine/progresjon';
import { lagraStilling } from '../storage/profil';
import type { App } from './app';
import { el, knapp } from './dom';
import { pakkar } from './levels';
import { visLevelval } from './levelval';
import { lasikon, stjerneikon } from './ikon';
import { visMineBrett } from './minebrett';
import { profiltopp } from './profiltopp';
import { visProfilval } from './profilval';
import { finnLevel, startLevel } from './spelflyt';

export function visPakkar(app: App): void {
  const profil = app.profil;
  if (!profil) {
    void visProfilval(app);
    return;
  }

  const innhald = el('main', { class: 'pakkeoversikt' }, profiltopp(app));

  // Hald fram der spelaren slapp
  const g = profil.gjeldandeSpel;
  const lagra = g ? finnLevel(g.levelId) : undefined;
  if (g && lagra && lagraStilling(profil, lagra.level)) {
    innhald.append(
      el(
        'div',
        { class: 'haldfram' },
        knapp(`Hald fram: ${lagra.level.namn} (${g.trekk} trekk)`, () => startLevel(app, lagra.level, true), 'hovud'),
      ),
    );
  }

  const status = pakkestatus(pakkar, profil.framgang);
  const liste = el('div', { class: 'pakkeliste' });
  status.forEach((s, i) => {
    const kort = el(
      'button',
      { type: 'button', class: s.open ? 'pakkekort' : 'pakkekort last', 'aria-disabled': !s.open ? 'true' : undefined },
      el('span', { class: 'pakkenr' }, `Pakke ${i + 1}`),
      el('span', { class: 'pakkenamn' }, s.pakke.namn),
    );
    if (s.open) {
      kort.append(
        el('span', { class: 'pakkestjerner', 'aria-label': `${s.stjerner} av ${s.maksStjerner} stjerner` }, stjerneikon(), ` ${s.stjerner} / ${s.maksStjerner}`),
        el('span', { class: 'pakkeloyste' }, `Løyst ${s.loyste} av ${s.pakke.level.length}`),
      );
      kort.addEventListener('click', () => visLevelval(app, s.pakke.id));
    } else {
      const forrige = status[i - 1]!.pakke.namn;
      kort.append(
        el('span', { class: 'las', 'aria-hidden': 'true' }, lasikon()),
        el('span', { class: 'pakkeloyste' }, `Løys ${s.manglar} brett til i «${forrige}» for å opne`),
      );
    }
    liste.append(kort);
  });

  const eigne = profil.mineBrett.length;
  innhald.append(
    el('h1', {}, 'Vel pakke'),
    liste,
    el(
      'div',
      { class: 'eigne' },
      knapp(eigne ? `Mine brett (${eigne})` : 'Lag dine eigne brett', () => visMineBrett(app)),
    ),
  );
  app.rot.replaceChildren(innhald);
}
