// Osazení předmětů do nábytku – veřejná část.
export * from './types.ts';
export { aboveFixed, defaultAbove, maxAbove, resolveSeating, seatingOf } from './resolve.ts';
export { seatedShape } from './shape.ts';
export { seatingClashes, type SeatingClash } from './clash.ts';
