// Čela, Vzhled čel, Úchytky a Vestavby podle makety. Čela a vestavby nastavují vybranou přihrádku nebo čelo, vzhled
// a úchytky rozsah „Použít na“.
import { Fragment } from 'preact';
import { GlazingProps } from '../../cabinet-editor/GlazingProps.tsx';
import { ApplianceDrop, ApplianceFixes } from '../appliance-fix.tsx';
import { SpaceAppliance } from '../../cabinet-editor/SpaceAppliance.tsx';
import { SpacePicker, useLeaf } from '../../cabinet-panel/groups-fronts.tsx';
import { leavesOf } from '../../cabinet-panel/summary.ts';
import { openMenuPage } from '../../../session/cabinet-menu.ts';
import { GROUPS } from '../catalog.ts';
import { allFronts, frontsAt, type MenuCtx } from '../ctx.ts';
import { cabinetLook } from '../look.ts';
import { Fns, Note } from '../parts.tsx';
import { PICK_FRONT } from '../targets-fronts.ts';
import { DrawerFields, oneFront, OwnFront, SplitFront } from './front-fields.tsx';
import { HingeKinds } from './hinge.tsx';
import { HandleBody } from './handles.tsx';
import { LookBody } from './look.tsx';

/** Obrázek k výběru přihrádky, jen když je z čeho vybírat. */
export const PickSpace = ({ x, mode }: { x: MenuCtx; mode: 'in' | 'front' }) =>
  leavesOf(x.c).length > 1 ? <SpacePicker ctx={x} mode={mode} /> : null;

export function FrontPage({ x }: { x: MenuCtx }) {
  const one = oneFront(x);
  return (
    <>
      {GROUPS.cela.parts.map(([title, ids], i) => (
        <Fragment key={title}>
          <Fns x={x} title={title} ids={ids} />
          {i === 0 && <HingeKinds x={x} />}
        </Fragment>
      ))}
      <DrawerFields x={x} />
      {one && one.f.cell.front !== 'none' && <SplitFront x={x} />}
      <OwnFront x={x} />
      <Note>
        {one
          ? 'Platí pro modře vyznačené pole. Jiné vyberete klikem do kresby.'
          : allFronts(x.c)
            ? 'Platí pro celou skříň. Klikem do kresby vyberete jednu přihrádku nebo čelo.'
            : frontsAt(x.c)
              ? 'Platí pro všechna vybraná pole.'
              : PICK_FRONT}
      </Note>
    </>
  );
}

export function LookPage({ x }: { x: MenuCtx }) {
  const one = oneFront(x);
  // Prosklení bez stylu (starší skříně, AI) nemá dlaždici, jeho míry proto zůstávají tady.
  const old = one?.f.cell.glazing && !one.f.cell.styleId;
  return (
    <>
      <LookBody l={cabinetLook(x)} />
      {old && (
        <div class="cm-dnes">
          <GlazingProps s={x.s} c={x.c} path={one.at.path} fronts={!!one.at.fronts} cell={one.f.cell} />
        </div>
      )}
    </>
  );
}

export const HandlePage = ({ x }: { x: MenuCtx }) => (
  <HandleBody l={cabinetLook(x)} onAi={() => openMenuPage(x.s, x.c, 'novyDil', 'pridat')} />
);

export function Appliances({ x }: { x: MenuCtx }) {
  const { leaf } = useLeaf(x);
  return (
    <>
      <div class="cm-dnes">
        <PickSpace x={x} mode="in" />
      </div>
      <ApplianceFixes s={x.s} c={x.c} />
      {GROUPS.vestavby.parts.map(([title, ids]) => (
        <Fns key={title} x={x} title={title} ids={ids} />
      ))}
      <div class="cm-dnes">{leaf && <SpaceAppliance s={x.s} c={x.c} path={leaf.path} />}</div>
      <ApplianceDrop s={x.s} c={x.c} />
    </>
  );
}
