// Posuvné dveře na vlastní stránce (maketa): montáž a výplň obrázkem, křídla, koleje a překrytí. Klik na obrázek dveře
// rovnou nasadí.
import { MAX_LEAVES, MIN_LEAVES } from '@bim-light/core';
import { Num } from '../../cabinet-panel/fields.tsx';
import type { MenuCtx } from '../ctx.ts';
import type { FnId } from '../fn-texts.ts';
import { Act, Grid, Note, Section, Stepper } from '../parts.tsx';
import { FnTile } from './look.tsx';

const MOUNT: readonly (readonly [FnId, 'inset' | 'front'])[] = [
  ['posMezi', 'inset'],
  ['posPred', 'front'],
];
const FILL: readonly (readonly [FnId, 'board' | 'mirror' | 'glass'])[] = [
  ['posDeska', 'board'],
  ['posZrc', 'mirror'],
  ['posSklo', 'glass'],
];

export function SlidingPage({ x: { s, c } }: { x: MenuCtx }) {
  if (!c.corpus) return <Note>Posuvné dveře jdou nasadit na skříň s korpusem.</Note>;
  const sl = c.sliding;
  const set = (sliding: Record<string, unknown> | null) =>
    s.run('cabinet.setSliding', { cabinetId: c.id, sliding });
  return (
    <>
      <Section title="Montáž">
        <Grid>
          {MOUNT.map(([id, mount]) => (
            <FnTile key={id} id={id} on={sl?.mount === mount} run={() => set({ mount })} />
          ))}
        </Grid>
      </Section>
      <Section title="Výplň křídla">
        <Grid>
          {FILL.map(([id, fill]) => (
            <FnTile key={id} id={id} on={sl?.fill === fill} run={() => set({ fill })} />
          ))}
        </Grid>
      </Section>
      {sl ? (
        <>
          <Section title="Křídla">
            <div class="cp-row3">
              <Stepper
                label="Počet křídel"
                testid="cm-sliding-leaves"
                value={sl.leaves}
                min={MIN_LEAVES}
                max={MAX_LEAVES}
                on={(leaves) => set({ leaves })}
              />
              <Stepper
                label="Počet kolejí"
                testid="cm-sliding-tracks"
                value={sl.tracks}
                min={2}
                max={3}
                on={(tracks) => set({ tracks })}
              />
              <Num
                label="Překrytí"
                testid="cm-sliding-overlap"
                of={c.id}
                value={sl.overlap}
                on={(overlap) => set({ overlap })}
              />
            </div>
          </Section>
          <Note>Přihrádky jsou za posuvnými dveřmi: vlastní dvířka nemají, zásuvky zůstanou uvnitř.</Note>
          <Act full testid="cm-sliding-off" run={() => set(null)}>
            Sundat posuvné dveře
          </Act>
        </>
      ) : (
        <Act full main testid="cm-sliding-on" run={() => set({})}>
          Nasadit na skříň
        </Act>
      )}
    </>
  );
}
