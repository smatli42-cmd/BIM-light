// Vlastní madla KOV (docs/STAV-p2b.md, akceptační list 1–6): vlastní šablona s uložením „front“ jako úchytka
// čel skříně – tělesa podle šablony, poloha jako J5, výpis kování po typu, ochrany a úprava šablony.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import type { Vec3 } from '../covering/frame.ts';
import { FLAT_PROFILE, ROUND_STIRRUP } from '../item-template/example-handles.ts';
import { fixture } from '../testing/fixture.ts';
import { customHandleTemplateId, frontHandleTemplates, handleFrontView } from './handle-custom-list.ts';
import { cabinetFittings, cabinetHandles } from './handles.ts';
import { customHandleOutlines } from './handle-custom.ts';
import { drawSection } from '../section/draw.ts';
import { cabinetSolids } from './solids.ts';
import type { Cabinet } from './types.ts';

const P = 'STAV-p2b / KOV';

function kitchen(width = 600) {
  const f = fixture();
  const [cid] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    width,
    height: 720,
    depth: 560,
  });
  const id = cid as string;
  f.run('cabinet.setSpace', { cabinetId: id, path: [], front: 'door' });
  const [tid] = f.run('itemTemplate.create', { definition: ROUND_STIRRUP });
  const [typeId] = f.run('itemType.create', { template: tid });
  const c = () => f.model.cabinets[id] as Cabinet;
  return { f, id, tplId: tid as string, typeId: typeId as string, c };
}

/** Obálka těles madla čela v modelu (min / max x, y, z) a počet kusů. */
function handleBounds(f: ReturnType<typeof fixture>, c: Cabinet) {
  const door = c.boards.find((b) => b.role === 'door');
  const solids = cabinetSolids(f.model, c).filter((s) => s.boardId === `handle:${door?.id}`);
  const pts: Vec3[] = solids.flatMap((s) => s.faces.flat());
  const span = (k: 'x' | 'y' | 'z') =>
    Math.round(Math.max(...pts.map((p) => p[k])) - Math.min(...pts.map((p) => p[k])));
  return { count: solids.length, dx: span('x'), dy: span('y'), dz: span('z') };
}

const err = (f: ReturnType<typeof fixture>, name: string, p: unknown) => {
  const r = f.editor.execute(name, p);
  return r.ok ? '' : r.error.message;
};

