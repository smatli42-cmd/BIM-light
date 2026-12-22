// Sekce Materiály: skupiny materiálu šablony (díly se do nich řadí) a materiál skupiny. Materiál drží typ předmětu
// (jako dosud v info boxu), proto se vybírá, až když je v projektu kus – šablona zná jen skupiny.
import type { CustomTemplate, ItemType } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { Icon } from '../icons/Icon.tsx';
import { MaterialPicker } from '../materials/MaterialPicker.tsx';
import { TextInput } from './inputs.tsx';
import { templateUses } from './texts.ts';

function RoleRow(p: {
  s: Session;
  t: CustomTemplate;
  role: { key: string; label: string };
  type?: ItemType;
}) {
  const { s, t, role, type } = p;
  const parts = t.parts.filter((x) => x.role === role.key).map((x) => x.name);
  const set = (id: string) =>
    type && s.run('itemType.update', { typeId: type.id, materials: { [role.key]: id || null } });
  return (
    <div class="tpl-role" data-testid={`tpl-role-${role.key}`}>
      <TextInput
        value={role.label}
        testid={`tpl-role-label-${role.key}`}
        label="Název skupiny"
        on={(label) => label && s.run('itemTemplate.setRole', { id: t.id, key: role.key, label })}
      />
      {type && (
        <MaterialPicker
          s={s}
          value={type.materials[role.key] ?? ''}
          empty="bez materiálu"
          testid={`tpl-role-material-${role.key}`}
          label={role.label}
          onPick={set}
        />
      )}
      <small>
        {parts.length ? (
          parts.join(', ')
        ) : (
          <button
            type="button"
            class="btn-link"
            onClick={() => s.run('itemTemplate.removeRole', { id: t.id, key: role.key })}
          >
            Odebrat prázdnou skupinu
          </button>
        )}
      </small>
    </div>
  );
}

export function MaterialsSection({ s, t }: { s: Session; t: CustomTemplate }) {
  const { types } = templateUses(s.model, t.id);
  const type = types[0];
  return (
    <>
      {t.roles.map((r) => (
        <RoleRow key={r.key} s={s} t={t} role={r} {...(type && { type })} />
      ))}
      <button
        type="button"
        class="tpl-act"
        data-testid="tpl-add-role"
        onClick={() => s.run('itemTemplate.setRole', { id: t.id, label: `Skupina ${t.roles.length + 1}` })}
      >
        <Icon name="tpl-plus" size={16} />
        Přidat skupinu
      </button>
      <p class="tpl-msg">
        {type
          ? `Materiály patří typu ${type.mark}${types.length > 1 ? ' – ostatní typy mají vlastní' : ''}.`
          : 'Materiál skupiny se vybere, až bude v projektu kus z této šablony.'}
      </p>
    </>
  );
}
