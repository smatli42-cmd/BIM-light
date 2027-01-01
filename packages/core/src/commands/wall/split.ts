// Příkaz: rozdělit stěnu v bodě na dvě samostatné stěny (katalog kreslení 5.3).
// Typ a výška se zdědí; napojení na konci přejde na druhou část; obě části se spojí rohem.
// Otvory za bodem rozdělení přejdou na druhou část; rozdělení přes otvor se odmítne (Z4).
// Co na stěně viselo (skupina, kóty, značky, deska, trám, schodiště), řeší wall/split-refs.ts.
import { splitWallUses } from '../../ceiling/wall-refs.ts';
import {
  endPoint,
  pathIntersections,
  pathLength,
  pointAt,
  projectOnCarrier,
  carrierOf,
  type Vec2,
} from '../../geometry/index.ts';
import { openingsOf } from '../../opening/geometry.ts';
import { rehostOpenings } from '../../opening/rehost.ts';
import { paramOf, splitPath } from '../../geometry/split.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { putElements, putRelations } from '../../model/update.ts';
import type { WallConnection } from '../../relation/types.ts';
import { splitHiddenLines } from '../../line-hide/rehost.ts';
import { splitHidden } from '../../view/set-hidden.ts';
import { connectionsOf, typeToEnd } from '../../wall/queries.ts';
import { rehostAfterSplit } from '../../wall/split-refs.ts';
import { splitFaceRegions } from '../../covering/split-regions.ts';
import type { Wall } from '../../wall/types.ts';
import { wallOf } from '../lookup.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';

/** Přepojí vztahy původní stěny: konec → druhá část, T i kříž po délce → část, na které leží. */
function reassign(model: Model, a: Wall, b: Wall, tSplit: number, newId: () => Id): WallConnection[] {
  const moveSide = (c: WallConnection, which: 'relating' | 'related'): WallConnection => ({
    ...c,
    [which]: { ...c[which], wallId: b.id },
    ...(c.throughWallId === a.id && { throughWallId: b.id }),
  });
  const out: WallConnection[] = [];
  for (const c of connectionsOf(model, a.id)) {
    const which = c.relating.wallId === a.id ? 'relating' : 'related';
    const other = which === 'relating' ? c.related : c.relating;
    const own = c[which];
    if (own.at === 'ATEND') out.push(moveSide(c, which));
    if (own.at !== 'ATPATH') continue;
    const otherEnd = typeToEnd(other.at);
    const path = wallOf(model, other.wallId).path;
    // T: konec druhé stěny; kříž X: průsečík obou drah.
    const at = otherEnd ? [endPoint(path, otherEnd)] : pathIntersections(a.path, path, 1);
    const behind = at.filter((p) => paramOf(a.path, p) > tSplit).length;
    // Oblouk protnutý dvakrát, jednou před a jednou za rozdělením: kříž mají obě části.
    if (behind) out.push(behind < at.length ? { ...moveSide(c, which), id: newId() } : moveSide(c, which));
  }
  return out;
}

/** Části dráhy před a za rozdělením; s mezerou `gap` (mm) se mezi nimi vynechá úsek. */
function parts(w: Wall, sSplit: number, gap: number): [Wall['path'], Wall['path'], number] {
  const len = pathLength(w.path);
  const [s0, s1] = [sSplit - gap / 2, sSplit + gap / 2];
  if (s0 < 1 || s1 > len - 1) fail('invalid', 'Mezera je delší než stěna po obou stranách bodu');
  const [pa, rest] = splitPath(w.path, pointAt(w.path, s0 / len));
  const pb = gap > 0 ? splitPath(rest, pointAt(w.path, s1 / len))[1] : rest;
  return [pa, pb, s1];
}

export const wallSplit = defineCommand<{ wallId: Id; point: Vec2; gap?: number }>({
  name: 'wall.split',
  label: 'Rozdělit',
  description:
    'Rozdělí stěnu v bodě na dvě stěny spojené rohem; typ, výška a vlastnosti se zdědí. S mezerou „gap“ ' +
    '(mm, jako Split with Gap v Revitu) se kolem bodu vynechá úsek a části zůstanou nespojené.',
  group: 'Úpravy',
  shortcut: 'X',
  params: S.object(
    {
      wallId: S.id,
      point: S.point,
      gap: S.number('mezera mezi částmi (mm), 0 = bez mezery', { minimum: 0 }),
    },
    ['wallId', 'point'],
  ),
  run(model, p, ctx) {
    const w = wallOf(model, p.wallId);
    const at = projectOnCarrier(p.point, carrierOf(w.path));
    const t = paramOf(w.path, at);
    if (!(t > 0.001 && t < 0.999)) fail('invalid', 'Bod rozdělení musí ležet uvnitř stěny');
    const gap = p.gap ?? 0;
    const sSplit = t * pathLength(w.path);
    const ops = openingsOf(model, w.id);
    if (ops.some((o) => o.offset < sSplit + gap / 2 && o.offset + o.width > sSplit - gap / 2))
      fail('invalid', 'Stěnu nejde rozdělit přes otvor; posuňte bod rozdělení mimo otvor');
    const [pa, pb, sB] = parts(w, sSplit, gap);
    const len = pathLength(w.path);
    // Lichoběžník: každá část dostane tloušťku proměnné vrstvy v místě rozdělení (STAV-steny-tvar).
    const tp = w.taper;
    const varAt = (s: number) => (tp ? tp.start + ((tp.end - tp.start) * s) / len : 0);
    const a: Wall = { ...w, path: pa, ...(tp ? { taper: { start: tp.start, end: varAt(sB - gap) } } : {}) };
    // Druhá část dílu vikýře je samostatná stěna: díl generátoru smí být jen jeden (RD-15).
    const { generator: _g, ...own } = w;
    const b: Wall = {
      ...own,
      id: ctx.newId(),
      path: pb,
      ...(tp ? { taper: { start: varAt(sB), end: tp.end } } : {}),
    };
    const rehosted = ops
      .filter((o) => o.offset >= sSplit)
      .map((o) => ({ ...o, hostId: b.id, offset: o.offset - sB }));
    const moved = reassign(model, w, b, t, ctx.newId);
    const join: WallConnection[] =
      gap > 0
        ? []
        : [
            {
              id: ctx.newId(),
              kind: 'wall-connection',
              relating: { wallId: a.id, at: 'ATEND' },
              related: { wallId: b.id, at: 'ATSTART' },
            },
          ];
    const m = rehostOpenings(putRelations(putElements(model, [a, b]), [...moved, ...join]), rehosted);
    // Skupina, kóty, značky a opřené prvky u správné části (revize 09-3).
    const moved2 = rehostAfterSplit(model, m, { w, a, b, sMid: sSplit, newId: ctx.newId });
    // Plochy na líci zůstanou na svém místě (krok C 2026-12-07).
    const out = splitFaceRegions(model, splitWallUses(moved2, a.id, b.id), w.id, [a.id, b.id]);
    return {
      model: splitHiddenLines(splitHidden(out, a.id, b.id), a.id, b.id),
      created: [b.id, ...join.map((j) => j.id)],
    };
  },
});
