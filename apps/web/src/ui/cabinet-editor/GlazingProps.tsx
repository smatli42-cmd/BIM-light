// Prosklená dvířka přihrádky v editoru skříně (E4c): plná / rámová / celoskleněná,
// šířka svislých a vodorovných vlysů zvlášť (pokyn uživatele), druh a tloušťka skla – cabinet.setGlazing.
import {
  GLASS_KINDS,
  GLASS_NAMES,
  laidSpaces,
  type Cabinet,
  type FrameGlazing,
  type GridPath,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { Num, Pick } from '../stair/StairFields.tsx';

const KINDS = [
  ['none', 'plná'],
  ['frame', 'rám se sklem'],
  ['frameless', 'celoskleněná'],
] as const;
const GLASS = GLASS_KINDS.map((k) => [k, GLASS_NAMES[k]] as const);

/** Šířka svislých a vodorovných vlysů zvlášť (pokyn uživatele). */
function FrameFields({ g, set }: { g: FrameGlazing; set: (p: Record<string, unknown>) => void }) {
  return (
    <>
      <Num label="Svislé vlysy (mm)" testid="glazing-stile" value={g.stile} on={(stile) => set({ stile })} />
      <Num label="Vodorovné vlysy (mm)" testid="glazing-rail" value={g.rail} on={(rail) => set({ rail })} />
    </>
  );
}

export function GlazingProps({ s, c, path }: { s: Session; c: Cabinet; path: GridPath }) {
  const sp = laidSpaces(c).spaces.find((x) => x.path.join() === path.join())?.panel;
  // Se stylem čela (A3c) prosklení nastavuje styl.
  if ((sp?.front !== 'door' && sp?.front !== 'doors') || sp.styleId) return null;
  const g = sp.glazing;
  const set = (p: Record<string, unknown>) =>
    s.run('cabinet.setGlazing', { cabinetId: c.id, path, kind: g?.kind ?? 'frame', ...p });
  return (
    <fieldset class="ib-sub" data-testid="glazing-props">
      <legend>Prosklení dvířek</legend>
      <Pick
        label="Dvířka"
        testid="glazing-kind"
        value={g?.kind ?? 'none'}
        items={KINDS}
        on={(kind) => s.run('cabinet.setGlazing', { cabinetId: c.id, path, kind })}
      />
      {g?.kind === 'frame' && <FrameFields g={g} set={set} />}
      {g && (
        <>
          <Pick
            label="Sklo"
            testid="glazing-glass"
            value={g.glass}
            items={GLASS}
            on={(glass) => set({ glass })}
          />
          <Num
            label="Tloušťka skla (mm)"
            testid="glazing-thickness"
            value={g.kind === 'frame' ? g.glassThickness : g.thickness}
            on={(v) => set(g.kind === 'frame' ? { glassThickness: v } : { thickness: v })}
          />
        </>
      )}
    </fieldset>
  );
}
