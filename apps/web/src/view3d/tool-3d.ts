// Nástroj ve 3D okně (připomínka uživatele 2026-12-01; Revit: nástroj, který v pohledu nejde, se v něm nedá
// použít; Archicad pamatuje nástroj po okně). Ve 3D jde kreslit jen trám, spojovat prvky a vybírat. Když se
// aktivuje 3D okno s nástrojem, který tam nejde, přepne se na Výběr; návrat do půdorysu ho vrátí, pokud ve 3D
// zůstal Výběr (nástroj zvolený ve 3D – trám, spojit – zůstává). Rozhodl Code v docs/STAV-3d.md.
import type { ToolId } from '../interaction/types.ts';
import type { Session } from '../session/session.ts';

/** Nástroje, které ve 3D okně fungují (use-viewer.ts: výběr, trám beam-3d.ts, spojit prvky join.ts,
 * střešní okno roof-window-3d.ts). */
export const TOOLS_3D: ReadonlySet<ToolId> = new Set<ToolId>(['select', 'beam', 'join', 'roofWindow']);

export const NOT_IN_3D = 've 3D zatím nejde';

const before = new WeakMap<Session, ToolId>();

/** Aktivace 3D okna: nástroj, který ve 3D nejde, se zapamatuje a přepne na Výběr. */
export function enterTool3D(s: Session) {
  if (TOOLS_3D.has(s.tool.id)) return;
  before.set(s, s.tool.id);
  s.setTool('select');
}

/** Návrat do půdorysu: vrátí zapamatovaný nástroj (jen když ve 3D zůstal Výběr). */
export function leaveTool3D(s: Session) {
  const t = before.get(s);
  before.delete(s);
  if (t && s.tool.id === 'select') s.setTool(t);
}

/** Kurzor 3D okna podle nástroje: Výběr šipka, trám a spojit nitkový kříž (jako v půdorysu). */
export const cursor3D = (s: Session): string => (s.tool.id === 'select' ? 'default' : 'crosshair');
