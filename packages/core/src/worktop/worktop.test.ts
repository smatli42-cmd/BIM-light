// Pracovní deska E4e (docs/STAV-nabytek.md, E4e akceptační list 1–5; navrh-editor-skrine 7.2 bod 4).
import { describe, expect, it } from 'vitest';
import { polygonsArea } from '../covering/polygon.ts';
import { checkIntegrity } from '../integrity/check.ts';
import { cabinetPartsQuery } from '../queries/cabinet-parts.ts';
import { CABINET_PARTS_SOURCE } from '../schedule/source-cabinets.ts';
import { WORKTOP_GROUP } from '../schedule/source-worktops.ts';
import { DEFAULT_FILTER, type ScheduleDef } from '../schedule/types.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { drawView } from '../view/draw-view.ts';
import { worktopGeometry } from './geometry.ts';
import { worktopSolids } from './solids.ts';

const N = 'STAV-nabytek E4e';
const BASE = { width: 600, height: 870, depth: 560, plinth: 100 };

function kitchen(xs: number[] = [0, 600, 1200]) {
  const f = fixture();
  const cabs = xs.map(
    (x) => f.run('cabinet.create', { storeyId: f.storeyId, point: { x, y: 0 }, ...BASE })[0]!,
  );
  return { f, cabs };
}
const geo = (f: Fixture, id: string) => worktopGeometry(f.model, f.model.worktops[id]!)!;
const create = (f: Fixture, cabinetIds: string[], extra: Record<string, unknown> = {}) =>
  f.run('worktop.create', { cabinetIds, ...extra })[0]!;

describe(`${N}: výpis dílců`, () => {
  it(`${N}: cabinet.parts nese společnou pracovní desku u každé její skříně`, () => {
    const { f, cabs } = kitchen();
    const id = create(f, cabs);
    const out = cabinetPartsQuery.run(f.model, {}) as { worktops: { id: string; shared: string[] }[] }[];
    expect(out.map((c) => c.worktops.map((w) => w.id))).toEqual([[id], [id], [id]]);
    expect(out[0]!.worktops[0]!.shared).toEqual(cabs);
  });
});

