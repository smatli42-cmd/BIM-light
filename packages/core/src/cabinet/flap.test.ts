// Výklop nahoru a sklopná dvířka (menu nábytku E7 bod 1): značka v pohledu, půdorys, řez, 3D, kování, úchytka, náraz.
import { describe, expect, it } from 'vitest';
import { vec, type Vec2 } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { drawView } from '../view/draw-view.ts';
import { cabinetClashes } from './clash.ts';
import { drawCabinetEditorView } from './editor-view.ts';
import { frontProblems } from './front-checks.ts';
import { boardBox } from './frame.ts';
import { cabinetFittings } from './handles.ts';
import { mirroredCabinet } from './mirror.ts';
import { openCabinetSolids } from './open.ts';
import { cabinetSolids } from './solids.ts';
import type { Cabinet, DoorHinge } from './types.ts';

const P = 'maketa-menu-nabytku 5 / E7';

function upper(hinge: DoorHinge, more: object = {}) {
  const f = fixture();
  const at = { storeyId: f.storeyId, point: vec(0, 0), width: 900, height: 400, depth: 350, elevation: 1400 };
  const [id] = f.run('cabinet.create', { ...at, plinth: 0 });
  const cabinetId = id as string;
  f.run('cabinet.setSpace', {
    ...{ cabinetId, path: [], front: 'door', hinge, handle: { template: 'handleBar' } },
    ...more,
  });
  const c = () => f.model.cabinets[cabinetId] as Cabinet;
  const door = () => c().boards.find((b) => b.role === 'door')!;
  const mark = (view: Parameters<typeof drawCabinetEditorView>[2]) => {
    const p = drawCabinetEditorView(f.model, cabinetId, view).primitives.find(
      (x) => x.source.role === `otevírání ${door().id}`,
    );
    return p?.kind === 'line' ? (p.points as Vec2[]) : [];
  };
  return { f, cabinetId, c, door, mark };
}

