// Pole textu a popisky v info boxu vybrané 2D kresby (připomínka uživatele 2026-12-12: „u textu nejde menit
// pismo, velikost pisma, barva pisma … popiska take“): text, písmo, výška v mm na papíře, tučně, kurzíva,
// zarovnání (text), barva textu a zakončení (popiska). Vše jedním příkazem draft.update pro všechny vybrané.
import { type DraftItem, type LabelMarker, type TextAlign } from '@bim-light/core';
import { FontPicker } from '../dimension-settings/FontPicker.tsx';
import { LabelLinkRows } from './LabelLinkRows.tsx';

type TextShape = Extract<DraftItem['shape'], { kind: 'text' | 'label' }>;

const ALIGN_NAMES: Record<TextAlign, string> = { left: 'Vlevo', center: 'Na střed', right: 'Vpravo' };
const MARKER_NAMES: Record<LabelMarker, string> = { dot: 'Tečka', arrow: 'Šipka', none: 'Bez zakončení' };

const isText = (d: DraftItem): d is DraftItem & { shape: TextShape } =>
  d.shape.kind === 'text' || d.shape.kind === 'label';

type LabelShape = Extract<TextShape, { kind: 'label' }>;
type On = (patch: Record<string, unknown>) => void;

/** Pole písma pro vybrané texty a popisky; null, když výběr žádný text nemá. */
export function TextFields(p: { items: readonly DraftItem[]; on: On; show?: (text: string) => string }) {
  const texts = p.items.filter(isText);
  const first = texts[0]?.shape;
  if (!first || texts.length !== p.items.length) return null;
  const allText = texts.every((d) => d.shape.kind === 'text');
  const allLabel = texts.every((d) => d.shape.kind === 'label');
  return (
    <>
      {texts.length === 1 && <TextInput v={first} on={p.on} show={p.show} />}
      <FontRows v={first} on={p.on} />
      {allText && first.kind === 'text' && (
        <Choice
          testid="draft-align"
          label="Zarovnání"
          names={ALIGN_NAMES}
          value={first.align ?? 'left'}
          on={(align) => p.on({ align })}
        />
      )}
      {allLabel && first.kind === 'label' && (
        <LabelRows labels={texts.map((d) => d.shape as LabelShape)} on={p.on} />
      )}
    </>
  );
}

/** Text; `show` = jak text ukázat (razítko: pole česky {Číslo výkresu} místo klíče, výkresy V3). */
function TextInput({ v, on, show }: { v: TextShape; on: On; show?: ((text: string) => string) | undefined }) {
  return (
    <label>
      Text
      <input
        data-testid="draft-text"
        value={show ? show(v.text) : v.text}
        onChange={(e) => e.currentTarget.value.trim() && on({ text: e.currentTarget.value })}
      />
    </label>
  );
}

function Check(p: { testid: string; label: string; value: boolean; on: (v: boolean) => void }) {
  return (
    <label class="check">
      <input
        type="checkbox"
        data-testid={p.testid}
        checked={p.value}
        onChange={(e) => p.on(e.currentTarget.checked)}
      />
      {p.label}
    </label>
  );
}

function Choice(p: {
  testid: string;
  label: string;
  names: Record<string, string>;
  value: string;
  on: (v: string) => void;
}) {
  return (
    <label>
      {p.label}
      <select data-testid={p.testid} value={p.value} onChange={(e) => p.on(e.currentTarget.value)}>
        {Object.entries(p.names).map(([k, n]) => (
          <option key={k} value={k}>
            {n}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Písmo, výška, tučně, kurzíva (text i popiska). */
function FontRows({ v, on }: { v: TextShape; on: On }) {
  return (
    <>
      <FontPicker
        testid="draft-font"
        label="Písmo"
        value={v.font ?? null}
        nullLabel="písmo stylu"
        onSet={(font) => on({ font })}
      />
      <label>
        Výška písma (mm)
        <input
          type="number"
          min={1}
          max={20}
          step={0.5}
          data-testid="draft-height"
          value={v.height}
          onChange={(e) => {
            const h = Number(e.currentTarget.value);
            if (h >= 1 && h <= 20) on({ height: h });
          }}
        />
      </label>
      <Check testid="draft-bold" label="Tučně" value={v.bold === true} on={(bold) => on({ bold })} />
      <Check
        testid="draft-italic"
        label="Kurzíva"
        value={v.italic === true}
        on={(italic) => on({ italic })}
      />
    </>
  );
}

/** Barva textu popisky (zvlášť od čáry), zakončení na hrotu a u popisky nábytku její údaje. */
function LabelRows({ labels, on }: { labels: readonly LabelShape[]; on: On }) {
  const v = labels[0] as LabelShape;
  return (
    <>
      <label class="check">
        <input
          type="checkbox"
          data-testid="draft-text-color-own"
          checked={!!v.textColor}
          onChange={(e) => on({ textColor: e.currentTarget.checked ? '#000000' : null })}
        />
        Barva textu jiná než čáry
        {v.textColor && (
          <input
            type="color"
            data-testid="draft-text-color"
            value={v.textColor}
            onChange={(e) => on({ textColor: e.currentTarget.value })}
          />
        )}
      </label>
      {/* Kolečko popisky nábytku zakončení čáry nemá (stejně jako popiska okna). */}
      {!labels.some((x) => x.link) && (
        <Choice
          testid="draft-marker"
          label="Zakončení"
          names={MARKER_NAMES}
          value={v.marker ?? 'dot'}
          on={(marker) => on({ marker })}
        />
      )}
      {labels.every((x) => x.link) && <LabelLinkRows labels={labels} on={on} />}
    </>
  );
}
