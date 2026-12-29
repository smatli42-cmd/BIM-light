// Zařízení v rastru kazet (návrh podhledů P9): bod ve středu kazety pod kurzorem, delší kus kryje celé kazety.
import { panelGrid, tileSpot } from '../ceiling/panel-grid.ts';
import { insidePolys } from '../ceiling/segments.ts';
import type { ElectroElement, FixtureBody } from '../electro/types.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { ceilingOver, fixtureOutline, fixtures, type Fixture } from './place.ts';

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

/**
 * Zařízení, které v kazetách už zabírá bod `at` (střed kazety); null = kazeta je volná. Bouraný kus nepřekáží, `except` jsou
 * kusy, které se právě přesouvají.
 */
export function tileTaken(m: Model, of: Of, at: Vec2, except: ReadonlySet<Id> = new Set()): Fixture | null {
  const over = ceilingOver(m, of, at);
  if (!over?.region || !panelGrid(over.s, over.region.levelId)) return null;
  return (
    fixtures(m).find(
      (x) =>
        !except.has(x.el.id) &&
        x.el.storeyId === of.storeyId &&
        (x.el.status === 'demolished') === (of.status === 'demolished') &&
        (x.el.variant.kind === 'main' || of.variant.kind !== 'main') &&
        insidePolys(at, [{ outer: fixtureOutline(x), holes: [] }]),
    ) ?? null
  );
}

/** Proč do kazety další kus nejde. */
export const takenText = (x: Fixture): string =>
  `V téhle kazetě už je ${x.type.name.toLocaleLowerCase('cs')}. Vyberte vedlejší kazetu.`;
