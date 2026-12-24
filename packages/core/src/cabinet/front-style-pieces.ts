// Rozpad čela se stylem (atyp A3c) na kusy: vlysy (pokos = lichoběžníky přes celou šířku, tupý spoj =
// vodorovné mezi svislými), výplň v ose tloušťky (deska, sklo, lamely) – pro tělesa a kresbu; a na řádky
// výpisu dílců (vlysy s poznámkou spoje, výplň = světlost + 2 × drážka). Prosklená dvířka E4c jdou touto
// cestou jako rámový styl se sklem (front-style.ts) se stejným výsledkem jako dřív.
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { boardBox, type LocalBox } from './frame.ts';
import { frontHoles, holesIn } from './front-cutouts.ts';
import { INFILL_GROOVE, MIN_OPENING, type FrameFrontSpec } from './front-style-types.ts';
import type { ResolvedFrontStyle } from './front-style.ts';
import { GLASS_NAMES } from './glazing.ts';
import type { Board } from './types.ts';

type FrameStyle = FrameFrontSpec & { readonly materialId?: Id | null };

/** Kus čela v lokální soustavě skříně. `poly` = tvar v rovině čela (x, z) u pokosu; jinak kvádr `box`. */
export interface FrontPiece {
  readonly part: 'board' | 'stile' | 'rail' | 'panel' | 'glass' | 'slat';
  readonly box: LocalBox;
  readonly poly?: readonly Vec2[];
  /** Otvory výřezů v rovině čela (x, z); vlysy je nemají. */
  readonly holes?: readonly (readonly Vec2[])[];
  /** Materiál kusu; chybí = materiál dílce čela (sklo: materiál role sklo). */
  readonly materialId?: Id | null;
}

/** Vlysy se do čela vejdou (světlost aspoň 20 mm v obou směrech). */
export const frameFitsBox = (k: { dx: number; dz: number }, f: Pick<FrameFrontSpec, 'stile' | 'rail'>) =>
  k.dx - 2 * f.stile >= MIN_OPENING && k.dz - 2 * f.rail >= MIN_OPENING;

const own = (id: Id | null | undefined) => (id ? { materialId: id } : {});
const given = (id: Id | null | undefined) => (id !== undefined ? { materialId: id } : {});

/** Lamely výplně: počet a polohy (rovnoměrně, skupina na střed světlosti). */
export function slatLayout(open: number, width: number, gap: number): { x: number; w: number }[] {
  const w = Math.min(width, open);
  const n = Math.max(1, Math.floor((open + gap) / (w + gap)));
  const start = (open - (n * w + (n - 1) * gap)) / 2;
  return Array.from({ length: n }, (_, i) => ({ x: start + i * (w + gap), w }));
}

/** Kusy čela se stylem (tělesa, kresba, značka skla); výřez patří výplni, u čela bez rámu celému čelu. */
export function frontPieces(b: Board, s: ResolvedFrontStyle): FrontPiece[] {
  const pieces = piecesOf(b, s);
  const all = b.cutouts?.length ? frontHoles(b) : [];
  if (!all.length) return pieces;
  return pieces.map((p) => {
    const bar = pieces.length > 1 && (p.part === 'stile' || p.part === 'rail');
    const holes = bar ? [] : holesIn(p.box, all);
    return holes.length ? { ...p, holes } : p;
  });
}

function piecesOf(b: Board, s: ResolvedFrontStyle): FrontPiece[] {
  const k = boardBox(b);
  if (s.kind === 'solid') return [{ part: 'board', box: k, ...own(s.materialId) }];
  if (s.kind === 'glass')
    return [{ part: 'glass', box: { ...k, dy: Math.min(s.thickness, k.dy) }, ...given(s.materialId) }];
  const mat = own(s.materialId);
  if (!frameFitsBox(k, s)) return [{ part: 'stile', box: k, ...mat }];
  return [...framePieces(k, s, mat), ...infillPieces(k, s)];
}

