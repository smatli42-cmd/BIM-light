// Dráha podle obrysu dílce (atyp A3d, navrh-atyp-a3d kap. 2, Rozhodl Code 7): úsek obrysu vodorovného dílce
// (hrany from…to, po obrysu proti směru hodin) odsazený dovnitř o `offset` – např. čelo pultu 25 mm za hranou
// pracovní desky. Dráha se počítá živě z dílce (základ 4 – geometrie k hostiteli): změna obrysu desky
// posune i ohýbanou desku a lamely. Ruční úprava dráhy vazbu zruší (příkazy).
import { boardOutlineEdges } from './board-edges.ts';
import { offsetBulgePath, type BulgePath } from '../geometry/bulge-path.ts';
import type { Cabinet } from './types.ts';

export interface PartPathFollow {
  /** Vodorovný dílec skříně (obrys z A3b nebo obdélník). */
  readonly boardId: string;
  /** První a poslední hrana úseku (index hrany obrysu, cabinet.boardEdges); to < from = přes začátek obrysu. */
  readonly from: number;
  readonly to: number;
  /** Odsazení dovnitř dílce (mm; záporné = ven). */
  readonly offset: number;
}

/** Dráha v půdorysu (lokální x, y skříně) z úseku obrysu dílce; null = dílec chybí nebo není vodorovný. */
export function followPath(c: Cabinet, f: PartPathFollow): BulgePath | null {
  const b = c.boards.find((x) => x.id === f.boardId);
  if (!b || b.orientation !== 'flat') return null;
  const edges = boardOutlineEdges(b);
  const n = edges.length;
  if (!n || f.from < 0 || f.to < 0 || f.from >= n || f.to >= n) return null;
  const count = ((f.to - f.from + n) % n) + 1;
  const list = Array.from({ length: count }, (_, i) => edges[(f.from + i) % n] as (typeof edges)[0]);
  const at = (p: { x: number; y: number }) => ({ x: b.x + p.x, y: b.y + p.y });
  const raw: BulgePath = {
    points: [...list.map((e) => at(e.a)), at((list.at(-1) as (typeof edges)[0]).b)],
    bulges: [...list.map((e) => e.bulge), 0],
    closed: false,
  };
  // Obrys je proti směru hodin: dovnitř = vlevo od směru.
  return offsetBulgePath(raw, f.offset);
}
