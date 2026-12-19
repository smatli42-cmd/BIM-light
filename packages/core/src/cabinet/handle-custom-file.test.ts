// Vlastní madla KOV × sdílení PS8 (docs/STAV-p2b.md): šablona madla s uložením „front“ projde exportem
// do souboru a importem v jiném projektu beze ztráty uložení a v novém projektu je v nabídce úchytek.
import { describe, expect, it } from 'vitest';
import { project } from '../clipboard/testing.ts';
import type { Id } from '../ids/index.ts';
import { ROUND_STIRRUP } from '../item-template/example-handles.ts';
import { frontHandleTemplates } from './handle-custom-list.ts';

describe('STAV-p2b / KOV × PS8: soubor šablony madla', () => {
  it('STAV-p2b / KOV 9: export → import šablony madla zachová uložení na čelo a funkci kování', () => {
    const a = project(1);
    const [tid] = a.run('itemTemplate.create', { definition: ROUND_STIRRUP });
    const ex = a.query<{ file: unknown }>('itemTemplate.export', { templateId: tid });
    const b = project(2);
    const [imported] = b.run('itemTemplate.import', { file: JSON.stringify(ex.file) });
    const t = b.model.itemTemplates[imported as Id]!;
    expect(t.mounts).toEqual(['front']);
    expect(t.function).toBe('hardware');
    expect(frontHandleTemplates(b.model).map((x) => x.name)).toEqual([ROUND_STIRRUP.name]);
  });
});
