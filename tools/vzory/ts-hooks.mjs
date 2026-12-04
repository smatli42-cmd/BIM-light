// Zavaděč .ts pro Node (jen pro tools/vzory): přeloží TypeScript včetně parametrů konstruktoru přes balíček
// typescript. Vestavěné odstraňování typů v Node parametry konstruktoru neumí.
import { registerHooks } from 'node:module';
import ts from 'typescript';

registerHooks({
  load(url, ctx, next) {
    if (!url.endsWith('.ts')) return next(url, ctx);
    const r = next(url, { ...ctx, format: 'module' });
    const out = ts.transpileModule(String(r.source), {
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
    }).outputText;
    return { format: 'module', source: out, shortCircuit: true };
  },
});
