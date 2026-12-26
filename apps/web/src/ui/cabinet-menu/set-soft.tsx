// Nastavit čalounění celé desky (docs/maketa-menu-nabytku.md 3.5, etapa 3): vzor obrázkem, pole, pěna, rozteč, odsazení
// od hran a materiály. Každá volba je jeden příkaz cabinet.updateFitting, stejná pole jako dosavadní UpholsteryFields.
import {
  FIELD_GAP,
  INSET_EDGES,
  libraryInProject,
  partTemplateId,
  sidesOf,
  typeTemplate,
  upholsterySide,
  type CabinetFitting,
  type InsetEdge,
  type ItemType,
  type Model,
  type MountSide,
} from '@bim-light/core';
import { upholsteryRoles } from '../cabinet-editor/UpholsteryFields.tsx';
import { More, Num, Select } from '../cabinet-panel/fields.tsx';
import { PartPic } from '../cabinet-panel/part-pic.tsx';
import { sideName } from '../item-place/face-names.ts';
import { MaterialRow } from '../item-place/MaterialRow.tsx';
import { PATTERN_TILES } from '../item-place/patterns.ts';
import { FN } from './fn-texts.ts';
import { ownPatterns, SOFT_KEYS } from './own-parts.ts';
import { Section, Stepper } from './parts.tsx';
import { Pic } from './Pic.tsx';
import type { FittingCtx as P } from './set-fitting.tsx';

/** Vzory programu a za nimi vlastní vzory projektu. */
function Patterns({ x: { s }, f, tid, upd }: P) {
  const now = partTemplateId(s.model, f.typeId, 'upholstery');
  const tiles = [
    ...SOFT_KEYS.map((k, i) => {
      const tile = PATTERN_TILES[i] ?? 'ca_hladke';
      const key = `upholstery-${k}`;
      const id = libraryInProject(s.model, key);
      return { key, id: id ?? key, name: FN[tile].name.replace('\u00ad', ''), pic: <Pic name={tile} /> };
    }),
    ...ownPatterns(s.model).map((t) => ({
      ...{ key: t.id, id: t.id, name: t.name },
      pic: <PartPic m={s.model} id={t.id} />,
    })),
  ];
  return (
    <Section title={`Vzor: ${tiles.find((t) => t.id === now)?.name.toLowerCase() ?? 'vlastní'}`}>
      <div class="cm-dl vzory" role="group" aria-label="Vzor" data-testid={`${tid}-pattern`}>
        {tiles.map((t) => (
          <button
            key={t.key}
            type="button"
            class="cp-b cm-t"
            data-testid={`${tid}-pattern-${t.key}`}
            title={t.name}
            aria-label={t.name}
            aria-pressed={t.id === now}
            onClick={() => upd({ part: { template: t.id } })}
          >
            {t.pic}
          </button>
        ))}
      </div>
    </Section>
  );
}

/** Míry vzoru, které nejsou převzaté od desky; rozteč je nahoře, ostatní v rozbalovači. */
const PITCH = 'rozteč';
function ownMeasures(m: Model, f: CabinetFitting, type: ItemType) {
  const tpl = typeTemplate(m, type);
  const taken = new Set(Object.values(tpl.part?.takes ?? {}));
  return tpl.params
    .filter((p) => p.unit === 'mm' && !taken.has(p.key))
    .map((p) => ({
      key: p.key,
      label: p.label,
      value: Number(f.params?.[p.key] ?? type.params[p.key] ?? 0),
    }));
}

/** Pole nad sebou, spára (když je polí víc) a strana desky. */
function Grid({ x, f, b, tid, upd }: P) {
  const [cols, rows] = [f.cols ?? 1, f.rows ?? 1];
  return (
    <div class="cp-row3 cm-pod">
      <Stepper
        {...step}
        label={b.orientation === 'flat' ? 'Polí za sebou' : 'Polí nad sebou'}
        testid={`${tid}-rows`}
        value={rows}
        on={(v) => upd({ rows: v })}
      />
      {cols * rows > 1 && (
        <Num
          label="Spára"
          testid={`${tid}-gap`}
          of={f.id}
          value={f.gap ?? FIELD_GAP}
          on={(gap) => upd({ gap })}
        />
      )}
      <Select
        label="Strana desky"
        testid={`${tid}-side`}
        value={upholsterySide(x.c, b, f.side)}
        items={sidesOf(b).map((k) => [k, sideName(x.c, b, k as MountSide)] as const)}
        on={(side) => upd({ side })}
      />
    </div>
  );
}
const step = { min: 1, max: 20 };

