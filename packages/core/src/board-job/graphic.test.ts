// Grafika na ploše dílce rukou (navrh-atyp-nabytek-2 3.12, atyp A6): plán kliku a příkaz dají totéž, přichycení ke středu
// a hranám, řídicí kóta, výběr pod kurzorem.
import { describe, expect, it } from 'vitest';
import { LOGO_SVG, pngData } from '../asset/testing.ts';
import { cabinetDecals, decalOutlines } from '../cabinet/graphic-decals.ts';
import { boardFace, graphicCentre, graphicEdges, graphicsOf, outerGraphicSide } from '../cabinet/graphic.ts';
import type { Cabinet } from '../cabinet/types.ts';
import { vec } from '../geometry/index.ts';
import { boardSides, type FaceSpot } from '../item/face-spot.ts';
import { editorGraphicAt, graphicViewRing, viewGraphicLines } from '../item/editor-graphics.ts';
import { fixture } from '../testing/fixture.ts';
import { atParams, graphicSpot, placeGraphic } from './graphic.ts';
import { planBoardJob } from './plan.ts';
import type { GraphicJob, JobAim } from './types.ts';

const A6 = 'navrh-atyp-nabytek-2 3.12 / A6';
const must = <T>(v: T | undefined | null): T => v ?? expect.fail('Chybí očekávaná hodnota');

function rig(angle = 0) {
  const f = fixture();
  const size = { width: 900, height: 800, depth: 500, shelves: 1, doors: 1, plinth: 80 };
  const id = must(
    f.run('cabinet.create', { storeyId: f.storeyId, point: vec(1000, 500), angle, ...size })[0],
  );
  const c = () => f.model.cabinets[id] as Cabinet;
  const door = () => must(c().boards.find((b) => b.role === 'door'));
  const plan = (j: GraphicJob, spot: Omit<FaceSpot, 'seen'>, aim: JobAim = { tol: 0 }) =>
    must(planBoardJob(f.model, c(), j, { ...spot, seen: 'both' }, aim));
  const click = (p: ReturnType<typeof plan>) => {
    f.run(p.command.name, p.command.params);
    return must(graphicsOf(c()).at(-1));
  };
  return { f, id, c, door, plan, click };
}
const TEXT: GraphicJob = { kind: 'graphic', graphic: { text: 'BAR', height: 40 } };

