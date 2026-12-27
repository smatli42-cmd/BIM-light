// Řez editoru skříně ukazuje vše za rovinou ve směru pohledu (připomínka uživatele 2026-12-27: „v řezu v editoru
// nábytku není vidět, kam směřuje pohled, a není v něm vidět výsuvná šatní tyč“) – po druzích z celého katalogu.
import {
  boardBox,
  cabinetBox,
  cabinetFrame,
  cabinetSolids,
  editorBoardRects,
  editorBoardsAt,
  editorSpot,
  FITTING_KINDS,
  INSIDE_KINDS,
  toLocal,
  viewMap,
  type Cabinet,
  type FittingKind,
  type Id,
  type InsideKind,
} from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { cutCabinet } from '../../session/cabinet-cut.ts';
import { Session } from '../../session/session.ts';
import { drawingOf } from './editor-drawing.ts';
import { sectionLines } from './section-lines.ts';
import { boxOf } from './view-shapes.ts';

const P = 'připomínka uživatele 2026-12-27 / řez editoru';
const [W, H, D] = [1200, 2000, 600];

/** Skříň jen s korpusem, řez u pravého boku – všechno přidané vlevo je za rovinou. */
function empty(more: Record<string, unknown> = {}) {
  const s = new Session();
  const storeyId = Object.keys(s.model.storeys)[0] as Id;
  const size = { width: W, height: H, depth: D, plinth: 100, shelves: 0, doors: 0 };
  const r = s.run('cabinet.create', { storeyId, point: { x: 700, y: 300 }, angle: 30, ...size, ...more });
  const id = (r.ok ? r.created[0] : '') as Id;
  const run = (name: string, p: Record<string, unknown>) => {
    const got = s.run(name, { cabinetId: id, ...p });
    if (!got.ok) throw new Error(`${name}: ${JSON.stringify(got)}`);
    return got;
  };
  const c = () => s.model.cabinets[id] as Cabinet;
  run('cabinet.setEditorCut', { at: 1150 });
  const board = (ok: (b: Cabinet['boards'][number]) => boolean) => c().boards.find(ok)!.id;
  const left = () => board((b) => b.orientation === 'side' && boardBox(b).x < 10);
  const back = () => board((b) => b.role === 'back');
  return { s, id, run, c, left, back };
}
type Scene = ReturnType<typeof empty>;

const linesOf = (x: Scene) =>
  sectionLines(x.s.model, x.c()).map((l) => ({
    ...l,
    key: JSON.stringify(l.points.map((p) => [Math.round(p.x), Math.round(p.y)])),
  }));

/** Obálky (hloubka, výška) těles, která přibyla. */
function added(x: Scene, had: ReadonlySet<string>) {
  const f = cabinetFrame(x.s.model, x.c());
  return cabinetSolids(x.s.model, x.c())
    .filter((k) => !had.has(k.boardId))
    .map((k) => {
      const ps = k.faces.flat().map((p) => ({ x: toLocal(f, p).y, y: p.z - f.z0 }));
      const [xs, ys] = [ps.map((p) => p.x), ps.map((p) => p.y)];
      return [Math.min(...xs) - 1, Math.max(...xs) + 1, Math.min(...ys) - 1, Math.max(...ys) + 1] as const;
    });
}

/** Přidá věc a ověří, že na jejím místě v řezu přibyly čáry. */
function shows(x: Scene, add: (x: Scene) => void) {
  const had = new Set(cabinetSolids(x.s.model, x.c()).map((k) => k.boardId));
  const before = new Set(linesOf(x).map((l) => l.key));
  add(x);
  const boxes = added(x, had);
  expect(boxes.length).toBeGreaterThan(0);
  const fresh = linesOf(x).filter((l) => !before.has(l.key) && !l.dash);
  const inside = fresh.filter((l) =>
    boxes.some(([x0, x1, y0, y1]) => l.points.every((p) => p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1)),
  );
  expect(inside.length).toBeGreaterThan(0);
}

