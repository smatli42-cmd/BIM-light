// Migrace 66 → 67: stěna z obrysu (STAV-steny-tvar) – stěna smí mít `outline` (obrys v místních souřadnicích
// referenční čáry). Pole je volitelné, starší data zůstanou beze změny; nová verze brání otevření ve starším programu.
type Obj = Record<string, unknown>;

export const projectV66toV67 = (data: Obj): Obj => ({ ...data });
