// Hostitel plátna okna Editoru 2D (ED2): vstup, připojení plátna a pole čísla kóty; sdílí ho rozložení ED2
// i ED2b (Editor2DCad).
import { useEffect, useMemo, useRef } from 'preact/hooks';
import { attachEditor2DCanvas } from '../../interaction/editor2d/canvas.ts';
import { Editor2DInput } from '../../interaction/editor2d/host.ts';
import type { Session } from '../../session/session.ts';
import { dropStroke } from '../../session/stroke.ts';
import type { DimEdit } from '../sheet/BlockOverlays.tsx';

export function useEditorInput(s: Session, blockId: string, setDim: (d: DimEdit) => void) {
  const ref = useRef<HTMLCanvasElement>(null);
  // Hostitel hned při prvním vykreslení: s příkazovým řádkem až ve druhém by se plátno zmenšilo po prvním
  // přiblížení a kresba by po otevření uskočila.
  const h = useMemo(() => new Editor2DInput(s, blockId), [s, blockId]);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return undefined;
    h.onDimEdit = (screen, dimId, value) => setDim({ screen, dimId, value });
    const off = attachEditor2DCanvas(canvas, s, h);
    canvas.focus();
    return () => (off(), dropStroke(s, h.dims), s.setTool('select'));
  }, [s, h]);
  return { ref, h };
}
