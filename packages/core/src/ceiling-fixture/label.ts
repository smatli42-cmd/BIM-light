// Název zařízení s rozměrem do výpisu a panelu: „Bodovka Ø 90“, „Výústka 1 200 × 100“.
import type { Fixture } from './place.ts';

const mm = (v: number) =>
  Math.round(v)
    .toString()
    .replace(/\B(?=(\d{3})+$)/g, '\u00a0');

export const fixtureLabel = ({ type, body }: Pick<Fixture, 'type' | 'body'>): string =>
  `${type.name} ${body.round ? `Ø ${mm(body.width)}` : `${mm(body.width)} × ${mm(body.depth)}`}`;
