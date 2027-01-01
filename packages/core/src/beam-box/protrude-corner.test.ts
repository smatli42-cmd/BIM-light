// Trám pod rovným podhledem u kaslíku v rohu do L (zkouška vydání 6, 1. 1. 2027): trám zakrytý druhým kaslíkem nebo končící na
// hraně podhledu se nehlásí, trám opravdu trčící ano. Scéna je vymyšlená.
import { expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { CEILING_TYPE_ID } from '../slab-roof/library.ts';
import { fixture } from '../testing/fixture.ts';
import { protrusions } from './protrude.ts';
import { solvedBoxes } from './solve.ts';

const Z = 'zkouška vydání 6 / podhled pod boční zdí';
const CEILING = 3000;

/** Kaslík podél okapu v šikmině (y = 1 150), rovný strop +3 000 se k němu protáhne; druhý trám 150 pod stropem jde napříč. */
function corner(start: number, boxed: boolean, low = CEILING - 151) {
  const f = fixture();
  const { storeyId } = f;
  f.run('wall.rectangle', { storeyId, typeId: f.type('Zdivo 300'), a: vec(0, 0), b: vec(14000, 12000) });
  const [roofId = ''] = f.run('roof.create', {
    ...{ storeyId, typeId: 'roof-type-tiles-240', shape: 'gable', slope: 22, refOffset: 2409 },
    rect: { a: vec(0, 0), b: vec(14000, 12000) },
  });
  const [slabId = ''] = f.run('slab.create', {
    ...{ storeyId, typeId: CEILING_TYPE_ID, slabFunction: 'ceiling', topOffset: CEILING + 214 },
    rect: { a: vec(0, 3000), b: vec(14000, 9000) },
  });
  f.run('slab.joinRoof', { slabId, roofId });
  const [typeId] = f.run('beamType.create', { name: 'T', width: 150, height: 200 });
  const beam = (a: object, b: object) =>
    f.run('beam.create', { storeyId, role: 'beam', typeId, vAlign: 'bottom', start: a, end: b });
  const eave = beam({ x: 300, y: 1150, z: 2849 }, { x: 13700, y: 1150, z: 2849 });
  const [boxId] = f.run('beamBox.create', { beamIds: eave });
  const cross = beam({ x: 6000, y: start, z: CEILING - 151 }, { x: 6000, y: 8000, z: CEILING - 151 });
  if (boxed) f.run('beamBox.create', { beamIds: cross });
  // Třetí trám vedle druhého: kaslík druhého ho zakrývá jen tehdy, když z něj netrčí.
  const extra = beam({ x: 6000, y: start, z: low }, { x: 6000, y: 8000, z: low });
  const own = solvedBoxes(f.model).find((b) => b.box.id === boxId)!;
  const flat = own.spans.flatMap((s) => [s.left, s.right]).filter((e) => e.face && e.from !== null);
  const found = protrusions(f.model, own).filter((p) => p.into === 'ceiling');
  return { cross: cross[0], extra: extra[0], flat, found: found.map((p) => [p.beamId, Math.round(p.by)]) };
}

it(`${Z}: trám v druhém kaslíku se u rovného podhledu nehlásí, bez kaslíku ano`, () => {
  const [bare, hidden] = [corner(1260, false), corner(1260, true)];
  expect(bare.flat.length).toBeGreaterThan(0);
  expect(bare.found.map(([id]) => id)).toContain(bare.cross);
  expect(hidden.found).toEqual([]);
});

it(`${Z}: trám, který trčí i z druhého kaslíku, se hlásí dál`, () => {
  const { extra, found } = corner(1260, true, CEILING - 190);
  expect(found.map(([id]) => id)).toEqual([extra]);
});

it(`${Z}: trám, který na hraně podhledu jen končí, do něj nezasahuje`, () => {
  const { flat } = corner(1260, false);
  const edge = 1150 + Math.max(...flat.map((e) => Math.abs(e.from ?? 0)));
  expect(corner(edge - 100, false).found.length).toBeGreaterThan(0);
  expect(corner(edge, false).found).toEqual([]);
});