describe(`${N}: obrys a výška ze skříněk`, () => {
  it(`${N} 1: skříňky různě vysoké – deska leží na nejvyšší`, () => {
    const { f, cabs } = kitchen();
    const id = create(f, cabs);
    f.run('cabinet.update', { cabinetId: cabs[1], elevation: 40 });
    expect(geo(f, id).z0).toBeCloseTo(910, 6);
  });

  it(`${N} 5: spoj se měří od levého konce desky i u řady, která nezačíná v nule; spoj mimo desku ji nedělí`, () => {
    const { f, cabs } = kitchen([5000, 5600, 6200]);
    const id = create(f, cabs);
    f.run('worktop.update', { worktopId: id, joints: [700, 2500] });
    expect(geo(f, id).pieces.map((p) => p.length)).toEqual([700, 1100]);
    expect(geo(f, id).joints[0]?.a.x).toBeCloseTo(5700, 6);
  });

  it(`${N} 5 / kontrola editorů: spoj za koncem desky se neodmítne, ale řekne se, že desku nerozdělí`, () => {
    const { f, cabs } = kitchen();
    const id = create(f, cabs);
    const set = (joints: number[]) => f.editor.execute('worktop.update', { worktopId: id, joints });
    expect(set([600, 99999])).toMatchObject({
      ok: true,
      notes: ['Spoj 99999 mm leží za koncem desky (dlouhá je 1800 mm), desku nerozdělí'],
    });
    const fine = set([600]);
    expect(fine.ok && (fine.notes ?? [])).toEqual([]);
  });

  it(`${N} 1: deska přes tři skříňky v řadě = obálka + přesah 20 vpředu, 38 mm na horním líci skříněk`, () => {
    const { f, cabs } = kitchen();
    const id = create(f, cabs);
    const w = f.model.worktops[id]!;
    expect(w.mark).toBe('PD1');
    expect(w.thickness).toBe(38);
    const g = geo(f, id);
    expect(g.outline).toHaveLength(1);
    expect(polygonsArea(g.outline)).toBeCloseTo(1800 * 580, 0);
    expect(g.z0).toBeCloseTo(870, 6);
    expect(g.z1).toBeCloseTo(908, 6);
  });

  it(`${N} 1: mezera mezi skříňkami (myčka) – deska jde přes ni jedním kusem`, () => {
    const { f, cabs } = kitchen([0, 1200]);
    const g = geo(f, create(f, cabs));
    expect(g.outline).toHaveLength(1);
    expect(polygonsArea(g.outline)).toBeCloseTo(1800 * 580, 0);
  });

  it(`${N} 1: kuchyň do L – dvě řady různého natočení dají jeden obrys tvaru L, roh bez bočního přesahu`, () => {
    const { f, cabs } = kitchen();
    const [b] = f.run('cabinet.create', {
      storeyId: f.storeyId,
      point: { x: 1800, y: 560 },
      angle: -90,
      ...BASE,
    });
    const id = create(f, [...cabs, b!], { overhang: { right: 50, left: 30 } });
    const g = geo(f, id);
    expect(g.outline).toHaveLength(1);
    expect(g.outline[0]!.outer.length).toBe(6);
    // Řada A (x −30..1800 vlevo s přesahem 30, roh vpravo bez přesahu), řada B 580 × 600 (vpravo volný konec 50).
    const a = 1830 * 580;
    const bArea = 580 * 650;
    expect(polygonsArea(g.outline)).toBeCloseTo(a + bArea - 20 * 580, 0);
  });

  it('revize 2026-12-24 / RN-15: kolmá řada dál než 1 m nechá boční přesah, řada v rohu ho zruší', () => {
    const area = (gap: number) => {
      const { f, cabs } = kitchen();
      const [b] = f.run('cabinet.create', {
        storeyId: f.storeyId,
        point: { x: 1800, y: -gap },
        angle: -90,
        ...BASE,
      });
      const id = create(f, [...cabs, b!], { overhang: { right: 50, left: 30 } });
      return polygonsArea(geo(f, id).outline);
    };
    // Kolmá řada B (580 × 600 a volné konce 30 + 50) je oddělená: řada A má oba přesahy jen od 1 m dál.
    const b = 580 * 680;
    expect(area(4000)).toBeCloseTo(1880 * 580 + b, 0);
    expect(area(1001)).toBeCloseTo(1880 * 580 + b, 0);
    expect(area(900)).toBeCloseTo(1830 * 580 + b, 0);
  });

  it(`${N} 3 (připomínka 2026-12-13): kuchyň do L s přesahem vzadu – zadní hrana jde rohem bez zubu`, () => {
    const { f, cabs } = kitchen();
    const [b] = f.run('cabinet.create', {
      storeyId: f.storeyId,
      point: { x: 1800, y: 560 },
      angle: -90,
      ...BASE,
    });
    const id = create(f, [...cabs, b!]);
    const flat = polygonsArea(geo(f, id).outline);
    f.run('worktop.update', { worktopId: id, overhang: { back: 30 } });
    const g = geo(f, id);
    expect(g.outline).toHaveLength(1);
    expect(g.outline[0]!.outer.length).toBe(6);
    // Přesah 30 přidá pás podél obou zadních hran i v rohu (dřív v rohu chyběl čtverec – zub).
    const grow = polygonsArea(g.outline) - flat;
    const xs = g.outline[0]!.outer.map((p) => p.x);
    const ys = g.outline[0]!.outer.map((p) => p.y);
    const len = Math.max(...xs) - Math.min(...xs) - 30 + (Math.max(...ys) - Math.min(...ys) - 30);
    expect(grow).toBeCloseTo(30 * len + 30 * 30, 0);
  });

  it(`${N} 3: přesahy, tloušťka a spoje jdou nastavit; spoj dělí desku na kusy (přířezy)`, () => {
    const { f, cabs } = kitchen();
    const id = create(f, cabs);
    f.run('worktop.update', {
      worktopId: id,
      thickness: 40,
      overhang: { front: 30, left: 10 },
      joints: [900],
    });
    const g = geo(f, id);
    expect(g.z1 - g.z0).toBe(40);
    expect(g.pieces.map((p) => [p.length, p.width])).toEqual([
      [900, 590],
      [910, 590],
    ]);
    expect(g.joints).toHaveLength(1);
  });

  it('kontrola-menu 5 / spoje pracovní desky: spoje jdou zadat po vložení, zrušit a drží vedle zaoblených rohů', () => {
    const { f, cabs } = kitchen();
    const id = create(f, cabs);
    const whole = geo(f, id).outline[0]!.outer;
    const corner = whole.reduce((a, q) => (q.x - q.y > a.x - a.y ? q : a));
    f.run('worktop.setCorners', { worktopId: id, corners: [{ at: corner, radius: 120 }] });
    const rounded = geo(f, id).outline[0]!.outer.length;
    expect(rounded).toBeGreaterThan(whole.length);
    f.run('worktop.update', { worktopId: id, joints: [600, 1200] });
    let g = geo(f, id);
    expect([g.pieces.length, g.joints.length]).toEqual([3, 2]);
    expect(g.outline[0]!.outer).toHaveLength(rounded);
    // Jiná úprava spoje ani roh nezruší.
    f.run('worktop.update', { worktopId: id, thickness: 40 });
    expect(geo(f, id).pieces).toHaveLength(3);
    f.run('worktop.setCorners', { worktopId: id, corners: null });
    g = geo(f, id);
    expect([g.pieces.length, g.outline[0]!.outer.length]).toEqual([3, whole.length]);
    f.run('worktop.update', { worktopId: id, joints: [] });
    g = geo(f, id);
    expect([g.pieces.length, g.joints.length]).toEqual([1, 0]);
  });

  it(`${N} 3: nemožné hodnoty příkaz odmítne česky`, () => {
    const { f, cabs } = kitchen();
    const id = create(f, cabs.slice(0, 2));
    expect(f.editor.execute('worktop.update', { worktopId: id, thickness: 5 }).ok).toBe(false);
    const twice = f.editor.execute('worktop.create', { cabinetIds: [cabs[1]] });
    expect(twice.ok ? '' : twice.error.message).toMatch(/už má pracovní desku PD1/);
  });
});

