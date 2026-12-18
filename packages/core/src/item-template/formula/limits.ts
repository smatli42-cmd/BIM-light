// Limity šablon (navrh-p2b-sablony 5.2 bod 4, Rozhodl Code 7): ochrana před zpomalením a pádem
// u dat od AI nebo z cizího souboru. Překročení = česká chyba, ne pád. Nastavitelné jen zde.

/** Nejvýš znaků jednoho vzorce. */
export const MAX_FORMULA_LENGTH = 500;
/** Nejvýš úrovní vnoření stromu výrazu (závorky, operátory, funkce). */
export const MAX_FORMULA_DEPTH = 32;
/** Nejvýš měr (parametrů) šablony. */
export const MAX_PARAMS = 60;
/** Nejvýš vztahů (odvozených měr) šablony. */
export const MAX_DERIVED = 60;
/** Nejvýš dílů šablony (hlídá PS2). */
export const MAX_PARTS = 200;
/** Nejvýš kopií jednoho dílu `repeat` (hlídá PS2). */
export const MAX_REPEAT = 100;
/** Nejvýš těles celé šablony po kopiích (hlídá PS2). */
export const MAX_SOLIDS = 500;
