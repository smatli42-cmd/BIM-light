// Ruční umístění na plochu nábytku (docs/maketa-menu-nabytku.md 5 a 6): místo pod kurzorem ve všech pohledech,
// přichycení, náhled stejný jako hotový kus, mezery v řadě.
import { describe, expect, it } from 'vitest';
import { cabinetFrame, toPlan } from '../cabinet/frame.ts';
import { fixture } from '../testing/fixture.ts';
import { board, boxIn, cabinet, panel } from '../testing/panel.ts';
import { draftItem } from './draft.ts';
import { editorItemAt, pickedItem } from './editor-items.ts';
import { faceEdges } from './face-edges.ts';
import { facePose } from './face-frame.ts';
import { cabinetFaces, editorSpot, spotPoint, spotOnRay } from './face-spot.ts';
import { snapOnFace } from './face-snap.ts';
import { gapsIn, cabinetRow } from './gap-spot.ts';
import { ghostBox } from './ghost-box.ts';
import { faceFrame } from './face-frame.ts';
import type { FaceMount } from './mount-types.ts';

const M = 'maketa-menu-nabytku';

function setup() {
  const f = fixture();
  const id = cabinet(f, 0);
  const c = () => f.model.cabinets[id]!;
  return { f, id, c };
}

describe(`${M} 5: místo pod kurzorem v pohledech editoru`, () => {
  it(`${M} 5: v Čele jsou před přihrádkou dvířka, bez nich záda`, () => {
    const { f, id, c } = setup();
    const door = editorSpot(f.model, c(), 'front', { x: 200, y: 400 }, 0)!;
    expect(door.host).toEqual({ board: [id, c().boards.find((b) => b.role === 'door')!.id] });
    expect([door.side, door.seen]).toEqual(['front', 'both']);
    const skip = (b: { role: string }) => b.role === 'door';
    const back = editorSpot(f.model, c(), 'front', { x: 200, y: 400 }, 0, { skip })!;
    expect(back.host).toEqual({ board: [id, board(f, id, /^back/).id] });
    expect(back.side).toBe('front');
  });

  it(`${M} 5: bok viděný z hrany – zvenku vnější strana, zevnitř vnitřní; do hloubky střed`, () => {
    const { f, id, c } = setup();
    const left = board(f, id, 'bok levý');
    const out = editorSpot(f.model, c(), 'front', { x: -8, y: 300 }, 15)!;
    expect(out).toMatchObject({ host: { board: [id, left.id] }, side: 'left', v: 300, seen: 'v' });
    expect(out.u).toBeCloseTo(left.length / 2);
    const skip = (b: { role: string }) => b.role === 'door';
    const inner = editorSpot(f.model, c(), 'front', { x: 25, y: 300 }, 15, { skip })!;
    expect(inner).toMatchObject({ host: { board: [id, left.id] }, side: 'right' });
    expect(editorSpot(f.model, c(), 'front', { x: -40, y: 300 }, 15)).toBeNull();
  });

  it(`${M} 5: Řez ukáže bok přímo, Půdorys strop shora`, () => {
    const { f, id, c } = setup();
    const side = editorSpot(f.model, c(), 'section', { x: 250, y: 400 }, 5)!;
    expect(side).toMatchObject({ host: { board: [id, board(f, id, 'bok levý').id] }, side: 'right' });
    const top = editorSpot(f.model, c(), 'plan', { x: 400, y: 250 }, 5)!;
    expect(top).toMatchObject({ host: { board: [id, board(f, id, 'strop').id] }, side: 'top' });
  });

  it(`${M} 5: paprsek 3D kamery najde nejbližší přivrácenou stranu a bod na ní`, () => {
    const { f, id, c } = setup();
    const fr = cabinetFrame(f.model, c());
    const from = { ...toPlan(fr, -1000, 200), z: 500 };
    const hit = spotOnRay(f.model, cabinetFaces(c()), { from, dir: { ...fr.ex, z: 0 } })!;
    const left = board(f, id, 'bok levý');
    expect(hit).toMatchObject({ host: { board: [id, left.id] }, side: 'left' });
    expect([hit.u, hit.v]).toEqual([200 - left.y, 500 - left.z]);
  });
});

