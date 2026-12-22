// Pravidla panelu Vrstvy v jádru (docs/maketa-panel-hladin.md, část 4) a příkaz, kterým je zapíše myš i AI.
import { describe, expect, it } from 'vitest';
import type { Id } from '../ids/index.ts';
import type { LayerMode } from '../style/types.ts';
import { vec } from '../geometry/index.ts';
import { fixture, room } from '../testing/fixture.ts';
import { comboLayerState, layerState } from './effective.ts';
import { layerCounts } from './layer-counts.ts';
import {
  isSoloLayer,
  layerRowState,
  layersToLock,
  layersToMode,
  lockableLayers,
  restoreLayers,
  soloLayer,
  unifyLayer,
  type LayerReader,
  type LayerStatesPatch,
} from './layer-panel.ts';

const P = 'maketa-panel-hladin';

function scene() {
  const f = fixture();
  const d = () => f.model.display;
  const view = () => f.model.views[f.viewId]!;
  const id = (key: string) => Object.values(d().layers).find((l) => l.key === key)!.id;
  const r: LayerReader = {
    own: (x) => layerState(d(), view(), x),
    base: (x) => comboLayerState(d(), view(), x),
  };
  const apply = (states: LayerStatesPatch) => f.run('view.setLayerStates', { viewId: f.viewId, states });
  const set = (key: string, mode: LayerMode) => apply({ [id(key)]: { mode } });
  const row = (key: string) => layerRowState(d(), r.own, id(key));
  const local = () => view().local.layerStates ?? {};
  return { f, d, id, r, apply, set, row, local };
}

describe(`${P}: co řádek vrstvy ukazuje`, () => {
  it(`${P} / pravidlo 2: skrytý a šedý rodič přebije podkategorie, svůj stav si pamatují`, () => {
    const s = scene();
    s.set('walls', 'hidden');
    expect(s.row('walls.walls')).toMatchObject({ mode: 'normal', greyBy: null });
    expect(s.row('walls.walls').hiddenBy?.name).toBe('Stěny a sloupy');
    s.set('walls', 'halftone');
    expect(s.row('walls.walls')).toMatchObject({ mode: 'normal', hiddenBy: null });
    expect(s.row('walls.walls').greyBy?.name).toBe('Stěny a sloupy');
    // Vlastní Skrytá se šedým rodičem nemění.
    s.set('walls.columns', 'hidden');
    expect(s.row('walls.columns')).toMatchObject({ mode: 'hidden', greyBy: null });
  });

  it(`${P} / pravidlo 3: smíšený stav rodiče počítá podkategorie, které jsou vidět jinak`, () => {
    const s = scene();
    expect(s.row('walls')).toMatchObject({ mixed: {}, uniform: true });
    s.set('walls.columns', 'hidden');
    expect(s.row('walls')).toMatchObject({ mixed: { hidden: 1 }, uniform: false });
    // Šedý rodič zešedí i normální podkategorie – ty jiné nejsou; skrytý rodič značku nemá.
    s.set('walls', 'halftone');
    expect(s.row('walls').mixed).toEqual({ hidden: 1 });
    s.set('walls', 'hidden');
    expect(s.row('walls')).toMatchObject({ mixed: {}, uniform: false });
  });

  it(`${P} / pravidlo 3: třetí úroveň se počítá podle cesty (skrytá mezivrstva skryje i své děti)`, () => {
    const s = scene();
    s.apply(layersToMode(s.r, Object.keys(s.d().layers), 'normal'));
    s.set('ann.sectionMarks', 'hidden');
    // Značky řezů a jejich tři podkategorie.
    expect(s.row('ann').mixed).toEqual({ hidden: 4 });
  });

  it(`${P} / pravidlo 11: zámek rodiče platí pro podkategorie, u šraf zámek není`, () => {
    const s = scene();
    s.apply({ [s.id('walls')]: { locked: true } });
    expect(s.row('walls')).toMatchObject({ locked: true, lockedBy: null });
    expect(s.row('walls.walls')).toMatchObject({ locked: false });
    expect(s.row('walls.walls').lockedBy?.name).toBe('Stěny a sloupy');
    const ids = ['walls.walls', 'windows', 'hatches', 'hatches.cut'].map(s.id);
    expect(lockableLayers(s.d(), s.r, ids)).toEqual([s.id('windows')]);
    // Spolu s rodičem se podkategorie přepnou také (tažení přes zámky větve).
    const branch = [s.id('walls'), s.id('walls.walls')];
    expect(lockableLayers(s.d(), s.r, branch)).toEqual(branch);
  });
});

