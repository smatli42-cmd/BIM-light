// Seznam dílců skříně (nábytek N1b, návrh kap. 4: pozice, název, materiál, rozměry, počet): stejné dílce
// (role, materiál, rozměry, dekor, hrana, ořez) se sečtou do jednoho řádku. Podklad pro výrobu a pro AI.
import { cutoutLabel } from '../cutout/outline.ts';
import type { Model } from '../model/types.ts';
import { boardMaterialId } from './materials.ts';
import { edgeProfileNote } from './edge-corners.ts';
import { profilePartRows } from './profile-part-rows.ts';
import { pathPartRows } from './path-parts-rows.ts';
import { miterNote } from './miter.ts';
import { boardDecor, boardEdge } from './palette.ts';
import { frontStyleOf } from './front-style.ts';
import { frontParts, type FrontPartPiece } from './front-style-pieces.ts';
import { ROLE_NAMES } from './roles.ts';
import { isPullout } from './shelves-gen.ts';
import { cabinetCut, cabinetSolids, hasVolume, type CabinetCut } from './solids.ts';
import { clippedSizes } from './clipped-size.ts';
import type { Board, BoardRole, Cabinet } from './types.ts';

export interface PartRow {
  /** Pozice 1, 2, 3… v pořadí prvního dílce. */
  readonly position: number;
  readonly name: string;
  readonly role: BoardRole;
  readonly materialId: string | null;
  readonly material: string;
  readonly decor: string;
  readonly edge: string;
  /** Rozměry přířezu (obdélník před ořezem šikminou), mm. */
  readonly length: number;
  readonly width: number;
  readonly thickness: number;
  readonly count: number;
  /** Dílec je seříznutý šikminou – čistá míra je v poznámce; zaklopení je šikmé vždy. */
  readonly clipped: boolean;
  readonly boardIds: readonly string[];
  /** Výřezy dílce do legendy („výřez 560 × 490, R10“); prázdné = bez výřezu. */
  readonly note: string;
}

const r1 = (v: number) => Math.round(v * 10) / 10;

/**
 * Poznámka dílce: výřezy (navrh-editor-skrine 7.2 bod 4 – poznámka k dílci v legendě), dílec z obrysu
 * „tvar dle výkresu“ (rozměry = obalový obdélník) a profily hran „hrana: R3 (přední) 1200 mm“ (atyp A3b).
 */
const noteOf = (m: Model, b: Board, extra = '') =>
  [
    b.outline ? 'tvar dle výkresu' : '',
    miterNote(b),
    ...(b.cutouts ?? []).map(cutoutLabel),
    edgeProfileNote(m, b),
    extra,
  ]
    .filter(Boolean)
    .join('; ');

/** Dílce seříznuté střechou (těleso není celý kvádr nebo je celé nad střechou). */
export function clippedBoards(model: Model, c: Cabinet, cut?: CabinetCut): Set<string> {
  // Rámové čelo má víc těles: seříznuté je, když střecha ubrala z kteréhokoli.
  const solids = new Map<string, boolean>();
  for (const s of cabinetSolids(model, c, cut))
    solids.set(s.boardId, s.clipped || (solids.get(s.boardId) ?? false));
  // Dílec bez tělesa je celý nad střechou (dílec s nulovým rozměrem těleso nemá a seříznutý není).
  return new Set(c.boards.filter((b) => hasVolume(b) && (solids.get(b.id) ?? true)).map((b) => b.id));
}

function keyOf(model: Model, c: Cabinet, { b, note }: FrontPartPiece, clipped: boolean): string {
  return [
    b.role,
    boardMaterialId(c, b),
    r1(b.length),
    r1(b.width),
    r1(b.thickness),
    boardDecor(model, c, b),
    boardEdge(model, c, b),
    clipped,
    noteOf(model, b, note),
    // Ruční dílce se sečtou jen při shodném názvu (fronta-nalezu-2 PK3-5: bočnice L / P zvlášť).
    b.gen ? '' : b.name,
  ].join('|');
}