describe(`${M} 1.9: přichycení na ploše`, () => {
  const at = (u: number, v: number, tol = 20, pick = 0) => {
    const { f, id, c } = setup();
    const host = { board: [id, board(f, id, 'bok levý').id] as const };
    const other = panel(
      f,
      { kind: 'face', host, edges: { left: 0, bottom: 0 } },
      { width: 200, height: 200 },
    );
    const d = draftItem(f.model, c().storeyId, 'cushionPanel', { width: 100, height: 100 })!;
    const spot = { host, side: 'left' as const, u, v, seen: 'both' as const };
    const s = snapOnFace(d.model, d.item, spot, { angle: 0, tol, pick })!;
    return { ...s, e: faceEdges(d.model, d.item, s.mount)!, f, other };
  };

  it(`${M} 1.9: na osu a na hranu, čára přichycení leží na nich`, () => {
    const s = at(245, 845);
    expect(s.mount).toMatchObject({
      u: board(s.f, Object.keys(s.f.model.cabinets)[0]!, 'bok levý').length / 2,
    });
    expect(s.e.top).toBeCloseTo(0);
    expect(s.guides.map((g) => g.axis)).toEqual(['u', 'v']);
    expect(s.label).toMatch(/osa.*hrana/);
  });

  it(`${M} 1.9: k sousednímu panelu – těsně vedle, C vezme další místo`, () => {
    const s = at(0, 255);
    expect(s.e.bottom).toBeCloseTo(200);
    expect(s.label).toMatch(/těsně k sousednímu/);
    expect(s.count).toBeGreaterThan(0);
  });

  it(`${M} 1.9: bez přichycení po celých mm uvnitř desky; Alt smí přes hranu`, () => {
    const s = at(-300, 555.4);
    expect(Math.min(s.e.left, s.e.right)).toBeCloseTo(0);
    expect(s.mount.v).toBe(555);
    expect(at(-30, 555.4, 0).mount).toMatchObject({ u: -30, v: 555.4 });
  });
});

describe(`${M} 5: náhled leží přesně tam, kde bude hotový kus`, () => {
  it.each([
    ['bok levý', 'left', 0],
    ['bok pravý', 'right', 30],
    ['strop', 'top', 0],
    ['dno', 'bottom', 0],
  ] as const)(`${M} 5: %s, strana %s, úhel %d°`, (name, side, angle) => {
    const { f, id } = setup();
    const host = { board: [id, board(f, id, name).id] as const };
    const it = panel(f, { kind: 'face', host, side, angle }, { width: 200, height: 120, corner: 0 });
    const box = ghostBox(f.model, f.model.items[it]!)!;
    const fr = cabinetFrame(f.model, f.model.cabinets[id]!);
    const pts = [...box.back, ...box.front];
    const real = boxIn(f, it, id);
    const zs = pts.map((p) => p.z - fr.z0);
    // Otočený panel má oblé hrany, jeho roh je proto o pár mm uvnitř obrysu.
    const slack = angle ? 8 : 0.5;
    expect(Math.abs(Math.min(...zs) - real.z[0]!)).toBeLessThan(slack);
    expect(Math.abs(Math.max(...zs) - real.z[1]!)).toBeLessThan(slack);
  });

  it(`${M} 5: návrh dílu z knihovny i panelu nic nezapíše a drží na ploše`, () => {
    const { f, id } = setup();
    const before = f.model;
    const d = draftItem(f.model, f.storeyId, 'bent-bracket')!;
    const host = { board: [id, board(f, id, 'bok levý').id] as const };
    const mount: FaceMount = { kind: 'face', host, side: 'left', u: 200, v: 300, angle: 0 };
    expect(facePose(d.model, d.item, mount)).not.toBeNull();
    expect(f.model).toBe(before);
    expect(spotPoint(faceFrame(f.model, host, 'left')!, 'left', 0, 0)).toHaveProperty('z');
  });
});

