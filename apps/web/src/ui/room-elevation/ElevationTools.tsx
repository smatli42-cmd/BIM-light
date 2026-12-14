// Panel nástrojů okna výkresu obkladu (návrh ovládání výkresu obkladu VO1; Ardit paleta C, Revit Modify):
// svisle vlevo ve výkresu, ikony s bublinou (název + klávesa), aktivní nástroj zvýrazněný, zámek. Nástroje
// jsou seznam dat – další skupiny (zařizovací předměty, popisky, kóty, návrh 3.4) přibudou jako položky.
import { Fragment } from 'preact';
import { ELEVATION_TOOL_KEYS } from '../../keys/key-table.ts';
import { freeLineBlocked, type Wall } from '@bim-light/core';
import {
  activeTool,
  DIVIDE_DIR_NAMES,
  DIVIDE_DIRS,
  setDivideDir,
  setTool,
  toggleLock,
  type ElevationTool,
} from '../../session/elevation-tools.ts';
import type { Session } from '../../session/session.ts';
import { Icon } from '../icons/Icon.tsx';
import { wallBrushTypes } from './BrushPalette.tsx';
import type { IconName } from '../icons/paths.ts';
import { DIVIDE_HINT } from './region-hints.ts';

export interface ToolDef {
  readonly id: ElevationTool;
  readonly icon: IconName;
  readonly group: 'vyber' | 'povrchy';
  readonly testid: string;
  readonly hint: string;
}

/** Nástroje okna (pořadí = pořadí v panelu); klávesy a názvy z tabulky kláves. */
export const ELEVATION_TOOLS: readonly ToolDef[] = [
  {
    id: 'select',
    icon: 'select',
    group: 'vyber',
    testid: 'elevation-tool-select',
    hint: 'klik vybere díl, pás, čáru; tah posune',
  },
  {
    id: 'divide',
    icon: 'split',
    group: 'povrchy',
    testid: 'elevation-draw-divide',
    hint: 'klik do dílu = čára (mezerník svisle / vodorovně / šikmo, Shift přes plochu)',
  },
  {
    id: 'rect',
    icon: 'rect',
    group: 'povrchy',
    testid: 'elevation-draw-rect',
    hint: 'tah = obdélníkový díl',
  },
  {
    id: 'origin',
    icon: 'tile-origin',
    group: 'povrchy',
    testid: 'elevation-pick-origin',
    hint: 'klik = počátek spárořezu',
  },
  {
    id: 'brush',
    icon: 'brush',
    group: 'povrchy',
    testid: 'elevation-tool-brush',
    hint: 'klik = typ úpravy do dílu / pásu (typ vpravo › Štětec)',
  },
];

export const toolName = (t: ElevationTool) => ELEVATION_TOOL_KEYS[t].action;

/** Zapne nástroj (znovu klik na aktivní = Výběr); štětec vezme první typ stěn, když žádný není vybraný
 * (Revit Paint: vždy s materiálem) – „bez úpravy“ jen výslovnou volbou v paletě. */
export function pickTool(s: Session, t: ElevationTool) {
  const e = s.elevationEdit;
  setTool(e, activeTool(e) === t ? 'select' : t, e.brush ?? wallBrushTypes(s.model)[0]?.id ?? null);
  s.changed();
}

export function ElevationTools({ s }: { s: Session }) {
  const e = s.elevationEdit;
  const on = activeTool(e);
  return (
    <div class="elev-tools" data-testid="elevation-tools">
      {ELEVATION_TOOLS.map((t, i) => (
        <Fragment key={t.id}>
          {i > 0 && ELEVATION_TOOLS[i - 1]?.group !== t.group && <span class="elev-tools-sep" />}
          <button
            class={on === t.id ? 'on' : ''}
            data-testid={t.testid}
            aria-pressed={on === t.id}
            title={`${toolName(t.id)} (${ELEVATION_TOOL_KEYS[t.id].keys}): ${t.hint}`}
            onClick={() => pickTool(s, t.id)}
          >
            <Icon name={t.icon} size={20} />
          </button>
        </Fragment>
      ))}
      <span class="elev-tools-sep" />
      <button
        class={e.lock ? 'on' : ''}
        data-testid="elevation-tool-lock"
        aria-pressed={!!e.lock}
        title="Zamknout nástroj (L): po akci zůstane zapnutý; jinak se vrátí Výběr"
        onClick={() => (toggleLock(e), s.changed())}
      >
        <Icon name={e.lock ? 'lock' : 'lock-open'} size={20} />
      </button>
    </div>
  );
}

/** Šikmý směr na vybraném líci: důvod, proč nejde (oblouková stěna), jinak null. */
export function freeBlockedOn(s: Session): string | null {
  const f = s.selection.face;
  const el = f ? s.model.elements[f.wallId] : undefined;
  return freeLineBlocked(el?.category === 'wall' ? (el as Wall) : undefined);
}

/** Přepínač směru nástroje Dělit (Ardit: volby nástroje viditelně, levým klikem; mezerník dál dokola). */
function DivideDirs({ s }: { s: Session }) {
  const e = s.elevationEdit;
  const on = e.divideDir ?? 'v';
  const blocked = freeBlockedOn(s);
  return (
    <span class="elev-dirs" data-testid="elevation-divide-dirs">
      {DIVIDE_DIRS.map((d) => {
        const off = d === 'free' && !!blocked;
        return (
          <button
            key={d}
            class={on === d ? 'on' : ''}
            data-testid={`elevation-dir-${d}`}
            aria-pressed={on === d}
            disabled={off}
            title={off ? (blocked ?? '') : `${DIVIDE_HINT[d]} (mezerník přepíná dokola)`}
            onClick={() => (setDivideDir(e, d), s.changed())}
          >
            {DIVIDE_DIR_NAMES[d]}
          </button>
        );
      })}
    </span>
  );
}

/** Štítek aktivního nástroje v rohu výkresu (u Výběru se neukazuje); u Dělit přepínač směru a nápověda. */
export function ToolBadge({ s }: { s: Session }) {
  const e = s.elevationEdit;
  const t = activeTool(e);
  if (t === 'select') return null;
  const def = ELEVATION_TOOLS.find((x) => x.id === t);
  const type =
    t === 'brush' ? ` – ${e.brush ? (s.model.coveringTypes[e.brush]?.name ?? '') : 'bez úpravy'}` : '';
  return (
    <div class="elev-badge" data-testid="elevation-tool-badge">
      {def && <Icon name={def.icon} size={16} />}
      <strong>
        {toolName(t)}
        {type}
      </strong>
      {t === 'divide' && <DivideDirs s={s} />}
      {e.lock && <span> · zamčeno</span>}
      <span class="muted"> · Esc = Výběr</span>
      {t === 'divide' && (
        <div class="elev-badge-hint" data-testid="elevation-divide-hint">
          {DIVIDE_HINT[e.divideDir ?? 'v']}
        </div>
      )}
    </div>
  );
}
