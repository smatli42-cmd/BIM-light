// Obálka celého kusu na výkrese pohledu nebo řezu (po výkrese a svisle): vně ní leží řady kót výkresu sestavy.
import type { Model } from '../model/types.ts';
import { toFrame, type SectionFrame } from '../section/frame.ts';
import type { Section } from '../section/types.ts';
import { onAxes } from './axes.ts';
import { piecePlace } from './lines.ts';
import type { SheetSpan } from './spans.ts';

/** null = pohled není z výkresu kusu nebo kus nemá tvar. */
export function pieceSheetBox(m: Model, s: Section, f: SectionFrame): SheetSpan | null {
  const d = s.piece && m.pieceDrawings[s.piece.drawingId];
  const p = d && piecePlace(m, d);
  if (!p) return null;
  const { axes, box: b } = p;
  const at = [b.x0, b.x1].flatMap((x) => [b.y0, b.y1].map((y) => toFrame(f, onAxes(axes, x, y))));
  const [us, ds] = [at.map((q) => q.u), at.map((q) => q.d)];
  // Pohled shora má svisle na výkrese hloubku kusu (turn.ts).
  const [z0, z1] = f.turn === undefined ? [b.z0, b.z1] : [Math.min(...ds), Math.max(...ds)];
  return { u0: Math.min(...us), u1: Math.max(...us), z0, z1 };
}