describe(`${M} 6: díl z AI na kterékoli desce`, () => {
  it(`${M} 6: vzor knihovny položený rukou na bok se do projektu přidá sám; bez plochy ho nábytek dál odmítne`, () => {
    const { f, id } = setup();
    const host = { board: [id, board(f, id, 'bok levý').id] };
    const [it] = f.run('item.place', { template: 'bent-bracket', mount: { kind: 'face', host } });
    expect(f.model.items[it!]!.mount).toMatchObject({ kind: 'face', side: 'left' });
    expect(Object.values(f.model.itemTemplates)).toHaveLength(1);
    f.run('item.place', { template: 'bent-bracket', mount: { kind: 'face', host, side: 'right' } });
    expect(Object.values(f.model.itemTemplates)).toHaveLength(1);
    const at = { storeyId: f.storeyId, point: { x: 0, y: 0 } };
    expect(() => f.run('item.place', { template: 'handleKnob', ...at })).toThrow(/čelům skříně/);
  });

  it(`${M} 6 / kontrola editorů: díl položený rukou jde po desce dál posouvat a otáčet, na jinou stranu ne`, () => {
    const { f, id } = setup();
    const host = { board: [id, board(f, id, 'strop').id] };
    const place = { template: 'bent-bracket', mount: { kind: 'face', host, side: 'top', u: 300, v: 200 } };
    const [it = ''] = f.run('item.place', place);
    const tid = Object.keys(f.model.itemTemplates)[0]!;
    expect(f.model.itemTemplates[tid]?.mounts).not.toContain('faceTop');
    f.run('item.update', { itemId: it, mount: { kind: 'face', u: 320, v: 210 } });
    f.run('item.update', { itemId: it, mount: { kind: 'face', angle: 15 } });
    expect(f.model.items[it]!.mount).toMatchObject({ side: 'top', u: 320, v: 210, angle: 15 });
    expect(() => f.run('item.update', { itemId: it, mount: { kind: 'face', side: 'bottom' } })).toThrow(
      /dovoluje jen uložení/,
    );
  });

  it(`${M} 6: úchytka na stropě leží zády na desce`, () => {
    const { f, id } = setup();
    const host = { board: [id, board(f, id, 'strop').id] };
    const [it] = f.run('item.place', {
      template: 'handleBar',
      mount: { kind: 'face', host, side: 'top', u: 300, v: 200 },
    });
    const own = draftItem(f.model, f.storeyId, 'handleBar')!;
    const z = boxIn(f, it!, id).z;
    expect(z[1]! - z[0]!).toBeLessThan(80);
    expect(own.item.params).toBeDefined();
  });
});

describe(`${M} 6: mezera v řadě`, () => {
  it(`${M} 6: řada zleva doprava, mezera mezi sousedy`, () => {
    const { f, id, c } = setup();
    const b = cabinet(f, 1700);
    cabinet(f, 2500);
    const row = cabinetRow(f.model, c());
    expect(row.map((p) => Math.round(p.box.x))).toEqual([0, 1700, 2500]);
    const gaps = gapsIn(row);
    expect(gaps).toHaveLength(1);
    expect(gaps[0]).toMatchObject({ cabinets: [id, b], x0: 800, x1: 1700 });
  });
});

describe(`${M} 1.10: výběr panelu v editoru a potah jednoho kusu`, () => {
  it(`${M} 1.10: klik na panel na boku ho vybere, za dvířky schovaný ne`, () => {
    const { f, id, c } = setup();
    const host = { board: [id, board(f, id, 'bok levý').id] };
    const on = panel(f, { kind: 'face', host, u: 250, v: 400 }, { width: 200, height: 200 });
    expect(editorItemAt(f.model, c(), 'front', { x: -30, y: 400 }, 0)).toBe(`panel:${on}`);
    const back = panel(f, { kind: 'face', host: { board: [id, board(f, id, /^back/).id] }, side: 'front' });
    const p = { x: 250, y: 440 };
    expect(editorItemAt(f.model, c(), 'front', p, 0)).toBeNull();
    expect(editorItemAt(f.model, c(), 'front', p, 0, (b) => b.role === 'door')).toBe(`panel:${back}`);
    expect(pickedItem(f.model, `panel:${back}`)?.id).toBe(back);
  });

  it('připomínka 2026-12-27: v řezu jde vybrat to, co je za rovinou ve směru pohledu, ne odříznutá polovina', () => {
    const { f, id, c } = setup();
    const inside = (name: string, side: string) =>
      panel(
        f,
        { kind: 'face', host: { board: [id, board(f, id, name).id] }, side, u: 250, v: 400 },
        { width: 200, height: 200 },
      );
    const left = inside('bok levý', 'right');
    inside('bok pravý', 'left');
    expect(editorItemAt(f.model, c(), 'section', { x: 250, y: 400 }, 0)).toBe(`panel:${left}`);
  });

  it(`${M} 1.10: Potah › Změnit platí jen pro vybraný panel; stejný potah nezaloží další typ`, () => {
    const { f, id } = setup();
    const host = { board: [id, board(f, id, 'bok levý').id] };
    const a = panel(f, { kind: 'face', host });
    const b = panel(f, { kind: 'face', host, side: 'right' });
    const wood = f.model.itemTypes[f.model.items[a]!.typeId]!.materials['board']!;
    f.run('item.update', { itemId: a, materials: { fabric: wood } });
    const fabric = (x: string) => f.model.itemTypes[f.model.items[x]!.typeId]!.materials['fabric'];
    expect(fabric(a)).toBe(wood);
    expect(fabric(b)).not.toBe(wood);
    f.run('item.update', { itemId: b, materials: { fabric: wood } });
    expect(f.model.items[b]!.typeId).toBe(f.model.items[a]!.typeId);
    const c = panel(
      f,
      { kind: 'face', host: { board: [id, board(f, id, 'strop').id] } },
      {},
      { materials: { fabric: wood } },
    );
    expect(fabric(c)).toBe(wood);
  });
});
