// Skupina Materiály (schválená maketa var. A): tři řádky se vzorkem – korpus, čela, sokl a lišty; jednotlivé
// role dílců v rozbalovači. GroupBody vybere tělo podle klíče skupiny.
import type { BoardRole, Cabinet } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { RoleFields } from '../cabinet/CabinetBoards.tsx';
import { More } from './fields.tsx';
import { Details } from './groups-adv.tsx';
import { Fillers, Fronts } from './groups-fronts.tsx';
import { Look } from './groups-look.tsx';
import { Dims, Inside, Plinth } from './groups-shape.tsx';
import type { GroupKey } from './summary.ts';
import type { PanelCtx } from './CabinetPanel.tsx';

/** Hlavní řádky materiálu: jedna volba nastaví všechny role řádku (jeden krok Zpět). */
const ROWS: readonly (readonly [string, string, string, readonly BoardRole[]])[] = [
  ['carcass', 'Korpus', 'boky, dno, záda, police', ['carcass', 'back', 'shelfFixed', 'shelfAdjustable']],
  ['door', 'Čela', 'dvířka a zásuvky', ['door', 'drawerFront']],
  ['plinth', 'Sokl a lišty', 'viditelné doplňky', ['plinth', 'filler']],
];

function setRoles(s: Session, c: Cabinet, roles: readonly BoardRole[], materialId: string | null) {
  const m = s.editor.mark();
  for (const role of roles) s.run('cabinet.setRole', { cabinetId: c.id, role, materialId });
  s.editor.squash(m, 'Materiál skříně');
  s.changed();
}

export function Materials({ ctx }: { ctx: PanelCtx }) {
  const { s, c } = ctx;
  const mats = Object.values(s.model.materials).sort((a, b) => a.name.localeCompare(b.name, 'cs'));
  return (
    <>
      {ROWS.map(([key, label, note, roles]) => {
        const id = c.roles[roles[0] ?? 'carcass']?.materialId ?? '';
        const color = id ? s.model.materials[id]?.color : undefined;
        return (
          <label key={key} class="cp-mat">
            <span class="cp-swatch" style={color ? { background: color } : undefined} />
            <span class="cp-mn">
              {label}
              <small>{note}</small>
            </span>
            <select
              data-testid={`cp-mat-${key}`}
              value={id}
              onChange={(e) => setRoles(s, c, roles, e.currentTarget.value || null)}
            >
              <option value="">(bez materiálu)</option>
              {mats.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </label>
        );
      })}
      <More label="Rozlišit po dílcích: tloušťky, dekor, hrany" testid="cp-mat-more">
        <RoleFields s={s} c={c} />
      </More>
    </>
  );
}

const BODY: Record<GroupKey, (p: { ctx: PanelCtx }) => preact.JSX.Element | null> = {
  rozmery: Dims,
  sokl: Plinth,
  vnitrek: Inside,
  cela: Fronts,
  vzhled: Look,
  listy: Fillers,
  mat: Materials,
  adv: Details,
};

export function GroupBody({ ctx, g }: { ctx: PanelCtx; g: GroupKey }) {
  const Body = BODY[g];
  return <Body ctx={ctx} />;
}
