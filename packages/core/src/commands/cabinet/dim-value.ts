// Řídicí kóty editoru atypu (navrh-atyp-nabytek-2 3.4, A1a, Rozhodl Code 2–3): přepsání čísla kóty posune
// vybraný dílec (druhý konec stojí, základ 25); vygenerovaný dílec jde přes generátor (příčka / pevná police =
// velikost přihrádky, nastavitelná police po 32 mm), jinak se zamkne a posune. Zámek úseku = „posuň s sebou“.
import { dimSegments, edgeValue, type DimAnchor, type LocalAxis } from '../../cabinet/dim-anchors.ts';
import { anchorKey } from '../../cabinet/dim-cutouts.ts';
import { moveCutoutBy, resizeByDim } from './dim-ends.ts';
import { followLockedDims } from '../../cabinet/dim-follow.ts';
import { barSize, shelfZ } from '../../cabinet/editor-drag.ts';
import { boardBox } from '../../cabinet/frame.ts';
import { faceEdgeTree, isFaceBoard } from '../../cabinet/front-edge.ts';
import { isRailId, railOf } from '../../cabinet/rails.ts';
import { laidSpaces } from '../../cabinet/spaces.ts';
import type { Board, Cabinet, CabinetDim } from '../../cabinet/types.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail, type CommandContext } from '../types.ts';
import { cabinetSetBoardRaw } from './boards.ts';
import { cabinetOf, GROUP, putCabinet, withAttached } from './shared.ts';
import { changeFronts } from './front-grid.ts';
import { moveRail } from './rails.ts';
import { cabinetSetSpaceSize } from './spaces.ts';

/** Hrana čela nezávislých čel na konci kóty o `shift` dál (posun spáry čel). */
function driveFaceEdge(model: Model, c: Cabinet, a: DimAnchor, shift: number) {
  const b = c.boards.find((x) => x.id === a.board) as Board;
  const tree = faceEdgeTree(c, a.board, a.edge, edgeValue(boardBox(b), a.edge) + shift);
  if (typeof tree === 'string' || !tree) fail('invalid', tree ?? 'Čelo nejde posunout');
  return changeFronts(model, c.id, () => tree);
}

/** Příčka / pevná police z přihrádek, ke které dílec patří (gen `bar:<cesta>:<index>`). */
function barOf(c: Cabinet, gen: string | undefined) {
  const m = /^bar:([^:]+):(\d+)/.exec(gen ?? '');
  if (!m) return null;
  const path = m[1] === 'r' ? [] : (m[1] as string).split('.').map(Number);
  const index = Number(m[2]);
  return laidSpaces(c).bars.find((b) => b.index === index && b.path.join() === path.join()) ?? null;
}

/**
 * Posun dílce o `delta` po lokální ose: příčka a pevná police přes velikost přihrádky (zůstanou bez zámku),
 * nastavitelná police po 32 mm (zámek), jinak posun se zámkem (cabinet.setBoard bez vazeb kót).
 */
