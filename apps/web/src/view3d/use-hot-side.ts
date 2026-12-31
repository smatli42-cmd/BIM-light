// Strana kaslíku zvýrazněná s polem v panelu (session/box-side.ts) i ve 3D okně, vidět i přes ostatní prvky.
import { useEffect } from 'preact/hooks';
import { hotPlates, hotSide } from '../session/box-side.ts';
import type { Session } from '../session/session.ts';
import { showFaces } from './face-highlight.ts';
import { cssVar } from './use-viewer.ts';
import type { Viewer } from './viewer.ts';

export function useHotSide(s: Session, viewer: Viewer | null) {
  const side = hotSide(s);
  useEffect(() => {
    if (!viewer || !side) return;
    showFaces(viewer, hotPlates(s), cssVar('--accent') || '#1f6feb', true);
    return () => showFaces(viewer, [], '');
  }, [viewer, side, s.model, s.selection.version]);
}
