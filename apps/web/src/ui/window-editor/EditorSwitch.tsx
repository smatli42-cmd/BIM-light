// Tlačítko „⇄ Základní editor“ v patičce grafického editoru okna: přepne do Editoru typů na týž typ
// (připomínka uživatele 2026-12-10, Rozhodl Code 34). Zpátky vede Členění a otevírání › Upravit členění…;
// obě přepnutí jdou i nástrojem AI app_editor.
import type { Id } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { switchWindowEditor } from '../../session/window-state.ts';

export function EditorSwitch({ s, typeId }: { s: Session; typeId: Id }) {
  return (
    <div class="editor-switch-row">
      <button
        class="editor-switch"
        data-testid="window-editor-types"
        title="Přepnout do Editoru typů na týž typ – všechny parametry a velký náhled"
        onClick={() => switchWindowEditor(s, 'types', typeId)}
      >
        ⇄ Základní editor
      </button>
    </div>
  );
}
