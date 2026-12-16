// Skjerm 3: Levelval. Level i ei pakke, med stjerner.

import { pakkestatus } from '../engine/progresjon';
import type { App } from './app';
import { el, knapp } from './dom';
import { stjernerad } from './ikon';
import { pakkar } from './levels';
import { visPakkar } from './pakkeoversikt';
import { startLevel } from './spelflyt';

export function visLevelval(app: App, pakkeId: string): void {
  const profil = app.profil;
  const pi = pakkar.findIndex((p) => p.id === pakkeId);
  if (!profil || pi < 0 || !pakkestatus(pakkar, profil.framgang)[pi]!.open) {
    visPakkar(app);
    return;
  }
  const pakke = pakkar[pi]!;

  const liste = el('div', { class: 'levelliste' });
  pakke.level.forEach((level, i) => {
    const f = profil.framgang[level.id];
    const b = knapp('', () => startLevel(app, level, false), f ? 'levelknapp loyst' : 'levelknapp');
    b.append(
      el('span', { class: 'levelnr' }, String(i + 1)),
      el('span', { class: 'levelnamn' }, level.namn),
      stjernerad(f?.stjerner ?? 0, 3, 'levelstjerner'),
      el('span', { class: 'levelbeste' }, f ? `Beste: ${f.besteTrekk} trekk` : `${level.brett.b}×${level.brett.h}`),
    );
    liste.append(b);
  });

  app.rot.replaceChildren(
    el(
      'main',
      { class: 'levelval' },
      el('header', { class: 'pakketopp' }, knapp('← Pakkar', () => visPakkar(app), 'tilbake'), el('h1', {}, pakke.namn)),
      liste,
    ),
  );
}
