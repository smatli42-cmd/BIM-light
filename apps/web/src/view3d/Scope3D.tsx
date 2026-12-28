// Rozsah 3D pohledu v jedné nabídce (připomínka uživatele 2026-11-30: „záhlaví 3D okna zabírá pět řádků“):
// který 3D pohled, filtr rekonstrukce (fáze) a viditelná podlaží – dřív tři tlačítka v liště, teď jedno
// „Pohled ›“ se třemi sekcemi (jako nabídka pohledu v Arditu). Co je zvolené, ukazuje popisek tlačítka
// a štítek v rohu 3D okna (scopeLabel). Vše jsou příkazy view3d.* (AI, Undo).
import { phaseFilterOf, type Id } from '@bim-light/core';
import type { Session } from '../session/session.ts';
import { BarMenu, type MenuItem, type MenuSection } from '../ui/bottom/BarMenu.tsx';
import { phaseChoice, phaseFilters } from '../ui/bottom/phase.tsx';
import { storeySections, storeysLabel } from './Controls3D.tsx';
import { active3d, pick3d } from './state.ts';

/** Výběr uloženého 3D pohledu a „Nový 3D pohled“ (příkaz view3d.create). */
function viewSections(s: Session): MenuSection[] {
  const cur = active3d(s);
  const items: MenuItem[] = Object.values(s.model.views3d).map((v) => ({
    label: v.name,
    checked: v.id === cur.id,
    testid: `view3d-view-${v.name}`,
    onPick: () => pick3d(s, v.id),
  }));
  const create = () => {
    const r = s.run('view3d.create', { styleId: cur.styleId });
    const id = r.ok ? r.created[0] : undefined;
    if (id) pick3d(s, id);
  };
  return [
    { title: '3D pohled', items },
    { items: [{ label: 'Nový 3D pohled', testid: 'view3d-new', onPick: create }] },
  ];
}

/** Filtr rekonstrukce 3D pohledu (příkaz view3d.setPhaseFilter) – vlastní, jako u každého pohledu v Revitu. */
function phaseSection(s: Session): MenuSection {
  const v = active3d(s);
  const set = (filterId: Id | null) => s.run('view3d.setPhaseFilter', { viewId: v.id, filterId });
  const { current, pick } = phaseChoice(s.model, v, set);
  const items: MenuItem[] = [
    ...phaseFilters(s.model).map((f) => ({
      label: f.label,
      checked: f.id === current,
      testid: `view3d-phase-${f.label}`,
      onPick: () => pick(f.id),
    })),
    { label: 'Vše', checked: current === null, testid: 'view3d-phase-Vše', onPick: () => pick(null) },
  ];
  return { title: 'Fáze (filtr rekonstrukce)', items };
}

export const phaseLabel = (s: Session): string =>
  phaseFilters(s.model).find((f) => f.id === phaseFilterOf(s.model.display, active3d(s)))?.label ??
  'Všechny fáze';

/** Souhrn rozsahu: „3D · Bourací práce · 1.NP“. */
export const scopeLabel = (s: Session): string =>
  [active3d(s).name, phaseLabel(s), storeysLabel(s)].join(' · ');

export function Scope3DMenu({ s }: { s: Session }) {
  return (
    <BarMenu
      icon="cube"
      label={scopeLabel(s)}
      title={`3D pohled, fáze a podlaží\n${scopeLabel(s)}`}
      testid="view3d-scope"
      sections={[...viewSections(s), phaseSection(s), ...storeySections(s)]}
    />
  );
}