export function driveBoardBy(
  model: Model,
  c: Cabinet,
  boardId: string,
  axis: LocalAxis,
  delta: number,
  ctx: CommandContext,
): Model {
  // Šatní tyč (A2): kóta k ose / lícům posune tyč na výšku (jen pevná, jen po z).
  if (isRailId(boardId)) {
    const r = railOf(c, boardId) ?? fail('not-found', `Tyč ${boardId} ve skříni není`);
    if (axis !== 'z') fail('invalid', 'Šatní tyč se posouvá jen na výšku');
    return moveRail(model, c.id, boardId, Math.round((r.z + delta) * 10) / 10).model;
  }
  const b = c.boards.find((x) => x.id === boardId) ?? fail('not-found', `Dílec ${boardId} ve skříni není`);
  const k = boardBox(b);
  const bar = !b.locked ? barOf(c, b.gen) : null;
  if (bar && axis === (bar.dir === 'cols' ? 'x' : 'z')) {
    const r = bar.rect;
    const mid = bar.dir === 'cols' ? (r.x0 + r.x1) / 2 : (r.z0 + r.z1) / 2;
    const t = { kind: 'bar' as const, path: bar.path, index: bar.index, dir: bar.dir };
    const size = barSize(c, t, mid + delta, true, 0);
    if (size === null) fail('invalid', 'Příčku nejde posunout');
    const path = [...bar.path, bar.index];
    return cabinetSetSpaceSize.run(model, { cabinetId: c.id, path, size }, ctx).model;
  }
  const z = b.role === 'shelfAdjustable' && axis === 'z' ? shelfZ(c, boardId, k.z + delta, false) : null;
  const v = z ?? Math.round((k[axis] + delta) * 10) / 10;
  return cabinetSetBoardRaw(model, { cabinetId: c.id, boardId, [axis]: v }, ctx);
}

/** Dílce s jinou polohou nebo rozměrem než před změnou. */
const changedBoards = (was: Cabinet, now: Cabinet) =>
  now.boards.flatMap((b) => {
    const a = was.boards.find((x) => x.id === b.id);
    return a && JSON.stringify(boardBox(a)) !== JSON.stringify(boardBox(b)) ? [b.id] : [];
  });

/** Úseky kóty; kóta k dílci, který už ve skříni není (přestavba), skončí srozumitelnou chybou. */
const segmentsOf = (c: Cabinet, d: CabinetDim) =>
  dimSegments(c, d) ??
  fail(
    'invalid',
    `Kóta ${d.id} odkazuje na dílec, který už ve skříni není – smaž ji nebo přetáhni její bod.`,
  );

