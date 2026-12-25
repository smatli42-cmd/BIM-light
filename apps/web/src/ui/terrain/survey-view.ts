// Co okna průvodce zaměřením ukazují z rozdělané práce (SurveyWork): body k vyřešení, počty a popisy obsahu.
import {
  accepted,
  excluded,
  withHeight,
  type ContentRow,
  type LayerRole,
  type Pairing,
  type SurveyFile,
  type SurveyResult,
} from '@bim-light/core';
import { cz } from './parts.tsx';
import { count } from './survey-answers.ts';
import type { SurveyFileWork } from './survey-file-work.ts';
import type { Decide, Issue } from './SurveyIssues.tsx';

/** Body, které při čtení čekaly; odsunuté texty se potvrzují najednou, v seznamu jsou jen na přání. */
export const issuesOf = (w: SurveyFileWork, moved = false): Issue[] =>
  [...w.asked].flatMap(([index, was]) => {
    const now = w.points[index];
    return now && (moved || was.issue !== 'moved' || index === w.picked) ? [{ index, was, now }] : [];
  });

export const decideOf = (w: SurveyFileWork): Decide => ({
  height: (i, z) => w.decide([i], (p) => withHeight(p, z)),
  accept: (i) => w.decide([i], accepted),
  exclude: (i) => w.decide([i], excluded),
});

export function countsOf(w: SurveyFileWork) {
  const { waiting } = w;
  const moved = waiting.filter((p) => p.issue === 'moved').length;
  const orphans = waiting.filter((p) => p.issue === 'orphan').length;
  return { moved, orphans, open: waiting.length - moved, points: waiting.length - moved - orphans };
}

export const ROLE_NAMES: Readonly<Record<LayerRole, string>> = {
  points: 'body',
  heights: 'výšky',
  numbers: 'čísla bodů',
  codes: 'kódy bodů',
  edges: 'terénní hrany',
  none: 'jen podklad',
};

const MARKS = ['point', 'block', 'cross', 'circle'];

/** Role, které obsah může mít. */
export function rolesFor(r: ContentRow): readonly LayerRole[] {
  if (MARKS.includes(r.kind)) return ['points', 'none'];
  if (r.kind === 'dims') return ['none'];
  return r.kind === 'lines' ? ['edges', 'none'] : ['heights', 'numbers', 'codes', 'none'];
}

const texts = (n: number) => count(n, 'text', 'texty', 'textů');

export function contentText(r: ContentRow): string {
  const what: Readonly<Record<ContentRow['kind'], string>> = {
    point: count(r.count, 'bod', 'body', 'bodů'),
    block: `${count(r.count, 'značka', 'značky', 'značek')} ${r.sample ?? ''}`,
    cross: count(r.count, 'křížek', 'křížky', 'křížků'),
    circle: count(r.count, 'kroužek', 'kroužky', 'kroužků'),
    dec: r.count < 3 ? `${texts(r.count)}, ${r.sample ?? ''}` : `${texts(r.count)}, desetinná čísla`,
    decOther: `${texts(r.count)}, ${r.sample ?? ''}`,
    int: r.count < 3 ? `${texts(r.count)}, ${r.sample ?? ''}` : `${texts(r.count)}, celá čísla`,
    frac: `${texts(r.count)}, ${r.sample ?? ''}`,
    text: `${texts(r.count)}, ${r.sample ?? ''}`,
    lines: count(r.count, 'čára', 'čáry', 'čar'),
    dims: count(r.count, 'kóta', 'kóty', 'kót'),
  };
  return what[r.kind];
}

/** Řádky obsahu: nejdřív to, z čeho je terén. */
export function contentRows(f: SurveyFile & { format: 'dxf' }, r: SurveyResult): ContentRow[] {
  const order: readonly LayerRole[] = ['points', 'heights', 'numbers', 'codes', 'edges', 'none'];
  const at = (c: ContentRow) => order.indexOf(r.reading.layers?.[c.key] ?? 'none');
  return [...f.drawing.rows].sort((a, b) => at(a) - at(b));
}

/** „Text je vždy 0,70 m vpravo a 0,35 m nad bodem.“ */
export function offsetText(p: Pairing): string {
  if (!p.offset) return '';
  const { anchor, at } = p.offset;
  const [right, up] = [at[0] * p.height, at[1] * p.height];
  if (Math.hypot(right, up) < 0.35 * p.height)
    return anchor === 'dot' ? 'Desetinná tečka leží na bodě.' : 'Text leží přes bod.';
  const what = { start: 'Text', mid: 'Střed textu', end: 'Konec textu', dot: 'Desetinná tečka' }[anchor];
  const part = (v: number, plus: string, minus: string) =>
    Math.abs(v) < 0.05 ? [] : [`${cz(Math.abs(v), 2)} m ${v > 0 ? plus : minus}`];
  return `${what} je vždy ${[...part(right, 'vpravo', 'vlevo'), ...part(up, 'nad bodem', 'pod bodem')].join(' a ')}.`;
}

export const sizeText = (bytes: number) =>
  bytes < 1000 ? `${bytes} B` : bytes < 1e6 ? `${Math.round(bytes / 1000)} kB` : `${cz(bytes / 1e6, 1)} MB`;
