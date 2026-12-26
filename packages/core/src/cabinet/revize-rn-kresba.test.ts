// Kresba, tělesa a příkazy skříně v krajních případech (revize 2026-12-24 RN-78 až RN-88).
import { pieceViewIds } from '../piece-drawing/names.ts';
import { expect, it } from 'vitest';
import { bentPath } from './bent-board.ts';
import { boardLabelAt } from './board-label.ts';
import { drawCabinetEditorView } from './editor-view.ts';
import { expandPath } from './part-path.ts';
import { cabinetParts } from './parts.ts';
import { onSheet } from './section-place.ts';
import { cabinetSolids } from './solids.ts';
import { dimFromView, userDims, viewMap } from './user-dims.ts';
import { dimSegments } from './dim-anchors.ts';
import { effectiveFrame } from '../section/frame.ts';
import { fixture } from '../testing/fixture.ts';
import type { Cabinet } from './types.ts';

function cab(p: object = {}) {
  const f = fixture();
  const at = { storeyId: f.storeyId, point: { x: 0, y: 0 } };
  const id = f.run('cabinet.create', { ...at, width: 800, height: 700, depth: 400, ...p })[0] as string;
  const c = () => f.model.cabinets[id]!;
  const run = (n: string, q: object = {}) => f.run(n, { cabinetId: id, ...q });
  return { f, id, c, run };
}
const door = (c: Cabinet) => c.boards.find((b) => b.role === 'door')!;
const dist = (pts: readonly { x: number; y: number; z: number }[]) =>
  pts.slice(1).reduce((s, p, i) => s + Math.hypot(p.x - pts[i]!.x, p.y - pts[i]!.y, p.z - pts[i]!.z), 0);
const vol = (s: readonly { faces: readonly (readonly { x: number; y: number; z: number }[])[] }[]) =>
  s.reduce(
    (v, x) =>
      v +
      x.faces.reduce((a, f) => {
        const o = f[0]!;
        let t = 0;
        for (let i = 1; i + 1 < f.length; i++) {
          const p = f[i]!,
            q = f[i + 1]!;
          t += o.x * (p.y * q.z - p.z * q.y) - o.y * (p.x * q.z - p.z * q.x) + o.z * (p.x * q.y - p.y * q.x);
        }
        return a + t / 6;
      }, 0),
    0,
  );

