// Stavba v razítku (docs/akceptace-po-kontrolach-2026-12-30.md, A4). Údaje jsou vymyšlené.
import { describe, expect, it } from 'vitest';
import { houseEditor } from '../draw-cache/house.ts';
import { composeSheet } from './compose.ts';
import { TITLE_BLOCK_CZ, TITLE_BLOCK_STUDY } from './title-block-cells.ts';

const T = 'návrhy 12-30 / A4';
const PROJECT = 'Vzorovi 2027';
const BUILDING = 'Novostavba RD';

function setup() {
  const h = houseEditor();
  const run = (name: string, p: unknown): string => {
    const r = h.editor.execute(name, p);
    if (!r.ok) throw new Error(`${name}: ${r.error.message}`);
    return r.created?.[0] ?? '';
  };
  run('project.setInfo', { values: { projectName: PROJECT } });
  const id = h.editor.model.views[h.viewId]?.storeyId;
  const sheetId = run('sheet.place', { source: { kind: 'storey', id } });
  const block = (titleBlockId: string) => run('sheet.update', { sheetId, titleBlockId });
  const paper = () => composeSheet(h.editor.model, sheetId)?.paper.primitives ?? [];
  const texts = () => paper().flatMap((p) => (p.kind === 'text' ? [p.text] : []));
  const building = (buildingName: string) => run('project.setInfo', { values: { buildingName } });
  return { run, block, paper, texts, building };
}

describe(T, () => {
  it.each([TITLE_BLOCK_CZ, TITLE_BLOCK_STUDY])(
    `${T}: razítko %s ukáže Název stavby; prázdný = název projektu a kresba jako dřív`,
    (key) => {
      const s = setup();
      s.block(key);
      const before = JSON.stringify(s.paper());
      expect(s.texts()).toContain(PROJECT);
      s.building(BUILDING);
      expect(s.texts()).toContain(BUILDING);
      expect(s.texts()).not.toContain(PROJECT);
      s.building('');
      expect(JSON.stringify(s.paper())).toBe(before);
    },
  );

  it(`${T}: vlastní razítko s polem Název projektu se nezmění`, () => {
    const s = setup();
    const own = s.run('titleBlock.create', { name: 'Kancelář', width: 120, height: 30 });
    const shape = { kind: 'text', at: { x: 5, y: 5 }, text: 'Stavba: {projectName}' };
    s.run('draft.create', { titleBlockId: own, shape });
    s.block(own);
    const before = JSON.stringify(s.paper());
    s.building(BUILDING);
    expect(JSON.stringify(s.paper())).toBe(before);
    expect(s.texts()).toContain(`Stavba: ${PROJECT}`);
  });

  it(`${T}: nová kopie razítka CZ ukazuje totéž co předloha`, () => {
    const s = setup();
    s.building(BUILDING);
    const before = s.texts().sort();
    s.block(s.run('titleBlock.duplicate', { sourceId: TITLE_BLOCK_CZ, name: 'Kopie' }));
    expect(s.texts().sort()).toEqual(before);
  });
});