describe(`${P}: co zapíše klik`, () => {
  it(`${P} / pravidlo 1: klik na aktivní ikonu nic nemění, hromadně se zapíšou jen změněné vrstvy`, () => {
    const s = scene();
    expect(layersToMode(s.r, [s.id('doors')], 'normal')).toEqual({});
    s.set('windows', 'hidden');
    expect(layersToMode(s.r, [s.id('doors'), s.id('windows')], 'hidden')).toEqual({
      [s.id('doors')]: { mode: 'hidden' },
    });
  });

  it.each(['normal', 'halftone', 'hidden'] as const)(
    `${P} / pravidlo 3: druhý klik sjednotí podkategorie na stav rodiče (%s)`,
    (mode) => {
      const s = scene();
      s.set('walls', mode);
      s.set('walls.columns', mode === 'hidden' ? 'halftone' : 'hidden');
      s.apply(unifyLayer(s.d(), s.r, s.id('walls')));
      expect(s.row('walls')).toMatchObject({ mode, mixed: {}, uniform: true });
      expect(unifyLayer(s.d(), s.r, s.id('walls'))).toEqual({});
    },
  );

  it(`${P} / pravidlo 4: víc vrstev najednou je jeden krok Zpět`, () => {
    const s = scene();
    const ids = ['rooms', 'furniture', 'site', 'windows'].map(s.id);
    s.apply(layersToMode(s.r, ids, 'hidden'));
    expect(ids.every((id) => !s.r.own(id).visible)).toBe(true);
    s.f.editor.undo();
    expect(s.local()).toEqual({});
  });

  it(`${P} / pravidlo 7: jen tato skryje ostatní téže úrovně, druhý Alt + klik je vrátí`, () => {
    const s = scene();
    const siblings = ['walls', 'windows', 'doors', 'slabs'].map(s.id);
    s.set('slabs', 'halftone');
    const before = new Map(siblings.map((id) => [id, s.r.own(id)] as const));
    const saved = new Map<Id, LayerMode>(siblings.map((id) => [id, s.row(s.d().layers[id]!.key!).mode]));
    s.apply(soloLayer(s.r, s.id('windows'), siblings));
    expect(isSoloLayer(s.r, s.id('windows'), siblings)).toBe(true);
    expect(s.row('walls').mode).toBe('hidden');
    s.apply(restoreLayers(s.r, saved));
    for (const id of siblings) expect(s.r.own(id)).toEqual(before.get(id));
    // Vrácené vrstvy nejsou místní úpravou – zůstala jen šedá z doby před tím.
    expect(Object.keys(s.local())).toEqual([s.id('slabs')]);
  });

  it(`${P} / pravidlo 9: vrstva zpět na stavu podle stylu ztratí místní úpravu; ostatní zůstanou`, () => {
    const s = scene();
    s.set('windows', 'halftone');
    s.set('doors', 'hidden');
    s.apply({ [s.id('windows')]: null });
    expect(Object.keys(s.local())).toEqual([s.id('doors')]);
    expect(layersToMode(s.r, [s.id('doors')], 'normal')).toEqual({ [s.id('doors')]: null });
    s.apply({ [s.id('doors')]: null });
    expect(s.f.model.views[s.f.viewId]!.local.layerStates).toBeUndefined();
  });

  it(`${P} / pravidlo 11: zámek více vrstev přeskočí šrafy a podkategorie zamčeného rodiče`, () => {
    const s = scene();
    s.apply({ [s.id('walls')]: { locked: true } });
    const ids = ['walls.walls', 'windows', 'hatches'].map(s.id);
    expect(layersToLock(s.d(), s.r, ids, true)).toEqual({ [s.id('windows')]: { locked: true } });
  });

  it(`${P} / pravidlo 9: vrací jen null; false, 0, text ani pole místo stavu příkaz nepřijme`, () => {
    const s = scene();
    s.set('doors', 'hidden');
    for (const bad of [false, 0, '', 'hidden', [], undefined]) {
      const states = { [s.id('doors')]: bad };
      const r = s.f.editor.execute('view.setLayerStates', { viewId: s.f.viewId, states });
      expect(r, String(bad)).toMatchObject({ ok: false, error: { code: 'invalid-params' } });
    }
    expect(s.r.own(s.id('doors')).visible).toBe(false);
  });

  it(`${P}: kombinace vrstev nemá co vracet – null příkaz odmítne`, () => {
    const s = scene();
    const combinationId = Object.keys(s.d().layerCombinations)[0]!;
    const r = s.f.editor.execute('layerCombination.setStates', {
      combinationId,
      states: { [s.id('doors')]: null },
    });
    expect(r.ok).toBe(false);
  });
});

it(`${P} / tabulka 1, počet prvků: Úpravy povrchů počítají úpravy přiřazené místnostem podlaží`, () => {
  const s = scene();
  room(s.f);
  const [roomId] = s.f.run('room.create', {
    storeyId: s.f.storeyId,
    point: vec(2000, 1500),
    name: 'Koupelna',
  });
  const count = () => layerCounts(s.f.model, s.f.storeyId).get(s.id('finishes')) ?? 0;
  expect(count()).toBe(0);
  const typeId = (kind: string) => Object.values(s.f.model.coveringTypes).find((t) => t.kind === kind)!.id;
  s.f.run('covering.assign', { roomId, place: 'floor', typeId: typeId('floor-tiles') });
  expect(count()).toBe(1);
});
