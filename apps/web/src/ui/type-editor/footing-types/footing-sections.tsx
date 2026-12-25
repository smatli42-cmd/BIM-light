// Sekce typu základu (docs/maketa-zaklady.md, E1–E3): Části a tvar, Osa, rohy a konce, Výšky, Zemnicí pásek,
// Izolace základu, Beton a výkaz.
import type { FootingAxis, FootingTypeTop } from '@bim-light/core';
import { Pick, Row, Seg, Value } from '../../field-picture/parts.tsx';
import {
  AXIS_TILES,
  coverKey,
  EARTH,
  partKey,
  taperKey,
  TOP_TILES,
  uprightKey,
  widthKey,
} from '../../footing-picture/index.ts';
import { IconNote, MaterialsLink, Note } from '../layer-types/controls.tsx';
import type { MemberCtx } from '../member-types/ctx.ts';
import { TextField, Tiles, type Tile } from '../shell/inputs.tsx';
import { Num } from '../shell/num.tsx';
import type { TypeSection } from '../shell/types.ts';
import { CoverRows, EarthRows } from './extra-sections.tsx';
import { AXIS_NAMES, footingSums } from './footing-fields.ts';
import { PartList, type P } from './PartList.tsx';
import { restTo } from './parts-edit.ts';

const AXES: readonly Tile[] = (['center', 'outer', 'inner'] as const).map(
  (a) => [a, AXIS_NAMES[a], AXIS_TILES[a]] as const,
);

const Axis = ({ c, t }: P) => (
  <>
    <Tiles
      label="Osa pasu"
      testid="footing-type-axis"
      k="ax"
      v="pu"
      cols={3}
      items={AXES}
      value={t.axis}
      onPick={(axis) => void c.update({ axis: axis as FootingAxis })}
    />
    <Num c={c} id="footing-type-end" />
    <Value label="Roh a T styk" k="join" v="pu" testid="footing-type-join">
      spojí se samy
    </Value>
    <Note>
      Pas pokračuje i pod otvorem ve stěně. Odsazení osy má každý pas svoje, tady je výchozí poloha.
    </Note>
  </>
);

const TOPS: readonly Tile[] = [
  ['slab', 'pod deskou', TOP_TILES.slab],
  ['host', 'pod stěnou', TOP_TILES.host],
  ['level', 'vlastní', TOP_TILES.level, 'Vlastní úroveň se zadává u jednotlivého pasu'],
];

function Levels({ c, t }: P) {
  const rest = t.parts.findIndex((p) => p.height === 'rest');
  const options = [
    ...t.parts.map((p, i) => [String(i), `${i + 1}. ${p.name}`] as const),
    ['-1', 'žádná – přidá se spodní části'] as const,
  ];
  return (
    <>
      <Tiles
        label="Horní líc"
        testid="footing-type-top"
        k="top"
        v="re"
        cols={3}
        items={TOPS}
        value={t.top ?? 'slab'}
        onPick={(top) => void c.update({ top: top as FootingTypeTop })}
      />
      <Row label="Zbytek výšky vyplní" k={rest < 0 ? 'l0' : partKey(rest)} v="re" box>
        <Pick
          testid="footing-type-rest"
          value={String(rest)}
          options={options}
          onPick={(v) => void c.update({ parts: restTo(t, Number(v)) })}
        />
      </Row>
      <Num c={c} id="footing-type-module" />
      <Num c={c} id="footing-type-overlap" />
      <Note>
        Základovou spáru má každý pas svoji. Odskok jde po násobcích modulu. Modul 0 = zbytek se nedělí na
        tvárnice.
      </Note>
    </>
  );
}

/** Třída betonu a betonáž; patka má stejné. */
export const ConcreteRows = ({ c, t }: P) => (
  <>
    <Row label="Třída betonu">
      <TextField
        key={t.id}
        testid="footing-type-concrete"
        value={t.concreteClass}
        onSet={(concreteClass) => void c.update({ concreteClass })}
      />
    </Row>
    <Row label="Betonáž" box>
      <Seg
        label="Betonáž"
        testid="footing-type-pour"
        options={[
          ['formwork', 'do bednění'],
          ['pit', 'do výkopu'],
        ]}
        value={t.pour}
        onPick={(pour) => pour !== t.pour && void c.update({ pour })}
      />
    </Row>
  </>
);

const Props = ({ c, t }: P) => (
  <>
    <ConcreteRows c={c} t={t} />
    <Note>Do výkopu: bednění se nepočítá, výkaz připíše 3,5 % betonu zvlášť.</Note>
    <IconNote icon="hatch">
      Šrafa se bere z materiálu. <MaterialsLink s={c.s} id={t.parts.at(-1)?.materialId ?? ''} />
    </IconNote>
  </>
);

export function footingSections(c: MemberCtx): TypeSection[] {
  const t = c.m.footingTypes[c.id];
  if (!t) return [];
  const sum = footingSums(t);
  const p = { c, t };
  const keys = t.parts.flatMap((_, i) => [
    partKey(i),
    widthKey(i),
    `o${i + 1}`,
    `s${i + 1}`,
    uprightKey(i),
    taperKey(i),
  ]);
  return [
    {
      ...{ id: 'parts', icon: 'layers', title: 'Části a tvar', sum: sum.parts, view: 're' },
      ...{ keys: keys.join(' '), body: () => <PartList {...p} /> },
    },
    {
      ...{ id: 'axis', icon: 'place-center', title: 'Osa, rohy a konce', sum: sum.axis, view: 'pu' },
      ...{ keys: 'ax end join', body: () => <Axis {...p} /> },
    },
    {
      ...{ id: 'levels', icon: 'tpl-range', title: 'Výšky a odskoky', sum: sum.levels, view: 're' },
      ...{ keys: 'top mod', body: () => <Levels {...p} /> },
    },
    {
      ...{ id: 'zem', icon: 'seg-line', title: 'Zemnicí pásek', sum: sum.earth, view: 're' },
      ...{ keys: EARTH, body: () => <EarthRows {...p} /> },
    },
    {
      ...{ id: 'cover', icon: 'layers', title: 'Izolace základu', sum: sum.cover, view: 're' },
      ...{ keys: (t.cover ?? []).map((_, i) => coverKey(i)).join(' '), body: () => <CoverRows {...p} /> },
    },
    {
      ...{ id: 'props', icon: 'contents', title: 'Beton a výkaz', sum: sum.props, view: 'd3' },
      ...{ keys: '', body: () => <Props {...p} /> },
    },
  ];
}
