/** Hodnota s.typeEditor pro záložku Povrchy bez vybraného povrchu (Rozhodl Code 25). */
export const APPEARANCES_TAB = '#povrchy-knihovna';

/** Patří id do záložky Povrchy? (povrchy mají id „povrch.slug“). */
export const isAppearanceTab = (id: string): boolean => id === APPEARANCES_TAB || id.startsWith('povrch.');
