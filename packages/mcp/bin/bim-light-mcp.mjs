#!/usr/bin/env node
// Spouštěč mostu k AI: zdroj je TypeScript (jako celé jádro), tsx ho přeloží za běhu – bez sestavení.
// Funguje z libovolné složky: cesty se berou od tohoto souboru.
import { register } from 'tsx/esm/api';

register();
await import(new URL('../src/main.ts', import.meta.url).href);
