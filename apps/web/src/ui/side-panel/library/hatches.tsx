// Dlaždice Šrafy: knihovna šraf v pořadí Arditu se vzorkem, dole barva náhledu. Šrafa se tu jen prohlíží, vybírá se
// u materiálu a povrchu (jako dnešní panel Šrafy).
import { HATCH_LIBRARY, mixColor } from '@bim-light/core';
import type { Session } from '../../../session/session.ts';
import { HatchSwatch } from '../../HatchSwatch.tsx';
import { hatchSize } from '../../materials/hatch-size.ts';
import { found } from '../../type-editor/shell/keys.ts';
import type { LibKind } from './types.ts';

const BLACK = '#000000';
/** Barva náhledu je jen pro prohlížení, nikam se neukládá. */
const colors = new WeakMap<Session, string>();
const colorOf = (s: Session) => colors.get(s) ?? BLACK;

export const HATCHES_KIND: LibKind = {
  id: 'hatches',
  name: 'Šrafy',
  icon: 'hatches',
  testid: 'tab-hatches',
  rows: ({ s }, query) => {
    const color = colorOf(s);
    const fill = color === BLACK ? '#ffffff' : mixColor(color, 255, 0.65);
    return HATCH_LIBRARY.filter((h) => found(h.name, query)).map((h) => ({
      id: h.id,
      testid: 'hatch-item',
      // Číslo podle Arditu, stejné jako ve výběru šrafy u materiálu.
      name: `${h.order}. ${h.name}`,
      note: h.units === 'model' ? hatchSize(h) : '',
      title: `${h.order}. ${h.name}${h.variantOf ? ` · varianta: ${h.variantOf}` : ''}`,
      swatch: () => <HatchSwatch hatch={h} lines={color} fill={fill} size={48} />,
    }));
  },
  foot: ({ s }) => (
    <label class="sd-color">
      Barva náhledu
      <input
        type="color"
        value={colorOf(s)}
        data-testid="hatch-color"
        onInput={(e) => {
          colors.set(s, e.currentTarget.value);
          s.changed();
        }}
      />
    </label>
  ),
};
