import type { Brett, Brikke, Dor, Oppsett, Stilling } from './typar';

export function finnHund(stilling: Stilling): Brikke {
  const hundar = stilling.filter((p) => p.type === 'hund');
  if (hundar.length !== 1) throw new Error(`Venta éin hund, fann ${hundar.length}`);
  return hundar[0]!;
}

/** Kor brei døropninga er: like brei som målbrikka langs den sida døra står på. */
export function opningsbreidd(dor: Dor, hund: Pick<Brikke, 'b' | 'h'>): number {
  return dor.side === 'top' || dor.side === 'bottom' ? hund.b : hund.h;
}

/** Lengda på brettsida døra står på. */
export function sidelengd(brett: Brett, dor: Dor): number {
  return dor.side === 'top' || dor.side === 'bottom' ? brett.b : brett.h;
}

/** Løyst når målbrikka står heilt inntil døra og ligg rett framfor opninga. */
export function erLoyst(oppsett: Oppsett, stilling: Stilling): boolean {
  const { brett, dor } = oppsett;
  const hund = finnHund(stilling);
  switch (dor.side) {
    case 'top':
      return hund.y === 0 && hund.x === dor.forskyving;
    case 'bottom':
      return hund.y + hund.h === brett.h && hund.x === dor.forskyving;
    case 'left':
      return hund.x === 0 && hund.y === dor.forskyving;
    case 'right':
      return hund.x + hund.b === brett.b && hund.y === dor.forskyving;
  }
}
