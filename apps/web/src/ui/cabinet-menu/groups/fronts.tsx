// Čela, Vzhled čel, Úchytky a Vestavby: dnešní pole vybrané přihrádky v nové kostře (podobu z makety jim dá etapa 5
// a 6). Přihrádka se vybírá v obrázku nahoře i ve velké kresbě.
import { BAR_LENGTHS, handleInfo, handleRequest, type CabinetHandleSpec } from '@bim-light/core';
import { FrontsToggle } from '../../cabinet-editor/FrontProps.tsx';
import { GlazingProps } from '../../cabinet-editor/GlazingProps.tsx';
import { HandlePlace } from '../../cabinet-editor/HandlePlace.tsx';
import { SpaceAppliance } from '../../cabinet-editor/SpaceAppliance.tsx';
import { FrontKinds, Overlays, SpacePicker, useLeaf } from '../../cabinet-panel/groups-fronts.tsx';
import { Handles, lookProblem, Styles } from '../../cabinet-panel/groups-look.tsx';
import { leavesOf } from '../../cabinet-panel/summary.ts';
import { Pick } from '../../stair/StairFields.tsx';
import { openMenuPage } from '../../../session/cabinet-menu.ts';
import { GROUPS } from '../catalog.ts';
import { frontsAt, type MenuCtx } from '../ctx.ts';
import { Act, Fns, Note, Row, Section } from '../parts.tsx';
import { splitFront } from '../targets-fronts.ts';

const FRONTS_OWN = 'Tohle čelo je nezávislé na přihrádkách. Nastavuje se v záložce Nastavit.';

/** Vybrané je čelo z nezávislé mřížky: pole přihrádky by měnila něco jiného. */
const ownFront = (x: MenuCtx) => !!frontsAt(x.c)?.[0]?.fronts;

/** Obrázek k výběru přihrádky, jen když je z čeho vybírat. */
export const PickSpace = ({ x, mode }: { x: MenuCtx; mode: 'in' | 'front' }) =>
  leavesOf(x.c).length > 1 ? <SpacePicker ctx={x} mode={mode} /> : null;

export function FrontPage({ x }: { x: MenuCtx }) {
  if (ownFront(x)) return <Note>{FRONTS_OWN}</Note>;
  return (
    <div class="cm-dnes">
      <PickSpace x={x} mode="front" />
      <FrontKinds ctx={x} />
      <Section title="Rozdělit jen dvířka">
        <div class="cm-tlac">
          <Act testid="cm-split-rows" run={() => splitFront('rows').run(x)}>
            Nad sebou
          </Act>
          <Act testid="cm-split-cols" run={() => splitFront('cols').run(x)}>
            Vedle sebe
          </Act>
        </div>
      </Section>
      <Row
        testid="cm-sliding"
        name="Posuvné dveře"
        pic="posuvne"
        note={x.c.sliding ? `${x.c.sliding.leaves} křídla` : 'zakryjí celou skříň'}
        run={() => openMenuPage(x.s, x.c, 'posuvne')}
      />
      <FrontsToggle s={x.s} c={x.c} />
    </div>
  );
}

export function LookPage({ x }: { x: MenuCtx }) {
  const { leaf } = useLeaf(x);
  if (ownFront(x)) return <Note>{FRONTS_OWN}</Note>;
  const why = lookProblem(x);
  return (
    <div class="cm-dnes">
      <PickSpace x={x} mode="front" />
      {why || !leaf ? (
        <Note>{why}</Note>
      ) : (
        <>
          <Styles ctx={x} />
          <Overlays ctx={x} />
          {!leaf.panel.styleId && <GlazingProps s={x.s} c={x.c} path={leaf.path} />}
        </>
      )}
    </div>
  );
}

/** Rozteč šroubů madla z řady; u ostatních úchytek pole není. */
function BarLength(p: {
  x: MenuCtx;
  spec: CabinetHandleSpec | undefined;
  set: (v: { handle: ReturnType<typeof handleRequest> }) => void;
}) {
  const info = p.spec && handleInfo(p.x.s.model, p.spec);
  if (info?.kind !== 'bar' || info.custom) return null;
  return (
    <Pick
      label="Rozteč madla (mm)"
      testid="cm-handle-length"
      value={String(info.size)}
      items={BAR_LENGTHS.map((v) => [String(v), String(v)] as const)}
      on={(v) => p.set({ handle: handleRequest('bar', Number(v)) })}
    />
  );
}

export function HandlePage({ x }: { x: MenuCtx }) {
  const { leaf, set } = useLeaf(x);
  if (ownFront(x)) return <Note>{FRONTS_OWN}</Note>;
  const why = lookProblem(x);
  return (
    <div class="cm-dnes">
      <PickSpace x={x} mode="front" />
      {why || !leaf ? (
        <Note>{why}</Note>
      ) : (
        <>
          <Handles m={x.s.model} sp={leaf.panel} set={set} />
          <BarLength x={x} spec={leaf.panel.handle} set={set} />
          <HandlePlace s={x.s} c={x.c} path={leaf.path} />
        </>
      )}
    </div>
  );
}

export function Appliances({ x }: { x: MenuCtx }) {
  const { leaf } = useLeaf(x);
  return (
    <>
      <div class="cm-dnes">
        <PickSpace x={x} mode="in" />
      </div>
      {GROUPS.vestavby.parts.map(([title, ids]) => (
        <Fns key={title} x={x} title={title} ids={ids} />
      ))}
      <div class="cm-dnes">{leaf && <SpaceAppliance s={x.s} c={x.c} path={leaf.path} />}</div>
    </>
  );
}
