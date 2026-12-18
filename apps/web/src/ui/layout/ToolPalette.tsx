// C – paleta nástrojů vlevo (koncepce rozhraní, část 2; revize rozhraní R3): paleta C podle schválené makety
// ve skupinách, v nízkém okně se sbalí odspodu (palette/MainPalette.tsx, GroupPalette.tsx).
import { MainPalette } from '../palette/MainPalette.tsx';
import type { Session } from '../../session/session.ts';

export function ToolPalette({ s }: { s: Session }) {
  return <MainPalette s={s} />;
}
