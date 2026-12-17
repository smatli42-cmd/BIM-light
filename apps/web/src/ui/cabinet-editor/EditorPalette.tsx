// Paleta nástrojů editoru skříně (schválená maketa okna, R3 B + R7 A, přepínač rozhrani-editory): místo nástrojů
// půdorysu dva sloupce ikon – Výběr dílce, Vnitřek, Čela, Dílce. Nástroje jsou tytéž jako v dosavadní liště
// nad pohledem (toolbar-tools.ts). Klik na ikonu s trojúhelníkem otevře vpravo příbuzné nástroje; úprava
// skříně proběhne až volbou v nabídce (je okamžitá), jen Kóta se zapne rovnou.
import { FACE_TOOL_MODES, FACE_TOOL_NAMES, type Cabinet } from '@bim-light/core';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { faceToolOf, setFaceTool } from '../../session/cabinet-face-tool.ts';
import { editorToolOn, selectEditorTool } from '../../session/cabinet-tools.ts';
import type { Session } from '../../session/session.ts';
import { Icon } from '../icons/Icon.tsx';
import type { IconName } from '../icons/paths.ts';
import { Dropdown } from '../kit/Dropdown.tsx';
import { MenuHead, MenuItem } from '../kit/Menu.tsx';
import { useSession } from '../use-session.ts';
import { FACE_HINTS } from './FaceToolPick.tsx';
import { setContent } from './editor-actions.ts';
import { doorLeaf, type SplitMode } from './one-actions.ts';
import {
  CAB_PALETTE,
  flatTools,
  paletteLevels,
  type Level,
  type PalGroup,
  type PalTool,
} from './palette-groups.ts';
import { toolGroups, type Tool } from './toolbar-tools.ts';
import '../../styles/cabinet-window.css';

const SIZE = 23 / 1.2;

/** Akce palety podle klíče: nástroje lišty (Pár dvířek rovnou pár), Rozdělit jen dvířka a tři akce Na plochu. */
function useTools(s: Session, c: Cabinet): ReadonlyMap<string, Tool> {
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
  return new Map([...toolGroups(s, c, mode).flat(), ...own].map((t) => [t.testid, t]));
}

const FACE_FAMILY: readonly PalTool[] = FACE_TOOL_MODES.map((m) => ({
  id: `cab-face-${m}`,
  label: FACE_TOOL_NAMES[m],
}));

interface CellProps {
  tools: ReadonlyMap<string, Tool>;
  tool: PalTool;
  /** Nabídka nahoru (spodní polovina okna). */
  up: boolean;
}

/** Úchytka vybraného čela je stav, ne zapnutý nástroj – zvýrazní se jen v nabídce. */
const isState = (id: string) => id.startsWith('tb-handle');

function Single({ tools, tool }: CellProps) {
  const t = tools.get(tool.id);
  if (!t) return null;
  return (
    <button
      type="button"
      class="cpal-b"
      data-testid={tool.id}
      aria-label={tool.label}
      aria-pressed={isState(tool.id) ? undefined : t.pressed}
      title={`${tool.label}\n${t.label}`}
      onClick={t.run}
    >
      <Icon name={t.icon} size={SIZE} />
    </button>
  );
}

