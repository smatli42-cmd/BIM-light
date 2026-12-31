// Skrýt čáru ve výkresu (Revit Linework, neviditelná čára; docs/STAV-skryt-caru.md): příkazy pro půdorys, řez a
// pohled. Mění jen záznam skrytých čar v datech výkresu – prvky, výkazy ani ostatní výkresy ne.
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import { hiddenLinesOf, lineAt, lineViewOf } from '../../line-hide/drawing.ts';
import { withHiddenLines } from '../../line-hide/follow.ts';
import { LINE_EXTENTS, type LineExtent } from '../../line-hide/pick.ts';
import type { HiddenLine } from '../../line-hide/types.ts';
import type { Model } from '../../model/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';

const VIEW_ID = { ...S.id, description: 'id půdorysu, řezu nebo pohledu (fasády)' };

/** Místo a rozsah čáry – společné pro příkaz a dotaz view.lineAt. */
export const LINE_AT_PROPS = {
  viewId: VIEW_ID,
  at: {
    ...S.point,
    description:
      'bod na čáře v rovině výkresu (mm): půdorys x, y; řez a pohled x po výkrese zleva, y = výška',
  },
  extent: S.enumOf(
    LINE_EXTENTS,
    'line = celá čára (výchozí), crossings = jen mezi nejbližšími průsečíky, points = od at do to',
  ),
  to: { ...S.point, description: 'druhý bod úseku, jen u extent points' },
  tolerance: {
    type: 'number',
    exclusiveMinimum: 0,
    description: 'dosah od bodu k čáře (mm modelu); chybí = 2 mm na papíře',
  },
} as const;

export interface LineAtParams {
  readonly viewId: Id;
  readonly at: Vec2;
  readonly extent?: LineExtent;
  readonly to?: Vec2;
  readonly tolerance?: number;
}

/** Ověří výkres a rozsah; vrátí volby výběru čáry. */
export function lineOptions(m: Model, p: LineAtParams) {
  if (!lineViewOf(m, p.viewId))
    fail(
      'not-found',
      `Půdorys ani řez ${p.viewId} neexistuje (situace, 3D a pohled místnosti skrýt čáru neumí)`,
    );
  if (p.extent === 'points' && !p.to) fail('invalid', 'Úsek mezi dvěma body potřebuje i druhý bod (to)');
  const { extent = 'line', to, tolerance } = p;
  return { extent, ...(to && { to }), ...(tolerance && { tolerance }) };
}

function putLines(m: Model, viewId: Id, lines: readonly HiddenLine[]): Model {
  const v = lineViewOf(m, viewId);
  if (v?.kind === 'view') return { ...m, views: { ...m.views, [viewId]: withHiddenLines(v.record, lines) } };
  if (v) return { ...m, sections: { ...m.sections, [viewId]: withHiddenLines(v.record, lines) } };
  return fail('not-found', `Půdorys ani řez ${viewId} neexistuje`);
}

export const viewHideLine = defineCommand<LineAtParams>({
  name: 'view.hideLine',
  label: 'Skrýt čáru',
  description:
    'Skryje čáru prvku jen v tomto výkresu (půdorys, řez, pohled; Revit Linework – neviditelná čára). Čára, kterou ' +
    'v místě kreslí víc prvků přes sebe, zmizí celá. Šrafy, výplně, model, výkazy ani ostatní výkresy se nemění. ' +
    'Posunutý prvek vezme skrytou čáru s sebou. Co by zmizelo, řekne předem view.lineAt. Zpět: view.unhideLines.',
  group: 'Zobrazení',
  icon: 'hide-line',
  params: S.object(LINE_AT_PROPS, ['viewId', 'at']),
  run(model, p, ctx) {
    const pick = lineAt(model, p.viewId, p.at, lineOptions(model, p));
    if (!pick)
      fail(
        'invalid',
        'V tom místě není viditelná čára prvku (kóty, popisky a 2D kresbu skryje view.hideElements)',
      );
    const line: HiddenLine = { id: ctx.newId(), parts: pick.parts };
    return { model: putLines(model, p.viewId, [...hiddenLinesOf(model, p.viewId), line]) };
  },
});

export const viewUnhideLines = defineCommand<{ viewId: Id; lineIds?: Id[] }>({
  name: 'view.unhideLines',
  label: 'Vrátit skryté čáry',
  description:
    'Vrátí skryté čáry výkresu: jen zadané (lineIds z dotazu view.hiddenLines), nebo bez lineIds všechny.',
  group: 'Zobrazení',
  params: S.object(
    {
      viewId: VIEW_ID,
      lineIds: { type: 'array', items: S.id, description: 'id skrytých čar; chybí = všechny' },
    },
    ['viewId'],
  ),
  run(model, p) {
    const lines = hiddenLinesOf(model, p.viewId);
    const gone = p.lineIds && new Set(p.lineIds);
    const left = gone ? lines.filter((l) => !gone.has(l.id)) : [];
    if (left.length === lines.length) fail('invalid', 'Žádná ze zadaných čar není ve výkresu skrytá');
    return { model: putLines(model, p.viewId, left) };
  },
});

export const HIDDEN_LINE_COMMANDS = [viewHideLine, viewUnhideLines] as const;
