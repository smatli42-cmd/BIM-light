// Podrobnosti vybraného dílu schodiště (docs/maketa-editor-typu-ostatni.md 2.6). Pole, která typ bez skladby nemá,
// se neukážou – přidá je „Rozložit na díly“ pod seznamem.
import { hasAssembly, type StairStringerPart } from '@bim-light/core';
import { Row, Seg, type Option } from '../../field-picture/parts.tsx';
import { BOTTOM_TILES } from '../../stair-picture/index.ts';
import { MaterialRow, Note } from '../layer-types/controls.tsx';
import { Check, TextField, Tiles } from '../shell/inputs.tsx';
import { Num } from '../shell/num.tsx';
import { canSet, setField, type PartRow } from './part-rows.ts';
import { send, type P } from './PartList.tsx';
import { fieldId, rowView } from './stair-fields.ts';

type D = P & { row: PartRow };

const set = ({ c, t, row }: D, field: string, v: unknown) => void send(c, setField(t, row, field, v));

function Choice(p: D & { label: string; field: string; k?: string; v: string; options: readonly Option[] }) {
  const value = String((p.row.part as Record<string, unknown> | null)?.[p.field]);
  return (
    <Row label={p.label} k={p.k ?? p.row.k} v={p.v} box>
      <Seg
        label={p.label}
        testid={fieldId(p.row, p.field)}
        options={p.options}
        value={value}
        onPick={(v) => v !== value && set(p, p.field, v)}
      />
    </Row>
  );
}

const BOTTOMS = [
  ['parallel', 'rovný', BOTTOM_TILES.parallel],
  ['stepped', 'zubatý', BOTTOM_TILES.stepped],
  ['horizontal', 'plný', BOTTOM_TILES.horizontal],
] as const;

/** Typ bez skladby umí jen jednu schodnici uprostřed, nebo dvě u krajů. */
const PlainCount = (p: D) =>
  hasAssembly(p.t) || !canSet(p.t, p.row, 'count') ? null : (
    <Choice
      {...p}
      label="Počet"
      field="count"
      v="d3"
      options={[
        ['1', 'jedna'],
        ['2', 'dvě'],
      ]}
    />
  );

/** Schodnice: poloha, strana nebo počet, výška a horní hrana. */
function Stringer(p: D & { s: StairStringerPart }) {
  const { c, row, s, t } = p;
  const id = (field: string) => fieldId(row, field);
  const side = s.position === 'side';
  return (
    <>
      <Choice
        {...p}
        label="Poloha"
        field="position"
        v="d3"
        options={[
          ['under', 'pod stupni'],
          ['side', 'po stranách'],
        ]}
      />
      {side && canSet(t, row, 'sides') && (
        <Choice
          {...p}
          label="Strana"
          field="sides"
          v="d3"
          options={[
            ['both', 'obě'],
            ['left', 'vlevo'],
            ['right', 'vpravo'],
          ]}
        />
      )}
      <PlainCount {...p} />
      <Num c={c} id={id('count')} />
      <Num c={c} id={id('offset')} />
      <Num c={c} id={id('depth')} />
      <Num c={c} id={id('above')} />
      {!side && canSet(t, row, 'shape') && (
        <Choice
          {...p}
          label="Horní hrana"
          field="shape"
          k="sh"
          v="re"
          options={[
            ['straight', 'rovná'],
            ['sawtooth', 'zubatá'],
          ]}
        />
      )}
    </>
  );
}

/** Pokračování na podestách; u typu bez skladby ho mají jen nosné díly. */
function Landings(p: D) {
  const { row, t } = p;
  if (!row.part || row.kind === 'member' || row.kind === 'landing' || !canSet(t, row, 'landings'))
    return null;
  return (
    <Check
      testid={fieldId(row, 'landings')}
      label={row.kind === 'stringer' ? 'Pokračuje na podestách (rám)' : 'Pokračuje na podestách'}
      on={row.part.landings}
      onSet={(on) => set(p, 'landings', on)}
    />
  );
}

/** Podesta typu bez skladby: deska, nebo rám ze schodnic. */
const LandingForm = (p: D) => (
  <Row label="Provedení" k={p.row.k} v="d3" box>
    <Seg
      label="Provedení podesty"
      testid={fieldId(p.row, 'form')}
      options={[
        ['slab', 'deska'],
        ['frame', 'rám'],
      ]}
      value={p.t.landing}
      onPick={(v) => v !== p.t.landing && set(p, 'form', v)}
    />
  </Row>
);

export function PartDetail(p: D) {
  const { c, t, row } = p;
  const { part } = row;
  const id = (field: string) => fieldId(row, field);
  return (
    <>
      <MaterialRow
        s={c.s}
        testid={id('material')}
        label={`materiál dílu ${row.name}`}
        value={row.materialId ?? ''}
        none={t.materialId ? `materiál typu – ${c.m.materials[t.materialId]?.name ?? '?'}` : 'bez materiálu'}
        k={row.k}
        v={rowView(row)}
        onPick={(v) => set(p, 'materialId', v || null)}
      />
      {row.kind === 'body' && part?.kind === 'body' && canSet(t, row, 'bottom') && (
        <Tiles
          label="Spodek"
          testid={id('bottom')}
          k="under"
          v="re"
          cols={3}
          items={BOTTOMS}
          value={part.bottom}
          onPick={(v) => set(p, 'bottom', v)}
        />
      )}
      {row.kind === 'landing' && !part && <LandingForm {...p} />}
      {part?.kind === 'stringer' && <Stringer {...p} s={part} />}
      {!hasAssembly(t) && row.kind === 'riser' && (
        <Note>Materiál je společný se stupnicí. Zvlášť půjde nastavit po rozložení na díly.</Note>
      )}
      <Num c={c} id={id('nosing')} />
      <Num c={c} id={id('sideOffset')} />
      <Num c={c} id={id('extend')} />
      <Landings {...p} />
      {!!part?.flights?.length && <Note>Díl je jen na ramenech {part.flights.join(', ')}.</Note>}
      {hasAssembly(t) && (
        <Row label="Název">
          <TextField key={row.id} testid={id('name')} value={row.name} onSet={(v) => set(p, 'name', v)} />
        </Row>
      )}
    </>
  );
}