it('STAV-nabytek (revize 2026-12-24): šikmo zadaná kóta drží směr po změně rozměru', () => {
  const { f, c, run } = cab({ width: 400, height: 700 });
  const [l, r] = ['side-l', 'side-r'].map((g) => c().boards.find((b) => b.gen === g)!);
  // vodorovná kóta šířky s body v různé výšce
  run('cabinet.addDim', {
    view: 'front',
    offset: -100,
    points: [
      { x: 0, y: 0 },
      { x: 400, y: 380 },
    ],
    anchors: [
      { board: l!.id, edge: 'x0' },
      { board: r!.id, edge: 'x1' },
    ],
  });
  const before = userDims(f.model, c(), 'front')[0]!;
  run('cabinet.setCorpus', { width: 300 });
  const after = userDims(f.model, c(), 'front')[0]!;
  expect(dimSegments(c(), c().dims![0]!)![0]!.value).toBe(300);
  expect(before.dir).toBe('h');
  expect({ dir: after.dir, value: after.value }).toEqual({ dir: 'h', value: 300 });
});
it('STAV-nabytek (revize 2026-12-24): dvířka s výřezem mají úhlopříčky přes celou výšku', () => {
  const { f, id, c, run } = cab({ doors: 1 });
  const d = door(c());
  const marks = () =>
    drawCabinetEditorView(f.model, id, 'front')
      .primitives.flatMap((p) =>
        p.kind === 'line' && p.source?.role === `otevírání ${d.id}` ? [p.points] : [],
      )
      .flat();
  const span = () => {
    const z = marks().map((p) => p.y);
    return Math.round(Math.max(...z) - Math.min(...z));
  };
  const before = span();
  run('cutout.add', { boardId: d.id, shape: 'rect', x: 400, y: 350, width: 200, depth: 200 });
  expect(span()).toBe(before);
});
it('STAV-nabytek (revize 2026-12-24): police s výřezem má dva kolíky', () => {
  const { f, id, c, run } = cab({ shelves: 1 });
  const s = c().boards.find((b) => b.role === 'shelfAdjustable')!;
  const n = () =>
    drawCabinetEditorView(f.model, id, 'front').primitives.filter(
      (p) => p.source?.role === `kolík police ${s.id}`,
    ).length;
  expect(n()).toBe(2);
  run('cutout.add', { boardId: s.id, shape: 'rect', x: 380, y: 180, width: 60, depth: 60 });
  expect(n()).toBe(2);
});
it('STAV-nabytek (revize 2026-12-24): značka skla končí pod šikminou', () => {
  const { f, id, c, run } = cab({ doors: 1, height: 2000 });
  run('cabinet.setGlazing', { path: [], kind: 'frameless' });
  run('cabinet.setSlope', { low: 'left', angle: 45, height: 1000 });
  const d = c().boards.find((b) => b.role === 'door')!;
  const pr = drawCabinetEditorView(f.model, id, 'front').primitives;
  const marks = pr
    .flatMap((p) => (p.kind === 'line' && p.source.role === `sklo ${d.id}` ? [p.points] : []))
    .flat();
  const s = cabinetSolids(f.model, c()).filter((x) => x.boardId === d.id);
  const top = Math.max(...s.flatMap((x) => x.faces.flat().map((p) => p.z)));
  expect(marks.length).toBeGreaterThan(0);
  expect(Math.max(...marks.map((p) => p.y))).toBeLessThanOrEqual(top + 1);
});
it('STAV-nabytek (revize 2026-12-24): popiska rámových dvířek píše materiál vlysu', () => {
  const { f, id, c, run } = cab({ doors: 1 });
  run('cabinet.setFrontStyle', { path: [], template: 'ramove-dub' });
  f.run('pieceDrawing.create', { targetId: id });
  const sid = pieceViewIds(f.model, id).front!;
  const fr = effectiveFrame(f.model.sectionPresets, f.model.sections[sid]!);
  const d = c().boards.find((b) => b.role === 'door')!;
  const s = cabinetSolids(f.model, c()).find((x) => x.boardId === d.id)!;
  const r = onSheet(fr, s);
  const label = boardLabelAt(f.model, sid, { x: (r.u0 + r.u1) / 2, y: (r.z0 + r.z1) / 2 });
  expect(label?.boardId).toBe(d.id);
  expect(label?.text).toBe(`dvířka – ${f.model.materials[s.materialId!]!.name.toLowerCase()}`);
});
it('STAV-nabytek (revize 2026-12-24): výřez dvířek zůstane ve 3D i s hladkým stylem', () => {
  const { f, c, run } = cab({ doors: 1 });
  const d = () => c().boards.find((b) => b.role === 'door')!;
  run('cutout.add', { boardId: d().id, shape: 'rect', x: 400, y: 350, width: 200, depth: 200 });
  const v = () => Math.round(vol(cabinetSolids(f.model, c()).filter((x) => x.boardId === d().id)) / 1000);
  const before = v();
  const [st] = f.run('frontStyle.create', {
    kind: 'solid',
    name: 'x',
    materialId: Object.keys(f.model.materials)[0],
  });
  run('cabinet.setFrontStyle', { path: [], styleId: st });
  expect(cabinetParts(f.model, c()).find((r) => r.role === 'door')!.note).toContain('výřez');
  expect(v()).toBe(before);
});
it('STAV-nabytek (revize 2026-12-24): ořez šikminou nevystřelí mimo dílec', () => {
  const bad: object[] = [];
  let worst = 0;
  for (const styled of [false, true])
    for (const angle of [1, 3, 5])
      for (const over of [0.1, 0.3, 0.45, 0.499]) {
        const { f, c, run } = cab({ doors: 1 });
        if (styled) run('cabinet.setFrontStyle', { path: [], template: 'ramove-dub' });
        const box = (s: ReturnType<typeof cabinetSolids>) => {
          const x = s.flatMap((q) => q.faces.flat().map((p) => p.x));
          return [Math.min(...x), Math.max(...x)] as const;
        };
        const drop = 800 * Math.tan((angle * Math.PI) / 180);
        run('cabinet.setSlope', { low: 'left', angle, height: 700 - over - drop, cover: false });
        for (const b of c().boards) {
          const s = cabinetSolids(f.model, c()).filter((x) => x.boardId === b.id);
          if (!s.length) continue;
          const [, x1] = box(s);
          const max = b.orientation === 'side' ? b.x + b.thickness : b.x + b.length;
          if (x1 > max + 1) {
            worst = Math.max(worst, x1 - max);
            bad.push({ styled, angle, over, b: b.name, by: Math.round(x1 - max) });
          }
        }
      }
  expect({ worst, bad: bad.slice(0, 6) }).toEqual({ worst: 0, bad: [] });
});
it('STAV-nabytek (revize 2026-12-24): zdvojený bod před obloukem oblouk nenarovná', () => {
  const P = (x: number, y: number) => ({ x, y, z: 0 });
  const a = expandPath({ path: [P(0, 0), P(100, 0), P(300, 0)], arcs: [null, 1] });
  const b = expandPath({ path: [P(0, 0), P(100, 0), P(100, 0), P(300, 0)], arcs: [null, null, 1] });
  expect(dist(b.pts)).toBeCloseTo(dist(a.pts), 1);
});
it('STAV-nabytek (revize 2026-12-24): jen oblouky bez dráhy změní dosavadní dráhu', () => {
  const { c, run, id, f } = cab();
  const P = (x: number, y: number) => ({ x, y, z: 0 });
  const [b] = run('cabinet.addBentBoard', { path: [P(0, 0), P(1000, 0)], z: 0, height: 700 });
  const before = JSON.stringify(bentPath(c(), c().bentBoards![0]!));
  const r = f.editor.execute('cabinet.setBentBoard', { cabinetId: id, id: b, arcs: [0.5] });
  expect(r.ok && JSON.stringify(bentPath(c(), c().bentBoards![0]!)) === before).toBe(false);
});
it('STAV-nabytek (revize 2026-12-24): smazaná výsuvná police se po rozdělení nevrátí', () => {
  const { c, run } = cab({ height: 1500 });
  run('cabinet.setSpace', { path: [], shelves: 1, pullOuts: 1 });
  const del = c()
    .boards.filter((b) => b.gen?.startsWith('pullout:') || b.gen?.startsWith('shelf:'))
    .map((b) => b.id);
  expect(del.length).toBe(2);
  run('cabinet.deleteBoards', { boardIds: del });
  run('cabinet.splitSpace', { path: [], dir: 'cols' });
  expect(
    c()
      .boards.filter((b) => /^(pullout|shelf):/.test(b.gen ?? ''))
      .map((b) => b.gen),
  ).toEqual([]);
});
it('STAV-nabytek (revize 2026-12-24): další tyč, která se do přihrádky nevejde, se odmítne', () => {
  const { f, id } = cab();
  const rails = [{ kind: 'fixed' }, { kind: 'fixed' }, { kind: 'fixed' }];
  const set = (n: number) =>
    f.editor.execute('cabinet.setRails', { cabinetId: id, path: [], rails: rails.slice(0, n) }).ok;
  expect([set(2), set(3)]).toEqual([true, false]);
});

