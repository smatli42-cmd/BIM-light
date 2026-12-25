// Rozhodnutí uživatele o bodech zaměření: stejné pro okno i příkazy. Rozhodnutý bod má `checked` a zůstane i při
// Načíst znovu (carry.ts).
import type { SurveyPoint } from '../survey-types.ts';

const plain = ({ issue: _i, state: _s, low: _l, ...p }: SurveyPoint): SurveyPoint => p;

/** Výška bodu; jedna z výšek v souboru zůstane „ze souboru“, jiná je zapsaná ručně. */
export function withHeight(p: SurveyPoint, z: number): SurveyPoint {
  const own = p.z !== null && Math.abs(p.z - z) < 0.0005;
  const other = p.other !== undefined && Math.abs(p.other.z - z) < 0.0005;
  return { ...plain(p), z, checked: true, ...(!own && !other && { from: 'manual' as const }) };
}

/** Platí obě výšky bodu: vyšší je hlava zídky, nižší pata. */
export function headAndFoot(p: SurveyPoint): SurveyPoint {
  if (p.z === null || !p.other) return p;
  const [low, z] = [Math.min(p.z, p.other.z), Math.max(p.z, p.other.z)];
  return { ...plain(p), z, low, checked: true };
}

/** Bod platí, jak je; bez výšky potvrdit nejde. */
export const accepted = (p: SurveyPoint): SurveyPoint => (p.z === null ? p : { ...plain(p), checked: true });

export const excluded = (p: SurveyPoint): SurveyPoint => ({ ...p, state: 'excluded', checked: true });

/** Vrátí vyřazený bod do hry: s výškou do terénu, bez výšky mezi nevyřešené. */
export function restored(p: SurveyPoint): SurveyPoint {
  if (p.state !== 'excluded') return p;
  const { checked: _c, state: _s, ...rest } = p;
  return p.z === null || p.issue ? { ...rest, issue: p.issue ?? 'missing', state: 'waiting' } : rest;
}

export const changePoints = (
  points: readonly SurveyPoint[],
  at: readonly number[],
  f: (p: SurveyPoint) => SurveyPoint,
): SurveyPoint[] => {
  const set = new Set(at);
  return points.map((p, i) => (set.has(i) ? f(p) : p));
};

export const waiting = (points: readonly SurveyPoint[]) =>
  points.flatMap((p, index) => (p.state === 'waiting' ? [{ ...p, index }] : []));
