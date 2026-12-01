// Migrace 63 → 64: přibyla 2D kresba (základ 22); starší projekty ji nemají.
type Obj = Record<string, unknown>;

export const projectV63toV64 = (data: Obj): Obj => ({ ...data, drafts: data['drafts'] ?? {} });
