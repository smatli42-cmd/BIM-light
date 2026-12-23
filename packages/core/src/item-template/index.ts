// Vlastní parametrické šablony nábytku P2b (docs/navrh-p2b-sablony.md). PS1: jazyk vzorců, míry a vztahy.
export * from './formula/ast.ts';
export * from './formula/evaluate.ts';
export * from './formula/limits.ts';
export { didYouMean, nameFromLabel, nameProblem, similarName } from './formula/names.ts';
export { parseFormula } from './formula/parser.ts';
export * from './measures.ts';
export * from './relations.ts';
// PS2: šablona jako data – definice, díly, kontrola a napojení na šablony předmětů.
export * from './custom-types.ts';
export * from './parts.ts';
export * from './validate.ts';
export * from './evaluate-template.ts';
export { customItemTemplate } from './adapter.ts';
// PS3: tvary dílů (válec, vytažený obrys, profil po dráze) a zkouška rozsahů.
export * from './shapes.ts';
export * from './flex.ts';
// PS5: AI cesta – popis jazyka, vzorová šablona, obrys z výkresu PDF.
export { COFFEE_TABLE } from './example.ts';
// STAV-tvary-3d D: díly nábytku (podnož stolu, podpěra police, úchytka) a jejich vzory.
export { PART_LIBRARY } from './example-parts.ts';
export * from './furniture-part.ts';
// STAV-calouneni 4: měkký prošívaný povrch.
export { CUSHION_PATTERN_NAMES, CUSHION_PATTERNS, type CushionShape } from './cushion-types.ts';
export { wholeSolids } from './part-layers.ts';
// PS8: sdílení šablony souborem .json.
export { TEMPLATE_FILE_EXTENSION } from './file.ts';
export { FUNCTION_HELP, templateLanguage } from './language.ts';
export { sheetContours } from './sheet-contour.ts';
// PS6: ruční editor – jemné úpravy definice.
export * from './edit/index.ts';
