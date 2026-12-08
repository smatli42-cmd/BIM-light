// Migrace projektu 81 → 82 (navrh-schodiste-materialy-rez, etapa MS1): schodiště v řezu se šrafou materiálu
// dílů jako stěny, desky a trámy – grafika kategorie Schodiště (patro 1) dostane `hatch: 'material'`, pokud
// ji projekt nemá nastavenou jinak. Dosud se díly schodiště v řezu kreslily jen obrysem bez šrafy a výplně.
// Jen data (zmrazený tvar verze 81); nový projekt to má z CATEGORY_GRAPHICS.
type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);

export function projectV81toV82(data: Obj): Obj {
  const display = data['display'];
  if (!isObj(display) || !isObj(display['categoryGraphics'])) return data;
  const cats = display['categoryGraphics'];
  const stair = isObj(cats['stair']) ? cats['stair'] : {};
  const categoryGraphics = { ...cats, stair: { hatch: 'material', ...stair } };
  return { ...data, display: { ...display, categoryGraphics } };
}