const hook = (x: Scene) => ({ kind: 'hook', host: x.left(), side: 'right', count: 3, z: 1500 });
const FITTINGS: Record<FittingKind, ((x: Scene) => void) | null> = {
  hook: (x) => x.run('cabinet.addFitting', hook(x)),
  hangerRail: (x) =>
    x.run('cabinet.addFitting', { kind: 'hangerRail', host: x.left(), side: 'right', z: 1500 }),
  mirrorClip: (x) => x.run('cabinet.addAccessory', { kind: 'mirror', host: x.left(), side: 'right' }),
  bracket: (x) => x.run('cabinet.addAccessory', { kind: 'shelf', host: x.left(), side: 'right', z: 900 }),
  pin: (x) => {
    x.run('cabinet.addAccessory', { kind: 'shelf', host: x.back(), width: 400, x: 200, z: 900 });
  },
  upholstery: (x) => x.run('cabinet.addFitting', { kind: 'upholstery', host: x.left(), side: 'right' }),
  led: (x) => x.run('cabinet.addFitting', { kind: 'led', host: x.left(), side: 'right' }),
  caster: (x) => x.run('cabinet.addFitting', { kind: 'caster', host: floor(x) }),
  foot: (x) => x.run('cabinet.addFitting', { kind: 'foot', host: floor(x) }),
  // Podnož patří stolu a grafika leží v ploše desky (kreslí ji viewGraphicLines) – mají vlastní testy kresby.
  base: null,
  graphic: null,
};
const floor = (x: Scene) =>
  [...x.c().boards].filter((b) => b.orientation === 'flat').sort((a, b) => a.z - b.z)[0]!.id;

const ON_BOARD: readonly InsideKind[] = ['boardLeft', 'boardRight', 'boardBoth'];

describe('řez editoru skříně – co je za rovinou', () => {
  // Zdvojená příčka leží přesně za první – v řezu z boku se obě kryjí.
  it.each(INSIDE_KINDS.filter((k) => k !== 'double'))(
    `${P} 1: vnitřek „%s“ za rovinou řezu je vidět`,
    (kind) => {
      const x = empty();
      if (ON_BOARD.includes(kind))
        x.run('cabinet.addInside', { kind: 'divider', point: { x: 600, z: 1000 } });
      const divider = x.c().boards.find((b) => b.orientation === 'side' && Math.abs(b.x - 591) < 40)?.id;
      shows(x, () =>
        x.run('cabinet.addInside', {
          ...{ kind, point: { x: 300, z: 1000 } },
          ...(ON_BOARD.includes(kind) && { boardId: divider }),
        }),
      );
    },
  );

  it.each(FITTING_KINDS.filter((k) => FITTINGS[k]))(
    `${P} 1: kování „%s“ za rovinou řezu je vidět`,
    (kind) => {
      const legs = kind === 'caster' || kind === 'foot';
      shows(empty(legs ? { plinth: 0, elevation: 100 } : {}), FITTINGS[kind]!);
    },
  );

  it(`${P} 1: zásuvky, dvířka, zasklení a nožky za rovinou řezu jsou vidět`, () => {
    shows(empty(), (x) => x.run('cabinet.setSpace', { path: [], front: 'drawers', drawers: 3 }));
    shows(empty(), (x) => x.run('cabinet.setSpace', { path: [], front: 'doors' }));
    shows(empty(), (x) => x.run('cabinet.setCorpus', { plinthStyle: 'legs' }));
  });

  it(`${P} 1: spotřebič v přihrádce za rovinou řezu je vidět`, () => {
    const x = empty();
    x.run('cabinet.splitSpace', { path: [], dir: 'cols' });
    const got = x.s.run('item.place', {
      template: 'oven',
      mount: { kind: 'slot', cabinetId: x.id, path: [0] },
    });
    const item = got.ok ? got.created[0] : '';
    x.run('cabinet.setEditorCut', { at: 595 });
    const d = drawingOf(x.s.model, x.id, 'section')!;
    expect(d.primitives.filter((p) => p.source.elementId === item).length).toBeGreaterThan(0);
  });

  it(`${P} 2: řez se dívá doleva – vidět, vybrat i kreslit jde jen to, co je vlevo od roviny; čelo je vlevo`, () => {
    const x = empty();
    x.run('cabinet.addInside', { kind: 'divider', point: { x: 600, z: 1000 } });
    x.run('cabinet.addInside', { kind: 'shortShelf', point: { x: 1000, z: 1500 } });
    const shelf = x.c().boards.at(-1)!;
    const rects = () => editorBoardRects(x.s.model, x.c(), 'section').map((r) => r.boardId);
    x.run('cabinet.setEditorCut', { at: 620 });
    expect(rects()).toContain(x.left());
    expect(rects()).not.toContain(shelf.id);
    x.run('cabinet.setEditorCut', { at: 1180 });
    expect(rects()).toContain(shelf.id);
    const map = viewMap(x.s.model, x.c(), 'section');
    expect(map.to({ x: 0, y: 0 }).x).toBeLessThan(map.to({ x: D, y: 0 }).x);
  });

  it(`${P} 1: bez posunutí jde řez vybranou přihrádkou až za středem, aby ukázal i tyč uprostřed`, () => {
    const x = empty();
    x.run('cabinet.addInside', { kind: 'railPullout', point: { x: 600, z: 1000 } });
    x.run('cabinet.setEditorCut', { at: null });
    const cut = cutCabinet(x.c());
    expect(cut.editorCut).toBeGreaterThan(cabinetBox(cut).dx / 2 + 50);
    expect(editorBoardRects(x.s.model, cut, 'section').some((r) => r.boardId.startsWith('rail:'))).toBe(true);
  });
});

