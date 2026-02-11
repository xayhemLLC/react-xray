import { defineConfig } from 'tsup';

export default defineConfig([
  // ESM + CJS + declarations
  {
    entry: ['src/index.ts'],
    format: ['esm', 'cjs'],
    dts: true,
    clean: true,
    sourcemap: true,
  },
  // IIFE minified (production console paste)
  {
    entry: ['src/index.ts'],
    format: ['iife'],
    globalName: 'ReactXRay',
    outExtension: () => ({ js: '.iife.js' }),
    minify: true,
    sourcemap: false,
    footer: {
      js: '// react-xray — paste `const x = ReactXRay.xray()` to start',
    },
  },
  // IIFE dev (readable debugging)
  {
    entry: ['src/index.ts'],
    format: ['iife'],
    globalName: 'ReactXRay',
    outExtension: () => ({ js: '.iife.dev.js' }),
    minify: false,
    sourcemap: true,
  },
]);
