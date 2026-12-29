// Veřejné rozhraní zařízení v podhledu (podhledy P7). Tento soubor jen exportuje.
export { adoptable } from './adopt.ts';
export { drawnFixture } from './draw-plan.ts';
export { fixtureGaps } from './gaps.ts';
export { fixtureProblem } from './check.ts';
export { fixtureGhost, fixtureSpot } from './preview.ts';
export { fixtureTile, takenText, tileTaken } from './tile-spot.ts';
export { fixtureLabel } from './label.ts';
export { fixtureKindOf, isElectroType, type FixtureKind } from './library.ts';
export { FIXTURE_COLORS, fixtureParts, type FixturePart } from './bodies.ts';
export {
  fixtureClear,
  fixtureOf,
  fixturePlace,
  fixtures,
  roomAt as fixtureRoomAt,
  type Fixture,
  type FixturePlace,
} from './place.ts';
export {
  autoRow,
  changedRow,
  frameAt,
  readRow,
  fixtureRowOf,
  rowPoints,
  type ReadRow,
  type RowFrame,
  type RowSpec,
} from './row.ts';
