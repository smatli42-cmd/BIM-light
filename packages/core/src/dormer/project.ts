// Vikýře v projektu: prázdné seznamy v novém projektu, migrace 58 → 59 (vikýře, výměny v krovu zapnuté)
// a 60 → 61 (typy vikýřů – skladby dílů se přesunou z nastavení vikýře do typu), 61 → 62 (střecha vikýře
// na hřeben).
type Obj = Record<string, unknown>;

/**
 * Migrace 58 → 59: seznam vikýřů; generátory krovu dostanou výměny zapnuté (pole „Vytvořit výměny“ bylo
 * dosud bez účinku – otvory ve střeše nebyly, takže se tvar krovu nezmění).
 */
export function projectV58toV59(data: Obj): Obj {
  const frames = (data['roofFrames'] ?? {}) as Record<string, Obj>;
  const roofFrames = Object.fromEntries(
    Object.entries(frames).map(([k, f]) => [
      k,
      { ...f, settings: { ...(f['settings'] as Obj), trimmers: true } },
    ]),
  );
  return { ...data, roofFrames, dormers: data['dormers'] ?? {} };
}

/**
 * Migrace 60 → 61 (etapa 1 návrhu vikýře): každá dvojice „typ stěn + typ střechy“ dosavadních vikýřů
 * dostane vlastní typ vikýře (V1, V2…, stejný typ stěny čela i bočnic), vikýř si nechá jen odkaz `typeId`.
 * Díly se tím nezmění. Id typu je odvozené z prvního vikýře (opakovaná migrace dá stejný výsledek).
 */
export function projectV60toV61(data: Obj): Obj {
  const dormers = (data['dormers'] ?? {}) as Record<string, Obj>;
  const types: Record<string, Obj> = { ...((data['dormerTypes'] ?? {}) as Record<string, Obj>) };
  const byPair = new Map<string, string>();
  const out: Record<string, Obj> = {};
  for (const [k, d] of Object.entries(dormers)) {
    const s = (d['settings'] ?? {}) as Obj;
    const { kind: _k, wallTypeId, roofTypeId, ...rest } = s;
    if (typeof s['typeId'] === 'string') {
      out[k] = d;
      continue;
    }
    const pair = `${String(wallTypeId)}|${String(roofTypeId)}`;
    let typeId = byPair.get(pair);
    if (!typeId) {
      typeId = `dormer-type-${k}`;
      byPair.set(pair, typeId);
      const mark = `V${byPair.size}`;
      types[typeId] = {
        id: typeId,
        name: `Pultový vikýř ${mark}`,
        mark,
        kind: 'shed',
        frontWallTypeId: wallTypeId,
        cheekWallTypeId: wallTypeId,
        roofTypeId: roofTypeId ?? null,
      };
    }
    out[k] = { ...d, settings: { ...rest, typeId } };
  }
  return { ...data, dormers: out, dormerTypes: types };
}

/**
 * Migrace 61 → 62 (hlášení uživatele 2026-12-01): nastavení „kam dobíhá střecha vikýře“. Dosavadní vikýře
 * dostanou `roofTo: 'slope'` (zadaný sklon jako dřív), nové mají výchozí „na hřeben“.
 */
export function projectV61toV62(data: Obj): Obj {
  const dormers = (data['dormers'] ?? {}) as Record<string, Obj>;
  const out = Object.fromEntries(
    Object.entries(dormers).map(([k, d]) => {
      const s = (d['settings'] ?? {}) as Obj;
      return [k, { ...d, settings: { roofTo: 'slope', ridgeDrop: 0, ...s } }];
    }),
  );
  return { ...data, dormers: out };
}

/** Doplní vikýřům chybějící nastavení (co vikýř má, zůstane). */
export function withDormerSettings(data: Obj, add: Obj): Obj {
  const dormers = (data['dormers'] ?? {}) as Record<string, Obj>;
  const out = Object.fromEntries(
    Object.entries(dormers).map(([k, d]) => [
      k,
      { ...d, settings: { ...add, ...((d['settings'] ?? {}) as Obj) } },
    ]),
  );
  return { ...data, dormers: out };
}

/** 203 → 204: okap vikýře; starší vikýř ho má podle typu střechy jako dosud. */
export const dormerEaveAsRoof = (data: Obj): Obj =>
  withDormerSettings(data, { eave: 'roof', eaveHeight: 300, eaveBoard: 20, eaveMaterialId: null });

/** 204 → 205: rovný podhled vikýře; starší vikýř ho má vypnutý. */
export const dormerCeilingOff = (data: Obj): Obj =>
  withDormerSettings(data, { flatCeiling: false, clearHeight: 2500 });
