// Skrýt / odkrýt v liště 3D okna (požadavek uživatele 2026-11-28, Revit Skrýt v pohledu – prvky, žárovka
// Zobrazit skryté prvky, Odkrýt prvek): ikona Skrýt skryje vybrané trvale v 3D pohledu (pohled si to
// pamatuje), žárovka ukáže skryté červeně a klik je odkryje, nabídka Skryté = seznam s Odkrýt / Odkrýt vše.
import type { Session } from '../session/session.ts';
import { hiddenLabels, hideInView, unhideInView } from '../session/hidden.ts';
import { selectedElements } from '../session/temporary.ts';
import { BarMenu, type MenuItem } from '../ui/bottom/BarMenu.tsx';
import { IconButton } from '../ui/icons/Icon.tsx';
import { toggleReveal } from './reveal.ts';
import { active3d, view3d } from './state.ts';

/** Seznam skrytých prvků 3D pohledu: Odkrýt jednotlivě, Odkrýt vše. */
function HiddenList({ s }: { s: Session }) {
  const viewId = active3d(s).id;
  const hidden = hiddenLabels(s, viewId);
  if (!hidden.length) return null;
  const items: MenuItem[] = hidden.map((h) => ({
    label: `Odkrýt – ${h.label}`,
    testid: `view3d-unhide-${h.id}`,
    keepOpen: true,
    onPick: () => void unhideInView(s, viewId, [h.id]),
  }));
  const all: MenuItem = {
    label: 'Odkrýt vše',
    testid: 'view3d-unhide-all',
    onPick: () => void unhideInView(s, viewId),
  };
  return (
    <BarMenu
      label={`Skryté: ${hidden.length}`}
      title="Prvky skryté v tomto 3D pohledu"
      testid="view3d-hidden"
      sections={[{ title: 'Skryté v pohledu', items }, { items: [all] }]}
    />
  );
}

export function HideControls({ s }: { s: Session }) {
  const viewId = active3d(s).id;
  return (
    <>
      <IconButton
        icon="hide-element"
        label="Skrýt vybrané v pohledu"
        description="Vybrané prvky se v tomto 3D pohledu skryjí; pohled si to pamatuje. Dočasně: Alt+H."
        testid="view3d-hide"
        disabled={selectedElements(s).length === 0}
        onClick={() => void hideInView(s, viewId)}
      />
      <IconButton
        icon="bulb"
        label="Zobrazit skryté prvky (klik na červený prvek ho odkryje, Esc konec)"
        testid="view3d-reveal"
        pressed={view3d(s).reveal}
        onClick={() => toggleReveal(s)}
      />
      <HiddenList s={s} />
    </>
  );
}
