// Otevřený pohled v seznamech Obsahu: klíč řádku toho, co ukazuje aktivní okno, a jeho název do patičky.
import type { Session } from '../../session/session.ts';
import { currentTab, type ViewTab } from '../../session/tabs.ts';
import { active3d, is3DFocused } from '../../view3d/state.ts';
import { tabLabel } from '../layout/WindowTabs.tsx';
import { itemKey } from './types.ts';

function shownTab(s: Session): ViewTab {
  if (is3DFocused(s)) return { kind: '3d', id: active3d(s).id };
  const w = s.windows[s.active];
  return w ? currentTab(s, w) : { kind: 'plan', id: s.view.id };
}

export interface OpenItem {
  /** Klíč řádku (types.ts › itemKey); editory a pasy řádek nemají. */
  readonly key: string;
  readonly name: string;
  readonly sheet: boolean;
}

export function openItem(s: Session): OpenItem {
  const t = shownTab(s);
  const name = tabLabel(s, t);
  if (t.kind === '3d') return { key: itemKey('view3d', t.id), name, sheet: false };
  if (t.kind === 'plan' || t.kind === 'site') {
    const v = s.model.views[t.id];
    if (v && !v.saved) return { key: itemKey('storey', v.storeyId), name: `Půdorys ${name}`, sheet: false };
    return { key: itemKey('view', t.id), name, sheet: false };
  }
  return { key: itemKey(t.kind, t.id), name, sheet: t.kind === 'sheet' };
}
