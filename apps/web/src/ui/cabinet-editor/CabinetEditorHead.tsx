// Záhlaví editoru skříně podle R7 A (přepínač rozhrani-editory): vlevo název skříně, vpravo Výkres atypu
// a Další ▾ (Uložit do knihovny, Legenda dílců, Ukázat ve 3D projektu, Obnovit smazané dílce). Bez Hotovo –
// změny platí hned. Záložky oken zůstávají nad záhlavím, dokud nejsou přes celé okno (rozhrani-lista).
import type { Cabinet } from '@bim-light/core';
import { useState } from 'preact/hooks';
import { flag } from '../../flags.ts';
import type { Session } from '../../session/session.ts';
import { activate } from '../../session/windows.ts';
import { Button } from '../kit/Button.tsx';
import { EditorHead } from '../kit/EditorHead.tsx';
import { MenuItem, MenuSep } from '../kit/Menu.tsx';
import { PlanWindowTabs } from '../layout/WindowTabs.tsx';
import { openAtyp, openLegend, show3d } from './head-actions.ts';
import { SaveTypeButton } from './SaveTypeButton.tsx';

function More(p: { s: Session; c: Cabinet; close: () => void; save: () => void }) {
  const { s, c, close } = p;
  const go = (f: () => void) => () => {
    close();
    f();
  };
  return (
    <>
      <MenuItem label="Uložit do knihovny…" testid="cab-editor-save-type" onClick={go(p.save)} />
      <MenuItem label="Legenda dílců" testid="cab-editor-legend" onClick={go(() => openLegend(s))} />
      <MenuSep />
      <MenuItem label="Ukázat ve 3D projektu" testid="cab-editor-3d" onClick={go(() => show3d(s, false))} />
      <MenuItem
        label="Ukázat ve 3D otevřenou"
        testid="cab-editor-3d-open"
        title="Skříně s otevřenými dvířky a povysunutými zásuvkami (jen zobrazení)"
        onClick={go(() => show3d(s, true))}
      />
      <MenuSep />
      <MenuItem
        label="Obnovit smazané dílce"
        testid="cab-editor-restore"
        onClick={go(() => s.run('cabinet.restoreBoards', { cabinetId: c.id }))}
      />
    </>
  );
}

export function CabinetEditorHead(p: { s: Session; index: number; c: Cabinet; suffix: string }) {
  const { s, index, c, suffix } = p;
  const [saving, setSaving] = useState(false);
  return (
    <>
      {!flag('rozhrani-lista') && (
        <div class="window-head" onMouseDown={() => activate(s, index)}>
          <PlanWindowTabs s={s} index={index} />
        </div>
      )}
      <EditorHead
        icon="cabinet"
        title={`${c.mark} ${c.name}`}
        titleTestid={`cab-editor-title${suffix}`}
        note="Editor skříně"
        onMouseDown={() => activate(s, index)}
        actions={
          <>
            {saving && <SaveTypeButton s={s} c={c} form onClose={() => setSaving(false)} />}
            <Button
              small
              testid="cab-editor-atyp"
              disabled={!flag('nabytek-atyp')}
              title="Výkres atypu: půdorys s výřezem, pohled A na čelo a řez B (1 : 25, složka Atypy)"
              onClick={() => openAtyp(s, c)}
            >
              Výkres atypu
            </Button>
          </>
        }
        moreTestid="cab-editor-more"
        more={(close) => <More s={s} c={c} close={close} save={() => setSaving(true)} />}
      />
    </>
  );
}
