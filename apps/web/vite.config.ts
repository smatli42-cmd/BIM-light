import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';

// Na GitHub Pages běží stránka v podsložce /BIM-light/; lokálně stejně (dev i preview). Náhled větve `nahled`
// se v CI sestavuje s BIM_BASE=/BIM-light/nahled/ (docs/navrh-rychlejsi-prace.md 2.2).
export default defineConfig({
  base: process.env['BIM_BASE'] ?? '/BIM-light/',
  plugins: [preact()],
  server: { port: 5173, strictPort: true },
  preview: { port: 4317, strictPort: true },
});
