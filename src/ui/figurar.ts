// Figurane til brikkene og døra. Kvar figur er ei eiga SVG-fil i src/assets/.

import dorSvg from '../assets/dor.svg?raw';
import flisLysSvg from '../assets/flis-lys.svg?raw';
import flisMorkSvg from '../assets/flis-mork.svg?raw';
import hundSvg from '../assets/hund.svg?raw';
import kattLiggjandeSvg from '../assets/katt-liggjande.svg?raw';
import kattLitenSvg from '../assets/katt-liten.svg?raw';
import kattStaandeSvg from '../assets/katt-staande.svg?raw';
import kattStorSvg from '../assets/katt-stor.svg?raw';
import type { Brikke } from '../engine/typar';

const tolka = new Map<string, SVGSVGElement>();

function tolk(kjelde: string): SVGSVGElement {
  let svg = tolka.get(kjelde);
  if (!svg) {
    const doc = new DOMParser().parseFromString(kjelde, 'image/svg+xml');
    svg = doc.documentElement as unknown as SVGSVGElement;
    tolka.set(kjelde, svg);
  }
  return document.importNode(svg, true);
}

export type Figurtype = 'hund' | 'katt-liten' | 'katt-liggjande' | 'katt-staande' | 'katt-stor';

/** Kva figur ei brikke får: hunden, eller ein katt etter storleiken på brikka. */
export function figurtype(p: Pick<Brikke, 'type' | 'b' | 'h'>): Figurtype {
  if (p.type === 'hund') return 'hund';
  if (p.b > p.h) return 'katt-liggjande';
  if (p.h > p.b) return 'katt-staande';
  return p.b === 1 ? 'katt-liten' : 'katt-stor';
}

const KJELDER: Record<Figurtype, string> = {
  hund: hundSvg,
  'katt-liten': kattLitenSvg,
  'katt-liggjande': kattLiggjandeSvg,
  'katt-staande': kattStaandeSvg,
  'katt-stor': kattStorSvg,
};

const NAMN: Record<Figurtype, string> = {
  hund: 'Tollerhunden',
  'katt-liten': 'Kattunge',
  'katt-liggjande': 'Katt som ligg',
  'katt-staande': 'Katt som sit',
  'katt-stor': 'Stor katt',
};

export function figurnamn(t: Figurtype): string {
  return NAMN[t];
}

/** Figuren som eit <svg>-element som fyller boksen (x, y, breidd, høgd). */
export function lagFigur(t: Figurtype, x: number, y: number, breidd: number, hogd: number): SVGSVGElement {
  const svg = tolk(KJELDER[t]);
  svg.setAttribute('x', String(x));
  svg.setAttribute('y', String(y));
  svg.setAttribute('width', String(breidd));
  svg.setAttribute('height', String(hogd));
  svg.setAttribute('class', 'figur');
  svg.setAttribute('aria-hidden', 'true');
  return svg;
}

export function lagDor(breidd: number, hogd: number): SVGSVGElement {
  const svg = tolk(dorSvg);
  svg.setAttribute('width', String(breidd));
  svg.setAttribute('height', String(hogd));
  svg.setAttribute('class', 'dorfigur');
  svg.setAttribute('aria-hidden', 'true');
  return svg;
}

/**
 * Lagar <symbol>-element for golvflisene, så kvar flistype berre ligg éin gong i
 * brettet og blir gjenbrukt med <use href="#flis-lys"> osv.
 */
export function lagFlissymbol(): SVGSymbolElement[] {
  return (
    [
      ['flis-lys', flisLysSvg],
      ['flis-mork', flisMorkSvg],
    ] as const
  ).map(([id, kjelde]) => {
    const kjeldeSvg = tolk(kjelde);
    const symbol = document.createElementNS('http://www.w3.org/2000/svg', 'symbol');
    symbol.id = id;
    symbol.setAttribute('viewBox', kjeldeSvg.getAttribute('viewBox') ?? '0 0 32 32');
    symbol.append(...Array.from(kjeldeSvg.childNodes));
    return symbol;
  });
}
