// Kontrola zaměření z příkazu, od AI i ze souboru projektu: české znění prvního problému, null = v pořádku.
import { insideCz, OUTSIDE } from '../cuzk/heights.ts';
import { finite, isDay, isRec } from '../valid-shape.ts';
import { HEIGHT_FROMS, LAYER_ROLES, POINT_ISSUES } from '../survey-types.ts';
import { MAX_SURVEY_POINTS } from './points.ts';

const has = (list: readonly unknown[], v: unknown) => list.includes(v);
/** Rozumné nadmořské výšky v ČR (m). */
export const saneHeight = (z: number) => z >= 50 && z <= 1700;

function pointProblem(p: unknown): string | null {
  if (!isRec(p) || typeof p['no'] !== 'string' || !finite(p['e'], p['n']))
    return 'bod zaměření má chybná data';
  const name = p['no'] || 'bez čísla';
  if (!insideCz(p['e'] as number, p['n'] as number)) return `bod ${name}: ${OUTSIDE}`;
  if (p['z'] !== null && !finite(p['z'])) return `bod ${name} má chybnou výšku`;
  if (p['z'] !== null && !p['state'] && !saneHeight(p['z'] as number))
    return `bod ${name}: výška musí být mezi 50 a 1700 m n. m.`;
  if (!has(HEIGHT_FROMS, p['from'])) return `bod ${name} nemá původ výšky`;
  if (!has([undefined, 'waiting', 'excluded'], p['state']) || !has([undefined, ...POINT_ISSUES], p['issue']))
    return `bod ${name} má neznámý stav`;
  const at = p['textAt'];
  if (at !== undefined && !(Array.isArray(at) && at.length === 2 && finite(...(at as unknown[]))))
    return `bod ${name} má chybné místo textu`;
  if (
    p['low'] !== undefined &&
    !(finite(p['low']) && p['z'] !== null && (p['low'] as number) <= (p['z'] as number))
  )
    return `bod ${name}: pata zídky musí být níž než hlava`;
  const other = p['other'];
  if (other !== undefined && (!isRec(other) || !finite(other['z'])))
    return `bod ${name} má chybnou druhou výšku`;
  return null;
}

/** Význam hladin DXF: jen známé hodnoty. */
export const layersProblem = (v: unknown): string | null =>
  v === undefined || (isRec(v) && Object.values(v).every((r) => has(LAYER_ROLES, r)))
    ? null
    : `layers: povoleno ${LAYER_ROLES.join(' / ')}`;

export function pointsProblem(s: Record<string, unknown>): string | null {
  const points = s['points'];
  if (!Array.isArray(points) || !points.length) return 'zaměření nemá žádný bod';
  if (points.length > MAX_SURVEY_POINTS) return `zaměření má víc než ${MAX_SURVEY_POINTS} bodů`;
  if (!isDay(s['fetched'])) return 'den vložení musí být RRRR-MM-DD';
  if (typeof s['file'] !== 'string') return 'zaměření nemá jméno souboru';
  if (!isRec(s['reading']) || !has(['txt', 'dxf'], s['reading']['format'])) return 'neznámý způsob čtení';
  const wrong = layersProblem(s['reading']['layers']);
  if (wrong) return wrong;
  if (s['shiftZ'] !== undefined && !finite(s['shiftZ'])) return 'chybný posun výšek';
  for (const p of points as unknown[]) {
    const problem = pointProblem(p);
    if (problem) return problem;
  }
  return null;
}
