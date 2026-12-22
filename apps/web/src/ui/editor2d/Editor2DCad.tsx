// Okno Editoru 2D v režimu à la AutoCAD (ED2b, pokyn uživatele 2026-12-15, vzor CADcraft): vlevo paleta se
// skupinami Kreslit, Šrafy, Blok, Upravit, Text, Kóta; uprostřed plátno a příkazový řádek; nahoře
// Hotovo / Zahodit, vpravo panely Hladiny, Vlastnosti a Blok; dole stavová lišta s F-klávesami a tloušťkami, bez souřadnic.
// Plátno a klávesy řídí stejný hostitel jako ED2 (interaction/editor2d/).
import { SurfaceFields } from '../Overlays.tsx';
import type { Block2D } from '@bim-light/core';
import { liveProfileCheck } from '../../session/profile-check.ts';
import { Button } from '../kit/Button.tsx';
import { EditorHead } from '../kit/EditorHead.tsx';
import { useState } from 'preact/hooks';
import { closeEditor2D } from '../../session/editor2d.ts';
import { outlinedPart } from '../../session/part-outline.ts';
import type { Session } from '../../session/session.ts';
import { Guard } from '../guard/Guard.tsx';
import { BlockDimEdit, BlockTracker, type DimEdit } from '../sheet/BlockOverlays.tsx';
import { useSession } from '../use-session.ts';
import { BlockPanel } from './BlockPanel.tsx';
import { CommandLine } from './CommandLine.tsx';
import { useEditorInput } from './use-editor-input.ts';
import { LayersPanel } from './LayersPanel.tsx';
import { Palette } from './Palette.tsx';
import { PartOutlinePanel } from './PartOutlinePanel.tsx';
import { PropertiesPanel } from './PropertiesPanel.tsx';
import { StatusBar } from './StatusBar.tsx';

/** Pravý sloupec: Hladiny, Vlastnosti, Blok; u obrysu dílu šablony je první Obrys dílu (maketa E1). */
function Side({ s, b }: { s: Session; b: Block2D }) {
  const part = outlinedPart(s);
  return (
    <aside class="ed2-side panel" data-testid="editor2d-side">
      {part && (
        <Guard name="Obrys dílu">
          <PartOutlinePanel s={s} b={b} t={part.t} p={part.p} />
        </Guard>
      )}
      <Guard name="Hladiny">
        <LayersPanel s={s} />
      </Guard>
      <Guard name="Vlastnosti">
        <PropertiesPanel s={s} />
      </Guard>
      {!part && (
        <Guard name="Panel bloku">
          <BlockPanel s={s} b={b} />
        </Guard>
      )}
    </aside>
  );
}

const close = (s: Session, ok: boolean, skip = false) => closeEditor2D(s, ok, skip ? 'skip' : 'apply');

/** Záhlaví: společný rámeček editorů (Zahodit / Hotovo nahoře). */
function Head({ s, b }: { s: Session; b: Block2D }) {
  const part = outlinedPart(s);
  const bad = !part && liveProfileCheck(s.model, b.id)?.ok === false;
  return (
    <EditorHead
      icon="draft-polyline"
      title={`Editor 2D · ${part ? `Obrys dílu ${part.p.name}` : b.name}`}
      titleTestid="editor2d-title"
      actions={
        bad && (
          <Button
            small
            testid="editor2d-close-unused"
            title="Uloží kresbu, profil zůstane v předchozím tvaru"
            onClick={() => close(s, true, true)}
          >
            Zavřít bez použití
          </Button>
        )
      }
      onDiscard={() => close(s, false)}
      discardTestid="editor2d-discard"
      onDone={() => close(s, true)}
      doneTestid="editor2d-done"
    />
  );
}

export function Editor2DCad({ s, blockId }: { s: Session; blockId: string }) {
  useSession(s);
  const [dim, setDim] = useState<DimEdit>(null);
  const { ref, h } = useEditorInput(s, blockId, setDim);
  const b = s.model.blocks?.[blockId];
  if (!b) return null;
  return (
    <div class="ed2 ed2b" data-testid="editor2d">
      <Head s={s} b={b} />
      <div class="ed2-body">
        <Guard name="Paleta Editoru 2D">
          <Palette s={s} h={h} />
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
          <SurfaceFields s={s} surface={`block:${blockId}`} />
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
        <Side s={s} b={b} />
      </div>
      <Guard name="Spodní lišta Editoru 2D">
        <StatusBar s={s} h={h} />
      </Guard>
    </div>
  );
}
