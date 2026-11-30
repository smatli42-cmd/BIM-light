// Migrace projektu 59 → 60 (odkazová čára popisky místnosti, pokyn uživatele 2026-11-30): nové volitelné
// pole `Room.tagLeader`; starší místnosti zůstanou bez čáry (kreslí se beze změny). Verze se zvedá, aby
// starší program nový soubor odmítl, místo aby čáry tiše zahodil. Poškozená čára (bez pole bodů) se smaže.
type Obj = Record<string, unknown>;

export function projectV59toV60(data: Obj): Obj {
  const rooms = (data['rooms'] ?? {}) as Record<string, Obj>;
  const out = Object.fromEntries(
    Object.entries(rooms).map(([k, r]) => {
      const l = r['tagLeader'] as Obj | undefined;
      if (!l || Array.isArray(l['elbows'])) return [k, r];
      const { tagLeader: _l, ...rest } = r;
      return [k, rest];
    }),
  );
  return { ...data, rooms: out };
}
