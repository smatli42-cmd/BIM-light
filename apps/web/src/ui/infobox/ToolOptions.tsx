// Volby nástrojů v info boxu (koncepce rozhraní, část 2 D): metoda výběru a mřížka u nástroje Výběr,
// kopie a pole u příkazů nad výběrem.
import { GroupCopyChoice } from './GroupCopyChoice.tsx';
import type { Session } from '../../session/session.ts';
import { activeSectionId } from '../../session/section-windows.ts';
import { Section } from './Section.tsx';
import { Input } from '../kit/Input.tsx';

function Check(props: { label: string; testid?: string; checked: boolean; onSet: (v: boolean) => void }) {
  return (
    <label class="check">
      <input
        type="checkbox"
        data-testid={props.testid}
        checked={props.checked}
        onChange={(e) => props.onSet(e.currentTarget.checked)}
      />
      {props.label}
    </label>
  );
}

/** Nástroj Výběr bez výběru: co jde vybírat, mřížka. */
export function SelectOptions({ s }: { s: Session }) {
  const set = (fn: () => void) => (fn(), s.changed());
  return (
    <Section title="Metoda výběru" info="Co jde vybrat klikem a rámečkem.">
      <Check
        label="Vybírat stěny"
        testid="filter-walls"
        checked={s.filter.walls}
        onSet={(v) => set(() => (s.filter = { ...s.filter, walls: v }))}
      />
      <Check
        label="Vybírat kóty"
        testid="filter-dims"
        checked={s.filter.dimensions}
        onSet={(v) => set(() => (s.filter = { ...s.filter, dimensions: v }))}
      />
      <Check
        label="Vybírat desky"
        testid="filter-slabs"
        checked={s.filter.slabs}
        onSet={(v) => set(() => (s.filter = { ...s.filter, slabs: v }))}
      />
      <Check
        label="Vybírat místnosti"
        testid="filter-rooms"
        checked={s.filter.rooms}
        onSet={(v) => set(() => (s.filter = { ...s.filter, rooms: v }))}
      />
    </Section>
  );
}

/** Příkazy nad výběrem: kopie, počet a druh pole. */
export function CommandOptions({ s }: { s: Session }) {
  const set = (fn: () => void) => (fn(), s.changed());
  // Počet platí hned při psaní (náhled), ale jen platný: vymazané pole čeká na další číslici.
  const count = (e: { currentTarget: HTMLInputElement }) => {
    const n = Math.round(Number(e.currentTarget.value));
    if (n >= 2) set(() => (s.options.arrayCount = n));
  };
  return (
    <Section title="Volby příkazu">
      <GroupCopyChoice s={s} />
      <Check
        label="Otočit kopii"
        testid="opt-copy"
        checked={s.options.copy}
        onSet={(v) => set(() => (s.options.copy = v))}
      />
      <label>
        Pole – počet
        <Input
          data-testid="opt-array-count"
          type="number"
          min={2}
          value={s.options.arrayCount}
          onInput={count}
          onChange={count}
        />
      </label>
      <Check
        label="Radiální pole"
        testid="opt-radial"
        checked={s.options.arrayRadial}
        onSet={(v) => set(() => (s.options.arrayRadial = v))}
      />
      <MoveCopyOptions s={s} />
      <label>
        Rozdělit – mezera (mm)
        <input
          data-testid="opt-split-gap"
          type="number"
          min={0}
          step={10}
          value={s.options.splitGap}
          onInput={(e) => set(() => (s.options.splitGap = Math.max(0, Number(e.currentTarget.value) || 0)))}
        />
      </label>
    </Section>
  );
}

/** Pole po rozteči / celkové délce a vícenásobná kopie od originálu / poslední kopie. */
function MoveCopyOptions({ s }: { s: Session }) {
  const set = (fn: () => void) => (fn(), s.changed());
  return (
    <>
      <p class="muted">Pole – vzdálenost</p>
      <Radios
        name="array-mode"
        value={s.options.arrayMode}
        options={ARRAY_MODE}
        onPick={(v) => set(() => (s.options.arrayMode = v))}
      />
      <p class="muted">Další kopie od</p>
      <Radios
        name="copy-from"
        value={s.options.copyFrom}
        options={COPY_FROM}
        onPick={(v) => set(() => (s.options.copyFrom = v))}
      />
    </>
  );
}

