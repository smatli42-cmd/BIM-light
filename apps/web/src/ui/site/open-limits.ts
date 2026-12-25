// Otevření okna Ochrany a omezení, uložení zjištěného a vložení seznamu na výkres (navrh-situace 6.8).
import type { Id, Model, Sheet } from '@bim-light/core';
import { browserPlatform } from '../../platform/browser.ts';
import { openSheet } from '../../session/section-windows.ts';
import type { Session } from '../../session/session.ts';
import { siteUi } from '../../session/site-ui.ts';
import { todayIn } from '../terrain/open.ts';
import type { Net } from '../terrain/wizard-data.ts';
import { LimitsFinder } from './limits.ts';

export function openLimits(s: Session, net: Net = browserPlatform) {
  const day = todayIn(browserPlatform.now());
  siteUi(s).limits = new LimitsFinder(
    () => s.model,
    net,
    day,
    () => s.changed(),
    ([name, params]) => s.run(name, params).ok,
  );
  s.changed();
}

export function closeLimits(s: Session) {
  siteUi(s).limits?.close();
  siteUi(s).limits = null;
  s.changed();
}

/** Výkresy, na kterých seznam už je. */
export const sheetsWithLimits = (m: Model): Sheet[] =>
  Object.values(m.sheets).filter((x) =>
    x.drawings.some(
      (d) => d.source.kind === 'schedule' && m.schedules[d.source.id]?.source === 'site-limits',
    ),
  );

/** Vloží seznam na výkres (null = nový) a výkres otevře. */
export function placeLimits(s: Session, sheetId: Id | null) {
  let id = sheetId;
  if (!id || !sheetsWithLimits(s.model).some((x) => x.id === id)) {
    const r = s.run('situace.placeLimits', sheetId ? { sheetId } : {});
    if (!r.ok) return;
    id ??= r.created.find((x) => s.model.sheets[x]) ?? null;
  }
  closeLimits(s);
  if (id) openSheet(s, id);
}
