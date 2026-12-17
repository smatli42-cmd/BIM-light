// Levý panel hlavního okna: info box (Vlastnosti) s dělítkem. Když je aktivní editor skříně s vlastním panelem
// (R7, přepínač rozhrani-editory), info box se skryje – skříň i dílec má vlastnosti v panelu editoru a levá
// strana patří jen jemu (schválená maketa). Pracuje-li se vedle ve 3D okně, info box je vidět.
import { flag } from '../../flags.ts';
import { windowCabinet } from '../../session/section-windows.ts';
import type { Session } from '../../session/session.ts';
import { is3DFocused } from '../../view3d/state.ts';
import { useSession } from '../use-session.ts';
import { InfoBox } from './InfoBox.tsx';
import { Splitter } from './Splitter.tsx';

/** Editor skříně v aktivním okně nahrazuje info box svým panelem. */
export const infoBoxHidden = (s: Session, r7 = flag('rozhrani-editory')): boolean =>
  r7 && !is3DFocused(s) && !!windowCabinet(s, s.active);

export function LeftPanel({ s }: { s: Session }) {
  useSession(s);
  if (infoBoxHidden(s)) return null;
  return (
    <>
      <InfoBox s={s} />
      <Splitter panel="infobox" dir={1} />
    </>
  );
}
