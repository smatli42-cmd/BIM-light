// Lišta nad tabulkou: která část se upravuje a její písmo, výška, řez, zarovnání a barvy. Zarovnání záhlaví, řádků
// a součtu patří vybranému sloupci, názvu a skupin celé části.
import {
  LOOK_LIMITS,
  scheduleStyle,
  columnLook,
  sheetLook,
  TABLE_ALIGNS,
  TABLE_PART_LABELS,
  type TableAlign,
} from '@bim-light/core';
import { FontPicker } from '../dimension-settings/FontPicker.tsx';
import { Button } from '../kit/Button.tsx';
import { Color, Num } from './fields.tsx';
import { forPart, partLook, partsOf, pickPart, type Look, type LookChange } from './use-look.ts';

const ALIGN: Readonly<Record<TableAlign, string>> = { left: 'Vlevo', center: 'Střed', right: 'Vpravo' };
const SIZE_STEP = 0.1;

function Parts({ l }: { l: Look }) {
  return (
    <div class="tl-inline" role="group" aria-label="Část tabulky">
      {partsOf(l.view).map((p) => (
        <button
          key={p}
          type="button"
          class="btn btn-sm tl-toggle"
          aria-pressed={p === l.pick.part}
          data-testid={`table-look-part-${p}`}
          onClick={() => pickPart(l, p)}
        >
          {TABLE_PART_LABELS[p]}
        </button>
      ))}
    </div>
  );
}

/** Zarovnání celé části, nebo vybraného sloupce. */
const byPart = (l: Look) => l.pick.part === 'title' || l.pick.part === 'group';

function alignOf(l: Look): TableAlign {
  const own = partLook(l).align;
  if (byPart(l)) return own ?? 'left';
  const column = l.pick.col && columnLook(scheduleStyle(l.m, l.def), l.def.source, l.pick.col).align;
  const number = l.view?.places?.columns.find((c) => c.key === l.pick.col)?.decimals !== undefined;
  return column || own || (number ? 'right' : 'left');
}

function Align({ l }: { l: Look }) {
  const now = l.pick.part && alignOf(l);
  const change = (align: TableAlign): LookChange =>
    byPart(l) || !l.pick.col ? forPart(l, { align }) : { columns: { [l.pick.col]: { align } } };
  return (
    <span class="tl-inline" role="group" aria-label="Zarovnání">
      {TABLE_ALIGNS.map((a) => (
        <button
          key={a}
          type="button"
          class="btn btn-sm tl-toggle"
          aria-pressed={a === now}
          data-testid={`table-look-align-${a}`}
          onClick={() => l.set(change(a))}
        >
          {ALIGN[a]}
        </button>
      ))}
    </span>
  );
}

function Size({ l }: { l: Look }) {
  const { size } = partLook(l);
  const { minimum: min, maximum: max } = LOOK_LIMITS.size;
  const set = (v: number) => l.set(forPart(l, { size: v }));
  const step = (by: number) => set(Math.min(max, Math.max(min, Number((size + by).toFixed(1)))));
  return (
    <span class="tl-inline">
      <button
        type="button"
        class="btn btn-sm"
        aria-label="Menší písmo"
        data-testid="table-look-smaller"
        disabled={size <= min}
        onClick={() => step(-SIZE_STEP)}
      >
        −
      </button>
      <Num
        label="Výška písma"
        testid="table-look-size"
        value={size}
        min={min}
        max={max}
        step={SIZE_STEP}
        on={set}
      />
      <button
        type="button"
        class="btn btn-sm"
        aria-label="Větší písmo"
        data-testid="table-look-bigger"
        disabled={size >= max}
        onClick={() => step(SIZE_STEP)}
      >
        +
      </button>
    </span>
  );
}

function Toggle(p: {
  label: string;
  testid: string;
  on: boolean;
  set: () => void;
  children: preact.JSX.Element;
}) {
  return (
    <button
      type="button"
      class="btn btn-sm tl-toggle"
      aria-label={p.label}
      title={p.label}
      aria-pressed={p.on}
      data-testid={p.testid}
      onClick={p.set}
    >
      {p.children}
    </button>
  );
}

/** Barva textu a podklad; karty a legendy podklad nemají. */
function Colors({ l }: { l: Look }) {
  const p = partLook(l);
  return (
    <>
      <label class="tl-inline">
        Text
        <Color
          l={l}
          label="Barva textu"
          testid="table-look-color"
          value={p.color ?? sheetLook(l.m.display).color}
          change={(color) => forPart(l, { color })}
        />
      </label>
      {(l.view?.places || l.pick.part === 'title') && (
        <>
          <label class="tl-inline">
            Podklad
            <Color
              l={l}
              label="Barva podkladu"
              testid="table-look-fill"
              value={p.fill ?? '#ffffff'}
              change={(fill) => forPart(l, { fill })}
            />
          </label>
          <button
            type="button"
            class="btn btn-sm tl-toggle"
            aria-pressed={!!l.pick.part && p.fill === null}
            data-testid="table-look-nofill"
            onClick={() => p.fill !== null && l.set(forPart(l, { fill: null }))}
          >
            Bez podkladu
          </button>
        </>
      )}
    </>
  );
}

const PICK_HINT = 'Klikni na část tabulky';

/** Písmo, zarovnání a barvy vybrané části; bez výběru zašedlé. */
function Tools({ l }: { l: Look }) {
  const p = partLook(l);
  const { brush, part } = l.pick;
  const full = !!l.view?.places || part === 'title';
  const toggle = (key: 'bold' | 'italic') => ({
    on: !!part && p[key],
    set: () => l.set(forPart(l, { [key]: !p[key] })),
  });
  return (
    <fieldset class="tl-inline tl-fields" disabled={!part} title={part ? undefined : PICK_HINT}>
      <FontPicker
        key={part ?? ''}
        testid="table-look-font"
        label=""
        value={p.font}
        nullLabel="Písmo výkresu"
        onSet={(font) => font !== p.font && l.set(forPart(l, { font }))}
      />
      <Size l={l} />
      {full && (
        <Toggle label="Tučné" testid="table-look-bold" {...toggle('bold')}>
          <b>B</b>
        </Toggle>
      )}
      <Toggle label="Kurzíva" testid="table-look-italic" {...toggle('italic')}>
        <i>I</i>
      </Toggle>
      {full && <Align l={l} />}
      <Colors l={l} />
      <Button
        small
        class={brush ? 'tl-toggle on' : 'tl-toggle'}
        testid="table-look-copy"
        title="Zkopíruje vzhled vybrané části na další, na kterou klikneš"
        onClick={() => l.choose({ brush: brush ? null : part })}
      >
        Přenést vzhled
      </Button>
    </fieldset>
  );
}

export const PartBar = ({ l }: { l: Look }) => (
  <div class="tl-bar" data-testid="table-look-bar">
    <div class="tl-inline">
      <Parts l={l} />
      {!l.pick.part && (
        <span class="muted" data-testid="table-look-pick-hint">
          {PICK_HINT}
        </span>
      )}
    </div>
    <Tools l={l} />
  </div>
);
