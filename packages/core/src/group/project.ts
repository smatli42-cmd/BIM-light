// Skupiny v projektu: prázdné seznamy v novém projektu i migrace 48 → 49.
type Obj = Record<string, unknown>;

/** Doplní prázdné seznamy skupin a typů skupin (co projekt má, zůstane). */
export const withGroups = <T extends Obj>(data: T): T => ({
  ...data,
  groups: data['groups'] ?? {},
  groupTypes: data['groupTypes'] ?? {},
});

export const projectV48toV49 = (data: Obj): Obj => withGroups(data);