describe(`${N}: deska jde za skříňkami`, () => {
  it(`${N} 2: posun skříňky posune obrys; posun desky posune její skříňky`, () => {
    const { f, cabs } = kitchen();
    const id = create(f, cabs);
    f.run('selection.move', { cabinetIds: [cabs[2]], vector: { x: 600, y: 0, z: 0 } });
    expect(polygonsArea(geo(f, id).outline)).toBeCloseTo(2400 * 580, 0);
    f.run('selection.move', { worktopIds: [id], vector: { x: 0, y: 1000, z: 0 } });
    expect(f.model.cabinets[cabs[0]!]!.position.y).toBe(1000);
  });

  it(`${N} 2: kopie desky se skříňkami dostane nové označení; bez skříněk ji příkaz odmítne`, () => {
    const { f, cabs } = kitchen();
    const id = create(f, cabs);
    const r = f.editor.execute('selection.copy', {
      cabinetIds: cabs,
      worktopIds: [id],
      vector: { x: 0, y: 2000 },
    });
    const copy = r.ok ? r.created.find((c) => f.model.worktops[c]) : undefined;
    expect(f.model.worktops[copy!]!.mark).toBe('PD2');
    const alone = f.editor.execute('selection.copy', { worktopIds: [id], vector: { x: 0, y: 4000 } });
    expect(alone.ok ? '' : alone.error.message).toMatch(/jen se skříňkami pod ní/);
  });

  it(`${N} 2: kontrola celistvosti hlásí desku s neexistující skříňkou nebo materiálem`, () => {
    const { f, cabs } = kitchen();
    const id = create(f, cabs);
    const w = f.model.worktops[id]!;
    const bad = { ...w, cabinetIds: ['nic'], materialId: 'zadny' };
    const issues = checkIntegrity({ ...f.model, worktops: { [id]: bad } });
    expect(issues.map((i) => i.field).sort()).toEqual(['cabinetIds[0]', 'materialId']);
  });

  it(`${N} 2: smazaná skříňka z desky vypadne, deska bez skříněk zanikne`, () => {
    const { f, cabs } = kitchen();
    const id = create(f, cabs);
    f.run('selection.delete', { cabinetIds: [cabs[0]] });
    expect(f.model.worktops[id]!.cabinetIds).toEqual(cabs.slice(1));
    f.run('selection.delete', { cabinetIds: cabs.slice(1) });
    expect(f.model.worktops[id]).toBeUndefined();
  });
});

describe(`${N}: kresba a 3D`, () => {
  it(`${N} 4: půdorys kreslí obrys a spoj; 3D = konvexní hranoly s objemem desky`, () => {
    const { f, cabs } = kitchen();
    const [b] = f.run('cabinet.create', {
      storeyId: f.storeyId,
      point: { x: 1800, y: 560 },
      angle: -90,
      ...BASE,
    });
    const id = create(f, [...cabs, b!], { joints: [900] });
    const prims = drawView(f.model, f.viewId).primitives.filter((p) => p.source.elementId === id);
    expect(prims.map((p) => p.source.role).sort()).toEqual(['obrys desky', 'spoj desky']);
    const solids = worktopSolids(f.model, f.model.worktops[id]!);
    expect(new Set(solids.map((s) => s.piece))).toEqual(new Set([1, 2]));
    const bottoms = solids.map((s) => s.faces.find((fc) => fc.every((p) => Math.abs(p.z - 870) < 1e-6))!);
    const area = bottoms.reduce((s, fc) => s + polygonsArea([{ outer: fc, holes: [] }]), 0);
    expect(area).toBeCloseTo(polygonsArea(geo(f, id).outline), 0);
  });
});

describe(`${N}: výpis`, () => {
  it(`${N} 5: výkaz dílců nábytku má řádek na kus desky ve skupině „7 pracovní desky“; filtr skříně ho vezme`, () => {
    const { f, cabs } = kitchen();
    create(f, cabs, { joints: [900] });
    const def = { filter: { ...DEFAULT_FILTER, cabinetIds: [cabs[0]!] } } as unknown as ScheduleDef;
    const rows = CABINET_PARTS_SOURCE.rows(f.model, def).filter((r) => r['group'] === WORKTOP_GROUP);
    expect(rows.map((r) => [r['name'], r['length'], r['width'], r['thickness']])).toEqual([
      ['Pracovní deska – kus 1', 900, 580, 38],
      ['Pracovní deska – kus 2', 900, 580, 38],
    ]);
  });
});
