// Zemnicí pásek a izolace základu v typu pasu (docs/maketa-zaklady.md, E1 a R1; návrh kap. 4 a 6).
import type { EarthStrip, FootingCoverLayer, FootingType, Id } from '@bim-light/core';
import { Btn, Pick, Row } from '../../field-picture/parts.tsx';
import { coverKey, EARTH } from '../../footing-picture/index.ts';
import { Icon } from '../../icons/Icon.tsx';
import { MaterialSelect, Note } from '../layer-types/controls.tsx';
import { Check } from '../shell/inputs.tsx';
import { Num, NumBox } from '../shell/num.tsx';
import type { P } from './PartList.tsx';

/** Průřezy pásku, které se do základů dávají. */
const STRIPS = ['30 × 4', '30 × 3,5', '40 × 4', '40 × 5'] as const;
const sizeOf = (e: EarthStrip) => `${e.width} × ${String(e.thickness).replace('.', ',')}`;

const earthUpdate = (size: string): Partial<EarthStrip> => {
  const [width, thickness] = size.split(' × ').map((x) => Number(x.replace(',', '.')));
  return { width: width ?? 30, thickness: thickness ?? 4 };
};

export function EarthRows({ c, t }: P) {
  const e = t.earthStrip;
  const sizes = [...new Set([...(e ? [sizeOf(e)] : []), ...STRIPS])];
  return (
    <>
      <Check
        testid="footing-type-earth"
        label="Pásek v pasu"
        k={EARTH}
        v="re"
        on={!!e}
        onSet={(on) => void c.update({ earthStrip: on ? {} : null })}
      />
      {e && (
        <>
          <Row label="Rozměr" k={EARTH} v="re">
            <Pick
              testid="footing-type-earth-size"
              value={sizeOf(e)}
              options={sizes.map((x) => [x, `${e.name} ${x}`] as const)}
              onPick={(x) => void c.update({ earthStrip: earthUpdate(x) })}
            />
          </Row>
          <Num c={c} id="footing-type-earth-cover" />
        </>
      )}
      <Note>Pásek je jen v kresbě a ve výkazu délek. Návrh patří do projektu elektro.</Note>
    </>
  );
}

type Layer = Omit<FootingCoverLayer, 'id'> & { readonly id?: Id };
const coverOf = (t: FootingType): readonly Layer[] => t.cover ?? [];

export function CoverRows({ c, t }: P) {
  const list = coverOf(t);
  const put = (cover: readonly Layer[]) => void c.update({ cover: cover.length ? cover : null });
  const add = () => {
    const all = Object.values(c.m.materials);
    const used = new Set(list.map((l) => l.materialId));
    const free = all.filter((x) => x.category === 'Izolace' && !used.has(x.id));
    const next = free.find((x) => x.name.includes('XPS')) ?? free[0] ?? all[0];
    if (next) put([...list, { materialId: next.id, thickness: 100 }]);
  };
  return (
    <>
      {list.map((l, i) => (
        <div key={l.id} class="ft-cover" data-k={coverKey(i)} data-v="re" data-testid="footing-cover">
          <MaterialSelect
            s={c.s}
            testid={`footing-cover-${i + 1}-material`}
            label={`materiál izolace ${i + 1}`}
            value={l.materialId}
            onPick={(materialId) => put(list.map((x, n) => (n === i ? { ...x, materialId } : x)))}
          />
          <NumBox c={c} id={`footing-cover-${i + 1}`} />
          <Btn
            testid={`footing-cover-${i + 1}-remove`}
            title="Smazat vrstvu izolace"
            onClick={() => put(list.filter((_, n) => n !== i))}
          >
            <Icon name="trash" size={14} />
          </Btn>
        </div>
      ))}
      <Btn testid="footing-cover-add" title="Přidá vrstvu na vnější stranu" onClick={add}>
        <Icon name="tpl-plus" size={15} />
        Přidat vrstvu
      </Btn>
      <Note>
        Vrstvy od zdiva ven, od pasu po spodek stěny, kde navazuje sokl. Mají ji jen pasy pod vnějšími
        stěnami, jinak ji zapne info box pasu.
      </Note>
    </>
  );
}
