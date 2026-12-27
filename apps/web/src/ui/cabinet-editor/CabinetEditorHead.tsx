// Záhlaví editoru skříně podle R7 A: vlevo název velkého pohledu (skříň pojmenovává
// panel vedle; bez panelu název skříně), vpravo Výkres kusu a
// Další ▾ (Uložit do knihovny, Legenda dílců, Ukázat ve 3D projektu, Obnovit smazané dílce). Bez Hotovo –
// změny platí hned. Záložky oken jsou v pruhu záložek nad oknem (revize R2).
import { atypKindOf, DEFAULT_SIDES, type Cabinet, type Id } from '@bim-light/core';
import { useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { makePieceDrawing } from '../../session/piece-drawing.ts';
import { activate } from '../../session/windows.ts';
import { backToAssembly, windowAssembly } from '../../session/assembly-editor.ts';
import { Button } from '../kit/Button.tsx';
import { EditorHead } from '../kit/EditorHead.tsx';
import { MenuItem, MenuSep } from '../kit/Menu.tsx';
import { Icon } from '../icons/Icon.tsx';
import { openLegend, show3d } from './head-actions.ts';
import { SaveTypeForm } from './SaveTypeForm.tsx';
import { SaveAtypButton } from '../atyp-library/SaveAtypButton.tsx';

function More(p: { s: Session; c: Cabinet; close: () => void; save: () => void; parts: () => void }) {
  const { s, c, close } = p;
  const go = (f: () => void) => () => {
    close();
    f();
  };
  return (
    <>
      <MenuItem
        icon="contents"
        label="Uložit do knihovny…"
        testid="cab-editor-more-save"
        onClick={go(p.save)}
      />
      <MenuItem
        icon="table"
        label="Legenda dílců"
        testid="cab-editor-legend"
        onClick={go(() => openLegend(s))}
      />
      <MenuItem
        icon="cube"
        label="Ukázat ve 3D projektu"
        testid="cab-editor-3d"
        onClick={go(() => show3d(s, false))}
      />
      <MenuItem
        icon="cab-boards-restore"
        label="Obnovit smazané dílce"
        testid="cab-editor-restore"
        onClick={go(() => s.run('cabinet.restoreBoards', { cabinetId: c.id }))}
      />
      <MenuSep />
      <MenuItem
        icon="cube"
        label="Ukázat ve 3D otevřenou"
        testid="cab-editor-3d-open"
        title="Skříně s otevřenými dvířky a povysunutými zásuvkami (jen zobrazení)"
        onClick={go(() => show3d(s, true))}
      />
      <MenuItem
        icon="table"
        label="Seznam dílců"
        testid="cab-editor-parts-open"
        title="Tabulka dílců skříně pod kresbou"
        onClick={go(p.parts)}
      />
    </>
  );
}

/** „← Sestava A05“ u kusu otevřeného z editoru sestavy (A5d). */
function BackButton({ s, index, mark }: { s: Session; index: number; mark: string }) {
  return (
    <Button
      small
      testid="cab-editor-back"
      title="Zpět na celou nábytkovou sestavu (Esc bez výběru)"
      onClick={() => backToAssembly(s, index)}
    >
      <Icon name="back" size={15} />
      <span class="edh-label">N. sestava</span> {mark}
    </Button>
  );
}

/** Výkres kusu jedním klikem, stejně jako v editoru sestavy; pohledy se volí v Nastavit › Kóty a výkres. */
const DrawingButton = ({ s, id }: { s: Session; id: Id }) => (
  <Button
    small
    testid="cab-editor-drawing"
    title="Výkres kusu: samostatné pohledy jen na tento kus, bez okolí (v Obsahu pod jeho názvem)"
    onClick={() => makePieceDrawing(s, id, { sides: DEFAULT_SIDES, view3d: false })}
  >
    <Icon name="sheet" size={16} />
    <span class="edh-label">Výkres kusu</span>
  </Button>
);

export function CabinetEditorHead(p: {
  s: Session;
  index: number;
  c: Cabinet;
  suffix: string;
  /** Název velkého pohledu („Čelo“), když skříň pojmenovává panel vlevo; null = název skříně. */
  view: string | null;
  /** Otevře seznam dílců pod kresbou. */
  onParts: () => void;
}) {
  const { s, index, c, suffix, view } = p;
  const [saving, setSaving] = useState(false);
  const asm = windowAssembly(s, index);
  return (
    <>
      <EditorHead
        lead={asm && <BackButton s={s} index={index} mark={asm.mark} />}
        {...(!view && { icon: 'cabinet' as const, note: 'Editor skříně' })}
        title={view ?? `${c.mark} ${c.name}`}
        titleTestid={`cab-editor-title${suffix}`}
        onMouseDown={() => activate(s, index)}
        actions={
          <>
            {saving && <SaveTypeForm key={c.id} s={s} c={c} onClose={() => setSaving(false)} />}
            {!c.shared && (
              <SaveAtypButton
                s={s}
                id={c.id}
                kind={atypKindOf(c)}
                link={c.library}
                suggest={[c.mark, c.name].filter(Boolean).join(' ') || 'Atyp'}
                testid="cab-editor-save-atyp"
              />
            )}
            {!c.shared && <DrawingButton s={s} id={c.id} />}
          </>
        }
        moreTestid="cab-editor-more"
        more={(close) => <More s={s} c={c} close={close} save={() => setSaving(true)} parts={p.onParts} />}
      />
    </>
  );
}
