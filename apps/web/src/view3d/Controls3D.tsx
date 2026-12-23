// Rozsah 3D okna (koncepce rozhraní, část 2 E): výběr podlaží (jako Filter and Cut Elements in 3D
// v Archicadu) a ořezový kvádr (Section Box v Revitu). Obojí je nastavení 3D pohledu v modelu (příkazy
// view3d.setStoreys, view3d.setSectionBox) – jde přes AI i Undo.
import { storeysOf, type Id } from '@bim-light/core';
import type { Session } from '../session/session.ts';
import type { MenuItem, MenuSection } from '../ui/bottom/BarMenu.tsx';
import { type Box3D, type Solid, solidsBounds } from '@bim-light/core/solids-3d';
import { flag } from '../flags.ts';
import { active3d, isFoundationOnly, setBox3D, setFoundationOnly, setStoreys3D } from './state.ts';

/** Okraj kvádru kolem obsahu při zapnutí (mm), aby řez nebyl hned v líci. */
const MARGIN = 300;

const grow = (b: Box3D, d: number): Box3D => ({
  min: { x: b.min.x - d, y: b.min.y - d, z: b.min.z - d },
  max: { x: b.max.x + d, y: b.max.y + d, z: b.max.z + d },
});

/** Podlaží budovy aktivního podlaží, nejvyšší nahoře (jako v Archicadu). */
function storeyList(s: Session) {
  const b = s.model.storeys[s.storeyId]?.buildingId ?? '';
  return storeysOf(s.model, b).reverse();
}

export function storeysLabel(s: Session): string {
  if (isFoundationOnly(s)) return 'Základy';
  const cur = active3d(s).storeyIds;
  if (!cur) return 'Všechna podlaží';
  if (cur.length === 1) return s.model.storeys[cur[0] as Id]?.name ?? '1 podlaží';
  return `${cur.length} podlaží`;
}

/** Sekce nabídky podlaží: rychlé volby a zaškrtávání jednotlivých podlaží. */
export function storeySections(s: Session): MenuSection[] {
  const list = storeyList(s);
  const cur = active3d(s).storeyIds;
  const shown = new Set(cur ?? list.map((x) => x.id));
  const active = list.find((x) => x.id === s.storeyId);
  const below = active ? list.filter((x) => x.elevation <= active.elevation).map((x) => x.id) : [];
  const toggle = (id: Id) => {
    const next = shown.has(id) ? [...shown].filter((x) => x !== id) : [...shown, id];
    if (next.length) setStoreys3D(s, next);
  };
  const quick: MenuItem[] = [
    {
      label: 'Všechna podlaží',
      checked: !cur && !isFoundationOnly(s),
      testid: 'view3d-storeys-all',
      onPick: () => setStoreys3D(s, null),
    },
    { label: 'Jen aktivní', testid: 'view3d-storeys-active', onPick: () => setStoreys3D(s, [s.storeyId]) },
    { label: 'Aktivní a níž', testid: 'view3d-storeys-below', onPick: () => setStoreys3D(s, below) },
  ];
  const items: MenuItem[] = list.map((x) => ({
    label: x.name,
    checked: shown.has(x.id),
    keepOpen: true,
    testid: `view3d-storey-${x.name}`,
    onPick: () => toggle(x.id),
  }));
  const has = flag('zaklady') && Object.keys(s.model.footings).length > 0;
  const only = isFoundationOnly(s);
  const foundation: MenuItem = {
    label: 'Jen základy',
    checked: only,
    testid: 'view3d-foundation',
    onPick: () => setFoundationOnly(s, !only),
  };
  return [{ title: 'Podlaží ve 3D', items: has ? [...quick, foundation] : quick }, { items }];
}

/** Zapne / vypne ořezový kvádr: kolem výběru (jako BX v Revitu), bez výběru kolem celého obsahu. */
export function SectionBoxButton({ s, solids }: { s: Session; solids: readonly Solid[] }) {
  const on = !!active3d(s).sectionBox;
  const toggle = () => {
    if (on) return setBox3D(s, null);
    const sel = new Set([
      ...s.selection.walls,
      ...s.selection.slabs,
      ...s.selection.roofs,
      ...s.selection.beams,
    ]);
    const picked = solids.filter((x) => sel.has(x.elementId));
    const b = solidsBounds(picked.length ? picked : solids);
    if (b) setBox3D(s, grow(b, MARGIN));
  };
  return (
    <button
      class={on ? 'tb3-text active' : 'tb3-text'}
      data-testid="view3d-box"
      aria-pressed={on}
      title={on ? 'Vypnout ořezový kvádr' : 'Ořez – kvádr kolem výběru, jinak kolem všeho; úchyty se táhnou'}
      onClick={toggle}
    >
      Ořez
    </button>
  );
}
