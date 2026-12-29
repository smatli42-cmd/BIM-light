// Názvy ploch pro ruční umístění (maketa menu nábytku, „Na čem drží“): kus, deska, strana. Strana se jmenuje podle toho,
// kde deska ve skříni je – bok vnější a vnitřní, příčka levá a pravá.
import {
  betweenOf,
  boardSides,
  cabinetBox,
  cabinetFrame,
  faceOf,
  hostKey,
  outerSide,
  toPlan,
  type Board,
  type Cabinet,
  type Face,
  type FaceHost,
  type Id,
  type Item,
  type Model,
  type MountSide,
  type Vec2,
} from '@bim-light/core';

const middleOf = (m: Model, c: Cabinet): Vec2 => {
  const k = cabinetBox(c);
  return toPlan(cabinetFrame(m, c), k.x + k.dx / 2, k.y + k.dy / 2);
};

const upper = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
export const cabinetName = (c: Cabinet) => c.name || c.mark;

/** Název dílce; stejné názvy se číslují zleva a odspodu. */
export function boardName(c: Cabinet, b: Board): string {
  const same = c.boards.filter((x) => x.name === b.name).sort((p, q) => p.x - q.x || p.z - q.z || p.y - q.y);
  const name = upper(b.name || 'deska');
  return same.length > 1 ? `${name} ${same.findIndex((x) => x.id === b.id) + 1}` : name;
}

/** Je dílec krajní bok (ne příčka)? Věci přidané na bok zvenku (polička, zrcadlo) se nepočítají. */
const isEnd = (c: Cabinet, b: Board) => {
  if (b.orientation !== 'side') return false;
  const own = c.boards.filter((x) => x.gen && x.orientation === 'side');
  const all = own.length ? own : c.boards.filter((x) => x.orientation === 'side');
  const [x0, x1] = [Math.min(...all.map((x) => x.x)), Math.max(...all.map((x) => x.x + x.thickness))];
  return b.x < x0 + 1 || b.x + b.thickness > x1 - 1;
};

export function sideName(c: Cabinet, b: Board, side: MountSide): string {
  if (side === 'top') return 'Horní';
  if (side === 'bottom') return 'Spodní';
  if (isEnd(c, b) || b.role === 'back') return side === outerSide(c, b) ? 'Vnější' : 'Vnitřní';
  if (side === 'left') return 'Levá';
  if (side === 'right') return 'Pravá';
  return side === 'front' ? 'Přední' : 'Zadní';
}

const boardOf = (m: Model, h: FaceHost) => {
  const c = 'board' in h ? m.cabinets[h.board[0]] : undefined;
  const b = c && 'board' in h ? c.boards.find((x) => x.id === h.board[1]) : undefined;
  return c && b ? { c, b } : null;
};

/** „Bok pravý, vnější strana“; na jiném kusu i s jeho jménem. */
export function faceTitle(m: Model, own: Id, face: Face): string {
  if ('wall' in face.host) return 'Stěna místnosti';
  if ('behind' in face.host) {
    const c = m.cabinets[face.host.behind];
    return c && c.id !== own ? `Stěna za kusem ${cabinetName(c)}` : 'Stěna za kusem';
  }
  if ('worktop' in face.host) return 'Pracovní deska';
  const x = boardOf(m, face.host);
  if (!x) return 'Deska';
  const at = `${boardName(x.c, x.b)}, ${sideName(x.c, x.b, face.side).toLowerCase()} strana`;
  return x.c.id === own ? at : `${cabinetName(x.c)}: ${at.charAt(0).toLowerCase()}${at.slice(1)}`;
}

/** Na čem kus drží: plocha, nebo mezera mezi dvěma kusy. */
export function holderText(m: Model, it: Item): string {
  const between = betweenOf(it);
  const face = faceOf(it);
  if (face) return faceTitle(m, '', face);
  const names = (between?.cabinets ?? []).flatMap((id) => (id && m.cabinets[id]) || []).map(cabinetName);
  return names.length ? `mezi: ${names.join(' a ')}` : '';
}

export const WALL = 'stena';
export type Option = readonly [value: string, name: string];

/** Kusy, na které jde díl položit: tahle skříň, ostatní na podlaží podle vzdálenosti a stěna za kusem. */
export function pieceOptions(m: Model, c: Cabinet): Option[] {
  const mid = middleOf(m, c);
  const gap = (x: Cabinet) => Math.hypot(middleOf(m, x).x - mid.x, middleOf(m, x).y - mid.y);
  const near = Object.values(m.cabinets)
    .filter((x) => x.storeyId === c.storeyId && x.id !== c.id && x.boards.length > 0)
    .sort((a, b) => gap(a) - gap(b));
  return [...[c, ...near].map((x): Option => [x.id, cabinetName(x)]), [WALL, 'Stěna za kusem']];
}

/** Desky kusu, nebo kusy, za kterými stěna je. */
export function boardOptions(m: Model, c: Cabinet, piece: string): Option[] {
  if (piece === WALL) return pieceOptions(m, c).filter(([id]) => id !== WALL);
  const x = m.cabinets[piece];
  return x ? x.boards.map((b) => [b.id, boardName(x, b)]) : [];
}

export function sideOptions(m: Model, face: Face): Option[] {
  const x = boardOf(m, face.host);
  return x ? boardSides(x.b).map((side) => [side, sideName(x.c, x.b, side)]) : [[face.side, 'Líc']];
}

/** Plocha desky: strana, která se nabídne první (vnější, u vodorovné horní). */
export function faceOfBoard(c: Cabinet, b: Board): Face {
  const side = b.orientation === 'flat' ? 'top' : (outerSide(c, b) ?? 'front');
  return { host: { board: [c.id, b.id] }, side };
}

/** Stěna za kusem: panel na ní patří kusu. */
export const faceBehind = (id: Id): Face => ({ host: { behind: id }, side: 'front' });

/** První deska kusu, na který se díl přesouvá: vnější bok, u stolu deska. */
export function firstFace(m: Model, c: Cabinet, piece: string): Face | null {
  if (piece === WALL) return faceBehind(c.id);
  const x = m.cabinets[piece];
  const b = x && (x.boards.find((q) => isEnd(x, q)) ?? x.boards[0]);
  return x && b ? faceOfBoard(x, b) : null;
}

export const sameFace = (a: Face, b: Face) => a.side === b.side && hostKey(a.host) === hostKey(b.host);
export const pieceOf = (h: FaceHost): string => ('board' in h ? h.board[0] : 'behind' in h ? WALL : '');
export const boardIdOf = (h: FaceHost): string => ('board' in h ? h.board[1] : 'behind' in h ? h.behind : '');
