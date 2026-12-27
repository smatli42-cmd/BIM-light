// Jádro pro nástroje formátu (vzory vydání): veřejné rozhraní a dvě funkce souboru šablony předmětu, které
// program používá jen přes příkaz. Mimo Vitest zapíná překlad TypeScriptu volající (tsx).
export async function loadCore() {
  const [core, { templateFile, readTemplateFile }, { loadTestKernel }] = await Promise.all([
    import('../packages/core/src/index.ts'),
    import('../packages/core/src/item-template/file.ts'),
    import('../packages/core/src/testing/solid-kernel.ts'),
  ]);
  await loadTestKernel();
  return { ...core, templateFile, readTemplateFile };
}
