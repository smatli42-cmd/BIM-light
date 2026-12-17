// Paleta nástrojů editoru skříně (schválená maketa okna, R3 B + R7 A): místo nástrojů
// půdorysu dva sloupce ikon – Výběr dílce, Vnitřek, Čela, Dílce. Nástroje jsou tytéž jako v dosavadní liště
// nad pohledem (toolbar-tools.ts). Klik na ikonu s trojúhelníkem otevře vpravo příbuzné nástroje; úprava
// skříně proběhne až volbou v nabídce (je okamžitá), jen Kóta se zapne rovnou. Vzhled a sbalování má
// společná paleta (ui/palette/GroupPalette.tsx).
import { FACE_TOOL_MODES, type Cabinet } from '@bim-light/core';
import { useState } from 'preact/hooks';
import { faceToolOf, setFaceTool } from '../../session/cabinet-face-tool.ts';
import { editorToolOn, selectEditorTool } from '../../session/cabinet-tools.ts';
import type { Session } from '../../session/session.ts';
import type { IconName } from '../icons/paths.ts';
import { GroupPalette, type PalEntry } from '../palette/GroupPalette.tsx';
import { useSession } from '../use-session.ts';
import { FACE_HINTS } from './face-hints.ts';
import { setContent } from './editor-actions.ts';
import { doorLeaf, type SplitMode } from './one-actions.ts';
import { CAB_PALETTE } from './palette-groups.ts';
import { toolGroups, type Tool } from './toolbar-tools.ts';
import '../../styles/cabinet-window.css';

/** Akce palety podle klíče: nástroje lišty (Pár dvířek rovnou pár), Rozdělit jen dvířka a tři akce Na plochu. */
function useTools(s: Session, c: Cabinet): ReadonlyMap<string, PalEntry> {
  const [mode, setMode] = useState<SplitMode>('board');
  const face = faceToolOf(c.id);
  const own: Tool[] = [
    {
      icon: 'cab-front-only',
      label: 'Rozdělit pak udělá jen spáru v čele, uvnitř nepřibude police ani příčka (druhý klik vypne)',
      testid: 'tb-front-only',
      pressed: mode === 'front',
      run: () => setMode(mode === 'front' ? 'board' : 'front'),
    },
    {
      icon: 'cab-doors',
      label: 'Vybraná přihrádka dostane pár dvířek, Shift + klik jedno křídlo ubere',
      testid: 'tb-doors',
      run: (e) => (e.shiftKey ? doorLeaf(s, c, true) : setContent(s, c, { front: 'doors' })),
    },
    ...FACE_TOOL_MODES.map((m) => ({
      icon: 'cab-face-tool' as IconName,
      label: FACE_HINTS[m],
      testid: `cab-face-${m}`,
      pressed: face === m,
      run: () => {
        selectEditorTool(s, c.id);
        if (face !== m) setFaceTool(s, c.id, m);
      },
    })),
  ];
  return new Map([...toolGroups(s, c, mode).flat(), ...own].map((t) => [t.testid, entry(t)]));
}

/** Popis nástroje lišty jde do druhého řádku bubliny; úchytka čela je stav, ne zapnutý nástroj. */
const entry = (t: Tool): PalEntry => ({
  icon: t.icon,
  hint: t.label,
  pressed: t.pressed,
  state: t.testid.startsWith('tb-handle'),
  run: t.run,
});

const SELECT = { id: 'tb-select', label: 'Výběr dílce' };

export function EditorPalette({ s, c }: { s: Session; c: Cabinet }) {
  useSession(s);
  const tools = new Map(useTools(s, c));
  tools.set('tb-select', {
    icon: 'select',
    key: 'Esc',
    hint: 'Klik vybírá přihrádky, dílce a kóty; vypne nástroj Kóta a Na plochu',
    pressed: !editorToolOn(c.id),
    run: () => selectEditorTool(s, c.id),
  });
  return (
    <GroupPalette
      label="Nástroje skříně"
      testid="cab-palette"
      select={SELECT}
      groups={CAB_PALETTE}
      tools={tools}
    />
  );
}
