// Dělení ploch povrchů (návrh `docs/navrh-deleni-ploch.md`): čáry, buňky, díly.
export * from './types.ts';
export * from './data.ts';
export { dividerPos, runSegs, zoneSegs, type RunExtent, type Seg } from './segments.ts';
export * from './cells.ts';
export * from './layout.ts';
export * from './room.ts';
export * from './extent.ts';
export { fromFits, freePoint as dividerPoint, refPos } from './line.ts';
export * from './refs.ts';
