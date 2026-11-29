// Migrace projektu 49 → 50 (hlášení uživatele 2026-11-29): napojení stěn má nová volitelná pole stylu rohu
// (`joinStyle`, `throughWallId`). Starý projekt je nemá = Automaticky, rohy se nezmění – data beze změny.
type Obj = Record<string, unknown>;

export const projectV49toV50 = (data: Obj): Obj => ({ ...data });
