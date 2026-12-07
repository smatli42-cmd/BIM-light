#!/usr/bin/env node
// Spouštěč sady zkušebních zadání (eval/cli.ts) – TypeScript přes tsx, bez sestavení.
import { register } from 'tsx/esm/api';

register();
await import(new URL('../eval/cli.ts', import.meta.url).href);
