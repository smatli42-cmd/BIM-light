// Zařizovací předměty u stěny (docs/navrh-zarizovaci-predmety.md, etapa Z1).
export { isFixture, isWallFixture, limitKind, TOP_FIXTURES, WALL_FIXTURES, wallTemplate } from './kind.ts';
export { faceLine, type FaceLine } from './face-line.ts';
export { faceRun, faceRuns, type FaceRun, type RunEnd } from './run.ts';
export * from './spot.ts';
export * from './stops.ts';
export { attachTarget } from './attach.ts';
export { alongSpot, type AlongParam } from './along.ts';
export { fixtureAt } from './place.ts';
export {
  FIXTURE_CHECKS,
  FIXTURE_LIMITS,
  fixtureIssues,
  fixtureState,
  type FixtureCheckKind,
  type FixtureLimits,
  type FixtureState,
} from './check.ts';
export { OUTLET_PARAMS, outletsOf } from './outlets.ts';
export { otherDimStyles, viewFixtureDims } from './dim-groups.ts';
export { fixtureDims, fixtureDimState, fixtureDrawingName, fixtureWalls } from './dim-plan.ts';
export { fixtureTags, fixtureTagState, isFixtureLink, roomFixtures } from './tags.ts';
export { composedDescription } from './list-facts.ts';
export { LID_TOP as WC_LID } from '../item/templates/toilets.ts';
export { isListed } from './listed.ts';
export { axisGaps, axisGapsBehind } from './gaps.ts';
export { fixturePreview, type FixturePreview } from './preview.ts';
