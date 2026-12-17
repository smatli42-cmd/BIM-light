// Zvýraznění položky palety Editoru 2D (dosavadní paleta i paleta C podle makety).
import type { Editor2DInput } from '../../interaction/editor2d/host.ts';
import type { Session } from '../../session/session.ts';
import type { PaletteItem } from './palette.ts';

/** Je položka právě zapnutá (nástroj plochy, nebo režim okna)? */
export function isOn(s: Session, h: Editor2DInput | null, it: PaletteItem): boolean {
  if (!h) return false;
  const t = it.target;
  if (t.kind === 'tool') return h.mode === 'draft' && s.tool.id === t.tool;
  if (t.action === 'select') return h.mode === 'draft' && s.tool.id === 'select';
  return h.mode === t.action;
}
