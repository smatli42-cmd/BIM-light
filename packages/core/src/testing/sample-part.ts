// Testy, které kreslí všechny ukázky, jsou rozdělené do více souborů (Vitest jeden soubor na víc procesů nedělí,
// docs/STAV-vykon.md „Pomalé testy v CI“). Díl k z n dostane každou n-tou ukázku podle pořadí, takže nová ukázka
// padne do některého dílu sama. Úplnost hlídá tools/sample-parts.test.mjs.
export const samplePart = <T>(list: readonly T[], part: number, parts: number): T[] =>
  list.filter((_, i) => i % parts === part - 1);
