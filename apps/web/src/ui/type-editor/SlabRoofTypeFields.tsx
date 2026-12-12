// Typ desky ploché střechy (STAV-plocha-strecha P2, přepínač `atika`): vytažení hydroizolace po líci atiky
// nad povrch střechy a příznak Pochozí (kontrola atiky / zábradlí 1000). Jen příkaz slabType.update (jako AI).
import { DEFAULT_UPTURN, type SlabType } from '@bim-light/core';
import { flag } from '../../flags.ts';
import type { Session } from '../../session/session.ts';
import { NumberInput } from '../NumberInput.tsx';

export function SlabRoofTypeFields({ s, type }: { s: Session; type: SlabType }) {
  if (type.slabFunction !== 'roof' || !flag('atika')) return null;
  const update = (p: Record<string, unknown>) => s.run('slabType.update', { typeId: type.id, ...p });
  return (
    <>
      <label title="Hydroizolace se u atiky vytáhne po jejím líci do této výšky nad povrch střechy (aspoň 150 mm).">
        Vytažení hydroizolace (mm)
        <NumberInput
          testid="slab-type-upturn"
          value={type.upturn ?? DEFAULT_UPTURN}
          onSet={(v) => update({ upturn: v })}
        />
      </label>
      <label class="check" title="Pochozí střecha (terasa): atika nebo zábradlí aspoň 1000 mm nad povrchem.">
        <input
          type="checkbox"
          data-testid="slab-type-walkable"
          checked={type.walkable === true}
          onChange={(e) => update({ walkable: e.currentTarget.checked })}
        />
        Pochozí
      </label>
    </>
  );
}
