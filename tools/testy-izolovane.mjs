// Které testy dostanou vlastní čisté načtení modulů (vitest.config.ts, docs/postup-ci-prepinace.md 4). Ostatní ho
// v jednom procesu sdílejí: znovu načítat celé jádro pro každý z ~2300 souborů bývala většina času kontrol.
import { globSync, readFileSync } from 'node:fs';

/**
 * Podvržený modul, čas nebo okno prohlížeče by platily i pro další soubory; měření rychlosti zase nemá záviset na tom,
 * kolik paměti už proces zaplnil.
 */
const OWN =
  /\bvi\.(mock|doMock|resetModules|stubGlobal|stubEnv|useFakeTimers|spyOn)\(|\binstallDom\b|\bglobalThis\b|\bprocess\.env\b|\bperformance\.now\(|\bDate\.now\(/;

/** Soubory, na kterých to z textu poznat nejde, s důvodem. */
export const DUVODY = {
  'packages/core/src/wall/built-model.test.ts':
    'počítá přepočty; mezipaměť z jiného souboru by počty změnila',
  'packages/ifc/src/zatez.test.ts': 'dlouhá zátěžová zkouška mezipamětí patří do čistého procesu',
};

export const potrebujeVlastni = (file, text) => file in DUVODY || OWN.test(text);

/** Testy ze složek jádra, převodů a rozhraní rozdělené na sdílené a samostatné. */
export function rozdelTesty(cwd = process.cwd()) {
  const files = globSync(['packages/{core,ifc}/src/**/*.test.ts', 'apps/*/src/**/*.test.{ts,tsx}'], { cwd })
    .map((f) => f.replaceAll('\\', '/'))
    .sort();
  const vlastni = files.filter((f) => potrebujeVlastni(f, readFileSync(`${cwd}/${f}`, 'utf8')));
  return { files, vlastni };
}