/** Ikona s nabídkou příbuzných nástrojů vpravo od palety. */
function Family(p: {
  tools: ReadonlyMap<string, Tool>;
  id: string;
  name: string;
  icon: IconName;
  list: readonly PalTool[];
  up: boolean;
  mark: boolean;
}) {
  const { tools, list } = p;
  const on = list.find((x) => !isState(x.id) && tools.get(x.id)?.pressed);
  const dim = p.id === 'tb-dim' ? tools.get('tb-dim') : undefined;
  return (
    <div class={`cpal-fam${p.up ? ' up' : ''}`}>
      <Dropdown
        class="cpal-b"
        testid={`pal-${p.id}`}
        title={on && on.label !== p.name ? `${p.name} – ${on.label}` : p.name}
        pressed={!!on}
        onOpen={() => dim && !dim.pressed && dim.run(new MouseEvent('click'))}
        button={
          <>
            <Icon name={(on && tools.get(on.id)?.icon) ?? p.icon} size={SIZE} />
            {p.mark && <span class="flyout-mark" aria-hidden="true" />}
          </>
        }
      >
        {(close) => (
          <>
            <MenuHead>{p.name}</MenuHead>
            {list.map((x) => {
              const t = tools.get(x.id);
              return (
                t && (
                  <MenuItem
                    key={x.id}
                    testid={x.id}
                    icon={t.icon}
                    label={x.label}
                    title={t.label}
                    pressed={t.pressed}
                    onClick={(e) => {
                      close();
                      // Kótu zapnul už klik na ikonu; volba v nabídce ji nesmí zase vypnout.
                      if (!(x.id === 'tb-dim' && t.pressed)) t.run(e);
                    }}
                  />
                )
              );
            })}
          </>
        )}
      </Dropdown>
    </div>
  );
}

function Cell(p: CellProps) {
  const { tool, tools } = p;
  const family = tool.id === 'tb-face-tool' ? FACE_FAMILY : tool.family;
  if (!family) return <Single {...p} />;
  const icon = tools.get(family[0]?.id ?? '')?.icon ?? 'cab-face-tool';
  return (
    <Family
      tools={tools}
      id={tool.id}
      name={tool.label}
      icon={icon}
      list={family}
      up={p.up}
      mark={!!tool.family}
    />
  );
}

function Group(p: { g: PalGroup; level: Level; up: boolean; tools: ReadonlyMap<string, Tool> }) {
  const { g, level, up, tools } = p;
  const all = flatTools(g);
  const first = tools.get(all[0]?.id ?? '')?.icon ?? 'cab-face-tool';
  const shown = level === 0 ? all : g.tools;
  return (
    <>
      <div class="cpal-h">{g.name}</div>
      <div class="cpal-g" data-testid={`pal-group-${g.id}`}>
        {level === 2 ? (
          <Family
            tools={tools}
            id={g.id}
            name={g.name}
            icon={first}
            list={all.flatMap((x) => (x.id === 'tb-face-tool' ? FACE_FAMILY : [x]))}
            up={up}
            mark
          />
        ) : (
          shown.map((x) => <Cell key={x.id} tools={tools} tool={x} up={up} />)
        )}
      </div>
    </>
  );
}

/** Volná výška palety v rem; měří se, ať rozhoduje i velikost rozhraní. */
function useHeight() {
  const ref = useRef<HTMLElement>(null);
  const [h, setH] = useState(60);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() =>
      setH(el.clientHeight / (parseFloat(getComputedStyle(document.documentElement).fontSize) || 12)),
    );
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return { ref, h };
}

export function EditorPalette({ s, c }: { s: Session; c: Cabinet }) {
  useSession(s);
  const tools = useTools(s, c);
  const { ref, h } = useHeight();
  const levels = paletteLevels(CAB_PALETTE, h);
  return (
    <nav class="cpal" ref={ref} aria-label="Nástroje skříně" data-testid="cab-palette">
      <div class="cpal-g">
        <button
          type="button"
          class="cpal-b"
          data-testid="tb-select"
          aria-label="Výběr dílce"
          aria-pressed={!editorToolOn(c.id)}
          title={'Výběr dílce – Esc\nKlik vybírá přihrádky, dílce a kóty; vypne nástroj Kóta a Na plochu'}
          onClick={() => selectEditorTool(s, c.id)}
        >
          <Icon name="select" size={SIZE} />
        </button>
      </div>
      {CAB_PALETTE.map((g, i) => (
        <Group key={g.id} g={g} level={levels[i] ?? 0} up={i > 0} tools={tools} />
      ))}
    </nav>
  );
}
