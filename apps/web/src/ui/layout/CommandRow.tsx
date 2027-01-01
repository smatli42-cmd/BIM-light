// Řádek příkazů s popisky (revize rozhraní R4, varianta B): ikona nad krátkým popiskem, příbuzné nástroje
// pod ▾ (klik na celé tlačítko otevře nabídku). Řádek se nezalamuje: co se nevejde, je od konce pod „⋯“.
// Bez výběru jsou zašedlé úpravy vybraného (Přesunout … Velikost); nástroje, které prvek vybírají klikem
// (Zarovnat, Do rohu, Prodloužit …), zůstávají jako v Revitu. Ve 3D okně šedne, co tam nejde.
import { useRef, useState } from 'preact/hooks';
import { DRAFT_EDIT_TOOLS } from '../../interaction/tools/draft-edit/toolset.ts';
import type { ToolId } from '../../interaction/types.ts';
import { keyLabel, toolShortcut } from '../../keys/key-table.ts';
import type { Session } from '../../session/session.ts';
import { openWholeHouse, type WholeHouseMode } from '../../session/whole-house.ts';
import { is3DFocused } from '../../view3d/state.ts';
import { NOT_IN_3D, TOOLS_3D } from '../../view3d/tool-3d.ts';
import { useOverflow } from '../bottom/overflow.ts';
import { selectedDrawing } from '../sheet/sheet-ui.ts';
import { sheetInFront, TURN_ITEMS, turnDrawing } from '../sheet/turn-drawing.ts';
import { editedCabinet } from '../cabinet-editor/in-front.ts';
import { editedAssembly } from '../../session/assembly-editor.ts';
import { editedTemplate } from '../../session/template-editor.ts';
import { FindPanel } from '../find/FindPanel.tsx';
import { GroupEditCard } from '../group-edit/GroupEditCard.tsx';
import '../../styles/menu-skupiny.css';
import { Icon } from '../icons/Icon.tsx';
import { Dropdown } from '../kit/Dropdown.tsx';
import { MenuHead, MenuItem, MenuSep } from '../kit/Menu.tsx';
import { useSession } from '../use-session.ts';
import { ROW_GROUPS, type RowButton, type RowGroup, type RowItem } from './command-row-defs.ts';
import { describeTool, EDITS, type ToolDef } from './tool-defs.ts';

const DEFS = new Map<ToolId, ToolDef>([...EDITS.flat(), ...DRAFT_EDIT_TOOLS].map((d) => [d.tool, d]));

/** Bublina „název – zkratka“ a popis z registru. */
function tip(s: Session, it: RowItem): string {
  const d = describeTool(s, DEFS.get(it.tool) ?? { tool: it.tool, icon: it.icon });
  const key = d.key || keyLabel(toolShortcut(it.tool) ?? '');
  const head = key ? `${it.label} – ${key}` : it.label;
  return d.description ? `${head}\n${d.description}` : head;
}

/** V editorech je místo řádku příkazů paleta. */
function editorReason(s: Session): string | null {
  if (editedCabinet(s)) return 'v editoru skříně jsou nástroje v paletě vlevo';
  if (editedTemplate(s)) return 'v editoru šablony jsou nástroje v paletě vlevo';
  if (editedAssembly(s)) return 'v editoru nábytku jsou nástroje v paletě vlevo';
  return null;
}

function offReason(s: Session, g: RowGroup, tool: ToolId): string | null {
  const editor = editorReason(s);
  if (editor) return editor;
  if (is3DFocused(s) && !TOOLS_3D.has(tool)) return NOT_IN_3D;
  // Úpravy 2D kresby si vybírají samy až po spuštění, jako v AutoCADu (pokyn uživatele 2026-12-15).
  if (g.needsSelection && !tool.startsWith('draft') && s.selection.ids().length === 0)
    return 'nejdřív vyberte prvky';
  return null;
}

/** Celý dům: bez výběru, okno s čísly. */
function WholeItem(p: { s: Session; mode: WholeHouseMode; full?: boolean; close: () => void }) {
  const off = editorReason(p.s);
  const what = p.mode === 'turn' ? 'Otočí' : 'Posune';
  return (
    <>
      {!p.full && <MenuSep />}
      <MenuItem
        testid={`cmd-item-house-${p.mode}`}
        label={p.full ? `${p.mode === 'turn' ? 'Otočit' : 'Přesunout'} celý dům…` : 'Celý dům…'}
        title={off ? `Celý dům – ${off}` : `${what} všechna podlaží najednou, nic není třeba vybírat`}
        disabled={!!off}
        onClick={() => (p.close(), openWholeHouse(p.s, p.mode))}
      />
    </>
  );
}

/** Na výkresu se místo otočení prvků modelu otáčí vybraná kresba listu (klávesa R = doleva). */
function SheetTurnItems({ s, sheetId, close }: { s: Session; sheetId: string; close: () => void }) {
  return (
    <>
      {TURN_ITEMS.map((it) => (
        <MenuItem
          key={it.id}
          testid={`cmd-item-${it.id}`}
          icon={it.icon}
          label={it.label}
          shortcut={it.by === 90 ? keyLabel(toolShortcut('rotate') ?? '') : ''}
          title="Otočí vybranou kresbu pohledu na výkrese"
          onClick={() => (close(), turnDrawing(s, sheetId, selectedDrawing(s, sheetId), it.by))}
        />
      ))}
    </>
  );
}