describe(`${P}: vlastní madlo jako úchytka čela`, () => {
  it(`${P} 1: šablona s uložením front a funkcí kování projde, front s jiným uložením nebo nábytkem ne`, () => {
    const { f } = kitchen();
    expect(
      err(f, 'itemTemplate.create', { definition: { ...ROUND_STIRRUP, mounts: ['front', 'free'] } }),
    ).toMatch(/jen uložení „front“/);
    expect(
      err(f, 'itemTemplate.create', { definition: { ...ROUND_STIRRUP, function: 'furniture' } }),
    ).toMatch(/funkci „hardware“/);
  });

  it(`${P} 2: dvířka mají třmen podle těles šablony – 3 kusy, svisle, rozteč + průměr na výšku, odstup 35`, () => {
    const { f, id, typeId, c } = kitchen();
    f.run('cabinet.setSpace', { cabinetId: id, path: [], handle: { typeId } });
    expect(handleBounds(f, c())).toEqual({ count: 3, dx: 12, dy: 35, dz: 140 });
  });

  it(`${P} 3: vodorovně se madlo otočí o 90°, nahoře s odsazením od hrany (poloha jako J5)`, () => {
    const { f, id, typeId, c } = kitchen();
    f.run('cabinet.setSpace', { cabinetId: id, path: [], handle: { typeId } });
    f.run('cabinet.setHandle', { cabinetId: id, path: [], orient: 'horizontal', place: 'top', edge: 50 });
    expect(handleBounds(f, c())).toMatchObject({ dx: 140, dz: 12 });
    const door = c().boards.find((b) => b.role === 'door');
    const grip = cabinetSolids(f.model, c()).filter((s) => s.boardId === `handle:${door?.id}`);
    const top = Math.max(...grip.flatMap((s) => s.faces.flat().map((p) => p.z)));
    const doorTop = Math.max(
      ...cabinetSolids(f.model, c())
        .filter((s) => s.boardId === door?.id)
        .flatMap((s) => s.faces.flat().map((p) => p.z)),
    );
    expect(Math.round(doorTop - top)).toBe(50);
  });

  it(`${P} 3: template = id vlastní šablony použije typ se stejnými parametry, jinak založí nový`, () => {
    const { f, id, tplId, typeId } = kitchen();
    f.run('cabinet.setSpace', { cabinetId: id, path: [], handle: { template: tplId } });
    expect(f.model.cabinets[id]?.spaces).toMatchObject({ handle: { typeId } });
    f.run('cabinet.setSpace', {
      cabinetId: id,
      path: [],
      handle: { template: tplId, params: { rozteč: 160 } },
    });
    expect(Object.keys(f.model.itemTypes)).toHaveLength(2);
  });

  it(`${P} 4: výpis kování po typu – jméno typu a počet, délka 0`, () => {
    const { f, id, typeId, c } = kitchen(800);
    f.run('cabinet.setSpace', { cabinetId: id, path: [], front: 'doors', handle: { typeId } });
    const row = cabinetFittings(c(), f.model).find((r) => r.name === 'Třmen oblý');
    expect(row).toMatchObject({ count: 2, length: 0, kind: 'bar' });
  });

  it(`${P} 5: úprava šablony změní madla; odebrat front ani smazat typ použitý jako úchytku nejde`, () => {
    const { f, id, tplId, typeId, c } = kitchen();
    f.run('cabinet.setSpace', { cabinetId: id, path: [], handle: { typeId } });
    const odstup = ROUND_STIRRUP.params.map((p) => (p.key === 'odstup' ? { ...p, default: 40 } : p));
    f.run('itemType.update', { typeId, params: { odstup: 40 } });
    f.run('itemTemplate.update', { id: tplId, definition: { ...ROUND_STIRRUP, params: odstup } });
    expect(handleBounds(f, c()).dy).toBe(40);
    expect(
      err(f, 'itemTemplate.update', {
        id: tplId,
        definition: { ...ROUND_STIRRUP, mounts: ['free'], function: 'hardware' },
      }),
    ).toMatch(/úchytky 1 skříní/);
    expect(err(f, 'itemType.delete', { typeId })).toMatch(/úchytka čel 1 skříní/);
    expect(err(f, 'itemTemplate.delete', { id: tplId })).toMatch(/používají typy/);
  });

  it(`${P} 5: madlo větší než čelo se kreslí celé a příkaz vrátí upozornění (Rozhodl Code 5)`, () => {
    const { f, id, c } = kitchen();
    const [tid] = f.run('itemTemplate.create', { definition: FLAT_PROFILE });
    const r = f.editor.execute('cabinet.setSpace', {
      cabinetId: id,
      path: [],
      handle: { template: tid, params: { délka: 1200 } },
    });
    expect(r.ok && r.notes?.join(' ')).toMatch(/větší než čelo/);
    expect(handleBounds(f, c()).dz).toBe(1200);
  });

  it(`${P} 6: item.place šablony s uložením na čelo = chyba s radou`, () => {
    const { f, tplId } = kitchen();
    expect(err(f, 'item.place', { template: tplId, storeyId: f.storeyId, point: vec(2000, 0) })).toMatch(
      /cabinet.setSpace › handle/,
    );
  });
});

describe(`${P}: nabídka úchytek`, () => {
  it(`${P} 6: nabídka zná vlastní madla projektu, pole čel ukáže svou šablonu a pohled zepředu`, () => {
    const { f, tplId, typeId } = kitchen();
    f.run('itemTemplate.create', {
      definition: { ...ROUND_STIRRUP, mounts: ['free'], function: 'furniture' },
    });
    expect(frontHandleTemplates(f.model)).toEqual([{ id: tplId, name: 'Třmen oblý' }]);
    expect(customHandleTemplateId(f.model, { typeId })).toBe(tplId);
    expect(customHandleTemplateId(f.model, {})).toBeNull();
    const v = handleFrontView(f.model, tplId);
    expect(v).toMatchObject({ w: 12, h: 140 });
    expect(v.outlines.length).toBeGreaterThanOrEqual(3);
    expect(v.outlines.every((o) => o.outer.length >= 3)).toBe(true);
  });
});

