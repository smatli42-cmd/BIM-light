// Nástroj „Na plochu“ v liště editoru atypu (navrh-atyp-nabytek-2 3.6, A1c): tlačítko otevře nabídku na levý
// klik (pravidlo „levý klik místo pravého“) se třemi akcemi; zvolená akce pak platí pro kliky do pohledu.
import { FACE_TOOL_MODES, FACE_TOOL_NAMES, type Cabinet } from '@bim-light/core';
import { useState } from 'preact/hooks';
import { faceToolOf, setFaceTool } from '../../session/cabinet-face-tool.ts';
import { selectEditorTool } from '../../session/cabinet-tools.ts';
import type { Session } from '../../session/session.ts';
import { IconButton } from '../icons/Icon.tsx';

export const FACE_HINTS = {
  split: 'klik na dílec ho rozdělí v místě kurzoru (Shift = druhým směrem)',
  hole: 'klik na plochu dílce vloží výřez 100 × 60 (rozměr pak v info boxu)',
  add: 'klik na plochu dílce přidá kolmou desku až k nejbližšímu dílci',
} as const;

export function FaceToolPick({ s, c }: { s: Session; c: Cabinet }) {
  const [open, setOpen] = useState(false);
  const cur = faceToolOf(c.id);
  return (
    <span class="cab-toolgroup cab-templates">
      <IconButton
        icon="cab-face-tool"
        label={`Na plochu: ${cur ? FACE_TOOL_NAMES[cur] : 'rozdělit dílec, otvor, přidat desku'} (Esc vypne)`}
        testid="tb-face-tool"
        pressed={open || !!cur}
        onClick={() => setOpen(!open)}
      />
      {open && (
        <div class="cab-face-menu" role="menu" data-testid="cab-face-menu">
          {FACE_TOOL_MODES.map((m) => (
            <button
              key={m}
              type="button"
              role="menuitemradio"
              aria-checked={cur === m}
              data-testid={`cab-face-${m}`}
              title={FACE_HINTS[m]}
              onClick={() => (selectEditorTool(s, c.id), setFaceTool(s, c.id, m), setOpen(false))}
            >
              {FACE_TOOL_NAMES[m]}
            </button>
          ))}
          {cur && (
            <button
              type="button"
              data-testid="cab-face-off"
              onClick={() => (setFaceTool(s, c.id, null), setOpen(false))}
            >
              Vypnout (Esc)
            </button>
          )}
        </div>
      )}
    </span>
  );
}