/** Název řádku se stejnými dílci: podle role, výsuvná police (shelves-gen.ts) zvlášť. */
const groupName = (b: Board) => (isPullout(b) ? 'police výsuvná' : ROLE_NAMES[b.role]);

/** Řádky seznamu dílců jedné skříně. */
export function cabinetParts(model: Model, c: Cabinet): PartRow[] {
  const cc = cabinetCut(model, c);
  const cut = clippedBoards(model, c, cc);
  const rows = new Map<string, { b: Board; note: string; ids: string[] }>();
  // Čelo se stylem (A3c) a prosklená dvířka (E4c): v legendě vlysy a výplň zvlášť (truhlářský kusovník).
  const named = new WeakSet<Board>();
  // Čistá míra po seříznutí patří do poznámky; různě seříznuté dílce mají vlastní řádek.
  const net = clippedSizes(model, c, cut, cc);
  const pieces = c.boards.flatMap((b): FrontPartPiece[] => {
    const s = frontStyleOf(model, c, b);
    if (!s) {
      // Pod dveřmi myčky se sokl často vyřezává – míru dá jen její návod (navrh-linka-spotrebice 7).
      const cutout = c.corpus?.bay && b.role === 'plinth' ? 'výřez podle návodu myčky' : '';
      return [{ b, note: [net.get(b.id), cutout].filter(Boolean).join(', ') }];
    }
    const profile = s.kind === 'frame' && s.profileId ? model.profiles[s.profileId]?.name : '';
    const parts = frontParts(b, s, profile);
    for (const x of parts) if (x.b !== b) named.add(x.b);
    return parts;
  });
  for (const x of pieces) {
    const k = keyOf(model, c, x, cut.has(x.b.id));
    const row = rows.get(k);
    if (row) row.ids.push(x.b.id);
    else rows.set(k, { b: x.b, note: x.note, ids: [x.b.id] });
  }
  const boards = [...rows.values()].map(({ b, note, ids }, i) => {
    const materialId = boardMaterialId(c, b);
    return {
      position: i + 1,
      // Vlysy, sklo dvířek a ruční dílce si název nechají, stejné vygenerované dílce se jmenují rolí.
      name: ids.length > 1 && !named.has(b) && b.gen ? groupName(b) : b.name,
      role: b.role,
      materialId,
      material: (materialId && model.materials[materialId]?.name) || '',
      decor: boardDecor(model, c, b),
      edge: boardEdge(model, c, b),
      length: r1(b.length),
      width: r1(b.width),
      thickness: r1(b.thickness),
      count: ids.length,
      clipped: cut.has(b.id),
      boardIds: ids,
      note: noteOf(model, b, note),
    };
  });
  const cover = coverRows(model, c, cc, boards.length);
  const profiles = profilePartRows(model, c, boards.length + cover.length);
  const n = boards.length + cover.length + profiles.length;
  return [...boards, ...cover, ...profiles, ...pathPartRows(model, c, n)];
}

/** Řádky zaklopení šikminy (odvozené dílce bez id; stejné rozměry se sečtou). */
function coverRows(model: Model, c: Cabinet, cc: CabinetCut, from: number): PartRow[] {
  const spec = c.roles.cover;
  const materialId = spec?.materialId ?? null;
  const rows = new Map<string, { l: number; w: number; t: number; n: number }>();
  for (const p of cc.cover) {
    const k = `${p.length}|${p.width}|${p.thickness}`;
    const row = rows.get(k);
    if (row) row.n += 1;
    else rows.set(k, { l: p.length, w: p.width, t: p.thickness, n: 1 });
  }
  return [...rows.values()].map((r, i) => ({
    position: from + i + 1,
    name: ROLE_NAMES.cover,
    role: 'cover' as const,
    materialId,
    material: (materialId && model.materials[materialId]?.name) || '',
    decor: spec?.decor ?? '',
    edge: spec?.edge ?? '',
    length: r.l,
    width: r.w,
    thickness: r1(r.t),
    count: r.n,
    clipped: true,
    boardIds: [],
    note: '',
  }));
}
