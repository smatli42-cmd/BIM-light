// Poloha a rozměr dílu (schválená maketa A3): šest polí míry, u poloh nabídka Umístit. Rozměr, který tvar nebere
// (přesný obrys, profil po dráze), se neukáže.
import { neededSizes } from '@bim-light/core';
import { FieldMenu } from './FieldMenu.tsx';
import { FormulaField } from './FormulaField.tsx';
import type { PartProps } from './PartPanel.tsx';
import { PlaceMenu } from './PlaceMenu.tsx';

const FIELDS = [
  ['x', 'Od levého kraje'],
  ['dx', 'Šířka'],
  ['y', 'Od zadní hrany'],
  ['dy', 'Hloubka'],
  ['z', 'Od podlahy'],
  ['dz', 'Výška'],
] as const;

export function PartPosition({ s, t, p }: PartProps) {
  const sizes = new Set<string>(neededSizes(p));
  return (
    <>
      {FIELDS.map(([k, label]) => {
        const axis = k === 'x' || k === 'y' || k === 'z' ? k : null;
        if (!axis && !sizes.has(k)) return null;
        const path = `parts.${p.id}.${k}`;
        const testid = `tpl-f-${k}`;
        const title = `${label} · díl ${p.name}`;
        return (
          <div class="tpl-field" key={k}>
            <div class="tpl-fl">
              <span>{label}</span>
              {axis && <PlaceMenu s={s} t={t} part={p} axis={axis} />}
            </div>
            <FormulaField
              s={s}
              t={t}
              path={path}
              testid={testid}
              label={title}
              menu={<FieldMenu s={s} t={t} path={path} title={title} testid={testid} part={p} field={k} />}
            />
          </div>
        );
      })}
    </>
  );
}
