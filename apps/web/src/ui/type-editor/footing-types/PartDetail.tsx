// Podrobnosti vybrané části pasu (docs/maketa-zaklady.md, E1): tvar, šířka podle stěny s přesahy nebo pevná, název
// a jestli je část ztracené bednění.
import type { FootingPart, FootingProfile, FootingType } from '@bim-light/core';
import { Row, Seg, Value } from '../../field-picture/parts.tsx';
import { overKey, SHAPE_TILES, stepKey, uprightKey, widthKey } from '../../footing-picture/index.ts';
import type { MemberCtx } from '../member-types/ctx.ts';
import { Check, TextField, Tiles, type Tile } from '../shell/inputs.tsx';
import { Num, NumBox } from '../shell/num.tsx';
import { partField } from './footing-fields.ts';
import { patched, reshaped, switchedWidth, type PartPatch } from './parts-edit.ts';

interface D {
  readonly c: MemberCtx;
  readonly t: FootingType;
  readonly p: FootingPart;
  readonly i: number;
}

const SHAPES: readonly Tile[] = [
  ['rect', 'obdélník', SHAPE_TILES.rect],
  ['step', 'stupňovitý', SHAPE_TILES.step],
  ['taper', 'zkosený', SHAPE_TILES.taper],
];

/** Přesahy vlevo a vpravo v jednom řádku a nejmenší šířka; `top` = název šířky nahoře (Stupeň, Nahoře). */
function HostWidth({ c, i, top }: Pick<D, 'c' | 'i'> & { top?: string }) {
  const name = (x: string) => partField(i, top ? `top-${x}` : x);
  const w = top ? stepKey(i) : widthKey(i);
  return (
    <>
      <Row
        label={top ? `${top}: přesah vlevo, vpravo` : 'Přesah vlevo, vpravo'}
        k={`${top ? w : overKey(i)} ${w}`}
        v="re"
        box
      >
        <span class="ft-pair">
          <NumBox c={c} id={name('left')} />
          <NumBox c={c} id={name('right')} />
        </span>
      </Row>
      <Row label={top ? `${top}: nejmenší šířka` : 'Nejmenší šířka'} k={w} v="re">
        <NumBox c={c} id={name('min')} />
      </Row>
    </>
  );
}

/** Zkosená část: svislá část a zkosení; svislá část, která bere zbytek výšky, se jen ukáže. */
function Heights({ c, p, i }: D) {
  return (
    <>
      {p.height === 'rest' ? (
        <Value label="Svislá část" k={uprightKey(i)} v="re" testid={partField(i, 'upright')}>
          zbytek výšky
        </Value>
      ) : (
        <Num c={c} id={partField(i, 'upright')} />
      )}
      <Num c={c} id={partField(i, 'taper')} />
    </>
  );
}

function Width(d: D) {
  const { c, t, p, i } = d;
  const fixed = 'fixed' in p.width;
  const taper = p.profile === 'taper';
  const set = (patch: PartPatch) => void c.update({ parts: patched(t, i, patch) });
  const pick = (to: 'host' | 'fixed') =>
    set({
      width: switchedWidth(p.width, to),
      ...(p.topWidth && { topWidth: switchedWidth(p.topWidth, to) }),
    });
  return (
    <>
      <Row label="Šířka" k={widthKey(i)} v="re" box>
        <Seg
          label="Šířka části"
          testid={partField(i, 'width')}
          options={[
            ['host', 'stěna + přesah'],
            ['fixed', 'pevná'],
          ]}
          value={fixed ? 'fixed' : 'host'}
          onPick={(v) => (v === 'fixed') !== fixed && pick(v === 'fixed' ? 'fixed' : 'host')}
        />
      </Row>
      {fixed ? (
        <Row label="Pevná šířka" k={widthKey(i)} v="re">
          <NumBox c={c} id={partField(i, 'fixed')} />
        </Row>
      ) : (
        <HostWidth c={c} i={i} />
      )}
      {p.profile !== 'rect' &&
        p.topWidth &&
        ('fixed' in p.topWidth ? (
          <Row label={taper ? 'Šířka nahoře' : 'Šířka stupně'} k={stepKey(i)} v="re">
            <NumBox c={c} id={partField(i, 'top-fixed')} />
          </Row>
        ) : (
          <HostWidth c={c} i={i} top={taper ? 'Nahoře' : 'Stupeň'} />
        ))}
      {taper && <Heights {...d} />}
    </>
  );
}

export function PartDetail(d: D) {
  const { c, t, p, i } = d;
  const set = (patch: PartPatch) => void c.update({ parts: patched(t, i, patch) });
  return (
    <>
      <Tiles
        label="Tvar"
        testid={partField(i, 'shape')}
        k={widthKey(i)}
        v="re"
        cols={3}
        items={SHAPES}
        value={p.profile}
        onPick={(v) => set(reshaped(p, v as FootingProfile))}
      />
      <Width {...d} />
      <Row label="Název">
        <TextField
          key={p.id}
          testid={partField(i, 'name')}
          value={p.name}
          onSet={(name) => name.trim() && set({ name })}
        />
      </Row>
      <Check
        testid={partField(i, 'formwork')}
        label="Ztracené bednění (ve výkazu plocha v m²)"
        on={!!p.formwork}
        onSet={(formwork) => set({ formwork })}
      />
    </>
  );
}
