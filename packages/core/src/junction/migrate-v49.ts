// Migrace projektu 49 → 50 (hlášení uživatele 2026-11-29): napojení stěn má nová volitelná pole stylu rohu
// (`joinStyle`, `throughWallId`) – starý projekt je nemá = Automaticky, rohy se nezmění. Generátor krovu
// dostane přesah pozednice do štítu 0 (pozednice končí o vnitřní líc štítu).
type Obj = Record<string, unknown>;

function withOverhang(frame: unknown): unknown {
  if (!frame || typeof frame !== 'object') return frame;
  const f = frame as Obj;
  const s = (f.settings ?? {}) as Obj;
  return { ...f, settings: { wallplateOverhang: 0, ...s } };
}

export function projectV49toV50(data: Obj): Obj {
  const frames = data.roofFrames as Obj | undefined;
  if (!frames) return { ...data };
  return {
    ...data,
    roofFrames: Object.fromEntries(Object.entries(frames).map(([k, v]) => [k, withOverhang(v)])),
  };
}
