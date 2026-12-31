// Místní úpravy pohledu zapamatované u stylu (návrh docs/STAV-rezy.md, schváleno 2026-12-31).
import { describe, expect, it } from 'vitest';
import type { Id } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/index.ts';
import { packStandards } from '../standards/package.ts';
import { fixture, room, type Fixture } from '../testing/fixture.ts';
import { allLocals } from './by-style.ts';
import type { GraphicView } from './types.ts';

const T = 'STAV-rezy / místní úpravy u stylu';

interface Kind {
  readonly name: string;
  readonly make: (f: Fixture) => Id;
  readonly get: (f: Fixture, id: Id) => GraphicView;
  readonly restyle: (f: Fixture, id: Id, styleId: Id) => void;
}

const KINDS: readonly Kind[] = [
  {
    name: 'půdorys',
    make: (f) => f.viewId,
    get: (f, id) => f.model.views[id]!,
    restyle: (f, viewId, styleId) => f.run('view.setStyle', { viewId, styleId }),
  },
  {
    name: 'půdorys hromadně',
    make: (f) => f.viewId,
    get: (f, id) => f.model.views[id]!,
    restyle: (f, id, styleId) => f.run('view.setMany', { viewIds: [id], styleId }),
  },
  {
    name: 'řez',
    make: (f) => f.run('section.create', { start: { x: -1000, y: 2000 }, end: { x: 7000, y: 2000 } })[0]!,
    get: (f, id) => f.model.sections[id]!,
    restyle: (f, sectionId, styleId) => f.run('section.update', { sectionId, styleId }),
  },
  {
    name: '3D pohled',
    make: (f) => Object.keys(f.model.views3d)[0]!,
    get: (f, id) => f.model.views3d[id]!,
    restyle: (f, viewId, styleId) => f.run('view3d.setStyle', { viewId, styleId }),
  },
  {
    name: 'pohled místnosti',
    make: (f) => {
      const [roomId] = f.run('room.create', { storeyId: f.storeyId, point: { x: 3000, y: 2000 } });
      return f.run('roomElevation.create', { roomId })[0]!;
    },
    get: (f, id) => f.model.roomElevations[id]!,
    restyle: (f, roomElevationId, styleId) => f.run('roomElevation.update', { roomElevationId, styleId }),
  },
];

function scene(k: Kind) {
  const f = fixture();
  room(f);
  const id = k.make(f);
  const own = k.get(f, id).styleId;
  const other = Object.keys(f.model.display.styles).find((s) => s !== own)!;
  /** Pravidlo jen pro pohled – místní úprava, kterou umí všechny druhy kromě pohledu místnosti. */
  const [ruleId = ''] = f.run('rule.create', {
    name: 'Trámy červeně',
    conditions: [{ property: 'category', op: 'eq', value: 'beam' }],
    effect: { lineColor: '#c62828' },
  });
  const tweak = () =>
    k.name === 'pohled místnosti'
      ? f.run('roomElevation.update', { roomElevationId: id, detail: 'coarse' })
      : f.run('view.setRules', { viewId: id, ruleIds: [ruleId] });
  return { f, id, own, other, ruleId, tweak, get: () => k.get(f, id), to: (s: Id) => k.restyle(f, id, s) };
}

