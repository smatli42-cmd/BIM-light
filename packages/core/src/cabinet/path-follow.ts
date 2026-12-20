// Dráha podle obrysu dílce (atyp A3d, navrh-atyp-a3d kap. 2, Rozhodl Code 7): úsek obrysu vodorovného dílce
// (hrany from…to, po obrysu proti směru hodin) odsazený dovnitř o `offset` – např. čelo pultu 25 mm za hranou
// pracovní desky. Dráha se počítá živě z dílce (základ 4 – geometrie k hostiteli): změna obrysu desky
// posune i ohýbanou desku a lamely. Ruční úprava dráhy vazbu zruší (příkazy).
import { boardOutlineEdges } from './board-edges.ts';
import { bulgeSubPath, offsetBulgePath, pathSegs, type BulgePath } from '../geometry/bulge-path.ts';
import type { Cabinet } from './types.ts';

export interface PartPathFollow {
  /** Vodorovný dílec skříně (obrys z A3b nebo obdélník). */
  readonly boardId: string;
  /** První a poslední hrana úseku (index hrany obrysu, cabinet.boardEdges); to < from = přes začátek obrysu. */
  readonly from: number;
  readonly to: number;
  /** Odsazení dovnitř dílce (mm; záporné = ven). */
  readonly offset: number;
  /**
   * Začátek / konec uvnitř hrany (fronta-nalezu-2 PK2-4): fromAt = poměr délky hrany `from`, kde dráha začne
   * (výchozí 0), toAt = poměr hrany `to`, kde skončí (výchozí 1); fromLength / toLength totéž v mm od začátku
   * hrany a mají přednost před poměrem.
   */
  readonly fromAt?: number;
  readonly toAt?: number;
  readonly fromLength?: number;
  readonly toLength?: number;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** Úsek dráhy z hran zkrácený podle začátku a konce uvnitř krajních hran. */
function trimmed(raw: BulgePath, f: PartPathFollow): BulgePath {
  if (
    f.fromAt === undefined &&
    f.toAt === undefined &&
    f.fromLength === undefined &&
    f.toLength === undefined
  )
    return raw;
  const segs = pathSegs(raw);
  const first = segs[0]?.length ?? 0;
  const lastSeg = segs.at(-1)?.length ?? 0;
  const before = segs.slice(0, -1).reduce((s, x) => s + x.length, 0);
  const s0 =
    f.fromLength !== undefined ? Math.min(first, Math.max(0, f.fromLength)) : clamp01(f.fromAt ?? 0) * first;
  const e =
    f.toLength !== undefined ? Math.min(lastSeg, Math.max(0, f.toLength)) : clamp01(f.toAt ?? 1) * lastSeg;
  return bulgeSubPath(raw, s0, before + e);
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
  const cut = trimmed(raw, f);
  if (cut.points.length < 2) return null;
  return offsetBulgePath(cut, f.offset);
}
