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
  readonly part: TablePart;
  /** Klíč sloupce; sloupec, který výkaz nemá, zastoupí první. */
  readonly col: string;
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
  /** Zapíše změnu vzhledu tohoto výkazu. */
  set(change: LookChange): void;
  /** Ukáže změnu v náhledu bez zápisu; null = zpět ke skutečnému stavu. */
  show(change: LookChange | null, tip?: string): void;
  showStyle(style: TableStyle | null): void;
  run(name: string, params: unknown): boolean;
}

const START: Pick = { part: 'side', col: '', line: 'head', brush: null };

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
  const part = partsOf(view).includes(p.part) ? p.part : 'row';
  const line = view?.places || p.line === 'row' ? p.line : 'outer';
  return { ...p, part, line, col: cols.some((c) => c.key === p.col) ? p.col : (cols[0]?.key ?? '') };
}

/** Klik na část: vybere ji, nebo na ni přenese vzhled. */
export function pickPart(l: Look, part: TablePart, col?: string) {
  const from = l.pick.brush;
  l.choose({ part, brush: null, ...(col && { col }) });
  if (from && from !== part) l.set({ copyPart: { from, to: part } });
}

export const partLook = (l: Look): TablePartLook => l.style.parts[l.pick.part];
export const forPart = (l: Look, p: Partial<TablePartLook>): LookChange => ({ parts: { [l.pick.part]: p } });
export const partName = (p: TablePart): string => TABLE_PART_LABELS[p].toLowerCase();
