// Pole textu a popisky v info boxu vybrané 2D kresby (připomínka uživatele 2026-12-12: „u textu nejde menit
// pismo, velikost pisma, barva pisma … popiska take“): text, písmo, výška v mm na papíře, tučně, kurzíva,
// zarovnání (text), barva textu a zakončení (popiska). Vše jedním příkazem draft.update pro všechny vybrané.
import { type DraftItem, type LabelMarker, type TextAlign } from '@bim-light/core';
import { FontPicker } from '../dimension-settings/FontPicker.tsx';
import { Input } from '../kit/Input.tsx';
import { common, MIXED, MixedOption, Tick } from '../kit/mixed.tsx';
import { refuseNumber, typedNumber } from '../kit/typed-number.ts';
import { slovo } from '../../session/sada-okna.ts';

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
      <FontRows texts={texts.map((d) => d.shape)} on={p.on} />
      {allText && first.kind === 'text' && (
        <Choice
          testid="draft-align"
          label="Zarovnání"
          names={ALIGN_NAMES}
          value={common(texts, ({ shape: x }) => (x.kind === 'text' ? (x.align ?? 'left') : undefined))}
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
      <Input
        data-testid="draft-text"
        value={show ? show(v.text) : v.text}
        onChange={(e) => {
          const text = e.currentTarget.value;
          if (text.trim()) on({ text });
          else refuseNumber('Text nejde nechat prázdný.');
        }}
      />
    </label>
  );
}

function Check(p: { testid: string; label: string; value: boolean | undefined; on: (v: boolean) => void }) {
  return (
    <label class="check">
      <Tick testid={p.testid} checked={p.value} on={p.on} />
      {p.label}
    </label>
  );
}

function Choice(p: {
  testid: string;
  label: string;
  names: Record<string, string>;
  value: string | undefined;
  on: (v: string) => void;
}) {
  return (
    <label>
      {p.label}
      <select data-testid={p.testid} value={p.value ?? MIXED} onChange={(e) => p.on(e.currentTarget.value)}>
        <MixedOption on={p.value === undefined} />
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
function FontRows({ texts, on }: { texts: readonly TextShape[]; on: On }) {
  const font = common(texts, (x) => x.font ?? null);
  const height = common(texts, (x) => x.height);
  return (
    <>
      <FontPicker
        testid="draft-font"
        label="Písmo"
        value={font ?? null}
        nullLabel={font === undefined ? MIXED : slovo('písmo stylu', 'písmo sady')}
        onSet={(font) => on({ font })}
      />
      <label>
        Výška písma (mm)
        <Input
          type="number"
          min={1}
          max={20}
          step={0.5}
          data-testid="draft-height"
          value={height ?? ''}
          mixed={height === undefined}
          onChange={(e) => {
            const h = typedNumber(e.currentTarget.value, { min: 1, max: 20 });
            if (Number.isFinite(h)) on({ height: h });
          }}
        />
      </label>
      <Check
        testid="draft-bold"
        label="Tučně"
        value={common(texts, (x) => x.bold === true)}
        on={(bold) => on({ bold })}
      />
      <Check
        testid="draft-italic"
        label="Kurzíva"
        value={common(texts, (x) => x.italic === true)}
        on={(italic) => on({ italic })}
      />
    </>
  );
}

/** Barva textu popisky (zvlášť od čáry), zakončení na hrotu. */
function LabelRows({ labels, on }: { labels: readonly LabelShape[]; on: On }) {
  const color = common(labels, (x) => x.textColor);
  return (
    <>
      <label class="check">
        <Tick
          testid="draft-text-color-own"
          checked={common(labels, (x) => !!x.textColor)}
          on={(own) => on({ textColor: own ? '#000000' : null })}
        />
        Barva textu jiná než čáry
        {color && (
          <input
            type="color"
            data-testid="draft-text-color"
            value={color}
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
          value={common(labels, (x) => x.marker ?? 'dot')}
          on={(marker) => on({ marker })}
        />
      )}
    </>
  );
}
