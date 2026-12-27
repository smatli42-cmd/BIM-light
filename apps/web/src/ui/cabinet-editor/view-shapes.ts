// Tvary pohledů editoru skříně pro velkou kresbu i malé pohledy (schválená maketa okna, R7 A): svislý řez
// a vodorovný řez skříní jako obdélníky řezaných dílců v mm lokální soustavy (řez: x = hloubka od čela, půdorys:
// x po čele; nahoru výška / hloubka). Dílce a jejich rozměry dává jádro, tady se jen vybere, co rovina řeže.
import {
  boardBox,
  cabinetBox,
  legsAt,
  editorCutOf,
  laidSpaces,
  legBox,
  LEG_PREFIX,
  plinthRail,
  railPieceBox,
  railPieces,
  cabinetRails,
  isFront,
  isShapedBoard,
  spacesOf,
  type Board,
  type Cabinet,
  type GridPath,
  type LocalBox,
  type Model,
  type SpaceNode,
  type Vec2,
} from '@bim-light/core';
import type { Rect } from '../cabinet-panel/elevation.ts';
import type { EditorViewKind } from './editor-drawing.ts';
import { flipped, flipRect } from './pic-map.ts';
import { slice, unevenBoards, type LocalSolid } from './solid-shapes.ts';

export interface CutRect extends Rect {
  /** Police a vnitřní dílce tenčí čarou, nosné dílce a čela silnější. */
  readonly light: boolean;
  /** Skryté pod korpusem (nožky a soklová lišta v půdorysu): čárkovaně. */
  readonly dash?: boolean;
  /** Skutečný tvar řezu, když to není obdélník (dílec seříznutý šikminou). */
  readonly poly?: readonly Vec2[];
  /** Dutiny tvaru `poly` (trubka, jekl). */
  readonly holes?: readonly (readonly Vec2[])[];
  /** Kování vlastního tvaru: není to seříznutý dílec, obrys skříně zůstává. */
  readonly fitting?: boolean;
}

const union = (rs: readonly Rect[]): Rect => ({
  x0: Math.min(...rs.map((r) => r.x0)),
  x1: Math.max(...rs.map((r) => r.x1)),
  z0: Math.min(...rs.map((r) => r.z0)),
  z1: Math.max(...rs.map((r) => r.z1)),
});

const boundsOf = (ps: readonly Vec2[]): Rect =>
  union(ps.map((p) => ({ x0: p.x, x1: p.x, z0: p.y, z1: p.y })));

const near = (v: number, ...to: readonly number[]) => to.some((t) => Math.abs(v - t) < 0.1);

/** Dva obdélníky na sebe navazují celou stranou. */
const joins = (a: Rect, b: Rect) =>
  (near(a.x0, b.x0) && near(a.x1, b.x1) && (near(a.z0, b.z1) || near(a.z1, b.z0))) ||
  (near(a.z0, b.z0) && near(a.z1, b.z1) && (near(a.x0, b.x1) || near(a.x1, b.x0)));

const of = (solids: readonly LocalSolid[], id: string) => solids.filter((x) => x.boardId === id);

/** Dílec celý nad šikminou těleso nemá (bez `solids` se neposuzuje). */
const isGone = (id: string, solids: readonly LocalSolid[]) => solids.length > 0 && !of(solids, id).length;

const LIGHT = new Set(['shelfAdjustable', 'drawerBox']);

/** Skutečné řezy nepravidelného dílce; kusy téže desky nad sebou (kolem výřezu) spojí, ať mezi nimi není spára. */
function cutPieces(own: readonly LocalSolid[], axis: 'x' | 'z', at: number, light: boolean): CutRect[] {
  const out: CutRect[] = [];
  for (const poly of own.map((x) => slice(x, axis, at))) {
    if (!poly.length) continue;
    const r = boundsOf(poly);
    const square = poly.length === 4 && poly.every((p) => near(p.x, r.x0, r.x1) && near(p.y, r.z0, r.z1));
    const i = square ? out.findIndex((o) => !o.poly && joins(o, r)) : -1;
    const under = out[i];
    if (under) out[i] = { ...union([under, r]), light };
    else out.push({ ...r, light, ...(square ? {} : { poly }) });
  }
  return out;
}

