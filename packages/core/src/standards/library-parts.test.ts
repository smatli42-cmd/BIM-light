// Knihovna 2D, razítka, kreslené profily, složky a údaje kanceláře v Převzít nastavení (pokyn uživatele
// 2026-12-28): položka přijde i s kresbou a závislostmi, tři režimy při stejném názvu, stav a jeden krok Zpět.
import { describe, expect, it } from 'vitest';
import { LOGO_SVG, pngData } from '../asset/testing.ts';
import type { DraftItem } from '../drafting/types.ts';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { TITLE_BLOCK_CZ } from '../sheet/title-block-cells.ts';
import { pack } from '../clipboard/testing.ts';
import { errors, preview, previewItem, project, templateFile, type Project } from './testing.ts';

const P = 'pokyn uživatele 2026-12-28 / převzetí knihovny';

const line = (x: number) => ({ kind: 'line', a: vec(0, 0), b: vec(x, 0) });
const byName = <T extends { name: string }>(rec: Readonly<Record<Id, T>>, name: string) =>
  Object.values(rec).find((x) => x.name === name);
const drawing = (m: Model, owner: string, id: Id | undefined) =>
  Object.values(m.drafts)
    .filter((d) => (d.owner as Record<string, unknown>)[owner] === id)
    .map((d) => d.shape);

/** Značka Kotva s čárou délky `x` ve vlastní kategorii. */
function anchor(p: Project, x: number): Id {
  const [category] = p.run('symbolCategory.create', { name: 'Kotvení', kind: 'paper' });
  const [blockId] = p.run('block.create', { purpose: 'symbol', name: 'Kotva', units: 'paper', category });
  p.run('draft.create', { blockId, shape: line(x) });
  return blockId as Id;
}

const take = (t: Project, src: Project, part: string, mode?: string) =>
  t.run('project.applyStandards', {
    source: templateFile(src),
    parts: { [part]: true },
    ...(mode && { mode }),
  });

describe(`${P}: značky 2D`, () => {
  it(`${P}: značka přijde s kresbou i kategorií, podruhé je stejná, Zpět ji odebere`, () => {
    const [src, t] = [project(1), project(2)];
    anchor(src, 20);
    const before = t.model;
    take(t, src, 'blocks');
    const b = byName(t.model.blocks, 'Kotva');
    expect(drawing(t.model, 'blockId', b?.id)).toEqual([line(20)]);
    expect(t.model.symbolCategories[b?.category ?? '']?.name).toBe('Kotvení');
    expect(errors(t.model)).toEqual([]);
    const again = preview(t, { source: templateFile(src), parts: { blocks: true } });
    expect(previewItem(again, 'blocks', 'Kotva').state).toBe('same');
    t.editor.undo();
    expect(t.model).toBe(before);
  });

  it(`${P}: 2D kóta v kresbě značky drží svou čáru i po převzetí, přepsání a schránkou`, () => {
    const src = project(1);
    const blockId = anchor(src, 35);
    src.run('draft.dimension', { blockId, dim: 'linear', points: [vec(0, 0), vec(35, 0)], at: vec(10, 8) });
    const linked = (t: Project, id: Id | undefined) => {
      const mine = Object.values(t.model.drafts).filter((d) => (d.owner as { blockId?: Id }).blockId === id);
      const dim = mine.find((d) => d.shape.kind === 'dim') as DraftItem;
      const refs = (dim.shape as { refs?: readonly ({ draftId: Id } | null)[] }).refs ?? [];
      return refs.map((r) => mine.find((d) => d.id === r?.draftId)?.shape.kind);
    };
    const want = linked(src, blockId);
    expect(want).toContain('line');
    const [fresh, over, pasted] = [project(2), project(3), project(4)];
    take(fresh, src, 'blocks');
    expect(linked(fresh, byName(fresh.model.blocks, 'Kotva')?.id)).toEqual(want);
    const mine = anchor(over, 20);
    take(over, src, 'blocks', 'overwrite');
    expect(linked(over, mine)).toEqual(want);
    const [symbol] = src.run('symbol.place', { storeyId: src.storeyId, blockId, at: vec(0, 0) });
    pasted.run('clipboard.paste', { package: pack(src, { ids: [symbol as Id] }), storeyId: pasted.storeyId });
    expect(linked(pasted, byName(pasted.model.blocks, 'Kotva')?.id)).toEqual(want);
  });

  it(`${P}: stejný název s jinou kresbou – jen nové nechá, přepsat vymění kresbu a id zůstane, obě přidá (2)`, () => {
    const src = project(1);
    anchor(src, 35);
    const target = () => {
      const t = project(2);
      const id = anchor(t, 20);
      const [symbol] = t.run('symbol.place', { storeyId: t.storeyId, blockId: id, at: vec(0, 0) });
      return { t, id, symbol: symbol as Id };
    };
    const a = target();
    const item = previewItem(preview(a.t, { source: templateFile(src) }), 'blocks', 'Kotva');
    expect([item.action, item.state]).toEqual(['skip', 'differs']);

    take(a.t, src, 'blocks', 'overwrite');
    expect(a.t.model.symbols[a.symbol]?.blockId).toBe(a.id);
    expect(drawing(a.t.model, 'blockId', a.id)).toEqual([line(35)]);

    const c = target();
    take(c.t, src, 'blocks', 'keep-both');
    expect(drawing(c.t.model, 'blockId', c.id)).toEqual([line(20)]);
    expect(drawing(c.t.model, 'blockId', byName(c.t.model.blocks, 'Kotva (2)')?.id)).toEqual([line(35)]);
    for (const x of [a, c]) expect(errors(x.t.model)).toEqual([]);
  });

  it(`${P}: přepsání převezme i bod vložení značky, i když se kresba nezměnila`, () => {
    const [src, t] = [project(1), project(2)];
    const from = anchor(src, 20);
    src.run('block.setBase', { blockId: from, point: vec(5, 2) });
    const mine = anchor(t, 20);
    take(t, src, 'blocks', 'overwrite');
    expect(t.model.blocks[mine]?.base).toEqual({ x: 5, y: 2 });
    expect(drawing(t.model, 'blockId', mine)).toEqual([line(20)]);
  });
});