type Opt<T> = { value: T; label: string; testid: string };

const ARRAY_MODE: Opt<'spacing' | 'distribute'>[] = [
  { value: 'spacing', label: 'rozteč (mezi kopiemi)', testid: 'opt-array-spacing' },
  { value: 'distribute', label: 'celková délka (rozdělit)', testid: 'opt-array-distribute' },
];
const COPY_FROM: Opt<'original' | 'last'>[] = [
  { value: 'original', label: 'originálu (základní bod)', testid: 'opt-copy-original' },
  { value: 'last', label: 'poslední kopie', testid: 'opt-copy-last' },
];

function Radios<T extends string>(p: { name: string; value: T; options: Opt<T>[]; onPick: (v: T) => void }) {
  return (
    <>
      {p.options.map((o) => (
        <label class="check" key={o.value}>
          <input
            type="radio"
            name={p.name}
            data-testid={o.testid}
            checked={p.value === o.value}
            onChange={() => p.onPick(o.value)}
          />
          {o.label}
        </label>
      ))}
    </>
  );
}

const PICK: Opt<'faces' | 'wall'>[] = [
  { value: 'faces', label: 'Líce a hrany (jednotlivě)', testid: 'dim-pick-faces' },
  { value: 'wall', label: 'Celou stěnu (řetěz)', testid: 'dim-pick-wall' },
];
const SLOPE_DIR: Opt<Session['options']['slopeDimDir']>[] = [
  { value: 'auto', label: 'Podle cílů (rovnoběžné kolmo)', testid: 'slope-dim-auto' },
  { value: 'aligned', label: 'Kolmo k šikmině', testid: 'slope-dim-aligned' },
  { value: 'vertical', label: 'Svisle', testid: 'slope-dim-vertical' },
  { value: 'horizontal', label: 'Vodorovně', testid: 'slope-dim-horizontal' },
];
const ARC: Opt<'radius' | 'diameter'>[] = [
  { value: 'radius', label: 'Poloměr (R)', testid: 'arc-dim-radius' },
  { value: 'diameter', label: 'Průměr (⌀)', testid: 'arc-dim-diameter' },
];

/** Nástroj Kóta: co se kótuje (Revit „Vybrat: jednotlivé reference / celé stěny“) a kóta oblouku. */
export function DimensionOptions({ s }: { s: Session }) {
  const set = (fn: () => void) => (fn(), s.changed());
  const o = s.options;
  if (activeSectionId(s))
    return (
      <Section
        title="Směr na šikmé střeše"
        info="Mezi rovnoběžnými líci a vrstvami střechy: kolmo k nim, svisle, nebo vodorovně. Za kreslení ho mění Tab."
      >
        <Radios
          name="slope-dim-dir"
          value={o.slopeDimDir}
          options={SLOPE_DIR}
          onPick={(v) => set(() => (o.slopeDimDir = v))}
        />
      </Section>
    );
  return (
    <>
      <Section title="Co kótovat" info="Celou stěnu: klik na stěnu u líce, druhý klik položí řetěz.">
        <Radios name="dim-pick" value={o.dimPick} options={PICK} onPick={(v) => set(() => (o.dimPick = v))} />
        {o.dimPick === 'wall' && (
          <Check
            label="i šířky všech stěn (rohy, příčky)"
            testid="dim-walls"
            checked={o.dimWalls}
            onSet={(v) => set(() => (o.dimWalls = v))}
          />
        )}
      </Section>
      {o.dimPick === 'faces' && (
        <Section
          title="Kóta oblouku"
          info="Klik na líc obloukové stěny a pak do volného místa vloží tuto kótu."
        >
          <Radios name="arc-dim" value={o.arcDim} options={ARC} onPick={(v) => set(() => (o.arcDim = v))} />
        </Section>
      )}
    </>
  );
}
