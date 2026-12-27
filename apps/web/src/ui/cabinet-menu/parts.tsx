// Stavební kousky panelu nábytku podle schválené makety: dlaždice funkce, řádek s obrázkem, část s nadpisem, šipka
// zpět, krokovač a přepínač. Rozměry má styles/cabinet-menu.css.
import type { ComponentChildren } from 'preact';
import type { GroupId } from './catalog.ts';
import { GROUPS } from './catalog.ts';
import { FN, type FnId, type FnText } from './fn-texts.ts';
import { openGroup } from './open.ts';
import { Pic } from './Pic.tsx';
import { Less, Place, stepTitle } from './step-tile.tsx';
import { lessKey, press, TARGETS, usable, type Ctx } from './targets.ts';

export const ICONS = {
  next: 'M6 3l5 5-5 5',
  back: 'M10 3L5 8l5 5',
  close: 'M4 4l8 8M12 4l-8 8',
  trash: 'M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 8.5h5.8l.6-8.5M6.8 7v3.6M9.2 7v3.6',
  find: 'M7 12A5 5 0 1 0 7 2a5 5 0 0 0 0 10zM11 11l3 3',
  locked: 'M3.5 7.5h9V14h-9zM5.5 7.5V5a2.5 2.5 0 0 1 5 0v2.5',
  unlocked: 'M3.5 7.5h9V14h-9zM5.5 7.5V5a2.5 2.5 0 0 1 4.8-1',
} as const;

export const Glyph = ({ d }: { d: keyof typeof ICONS }) => (
  <svg class="cm-i" viewBox="0 0 16 16" aria-hidden="true">
    <path d={ICONS[d]} />
  </svg>
);

/** Obrázková dlaždice: kresba, název a poznámka. */
export function Tile(p: {
  testid: string;
  name: string;
  note?: string | undefined;
  pic: string | ComponentChildren;
  on?: boolean | undefined;
  title?: string | undefined;
  run: (e: MouseEvent) => void;
}) {
  return (
    <button
      type="button"
      class="cp-b cm-t"
      data-testid={p.testid}
      aria-pressed={p.on}
      title={p.title}
      onClick={p.run}
    >
      {typeof p.pic === 'string' ? <Pic name={p.pic} /> : p.pic}
      <span>{p.name}</span>
      {p.note && <small>{p.note}</small>}
    </button>
  );
}

export const picOf = (id: FnId) => (FN[id] as FnText).pic ?? id;

/** Dlaždice funkce; funkce bez cíle nebo bez smyslu u dnešního výběru se neukáže. */
export function Fn({ x, id, note }: { x: Ctx; id: FnId; note?: string }) {
  const t = TARGETS[id];
  if (!t || !usable(x, id)) return null;
  const text: FnText = FN[id];
  const tile = (
    <Tile
      testid={`cm-fn-${id}`}
      name={text.name}
      note={note ?? t.note?.(x) ?? text.note}
      pic={picOf(id)}
      on={t.on?.(x)}
      title={stepTitle(id)}
      run={(e) => press(x, id, lessKey(e))}
    />
  );
  const place = (t.canPlace?.(x) ?? true) && t.place;
  if (!t.count && !place) return tile;
  return (
    <div class="cm-tw">
      {tile}
      <Less x={x} id={id} />
      {place && <Place x={x} id={id} run={place} />}
    </div>
  );
}

/** Mřížka funkcí s nadpisem; když žádná není k použití, nic. */
export function Fns({ x, title, ids }: { x: Ctx; title?: string; ids: readonly FnId[] }) {
  const use = ids.filter((id) => usable(x, id));
  if (!use.length) return null;
  return (
    <Section title={title}>
      <Grid>
        {use.map((id) => (
          <Fn key={id} x={x} id={id} />
        ))}
      </Grid>
    </Section>
  );
}

export const Grid = ({ children, kind }: { children: ComponentChildren; kind?: string }) => (
  <div class={`cm-dl${kind ? ` ${kind}` : ''}`}>{children}</div>
);

export const GroupTile = ({ x, g }: { x: Ctx; g: GroupId }) => (
  <Tile
    testid={`cm-group-${g}`}
    name={GROUPS[g].name}
    pic={GROUPS[g].pic}
    run={() => openGroup(x.s, x.c, g)}
  />
);

export const Section = (p: { title?: string | undefined; children: ComponentChildren }) => (
  <section>
    {p.title && <h3>{p.title}</h3>}
    {p.children}
  </section>
);

/** Řádek s obrázkem, názvem a souhrnem (Nastavit, seznam skupin v široké podobě). */
export const Row = (p: {
  testid: string;
  name: string;
  pic: string;
  note?: string | undefined;
  current?: boolean;
  run: () => void;
}) => (
  <button
    type="button"
    class="cp-b cm-rad"
    data-testid={p.testid}
    aria-current={p.current ? 'true' : undefined}
    onClick={p.run}
  >
    <Pic name={p.pic} />
    <span>
      <b>{p.name}</b>
      {p.note && <small>{p.note}</small>}
    </span>
    <Glyph d="next" />
  </button>
);

export const Note = ({ children }: { children: ComponentChildren }) => <p class="cm-pozn">{children}</p>;

export const Act = (p: {
  testid: string;
  full?: boolean;
  /** Hlavní krok stránky (plná barva). */
  main?: boolean;
  on?: boolean;
  run: () => void;
  children: ComponentChildren;
}) => (
  <button
    type="button"
    class={`cp-b cm-b${p.full ? ' ful' : ''}${p.main ? ' hlavni' : ''}`}
    data-testid={p.testid}
    aria-pressed={p.on}
    onClick={p.run}
  >
    {p.children}
  </button>
);

/** Krokovač − hodnota + s popiskem nad ním. */
/** Zaškrtnutí myší pustí klávesnici: Esc, Delete a mezerník pak zase patří programu, ne poli. Tab a mezerník ho nechají. */
export function releaseKeys(e: MouseEvent) {
  const t = e.target as HTMLElement | null;
  if (e.detail > 0) t?.blur?.();
}

export function Stepper(p: {
  label: string;
  testid: string;
  value: number;
  min: number;
  max: number;
  on: (v: number) => void;
}) {
  const b = (by: 1 | -1, sign: string, id: string) => (
    <button
      type="button"
      class="cp-b"
      data-testid={`${p.testid}-${id}`}
      aria-label={`${p.label} ${by < 0 ? 'méně' : 'více'}`}
      disabled={by < 0 ? p.value <= p.min : p.value >= p.max}
      onClick={() => p.on(p.value + by)}
    >
      {sign}
    </button>
  );
  return (
    <div class="cm-f">
      <span>{p.label}</span>
      <div class="cm-krok">
        {b(-1, '−', 'minus')}
        <output data-testid={p.testid}>{p.value}</output>
        {b(1, '+', 'plus')}
      </div>
    </div>
  );
}

/** Přepínač dvou voleb (záložky, směr); vybraná je bílá. */
export function Tabs<V extends string>(p: {
  testid: string;
  label: string;
  value: V;
  items: readonly (readonly [V, string])[];
  on: (v: V) => void;
}) {
  return (
    <div class="cm-seg" role="group" aria-label={p.label}>
      {p.items.map(([v, name]) => (
        <button
          key={v}
          type="button"
          class="cp-b"
          data-testid={`${p.testid}-${v}`}
          aria-pressed={v === p.value}
          onClick={() => p.on(v)}
        >
          {name}
        </button>
      ))}
    </div>
  );
}
