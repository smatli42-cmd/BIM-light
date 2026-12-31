// Zkušební scéna pro průřezové služby (registr druhů, revize 07-4, 06-4): jedno podlaží, na kterém je od
// každého druhu s klíčem výběru právě jeden kus (stěny čtyři, řezů pět – ruční a čtyři automatické pohledy).
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { fixture } from './fixture.ts';

/** Podlaží, na kterém je od každého druhu s klíčem výběru právě jeden kus (stěny čtyři). */
export function kindsScene() {
  const f = fixture();
  const storeyId = f.storeyId;
  f.run('view.setStyle', { viewId: f.viewId, styleId: f.style('Elektro') });
  const walls = f.run('wall.rectangle', {
    storeyId,
    typeId: f.type('Zdivo 300'),
    a: vec(0, 0),
    b: vec(9000, 6000),
  });
  const wall = walls[0] as Id;
  f.run('opening.create', { wallId: wall, offset: 1500, width: 1000, height: 1250, sill: 900 });
  const slabType = Object.values(f.model.slabTypes)[0]?.id;
  const [slab] = f.run('slab.create', {
    storeyId,
    typeId: slabType,
    rect: { a: vec(0, 0), b: vec(9000, 6000) },
    slabFunction: 'roof',
  });
  f.run('drain.place', { slabId: slab, points: [vec(8500, 500)] });
  const hole = [vec(7000, 4000), vec(8000, 4000), vec(8000, 5000), vec(7000, 5000)];
  f.run('slabOpening.create', { storeyId, outline: hole, slabIds: [slab] });
  f.run('room.create', { storeyId, point: vec(4500, 3000) });
  const roofType = Object.values(f.model.roofTypes)[0]?.id;
  f.run('roof.create', { storeyId, typeId: roofType, rect: { a: vec(0, 0), b: vec(9000, 6000) } });
  const [beamId] = f.run('beam.create', {
    storeyId,
    role: 'purlin',
    start: { x: 0, y: 3000, z: 2500 },
    end: { x: 9000, y: 3000, z: 2500 },
  });
  f.run('stair.createPreset', { storeyId, shape: 'straight', origin: vec(1200, 1500), width: 1000 });
  f.run('railing.create', {
    storeyId,
    segments: [{ kind: 'free', points: [vec(6000, 1000), vec(8000, 1000)] }],
  });
  // Těleso má jen elektro prvek v podhledu.
  f.run('ceiling.addFixture', { storeyId, kind: 'pendant', point: vec(4500, 3000) });
  f.run('dimension.create', { kind: 'length', ref: { wallId: wall, face: 'ref' }, viewId: f.viewId });
  f.run('planLevelDim.create', { storeyId, point: vec(2000, 4500) });
  f.run('draft.create', { storeyId, shape: { kind: 'line', a: vec(500, 5000), b: vec(2500, 5000) } });
  const [sym] = f.run('block.create', { name: 'Značka', purpose: 'symbol', units: 'model' });
  f.run('draft.create', { blockId: sym, shape: { kind: 'circle', center: vec(0, 0), radius: 300 } });
  f.run('symbol.place', { storeyId, blockId: sym, at: vec(7000, 5000) });
  const [section] = f.run('section.create', { start: vec(-1000, 2000), end: vec(10000, 2000) });
  const [cabinet] = f.run('cabinet.create', {
    storeyId,
    point: vec(6000, 4000),
    width: 800,
    height: 2000,
    depth: 600,
    doors: 2,
  });
  f.run('worktop.create', { cabinetIds: [cabinet] });
  f.run('item.place', { template: 'chair', storeyId, point: vec(9000, 4000) });
  f.run('footing.create', { wallId: walls[1] });
  const own = [vec(3000, 1000), vec(5000, 1000), vec(5000, 2500), vec(3000, 2500)];
  f.run('ceiling.create', { storeyId, points: own });
  f.run('beamBox.create', { beamIds: [beamId] });
  return Object.assign(f, { section: section as Id });
}