function Sizes(p: P & { type: ItemType }) {
  const { x, f, tid, upd, type } = p;
  const m = x.s.model;
  const thick = typeTemplate(m, type).part?.takes.depth;
  const own = ownMeasures(m, f, type);
  const num = (key: string, label: string, value: number) => (
    <Num
      key={key}
      label={label}
      testid={`${tid}-p-${key}`}
      of={f.id}
      value={value}
      on={(v) => upd({ params: { [key]: v } })}
    />
  );
  const pitch = own.find((q) => q.key === PITCH);
  const rest = own.filter((q) => q.key !== PITCH);
  return (
    <>
      <Section title="Rozměry">
        <div class="cp-row3">
          <Stepper
            {...step}
            label="Počet polí"
            testid={`${tid}-cols`}
            value={f.cols ?? 1}
            on={(v) => upd({ cols: v })}
          />
          {thick && (
            <Num
              label="Pěna"
              testid={`${tid}-thickness`}
              of={f.id}
              value={f.thickness ?? Number(type.params[thick] ?? 0)}
              on={(thickness) => upd({ thickness })}
            />
          )}
          {pitch && num(PITCH, 'Rozteč vzoru', pitch.value)}
        </div>
        <Grid {...p} />
      </Section>
      {rest.length > 0 && (
        <More label="Další míry vzoru" testid={`${tid}-measures`}>
          <div class="cp-row2">{rest.map((q) => num(q.key, q.label, q.value))}</div>
        </More>
      )}
    </>
  );
}

/** U vodorovné desky je „nahoře“ zadní hrana. */
const EDGES: Readonly<Record<'flat' | 'up', Readonly<Record<InsetEdge, string>>>> = {
  up: { top: 'Nahoře', bottom: 'Dole', left: 'Vlevo', right: 'Vpravo' },
  flat: { top: 'Vzadu', bottom: 'Vpředu', left: 'Vlevo', right: 'Vpravo' },
};

function Insets({ f, b, tid, upd }: P) {
  const names = EDGES[b.orientation === 'flat' ? 'flat' : 'up'];
  const order = [...INSET_EDGES].sort(
    (p, q) => Object.keys(names).indexOf(p) - Object.keys(names).indexOf(q),
  );
  return (
    <Section title="Odsazení od hran">
      <div class="cp-row4">
        {order.map((k) => (
          <Num
            key={k}
            label={names[k]}
            testid={`${tid}-inset-${k}`}
            unit=""
            of={f.id}
            value={f.inset?.[k] ?? 0}
            on={(v) => upd({ inset: { [k]: v } })}
          />
        ))}
      </div>
    </Section>
  );
}

/** I role navíc, které vzor má (knoflíky, lem). */
function rolesOf(m: Model, type: ItemType, bare: boolean) {
  const known = upholsteryRoles(m, type, bare);
  const custom = 'custom' in type.source ? m.itemTemplates[type.source.custom] : undefined;
  const more = (custom?.roles ?? []).filter(
    (r) => r.key in type.materials && r.key !== 'board' && !known.some(([k]) => k === r.key),
  );
  return [...known, ...more.map((r) => [r.key, r.label] as const)];
}

function Materials({ x: { s }, f, tid, upd, type }: P & { type: ItemType }) {
  const bare = Number(f.params?.['podklad'] ?? type.params['podklad'] ?? 1) === 0;
  return (
    <Section title="Materiály">
      {rolesOf(s.model, type, bare).map(([role, label]) => (
        <MaterialRow
          key={role}
          s={s}
          testid={`${tid}-mat-${role}`}
          label={label}
          value={type.materials[role]}
          on={(id) => upd({ part: { typeId: f.typeId, materials: { [role]: id } } })}
        />
      ))}
    </Section>
  );
}

export function SetSoft(p: P) {
  const type = p.f.typeId ? p.x.s.model.itemTypes[p.f.typeId] : undefined;
  return (
    <>
      <Patterns {...p} />
      {type && <Sizes {...p} type={type} />}
      <Insets {...p} />
      {type && <Materials {...p} type={type} />}
    </>
  );
}
