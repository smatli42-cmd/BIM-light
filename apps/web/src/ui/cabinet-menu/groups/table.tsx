// Skupiny stolu: Deska stolu, Podnož a Doplňky desky z dnešních polí (podobu z makety jim dá etapa 3).
import { AccessoryList, TableBase, TableSizes } from '../../cabinet-editor/TableProps.tsx';
import { GROUPS, type GroupId } from '../catalog.ts';
import type { MenuCtx } from '../ctx.ts';
import { Fns, Section } from '../parts.tsx';

const Parts = ({ x, g }: { x: MenuCtx; g: GroupId }) => (
  <>
    {GROUPS[g].parts.map(([title, ids]) => (
      <Fns key={title} x={x} title={title} ids={ids} />
    ))}
  </>
);

export const Top = ({ x }: { x: MenuCtx }) => (
  <>
    <Parts x={x} g="deskaSt" />
    <Section title="Rozměry">
      <div class="cm-dnes">
        <TableSizes s={x.s} c={x.c} />
      </div>
    </Section>
  </>
);

export const Base = ({ x }: { x: MenuCtx }) => (
  <div class="cm-dnes">
    <TableBase s={x.s} c={x.c} />
  </div>
);

export const Accessories = ({ x }: { x: MenuCtx }) => (
  <>
    <Parts x={x} g="doplnky" />
    <AccessoryList s={x.s} c={x.c} />
  </>
);
