// Kontrola modelu: kóty 2D s přepsaným textem (standard ručního kreslení 2.21) – text nesouhlasí s rozměrem
// automaticky, proto se hlásí; panel Kontrola nabídne vrátit skutečnou hodnotu (draft.setDimText text null).
import { dimLayout, dimText, dimValue } from '../drafting/dim2d.ts';
import { liveDimPoints } from '../drafting/dim2d-live.ts';
import type { Model } from '../model/types.ts';
import type { Id } from '../ids/index.ts';
import type { CheckIssue } from './walls.ts';

export function checkDimTexts(m: Model, storeyId?: Id): CheckIssue[] {
  return Object.values(m.drafts).flatMap((d) => {
    const s = d.shape;
    if (s.kind !== 'dim' || !s.text) return [];
    if (storeyId && !(d.owner.kind === 'storey' && d.owner.storeyId === storeyId)) return [];
    const pts = liveDimPoints(m, d, s);
    const real = dimText(s.dim, dimValue(s.dim, pts));
    const at = dimLayout(s.dim, pts)?.textAt ?? pts[pts.length - 1] ?? { x: 0, y: 0 };
    const message = `Kóta s přepsaným textem „${dimText(s.dim, dimValue(s.dim, pts), s.text)}“ (skutečně ${real})`;
    return [{ kind: 'dimText' as const, wallIds: [], draftIds: [d.id], at, message }];
  });
}
