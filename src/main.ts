import '@fontsource/vt323/latin-400.css';
import '@fontsource/pixelify-sans/latin-500.css';
import '@fontsource/pixelify-sans/latin-700.css';
import './ui/stil.css';
import { beOmVarigLagring, opnaLager } from './storage/db';
import { App } from './ui/app';
import { el } from './ui/dom';
import { visFramside } from './ui/framside';
import { visProfilval } from './ui/profilval';

const rot = document.getElementById('app')!;

function visStartfeil(e: unknown): void {
  console.error(e);
  rot.replaceChildren(
      el(
        'main',
        { class: 'levelval' },
        el('h1', {}, 'Spelet kunne ikkje starte'),
        el('p', {}, 'Nettlesaren gav ikkje tilgang til lagring. Er privat nettlesing slått på? Prøv å opne spelet i eit vanleg vindauge.'),
      ),
    );
}

async function start(): Promise<void> {
  try {
    const lager = await opnaLager();
    void beOmVarigLagring();
    const app = new App(rot, lager);
    visFramside(rot, () => visProfilval(app).catch(visStartfeil));
  } catch (e) {
    visStartfeil(e);
  }
}

void start();

// Lagre spelet på eininga, så det kan spelast utan nett (berre i det ferdige bygget)
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch((e) => console.error('Service workeren kunne ikkje registrerast', e));
  });
}
