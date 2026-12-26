// Sokl a nohy, Lišty a šikmina: dnešní pole celé skříně v nové kostře.
import { SlopeFields } from '../../cabinet/CabinetSlope.tsx';
import { Fillers } from '../../cabinet-panel/groups-fronts.tsx';
import { Plinth } from '../../cabinet-panel/groups-shape.tsx';
import { openMenuPage } from '../../../session/cabinet-menu.ts';
import type { MenuCtx } from '../ctx.ts';
import { Row, Section } from '../parts.tsx';
import { UndersideTiles } from './underside.tsx';

const Around = ({ x }: { x: MenuCtx }) => (
  <Row
    testid="cm-profile"
    name="Profil kolem"
    pic="listaK"
    note="sokl, římsa z profilu"
    run={() => openMenuPage(x.s, x.c, 'profil')}
  />
);

export const PlinthPage = ({ x }: { x: MenuCtx }) => (
  <div class="cm-dnes">
    <Plinth ctx={x} />
    <UndersideTiles x={x} />
    <Around x={x} />
  </div>
);

export const FillersPage = ({ x }: { x: MenuCtx }) => (
  <div class="cm-dnes">
    <Section title="Dolištování">
      <div class="cm-dnes">
        <Fillers ctx={x} />
      </div>
    </Section>
    <Around x={x} />
    <Section title="Šikmina">
      <SlopeFields s={x.s} c={x.c} />
    </Section>
  </div>
);
