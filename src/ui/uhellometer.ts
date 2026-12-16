// Visinga av Uhellometeret: ein liggjande målar med stjernegrensene markerte.

import type { Level } from '../engine/typar';
import { kapasitet, malarfarge, stjernegrenser } from '../engine/uhellometer';
import { stjernerad } from './ikon';

export interface UhellometerVising {
  el: HTMLElement;
  oppdater(trekk: number): void;
}

export function lagUhellometer(level: Level): UhellometerVising {
  const kap = kapasitet(level);
  const el = document.createElement('div');
  el.className = 'uhellometer';

  const etikett = document.createElement('span');
  etikett.className = 'etikett';
  etikett.id = 'uhellometer-etikett';
  etikett.textContent = 'Uhellometer';

  const spor = document.createElement('div');
  spor.className = 'spor';
  spor.setAttribute('role', 'meter');
  spor.setAttribute('aria-labelledby', etikett.id);
  spor.setAttribute('aria-valuemin', '0');
  spor.setAttribute('aria-valuemax', String(kap));

  const fyll = document.createElement('div');
  fyll.className = 'fyll';
  spor.append(fyll);

  // Merke for stjernegrensene: etter trekk nr. `grense` er den stjerna framleis mogleg
  const g = stjernegrenser(level.minTrekk);
  if (g) {
    for (const [grense, tekst] of [
      [g.tre, 3],
      [g.to, 2],
    ] as const) {
      if (grense >= kap) continue;
      const merke = document.createElement('div');
      merke.className = 'merke';
      merke.style.left = `${(grense / kap) * 100}%`;
      merke.title = `${tekst} stjerner til og med ${grense} trekk`;
      merke.append(stjernerad(tekst, tekst));
      spor.append(merke);
    }
  }

  el.append(etikett, spor);

  return {
    el,
    oppdater(trekk: number) {
      fyll.style.width = `${Math.min(1, trekk / kap) * 100}%`;
      fyll.dataset.farge = malarfarge(trekk, level);
      spor.setAttribute('aria-valuenow', String(trekk));
      spor.setAttribute('aria-valuetext', `${trekk} av ${kap}`);
    },
  };
}
