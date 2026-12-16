// AI scénář profilu v Editoru 2D (ED5; docs/STAV-editor-2d.md, akceptační list ED5): profil ze šablony jako
// blok účelu Profil, Zaoblit a kóty v bloku (poloměr, k bodu vložení, délka, úhel, průměr) jako řídicí kóty,
// Použít s kontrolou obrysu, šatní tyč s profilem – jen JSON voláními nástrojů, stejně jako myš v okně.
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

type P = { x: number; y: number };
interface Row {
  id: string;
  kind: string;
  owner: { kind: string; blockId?: string };
  shape: { kind: string; path?: { points: P[]; bulges: number[] }; center?: P; radius?: number };
  value?: number;
}
interface Check {
  ok: boolean;
  pending?: boolean;
  issues?: { message: string; at?: P }[];
}
interface Detail {
  id: string;
  kind: string;
  blockId?: string;
  width: number;
  height: number;
  area: number;
  contour: { points: P[]; holes?: unknown[] };
  origin: P;
  check?: Check;
}

const E = 'navrh-editor-2d-2 / ED5';

function setup() {
  const c = start();
  const profile = (id: string) =>
    must(c.ai.call<{ profile?: Detail }>('profile.list', { profileId: id }).profile);
  const drafts = (blockId: string) =>
    c.ai.call<Row[]>('draft.list').filter((d) => d.owner.kind === 'block' && d.owner.blockId === blockId);
  const create = (blockId: string, shape: unknown) =>
    must(c.ai.call<string[]>('draft.create', { blockId, shape, pen: null, lineType: null, color: null })[0]);
  const error = (name: string, args: unknown) => c.ai.raw(name, args).error?.message ?? '';
  return { ...c, profile, drafts, create, error };
}

const line = (a: P, b: P) => ({ kind: 'line', a, b });
const two = (a: string[]) => [must(a[0]), must(a[1])] as const;

