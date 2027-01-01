// Podhledy po příkazu (základ 4, 24): smazaná místnost nechá podhled na posledním místě s vlastním obrysem a vrstva
// Podhledy přijde do projektu až s prvním podhledem (projekt bez podhledů se nemění).
import { polygonsArea } from '../covering/polygon.ts';
import { omitIds } from '../model/update.ts';
import { sameData } from '../model/same.ts';
import type { Model } from '../model/types.ts';
import { withCeilingLayer } from '../style/presets/ceiling-layer.ts';
import { carryEdges } from './edge-carry.ts';
import { boxOf } from './level-box.ts';
import { levelsAfterWalls } from './level-follow.ts';
import { roomPolys } from './solve.ts';
import type { Ceiling, CeilingOutline } from './types.ts';

/** Vlastní obrys podle místnosti (vypnutí vazby, smazaná místnost); null = místnost nemá obrys. */
export function ownOutline(m: Model, roomId: string): CeilingOutline | null {
  const room = m.rooms[roomId];
  const p = room && roomPolys(m, room)[0];
  if (!p || polygonsArea([p]) < 1) return null;
  return { kind: 'own', points: p.outer, ...(p.holes.length && { holes: p.holes }) };
}

/** Podhled vikýře po ruční změně výšky: konec u šikminy už neplatí, dál se ořezává střechou jako každý jiný. */
function unfitted(c: Ceiling): Ceiling {
  if (c.outline.kind !== 'own' || !c.outline.rises) return c;
  const { rises: _r, ...outline } = c.outline;
  return { ...c, outline };
}

/** Změnil příkaz nějakou střechu (podhled s ní jde, nebo se přepočítá)? */
const roofsMoved = (a: Model, b: Model) =>
  a.elements !== b.elements &&
  Object.values(b.elements).some((e) => e.category === 'roof' && a.elements[e.id] !== e);

/**
 * Ručně změněný, posunutý nebo zkopírovaný podhled vikýře, se kterým nejde střecha: konec u šikminy už neplatí. Podhled,
 * který počítá vikýř, má konec vždy nový.
 */
function withoutStaleRises(before: Model, m: Model): Model {
  if (before.ceilings === m.ceilings) return m;
  const list = Object.values(m.ceilings).filter((c) => {
    if (c.outline.kind !== 'own' || !c.outline.rises || (c.generator && !c.generator.locked)) return false;
    const was = before.ceilings[c.id];
    return !was || !sameData([was.height, was.outline], [c.height, c.outline]);
  });
  if (!list.length || roofsMoved(before, m)) return m;
  return { ...m, ceilings: { ...m.ceilings, ...Object.fromEntries(list.map((c) => [c.id, unfitted(c)])) } };
}

const nameOf = (m: Model, c: Ceiling) => `Podhled ${m.ceilingTypes[c.typeId]?.mark ?? ''}`.trim();

/** Nechal příkaz tvary úrovní na místě? (Změna výšky nebo názvu úrovně s nimi nehýbe.) */
const sameShapes = (a: Ceiling | undefined, b: Ceiling): boolean =>
  a?.levels?.length === b.levels?.length && !!b.levels?.every((l, i) => a?.levels?.[i]?.shape === l.shape);

/** Změnil příkaz sám volby hran (nová výjimka je už na svém místě)? */
const sameEdges = (a: Ceiling | undefined, b: Ceiling) => a?.edges === b.edges;

/** Úrovně podhledu, jehož místnosti se pohnuly stěny; úrovně změněné samotným příkazem zůstanou. */
function movedLevels(before: Model, m: Model): Record<string, Ceiling> {
  if (before.elements === m.elements && before.rooms === m.rooms) return {};
  const out: Record<string, Ceiling> = {};
  for (const c of Object.values(m.ceilings)) {
    const { outline: o, levels } = c;
    const placed = levels?.some((l) => l.shape.kind === 'own') || c.edges?.some((u) => u.at);
    if (o.kind !== 'room' || !levels || !placed) continue;
    const [r0, r1] = [before.rooms[o.roomId], m.rooms[o.roomId]];
    if (!r0 || !r1 || !sameShapes(before.ceilings[c.id], c)) continue;
    const [p0, p1] = [roomPolys(before, r0)[0], roomPolys(m, r1)[0]];
    const next = p0 && p1 ? levelsAfterWalls(levels, p0, p1) : levels;
    const was = before.ceilings[c.id];
    const rooms = p0 && p1 ? ([boxOf(p0.outer), boxOf(p1.outer)] as const) : undefined;
    const moved = next === levels ? c : { ...c, levels: next };
    const done = was && sameEdges(was, c) && p0?.outer !== p1?.outer ? carryEdges(was, moved, rooms) : moved;
    if (done !== c) out[c.id] = done;
  }
  return out;
}

/** Ukončení u smazané stěny zmizí s ní. */
function withoutLostWalls(before: Model, m: Model): Model {
  if (before.elements === m.elements) return m;
  const lost = Object.values(m.ceilings).filter((c) =>
    c.wallEdges?.some((u) => u.wallId && !m.elements[u.wallId]),
  );
  if (!lost.length) return m;
  const next = lost.map((c): [string, Ceiling] => {
    const { wallEdges, ...rest } = c;
    const kept = wallEdges?.filter((u) => !u.wallId || m.elements[u.wallId]) ?? [];
    return [c.id, kept.length ? { ...rest, wallEdges: kept } : rest];
  });
  return { ...m, ceilings: { ...m.ceilings, ...Object.fromEntries(next) } };
}

export function followCeilings(before: Model, after: Model, notes?: string[]): Model {
  const m = withoutLostWalls(before, withoutStaleRises(before, after));
  const levels = Object.keys(m.ceilings).length ? movedLevels(before, m) : {};
  const moved = Object.keys(levels).length > 0;
  if (!moved && before.rooms === m.rooms && before.ceilings === m.ceilings) return m;
  let ceilings: Readonly<Record<string, Ceiling>> = { ...m.ceilings, ...levels };
  let changed = moved;
  for (const c of Object.values(m.ceilings)) {
    if (c.outline.kind !== 'room' || m.rooms[c.outline.roomId]) continue;
    const outline = ownOutline(before, c.outline.roomId);
    changed = true;
    if (outline) {
      ceilings = { ...ceilings, [c.id]: { ...c, outline } };
      notes?.push(`${nameOf(m, c)}: místnost zmizela, podhled zůstal s vlastním obrysem.`);
    } else {
      ceilings = omitIds(ceilings, [c.id]);
      notes?.push(`${nameOf(m, c)}: místnost bez obrysu zmizela, podhled se smazal s ní.`);
    }
  }
  const out = changed ? { ...m, ceilings } : m;
  if (!Object.keys(out.ceilings).length) return out;
  const display = withCeilingLayer(out.display);
  return display === out.display ? out : { ...out, display };
}
