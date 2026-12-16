// Små lydar laga med Web Audio, så spelet ikkje treng lydfiler.

let ctx: AudioContext | null = null;

function lydkontekst(): AudioContext | null {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone(
  a: AudioContext,
  frekvens: [number, number],
  start: number,
  lengd: number,
  type: OscillatorType = 'triangle',
  volum = 0.15,
): void {
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(frekvens[0], start);
  osc.frequency.exponentialRampToValueAtTime(frekvens[1], start + lengd);
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(volum, start + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, start + lengd);
  osc.connect(g).connect(a.destination);
  osc.start(start);
  osc.stop(start + lengd + 0.02);
}

let sistFres = 0;
let sistMjau = 0;

export const lyd = {
  /** Katten fresar: kort sus av filtrert støy. */
  fres(): void {
    const a = lydkontekst();
    if (!a || a.currentTime - sistFres < 0.25) return;
    sistFres = a.currentTime;
    const lengd = 0.35;
    const buffer = a.createBuffer(1, Math.floor(a.sampleRate * lengd), a.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const kjelde = a.createBufferSource();
    kjelde.buffer = buffer;
    const filter = a.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 3200;
    filter.Q.value = 0.8;
    const g = a.createGain();
    const t = a.currentTime;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.25, t + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, t + lengd);
    kjelde.connect(filter).connect(g).connect(a.destination);
    kjelde.start(t);
  },
  /** Hunden gneldrar: to korte, lyse bjeff. */
  gneldring(): void {
    const a = lydkontekst();
    if (!a) return;
    const t = a.currentTime;
    tone(a, [900, 1500], t, 0.09, 'square', 0.06);
    tone(a, [1000, 1700], t + 0.13, 0.09, 'square', 0.06);
  },
  /** Siger: ein glad liten melodi. */
  siger(): void {
    const a = lydkontekst();
    if (!a) return;
    const t = a.currentTime;
    [523, 659, 784, 1047].forEach((f, i) => tone(a, [f, f], t + i * 0.11, 0.22));
  },
  /** Uhell: «oi-oi», to fallande tonar. */
  uhell(): void {
    const a = lydkontekst();
    if (!a) return;
    const t = a.currentTime;
    tone(a, [440, 330], t, 0.3, 'sine', 0.18);
    tone(a, [392, 262], t + 0.32, 0.45, 'sine', 0.18);
  },
  /** Ein skremd katt: kort, skingrande «mjau!» som stig og fell. */
  mjau(): void {
    const a = lydkontekst();
    if (!a || a.currentTime - sistMjau < 0.3) return;
    sistMjau = a.currentTime;
    const t = a.currentTime;
    const lengd = 0.42;
    const osc = a.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(620, t);
    osc.frequency.exponentialRampToValueAtTime(1150, t + 0.12);
    osc.frequency.exponentialRampToValueAtTime(520, t + lengd);
    // Eit bandpassfilter som glid frå «m» til «a» til «u» gjev kattelyden
    const filter = a.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 3;
    filter.frequency.setValueAtTime(700, t);
    filter.frequency.exponentialRampToValueAtTime(2200, t + 0.14);
    filter.frequency.exponentialRampToValueAtTime(900, t + lengd);
    const g = a.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.22, t + 0.04);
    g.gain.setValueAtTime(0.22, t + 0.2);
    g.gain.exponentialRampToValueAtTime(0.0001, t + lengd);
    osc.connect(filter).connect(g).connect(a.destination);
    osc.start(t);
    osc.stop(t + lengd + 0.02);
  },
};
