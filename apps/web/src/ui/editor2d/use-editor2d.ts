// Který blok má otevřené okno Editoru 2D; komponenta se překreslí jen při otevření / zavření okna
// (ne při každé změně modelu – pod ní je celé pracovní okno).
import { useEffect, useState } from 'preact/hooks';
import { editor2dBlock } from '../../session/editor2d.ts';
import type { Session } from '../../session/session.ts';

export function useEditor2DBlock(s: Session): string | null {
  const [id, setId] = useState(() => editor2dBlock(s));
  useEffect(() => s.subscribe(() => setId(editor2dBlock(s))), [s]);
  return id;
}
