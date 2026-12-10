// Přepínač editorů okna (připomínka uživatele 2026-12-10, Rozhodl Code 34): v grafickém i základním editoru
// na stejném místě – patička dole uprostřed dialogu stejné velikosti, takže při přepínání tam a zpět zůstane
// tlačítko pod kurzorem. Obě přepnutí jdou i nástrojem AI app_editor.
import type { Id } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { switchWindowEditor } from '../../session/window-state.ts';

const TO = {
  types: {
    testid: 'window-editor-types',
    text: '⇄ Základní editor',
    title: 'Přepnout do základního editoru téhož typu – všechny parametry, pohled a půdorysná značka',
  },
  graphic: {
    testid: 'window-type-open-editor',
    text: '⇄ Grafický editor',
    title: 'Přepnout do grafického editoru téhož typu (členění, křídla); Hotovo vrátí sem',
  },
} as const;

export function EditorSwitch({ s, to, typeId }: { s: Session; to: 'types' | 'graphic'; typeId: Id }) {
  const b = TO[to];
  return (
    <div class="editor-switch-row">
      <button
        class="editor-switch"
        data-testid={b.testid}
        title={b.title}
        onClick={() => switchWindowEditor(s, to, typeId)}
      >
        {b.text}
      </button>
    </div>
  );
}