it('STAV-nabytek (revize 2026-12-24): samotné oblouky a uzavření změní i dráhu lišty', () => {
  const { c, run } = cab();
  const path = [0, 400, 800].map((x) => ({ x, y: x === 400 ? 300 : 0, z: 0 }));
  const [id] = run('cabinet.addProfilePart', { template: 'sokl-tvarovany', path });
  run('cabinet.setProfilePart', { partId: id, arcs: [0.4] });
  run('cabinet.setProfilePart', { partId: id, closed: true });
  expect(c().profileParts?.[0]).toMatchObject({ path, arcs: [0.4], closed: true });
});

it('STAV-nabytek (revize 2026-12-24): kóta v půdorysu natočené skříně jde podle kresby, ne podle osy skříně', () => {
  const { f, id, c, run } = cab({ width: 600 });
  f.run('cabinet.update', { cabinetId: id, angle: 90 });
  const map = viewMap(f.model, c(), 'plan');
  const pts = [map.to({ x: 0, y: 0 }), map.to({ x: 600, y: 0 })];
  const at = { x: pts[0]!.x + 150, y: pts[0]!.y };
  run('cabinet.addDim', dimFromView(f.model, c(), 'plan', pts, at));
  expect(userDims(f.model, c(), 'plan')[0]).toMatchObject({ dir: 'v', at: at.x, value: 600 });
});
