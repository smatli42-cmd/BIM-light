// Kdy se díl kreslí (schválená maketa S1): vždy, nebo jen když platí podmínka (míra ano / ne nebo vzorec). V půdorysu
// se díl kreslí podle polohy – zakrytý vyšším dílem čárkovaně.
import type { CustomTemplate } from '@bim-light/core';
import { FieldMenu } from './FieldMenu.tsx';
import { FormulaField } from './FormulaField.tsx';
import { Row, Segments } from './inputs.tsx';
import type { PartProps } from './PartPanel.tsx';

/** První podmínka: míra ano / ne, když v šabloně je; jinak „1“ (platí vždy), kterou uživatel přepíše. */
const firstWhen = (t: CustomTemplate) => t.params.find((p) => p.unit === 'ano/ne')?.key ?? '1';

export function PartWhen({ s, t, p }: PartProps) {
  const path = `parts.${p.id}.when`;
  const on = (v: string) =>
    s.run('itemTemplate.setFormula', { id: t.id, path, formula: v === 'always' ? null : firstWhen(t) });
  return (
    <>
      <Segments
        value={p.when === undefined ? 'always' : 'when'}
        testid="tpl-when"
        label="Kdy se kreslí"
        items={[
          ['always', 'Vždy'],
          ['when', 'Jen když…'],
        ]}
        on={on}
      />
      {p.when !== undefined && (
        <FormulaField
          s={s}
          t={t}
          path={path}
          testid="tpl-f-when"
          label={`Podmínka · díl ${p.name}`}
          result="yesNo"
          menu={<FieldMenu s={s} t={t} path={path} title={`Podmínka · díl ${p.name}`} testid="tpl-f-when" />}
        />
      )}
      <Row label="V půdorysu">
        <span class="tpl-ro" title="Díl pod jiným dílem se v půdorysu kreslí čárkovaně">
          podle polohy
        </span>
      </Row>
    </>
  );
}