function RowMenu(p: { s: Session; g: RowGroup; b: RowButton; full?: boolean; close: () => void }) {
  const { s, g, b } = p;
  return (
    <>
      {b.menuHead && <MenuHead>{b.menuHead}</MenuHead>}
      {(b.menu ?? []).map((it) => {
        const sheet = it.tool === 'rotate' ? sheetInFront(s) : null;
        if (sheet) return <SheetTurnItems key={it.tool} s={s} sheetId={sheet.id} close={p.close} />;
        const off = offReason(s, g, it.tool);
        return (
          <MenuItem
            key={it.tool}
            testid={`cmd-item-${it.tool}`}
            icon={it.icon}
            label={it.label}
            shortcut={keyLabel(toolShortcut(it.tool) ?? '')}
            title={off ? `${it.label} – ${off}` : tip(s, it)}
            disabled={!!off}
            pressed={s.tool.id === it.tool}
            onClick={() => (p.close(), s.setTool(it.tool))}
          />
        );
      })}
      {b.whole && <WholeItem s={s} mode={b.whole} full={!!p.full} close={p.close} />}
    </>
  );
}

function RowBtn({ s, g, b }: { s: Session; g: RowGroup; b: RowButton }) {
  const tools = b.menu ? b.menu.map((m) => m.tool) : [b.tool];
  const pressed = tools.includes(s.tool.id);
  const reasons = (b.menu ?? [b]).map((m) => offReason(s, g, m.tool));
  const open = b.menu && b.whole && !editorReason(s);
  const off = reasons.every(Boolean) && !open ? reasons[0] : null;
  const title = off ? `${b.label} – ${off}` : tip(s, b);
  const face = (
    <>
      <Icon name={b.icon} size={20} />
      <span class="cr-label">
        {b.label}
        {b.menu && ' ▾'}
      </span>
    </>
  );
  if (b.menu)
    return (
      <Dropdown
        class="cr-btn"
        testid={`cmd-${b.tool}`}
        title={title}
        disabled={!!off}
        pressed={pressed}
        button={face}
      >
        {(close) => <RowMenu s={s} g={g} b={b} close={close} />}
      </Dropdown>
    );
  const button = (
    <button
      type="button"
      class="cr-btn"
      data-testid={`cmd-${b.tool}`}
      title={title}
      disabled={!!off}
      aria-pressed={pressed}
      onClick={() => s.setTool(b.tool)}
    >
      {face}
    </button>
  );
  if (!b.whole) return button;
  const mode = b.whole;
  return (
    <>
      {button}
      <Dropdown
        class="cr-btn cr-arrow"
        testid={`cmd-${b.tool}-menu`}
        title={`${b.label} – další`}
        disabled={!!editorReason(s)}
        button={<span>▾</span>}
      >
        {(close) => <WholeItem s={s} mode={mode} full close={close} />}
      </Dropdown>
    </>
  );
}

/** „⋯“: skupiny, které se nevešly, jako jedna nabídka. */
function More({ s, groups }: { s: Session; groups: readonly RowGroup[] }) {
  return (
    <Dropdown
      right
      class="cr-btn"
      testid="cmd-more"
      title="Další příkazy"
      button={<span class="cr-more">⋯</span>}
    >
      {(close) =>
        groups.map((g, i) => [
          i > 0 && <MenuSep key={`sep-${g.id}`} />,
          ...g.buttons.map((b) => (
            <RowMenu key={b.tool} s={s} g={g} b={b.menu ? b : { ...b, menu: [b] }} full close={close} />
          )),
        ])
      }
    </Dropdown>
  );
}

export function CommandRow({ s }: { s: Session }) {
  useSession(s);
  const [finding, setFinding] = useState(false);
  const bar = useRef<HTMLElement>(null);
  const { hidden, measure } = useOverflow(
    bar,
    ROW_GROUPS.map((g) => g.id),
  );
  const shown = ROW_GROUPS.filter((g) => !hidden.includes(g.id));
  const rest = ROW_GROUPS.filter((g) => hidden.includes(g.id));
  return (
    <nav class="command-row" aria-label="Příkazy" data-testid="commandbar" ref={bar}>
      <div class="cr-group" data-fixed>
        <button
          type="button"
          class="cr-btn"
          data-testid="find-open"
          title="Najít a vybrat"
          aria-pressed={finding}
          onClick={() => setFinding(!finding)}
        >
          <Icon name="search" size={20} />
          <span class="cr-label">Najít</span>
        </button>
      </div>
      {shown.map((g) => (
        <div class="cr-group" key={g.id} ref={measure(g.id)} data-testid={`cmd-group-${g.id}`}>
          {g.buttons.map((b) => (
            <RowBtn key={b.tool} s={s} g={g} b={b} />
          ))}
        </div>
      ))}
      {rest.length > 0 && (
        <div class="cr-group" data-fixed>
          <More s={s} groups={rest} />
        </div>
      )}
      <GroupEditCard s={s} />
      {finding && <FindPanel s={s} onClose={() => setFinding(false)} />}
    </nav>
  );
}
