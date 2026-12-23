// Tvar a materiál dílu (schválená maketa A2): změna tvaru zachová polohu, rozměr i název; materiál je skupina šablony
// (díl s materiálem Výřez jen vyřezává). „Nová skupina…“ založí skupinu a rovnou do ní díl zařadí.
import { CUT_ROLE, partKindOf, VOID_ROLE } from '@bim-light/core';
import { Icon } from '../icons/Icon.tsx';
import { Labeled } from './inputs.tsx';
import type { PartProps } from './PartPanel.tsx';
import { roleColor } from './role-color.ts';
import { partIcon, partShapeName, roleLabel, shownKinds } from './texts.ts';

type Run = (patch: Record<string, unknown>) => boolean;

function Shape({ p, run }: PartProps & { run: Run }) {
  const kind = partKindOf(p);
  return (
    <span class="tpl-selic">
      <Icon name={partIcon(p)} size={16} />
      <select
        class="tpl-sel"
        data-testid="tpl-part-kind"
        disabled={!kind}
        value={kind?.key ?? ''}
        onChange={(e) => run({ kind: e.currentTarget.value })}
      >
        {!kind && <option value="">{partShapeName(p)}</option>}
        {shownKinds(kind?.key).map((k) => (
          <option key={k.key} value={k.key}>
            {k.label}
          </option>
        ))}
      </select>
    </span>
  );
}

function Role({ s, t, p, run }: PartProps & { run: Run }) {
  const add = () => {
    const m = s.editor.mark();
    const r = s.run('itemTemplate.setRole', { id: t.id, label: p.name });
    const role = r.ok ? r.output?.role : undefined;
    if (role && run({ role })) s.editor.squash(m, 'Nová skupina materiálu');
  };
  // Výřez a odečítaný díl materiál nemají.
  const own = p.role === CUT_ROLE || p.role === VOID_ROLE;
  return (
    <span class="tpl-selic">
      <i class="tpl-sw" style={{ '--sw': roleColor(s.model, t, p.role) }} />
      <select
        class="tpl-sel"
        data-testid="tpl-part-role"
        disabled={own}
        value={p.role}
        onChange={(e) => (e.currentTarget.value === '+' ? add() : run({ role: e.currentTarget.value }))}
      >
        {own && <option value={p.role}>{roleLabel(t, p.role)}</option>}
        {t.roles.map((r) => (
          <option key={r.key} value={r.key}>
            {r.label}
          </option>
        ))}
        <option value="+">Nová skupina…</option>
      </select>
    </span>
  );
}

export function ShapeAndRole(x: PartProps) {
  const { s, t, p } = x;
  const run: Run = (patch) => s.run('itemTemplate.setPart', { id: t.id, partId: p.id, ...patch }).ok;
  return (
    <div class="tpl-g2">
      <Labeled label="Tvar">
        <Shape {...x} run={run} />
      </Labeled>
      <Labeled label="Materiál">
        <Role {...x} run={run} />
      </Labeled>
    </div>
  );
}
