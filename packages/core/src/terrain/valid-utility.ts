// Kontrola přípojky (navrh-situace kap. 7, S3): stejná pro příkaz i pro načtený soubor.
import { insideCz, OUTSIDE } from './cuzk/heights.ts';
import { NETWORK_LAYERS, UTILITY_PURPOSES, type JtskPoint } from './types.ts';
import { isPoint, isRec } from './valid-shape.ts';

const MAX_POINTS = 500;
/** Nejmenší vzdálenost sousedních bodů (m). */
const MIN_STEP = 0.01;

const inRange = (v: unknown, min: number, max: number) =>
  v === undefined || (typeof v === 'number' && v >= min && v <= max);

/** První problém česky, null = v pořádku. */
export function utilityProblem(u: unknown): string | null {
  if (!isRec(u) || typeof u['id'] !== 'string') return 'přípojka nemá id';
  if (!(NETWORK_LAYERS as readonly unknown[]).includes(u['kind'])) return 'neznámý druh vedení';
  if (!(UTILITY_PURPOSES as readonly unknown[]).includes(u['purpose'])) return 'neznámý účel vedení';
  const pts = u['points'];
  if (!Array.isArray(pts) || pts.length < 2 || pts.length > MAX_POINTS || !pts.every(isPoint))
    return `trasa musí mít 2 až ${MAX_POINTS} bodů`;
  const list = pts as readonly JtskPoint[];
  if (!list.every(([e, n]) => insideCz(e, n))) return OUTSIDE;
  const near = (p: JtskPoint, i: number) => {
    const q = list[i - 1];
    return !!q && Math.hypot(p[0] - q[0], p[1] - q[1]) < MIN_STEP;
  };
  if (list.some(near)) return 'dva body trasy leží na sobě';
  if (!inRange(u['dn'], 1, 5000)) return 'průměr musí být 1 až 5000 mm';
  if (!inRange(u['depth'], 0, 50)) return 'hloubka musí být 0 až 50 m';
  if (!inRange(u['zone'], 0, 100)) return 'pásmo musí být 0 až 100 m';
  return u['zoneKey'] === undefined || typeof u['zoneKey'] === 'string' ? null : 'chybný druh pásma';
}
