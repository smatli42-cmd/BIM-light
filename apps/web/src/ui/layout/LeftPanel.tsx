// Levý panel hlavního okna: info box (Vlastnosti) s dělítkem. Když je aktivní editor skříně s vlastním panelem
// (R7), info box se skryje – skříň i dílec má vlastnosti v panelu editoru a levá
// strana patří jen jemu (schválená maketa). Pracuje-li se vedle ve 3D okně, info box je vidět.
import type { Session } from '../../session/session.ts';
import { editedCabinet } from '../cabinet-editor/in-front.ts';
import { editedAssembly } from '../../session/assembly-editor.ts';
import { editedTemplate } from '../../session/template-editor.ts';
import { useSession } from '../use-session.ts';
import { InfoBox } from './InfoBox.tsx';
import { Splitter } from './Splitter.tsx';

/** Editor skříně v aktivním okně nahrazuje info box svým panelem. */
export const infoBoxHidden = (s: Session): boolean =>
  !!editedCabinet(s) || !!editedAssembly(s) || !!editedTemplate(s);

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
