// Tělesa zařízení v podhledu (podhledy P7) ze společného výpočtu pro řez i 3D: viditelná část pod deskou, zapuštěná část
// nad ní, u závěsného stínidlo, lanko a krytka.
import type { Vec2 } from '../geometry/index.ts';
import { ring, type Fixture, type FixturePlace } from './place.ts';

export interface FixturePart {
  readonly role: 'body' | 'light' | 'housing' | 'cord';
  readonly outline: readonly Vec2[];
  /** Výšky nad ±0,000 (mm). */
  readonly z0: number;
  readonly z1: number;
}

/** Barvy částí; svítící sklo má stejný tón jako LED pásek podhledu. */
export const FIXTURE_COLORS: Readonly<Record<FixturePart['role'], string>> = {
  body: '#f1f1ee',
  light: '#ffe9bd',
  housing: '#b9bdc1',
  cord: '#4a4d52',
};

/** Lanko a krytka závěsného svítidla, spára kolem revizních dvířek (mm). */
const [CORD, CANOPY, CANOPY_H, GAP] = [8, 100, 25, 2] as const;

export function fixtureParts(
  { body: b, at, ex }: Fixture,
  { level: z }: Pick<FixturePlace, 'level'>,
): FixturePart[] {
  const role = b.light ? 'light' : 'body';
  const own = (by = 0) => ring(b, at, ex, by);
  const part = (r: FixturePart['role'], outline: readonly Vec2[], z0: number, z1: number): FixturePart[] =>
    z1 - z0 > 0.1 ? [{ role: r, outline, z0, z1 }] : [];
  if (b.hang !== undefined) {
    const low = z - b.hang;
    const top = Math.min(z, low + b.height);
    const thin = ring({ width: CORD, depth: CORD }, at, ex);
    const cover = ring({ round: true, width: CANOPY, depth: CANOPY }, at, ex);
    const canopy = Math.max(top, z - CANOPY_H);
    return [
      ...part(role, own(), low, top),
      ...part('cord', thin, top, canopy),
      ...part('body', cover, canopy, z),
    ];
  }
  return [
    ...part(role, own(), z - b.height, z),
    ...(b.rim === undefined ? [] : part('housing', own(b.rim + GAP), z, z + (b.recess ?? 0))),
  ];
}