describe(`${A6}: klik na plochu`, () => {
  it.each([0, 37])(`${A6}: na každé straně každého dílce klik = náhled (skříň natočená o %s°)`, (angle) => {
    const t = rig(angle);
    for (const b of t.c().boards)
      for (const side of boardSides(b)) {
        const p = t.plan(TEXT, { host: { board: [t.id, b.id] }, side, u: b.length * 0.4, v: b.width * 0.6 });
        expect(p.problem, `${b.name} ${side}`).toBeNull();
        const { f } = t.click(p);
        expect(f).toMatchObject({ host: b.id, side });
        const lines = must([...cabinetDecals(t.f.model, { ...t.c(), fittings: [f] }).values()].flat()[0]);
        // Příkaz ukládá na desetiny milimetru.
        const [a, z] = [p.lines.flat(), decalOutlines(lines).flat()];
        a.forEach((q, i) => {
          const r = must(z[i]);
          expect(Math.hypot(q.x - r.x, q.y - r.y, q.z - r.z)).toBeLessThan(0.2);
        });
        t.f.editor.undo();
      }
  });

  it(`${A6}: blízko středu dílce se přichytí a kóta je od osy; jinde celé milimetry zleva a shora`, () => {
    const t = rig();
    const d = t.door();
    const at = { host: { board: [t.id, d.id] as const }, side: 'front' as const };
    const mid = t.plan(TEXT, { ...at, u: d.length / 2 + 6, v: d.width / 2 - 5 }, { tol: 10 });
    expect(mid.command.params).toMatchObject({ centerX: 0, centerY: 0 });
    expect(mid.label).toBe('vodorovně osa, svisle osa');
    expect(mid.guides).toHaveLength(2);
    const free = t.plan(TEXT, { ...at, u: 301.37, v: 402.61 }, { tol: 10 });
    const { left, top } = free.command.params as { left: number; top: number };
    expect([left % 1, top % 1]).toEqual([0, 0]);
    expect(free.spans.map((s) => Math.round(s.mm * 10) / 10)).toEqual([left, top]);
  });

  it(`${A6}: psaná vzdálenost od hran je řídicí kóta, i na zádech viděných zezadu`, () => {
    const t = rig();
    const back = must(t.c().boards.find((b) => b.role === 'back'));
    for (const [b, side] of [
      [t.door(), 'front'],
      [back, 'back'],
    ] as const) {
      const spot = { host: { board: [t.id, b.id] as const }, side, u: 200, v: 200 };
      const p = t.plan(TEXT, spot, { tol: 10, left: 55, top: 70 });
      expect(p.command.params).toMatchObject({ left: 55, top: 70 });
      const { f } = t.click(p);
      expect(graphicEdges(boardFace(b, side), f.graphic)).toMatchObject({ left: 55, top: 70 });
    }
  });

  it(`${A6}: sousední piktogram na téže ploše přichytí osu`, () => {
    const t = rig();
    const d = t.door();
    t.f.run('cabinet.addGraphic', { cabinetId: t.id, host: d.id, symbol: 'plast', height: 90, left: 40, top: 111 }); // prettier-ignore
    const [{ f }] = graphicsOf(t.c()) as [ReturnType<typeof graphicsOf>[number]];
    const y = graphicCentre(boardFace(d, 'front'), f.graphic).y;
    const spot = { host: { board: [t.id, d.id] as const }, side: 'front' as const, u: 260, v: y + 4 };
    const p = t.plan({ kind: 'graphic', graphic: { symbol: 'bio', height: 60 } }, spot, { tol: 8 });
    expect(p.label).toContain('osa sousedního kusu');
  });

  it(`${A6}: velké logo, frézovaný obrázek a prázdný text řeknou proč, příkaz se nepustí`, () => {
    const t = rig();
    const d = t.door();
    const spot = { host: { board: [t.id, d.id] as const }, side: 'front' as const, u: 200, v: 200 };
    const add = (name: string, data: string) => {
      const r = t.f.editor.execute('asset.add', { name, data });
      return r.ok ? String(r.output?.['assetId']) : '';
    };
    const [svg, png] = [add('a.svg', LOGO_SVG), add('a.png', pngData(9, 3))];
    const why = (graphic: GraphicJob['graphic']) => t.plan({ kind: 'graphic', graphic }, spot).problem;
    expect(why({ assetId: svg, width: 2000 })).toMatch(/přesahuje/);
    expect(why({ assetId: png, technique: 'mill' })).toMatch(/PNG/);
    expect(why({ text: ' ' })).toMatch(/Napište/);
  });
});

describe(`${A6}: přesun a výběr`, () => {
  it(`${A6}: přesouvaná grafika si nechá velikost, provedení a kótu od pravé hrany`, () => {
    const t = rig();
    const d = t.door();
    const p = { cabinetId: t.id, host: d.id, symbol: 'plast', height: 90, right: 40, bottom: 60 };
    t.f.run('cabinet.addGraphic', { ...p, technique: 'print', angle: 30 });
    const own = must(graphicsOf(t.c())[0]).f;
    const c0 = graphicCentre(boardFace(d, 'front'), own.graphic);
    const r = placeGraphic(t.f.model, t.c(), d, own, { x: c0.x - 25, y: c0.y + 13 }, { tol: 3 });
    expect(atParams(r.at)).toEqual({ right: 65, bottom: 73 });
    t.f.run('cabinet.updateGraphic', { cabinetId: t.id, graphicId: own.id, ...atParams(r.at) });
    const { at: _, ...rest } = own.graphic;
    expect(must(graphicsOf(t.c())[0]).f.graphic).toMatchObject(rest);
  });

  it(`${A6}: přesunout jinam změní dílec a plochu, neudělá druhou`, () => {
    const t = rig();
    t.f.run('cabinet.addGraphic', { cabinetId: t.id, host: t.door().id, text: 'BAR', height: 40 });
    const id = must(graphicsOf(t.c())[0]).f.id;
    const side = must(t.c().boards.find((b) => b.gen === 'side-l'));
    const spot = { host: { board: [t.id, side.id] as const }, side: 'left' as const, u: 250, v: 300 };
    t.click(t.plan({ kind: 'graphic', graphic: {}, moving: id }, spot));
    expect(graphicsOf(t.c()).map((x) => [x.f.id, x.b.id, x.f.side])).toEqual([[id, side.id, 'left']]);
  });

  it(`${A6}: v pohledu se vybere grafika pod kurzorem, schovaná za dvířky ne`, () => {
    const t = rig();
    const shelf = must(t.c().boards.find((b) => b.role === 'back'));
    t.f.run('cabinet.addGraphic', {
      cabinetId: t.id,
      host: shelf.id,
      symbol: 'bio',
      height: 90,
      side: 'front',
      top: 60,
    });
    const inner = must(graphicsOf(t.c())[0]);
    const [a, , q] = graphicViewRing(inner.b, inner.f, 'front') as [vec2, vec2, vec2];
    const mid = { x: (a.x + q.x) / 2, y: (a.y + q.y) / 2 };
    expect(editorGraphicAt(t.c(), 'front', mid, 1)).toBeNull();
    expect(editorGraphicAt(t.c(), 'front', mid, 1, (b) => b.role === 'door')).toBe(`fit:${inner.f.id}`);
    expect(editorGraphicAt(t.c(), 'plan', mid, 1)).toBeNull();
    expect(graphicSpot(t.c(), inner.b, inner.f)).toMatchObject({ side: 'front' });
  });
});
type vec2 = { x: number; y: number };

