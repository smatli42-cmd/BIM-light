// Skladba typu schodiště v info boxu (K2, rozhodnutí C7): výběr skladby z knihovny a díly – každý díl svou
// sekcí s poli generovanými z popisu parametrů příkazu (STAIR_PART_FIELDS, základ 15); zakončení dole a nahoře
// (C6) dvěma malými formuláři. Každá změna = stairType.setAssembly / stairType.setPart (celý typ).
import {
  PART_KIND_FIELDS,
  STAIR_ASSEMBLY_LIBRARY,
  STAIR_PART_FIELDS,
  STAIR_PART_KIND_NAMES,
  STAIR_PART_KINDS,
  STAIR_PART_LABELS,
  type JsonSchema,
  type StairPart,
  type StairType,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { SchemaForm, type FieldOption } from '../SchemaForm.tsx';
import { Section } from '../infobox/Section.tsx';
import { MaterialPicker } from '../materials/MaterialPicker.tsx';
import { Pick } from './StairFields.tsx';
import { partPic, WithPicture } from '../type-editor/OptionPicture.tsx';

const ENUM_LABELS: Record<string, string> = {
  parallel: 'rovný (se sklonem)',
  stepped: 'zubatý (lomenice)',
  horizontal: 'vodorovný / na nosnou desku',
  vertical: 'do líce (svislý řez)',
  notch: 'ozub',
  side: 'boční',
  under: 'pod stupni',
  both: 'obě strany',
  left: 'vlevo',
  right: 'vpravo',
  straight: 'rovná',
  sawtooth: 'zubová',
};

const enumOptions = (s: JsonSchema): FieldOption[] | undefined =>
  s.enum?.map((v) => ({ value: String(v), label: ENUM_LABELS[String(v)] ?? String(v) }));

/** Pole dílu bez seznamů a vnořených objektů (ramena jen příkazem, zakončení zvlášť). */
function flatFields(kind: StairPart['kind']): Record<string, JsonSchema> {
  const keys = PART_KIND_FIELDS[kind].filter((k) => !['flights', 'foot', 'head'].includes(k));
  return Object.fromEntries(keys.map((k) => [k, STAIR_PART_FIELDS[k] as JsonSchema]));
}

/** Materiál dílu: výběr s „…“, prázdná volba = jako typ. */
const partMaterial = (s: Session, p: StairPart) => (v: unknown, put: (x: unknown) => void) => (
  <MaterialPicker
    s={s}
    testid="field-materialId"
    label={`materiál dílu ${p.name}`}
    value={String(v ?? '')}
    empty="jako typ"
    onPick={put}
  />
);

function PartSection({ s, t, p }: { s: Session; t: StairType; p: StairPart }) {
  const set = (args: Record<string, unknown>) =>
    s.run('stairType.setPart', { typeId: t.id, part: p.id, ...args });
  const fields = flatFields(p.kind);
  const options = Object.fromEntries(
    Object.entries(fields).flatMap(([k, f]) => {
      const o = enumOptions(f);
      return o ? [[k, o]] : [];
    }),
  );
  const ends = (['foot', 'head'] as const).filter((k) => k in p);
  const endFields = (STAIR_PART_FIELDS['foot']?.properties ?? {}) as Record<string, JsonSchema>;
  const first = ['thickness', 'position', 'diameter'].find((k) => k in fields) ?? 'materialId';
  return (
    <Section title={`${STAIR_PART_KIND_NAMES[p.kind]}: ${p.name}`} testid={`stair-part-${p.id}`}>
      <WithPicture first={partPic(p.id, first)}>
        <SchemaForm
          pic={(k) => (k === 'name' ? undefined : partPic(p.id, k))}
          fields={fields}
          labels={STAIR_PART_LABELS}
          value={{ ...p, materialId: p.materialId ?? '' }}
          options={options}
          custom={{ materialId: partMaterial(s, p) }}
          onChange={(k, v) => set({ [k]: k === 'materialId' ? v || null : v })}
        />
        {ends.map((k) => (
          <div key={k} data-testid={`stair-part-${p.id}-${k}`}>
            <p>{STAIR_PART_LABELS[k]}</p>
            <SchemaForm
              pic={(f) => partPic(p.id, `${k}.${f}`)}
              fields={endFields}
              labels={Object.fromEntries(
                Object.keys(endFields).map((f) => [f, STAIR_PART_LABELS[`end.${f}`] ?? f]),
              )}
              value={(p as unknown as Record<string, Record<string, unknown>>)[k] ?? {}}
              options={{ shape: enumOptions(endFields['shape'] ?? {}) ?? [] }}
              onChange={(f, v) => set({ [k]: { [f]: v } })}
            />
          </div>
        ))}
      </WithPicture>
      <button data-testid={`stair-part-${p.id}-delete`} onClick={() => set({ delete: true })}>
        Odebrat díl
      </button>
    </Section>
  );
}

const LIBRARY = [
  ['', 'bez skladby (konstrukce typu)'] as const,
  ...STAIR_ASSEMBLY_LIBRARY.map((a) => [a.key, a.name] as const),
];
const KINDS = [
  ['', 'Přidat díl…'] as const,
  ...STAIR_PART_KINDS.map((k) => [k, STAIR_PART_KIND_NAMES[k]] as const),
];

/** Sekce Skladba a sekce dílů; bez skladby jen výběr (dosavadní sekce konstrukce zůstávají). */
export function StairAssemblySections({ s, t }: { s: Session; t: StairType }) {
  const asm = t.assembly ?? null;
  const value = asm ? (asm.key ?? 'custom') : '';
  const items = asm && !asm.key ? [...LIBRARY, ['custom', asm.name] as const] : LIBRARY;
  const add = (kind: string) => {
    if (!kind) return;
    let n = 1;
    while (asm?.parts.some((p) => p.id === `${kind}-${n}`)) n++;
    s.run('stairType.setPart', { typeId: t.id, part: `${kind}-${n}`, kind });
  };
  return (
    <>
      <Section
        title="Skladba"
        testid="stair-assembly"
        info="Skladba = díly schodiště (těleso pod stupni, schodnice, stupnice, podstupnice). Každý díl má svůj materiál a rozměry a upravuje se sám; nosné díly mají zakončení dole a nahoře. Mění celý typ."
      >
        <WithPicture first="assembly">
          <Pick
            label="Skladba z knihovny"
            testid="stair-assembly-from"
            pic="assembly"
            value={value}
            items={items}
            on={(v) => v !== 'custom' && s.run('stairType.setAssembly', { typeId: t.id, from: v || 'none' })}
          />
          {asm && <Pick label="Díl" testid="stair-assembly-add" value="" items={KINDS} on={add} />}
        </WithPicture>
      </Section>
      {asm?.parts.map((p) => (
        <PartSection key={p.id} s={s} t={t} p={p} />
      ))}
    </>
  );
}
