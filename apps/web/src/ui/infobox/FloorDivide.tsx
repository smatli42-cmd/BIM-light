// Info box místnosti › Povrchy › Dělit podlahu (D3b, přepínač `d3b`; Revit Split Face na podlaze): tři ikony
// Svisle / Vodorovně / Šikmo zapnou nástroj Dělit podlahu v půdorysu (mezerník směr přepne). Pod nimi panel
// vybraného dílu nebo dělicí čáry podlahy – stejné komponenty jako ve výkresu obkladu.
import type { Room } from '@bim-light/core';
import { flatsOn } from '../../session/elevation-tools.ts';
import type { Session } from '../../session/session.ts';
import { Icon } from '../icons/Icon.tsx';
import type { IconName } from '../icons/paths.ts';
import { DividerProps } from '../room-elevation/DividerProps.tsx';
import { RegionPick } from './CoveringRegionPick.tsx';

type Dir = 'v' | 'h' | 'free';

const BUTTONS: readonly { dir: Dir; icon: IconName; label: string }[] = [
  {
    dir: 'v',
    icon: 'divide-v',
    label: 'Dělit podlahu svisle: klik do dílu = svislá čára přes díl (Shift přes celou podlahu)',
  },
  {
    dir: 'h',
    icon: 'divide-h',
    label: 'Dělit podlahu vodorovně: klik do dílu = vodorovná čára (Shift přes celou podlahu)',
  },
  { dir: 'free', icon: 'divide-free', label: 'Dělit podlahu šikmo: dva body (délka číslem, Tab = úhel)' },
];

/** Zapne nástroj Dělit podlahu v půdorysu ve směru `dir`. */
export function startFloorDivide(s: Session, dir: Dir) {
  s.floorDivideDir = dir;
  s.setTool('floorDivide');
}

export function FloorDivide({ s, r }: { s: Session; r: Room }) {
  if (!flatsOn()) return null;
  const on = s.tool.id === 'floorDivide';
  return (
    <>
      <div
        class="ib-row"
        data-testid="floor-divide"
        title="Rozdělí podlahu na díly s vlastním typem a spárořezem"
      >
        <span class="muted">Dělit podlahu</span>
        {BUTTONS.map((b) => (
          <button
            key={b.dir}
            class={on && s.floorDivideDir === b.dir ? 'active' : ''}
            data-testid={`floor-divide-${b.dir}`}
            title={`${b.label}; mezerník = další směr`}
            onClick={() => startFloorDivide(s, b.dir)}
          >
            <Icon name={b.icon} />
          </button>
        ))}
      </div>
      <RegionPick s={s} r={r} onFree={() => startFloorDivide(s, 'free')} />
      {s.selection.flat?.divider && <DividerProps s={s} r={r} />}
    </>
  );
}
