// Nápověda ve stavovém řádku a tracker u kurzoru pro nástroje 2D kresby (koncepce rozhraní: krátce, česky).
import type { Vec2 } from '@bim-light/core';
import type { DraftDefaults } from '../../../session/draft-defaults.ts';
import type { TypedInput } from '../../../session/ui-state.ts';
import type { TrackerField } from '../../types.ts';
import type { Segment } from '../wall-segment.ts';
import type { DraftToolKind } from './draft-kinds.ts';

const SNAP = ' Přichytává se ke koncům, středům a průsečíkům (C střídá, Alt vypne).';

function chainHint(kind: DraftToolKind, n: number, seg: Segment, through: boolean): string {
  if (!n) return `Klikni první bod ${kind === 'hatch' ? 'obrysu šrafy' : 'řetězové čáry'}.${SNAP}`;
  if (seg === 'arc')
    return through ? 'Klikni konec oblouku.' : 'Klikni bod na oblouku, pak konec. M = druh úseku.';
  if (seg === 'tangent') return 'Klikni konec tečného oblouku. M = druh úseku.';
  const end =
    kind === 'hatch' ? 'Enter / dvojklik obrys uzavře' : 'Enter / dvojklik dokončí, klik na první bod uzavře';
  return `Klikni další bod nebo napiš délku (Tab = úhel). ${end}; Backspace ubere bod.`;
}

export function draftHint(
  kind: DraftToolKind,
  d: DraftDefaults,
  n: number,
  seg: Segment,
  through: boolean,
): string {
  if (kind === 'polyline' || (kind === 'hatch' && d.hatch === 'polygon'))
    return chainHint(kind, n, seg, through);
  if (kind === 'line')
    return n ? 'Klikni konec čáry nebo napiš délku (Tab = úhel) a Enter.' : `Klikni začátek čáry.${SNAP}`;
  if (kind === 'circle' && d.circle === 'center')
    return n ? 'Klikni bod na kružnici nebo napiš poloměr a Enter.' : `Klikni střed kružnice.${SNAP}`;
  if (kind === 'circle')
    return ['Klikni první bod kružnice.', 'Klikni druhý bod.', 'Klikni třetí bod.'][n] ?? '';
  if (kind === 'arc' && d.arc === 'center')
    return (
      [
        'Klikni střed oblouku.',
        'Klikni začátek oblouku (poloměr) nebo napiš poloměr.',
        'Klikni konec oblouku (proti směru hodin).',
      ][n] ?? ''
    );
  if (kind === 'arc')
    return ['Klikni začátek oblouku.', 'Klikni bod na oblouku.', 'Klikni konec oblouku.'][n] ?? '';
  const rotated = (kind === 'rect' ? d.rect : d.hatch) === 'rotated';
  if (rotated)
    return (
      [
        'Klikni první roh základny.',
        'Klikni druhý roh základny nebo napiš délku (Tab = úhel) a Enter.',
        'Klikni výšku obdélníku nebo ji napiš a Enter.',
      ][n] ?? ''
    );
  return n
    ? 'Klikni protější roh nebo napiš šířku (Tab = hloubka) a Enter.'
    : `Klikni první roh obdélníku.${SNAP}`;
}

/** Tracker úsečkového kroku: délka (u kružnice a oblouku středem poloměr) a úhel, napsaná čísla s kurzorem. */
export function draftTracker(a: Vec2, q: Vec2, t: TypedInput, round: boolean, fine = false): TrackerField[] {
  const k = fine ? 10 : 1;
  const len = String(Math.round(Math.hypot(q.x - a.x, q.y - a.y) * k) / k).replace('.', ',');
  const deg = Math.round(((Math.atan2(q.y - a.y, q.x - a.x) * 180) / Math.PI) * 10) / 10;
  return [
    {
      label: round ? 'Poloměr' : 'Délka',
      value: t.len !== '' ? `${t.len}▏` : len,
      active: t.field === 'len',
    },
    {
      label: 'Úhel',
      value: t.ang !== '' ? `${t.ang}▏` : `${String(deg).replace('.', ',')}°`,
      active: t.field === 'ang',
    },
  ];
}
