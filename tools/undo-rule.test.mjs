// Hlídač pravidla „Zpět / Znovu jen přes sezení“ (revize 60-2): ověřuje, že pravidlo ESLint v
// eslint.config.js přímé volání editoru z rozhraní opravdu chytí – a že povolené zápisy projdou.
import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

const eslint = new ESLint();

async function restricted(code, filePath) {
  const [result] = await eslint.lintText(code, { filePath });
  return result.messages.filter((m) => m.ruleId === 'no-restricted-syntax').map((m) => m.message);
}

const UI = 'apps/sandbox/src/ui/layout/Example.ts';
const head = 'declare const s: { editor: { undo(): boolean; redo(): boolean }; undo(): boolean };\n';

describe('revize kódu 60-2: přímé editor.undo() / redo() z rozhraní je zakázané', () => {
  it('revize 60-2: s.editor.undo() a s.editor.redo() v rozhraní hlásí chybu', async () => {
    const found = await restricted(`${head}s.editor.undo();\ns.editor.redo();\n`, UI);
    expect(found).toHaveLength(2);
    expect(found[0]).toMatch(/s\.undo\(\)/);
  });

  it('revize 60-2: i přes proměnnou editor nebo this.s.editor', async () => {
    const code = `${head}const editor = s.editor;\neditor.undo();\nconst t = { s };\nt.s.editor.redo();\n`;
    expect(await restricted(code, UI)).toHaveLength(2);
  });

  it('revize 60-2: s.undo() projde; session/history.ts a testy smějí editor volat přímo', async () => {
    expect(await restricted(`${head}s.undo();\n`, UI)).toEqual([]);
    const direct = `${head}s.editor.undo();\n`;
    expect(await restricted(direct, 'apps/sandbox/src/session/history.ts')).toEqual([]);
    expect(await restricted(direct, 'apps/sandbox/src/render/example.test.ts')).toEqual([]);
    expect(await restricted(direct, 'packages/core/src/commands/example.ts')).toEqual([]);
  });
});
