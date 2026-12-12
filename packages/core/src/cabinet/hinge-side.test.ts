// Strana pantu musí být stejná v půdorysu i v pohledu na čelo (připomínka uživatele 2026-12-11, varianta A):
// „vpravo / vlevo“ = jak to vidí člověk stojící před čelem skříně. Pohled: čáry z rohů u pantů, vrchol
// uprostřed protější strany. Půdorys: rovná čára od pantu, oblouk k zavírací hraně. Pravou stranu tu
// počítáme nezávisle na lokální soustavě skříně – z polohy čela vůči středu skříně v půdorysu.
import { describe, expect, it } from 'vitest';
import { vec, type Vec2 } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { doorSwing } from './draw.ts';
import { drawCabinetEditorView } from './editor-view.ts';
import { boardBox, boxOutline, cabinetBox, cabinetFrame } from './frame.ts';
import type { Cabinet } from './types.ts';

const T = 'pravidla-interakce / nábytek: strana pantu shodná v půdorysu a v pohledu';
const mid = (ps: readonly Vec2[]) => ({
  x: ps.reduce((s, p) => s + p.x, 0) / ps.length,
  y: ps.reduce((s, p) => s + p.y, 0) / ps.length,
});

function scene(angle: number, mirror: boolean) {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    width: 1764,
    height: 2000,
    depth: 600,
  });
  const cid = id as string;
  f.run('cabinet.splitSpace', { cabinetId: cid, path: [], dir: 'cols', count: 3 });
  f.run('cabinet.setSpace', { cabinetId: cid, path: [0], front: 'door', hinge: 'right' });
  f.run('cabinet.setSpace', { cabinetId: cid, path: [1], front: 'door', hinge: 'left' });
  f.run('cabinet.splitSpace', { cabinetId: cid, path: [1], dir: 'rows', count: 2, frontOnly: true });
  f.run('cabinet.setSpace', { cabinetId: cid, path: [1, 1], front: 'door', hinge: 'right' });
  f.run('cabinet.setSpace', { cabinetId: cid, path: [2], front: 'doors' });
  if (angle)
    f.run('selection.transform', { cabinetIds: [cid], rotate: { center: vec(0, 0), angleDeg: angle } });
  if (mirror)
    f.run('selection.transform', { cabinetIds: [cid], mirror: { a: vec(5000, -9), b: vec(5000, 9) } });
  return { f, c: () => f.model.cabinets[cid] as Cabinet };
}

/** Strana pantu v půdorysu, jak ji vidí člověk před čelem. */
function planSide(c: Cabinet, m: Parameters<typeof cabinetFrame>[0], boardId: string): 'left' | 'right' {
  const cf = cabinetFrame(m, c);
  const b = c.boards.find((x) => x.id === boardId)!;
  const centre = mid(boxOutline(cf, cabinetBox(c)));
  const door = mid(boxOutline(cf, boardBox(b)));
  const n = { x: door.x - centre.x, y: door.y - centre.y };
  // Čelo míří od středu skříně; člověk se dívá proti n, jeho pravá ruka = (−n.y, n.x).
  const right = { x: -n.y, y: n.x };
  const hinge = doorSwing(cf, b)[0]!;
  return (hinge.x - door.x) * right.x + (hinge.y - door.y) * right.y > 0 ? 'right' : 'left';
}

/** Strana pantu v pohledu na čelo: vrchol značky (prostřední bod) je na protější straně. */
function viewSide(m: Parameters<typeof cabinetFrame>[0], c: Cabinet, boardId: string): 'left' | 'right' {
  const d = drawCabinetEditorView(m, c.id, 'front');
  const p = d.primitives.find((x) => x.source.role === `otevírání ${boardId}`);
  if (!p || p.kind !== 'line') throw new Error(`značka ${boardId} chybí`);
  const [a, apex, b] = p.points as [Vec2, Vec2, Vec2];
  // Varianta A: obě čáry z rohů na straně pantů (stejné u, dole a nahoře), vrchol uprostřed výšky.
  expect(b.x).toBeCloseTo(a.x, 6);
  expect(apex.y).toBeCloseTo((a.y + b.y) / 2, 6);
  return a.x > apex.x ? 'right' : 'left';
}

describe(T, () => {
  for (const mirror of [false, true])
    for (const angle of [0, 90, 180, 270])
      it(`${T}: natočení ${angle}°${mirror ? ', zrcadlená' : ''}`, () => {
        const { f, c } = scene(angle, mirror);
        const doors = c().boards.filter((b) => b.role === 'door');
        expect(doors).toHaveLength(5);
        const rows = doors.map((b) => [
          b.gen,
          b.hinge,
          planSide(c(), f.model, b.id),
          viewSide(f.model, c(), b.id),
        ]);
        for (const [gen, hinge, plan, view] of rows) {
          expect(plan, `${gen} půdorys`).toBe(view);
          // Bez zrcadlení platí zadání (zrcadlení strany prohodí).
          if (!mirror) expect(plan, `${gen} zadání`).toBe(hinge);
        }
        // Zrcadlení i po přestavbě přihrádek (změna rozměru) drží prohozené strany.
        if (mirror) {
          const before = rows.map((r) => r[2]).sort();
          f.run('cabinet.setCorpus', { cabinetId: c().id, depth: 590 });
          const after = c()
            .boards.filter((b) => b.role === 'door')
            .map((b) => planSide(c(), f.model, b.id))
            .sort();
          expect(after).toEqual(before);
        }
      });
});
