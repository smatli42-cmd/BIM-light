// Hostitel plátna okna Editoru 2D (ED2): vstup, připojení plátna a pole čísla kóty; sdílí ho rozložení ED2
// i ED2b (Editor2DCad).
import { useEffect, useRef, useState } from 'preact/hooks';
import { attachEditor2DCanvas } from '../../interaction/editor2d/canvas.ts';
import { Editor2DInput } from '../../interaction/editor2d/host.ts';
import type { Session } from '../../session/session.ts';
import type { DimEdit } from '../sheet/BlockOverlays.tsx';

export function useEditorInput(s: Session, blockId: string, setDim: (d: DimEdit) => void) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [h, setH] = useState<Editor2DInput | null>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return undefined;
    const i = new Editor2DInput(s, blockId);
    i.onDimEdit = (screen, dimId, value, apply) => setDim({ screen, dimId, value, ...(apply && { apply }) });
    setH(i);
    const off = attachEditor2DCanvas(canvas, s, i);
    canvas.focus();
    return () => (off(), s.setTool('select'));
  }, [s, blockId]);
  return { ref, h };
}
