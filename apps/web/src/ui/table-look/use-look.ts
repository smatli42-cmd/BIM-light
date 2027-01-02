// Stav okna Vzhled výkazu: vybraná část, sloupec a čára, přenášený vzhled a náhled dosud nezapsané změny (styl pod
// myší, tažená hrana, vybíraná barva). Zápis je vždy jeden příkaz, tedy jeden krok Zpět.
import {
  scheduleBaseStyle,
  schedulePreview,
  scheduleStyle,
  TABLE_PART_LABELS,
  type Model,
  type ScheduleDef,
  type SchedulePreview,
  type TableChange,
  type TableLineKey,
  type TablePart,
  type TablePartLook,
  type TableStyle,
} from '@bim-light/core';
import { useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';

export interface LookChange extends TableChange {
  readonly totalWidth?: number;
  readonly fitText?: boolean;
}

interface Pick {
  /** null = nic vybraného, tabulka je vidět tak, jak bude na výkrese. */
  readonly part: TablePart | null;
  /** Klíč sloupce; u vybrané části ho bez výběru zastoupí první. */
  readonly col: string | null;
  readonly line: TableLineKey;
  /** Část, jejíž vzhled se přenese na příští kliknutou. */
  readonly brush: TablePart | null;
}

interface Trial {
  readonly model: Model;
  /** Nad čím náhled vznikl: po jiné změně projektu už neplatí. */
  readonly on: Model;
  /** Hláška místo nápovědy pod tabulkou (tažení), nebo název stylu pod myší. */
  readonly tip?: string;
  readonly styleName?: string;
}

export interface Look {
  readonly s: Session;
  /** Model s náhledem změny, nebo skutečný. */
  readonly m: Model;
  readonly def: ScheduleDef;
  readonly style: TableStyle;
  readonly base: TableStyle;
  readonly view: SchedulePreview | null;
  readonly pick: Pick;
  readonly trial: Trial | null;
  choose(p: Partial<Pick>): void;
  /** Zruší výběr i přenášený vzhled; false = nebylo co. */
  clear(): boolean;
  /** Zapíše změnu vzhledu tohoto výkazu. */
  set(change: LookChange): void;
  /** Ukáže změnu v náhledu bez zápisu; null = zpět ke skutečnému stavu. */
  show(change: LookChange | null, tip?: string): void;
  showStyle(style: TableStyle | null): void;
  run(name: string, params: unknown): boolean;
}

const NOTHING = { part: null, col: null, brush: null };
const START: Pick = { ...NOTHING, line: 'head' };

/** Výkaz `scheduleId` je v projektu (hlídá okno). */
export function useLook(s: Session, scheduleId: string): Look {
  const [pick, setPick] = useState(START);
  const [trial, setTrial] = useState<Trial | null>(null);
  const live = trial?.on === s.model ? trial : null;
  const m = live?.model ?? s.model;
  const def = m.schedules[scheduleId] as ScheduleDef;
  const view = schedulePreview(m, scheduleId);
  const look = (change: LookChange) => ({ scheduleId, ...change });
  const run = (name: string, params: unknown) => {
    setTrial(null);
    return s.run(name, params).ok;
  };
  const show = (name: string, params: unknown, more: Partial<Trial>) => {
    const model = s.editor.preview(name, params);
    if (model) setTrial({ model, on: s.model, ...more });
  };
  return {
    s,
    m,
    def,
    style: scheduleStyle(m, def),
    base: scheduleBaseStyle(m, def),
    view,
    pick: shownPick(pick, view),
    trial: live,
    choose: (p) => setPick({ ...pick, ...p }),
    clear: () => {
      const some = !!(pick.part || pick.col || pick.brush);
      if (some) setPick({ ...pick, ...NOTHING });
      return some;
    },
    set: (change) => void run('schedule.setLook', look(change)),
    show: (change, tip) =>
      change ? show('schedule.setLook', look(change), tip ? { tip } : {}) : setTrial(null),
    showStyle: (style) =>
      style
        ? show(
            'schedule.setStyle',
            { scheduleIds: [scheduleId], styleId: style.id },
            { styleName: style.name },
          )
        : setTrial(null),
    run,
  };
}

/** Části, které výkaz má: skupiny a součet jen když v něm jsou, karty a legendy jen název a řádky. */
export function partsOf(view: SchedulePreview | null): TablePart[] {
  const kinds = new Set(view?.places?.rows.map((r) => r.kind));
  if (!view?.places) return ['title', 'row'];
  return (['title', 'head', 'side', 'row', 'group', 'total'] as const).filter(
    (p) => p !== 'group' || kinds.has('group'),
  );
}

function shownPick(p: Pick, view: SchedulePreview | null): Pick {
  const cols = view?.places?.columns ?? [];
  const part = p.part && (partsOf(view).includes(p.part) ? p.part : 'row');
  const own = cols.some((c) => c.key === p.col) ? p.col : null;
  const line = view?.places || p.line === 'row' ? p.line : 'outer';
  return { ...p, part, line, col: own ?? (part ? (cols[0]?.key ?? null) : null) };
}

/** Klik na část: vybere ji, nebo na ni přenese vzhled. */
export function pickPart(l: Look, part: TablePart, col?: string) {
  const from = l.pick.brush;
  l.choose({ part, brush: null, ...(col && { col }) });
  if (from && from !== part) l.set({ copyPart: { from, to: part } });
}

/** Bez výběru ukazují zašedlá pole písmo řádků. */
const shownPart = (l: Look): TablePart => l.pick.part ?? 'row';
export const partLook = (l: Look): TablePartLook => l.style.parts[shownPart(l)];
export const forPart = (l: Look, p: Partial<TablePartLook>): LookChange => ({ parts: { [shownPart(l)]: p } });
export const partName = (p: TablePart): string => TABLE_PART_LABELS[p].toLowerCase();
