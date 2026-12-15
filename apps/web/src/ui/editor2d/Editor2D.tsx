// Okno Editoru 2D (ED2, návrh Editor 2D -2, příklad 1): přes celé pracovní okno (pod horní lištou) – nahoře
// název bloku, lišta nástrojů, vlevo info box (tloušťka v mm a barva čáry jako v půdorysu), uprostřed plátno
// s trackerem a polem čísla kóty, pod ním příkazový řádek, vpravo panel bloku, dole F-klávesy. Plátno
// a klávesy řídí hostitel interaction/editor2d/ (stejný motor 2D kresby jako výkres a razítko).
import { useEffect, useRef, useState } from 'preact/hooks';
import { attachEditor2DCanvas } from '../../interaction/editor2d/canvas.ts';
import { Editor2DInput } from '../../interaction/editor2d/host.ts';
import { closeEditor2D } from '../../session/editor2d.ts';
import type { Session } from '../../session/session.ts';
import { Guard } from '../guard/Guard.tsx';
import { InfoBox } from '../layout/InfoBox.tsx';
import { BlockDimEdit, BlockTracker, type DimEdit } from '../sheet/BlockOverlays.tsx';
import { useSession } from '../use-session.ts';
import { BlockPanel } from './BlockPanel.tsx';
import { CommandLine } from './CommandLine.tsx';
import { Editor2DTools } from './Editor2DTools.tsx';
import { StatusBar } from './StatusBar.tsx';

function useEditorInput(s: Session, blockId: string, setDim: (d: DimEdit) => void) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [h, setH] = useState<Editor2DInput | null>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return undefined;
    const i = new Editor2DInput(s, blockId);
    i.onDimEdit = (screen, dimId, value) => setDim({ screen, dimId, value });
    setH(i);
    const off = attachEditor2DCanvas(canvas, s, i);
    canvas.focus();
    return () => (off(), s.setTool('select'));
  }, [s, blockId]);
  return { ref, h };
}

export function Editor2D({ s, blockId }: { s: Session; blockId: string }) {
  useSession(s);
  const [dim, setDim] = useState<DimEdit>(null);
  const { ref, h } = useEditorInput(s, blockId, setDim);
  const b = s.model.blocks?.[blockId];
  if (!b) return null;
  return (
    <div class="ed2" data-testid="editor2d">
      <div class="ed2-head">
        <strong data-testid="editor2d-title">Editor 2D · {b.name}</strong>
        <Guard name="Lišta Editoru 2D">
          <Editor2DTools s={s} h={h} />
        </Guard>
      </div>
      <div class="ed2-body">
        <Guard name="Info box">
          <InfoBox s={s} />
        </Guard>
        <main class="workspace ed2-center">
          <canvas
            ref={ref}
            tabIndex={0}
            class="drawing ed2-canvas"
            data-testid="editor2d-canvas"
            onContextMenu={(e) => e.preventDefault()}
          />
          <BlockTracker input={h} prefix="editor2d" />
          <BlockDimEdit
            s={s}
            frame={{ kind: 'block', id: blockId }}
            edit={dim}
            close={() => setDim(null)}
            prefix="editor2d"
          />
          <Guard name="Příkazový řádek">
            <CommandLine s={s} h={h} />
          </Guard>
        </main>
        <Guard name="Panel bloku">
          <BlockPanel s={s} b={b} done={(ok) => closeEditor2D(s, ok)} />
        </Guard>
      </div>
      <Guard name="Spodní lišta Editoru 2D">
        <StatusBar s={s} h={h} />
      </Guard>
    </div>
  );
}