export const cabinetSetDimValue = defineCommand<{
  cabinetId: Id;
  dimId: string;
  segment?: number;
  value: number;
  move?: string;
}>({
  name: 'cabinet.setDimValue',
  label: 'Přepsat kótu skříně',
  description:
    'Řídicí kóta: nová délka value (mm) úseku segment (0 = první zleva / zdola; výchozí 0) vlastní kóty ' +
    'dimId posune dílec move (id dílce na jednom konci úseku, u otvoru dílec#výřez); druhý konec stojí. ' +
    'Bez move posune jediný konec s odkazem (dva = chyba „vyberte dílec“). Oba konce u jednoho dílce ' +
    'nebo otvoru = změna jeho rozměru (spodní / levý konec stojí). Konec u otvoru posune otvor. Příčka a pevná police změní velikost ' +
    'přihrádky, nastavitelná police jde po 32 mm, jiný dílec se posune a zamkne. Zamčené úseky kót ' +
    '(cabinet.lockDim) posunou s dílcem i dílec druhého konce. Kóty a jejich odkazy ukáže dotaz cabinet.dims.',
  group: GROUP,
  params: S.object(
    {
      cabinetId: S.id,
      dimId: { type: 'string' },
      segment: S.number('úsek řetězu, 0 = první zleva / zdola', { minimum: 0 }),
      value: S.number('nová délka úseku (mm)', { minimum: 0 }),
      move: {
        type: 'string',
        description: 'co se posune: id dílce, nebo dílec#výřez (otvor) – jeden z konců úseku',
      },
    },
    ['cabinetId', 'dimId', 'value'],
  ),
  examples: [{ cabinetId: '<id skříně>', dimId: 'k1', segment: 0, value: 450, move: 'd7' }],
  run(model, { cabinetId, dimId, segment = 0, value, move }, ctx) {
    const c = cabinetOf(model, cabinetId);
    const d = c.dims?.find((x) => x.id === dimId) ?? fail('not-found', `Kóta ${dimId} ve skříni není`);
    if (value < 1) fail('invalid', 'Délka úseku musí být aspoň 1 mm.');
    const seg = segmentsOf(c, d)[segment] ?? fail('not-found', `Kóta ${dimId} nemá úsek ${segment}`);
    if (seg.locked) fail('invalid', 'Úsek kóty je zamčený – odemkni ho, nebo přepiš jinou kótu.');
    const [a, b] = [d.anchors?.[seg.from], d.anchors?.[seg.to]];
    const ends = [...new Set([a, b].filter((x) => !!x).map(anchorKey))];
    if (!ends.length) fail('invalid', 'Kóta nemá konec u dílce – přetáhni její bod na dílec.');
    const delta = value - seg.value;
    if (Math.abs(delta) < 0.05) return { model };
    // Oba konce u jednoho dílce / výřezu = jeho rozměr (horní / pravý konec se posune).
    if (a && b && ends.length === 1) return { model: resizeByDim(model, c, b, delta, ctx) };
    const who = move ?? (ends.length === 1 ? ends[0] : null);
    if (!who) fail('invalid', `Vyberte dílec, který se má posunout: ${ends.join(' nebo ')}.`);
    const own = b && anchorKey(b) === who ? b : a && anchorKey(a) === who ? a : null;
    if (!own) fail('invalid', `Dílec ${who} není na konci úseku kóty (${ends.join(', ')}).`);
    const shift = delta * (own === b ? 1 : -1);
    if (own.cutout) return { model: moveCutoutBy(model, c, own, shift, ctx) };
    // Čelo z mřížky nezávislých čel (A2): hrana konce kóty posune spáru čel.
    if (isFaceBoard(c, own.board)) return driveFaceEdge(model, c, own, shift);
    const moved = driveBoardBy(model, c, own.board, own.edge[0] as LocalAxis, shift, ctx);
    const after = cabinetOf(moved, cabinetId);
    const other = own === b ? a : b;
    // Posun příčky přestaví přihrádky: zámky berou s sebou i kusy, které se pohnuly s ní.
    const out = followLockedDims(
      c,
      after,
      [own.board, ...changedBoards(c, after)],
      other && !other.cutout ? [other.board] : [],
    );
    if (!out) fail('invalid', 'Zamčené kóty tvoří kruh – nic se nezměnilo.');
    return { model: withAttached(putCabinet(moved, out), c) };
  },
});

export const cabinetLockDim = defineCommand<{
  cabinetId: Id;
  dimId: string;
  segment?: number;
  locked: boolean;
}>({
  name: 'cabinet.lockDim',
  label: 'Zámek kóty skříně',
  description:
    'Zamkne (locked = true) nebo odemkne úsek segment (výchozí 0) vlastní kóty dimId: zamčený úsek drží ' +
    'rozměr – posun dílce jednoho konce posune i dílec druhého (řetěz vazeb; cyklus = chyba, nic se nezmění).',
  group: GROUP,
  params: S.object(
    {
      cabinetId: S.id,
      dimId: { type: 'string' },
      segment: S.number('úsek řetězu, 0 = první', { minimum: 0 }),
      locked: { type: 'boolean' },
    },
    ['cabinetId', 'dimId', 'locked'],
  ),
  run(model, { cabinetId, dimId, segment = 0, locked }) {
    const c = cabinetOf(model, cabinetId);
    const d = c.dims?.find((x) => x.id === dimId) ?? fail('not-found', `Kóta ${dimId} ve skříni není`);
    const n = segmentsOf(c, d).length;
    if (segment >= n) fail('not-found', `Kóta ${dimId} nemá úsek ${segment}`);
    const flags = Array.from({ length: n }, (_, i) => (i === segment ? locked : !!d.locked?.[i]));
    const next = { ...d, locked: flags };
    if (!flags.some(Boolean)) delete (next as { locked?: unknown }).locked;
    const dims = (c.dims ?? []).map((x) => (x.id === dimId ? next : x));
    return { model: putCabinet(model, { ...c, dims }) };
  },
});