/** Nožky v řezu: přední a zadní řada (krajní nožka každé řady), od podlahy ke dnu. */
function legsInSection(ks: readonly LocalBox[]): CutRect[] {
  return ks
    .filter((k, i) => ks.findIndex((o) => near(o.y, k.y)) === i)
    .map((k) => ({ x0: k.y, x1: k.y + k.dy, z0: k.z, z1: k.z + k.dz, light: true }));
}

/** Kvádry nožek skříně na jejich místech v modelu (poslední parametr sectionShapes a planShapes). */
export const legBoxes = (m: Model, c: Cabinet): LocalBox[] =>
  (legsAt(c)?.points ?? []).flatMap((_, i) => legBox(m, c, `${LEG_PREFIX}${i + 1}`) ?? []);

/** Nožka proříznutá rovinou řezu; ostatní za rovinou kreslí jádro (section-lines.ts). */
export const cutsLeg = (c: Cabinet, k: LocalBox): boolean => {
  const x = cabinetBox(c).x + editorCutOf(c);
  return k.x <= x && x <= k.x + k.dx;
};

/** Soklová lišta a kulaté nožky v půdorysu (pod korpusem, čárkovaně). */
function legsInPlan(c: Cabinet, legs: readonly LocalBox[]): CutRect[] {
  const rail = plinthRail(c);
  const k = rail && boardBox(rail);
  const round = legs.map((b): CutRect => {
    const r = b.dx / 2;
    const poly = Array.from({ length: 24 }, (_, i) => {
      const a = (Math.PI * i) / 12;
      return { x: b.x + r + Math.cos(a) * r, y: b.y + r + Math.sin(a) * r };
    });
    return { ...boundsOf(poly), light: true, dash: true, poly };
  });
  const bar = k && { x0: k.x, x1: k.x + k.dx, z0: k.y, z1: k.y + k.dy, light: true, dash: true };
  return [...(bar ? [bar] : []), ...round];
}

/** Šatní tyče v řezu: pevná průřezem profilu (i s dutinou), výsuvná řezem svých kusů; pod šikminou z těles. */
function railsInSection(c: Cabinet, solids: readonly LocalSolid[], x: number, m?: Model): CutRect[] {
  return cabinetRails(c).flatMap((r) => {
    const own = of(solids, r.id);
    if (solids.length && (!own.length || r.kind === 'pullout' || own.some((s) => s.clipped)))
      return cutPieces(own, 'x', x, true).map((p) => ({ ...p, fitting: true }));
    return railPieces(m, r).flatMap((p): CutRect[] => {
      const k = railPieceBox(p);
      if (x < k.x || x > k.x + k.dx) return [];
      const box = { x0: k.y, x1: k.y + k.dy, z0: k.z, z1: k.z + k.dz, light: true, fitting: true };
      return [p.axis === 'x' ? { ...box, poly: p.section.outer, holes: p.section.holes } : box];
    });
  });
}

/** Šatní tyče přihrádek, kterými jde rovina půdorysu: nad rovinou čárkovaně, pod ní plně; nad šikminou žádné. */
const railsInPlan = (c: Cabinet, z: number, solids: readonly LocalSolid[], m?: Model): CutRect[] =>
  cabinetRails(c)
    .filter((r) => r.room[0] <= z && z <= r.room[1] && !isGone(r.id, solids))
    .flatMap((r) =>
      railPieces(m, r).map((p) => {
        const k = railPieceBox(p);
        const dash = r.z >= z;
        return { x0: k.x, x1: k.x + k.dx, z0: k.y, z1: k.y + k.dy, light: true, ...(dash && { dash }) };
      }),
    );

/**
 * Dílce řezané svislou rovinou editoru, zleva čelo, vpravo záda. Se `solids` i seříznuté šikminou, se zaklopením
 * a s výřezy.
 */
export function sectionShapes(
  c: Cabinet,
  solids: readonly LocalSolid[] = [],
  legs: readonly LocalBox[] = [],
  m?: Model,
): readonly CutRect[] {
  const x = cabinetBox(c).x + editorCutOf(c);
  const uneven = unevenBoards(c, solids);
  const items = c.boards.map((b) => ({ id: b.id as string, k: boardBox(b), light: LIGHT.has(b.role) }));
  const shown = items
    .filter(({ k }) => k.x <= x && x <= k.x + k.dx)
    .flatMap(({ id, k, light }) =>
      uneven.has(id) || isGone(id, solids)
        ? cutPieces(of(solids, id), 'x', x, light)
        : [{ x0: k.y, x1: k.y + k.dy, z0: k.z, z1: k.z + k.dz, light }],
    );
  // Nožky pod řezanou lištou, ať její obrys zůstane celý.
  return [
    ...legsInSection(legs),
    ...shown,
    ...railsInSection(c, solids, x, m),
    ...cutPieces(of(solids, 'cover'), 'x', x, false),
  ];
}

