// Ručně posunutý popisek okna v otočeném a zrcadleném domě (docs/revize/2026-12-24-data-ai.md RD-115): posun je
// uložený v půdorysu, musí se proto otočit s oknem – jinak popisek skončí na jiné straně, třeba ve stěně.
import { describe, expect, it } from 'vitest';
import { vec, type Vec2 } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';

const MIRROR = { mirror: { a: vec(9000, 0), b: vec(9000, 1000) } };
const TURN = { rotate: { center: vec(0, 0), angleDeg: 90 } };
const WAYS: [string, object, (v: Vec2) => Vec2][] = [
  ['otočení', TURN, (v) => vec(-v.y, v.x)],
  ['zrcadlení', MIRROR, (v) => vec(-v.x, v.y)],
];
const SHIFT = vec(1100, -500);

function wall() {
  const f = fixture();
  const wallId = f.line(vec(0, 0), vec(6000, 0));
  const [id] = f.run('window.place', { wallId, template: 'okno-1k', offset: 2000 }) as [string];
  f.run('opening.setTagOffset', { openingIds: [id], offset: SHIFT });
  return { f, wallId, id };
}

describe('revize 2026-12-24 RD-115: posunutý popisek okna jde s domem', () => {
  it.each(WAYS)('RD-115: %s stěny na místě', (_n, how, image) => {
    const { f, wallId, id } = wall();
    f.run('selection.transform', { wallIds: [wallId], ...how });
    expect(f.model.openings[id]!.fill!.tagOffset).toEqual(image(SHIFT));
  });

  it.each(WAYS)('RD-115: %s s kopií; originál zůstane', (_n, how, image) => {
    const { f, wallId, id } = wall();
    f.run('selection.transform', { wallIds: [wallId], copy: true, ...how });
    const copy = Object.values(f.model.openings).find((o) => o.id !== id)!;
    expect(copy.fill!.tagOffset).toEqual(image(SHIFT));
    expect(f.model.openings[id]!.fill!.tagOffset).toEqual(SHIFT);
  });

  it.each(WAYS)('RD-115: %s střechy se střešním oknem', (_n, how, image) => {
    const f = fixture();
    const [roofId] = f.run('roof.create', {
      storeyId: f.storeyId,
      typeId: Object.keys(f.model.roofTypes)[0],
      rect: { a: vec(0, 0), b: vec(10000, 8000) },
      shape: 'gable',
      slope: 45,
      refOffset: 3000,
    }) as [string];
    const [id] = f.run('roofWindow.place', { point: vec(5000, 2000), template: 'stresni-kyvne-78x118' }) as [
      string,
    ];
    f.run('opening.setTagOffset', { openingIds: [id], offset: SHIFT });
    f.run('selection.transform', { roofIds: [roofId], slabOpeningIds: [id], ...how });
    expect(f.model.slabOpenings[id]!.fill!.tagOffset).toEqual(image(SHIFT));
  });
});