describe(`${P} 1: výklop a sklopná dvířka`, () => {
  it(`${P} 1: značka jde z rohů u závěsů k úchytce – výklop z horních rohů dolů, sklopná z dolních nahoru`, () => {
    const [top, bottom] = [upper('top').mark('front'), upper('bottom').mark('front')];
    expect(top).toHaveLength(3);
    expect(top[0]!.y).toBeCloseTo(top[2]!.y, 6);
    expect(top[1]!.y).toBeLessThan(top[0]!.y - 300);
    expect(top[1]!.x).toBeCloseTo((top[0]!.x + top[2]!.x) / 2, 6);
    expect(bottom[1]!.y).toBeGreaterThan(bottom[0]!.y + 300);
  });

  it(`${P} 1: půdorys – otevřené křídlo je obdélník před skříní v šířce čela`, () => {
    const t = upper('top');
    const lines = drawView(t.f.model, t.f.viewId).primitives.filter((p) =>
      p.source.role.startsWith('otevírání'),
    );
    // Horní skříňka je nad řezem půdorysu – stejná skříňka na podlaze značku má.
    t.f.run('cabinet.update', { cabinetId: t.cabinetId, elevation: 0 });
    const low = drawView(t.f.model, t.f.viewId).primitives.filter((p) =>
      p.source.role.startsWith('otevírání'),
    );
    expect(low.length).toBeGreaterThanOrEqual(lines.length);
    const ring = low.flatMap((p) => (p.kind === 'line' ? p.points : []));
    const k = boardBox(t.door());
    const xs = ring.map((q) => q.x);
    const ys = ring.map((q) => q.y);
    expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(k.dx, 3);
    expect(Math.max(...ys) - Math.min(...ys)).toBeCloseTo(k.dz, 3);
  });

  it(`${P} 1: 3D – výklop se otevře nahoru před skříň a nepřečnívá nad ni, sklopná dvířka dolů; úchytka jde s nimi`, () => {
    for (const hinge of ['top', 'bottom'] as const) {
      const t = upper(hinge);
      const k = boardBox(t.door());
      const pts = openCabinetSolids(t.f.model, t.c())
        .filter((s) => s.boardId === t.door().id)
        .flatMap((s) => s.faces.flat());
      const zs = pts.map((p) => p.z);
      const ys = pts.map((p) => p.y);
      expect(Math.max(...ys) - Math.min(...ys)).toBeCloseTo(k.dz, 3);
      const z = 1400 + (hinge === 'top' ? k.z + k.dz : k.z);
      expect([Math.min(...zs), Math.max(...zs)].map((v) => Math.round(v))).toEqual(
        (hinge === 'top' ? [z - k.dy, z] : [z, z + k.dy]).map((v) => Math.round(v)),
      );
      const handle = openCabinetSolids(t.f.model, t.c()).filter((s) => s.boardId === `handle:${t.door().id}`);
      expect(Math.min(...handle.flatMap((s) => s.faces.flat()).map((p) => p.y))).toBeLessThan(-250);
    }
  });

  it(`${P} 1: výpis – závěsy podle šířky a výklopné kování; úchytka vodorovně naproti závěsům`, () => {
    const t = upper('top');
    const rows = cabinetFittings(t.c(), t.f.model);
    expect(rows.find((r) => r.kind === 'lift')).toMatchObject({ count: 1 });
    expect(rows.find((r) => r.kind === 'lift')!.name).toMatch(/Výklopné kování/);
    expect(rows.find((r) => r.kind === 'hinge')!.count).toBe(2);
    const handle = cabinetFittings(upper('bottom').c(), upper('bottom').f.model);
    expect(handle.find((r) => r.kind === 'lift')!.name).toMatch(/Vzpěra/);
    const box = (h: DoorHinge) => {
      const u = upper(h);
      const pts = openless(u);
      return [
        Math.min(...pts.map((p) => p.z)),
        Math.max(...pts.map((p) => p.x)) - Math.min(...pts.map((p) => p.x)),
      ];
    };
    expect(box('top')[0]!).toBeLessThan(1500);
    expect(box('bottom')[0]!).toBeGreaterThan(1700);
    expect(box('top')[1]!).toBeGreaterThan(100);
  });

  it(`${P} 1: kontrola čela – závěs drží strop nebo dno, zrcadlo stranu nemění`, () => {
    const t = upper('top');
    expect(frontProblems(t.c())).toEqual([]);
    expect(mirroredCabinet(t.c()).spaces).toMatchObject({ hinge: 'top' });
  });

  it(`${P} 1: náraz – kus před otevřeným výklopem hlásí, kus vedle ne`, () => {
    const t = upper('top');
    expect(cabinetClashes(t.f.model)).toEqual([]);
    const at = { storeyId: t.f.storeyId, width: 600, height: 2000, depth: 350 };
    t.f.run('cabinet.create', { ...at, point: vec(900, 0) });
    expect(cabinetClashes(t.f.model)).toEqual([]);
    t.f.run('cabinet.create', { ...at, point: vec(100, -560) });
    expect(cabinetClashes(t.f.model).map((x) => x.message)).toEqual([
      expect.stringMatching(/výklop .* při otevírání narazí do kusu/),
    ]);
  });

  it(`${P} 1: náraz – najde i nízký kus, který sahá jen k dolnímu kraji výklopu`, () => {
    const t = upper('top');
    // Horní hrana 1 440: jen spodních 40 mm křídla, líc 60 mm před čelem.
    const low = { storeyId: t.f.storeyId, width: 600, height: 1440, depth: 350 };
    t.f.run('cabinet.create', { ...low, point: vec(100, -430) });
    expect(cabinetClashes(t.f.model).map((x) => x.message)).toEqual([expect.stringMatching(/výklop/)]);
  });

  it(`${P} 1: řez – v pohledu z boku se kreslí dráha otevření od závěsu dopředu`, () => {
    const pts = upper('top', { shelves: 1 }).mark('section');
    expect(pts.length).toBeGreaterThan(4);
    expect(Math.max(...pts.map((p) => p.x)) - Math.min(...pts.map((p) => p.x))).toBeGreaterThan(300);
  });
});

function openless(u: ReturnType<typeof upper>) {
  return cabinetSolids(u.f.model, u.c())
    .filter((s) => s.boardId === `handle:${u.door().id}`)
    .flatMap((s) => s.faces.flat());
}
