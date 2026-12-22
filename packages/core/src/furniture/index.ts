// Nábytek jako celek (I1c): označení skříní a předmětů, jejich údaje, místnost a popiska.
export * from './marks.ts';
export { sameTypeIds } from './type-marks.ts';
export * from './facts.ts';
export * from './label.ts';
export * from './label-place.ts';
export { FURNITURE_TAG_SIZE, furnitureTagLayout, isTagShape, tagContent, tagOutside } from './tag.ts';
export type { FurnitureTagLayout, PieceOutline, TagSize } from './tag.ts';
export { pieceOutline } from './piece-outline.ts';
