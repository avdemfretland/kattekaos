// Små hjelparar for å byggje DOM utan rammeverk.

type Born = Node | string | null | undefined | false;

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attr: Record<string, string | number | boolean | undefined> & { class?: string } = {},
  ...born: Born[]
): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attr)) {
    if (v === undefined || v === false) continue;
    if (k === 'class') e.className = String(v);
    else e.setAttribute(k, v === true ? '' : String(v));
  }
  for (const b of born) if (b) e.append(b);
  return e;
}

export function knapp(tekst: string, ved: () => void, klasse = ''): HTMLButtonElement {
  const b = el('button', { type: 'button', class: klasse || undefined }, tekst);
  b.addEventListener('click', ved);
  return b;
}

/** Lastar ned tekst som ei fil. */
export function lastNed(filnamn: string, tekst: string, type = 'application/json'): void {
  const url = URL.createObjectURL(new Blob([tekst], { type }));
  const a = el('a', { href: url, download: filnamn });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
