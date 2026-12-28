// Svítidla a hlásiče vložené dřív v elektru: která podhled může převzít, aby se nekreslila podruhé.
import { insidePolys } from '../ceiling/segments.ts';
import type { CeilingSolved } from '../ceiling/solve.ts';
import type { ElectroElement } from '../electro/types.ts';
import type { Model } from '../model/types.ts';

/** Stropní prvky elektra pod podhledem, které se ho ještě nedrží. */
export const adoptable = (m: Model, s: CeilingSolved): ElectroElement[] =>
  Object.values(m.electroElements).filter(
    (el) =>
      !el.inCeiling &&
      el.host.kind === 'free' &&
      el.storeyId === s.ceiling.storeyId &&
      el.variant.kind === 'main' &&
      (el.status === 'demolished') === (s.ceiling.status === 'demolished') &&
      el.height === undefined &&
      m.electroTypes[el.typeId]?.mount === 'ceiling' &&
      insidePolys(el.host.point, s.plan),
  );
