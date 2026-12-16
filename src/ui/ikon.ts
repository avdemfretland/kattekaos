// Små pikselikon i grensesnittet: stjerner, lås og avatarar. Teikna av scripts/lag-figurar.ts.

import lasUrl from '../assets/las.svg';
import stjerneTomUrl from '../assets/stjerne-tom.svg';
import stjerneUrl from '../assets/stjerne.svg';
import type { AvatarId } from '../storage/modell';

const avatarUrlar = import.meta.glob<string>('../assets/avatar-*.svg', { eager: true, import: 'default' });

function bilete(src: string, klasse: string): HTMLImageElement {
  const img = document.createElement('img');
  img.src = src;
  img.alt = '';
  img.className = `ikon ${klasse}`;
  img.draggable = false;
  return img;
}

export function stjerneikon(full = true): HTMLImageElement {
  return bilete(full ? stjerneUrl : stjerneTomUrl, 'stjerne');
}

/** `n` fulle stjerner av `av`, med tekst for skjermlesarar. */
export function stjernerad(n: number, av = 3, klasse = ''): HTMLSpanElement {
  const s = document.createElement('span');
  s.className = `stjernerad ${klasse}`.trim();
  s.setAttribute('role', 'img');
  s.setAttribute('aria-label', `${n} av ${av} stjerner`);
  for (let i = 0; i < av; i++) s.append(stjerneikon(i < n));
  return s;
}

export function lasikon(): HTMLImageElement {
  return bilete(lasUrl, 'las');
}

export function avatarbilete(id: AvatarId): HTMLImageElement {
  return bilete(avatarUrlar[`../assets/avatar-${id}.svg`] ?? '', 'avatarbilete');
}
