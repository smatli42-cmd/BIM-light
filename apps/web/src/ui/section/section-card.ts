// Karta prvku v okně řezu (jako v půdorysu a ve 3D): když kurzor chvíli stojí nad prvkem, ukáže se stejná
// karta (data z jádra). Vypíná se stejně jako v půdorysu (karty prvků). Pohyb o víc než 4 px ji schová.
// Po Tabu ukazuje hned kandidáta Tabu s pořadím (připomínka uživatele 2026-11-30, pick-cycle.ts).
import { elementInfo, type Id, type Vec2 } from '@bim-light/core';
import type { CycleCard } from '../../session/pick-cycle.ts';
import type { Session } from '../../session/session.ts';
import { HOVER_DELAY_MS } from '../HoverCard.tsx';

export type CardState = { id: Id; at: Vec2; order?: string } | null;

export function cardTimer(
  s: Session,
  hovered: () => Id | null,
  show: (c: CardState) => void,
  tabbed: () => CycleCard | null = () => null,
) {
  let timer = 0;
  let at: Vec2 | null = null;
  let last: Vec2 | null = null;
  let wasTab = false;
  const hide = () => {
    clearTimeout(timer);
    at = null;
    wasTab = false;
    show(null);
  };
  /** Kandidát Tabu: karta hned u kurzoru; true = ukázána. */
  const showTab = (pt: Vec2, buttons: number): boolean => {
    const t = tabbed();
    if (!t || buttons || !s.screen.infoCards || s.menu || !elementInfo(s.model, t.id)) return false;
    clearTimeout(timer);
    at = pt;
    wasTab = true;
    show({ id: t.id, at: pt, order: t.order });
    return true;
  };
  const move = (pt: Vec2, buttons: number) => {
    last = pt;
    if (showTab(pt, buttons)) return;
    if (!wasTab && at && Math.hypot(pt.x - at.x, pt.y - at.y) <= 4) return;
    hide();
    if (buttons || !s.screen.infoCards || s.menu) return;
    at = pt;
    timer = window.setTimeout(() => {
      const id = hovered();
      if (id && elementInfo(s.model, id)) show({ id, at: pt });
    }, HOVER_DELAY_MS);
  };
  /** Po klávese (Tab): karta přepne na kandidáta hned, bez čekání. */
  const sync = () => {
    if (last) showTab(last, 0);
  };
  return { move, hide, sync };
}