/** Vodorovné dílce v půdorysu nejsou: rovina jde mezi policemi. */
const isFlat = (b: Board) => {
  const k = boardBox(b);
  return k.dz < Math.min(k.dx, k.dy);
};

/** Dílce řezané vodorovnou rovinou ve výšce středu vybrané přihrádky, dole čelo. */
export function planShapes(
  c: Cabinet,
  leaf: number,
  solids: readonly LocalSolid[] = [],
  legs: readonly LocalBox[] = [],
  m?: Model,
): readonly CutRect[] {
  const r = laidSpaces(c).spaces[leaf]?.rect;
  const all = c.boards.filter((b) => !isFlat(b) && b.role !== 'drawerBox' && b.role !== 'plinth');
  const z = r ? (r.z0 + r.z1) / 2 : (c.corpus?.height ?? 0) / 2;
  const uneven = unevenBoards(c, solids);
  const cut = all
    .map((b) => ({ id: b.id as string, k: boardBox(b) }))
    .filter(({ k }) => k.z <= z && z <= k.z + k.dz)
    .flatMap(({ id, k }) =>
      uneven.has(id) || isGone(id, solids)
        ? cutPieces(of(solids, id), 'z', z, false)
        : [{ x0: k.x, x1: k.x + k.dx, z0: k.y, z1: k.y + k.dy, light: false }],
    );
  return [...cut, ...railsInPlan(c, z, solids, m), ...legsInPlan(c, legs)];
}

/**
 * Světlé šířky sloupců přihrádek zleva (řetěz kót pod skříní) i s příčkami uvnitř polí. Z přihrádek nad sebou platí
 * ta s nejvíc sloupci, při shodě spodní (řetěz je pod skříní).
 */
export function columnSpans(c: Cabinet): readonly (readonly [number, number])[] {
  const all = laidSpaces(c).spaces;
  const walk = (n: SpaceNode, at: GridPath): (readonly [number, number])[] => {
    if (n.kind === 'panel') {
      const r = all.find((x) => x.path.join() === at.join())?.rect;
      return r ? [[r.x0, r.x1]] : [];
    }
    const kids = n.children.map((k, i) => walk(k as SpaceNode, [...at, i]));
    return n.dir === 'cols' ? kids.flat() : kids.reduce((a, b) => (b.length >= a.length ? b : a));
  };
  return walk(spacesOf(c), []);
}

/** Obálka kresby pohledu v mm: korpus (bez něj dílce), na čele i lišty dolištování. */
export function boxOf(c: Cabinet, kind: 'front' | 'section' | 'plan'): Rect {
  const b = cabinetBox(c);
  const k = c.corpus;
  if (kind === 'front') return { x0: Math.min(0, b.x), x1: b.x + b.dx, z0: Math.min(0, b.z), z1: b.z + b.dz };
  const high = kind === 'plan' ? (k?.depth ?? b.dy) : b.z + b.dz;
  const wide = kind === 'plan' ? b.x + b.dx : Math.max(k?.depth ?? 0, b.y + b.dy);
  const box = { x0: Math.min(0, kind === 'plan' ? b.x : b.y), x1: wide, z0: 0, z1: high };
  return flipped(c, kind) ? flipRect(box) : box;
}

/**
 * Skříň, kterou obrázek neumí, kreslí jádro: profily, ohýbané desky a lamely; na čele i čela s výřezem nebo
 * vlastním tvarem.
 */
export function drawnByCore(c: Cabinet, kind: EditorViewKind): boolean {
  if (c.profileParts?.length || c.bentBoards?.length || c.slatClads?.length) return true;
  // Vlastní podnož a konzole z 3D předmětu (STAV-tvary-3d D) mají libovolný tvar.
  if (c.table?.baseTypeId || c.fittings?.some((f) => f.typeId)) return true;
  // Police, lavice, pult a kus z dílců nemají přihrádku, kterou by vodorovný řez vedl: půdorys je pohled shora.
  if (kind === 'plan' && !c.corpus) return true;
  return kind === 'front' && c.boards.some((b) => isFront(b) && (!!b.cutouts?.length || isShapedBoard(b)));
}
