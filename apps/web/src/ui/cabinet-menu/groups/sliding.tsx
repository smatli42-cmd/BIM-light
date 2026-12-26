// Posuvné dveře na vlastní stránce (docs/navrh-posuvne-dvere.md 5): kování obrázkem řezu, výplň, křídla a překrytí,
// míry kolejnic s kótovaným řezem. Klik na obrázek dveře rovnou nasadí.
import {
  MAX_LEAVES,
  MIN_LEAVES,
  SLIDING_MEASURE_KEYS,
  slidingFacts,
  slidingMount,
  type SlidingDoors,
  type SlidingSystem,
} from '@bim-light/core';
import { Num, type DimKey } from '../../cabinet-panel/fields.tsx';
import type { MenuCtx } from '../ctx.ts';
import type { FnId } from '../fn-texts.ts';
import { Act, Grid, Note, Section, Stepper } from '../parts.tsx';
import { OverlapPic, SlidingSectionPic } from '../sliding-pic.tsx';
import { FnTile } from './look.tsx';

const SYSTEM: readonly (readonly [FnId, SlidingSystem])[] = [
  ['posMezi', 'board'],
  ['posRam', 'frame'],
  ['posPred', 'front'],
  ['posMala', 'small'],
  ['posMalaPred', 'smallFront'],
];
const FILL: readonly (readonly [FnId, 'board' | 'mirror' | 'glass'])[] = [
  ['posDeska', 'board'],
  ['posZrc', 'mirror'],
  ['posSklo', 'glass'],
];

type Set = (sliding: Record<string, unknown> | null) => void;

export function SlidingPage({ x }: { x: MenuCtx }) {
  const { s, c } = x;
  if (!c.corpus) return <Note>Posuvné dveře jdou nasadit na skříň s korpusem.</Note>;
  const sl = c.sliding;
  const set: Set = (sliding) => void s.run('cabinet.setSliding', { cabinetId: c.id, sliding });
  return (
    <>
      <Section title="Kování (řez kolejnicí)">
        <Grid>
          {SYSTEM.map(([id, system]) => (
            <FnTile key={id} id={id} on={sl?.system === system} run={() => set({ system })} />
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
          <Leaves x={x} sl={sl} set={set} />
          <Measures x={x} sl={sl} set={set} />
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

interface Part {
  readonly x: MenuCtx;
  readonly sl: SlidingDoors;
  readonly set: Set;
}

/** Křídla: počty a překrytí na šířku, mezera v hloubce; obrázek shora obojí odlišuje. */
function Leaves({ x: { c }, sl, set }: Part) {
  const facts = slidingFacts(c);
  return (
    <Section title="Křídla shora">
      {facts && <OverlapPic overlap={sl.overlap} gap={facts.gap} />}
      <div class="cp-row2">
        <Num
          label="Překrytí na šířku"
          testid="cm-sliding-overlap"
          dim="O"
          of={c.id}
          value={sl.overlap}
          on={(overlap) => set({ overlap })}
        />
        {facts && (
          <Num
            label="Mezera v hloubce"
            testid="cm-sliding-gap"
            dim="S"
            of={c.id}
            value={facts.gap}
            on={(gap) => set({ gap })}
          />
        )}
      </div>
      <div class="cp-row2">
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
          max={slidingMount(sl) === 'front' ? 2 : 3}
          on={(tracks) => set({ tracks })}
        />
      </div>
    </Section>
  );
}

/** Míry kolejnic: kótovaný řez a pole; bez ruční hodnoty platí míra podle kování. */
function Measures({ x: { c }, sl, set }: Part) {
  const facts = slidingFacts(c);
  if (!facts) return null;
  const field = (label: string, id: string, key: string, dim: DimKey, value: number) => (
    <Num
      label={label}
      testid={`cm-sliding-${id}`}
      dim={dim}
      of={c.id}
      value={value}
      on={(v) => set({ [key]: v })}
    />
  );
  const own = SLIDING_MEASURE_KEYS.some((k) => sl[k] !== undefined);
  const front = slidingMount(sl) === 'front';
  return (
    <Section title="Kolejnice v řezu">
      <SlidingSectionPic c={c} />
      {field(
        front ? 'Od korpusu k zadnímu křídlu' : 'Od přední hrany boku',
        'setback',
        'setback',
        'P',
        facts.setback,
      )}
      <div class="cp-row2">
        {field('Horní: šířka', 'top-w', 'topRailWidth', 'W', facts.topRail.width)}
        {field('Horní: výška', 'top-h', 'topRailHeight', 'H', facts.topRail.height)}
      </div>
      <div class="cp-row2">
        {field('Dolní: šířka', 'bottom-w', 'bottomRailWidth', 'D', facts.bottomRail.width)}
        {field('Dolní: výška', 'bottom-h', 'bottomRailHeight', 'R', facts.bottomRail.height)}
      </div>
      {facts.notes.map((n) => (
        <Note key={n}>{n}</Note>
      ))}
      {own && (
        <Act
          full
          testid="cm-sliding-auto"
          run={() => set(Object.fromEntries(SLIDING_MEASURE_KEYS.map((k) => [k, null])))}
        >
          Vrátit míry podle kování
        </Act>
      )}
    </Section>
  );
}
