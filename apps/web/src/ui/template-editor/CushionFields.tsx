// Pole měkkého povrchu (STAV-calouneni 4): vzor prošití, směr líce, rozteč, hloubka a zaoblení; podklad, potah,
// knoflíky a lem mají svůj materiál (skupinu šablony) a tloušťku. Bez vrstvy je díl jen pěna.
import { CUSHION_PATTERN_NAMES, CUSHION_PATTERNS, type CushionShape, type PartShape } from '@bim-light/core';
import { FieldMenu } from './FieldMenu.tsx';
import { FormulaField } from './FormulaField.tsx';
import { Pick, Row } from './inputs.tsx';
import type { PartProps } from './PartPanel.tsx';
import { AXES } from './axes.ts';

type Shape = PartProps & { readonly shape: CushionShape; readonly set: (s: PartShape) => void };

const cap = (x: string) => `${x.charAt(0).toUpperCase()}${x.slice(1)}`;

function Field({ s, t, p, field, label }: PartProps & { field: string; label: string }) {
  const path = `parts.${p.id}.shape.${field}`;
  const testid = `tpl-f-${field.replace(/[[\].]/g, '')}`;
  return (
    <div class="tpl-row wide">
      <span>{label}</span>
      <span>
        <FormulaField
          {...{ s, t, path, testid, label }}
          menu={<FieldMenu {...{ s, t, path, testid }} title={`${label} · díl ${p.name}`} />}
        />
      </span>
    </div>
  );
}

const LAYERS = [
  ['base', 'Podklad', 't', 'Tloušťka podkladu', '12'],
  ['cover', 'Potah', 't', 'Tloušťka potahu', '2'],
  ['buttons', 'Knoflíky', 'd', 'Průměr knoflíku', '24'],
  ['piping', 'Lem', 'd', 'Průměr lemu', '5'],
] as const;

/** Materiál vrstvy (skupina šablony); „bez“ vrstvu odebere, „Nová skupina…“ založí skupinu podle vrstvy. */
function Layer(x: Shape & { row: (typeof LAYERS)[number] }) {
  const { s, t, shape, set, row } = x;
  const [key, title, size, sizeLabel, first] = row;
  const now = shape[key];
  const put = (role: string) => {
    const { [key]: old, ...rest } = shape;
    set(role ? { ...rest, [key]: { ...(old ?? { [size]: first }), role } } : rest);
  };
  const add = () => {
    const m = s.editor.mark();
    const r = s.run('itemTemplate.setRole', { id: t.id, label: title });
    const role = r.ok ? r.output?.role : undefined;
    if (typeof role !== 'string') return;
    put(role);
    s.editor.squash(m, `Přidat vrstvu ${title.toLowerCase()}`);
  };
  return (
    <>
      <Row label={title}>
        <Pick
          value={now?.role ?? ''}
          testid={`tpl-cushion-${key}`}
          label={`Materiál vrstvy ${title}`}
          items={[['', 'bez'], ...t.roles.map((r) => [r.key, r.label] as const), ['+', 'Nová skupina…']]}
          on={(v) => (v === '+' ? add() : put(v))}
        />
      </Row>
      {now && <Field {...x} field={`${key}.${size}`} label={sizeLabel} />}
    </>
  );
}

export function CushionFields(x: Shape) {
  const { shape, set } = x;
  const crossed = shape.pattern === 'squares' || shape.pattern === 'diamonds';
  const quilted = shape.pattern !== 'plain';
  return (
    <>
      <Row label="Prošití">
        <Pick
          value={shape.pattern}
          testid="tpl-cushion-pattern"
          label="Vzor prošití"
          items={CUSHION_PATTERNS.map((k) => [k, cap(CUSHION_PATTERN_NAMES[k])] as const)}
          on={(pattern) => {
            // Knoflíky patří jen do křížení švů, hladký povrch prošití nemá.
            const { buttons, ...rest } = shape;
            const cross = pattern === 'squares' || pattern === 'diamonds';
            const quilt = { pitch: shape.pitch ?? '150', depth: shape.depth ?? '10' };
            const next = { ...rest, ...(cross && buttons && { buttons }), ...(pattern !== 'plain' && quilt) };
            set({ ...next, pattern } as PartShape);
          }}
        />
      </Row>
      <Row label="Líc míří">
        <Pick
          value={shape.axis}
          testid="tpl-shape-axis"
          label="Líc míří"
          items={AXES}
          on={(axis) => set({ ...shape, axis } as PartShape)}
        />
      </Row>
      {quilted && !Array.isArray(shape.pitch) && <Field {...x} field="pitch" label="Rozteč prošití" />}
      {quilted && Array.isArray(shape.pitch) && (
        <>
          <Field {...x} field="pitch[0]" label="Rozteč vodorovně" />
          <Field {...x} field="pitch[1]" label="Rozteč svisle" />
        </>
      )}
      {quilted && <Field {...x} field="depth" label="Hloubka prošití" />}
      <Field {...x} field="radius" label="Zaoblení" />
      {LAYERS.filter(([k]) => k !== 'buttons' || crossed).map((row) => (
        <Layer key={row[0]} {...x} row={row} />
      ))}
    </>
  );
}
