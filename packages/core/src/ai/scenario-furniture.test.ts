// AI scénář – nabídka Nábytek (připomínky uživatele 2026-12-11 / 2, 3, 6): AI najde položku v katalogu
// (furniture.catalog), vloží šablonu jako novou skříň, upraví ji úvodním formulářem (tloušťka, záda),
// uloží do knihovny s kategorií a najde ji hledáním.
import { describe, expect, it } from 'vitest';
import { start } from './scenario-helpers.ts';

interface Group {
  kind: string;
  categories: { key: string; items: { source: string; key: string; name: string }[] }[];
}

const P = 'připomínka uživatele (skříně 2026-12-11 / 2)';

describe(`AI scénář: ${P} / nabídka Nábytek`, () => {
  it(`${P}: katalog → šablona komody jako nová skříň → úvodní formulář → uložit s kategorií → hledání`, () => {
    const c = start();
    const all = c.ai.call<Group[]>('furniture.catalog', {});
    const chest = all[0]!.categories.find((k) => k.key === 'chest')!.items[0]!;
    expect(chest.source).toBe('template');
    const [id] = c.ai.call<string[]>('cabinet.create', {
      storeyId: c.storeyId,
      point: { x: 0, y: 0 },
      ...{ width: 800, height: 900, depth: 500 },
    });
    c.ai.call('cabinet.fromTemplate', { cabinetId: id, template: chest.key });
    c.ai.call('cabinet.setCorpus', { cabinetId: id, thickness: 22, back: false });
    c.ai.call('cabinetType.save', { cabinetId: id, name: 'Komoda ložnice', category: 'chest' });
    const found = c.ai.call<Group[]>('furniture.catalog', { search: 'loznice' });
    const items = found.flatMap((g) => g.categories.flatMap((k) => k.items));
    expect(items.map((i) => [i.name, i.source])).toEqual([['Komoda ložnice', 'type']]);
  });

  it('připomínka uživatele (skříně 2026-12-11 / 6): dolištování ručně (setCorpus fillers) a dotažené ke stěně (fitFillers)', () => {
    const c = start();
    const [id] = c.ai.call<string[]>('cabinet.create', {
      storeyId: c.storeyId,
      point: { x: 0, y: 0 },
      ...{ width: 800, height: 2000, depth: 600 },
    });
    c.ai.call('cabinet.setCorpus', { cabinetId: id, fillers: { left: 30 } });
    c.ai.call('wall.create', {
      storeyId: c.storeyId,
      typeId: c.typeId,
      path: { kind: 'line', start: { x: 1200, y: -500 }, end: { x: 1200, y: 1500 } },
    });
    c.ai.call('cabinet.fitFillers', { cabinetId: id, sides: ['right'] });
    const [row] = c.ai.call<{ boards: { role: string; name: string }[] }[]>('cabinet.list', {
      cabinetId: id,
    });
    const names = row!.boards.filter((b) => b.role === 'filler').map((b) => b.name);
    expect(names).toEqual(['dolištování vlevo', 'dolištování vpravo']);
  });

  it('STAV-nabytek 82 (N2a): výkres atypu – pohledy jedním příkazem, dotaz cabinet.drawing, řetězové kóty', () => {
    const c = start();
    const [id] = c.ai.call<string[]>('cabinet.create', {
      storeyId: c.storeyId,
      point: { x: 0, y: 0 },
      ...{ width: 820, height: 1500, depth: 280, doors: 2 },
    });
    c.ai.call('cabinet.createDrawingViews', { cabinetId: id });
    const d = c.ai.call<{
      front: { id: string; chains: boolean };
      section: { mark: string };
      notes: string[];
    }>('cabinet.drawing', { cabinetId: id });
    expect([d.section.mark, d.front.chains, d.notes.length]).toEqual(['B', false, 3]);
    c.ai.call('cabinet.setViewChains', { sectionId: d.front.id, chains: true });
    expect(c.ai.call<{ front: { chains: boolean } }>('cabinet.drawing', { cabinetId: id }).front.chains).toBe(
      true,
    );
  });

  it('průzkum pult recepce MCP (2026-12-17): drawing.render nakreslí pohledy výkresu atypu podle id', () => {
    const c = start();
    const [id] = c.ai.call<string[]>('cabinet.create', {
      storeyId: c.storeyId,
      point: { x: 0, y: 0 },
      ...{ width: 820, height: 1500, depth: 280, doors: 2 },
    });
    c.ai.call('cabinet.createDrawingViews', { cabinetId: id });
    const d = c.ai.call<{ planViewId: string; front: { id: string }; legendId: string }>('cabinet.drawing', {
      cabinetId: id,
    });
    const kinds = [d.planViewId, d.front.id, d.legendId].map((viewId) => {
      const r = c.ai.call<{ kind: string; svg: string; caption: string }>('drawing.render', { viewId });
      expect(r.svg).toMatch(/^<svg[\s\S]*<polyline/);
      return r.kind;
    });
    expect(kinds).toEqual(['view', 'section', 'schedule']);
  });
});
