// Levá paleta okna Editoru 2D: paleta C podle schválené makety (revize rozhraní R3, PaletteB.tsx) – stejná
// komponenta jako hlavní paleta; tlačítko má data-testid `editor2d-tool-<id>`, zapnutý nástroj je zvýrazněný.
import type { Editor2DInput } from '../../interaction/editor2d/host.ts';
import type { Session } from '../../session/session.ts';
import { PaletteB } from './PaletteB.tsx';

export function Palette({ s, h }: { s: Session; h: Editor2DInput | null }) {
  return <PaletteB s={s} h={h} />;
}
