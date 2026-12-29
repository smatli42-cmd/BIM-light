// Zařízení v rastru kazet (návrh podhledů P9): bod ve středu kazety pod kurzorem, delší kus kryje celé kazety.
import { panelGrid, tileSpot } from '../ceiling/panel-grid.ts';
import type { ElectroElement, FixtureBody } from '../electro/types.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { ceilingOver, type Fixture } from './place.ts';

type Of = Pick<ElectroElement, 'storeyId' | 'status' | 'variant'>;

/** Střed kazety nad bodem; null = nad bodem kazety nejsou. `along` = směr délky kusu. */
export function tileCenter(
  m: Model,
  of: Of,
  p: Vec2,
  size: Pick<FixtureBody, 'width' | 'depth'>,
  along: Vec2,
): Vec2 | null {
  const over = ceilingOver(m, of, p);
  const grid = over?.region && panelGrid(over.s, over.region.levelId);
  return grid ? tileSpot(grid, p, [size.width, size.depth], along) : null;
}

/** Střed kazety, ve které zařízení je; null = v kazetách neleží. */
export const fixtureTile = (m: Model, x: Fixture): Vec2 | null => tileCenter(m, x.el, x.at, x.body, x.ex);
