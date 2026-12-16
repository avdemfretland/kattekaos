import { createHash } from 'node:crypto';
import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { build as esbuild } from 'esbuild';
import { defineConfig, type Plugin } from 'vite';

/**
 * Byggjer service workeren (src/sw.ts) til dist/sw.js med lista over alle filene
 * i bygget, så heile spelet blir lagra på eininga og verkar utan nett.
 */
function serviceWorker(): Plugin {
  return {
    name: 'skyvepuslespel-sw',
    apply: 'build',
    async generateBundle(_, bundle) {
      const publikum = readdirSync(resolve(__dirname, 'public')).filter((f) => !f.startsWith('.'));
      const filer = ['./', ...publikum, ...Object.keys(bundle)].map((f) => (f === './' ? f : `./${f}`));
      const versjon = createHash('sha256').update(filer.join('\n')).digest('hex').slice(0, 12);
      const ut = await esbuild({
        entryPoints: [resolve(__dirname, 'src/sw.ts')],
        bundle: true,
        write: false,
        minify: true,
        format: 'iife',
        define: { FILER: JSON.stringify(filer), VERSJON: JSON.stringify(versjon) },
      });
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: ut.outputFiles[0]!.text });
    },
  };
}

export default defineConfig({
  // Relative stiar, så spelet verkar i ei undermappe som https://<brukar>.github.io/skyvepuslespel/
  base: './',
  plugins: [serviceWorker()],
});
