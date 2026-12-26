// Řádky materiálu v panelu nábytku: vzorek, název, výběr. Pro stůl deska a podnož, pro lavici, pult a kus z dílců jen
// role, které v něm opravdu jsou; vlastní podnož z 3D šablony má materiály ve svém typu.
import {
  sourceKey,
  sourceOf,
  templateFor,
  type BoardRole,
  type Cabinet,
  type Id,
  type Model,
} from '@bim-light/core';
import { RoleFields } from '../cabinet/CabinetBoards.tsx';
import { More } from '../cabinet-panel/fields.tsx';
import type { MenuCtx } from './ctx.ts';

/** Řádek materiálu podle makety: vzorek, název, materiál a Změnit. Výběr je průhledný přes celý řádek, otevře ho jeden klik. */
export function MatRow(p: {
  m: Model;
  label: string;
  note?: string;
  /** Nápověda po najetí. */
  hint?: string;
  testid: string;
  value: Id | null;
  on: (id: Id | null) => void;
}) {
  const mats = Object.values(p.m.materials).sort((a, b) => a.name.localeCompare(b.name, 'cs'));
  const color = p.value ? p.m.materials[p.value]?.color : undefined;
  return (
    <label class="cm-mat" title={p.hint}>
      <i style={color ? { background: color } : undefined} />
      <span>
        {p.label}
        <small>{(p.value && p.m.materials[p.value]?.name) || 'bez materiálu'}</small>
        {p.note && <small>{p.note}</small>}
      </span>
      <em>Změnit</em>
      <select
        aria-label={`${p.label}: materiál`}
        data-testid={p.testid}
        value={p.value ?? ''}
        onChange={(e) => p.on((e.currentTarget.value || null) as Id | null)}
      >
        <option value="">(bez materiálu)</option>
        {mats.map((x) => (
          <option key={x.id} value={x.id}>
            {x.name}
          </option>
        ))}
      </select>
    </label>
  );
}

export const RoleMaterial = (p: { x: MenuCtx; role: BoardRole; label: string; note?: string }) => {
  const { s, c } = p.x;
  return (
    <MatRow
      m={s.model}
      label={p.label}
      {...(p.note && { hint: p.note })}
      testid={`cm-mat-${p.role}`}
      value={c.roles[p.role]?.materialId ?? null}
      on={(materialId) => s.run('cabinet.setRole', { cabinetId: c.id, role: p.role, materialId })}
    />
  );
};

/** Materiál podnože: profil má roli podnož, vlastní podnož materiály svého typu. */
export function BaseMaterial({ x }: { x: MenuCtx }) {
  const { s, c } = x;
  const type = c.table?.base === 'custom' ? s.model.itemTypes[c.table.baseTypeId ?? ''] : undefined;
  const source = type && sourceOf(s.model, sourceKey(type.source));
  if (!type || !source) return <RoleMaterial x={x} role="base" label="Podnož" />;
  const same = Object.values(s.model.cabinets).filter((k) => k.table?.baseTypeId === type.id).length;
  return (
    <>
      {templateFor(s.model, source).roles.map((r) => (
        <MatRow
          key={r.key}
          m={s.model}
          label="Podnož"
          note={same > 1 ? `${r.label}, platí pro ${same} stoly se stejnou podnoží` : r.label}
          testid={`cm-mat-base-${r.key}`}
          value={type.materials[r.key] ?? null}
          on={(id) => s.run('itemType.update', { typeId: type.id, materials: { [r.key]: id } })}
        />
      ))}
    </>
  );
}

const ROLE_ROWS: readonly (readonly [BoardRole, string, string])[] = [
  ['tableTop', 'Deska', 'pracovní deska'],
  ['panel', 'Obklad', 'sedák, opěrák, čelní deska'],
  ['carcass', 'Korpus', 'boky, dno, podpěry'],
  ['shelfFixed', 'Pevné police', ''],
  ['shelfAdjustable', 'Police', ''],
  ['door', 'Dvířka', ''],
  ['drawerFront', 'Čela zásuvek', ''],
  ['back', 'Záda', ''],
  ['plinth', 'Sokl', ''],
];

const usedRows = (c: Cabinet) => ROLE_ROWS.filter(([role]) => c.boards.some((b) => b.role === role));

/** Materiály stolu, lavice, pultu a kusu z dílců. */
export function PieceMaterials({ x }: { x: MenuCtx }) {
  const table = !!x.c.table;
  return (
    <div class="cm-dnes">
      {table ? (
        <>
          <RoleMaterial x={x} role="tableTop" label="Deska" />
          <BaseMaterial x={x} />
        </>
      ) : (
        usedRows(x.c).map(([role, label, note]) => (
          <RoleMaterial key={role} x={x} role={role} label={label} {...(note && { note })} />
        ))
      )}
      <More label="Rozlišit po dílcích: tloušťky, dekor, hrany" testid="cp-mat-more">
        <RoleFields s={x.s} c={x.c} />
      </More>
    </div>
  );
}

const nameOf = (m: Model, id: Id | null | undefined) => (id && m.materials[id]?.name) || 'bez materiálu';

/** Souhrn řádku Materiály („deska dub, podnož černý lak“). */
export function pieceMatText(m: Model, c: Cabinet): string {
  if (!c.table)
    return usedRows(c)
      .slice(0, 2)
      .map(([role, label]) => `${label.toLowerCase()} ${nameOf(m, c.roles[role]?.materialId)}`)
      .join(', ');
  const type = c.table.base === 'custom' ? m.itemTypes[c.table.baseTypeId ?? ''] : undefined;
  const base = type ? Object.values(type.materials)[0] : c.roles.base?.materialId;
  return `deska ${nameOf(m, c.roles.tableTop?.materialId)}, podnož ${nameOf(m, base)}`;
}