describe(`AI scénář: ${E}`, () => {
  it(`${E} 1: Vlys 70 × 20 – Zaoblit R 3, kóta R 3 a k bodu vložení, šířka 70 → 60, drážka zůstane 8 × 10`, () => {
    const c = setup();
    const [pid, blockId] = c.ai.call<string[]>('profile.create', { template: 'vlys-70x20', name: 'Vlys 60' });
    const p0 = c.profile(must(pid));
    expect(p0).toMatchObject({ kind: 'drawn', blockId, width: 70, height: 20, check: { ok: true } });
    const bid = must(blockId);
    const outline = must(c.drafts(bid)[0]);
    // Horní hrana zaoblená R 3 v levém horním rohu (úseky 6 a 7 křivky).
    c.ai.call('draft.fillet', {
      a: { id: outline.id, point: { x: 30, y: 20 } },
      b: { id: outline.id, point: { x: 0, y: 10 } },
      radius: 3,
    });
    const [r3] = c.ai.call<string[]>('draft.dimension', {
      blockId: bid,
      dim: 'radius',
      of: [outline.id],
      near: [{ x: 0.88, y: 19.12 }],
      at: { x: -10, y: 30 },
    });
    expect(c.drafts(bid).find((d) => d.id === r3)?.value).toBe(3);
    // Kóta od bodu vložení (střed 35, 10) k levému dolnímu rohu a celková šířka.
    const [baseDim] = c.ai.call<string[]>('block.addDim', {
      blockId: bid,
      orientation: 'horizontal',
      a: { kind: 'base' },
      b: { kind: 'draft', draftId: outline.id, vertex: 0 },
      offset: -10,
    });
    const [w] = c.ai.call<string[]>('block.addDim', {
      blockId: bid,
      orientation: 'horizontal',
      a: { kind: 'draft', draftId: outline.id, vertex: 0 },
      b: { kind: 'draft', draftId: outline.id, vertex: 1 },
      offset: -20,
    });
    c.ai.call('block.setDimValue', { blockId: bid, dimId: must(w), value: 60 });
    expect(c.profile(must(pid)).check).toMatchObject({ ok: true, pending: true });
    c.ai.call('profile.apply', { profileId: pid });
    const p1 = c.profile(must(pid));
    expect(p1).toMatchObject({ width: 60, height: 20, check: { ok: true, pending: false } });
    // Drážka 8 × 10 jde s hranou: body 50 a 60 na x, 6 a 14 na y.
    const pts = p1.contour.points;
    expect(pts.some((q) => q.x === 50 && q.y === 6)).toBe(true);
    expect(pts.some((q) => q.x === 60 && q.y === 14)).toBe(true);
    const block = c.ai.call<{ dims: { id: string; value: number }[] }>('block.get', { blockId: bid });
    expect(block.dims.find((d) => d.id === baseDim)?.value).toBe(35);
    // Řídicí poloměr: R 3 → R 5 zůstane tečný.
    c.ai.call('draft.setDimValue', { id: r3, value: 5 });
    expect(c.drafts(bid).find((d) => d.id === r3)?.value).toBe(5);
    c.ai.call('profile.apply', { profileId: pid });
    expect(c.profile(must(pid))).toMatchObject({ width: 60, height: 20 });
  });

  it(`${E} 2: obrys ze čtyř čar → uzavřený obrys; mezera 0,5 mm → hláška s místem, profil se nezmění`, () => {
    const c = setup();
    const [pid, bid] = two(c.ai.call<string[]>('profile.create', { name: 'Lišta' }));

    const ids = [
      c.create(bid, line({ x: 0, y: 0 }, { x: 40, y: 0 })),
      c.create(bid, line({ x: 40, y: 0 }, { x: 40, y: 20 })),
      c.create(bid, line({ x: 40, y: 20 }, { x: 0, y: 20 })),
      c.create(bid, line({ x: 0, y: 20 }, { x: 0, y: 0 })),
    ];
    expect(c.profile(pid).check?.ok).toBe(true);
    c.ai.call('profile.apply', { profileId: pid });
    expect(c.profile(pid)).toMatchObject({ width: 40, height: 20, area: 800 });
    c.ai.call('draft.update', { draftIds: [ids[3]], shape: line({ x: 0, y: 20 }, { x: 0, y: 0.5 }) });
    const ch = must(c.profile(pid).check);
    expect(ch.ok).toBe(false);
    expect(must(ch.issues?.[0]).message).toMatch(/^Obrys není uzavřený – mezera 0,5 mm u \[0; 0(,5)?\]$/);
    expect(c.error('profile.apply', { profileId: pid })).toMatch(/mezera 0,5 mm/);
    expect(c.profile(pid)).toMatchObject({ width: 40, height: 20 });
  });

  it(`${E} 3/4: kružnice uvnitř = otvor, kóta průměru je řídicí; úhel otočí hranu i s navazující čarou`, () => {
    const c = setup();
    const [pid, bid] = two(c.ai.call<string[]>('profile.create', { name: 'Klín' }));

    const bottom = c.create(bid, line({ x: 0, y: 0 }, { x: 100, y: 0 }));
    const side = c.create(bid, line({ x: 0, y: 0 }, { x: 0, y: 100 }));
    c.create(bid, line({ x: 0, y: 100 }, { x: 100, y: 0 }));
    const hole = c.create(bid, { kind: 'circle', center: { x: 25, y: 25 }, radius: 8 });
    const [dd] = c.ai.call<string[]>('draft.dimension', {
      blockId: bid,
      dim: 'diameter',
      of: [hole],
      at: { x: 40, y: 40 },
    });
    c.ai.call('draft.setDimValue', { id: dd, value: 20 });
    const [ang] = c.ai.call<string[]>('draft.dimension', {
      blockId: bid,
      dim: 'angle',
      of: [bottom, side],
      near: [
        { x: 50, y: 0 },
        { x: 0, y: 50 },
      ],
      at: { x: 20, y: 20 },
    });
    c.ai.call('draft.setDimValue', { id: ang, value: 80 });
    expect(c.profile(pid).check?.ok).toBe(true);
    c.ai.call('profile.apply', { profileId: pid });
    const p = c.profile(pid);
    expect(p.contour.holes?.length).toBe(1);
    expect(c.drafts(bid).find((d) => d.id === ang)?.value).toBe(80);
    const tip = { x: 100 * Math.sin(Math.PI / 18), y: 100 * Math.cos(Math.PI / 18) };
    expect(p.contour.points.some((q) => Math.hypot(Math.abs(q.x) - tip.x, q.y - tip.y) < 0.01)).toBe(true);
    // Křížení: čára přes obrys → hláška s místem.
    c.create(bid, line({ x: -10, y: 50 }, { x: 50, y: 50 }));
    expect(c.error('profile.apply', { profileId: pid })).toMatch(/Obrys není uzavřený|protínají/);
  });

  it(`${E} 7/8: šatní tyč s profilem; používaný profil ani jeho blok smazat nejde; kopie a parametrický`, () => {
    const c = setup();
    const [left] = room(c);
    const tube = must(c.ai.call<string[]>('profile.create', { template: 'tube-25', name: 'Trubka' })[0]);
    expect(c.profile(tube)).toMatchObject({ kind: 'param', width: 25, height: 25 });
    c.ai.call('profile.update', { profileId: tube, dims: { d: 30 } });
    const [draw] = c.ai.call<string[]>('profile.toDrawn', { profileId: tube });
    const drawn = c.profile(tube);
    expect(drawn).toMatchObject({ kind: 'drawn', blockId: draw, width: 30, height: 30 });
    expect(c.drafts(must(draw)).map((d) => d.kind)).toEqual(['circle', 'circle']);
    const cab = must(
      c.ai.call<string[]>('cabinet.create', {
        wallId: left,
        point: { x: 200, y: 1200 },
        ...{ width: 1000, height: 2236, depth: 600, plinth: 0, shelves: 0, doors: 0, name: 'Šatna' },
      })[0],
    );
    c.ai.call('cabinet.setRails', { cabinetId: cab, path: [], rails: [{ kind: 'fixed', profileId: tube }] });
    const rail = () =>
      must(
        c.ai.call<{ spaces: { rails: { profile?: { name: string; width: number } }[] }[] }>(
          'cabinet.spaces',
          { cabinetId: cab },
        ).spaces[0]?.rails[0],
      );
    expect(rail().profile).toMatchObject({ name: 'Trubka', width: 30 });
    expect(c.error('profile.delete', { profileId: tube })).toMatch(/používá šatní tyč \(Šatna\)/);
    expect(c.error('block.delete', { blockId: draw })).toMatch(/kresba profilu „Trubka“/);
    c.ai.call('profile.update', { profileId: tube, name: 'Tyč 30' });
    expect(rail().profile?.name).toBe('Tyč 30');
    const [copy, copyBlock] = c.ai.call<string[]>('profile.duplicate', { profileId: tube });
    expect(c.profile(must(copy))).toMatchObject({ name: 'Tyč 30 (2)', blockId: copyBlock, width: 30 });
    c.ai.call('profile.delete', { profileId: copy });
    expect(c.ai.call<{ blocks: { id: string }[] }>('block.list').blocks.some((b) => b.id === copyBlock)).toBe(
      false,
    );
  });
});