describe(T, () => {
  it.each(KINDS)(`${T}: $name – přepnutí úpravy odloží, návrat je vrátí`, (k) => {
    const c = scene(k);
    c.tweak();
    const local = c.get().local;
    expect(Object.keys(local)).toHaveLength(1);
    c.to(c.other);
    expect(c.get().local).toEqual({});
    expect(c.get().localByStyle).toEqual({ [c.own]: local });
    expect(checkIntegrity(c.f.model)).toEqual([]);
    c.to(c.own);
    expect(c.get().local).toEqual(local);
    expect(c.get().localByStyle).toBeUndefined();
  });

  it(`${T}: „Vrátit styl“ smaže jen úpravy u aktivního stylu`, () => {
    const c = scene(KINDS[0]!);
    c.tweak();
    c.to(c.other);
    c.tweak();
    c.f.run('view.resetToStyle', { viewId: c.id });
    expect(c.get().local).toEqual({});
    c.to(c.own);
    expect(c.get().local).toEqual({ ruleIds: [c.ruleId] });
    expect(c.get().localByStyle).toBeUndefined();
  });

  it(`${T}: zamčený pohled odložené úpravy nevrátí, ale nezapomene je`, () => {
    const c = scene(KINDS[0]!);
    const [saved = ''] = c.f.run('view.save', { viewId: c.id });
    c.f.run('view.setRules', { viewId: saved, ruleIds: [c.ruleId] });
    c.f.run('view.setStyle', { viewId: saved, styleId: c.other });
    c.f.run('view.setLock', { viewId: saved, locked: true });
    c.f.run('view.setStyle', { viewId: saved, styleId: c.own });
    const v = c.f.model.views[saved]!;
    expect([v.local, v.localByStyle]).toEqual([{}, { [c.own]: { ruleIds: [c.ruleId] } }]);
    // Přepnutí zamčeného pohledu pryč a zpět je nesmí smazat, vrátí je odemčení.
    c.f.run('view.setStyle', { viewId: saved, styleId: c.other });
    c.f.run('view.setStyle', { viewId: saved, styleId: c.own });
    c.f.run('view.setLock', { viewId: saved, locked: false });
    expect(c.f.model.views[saved]?.local).toEqual({ ruleIds: [c.ruleId] });
    expect(c.f.model.views[saved]?.localByStyle).toBeUndefined();
  });

  it(`${T}: smazaný styl a smazané pravidlo zmizí i z odložených úprav`, () => {
    const c = scene(KINDS[0]!);
    c.tweak();
    c.to(c.other);
    c.f.run('rule.delete', { ruleId: c.ruleId });
    expect(allLocals(c.get())).toEqual([{}]);
    c.f.editor.undo();
    expect(c.get().localByStyle?.[c.own]).toEqual({ ruleIds: [c.ruleId] });
    const third = Object.keys(c.f.model.display.styles).find((s) => s !== c.own && s !== c.other)!;
    c.f.run('style.delete', { styleId: c.own, replaceWith: third });
    expect(c.get().localByStyle).toBeUndefined();
    expect(checkIntegrity(c.f.model)).toEqual([]);
  });

  it(`${T}: smazaný styl nahrazený stylem s odloženými úpravami je pohledu vrátí`, () => {
    const c = scene(KINDS[0]!);
    c.tweak();
    c.to(c.other);
    c.f.run('style.delete', { styleId: c.other, replaceWith: c.own });
    expect([c.get().styleId, c.get().local]).toEqual([c.own, { ruleIds: [c.ruleId] }]);
    expect(c.get().localByStyle).toBeUndefined();
  });

  it(`${T}: převzetí uloženého pohledu nepřidá styl, který si pohled jen pamatuje`, () => {
    const c = scene(KINDS[0]!);
    c.tweak();
    c.to(c.other);
    const [saved = ''] = c.f.run('view.save', { viewId: c.id, name: 'Výkres' });
    const pack = packStandards(c.f.model, c.f.model, { views: [saved] });
    expect(Object.keys(pack.model.display.styles)).toEqual([c.other]);
    expect(pack.model.views[saved]?.localByStyle).toBeUndefined();
  });

  it(`${T}: kopie pohledu a načtené nastavení okna mají odložené úpravy také`, () => {
    const c = scene(KINDS[0]!);
    c.tweak();
    c.to(c.other);
    const [copy = ''] = c.f.run('view.save', { viewId: c.id });
    expect(c.f.model.views[copy]?.localByStyle).toEqual(c.get().localByStyle);
    const [plain = ''] = c.f.run('view.create', { storeyId: c.f.storeyId, styleId: c.own });
    c.f.run('view.loadSettings', { viewId: copy, fromViewId: plain });
    expect(c.f.model.views[copy]?.localByStyle).toBeUndefined();
  });
});