/** Soustružený knoflík Ø 32: rotace kolem osy z čela ven (síť, ne hranoly). */
const TURNED = {
  ...{ name: 'Knoflík', markPrefix: 'UC', function: 'hardware', mounts: ['front'], params: [] },
  roles: [{ key: 'metal', label: 'Kov' }],
  parts: [
    {
      ...{ id: 'k', name: 'Knoflík', role: 'metal', x: '16', y: '16', z: '0' },
      shape: { kind: 'revolve', axis: 'z', profile: { points: [[0, 0], [8, 0], [8, 12], [16, 24], [0, 26]] } }, // prettier-ignore
    },
  ],
};

/** Všechny body obrysu leží na kruhu Ø 32 (dílky kruhu do 0,2 mm). */
const isRound = (ring: readonly { x: number; y: number }[]) => {
  const mid = (k: 'x' | 'y') => (Math.min(...ring.map((p) => p[k])) + Math.max(...ring.map((p) => p[k]))) / 2;
  const [x, y] = [mid('x'), mid('y')];
  return ring.length > 11 && ring.every((p) => Math.abs(Math.hypot(p.x - x, p.y - y) - 16) < 0.2);
};

describe('nález koordinátora 2026-12-26: soustružený knoflík je zepředu kruh', () => {
  it('nález 2026-12-26: obrys na čele, dlaždice i pohled na fasádu skříně kreslí kruh, ne čtverec', () => {
    const { f, id, c } = kitchen();
    const [tpl] = f.run('itemTemplate.create', { definition: TURNED });
    f.run('cabinet.setSpace', { cabinetId: id, path: [], handle: { template: tpl } });
    expect(handleFrontView(f.model, tpl as string).outlines.map((o) => isRound(o.outer))).toEqual([true]);
    const [h] = cabinetHandles(c(), f.model);
    const [own] = h ? customHandleOutlines(h) : [];
    expect(own && isRound(own.outer)).toBe(true);
    expect(Math.min(...(own?.outer ?? []).map((p) => p.x))).toBeCloseTo(h?.box?.x ?? 0, 1);
    expect(Math.max(...(own?.outer ?? []).map((p) => p.y))).toBeCloseTo((h?.box?.z ?? 0) + 32, 1);
    const [sid] = f.run('section.create', { start: vec(-500, -300), end: vec(1500, -300), depth: 2000 });
    // Pohledové hrany kreslí po úsecích: všechny v místě knoflíku leží dohromady na kruhu.
    const mid = { x: 500 + (h?.box?.x ?? 0) + 16, y: (h?.box?.z ?? 0) + 16 };
    const near = (p: { x: number; y: number }) => Math.hypot(p.x - mid.x, p.y - mid.y) < 24;
    const edges = drawSection(f.model, sid as string).primitives.flatMap((p) =>
      p.kind === 'line' && p.source.role === 'pohledová hrana' && p.points.every(near) ? p.points : [],
    );
    expect(isRound(edges)).toBe(true);
  });

  it('nález 2026-12-26: vodorovný třmen má obrys položený a stejně velký jako jeho obal', () => {
    const { f, id, typeId, c } = kitchen();
    f.run('cabinet.setSpace', { cabinetId: id, path: [], handle: { typeId } });
    f.run('cabinet.setHandle', { cabinetId: id, path: [], orient: 'horizontal' });
    const [h] = cabinetHandles(c(), f.model);
    const pts = h ? customHandleOutlines(h).flatMap((o) => o.outer) : [];
    const span = (k: 'x' | 'y') => Math.max(...pts.map((p) => p[k])) - Math.min(...pts.map((p) => p[k]));
    expect([Math.round(span('x')), Math.round(span('y'))]).toEqual([140, 12]);
    expect(Math.min(...pts.map((p) => p.x))).toBeCloseTo(h?.box?.x ?? 0, 1);
  });
});
