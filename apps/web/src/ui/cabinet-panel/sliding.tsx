// Posuvné dveře skříně ve skupině Čela (STAV-nabytek-atyp „Posuvné dveře“): zapnout / vypnout, počet křídel,
// montáž, výplň a počet kolejí. Vše volá příkaz jádra cabinet.setSliding (jeden krok Zpět).
import { MAX_LEAVES, MIN_LEAVES } from '@bim-light/core';
import { flag } from '../../flags.ts';
import { Seg } from '../stair/StairFields.tsx';
import { Cap, Step, Sub } from './fields.tsx';
import type { PanelCtx } from './CabinetPanel.tsx';

const KIND = [
  ['hinged', 'Otvíravá dvířka'],
  ['sliding', 'Posuvné dveře'],
] as const;
const MOUNT = [
  ['inset', 'Mezi boky'],
  ['front', 'Před korpusem'],
] as const;
const FILL = [
  ['board', 'Deska'],
  ['mirror', 'Zrcadlo'],
  ['glass', 'Sklo'],
] as const;
const TRACKS = [
  ['2', '2 koleje'],
  ['3', '3 koleje'],
] as const;

export function SlidingDoors({ ctx }: { ctx: PanelCtx }) {
  const { c, s } = ctx;
  if (!flag('posuvne-dvere') || !c.corpus) return null;
  const sl = c.sliding;
  const set = (sliding: Record<string, unknown> | null) =>
    s.run('cabinet.setSliding', { cabinetId: c.id, sliding });
  return (
    <>
      <Sub note="celé čelo skříně">Dveře skříně</Sub>
      <Seg
        testid="cp-sliding"
        value={sl ? 'sliding' : 'hinged'}
        items={KIND}
        on={(v) => set(v === 'sliding' ? {} : null)}
      />
      {sl && (
        <>
          <Step
            label="Křídel"
            testid="cp-sliding-leaves"
            value={sl.leaves}
            min={MIN_LEAVES}
            max={MAX_LEAVES}
            on={(leaves) => set({ leaves })}
          />
          <Seg testid="cp-sliding-mount" value={sl.mount} items={MOUNT} on={(mount) => set({ mount })} />
          <Seg testid="cp-sliding-fill" value={sl.fill} items={FILL} on={(fill) => set({ fill })} />
          <Seg
            testid="cp-sliding-tracks"
            value={String(sl.tracks)}
            items={TRACKS}
            on={(v) => set({ tracks: Number(v) })}
          />
          <Cap>
            Přihrádky jsou za posuvnými dveřmi: vlastní dvířka nemají, zásuvky zůstanou jako vnitřní. Překryv
            křídel {sl.overlap} mm.
          </Cap>
        </>
      )}
    </>
  );
}
