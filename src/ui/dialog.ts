// Stadfestingsdialogar i sida (ikkje nettlesaren sine eigne confirm-boksar).

import { el, knapp } from './dom';

export interface Val<T> {
  tekst: string;
  verdi: T;
  klasse?: string;
}

/** Viser ein modal dialog og gjev verdien til knappen som blei trykt, eller null ved Esc. */
export function spor<T>(tittel: string, tekst: string, val: Val<T>[]): Promise<T | null> {
  return new Promise((ferdig) => {
    const d = el('dialog', { class: 'dialog' });
    const avslutt = (v: T | null) => {
      d.close();
      d.remove();
      ferdig(v);
    };
    d.append(
      el('h2', {}, tittel),
      el('p', {}, tekst),
      el('div', { class: 'knappar' }, ...val.map((v) => knapp(v.tekst, () => avslutt(v.verdi), v.klasse))),
    );
    d.addEventListener('cancel', (e) => {
      e.preventDefault();
      avslutt(null);
    });
    document.body.append(d);
    d.showModal();
  });
}

export function melding(tittel: string, tekst: string): Promise<unknown> {
  return spor(tittel, tekst, [{ tekst: 'OK', verdi: true, klasse: 'hovud' }]);
}