describe(`${P}: razítka`, () => {
  /** Vlastní razítko s polem projektu; pole je v každém projektu pod klíčem custom1. */
  function stamp(p: Project, label: string) {
    p.run('project.addInfoField', { label, group: 'client', value: 'Rodina Vzorova' });
    const [titleBlockId] = p.run('titleBlock.duplicate', { sourceId: TITLE_BLOCK_CZ, name: 'Kancelář' });
    const shape = { kind: 'text', at: vec(5, 5), text: '{custom1}', height: 3 };
    p.run('draft.create', { titleBlockId, shape });
  }
  const texts = (m: Model) =>
    drawing(m, 'titleBlockId', byName(m.titleBlocks, 'Kancelář')?.id).flatMap((s) =>
      s.kind === 'text' ? [s.text] : [],
    );

  it(`${P}: razítko přinese své vlastní pole bez hodnoty a odkáže na jeho klíč v projektu`, () => {
    const [src, t] = [project(1), project(2)];
    stamp(src, 'Dotační titul');
    t.run('project.addInfoField', { label: 'Číslo smlouvy', group: 'client', value: '12/2026' });
    take(t, src, 'titleBlocks');
    const info = t.model.project.info;
    const field = info?.custom?.find((c) => c.label === 'Dotační titul');
    expect(field?.key).not.toBe('custom1');
    expect(texts(t.model)).toContain(`{${field?.key}}`);
    expect(texts(t.model)).not.toContain('{custom1}');
    expect(info?.values).toEqual({ custom1: '12/2026' });
    expect(errors(t.model)).toEqual([]);
  });

  it(`${P}: přepsané razítko ohlásí, kolika výkresů se změna dotkne`, () => {
    const [src, t] = [project(1), project(2)];
    stamp(src, 'Dotační titul');
    const [own] = t.run('titleBlock.duplicate', { sourceId: TITLE_BLOCK_CZ, name: 'Kancelář' });
    const [sheetId] = t.run('sheet.create', { name: 'Půdorys' });
    t.run('sheet.update', { sheetId, titleBlockId: own });
    const pre = preview(t, {
      source: templateFile(src),
      parts: { titleBlocks: true },
      mode: 'overwrite',
    });
    expect(previewItem(pre, 'titleBlocks', 'Kancelář')).toMatchObject({ action: 'overwrite', sheets: 1 });
    expect(pre.sheetsChanged).toBe(1);
  });
});