describe('řez editoru skříně – otočený směr', () => {
  const Q = 'připomínka uživatele 2026-12-27 / řez editoru 3';
  const xs = (ps: readonly { x: number }[]) => [
    Math.min(...ps.map((p) => p.x)),
    Math.max(...ps.map((p) => p.x)),
  ];

  it(`${Q}: pohled doprava ukáže pravou polovinu a čelo má na výkrese vpravo; klik míří na totéž`, () => {
    const x = empty();
    x.run('cabinet.setEditorCut', { at: 600 });
    x.run('cabinet.addFitting', hook(x));
    const left = linesOf(x).length;
    x.run('cabinet.setEditorCut', { look: 'right' });
    expect(linesOf(x).length).toBeLessThan(left);
    const [lo, hi] = xs(linesOf(x).flatMap((l) => l.points));
    expect([lo, hi]).toEqual([-D, 0].map((v) => expect.closeTo(v, 0)));
    expect(boxOf(x.c(), 'section')).toMatchObject({ x0: -D, x1: 0 });
    const map = viewMap(x.s.model, x.c(), 'section');
    const front = map.to({ x: 0, y: 1000 });
    const back = map.to({ x: D, y: 1000 });
    expect(front.x).toBeGreaterThan(back.x);
    const right = x.c().boards.find((b) => b.orientation === 'side' && boardBox(b).x > W / 2)!.id;
    const mid = map.to({ x: D / 2, y: 1000 });
    expect(editorBoardsAt(x.s.model, x.c(), 'section', mid)[0]).toBe(right);
    const spot = editorSpot(x.s.model, x.c(), 'section', { x: D / 2, y: 1000 }, 0);
    expect(spot).toMatchObject({ host: { board: [x.id, right] }, side: 'left' });
  });

  it(`${Q}: bez posunutí jde řez za středem přihrádky ve směru pohledu, tyč uprostřed ukáže oba směry`, () => {
    const x = empty();
    x.run('cabinet.setEditorCut', { at: null });
    x.run('cabinet.addInside', { kind: 'railPullout', point: { x: 600, z: 1700 } });
    const at = () => cutCabinet(x.c()).editorCut!;
    const rail = () =>
      editorBoardRects(x.s.model, cutCabinet(x.c()), 'section').some((r) => r.boardId.startsWith('rail'));
    expect([at() > 600, rail()]).toEqual([true, true]);
    x.run('cabinet.setEditorCut', { look: 'right' });
    expect([at() < 600, rail()]).toEqual([true, true]);
  });
});
