// Panel nástrojů okna výkresu obkladu (návrh ovládání výkresu obkladu VO1; Ardit paleta C, Revit Modify):
// svisle vlevo ve výkresu, ikony s bublinou (název + klávesa), aktivní nástroj zvýrazněný, zámek. Nástroje
// jsou seznam dat – další skupiny (zařizovací předměty, popisky, kóty, návrh 3.4) přibudou jako položky.
import { Fragment } from 'preact';
import { ELEVATION_TOOL_KEYS, keyLabel } from '../../keys/key-table.ts';
import {
  activeButton,
  activeTool,
  buttonDir,
  setDivideDir,
  setTool,
  toggleLock,
  type ElevationButton,
} from '../../session/elevation-tools.ts';
import type { Session } from '../../session/session.ts';
import { Icon } from '../icons/Icon.tsx';
import { wallBrushTypes } from './BrushPalette.tsx';
import type { IconName } from '../icons/paths.ts';
import { freeBlockedOn } from './part-actions.ts';
import { DIVIDE_HINT, FREE_SECOND_HINT } from './region-hints.ts';

export interface ToolDef {
  readonly id: ElevationButton;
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
    id: 'divide-v',
    icon: 'divide-v',
    group: 'povrchy',
    testid: 'elevation-draw-divide',
    hint: 'klik do dílu = svislá čára přes díl (Shift přes plochu, mezerník = další směr)',
  },
  {
    id: 'divide-h',
    icon: 'divide-h',
    group: 'povrchy',
    testid: 'elevation-draw-divide-h',
    hint: 'klik do dílu = vodorovná čára přes díl (Shift přes plochu, mezerník = další směr)',
  },
  {
    id: 'divide-free',
    icon: 'divide-free',
    group: 'povrchy',
    testid: 'elevation-draw-divide-free',
    hint: 'dva body = šikmá čára (délka číslem, Tab = úhel; jen rovná stěna)',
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

export const toolName = (t: ElevationButton) => ELEVATION_TOOL_KEYS[t].action;

/**
 * Zapne nástroj (znovu klik na aktivní = Výběr); Dělit svisle / vodorovně / šikmo = nástroj Dělit v tom
 * směru (šikmo ne na oblouku). Štětec vezme první typ stěn, když žádný není vybraný (Revit Paint: vždy
 * s materiálem) – „bez úpravy“ jen výslovnou volbou v paletě.
 */
export function pickTool(s: Session, b: ElevationButton) {
  const e = s.elevationEdit;
  const dir = buttonDir(b);
  if (activeButton(e) === b) setTool(e, 'select');
  else if (dir) {
    if (!setDivideDir(e, dir, !freeBlockedOn(s))) return;
  } else
    setTool(
      e,
      b as Exclude<ElevationButton, `divide-${string}`>,
      e.brush ?? wallBrushTypes(s.model)[0]?.id ?? null,
    );
  s.changed();
}

export function ElevationTools({ s }: { s: Session }) {
  const e = s.elevationEdit;
  const on = activeButton(e);
  const blocked = freeBlockedOn(s);
  return (
    <div class="elev-tools" data-testid="elevation-tools">
      {ELEVATION_TOOLS.map((t, i) => (
        <Fragment key={t.id}>
          {i > 0 && ELEVATION_TOOLS[i - 1]?.group !== t.group && <span class="elev-tools-sep" />}
          <button
            class={on === t.id ? 'on' : ''}
            data-testid={t.testid}
            aria-pressed={on === t.id}
            disabled={t.id === 'divide-free' && !!blocked}
            title={
              t.id === 'divide-free' && blocked
                ? `${toolName(t.id)}: ${blocked}`
                : `${toolName(t.id)} (${keyLabel(ELEVATION_TOOL_KEYS[t.id].keys)}): ${t.hint}`
            }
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

/** Nápověda ve štítku: směr; u šikmé čáry po prvním bodu druhý krok (podle stavového řádku). */
function badgeHint(e: Session['elevationEdit']): string {
  const dir = e.divideDir ?? 'v';
  return dir === 'free' && e.status?.startsWith('Šikmo: klik = 2.') ? FREE_SECOND_HINT : DIVIDE_HINT[dir];
}

/** Štítek aktivního nástroje v rohu výkresu (u Výběru se neukazuje); u Dělit krátká nápověda ke směru. */
export function ToolBadge({ s }: { s: Session }) {
  const e = s.elevationEdit;
  const t = activeTool(e);
  if (t === 'select') return null;
  const b = activeButton(e);
  const def = ELEVATION_TOOLS.find((x) => x.id === b);
  const type =
    t === 'brush' ? ` – ${e.brush ? (s.model.coveringTypes[e.brush]?.name ?? '') : 'bez úpravy'}` : '';
  return (
    <div class="elev-badge" data-testid="elevation-tool-badge">
      {def && <Icon name={def.icon} size={16} />}
      <strong>
        {toolName(b)}
        {type}
      </strong>
      {e.lock && <span> · zamčeno</span>}
      <span class="muted"> · Esc = Výběr</span>
      {t === 'divide' && (
        <div class="elev-badge-hint" data-testid="elevation-divide-hint">
          {badgeHint(e)}
        </div>
      )}
    </div>
  );
}