describe(`${P}: profily, čela a loga`, () => {
  it(`${P}: přepsaný kreslený profil dostane novou kresbu, id i svůj blok si nechá`, () => {
    const drawn = (p: Project, x: number) => {
      const [profileId] = p.run('profile.create', { template: 'tube-25' });
      p.run('profile.toDrawn', { profileId });
      const shape = p.model.profiles[profileId as Id]?.shape;
      const blockId = shape?.kind === 'drawn' ? shape.blockId : '';
      p.run('draft.create', { blockId, shape: line(x) });
      return { profileId: profileId as Id, blockId };
    };
    const [src, t] = [project(1), project(2)];
    drawn(src, 7);
    const mine = drawn(t, 3);
    take(t, src, 'profiles', 'overwrite');
    const shape = t.model.profiles[mine.profileId]?.shape;
    expect(shape).toMatchObject({ kind: 'drawn', blockId: mine.blockId });
    expect(drawing(t.model, 'blockId', mine.blockId)).toContainEqual(line(7));
    expect(drawing(t.model, 'blockId', mine.blockId)).not.toContainEqual(line(3));
    expect(Object.keys(t.model.blocks)).toEqual([mine.blockId]);
    expect(errors(t.model)).toEqual([]);
  });

  it(`${P}: nahrané logo přijde i samostatně; dvě různá loga stejného názvu zůstanou obě`, () => {
    const [src, t] = [project(1), project(2)];
    src.run('asset.add', { name: 'logo.svg', data: LOGO_SVG });
    take(t, src, 'assets');
    expect(Object.values(t.model.assets).map((a) => a.name)).toEqual(['logo.svg']);
    const u = project(3);
    u.run('asset.add', { name: 'logo.svg', data: pngData(3, 2) });
    take(u, src, 'assets');
    expect(Object.values(u.model.assets).map((a) => a.kind)).toEqual(['png', 'shapes']);
  });

  it(`${P}: společný režim „jen nové“ ani „přepsat“ nezamění logo jiným logem stejného názvu`, () => {
    for (const mode of ['new-only', 'overwrite']) {
      const [src, t] = [project(1), project(2)];
      src.run('asset.add', { name: 'logo.svg', data: LOGO_SVG });
      const [mine] = t.run('asset.add', { name: 'logo.svg', data: pngData(3, 2) });
      t.run('project.applyStandards', { source: templateFile(src), mode });
      expect(t.model.assets[mine as Id]?.kind, mode).toBe('png');
      expect(Object.values(t.model.assets), mode).toHaveLength(2);
    }
  });
});

describe(`${P}: složky a údaje kanceláře`, () => {
  it(`${P}: složky přijdou jako struktura bez obsahu, podruhé je shodná`, () => {
    const [src, t] = [project(1), project(2)];
    const [id] = src.run('view.save', { viewId: Object.keys(src.model.views)[0], name: 'Stropy' });
    src.run('viewFolder.create', { name: 'Pro statika', views: [{ kind: 'view', id }] });
    src.run('sheetFolder.create', { name: 'Statika', prefix: 'D.1.2' });
    take(t, src, 'viewFolders');
    take(t, src, 'sheetFolders');
    expect(byName(t.model.viewFolders, 'Pro statika')?.items).toEqual([]);
    expect(byName(t.model.sheetFolders, 'Statika')).toMatchObject({ prefix: 'D.1.2' });
    const again = preview(t, { source: templateFile(src), parts: { viewFolders: true } });
    expect(previewItem(again, 'viewFolders', 'Pro statika').state).toBe('same');
  });

  it(`${P}: dvě složky výkresů stejného názvu s jinou předponou zůstanou dvě`, () => {
    const [src, t] = [project(1), project(2)];
    for (const prefix of ['D.1', 'D.2']) src.run('sheetFolder.create', { name: 'Detaily', prefix });
    take(t, src, 'sheetFolders');
    const made = Object.values(t.model.sheetFolders).filter((f) => f.name === 'Detaily');
    expect(made.map((f) => f.prefix)).toEqual(['D.1', 'D.2']);
    expect(new Set(Object.values(t.model.sheetFolders).map((f) => f.order)).size).toBe(
      Object.keys(t.model.sheetFolders).length,
    );
  });

  it(`${P}: hodnoty klienta a stavby v projektu převzetí nezmění ani nepřinese`, () => {
    const [src, t] = [project(1), project(2)];
    src.run('project.setInfo', { values: { clientName: 'Rodina Vzorova', officeName: 'Ateliér Vzor' } });
    t.run('project.setInfo', { values: { clientName: 'Jan Ukázka' } });
    t.run('project.applyStandards', { source: templateFile(src) });
    expect(t.model.project.info?.values).toEqual({ clientName: 'Jan Ukázka', officeName: 'Ateliér Vzor' });
  });
});
