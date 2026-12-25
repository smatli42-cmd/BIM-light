// Sekce typu patky (docs/maketa-zaklady.md, E4): Tvar a rozměry, Poloha pod sloupkem, Podkladní vrstvy, Beton a výkaz.
import { padMain, type FootingPart, type FootingProfile, type FootingType } from '@bim-light/core';
import { Btn, Row, Value } from '../../field-picture/parts.tsx';
import {
  PAD_HEIGHT,
  PAD_LENGTH,
  PAD_STEP,
  PAD_TAPER,
  PAD_TOP_LENGTH,
  PAD_UPRIGHT,
  PAD_WIDTH,
  SHAPE_TILES,
  underKey,
} from '../../footing-picture/index.ts';
import { Icon } from '../../icons/Icon.tsx';
import { MaterialSelect, Note } from '../layer-types/controls.tsx';
import type { MemberCtx } from '../member-types/ctx.ts';
import { TextField, Tiles, type Tile } from '../shell/inputs.tsx';
import { Num, NumBox } from '../shell/num.tsx';
import type { TypeSection } from '../shell/types.ts';
import { ConcreteRows } from './footing-sections.tsx';
import { padShaped, padSums, underField, withMaterial, withoutPart, withUnder } from './pad-fields.ts';

interface P {
  readonly c: MemberCtx;
  readonly t: FootingType;
}

const SHAPES: readonly Tile[] = [
  ['rect', 'obdélník', SHAPE_TILES.rect],
  ['step', 'stupňovitá', SHAPE_TILES.step],
  ['taper', 'zkosená', SHAPE_TILES.taper],
];

function Material({ c, t, part, id, label }: P & { part: FootingPart; id: string; label: string }) {
  return (
    <MaterialSelect
      s={c.s}
      testid={id}
      label={label}
      value={part.materialId}
      onPick={(materialId) => void c.update({ parts: withMaterial(t, part, materialId) })}
    />
  );
}

function Shape({ c, t }: P) {
  const main = padMain(t);
  if (!main) return null;
  return (
    <>
      <Tiles
        label="Tvar"
        testid="footing-pad-shape"
        k={PAD_WIDTH}
        v="re"
        cols={3}
        items={SHAPES}
        value={main.profile}
        onPick={(v) => void c.update({ parts: padShaped(t, v as FootingProfile) })}
      />
      <Row label="Šířka × délka" k={`${PAD_WIDTH} ${PAD_LENGTH}`} v="re" box>
        <span class="ft-pair">
          <NumBox c={c} id="footing-pad-width" />
          <NumBox c={c} id="footing-pad-length" />
        </span>
      </Row>
      <Num c={c} id="footing-pad-height" />
      <Num c={c} id="footing-pad-step" />
      {main.profile === 'taper' && (
        <>
          <Row label="Nahoře šířka × délka" k={`${PAD_STEP} ${PAD_TOP_LENGTH}`} v="re" box>
            <span class="ft-pair">
              <NumBox c={c} id="footing-pad-top-width" />
              <NumBox c={c} id="footing-pad-top-length" />
            </span>
          </Row>
          <Num c={c} id="footing-pad-upright" />
          <Num c={c} id="footing-pad-taper" />
        </>
      )}
      <Row label="Materiál" k={PAD_WIDTH} v="re" box>
        <Material c={c} t={t} part={main} id="footing-pad-material" label="materiál patky" />
      </Row>
    </>
  );
}

const Place = () => (
  <>
    <Value label="Výchozí poloha" k="ax" v="pu" testid="footing-pad-place">
      střed sloupku
    </Value>
    <Value label="Kotvení v řezu" k="anch" v="re" testid="footing-pad-anchor">
      patní plech s trnem
    </Value>
    <Note>Odsazení a natočení má každá patka svoje.</Note>
  </>
);

/** Podkladní vrstva: název, materiál, tloušťka, přesah a smazání. */
function Under({ c, t, part, i }: P & { part: FootingPart; i: number }) {
  const parts = (patch: Partial<FootingPart>) => t.parts.map((p) => (p === part ? { ...p, ...patch } : p));
  return (
    <div class="ft-under" data-testid={underField(i, 'row')}>
      <Row label="Vrstva" k={underKey(i)} v="re">
        <TextField
          key={part.id}
          testid={underField(i, 'name')}
          value={part.name}
          onSet={(name) => name.trim() && void c.update({ parts: parts({ name }) })}
        />
      </Row>
      <Row label="Materiál" k={underKey(i)} v="re" box>
        <Material
          c={c}
          t={t}
          part={part}
          id={underField(i, 'material')}
          label={`materiál části ${part.name}`}
        />
      </Row>
      <Num c={c} id={underField(i, 'height')} />
      <Num c={c} id={underField(i, 'over')} />
      <Btn
        testid={underField(i, 'remove')}
        kind="danger"
        onClick={() => void c.update({ parts: withoutPart(t, part) })}
      >
        <Icon name="trash" size={14} />
        Smazat část
      </Btn>
    </div>
  );
}

function Layers({ c, t }: P) {
  const main = padMain(t);
  return (
    <>
      {t.parts.map((p, i) => (p === main ? null : <Under key={p.id} c={c} t={t} part={p} i={i} />))}
      <Note>Podkladní beton nebo štěrk se přidá jako další část pod patku.</Note>
      <Btn testid="footing-pad-under-add" onClick={() => void c.update({ parts: withUnder(t) })}>
        <Icon name="tpl-plus" size={15} />
        Přidat část
      </Btn>
    </>
  );
}

const SHAPE_KEYS = [
  ...[PAD_WIDTH, PAD_LENGTH, PAD_HEIGHT, PAD_STEP],
  ...[PAD_TOP_LENGTH, PAD_UPRIGHT, PAD_TAPER],
].join(' ');

export function padSections(c: MemberCtx, t: FootingType): TypeSection[] {
  const sum = padSums(t);
  const p = { c, t };
  const main = padMain(t);
  const under = t.parts.flatMap((x, i) => (x === main ? [] : [underKey(i)]));
  return [
    {
      ...{ id: 'parts', icon: 'cube', title: 'Tvar a rozměry', sum: sum.shape, view: 're' },
      ...{ keys: SHAPE_KEYS, body: () => <Shape {...p} /> },
    },
    {
      ...{ id: 'place', icon: 'place-center', title: 'Poloha pod sloupkem', sum: sum.place, view: 'pu' },
      ...{ keys: 'ax anch', body: () => <Place /> },
    },
    {
      ...{ id: 'under', icon: 'layers', title: 'Podkladní vrstvy', sum: sum.under, view: 're' },
      ...{ keys: under.join(' '), body: () => <Layers {...p} /> },
    },
    {
      ...{ id: 'props', icon: 'contents', title: 'Beton a výkaz', sum: sum.props, view: 'd3' },
      ...{ keys: '', body: () => <ConcreteRows {...p} /> },
    },
  ];
}
