// Migrace 65 → 66: lichoběžníková stěna (STAV-steny-tvar) – stěna smí mít `taper` (tloušťka proměnné
// vrstvy na koncích) a vrstva typu příznak `variable`. Obojí je volitelné, starší data zůstanou beze změny.
type Obj = Record<string, unknown>;

export const projectV65toV66 = (data: Obj): Obj => ({ ...data });
