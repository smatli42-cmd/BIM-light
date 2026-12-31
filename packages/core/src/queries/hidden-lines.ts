// Dotazy pro AI ke skrytým čarám výkresu: seznam se stavem a co by klik na místo skryl (docs/STAV-skryt-caru.md).
import { LINE_AT_PROPS, lineOptions, type LineAtParams } from '../commands/view/hidden-lines.ts';
import { S } from '../commands/schema.ts';
import { hiddenLineInfos, lineAt, lineViewOf } from '../line-hide/drawing.ts';
import type { HiddenLinePart } from '../line-hide/types.ts';
import type { Model } from '../model/types.ts';
import { fail } from '../commands/types.ts';
import { hiddenEntry } from './hidden.ts';
import { defineQuery } from './types.ts';

const round = (n: number) => Math.round(n * 10) / 10;

/** Díl čáry: prvek, druh čáry a konce úseku. */
const partEntry = (m: Model, p: HiddenLinePart) => {
  const [a, b] = [p.points[0], p.points.at(-1)];
  const { kind } = hiddenEntry(m, p.elementId);
  return {
    elementId: p.elementId,
    kind,
    role: p.role,
    from: a && { x: round(a.x), y: round(a.y) },
    to: b && { x: round(b.x), y: round(b.y) },
  };
};

export const viewHiddenLines = defineQuery<{ viewId: string }, unknown>({
  name: 'view.hiddenLines',
  label: 'Skryté čáry ve výkresu',
  description:
    'Čáry skryté v půdorysu, řezu nebo pohledu příkazem view.hideLine: id, délka (mm), díly po prvcích (elementId, ' +
    'kind, role, from, to) a stav: hidden = skrytá, shown = po změně modelu se čára zase kreslí (záznam zrušte přes ' +
    'view.unhideLines), absent = prvek ji teď nekreslí (skrytý prvek, vypnutá vrstva, hrubší podrobnost).',
  group: 'Zobrazení',
  params: S.object({ viewId: S.id }, ['viewId']),
  run(m, p) {
    if (!lineViewOf(m, p.viewId)) fail('not-found', `Půdorys ani řez ${p.viewId} neexistuje`);
    const lines = hiddenLineInfos(m, p.viewId).map((i) => ({
      id: i.line.id,
      state: i.state,
      length: round(i.length),
      parts: i.line.parts.map((x) => partEntry(m, x)),
    }));
    return { viewId: p.viewId, lines };
  },
});

export const viewLineAt = defineQuery<LineAtParams, unknown>({
  name: 'view.lineAt',
  label: 'Čára v místě výkresu',
  description:
    'Co by view.hideLine se stejnými parametry skryl: délka (mm) a díly po prvcích, které v místě kreslí čáru. ' +
    'line null = v dosahu žádná viditelná čára prvku není. Nic nemění.',
  group: 'Zobrazení',
  params: S.object(LINE_AT_PROPS, ['viewId', 'at']),
  run(m, p) {
    const pick = lineAt(m, p.viewId, p.at, lineOptions(m, p));
    return {
      viewId: p.viewId,
      line: pick && { length: round(pick.length), parts: pick.parts.map((x) => partEntry(m, x)) },
    };
  },
});
