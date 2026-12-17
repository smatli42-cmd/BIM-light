// Skupiny panelu skříně R7 A: Materiály (tři hlavní řádky – korpus, čela, sokl a lišty; podrobně po
// rolích v rozbalovači) a Podrobnosti (označení, poloha, šikmina, profily a ostatní vlastnosti skříně).
// GroupBody vybere tělo podle klíče skupiny.
import type { BoardRole, Cabinet } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { CabinetRoles } from '../cabinet/CabinetBoards.tsx';
import { CabinetSlope } from '../cabinet/CabinetSlope.tsx';
import { Txt } from '../cabinet/fields.tsx';
import { FrontsToggle } from '../cabinet-editor/FrontProps.tsx';
import { PathParts } from '../cabinet-editor/PathParts.tsx';
import { ProfileParts } from '../cabinet-editor/ProfileParts.tsx';
import { Num, Pick } from '../stair/StairFields.tsx';
import { More } from './fields.tsx';
import { Fillers, Fronts, Look } from './groups-fronts.tsx';
import { Dims, Inside, Plinth } from './groups-shape.tsx';
import type { GroupKey } from './summary.ts';
import type { PanelCtx } from './CabinetPanel.tsx';

/** Hlavní řádky materiálu: jedna volba nastaví všechny role řádku (jeden krok Zpět). */
const ROWS: readonly (readonly [string, string, readonly BoardRole[]])[] = [
  ['carcass', 'Korpus', ['carcass', 'back', 'shelfFixed', 'shelfAdjustable']],
  ['door', 'Čela', ['door', 'drawerFront']],
  ['plinth', 'Sokl a lišty', ['plinth', 'filler']],
];

function setRoles(s: Session, c: Cabinet, roles: readonly BoardRole[], materialId: string | null) {
  const m = s.editor.mark();
  for (const role of roles) s.run('cabinet.setRole', { cabinetId: c.id, role, materialId });
  s.editor.squash(m, 'Materiál skříně');
  s.changed();
}

function Materials({ ctx }: { ctx: PanelCtx }) {
  const { s, c } = ctx;
  const mats = [
    ['', '(bez materiálu)'] as const,
    ...Object.values(s.model.materials)
      .map((m) => [m.id, m.name] as const)
      .sort((a, b) => a[1].localeCompare(b[1], 'cs')),
  ];
  return (
    <>
      {ROWS.map(([key, label, roles]) => {
        const id = c.roles[roles[0] ?? 'carcass']?.materialId ?? '';
        const color = id ? s.model.materials[id]?.color : undefined;
        return (
          <div key={key} class="cp-mat">
            <span class="cp-swatch" style={color ? { background: color } : undefined} />
            <Pick
              label={label}
              testid={`cp-mat-${key}`}
              value={id}
              items={mats}
              on={(v) => setRoles(s, c, roles, v || null)}
            />
          </div>
        );
      })}
      <More label="Rozlišit po dílcích: dekor, hrana, tloušťka" testid="cp-mat-more">
        <CabinetRoles s={s} c={c} />
      </More>
    </>
  );
}

function Details({ ctx }: { ctx: PanelCtx }) {
  const { s, c } = ctx;
  const upd = (key: string, v: unknown) => s.run('cabinet.update', { cabinetId: c.id, [key]: v });
  return (
    <div class="cp-details">
      <Txt label="Označení atypu" testid="cp-mark" value={c.mark} on={(v) => upd('mark', v)} />
      <Txt label="Název" testid="cp-name" value={c.name} on={(v) => upd('name', v)} />
      <Num
        label="Natočení (°)"
        testid="cp-angle"
        value={Math.round(c.angle * 10) / 10}
        on={(v) => upd('angle', v)}
      />
      <Num
        label="Výška nad podlahou (mm)"
        testid="cp-elevation"
        value={c.elevation}
        on={(v) => upd('elevation', v)}
      />
      <CabinetSlope s={s} c={c} />
      <FrontsToggle s={s} c={c} />
      <ProfileParts s={s} c={c} />
      <PathParts s={s} c={c} />
    </div>
  );
}

export function GroupBody({ ctx, g }: { ctx: PanelCtx; g: GroupKey }) {
  switch (g) {
    case 'rozmery':
      return <Dims ctx={ctx} />;
    case 'sokl':
      return <Plinth ctx={ctx} />;
    case 'vnitrek':
      return <Inside ctx={ctx} />;
    case 'cela':
      return <Fronts ctx={ctx} />;
    case 'vzhled':
      return <Look ctx={ctx} />;
    case 'listy':
      return <Fillers ctx={ctx} />;
    case 'mat':
      return <Materials ctx={ctx} />;
    case 'adv':
      return <Details ctx={ctx} />;
  }
}