function framePieces(k: LocalBox, f: FrameFrontSpec, mat: { materialId?: Id }): FrontPiece[] {
  const { stile: s, rail: r } = f;
  const [x0, x1, z0, z1] = [k.x, k.x + k.dx, k.z, k.z + k.dz];
  const left = { ...k, dx: s };
  const right = { ...k, x: x1 - s, dx: s };
  if (f.joint === 'butt') {
    const mid = k.dx - 2 * s;
    return [
      { part: 'stile', box: left, ...mat },
      { part: 'stile', box: right, ...mat },
      { part: 'rail', box: { ...k, x: x0 + s, dx: mid, dz: r }, ...mat },
      { part: 'rail', box: { ...k, x: x0 + s, z: z1 - r, dx: mid, dz: r }, ...mat },
    ];
  }
  const p = (x: number, y: number): Vec2 => ({ x, y });
  return [
    { part: 'stile', box: left, poly: [p(x0, z0), p(x0 + s, z0 + r), p(x0 + s, z1 - r), p(x0, z1)], ...mat },
    { part: 'stile', box: right, poly: [p(x1, z0), p(x1, z1), p(x1 - s, z1 - r), p(x1 - s, z0 + r)], ...mat },
    {
      part: 'rail',
      box: { ...k, dz: r },
      poly: [p(x0, z0), p(x1, z0), p(x1 - s, z0 + r), p(x0 + s, z0 + r)],
      ...mat,
    },
    {
      part: 'rail',
      box: { ...k, z: z1 - r, dz: r },
      poly: [p(x0 + s, z1 - r), p(x1 - s, z1 - r), p(x1, z1), p(x0, z1)],
      ...mat,
    },
  ];
}

function infillPieces(k: LocalBox, f: FrameStyle): FrontPiece[] {
  const i = f.infill;
  const t = Math.min(i.thickness, k.dy);
  const open = { x: k.x + f.stile, y: k.y + (k.dy - t) / 2, z: k.z + f.rail, dy: t };
  const [ow, oh] = [k.dx - 2 * f.stile, k.dz - 2 * f.rail];
  const mat = i.kind === 'glass' ? given(i.materialId) : own(i.materialId ?? f.materialId);
  if (i.kind !== 'slats') return [{ part: i.kind, box: { ...open, dx: ow, dz: oh }, ...mat }];
  return slatLayout(ow, i.width, i.gap).map(({ x, w }) => ({
    part: 'slat' as const,
    box: { ...open, x: open.x + x, dx: w, dz: oh },
    ...mat,
  }));
}

/** Řádek výpisu kusu čela: dílec a poznámka (spoj, profil). */
export interface FrontPartPiece {
  readonly b: Board;
  readonly note: string;
}

/** Rozpad čela se stylem do výpisu dílců (truhlářský kusovník). */
export function frontParts(b: Board, s: ResolvedFrontStyle, profileName = ''): FrontPartPiece[] {
  const one = (x: Board, note = '') => ({ b: x, note });
  if (s.kind === 'solid') return [one({ ...b, ...own(s.materialId) })];
  if (s.kind === 'glass') {
    const what = b.role === 'door' ? 'dvířka celoskleněná' : 'čelo celoskleněné';
    const name = `${what}, sklo ${GLASS_NAMES[s.glass]}`;
    return [one({ ...b, role: 'glass', name, thickness: s.thickness, ...given(s.materialId) })];
  }
  const k = boardBox(b);
  const mat = own(s.materialId);
  if (!frameFitsBox(k, s)) return [one({ ...b, ...mat })];
  const miter = s.joint === 'miter';
  const notes = [
    miter ? 'pokos 45°' : s.tenon > 0 ? `čep ${s.tenon}` : '',
    profileName && `profil ${profileName}`,
  ];
  const note = notes.filter(Boolean).join('; ');
  // Výřez čela patří výplni, ne každému vlysu.
  const { cutouts: _c, ...bar } = b;
  const stile = { ...bar, name: 'vlys svislý', length: k.dz, width: s.stile, ...mat };
  const railLength = miter ? k.dx : k.dx - 2 * s.stile + 2 * s.tenon;
  const rail = { ...bar, name: 'vlys vodorovný', length: railLength, width: s.rail, ...mat };
  return [one(stile, note), one(stile, note), one(rail, note), one(rail, note), ...infillParts(b, k, s)];
}

function infillParts(b: Board, k: LocalBox, f: FrameStyle): FrontPartPiece[] {
  const i = f.infill;
  const length = k.dx - 2 * f.stile + 2 * INFILL_GROOVE;
  const width = k.dz - 2 * f.rail + 2 * INFILL_GROOVE;
  const thickness = Math.min(i.thickness, k.dy); // výplň je nejvýš tak tlustá jako čelo (jako těleso)
  if (i.kind === 'glass') {
    const name = `sklo ${GLASS_NAMES[i.glass]}`;
    return [
      {
        b: { ...b, role: 'glass', name, length, width, thickness, ...given(i.materialId) },
        note: '',
      },
    ];
  }
  const mat = own(i.materialId ?? f.materialId);
  if (i.kind === 'panel')
    return [{ b: { ...b, name: 'výplň deska', length, width, thickness, ...mat }, note: '' }];
  const n = slatLayout(k.dx - 2 * f.stile, i.width, i.gap);
  return n.map(({ w }) => ({
    b: { ...b, name: 'lamela výplně', length: width, width: w, thickness, ...mat },
    note: '',
  }));
}
