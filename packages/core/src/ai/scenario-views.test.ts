// AI scénář uložených pohledů (návrh šablon a pohledů 3 a 6, etapa SP2; základy 6, 15, 26): „Ulož pohledy
// stropů 1.NP a 2.NP v 1:50 do složky Pro statika, v pohledu 2.NP navíc zvýrazni trámy červeně jen tam;
// 1.NP zamkni na styl“ → ověřit view.list, view.diff u 2.NP = jedno pravidlo, 1.NP beze změn, zámek odmítne
// úpravu, změna stylu se propíše a úpravu jde uložit do stylu.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

interface Row {
  id: string;
  name: string;
  scale: number;
  folder: string | null;
  locked: boolean;
  overrides: number;
  rules: number;
}
interface Diff {
  otherViews: number;
  entries: { id: string; part: string; group: string; label: string }[];
}
interface Graphics {
  effect: { lineColor: string };
  why: { lineColor: { level: number; source: string } };
}
const RED = '#c62828';

describe('AI scénář: uložené pohledy (SP2)', () => {
  it('navrh-sablony-pohledy / část 6: pohledy ve složce, pravidlo jen v pohledu, zámek, uložit do stylu', () => {
    const c = start();
    const projekt = must(
      c.ai
        .call<{ styles: { id: string; name: string }[] }>('style.summary')
        .styles.find((s) => s.name === 'Projekt'),
    ).id;
    const [np2] = c.ai.call<string[]>('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    const beam = (storeyId: string, y: number) =>
      must(
        c.ai.call<string[]>('beam.create', {
          storeyId,
          role: 'beam',
          start: { x: 0, y, z: 2500 },
          end: { x: 5000, y, z: 2500 },
        })[0],
      );
    const b1 = beam(c.storeyId, 1000);
    const b2 = beam(must(np2), 1000);

    // 1. Dva pohledy stropů v 1:50 ve složce Pro statika (hromadně jedním krokem).
    const view = (storeyId: string, name: string) =>
      must(c.ai.call<string[]>('view.create', { storeyId, styleId: projekt, name })[0]);
    const v1 = view(c.storeyId, 'Stropy 1.NP');
    const v2 = view(must(np2), 'Stropy 2.NP');
    c.ai.call('view.setMany', { viewIds: [v1, v2], scale: 50, folder: 'Pro statika' });

    // 2. Trámy červeně jen v pohledu 2.NP: nové pravidlo + pravidla pohledu.
    const [rule] = c.ai.call<string[]>('rule.create', {
      name: 'Trámy červeně',
      conditions: [{ property: 'category', op: 'eq', value: 'beam' }],
      effect: { lineColor: RED },
    });
    c.ai.call('view.setRules', { viewId: v2, ruleIds: [rule] });
    const g = (elementId: string, viewId: string) =>
      c.ai.call<Graphics>('element.graphics', { elementId, viewId });
    expect(g(b2, v2).effect.lineColor).toBe(RED);
    expect(g(b2, v2).why.lineColor.source).toContain('pravidlo pohledu Stropy 2.NP');
    expect(g(b1, v1).effect.lineColor).not.toBe(RED);

    // 3. Seznam a výčet úprav: 2.NP = jedno pravidlo, 1.NP beze změn.
    const list = () => c.ai.call<Row[]>('view.list');
    expect(list().map((r) => [r.name, r.scale, r.folder, r.overrides])).toEqual([
      ['Stropy 1.NP', 50, 'Pro statika', 0],
      ['Stropy 2.NP', 50, 'Pro statika', 1],
    ]);
    const diff = c.ai.call<Diff>('view.diff', { viewId: v2 });
    expect(diff.entries).toMatchObject([
      { id: `rule:${rule}`, group: 'Pravidla pohledu', label: 'Trámy červeně' },
    ]);
    expect(c.ai.call<Diff>('view.diff', { viewId: v1 }).entries).toEqual([]);

    // 4. Zámek 1.NP: místní úpravu odmítne, změna stylu se do pohledu propíše.
    c.ai.call('view.setLock', { viewId: v1, locked: true });
    expect(c.ai.raw('view.setRules', { viewId: v1, ruleIds: [rule] }).error?.message).toMatch(/zamčený/);
    c.ai.call('display.setItems', { styleId: projekt, items: { 'beam.axis': { visible: true } } });
    const axis = c.ai
      .call<{ items: { key: string; visible: boolean }[] }>('element.graphics', { elementId: b1, viewId: v1 })
      .items.find((it) => it.key === 'beam.axis');
    expect(axis?.visible).toBe(true);

    // 5. Přenést úpravu na 1.NP nejde (zamčený); po odemčení ano, pak vrátit jednu úpravu.
    expect(c.ai.raw('view.copyOverrides', { fromViewId: v2, toViewIds: [v1] }).error).toBeDefined();
    c.ai.call('view.setLock', { viewId: v1, locked: false });
    c.ai.call('view.copyOverrides', { fromViewId: v2, toViewIds: [v1], ids: [`rule:${rule}`] });
    expect(g(b1, v1).effect.lineColor).toBe(RED);
    c.ai.call('view.resetOverrides', { viewId: v1, ids: [`rule:${rule}`] });
    expect(g(b1, v1).effect.lineColor).not.toBe(RED);

    // 6. Uložit do stylu: pravidlo platí ve všech pohledech stylu, 2.NP je beze změn.
    expect(diff.otherViews).toBeGreaterThanOrEqual(1);
    c.ai.call('style.applyViewOverrides', { viewId: v2 });
    expect(c.ai.call<Diff>('view.diff', { viewId: v2 }).entries).toEqual([]);
    expect(g(b1, v1).effect.lineColor).toBe(RED);
    expect(list().find((r) => r.id === v2)?.rules).toBe(0);
  });

  it('nálezy z praxe 2027-01-01: AI složí kombinaci přepisů z kombinace stylu a vlastního pravidla a použije ji', () => {
    const c = start();
    interface Combos {
      combinations: { id: string; ruleIds: string[]; usedBy: { styles: string[]; views: string[] } }[];
    }
    const combos = () => c.ai.call<Combos>('overrideCombination.list').combinations;
    const viewId = Object.keys(c.ai.model().views)[0]!;
    const from = combos().find((x) => x.usedBy.styles.includes('Projekt'))!;
    const [rule] = c.ai.call<string[]>('rule.create', {
      name: 'Kaslíky šedě',
      conditions: [{ property: 'category', op: 'eq', value: 'beamBox' }],
      effect: { fillColor: '#d9d9d9' },
    });
    const [id] = c.ai.call<string[]>('overrideCombination.create', {
      name: 'Projekt – kaslíky šedě',
      ruleIds: [rule],
      fromCombinationId: from.id,
    });
    c.ai.call('view.setOverrideCombination', { viewId, combinationId: id });
    const made = combos().find((x) => x.id === id)!;
    expect(made.ruleIds).toEqual([rule, ...from.ruleIds]);
    expect(made.usedBy).toEqual({ styles: [], views: [c.ai.model().views[viewId]!.name] });
  });

  it('zadání 2026-12-31 / výplň řezu: AI dá řezaným deskám šedou jen v tomto pohledu a zeptá se, odkud je', () => {
    const c = start();
    const viewId = Object.keys(c.ai.model().views)[0]!;
    const [typeId] = Object.keys(c.ai.model().slabTypes);
    const rect = { a: { x: 0, y: 0 }, b: { x: 4000, y: 3000 } };
    const [elementId] = c.ai.call<string[]>('slab.create', { storeyId: c.storeyId, typeId, rect });
    const isSlab = { property: 'category', op: 'eq', value: 'slab' };
    const rule = (name: string, value: string) => ({
      ...{ name, effect: { fillColor: '#123456' } },
      conditions: [isSlab, { property: 'part', op: 'eq', value }],
    });
    const [id] = c.ai.call<string[]>('rule.create', rule('Desky v řezu', 'cut'));
    c.ai.call('view.setRules', { viewId, ruleIds: [id] });
    interface Look {
      effect: { fillColor: string | null };
    }
    const g = c.ai.call<Look & { cut: Look }>('element.graphics', { elementId, viewId });
    expect([g.effect.fillColor, g.cut.effect.fillColor]).toEqual([null, '#123456']);
    expect(() => c.ai.call('rule.create', rule('Překlep', 'řez'))).toThrow(/Část prvku/);
  });

  it('navrh-obsah / OB3: AI složí půdorys, řez a 3D do jedné složky, změní pořadí, složku přesune a zruší', () => {
    const c = start();
    const [plan] = c.ai.call<string[]>('organizer.addView', { source: { kind: 'storey', id: c.storeyId } });
    const [cut] = c.ai.call<string[]>('section.create', {
      start: { x: -1000, y: 0 },
      end: { x: 5000, y: 0 },
    });
    const [cube] = c.ai.call<string[]>('view3d.create', { name: 'Ze zahrady' });
    const views = [
      { kind: 'view', id: plan },
      { kind: 'section', id: cut },
      { kind: 'view3d', id: cube },
    ];
    const [folder] = c.ai.call<string[]>('viewFolder.create', { name: 'Pro úřad', views });
    c.ai.call('viewFolder.create', { name: 'Interiér' });
    interface List {
      folders: { name: string; views: { id: string; sort: string }[] }[];
      unfiled: { id: string }[];
    }
    const list = () => c.ai.call<List>('viewFolder.list');
    expect(list().folders.map((f) => [f.name, f.views.map((v) => v.sort)])).toEqual([
      ['Pro úřad', ['plan', 'section', '3d']],
      ['Interiér', []],
    ]);
    c.ai.call('viewFolder.place', { viewFolderId: folder, views: [views[2]], index: 0 });
    c.ai.call('viewFolder.update', { viewFolderId: folder, index: 1 });
    expect(list().folders.map((f) => f.views.map((v) => v.id))).toEqual([[], [cube, plan, cut]]);
    c.ai.call('viewFolder.delete', { viewFolderId: folder });
    expect(list().unfiled).toHaveLength(3);
  });

  it('navrh-obsah / OB4: AI vybrané řezy a podlaží zařadí do složky, změní měřítko, dá na výkres a odebere', () => {
    const c = start();
    const cut = (y: number) =>
      must(c.ai.call<string[]>('section.create', { start: { x: -1000, y }, end: { x: 5000, y } })[0]);
    const cuts = [cut(0), cut(1000)].map((id) => ({ kind: 'section', id }));
    const [folder] = c.ai.call<string[]>('viewFolder.create', { name: 'Pro úřad' });
    const sources = [{ kind: 'storey', id: c.storeyId }, ...cuts];
    const [plan] = c.ai.call<string[]>('organizer.addViews', { sources, viewFolderId: folder });
    const views = [{ kind: 'view', id: plan }, ...cuts];
    c.ai.call('organizer.updateViews', { views, scale: 200 });
    c.ai.call('organizer.placeViews', { sources: views });
    interface Row {
      id: string;
      scale: number;
      folder: string | null;
      sheets: string[];
    }
    const rows = () => c.ai.call<{ views: Row[] }>('sheet.list').views;
    expect(rows().map((r) => [r.id, r.scale, r.folder, r.sheets.length])).toEqual(
      views.map((v) => [v.id, 200, 'Pro úřad', 1]),
    );
    c.ai.call('organizer.removeViews', { views: cuts });
    expect(rows().map((r) => r.id)).toEqual([plan]);
    c.ai.call('organizer.deleteViews', { sources: cuts });
    expect(c.ai.raw('section.update', { sectionId: cuts[0]?.id, scale: 50 }).error).toBeDefined();
  });

  it('koncepce-rozhrani 4 (sada okna 2027-01-01): AI pozná pohled s jinými vrstvami než v sadě a vrátí je', () => {
    const c = start();
    const styleId = Object.values(c.ai.model().display.styles).find((x) => x.name === 'Projekt')?.id;
    const [viewId] = c.ai.call<string[]>('view.create', { storeyId: c.storeyId, styleId, name: 'Výkres' });
    c.ai.call('layerCombination.create', { name: 'Bez nábytku', viewId });
    const entries = () => c.ai.call<{ entries: { id: string }[] }>('view.diff', { viewId }).entries;
    const [own] = entries();
    expect(own?.id).toBe('layerCombination:layers');
    c.ai.call('view.resetOverrides', { viewId, ids: [own?.id] });
    expect(entries()).toEqual([]);
  });
});

describe('AI scénář: Skrýt v sadě', () => {
  it('zadání 2027-01-01 / skrýt v sadě 6: AI uloží skryté z pohledu do sady, přečte, co skrývá sada, a odkryje to', () => {
    const c = start();
    const [wall] = c.ai.call<string[]>('wall.create', {
      storeyId: c.storeyId,
      typeId: c.typeId,
      path: { kind: 'line', start: { x: 0, y: 0 }, end: { x: 5000, y: 0 } },
    });
    c.ai.call('view.hideElements', { viewId: c.viewId, elementIds: [wall] });
    c.ai.call('style.hideFromView', { viewId: c.viewId });
    interface Hidden {
      elements: unknown[];
      bySet: { styleId: string; elements: { id: string }[] };
    }
    const now = () => c.ai.call<Hidden>('view.hidden', { viewId: c.viewId });
    expect([now().elements, now().bySet.elements.map((e) => e.id)]).toEqual([[], [wall]]);
    c.ai.call('style.unhideElements', { styleId: now().bySet.styleId, elementIds: [wall] });
    c.ai.call('style.hideElements', { styleId: now().bySet.styleId, elementIds: [wall] });
    c.ai.call('style.unhideElements', { styleId: now().bySet.styleId });
    expect(now().bySet.elements).toEqual([]);
  });
});
