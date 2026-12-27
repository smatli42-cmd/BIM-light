// Průchod nábytkem 3 (schválené návrhy 2026-12-27): profil hrany obejde i oblý roh desky – kresba a 3D (obojí
// z těles) a délka ve výpisu.
import { expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { boardFaces } from './board-cutouts.ts';
import { boardOutlineEdges } from './board-edges.ts';
import { edgeStrips } from './edge-profile.ts';
import { cabinetParts } from './parts.ts';
import { cabinetSolids } from './solids.ts';
import { roundedContour } from './table-outline.ts';
import type { Board, Cabinet } from './types.ts';

const P = 'průchod nábytkem 3 / profil hrany přes oblý roh';

function shelf() {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    ...{ storeyId: f.storeyId, point: vec(0, 0), width: 1036, height: 850, depth: 600, shelves: 1 },
  });
  const [profileId] = f.run('profile.create', { template: 'hrana-r3' });
  const c = () => f.model.cabinets[id as string] as Cabinet;
  const b = () => c().boards.find((x) => x.role.startsWith('shelf')) as Board;
  const own = { cabinetId: id, boardId: b().id };
  const round = (r: number) =>
    f.run('cabinet.setBoardOutline', { ...own, contour: roundedContour(b().length, b().width, r) });
  const edge = (i: number, on = true) =>
    f.run('cabinet.setEdgeProfile', { ...own, edge: i, profileId: on ? (profileId as string) : null });
  const named = (name: string) => boardOutlineEdges(b()).find((e) => e.name === name)?.index as number;
  const arcs = () => boardOutlineEdges(b()).filter((e) => e.bulge && b().edgeProfiles?.[e.index]).length;
  return { f, c, b, own, round, edge, named, arcs, profileId: profileId as string };
}
const area = (p: readonly { x: number; y: number }[]) =>
  Math.abs(
    p.reduce((s, a, i) => {
      const q = p[(i + 1) % p.length] as { x: number; y: number };
      return s + (a.x * q.y - q.x * a.y) / 2;
    }, 0),
  );

it(`${P}: roh mezi dvěma hranami se stejným profilem ho dostane sám a zase ztratí`, () => {
  const x = shelf();
  x.round(80);
  x.edge(x.named('přední'));
  expect(x.arcs()).toBe(0);
  x.edge(x.named('pravá'));
  expect(x.arcs()).toBe(1);
  x.edge(x.named('zadní'));
  x.edge(x.named('levá'));
  expect(x.arcs()).toBe(4);
  x.edge(x.named('zadní'), false);
  expect(x.arcs()).toBe(2);
});

it(`${P}: zaoblení až po profilu dá stejný výsledek`, () => {
  const x = shelf();
  for (const i of [0, 1, 2, 3]) x.edge(i);
  x.round(80);
  expect(Object.keys(x.b().edgeProfiles ?? {})).toHaveLength(8);
});

it(`${P}: tělesa rohu mají zaoblenou hranu, deska a pás na sebe navazují bez mezery`, () => {
  const x = shelf();
  const full = () => boardFaces(x.b()).reduce((s, p) => s + area(p), 0);
  x.round(80);
  for (const n of ['přední', 'pravá', 'zadní', 'levá']) x.edge(x.named(n));
  const b = x.b();
  const strips = edgeStrips(x.f.model, b);
  const plate = boardFaces(b, x.f.model).reduce((s, p) => s + area(p), 0);
  expect(plate + strips.reduce((s, q) => s + area(q.quad), 0)).toBeCloseTo(full(), 0);
  // Bod na líci oblouku ve 45°: jen mezi zaobleními R3, nahoře a dole ustoupí dovnitř.
  const mid = { x: b.x + b.length - 80 + 80 * Math.SQRT1_2, y: b.y + 80 - 80 * Math.SQRT1_2 };
  const z = cabinetSolids(x.f.model, x.c())
    .filter((s) => s.boardId === b.id)
    .flatMap((s) => s.faces.flat())
    .filter((p) => Math.hypot(p.x - mid.x, p.y - mid.y) < 0.05)
    .map((p) => p.z - b.z);
  expect(Math.min(...z)).toBeCloseTo(3, 0);
  expect(Math.max(...z)).toBeCloseTo(b.thickness - 3, 0);
});

it(`${P}: výpis uvede délku i s oblouky; oblouk menší než profil se odmítne`, () => {
  const x = shelf();
  x.round(80);
  for (const n of ['přední', 'pravá', 'zadní', 'levá']) x.edge(x.named(n));
  const { length: l, width: w } = x.b();
  const total = Math.round(2 * (l + w - 320) + 2 * Math.PI * 80);
  const row = cabinetParts(x.f.model, x.c()).find((r) => r.boardIds.includes(x.b().id));
  expect(row?.note).toContain(`oblé rohy`);
  expect(row?.note).toContain(`${total} mm`);
  x.round(2);
  const arc = boardOutlineEdges(x.b()).find((e) => e.bulge)?.index;
  const r = x.f.editor.execute('cabinet.setEdgeProfile', { ...x.own, edge: arc, profileId: x.profileId });
  expect(!r.ok && r.error.message).toContain('malý poloměr');
});