describe(`AI scénář: ${E} – kontrola rozdílu`, () => {
  it(`${E} kontrola rozdílu: blok profilu přejmenuje jen profile.update (volné jméno), block.update ho odmítne`, () => {
    const c = setup();
    c.ai.call('block.create', { name: 'Lišta' });
    const [pid, bid] = two(c.ai.call<string[]>('profile.create', { name: 'Profil' }));
    expect(c.error('block.update', { blockId: bid, name: 'Jiný' })).toMatch(/kresba profilu/);
    c.ai.call('profile.update', { profileId: pid, name: 'Lišta' });
    const names = c.ai.call<{ blocks: { name: string }[] }>('block.list').blocks.map((b) => b.name);
    expect(names.sort()).toEqual(['Lišta', 'Lišta (2)']);
  });

  it(`${E} kontrola rozdílu: protažení převrácením odmítne, text vedle tvaru mu nevadí`, () => {
    const c = setup();
    const [, bid] = two(
      c.ai.call<string[]>('profile.create', {
        contour: {
          points: [
            { x: 0, y: 0 },
            { x: 100, y: 0 },
            { x: 100, y: 20 },
            { x: 0, y: 20 },
          ],
        },
      }),
    );
    const outline = must(c.drafts(bid)[0]).id;
    c.ai.call('draft.create', {
      blockId: bid,
      shape: { kind: 'text', at: { x: 40, y: 50 }, text: 'popis', height: 3 },
    });
    const ref = (vertex: number) => ({ kind: 'draft', draftId: outline, vertex });
    const [w] = c.ai.call<string[]>('block.addDim', {
      blockId: bid,
      orientation: 'horizontal',
      a: ref(0),
      b: ref(1),
      offset: -10,
    });
    c.ai.call('block.setDimValue', { blockId: bid, dimId: w, value: 10 });
    const [inner] = c.ai.call<string[]>('block.addDim', {
      blockId: bid,
      orientation: 'vertical',
      a: ref(1),
      b: ref(2),
      offset: 30,
    });
    expect(c.error('block.setDimValue', { blockId: bid, dimId: inner, value: 0.1 })).toBe('');
    const g = c.create(bid, line({ x: 50, y: 0 }, { x: 50, y: 20 }));
    const [mid] = c.ai.call<string[]>('block.addDim', {
      blockId: bid,
      orientation: 'horizontal',
      a: ref(0),
      b: { kind: 'draft', draftId: g, vertex: 0 },
      offset: -20,
    });
    expect(c.error('block.setDimValue', { blockId: bid, dimId: mid, value: 1 })).toMatch(/převrátil/);
  });
});
