// Spodní lišta okna s editorem šablony: přiblížení, okna, krok, Zobrazení, nápověda podle toho, co se dělá, a poloha
// kurzoru v mm kusu. Rozvržení je stejné jako u editoru skříně.
import type { CustomTemplate } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { templateHint } from '../../session/template-editor.ts';
import type { MoreRow, MoreToggle } from '../bottom/MoreMenu.tsx';
import { BarFrame } from '../cabinet-editor/EditorBar.tsx';

export function TemplateBar(p: {
  s: Session;
  t: CustomTemplate;
  toggles: readonly MoreToggle[];
  rows: readonly MoreRow[];
}) {
  const { s, t } = p;
  return (
    <BarFrame
      s={s}
      toggles={p.toggles}
      rows={p.rows}
      whole="Celý kus"
      scale="Přiblížení (100 % = celý kus v okně)"
      hint={templateHint(s, t)}
      xyTestid="tpl-xy"
    />
  );
}