describe(`${A6}: velká kresba editoru`, () => {
  const count = (t: ReturnType<typeof rig>, view: 'front' | 'section' | 'plan', bare = false) =>
    viewGraphicLines(t.f.model, t.c(), view, bare ? (b) => b.role === 'door' : undefined).length;

  it('připomínka 2026-12-27: řez ukáže grafiku na boku, ke kterému se dívá', () => {
    const seen = (gen: string, side: string) => {
      const t = rig();
      const host = must(t.c().boards.find((b) => b.gen === gen)).id;
      t.f.run('cabinet.addGraphic', { cabinetId: t.id, host, symbol: 'bio', height: 90, side });
      return count(t, 'section') > 0;
    };
    expect([seen('side-l', 'right'), seen('side-r', 'left')]).toEqual([true, false]);
  });

  it(`${A6}: pohled ukáže obrysy kresby, ne obdélník; na dvířkách jen s dvířky, uvnitř jen bez nich`, () => {
    const t = rig(30);
    const add = (host: string, p: object) => t.f.run('cabinet.addGraphic', { cabinetId: t.id, host, ...p });
    add(t.door().id, { symbol: 'plast', height: 90, left: 30, top: 30 });
    const rings = viewGraphicLines(t.f.model, t.c(), 'front');
    expect(rings.flat().length).toBeGreaterThan(20);
    const g = must(graphicsOf(t.c())[0]);
    const [a, , z] = graphicViewRing(g.b, g.f, 'front') as [vec2, vec2, vec2];
    for (const q of rings.flat()) {
      expect(q.x).toBeGreaterThan(a.x - 0.2);
      expect(q.x).toBeLessThan(z.x + 0.2);
      expect(q.y).toBeGreaterThan(a.y - 0.2);
      expect(q.y).toBeLessThan(z.y + 0.2);
    }
    expect(count(t, 'front', true)).toBe(0);
    const back = must(t.c().boards.find((b) => b.role === 'back'));
    add(back.id, { symbol: 'bio', height: 90, side: 'front', top: 60 });
    expect([count(t, 'front') === rings.length, count(t, 'front', true) > 0]).toEqual([true, true]);
    expect([count(t, 'section'), count(t, 'plan')]).toEqual([0, 0]);
  });

  it(`${A6}: doraz na kraj desky je 0 mm, žádný zbytek`, () => {
    const t = rig();
    const d = t.door();
    const spot = {
      host: { board: [t.id, d.id] as const },
      side: 'front' as const,
      u: d.length + 90,
      v: 400.3,
    };
    expect(t.plan(TEXT, spot, { tol: 1 }).command.params).toMatchObject({ right: 0 });
  });

  it(`${A6}: čelo pultu má výchozí plochu k návštěvníkovi, záda skříně dovnitř`, () => {
    const t = rig();
    const [id = ''] = t.f.run('cabinet.createFromTemplate', { template: 'counter', storeyId: t.f.storeyId, point: vec(5000, 0) }); // prettier-ignore
    const c = t.f.model.cabinets[id] as Cabinet;
    const front = must(c.boards.find((b) => b.name === 'čelní deska'));
    expect(outerGraphicSide(c, front)).toBe('back');
    expect(outerGraphicSide(t.c(), must(t.c().boards.find((b) => b.role === 'back')))).toBe('front');
    expect(outerGraphicSide(t.c(), t.door())).toBe('front');
  });
});

it(`${A6}: háčky písmen se musí vejít na desku také`, () => {
  const t = rig();
  const add = (top: number) =>
    t.f.run('cabinet.addGraphic', { cabinetId: t.id, host: t.door().id, text: 'ŠŇŮRY', height: 60, top });
  expect(() => add(0)).toThrow(/Háčky/);
  expect(() => add(40)).not.toThrow();
});
