// Trám v řezu proti ostatním konstrukcím (pokyn uživatele 2026-11-30; Revit Join Geometry / Cut, Archicad
// priority spojování): průřez trámu se odečte z řezu stěny, desky i skladby střechy – šrafa a výplň
// konstrukce trám obtéká, trám má vlastní obrys a křížek. Trám × trám: vyšší priorita ořízne nižší
// (pozednice / vaznice ořízne krokev – osedlání), průnik se kreslí jen jednou. Pořadí: priorita spojování
// materiálu (join-priority, ocel × dřevo), pak role v krovu (tesařská praxe), pak větší průřez, pak id.
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { joinRank } from '../join-priority/rank.ts';
import type { Model } from '../model/types.ts';
import { beamSection } from '../beam/geometry.ts';
import type { Beam, BeamRole } from '../beam/types.ts';
import type { CutPiece } from './cut.ts';
import { minus } from './cut-minus.ts';

/**
 * Role v krovu podle tesařské praxe: na čem prvek leží, to ho ořízne. Pozednice, vaznice a vazný trám nesou
 * krokve i sloupky; sloupek nese vaznici, ale vaznici neprořízne (vaznice leží na něm); nárožní krokev nese
 * námětky; krokev nese výměnu; kleštiny, pásky a vzpěry se přikládají / zapouštějí do ostatních.
 */
const ROLE_RANK: Readonly<Record<BeamRole, number>> = {
  wallplate: 6,
  purlin: 6,
  collarBeam: 6,
  beam: 6,
  post: 5,
  hip: 4,
  valley: 4,
  rafter: 3,
  trimmer: 2,
  collar: 1,
  brace: 1,
  strut: 1,
};

export interface JoinCutItem {
  readonly elementId: Id;
  readonly pieces: readonly CutPiece[];
  /** Trám: pořadí přednosti (1 = nejnižší) – vlastní obrys i proti konstrukci (wall/cut-lines.ts). */
  readonly outline?: number;
}

function beamKey(model: Model, b: Beam, pieces: readonly CutPiece[]): number[] {
  const mat = beamSection(model, b).type?.materialId ?? pieces[0]?.materialId ?? '';
  const { width, height } = beamSection(model, b);
  return [joinRank(model, mat), ROLE_RANK[b.role] ?? 0, width * height];
}

/** Má trám `a` přednost před trámem `b` (a ořízne b)? */
function wins(ka: readonly number[], kb: readonly number[], ia: Id, ib: Id): boolean {
  for (let i = 0; i < ka.length; i++) {
    const [a, b] = [ka[i] as number, kb[i] as number];
    if (a !== b) return a > b;
  }
  return ia < ib;
}

const outers = (pieces: readonly CutPiece[]): Vec2[][] =>
  pieces.flatMap((p) => p.shapes.map((s) => [...s.outer]));

/**
 * Řezané kusy po spojení s trámy: konstrukce bez průřezů trámů, trám bez průřezů trámů s předností.
 * Pořadí a ostatní údaje položek zůstanou.
 */
export function joinBeamCuts<T extends JoinCutItem>(model: Model, items: readonly T[]): T[] {
  const beams = items.flatMap((it) => {
    const el = model.elements[it.elementId];
    return el?.category === 'beam' && it.pieces.length
      ? [{ id: it.elementId, key: beamKey(model, el, it.pieces), rings: outers(it.pieces) }]
      : [];
  });
  if (!beams.length) return [...items];
  const all = beams.flatMap((b) => b.rings);
  const order = [...beams].sort((a, b) => (wins(a.key, b.key, a.id, b.id) ? 1 : -1));
  return items.map((it) => {
    const me = beams.find((b) => b.id === it.elementId);
    if (!me) return { ...it, pieces: minus(it.pieces, all) };
    const cutters = beams.filter((b) => b !== me && wins(b.key, me.key, b.id, me.id)).flatMap((b) => b.rings);
    return { ...it, pieces: minus(it.pieces, cutters), outline: order.indexOf(me) + 1 };
  });
}
