// Skupiny stolu podle schválené makety: Deska stolu (tvar, úpravy, rozměry, materiál), Podnož (druh obrázkem i s vlastními
// díly, profil, rozměry, materiál) a Doplňky desky. Každá volba je cabinet.setTable.
import {
  footOf,
  hasLegs,
  insetSideOf,
  libraryInProject,
  partTemplateId,
  TABLE_INSET,
  tableTop,
  topShapeOf,
  type TableParams,
} from '@bim-light/core';
import { AccessoryList } from '../../cabinet-editor/TableProps.tsx';
import { Num } from '../../cabinet-panel/fields.tsx';
import { PART_TILE, partTiles } from '../../cabinet-panel/part-pic.tsx';
import { GROUPS, type GroupId } from '../catalog.ts';
import type { MenuCtx } from '../ctx.ts';
import type { FnId } from '../fn-texts.ts';
import { BaseMaterial, RoleMaterial } from '../material.tsx';
import { openGroup } from '../open.ts';
import { Act, Fn, Fns, Grid, Note, Section, Stepper, Tile } from '../parts.tsx';

const Parts = ({ x, g }: { x: MenuCtx; g: GroupId }) => (
  <>
    {GROUPS[g].parts.map(([title, ids]) => (
      <Fns key={title} x={x} title={title} ids={ids} />
    ))}
  </>
);

export const setTable = ({ s, c }: MenuCtx, p: Record<string, unknown>) =>
  s.run('cabinet.setTable', { cabinetId: c.id, ...p });

/** Pole stolu v mm. */
export function TableNum(p: { x: MenuCtx; label: string; testid: string; value: number; k: string }) {
  return (
    <Num
      label={p.label}
      testid={p.testid}
      of={p.x.c.id}
      value={Math.round(p.value * 10) / 10}
      on={(v) => setTable(p.x, { [p.k]: v })}
    />
  );
}

/** Půdorysné rozměry desky: kruh má jen průměr. */
export function TopSize({ x }: { x: MenuCtx }) {
  const t = x.c.table;
  if (!t) return null;
  if (t.shape === 'round')
    return <TableNum x={x} label="Průměr" testid="table-width" value={t.width} k="width" />;
  return (
    <>
      <TableNum x={x} label="Délka" testid="table-width" value={t.width} k="width" />
      <TableNum x={x} label="Hloubka" testid="table-depth" value={t.depth} k="depth" />
    </>
  );
}

export function Top({ x }: { x: MenuCtx }) {
  const t = x.c.table;
  const top = tableTop(x.c);
  if (!t || !top) return null;
  const shape = topShapeOf(t, top);
  return (
    <>
      <Parts x={x} g="deskaSt" />
      <Section title="Rozměry">
        <div class="cp-row3">
          <TopSize x={x} />
          <TableNum x={x} label="Tloušťka" testid="table-thickness" value={top.thickness} k="topThickness" />
          {shape.shape === 'rounded' && (
            <TableNum x={x} label="Poloměr rohů" testid="table-radius" value={shape.radius ?? 0} k="radius" />
          )}
        </div>
      </Section>
      <RoleMaterial x={x} role="tableTop" label="Deska" />
    </>
  );
}

const LIBRARY = { pod_x: 'x-frame', pod_lich: 'trapezoid-frame' } as const;
const BUILT: readonly FnId[] = ['pod_frame', 'pod_legs', 'pod_pedestal', 'pod_x', 'pod_lich'];

/** Druh podnože: vestavěné a vzory z makety, za nimi vlastní díly projektu a zbylé vzory knihovny. */
export function BaseKinds({ x, title = 'Druh' }: { x: MenuCtx; title?: string }) {
  const { s, c } = x;
  const known = new Set<string | null>(
    Object.values(LIBRARY).flatMap((k) => [k, libraryInProject(s.model, k)]),
  );
  const now = partTemplateId(s.model, c.table?.baseTypeId, 'tableBase');
  const own = partTiles(s.model, 'tableBase')
    .map((t) => ({ ...t, id: t.v.slice(PART_TILE.length) }))
    .filter((t) => !known.has(t.id));
  return (
    <Section title={title}>
      <Grid>
        {BUILT.map((id) => (
          <Fn key={id} x={x} id={id} />
        ))}
        {own.map((t) => (
          <Tile
            key={t.id}
            testid={`cm-base-${t.id}`}
            name={t.name}
            note={t.note ?? 'můj díl'}
            pic={t.pic}
            on={t.id === now}
            run={() => setTable(x, { basePart: { template: t.id } })}
          />
        ))}
      </Grid>
    </Section>
  );
}

/** Odsazení nohou od konců a od boků desky; kulatá má jen kraj. */
function BaseInsets({ x, t }: { x: MenuCtx; t: TableParams }) {
  const [inset, insetSide] = [t.inset ?? TABLE_INSET, insetSideOf(t)];
  if (t.shape === 'round')
    return <TableNum x={x} label="Od kraje desky" testid="table-inset" value={inset} k="inset" />;
  return (
    <>
      <Num
        label="Od konců"
        testid="table-inset"
        of={x.c.id}
        value={inset}
        on={(v) => setTable(x, { inset: v, insetSide })}
      />
      <TableNum x={x} label="Od boků" testid="table-inset-side" value={insetSide} k="insetSide" />
    </>
  );
}

function BaseSizes({ x }: { x: MenuCtx }) {
  const t = x.c.table;
  if (!t) return null;
  if (t.base === 'custom')
    return t.shape === 'rect' ? (
      <Section title="Rozměry">
        <div class="cp-row3">
          <Stepper
            label="Podnoží"
            testid="table-base-count"
            value={t.baseCount ?? 1}
            min={1}
            max={2}
            on={(baseCount) => setTable(x, { baseCount })}
          />
        </div>
      </Section>
    ) : null;
  return (
    <Section title="Rozměry">
      <div class="cp-row3">
        {t.base === 'pedestal' ? (
          <TableNum x={x} label="Průměr patky" testid="table-foot" value={footOf(t)} k="foot" />
        ) : (
          <BaseInsets x={x} t={t} />
        )}
      </div>
    </Section>
  );
}

const PROFILES: readonly FnId[] = ['pr_4040', 'pr_6030', 'pr_80', 'pr_dalsi'];

export function Base({ x }: { x: MenuCtx }) {
  const t = x.c.table;
  if (!t) return null;
  return (
    <>
      <BaseKinds x={x} />
      {t.base !== 'custom' && (
        <Section title="Profil">
          <Grid kind="ctyri">
            {PROFILES.map((id) => (
              <Fn key={id} x={x} id={id} />
            ))}
          </Grid>
        </Section>
      )}
      <BaseSizes x={x} />
      <Fns x={x} title="Přidat" ids={['nohaPl', 'lubPl', 'lubPod']} />
      {hasLegs(x.c) && <Note>Nohu nebo lub vyberete klikem v kresbě: jde nastavit, posunout i smazat.</Note>}
      <BaseMaterial x={x} />
      <Act testid="cm-base-ai" full run={() => openGroup(x.s, x.c, 'aidily')}>
        Jiná podnož z AI
      </Act>
    </>
  );
}

export const Accessories = ({ x }: { x: MenuCtx }) => (
  <>
    <Parts x={x} g="doplnky" />
    <AccessoryList s={x.s} c={x.c} />
  </>
);
