// Sekce Písmo, čára a výplň (maketa P16): převzatá hodnota je šedě „podle stylu“, vlastní ji nahradí.
import { LABEL_LIMITS, viewDrawingFont, viewTextSettings, type LabelType } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { FontPicker } from '../dimension-settings/FontPicker.tsx';
import { IconButton } from '../icons/Icon.tsx';
import { mm, widthOf } from '../infobox/LineLook.tsx';
import { Chevron } from '../kit/Chevron.tsx';
import { Popover } from '../kit/Popover.tsx';
import { ColorField, Field, Seg } from './parts.tsx';
import { num } from './texts.ts';
import { Input } from '../kit/Input.tsx';
import { typedNumber } from '../kit/typed-number.ts';
import { slovo } from '../../session/sada-okna.ts';

type Upd = (patch: Record<string, unknown>) => void;
interface Props {
  s: Session;
  type: LabelType;
  /** Pero, které dá popisce styl výkresu. */
  stylePen: number;
  upd: Upd;
}

/** Písmo výkresu podle stylu prvního pohledu projektu. */
function styleFont(s: Session): string {
  const view = Object.values(s.model.views)[0];
  if (!view) return 'písmo výkresu';
  return viewTextSettings(s.model.display, view).fontFamily ?? viewDrawingFont(s.model.display, view);
}

function FontField({ s, type, upd }: Props) {
  const font = type.text.font;
  return (
    <Field label="Písmo">
      <Popover
        card
        class={`le-select${font ? '' : ' le-inherit'}`}
        testid="label-font-open"
        button={
          <>
            <span>{font ?? `${slovo('podle stylu', 'podle sady')} – ${styleFont(s)}`}</span>
            <Chevron />
          </>
        }
      >
        {(close) => (
          <FontPicker
            testid="label-font"
            label="Písmo"
            value={font}
            nullLabel={slovo('podle stylu', 'podle sady')}
            onSet={(f) => (upd({ font: f }), close())}
          />
        )}
      </Popover>
    </Field>
  );
}

function Check(p: { label: string; testid: string; value: boolean; on: (v: boolean) => void }) {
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

function HeightField({ type, upd }: Props) {
  const own = type.text.height;
  const { min, max } = LABEL_LIMITS.text;
  return (
    <Field label="Výška písma">
      <span class="le-inline">
        <span class="ib5-unit" data-unit="mm">
          <Input
            type="text"
            inputMode="decimal"
            aria-label="Výška písma"
            data-testid="label-text-height"
            placeholder={num(type.size.mm / type.size.ratio)}
            value={own === null ? '' : num(own)}
            onChange={(e) => {
              const text = e.currentTarget.value;
              if (!text.trim()) return void (own !== null && upd({ textHeight: null }));
              const h = typedNumber(text, { min, max });
              if (Number.isFinite(h)) upd({ textHeight: h });
              e.currentTarget.value = own === null ? '' : num(own);
            }}
          />
        </span>
        {own === null ? (
          <span class="le-hint le-oneline">podle velikosti</span>
        ) : (
          <IconButton
            icon="undo"
            label="Zpět podle velikosti popisky"
            testid="label-text-height-auto"
            onClick={() => upd({ textHeight: null })}
          />
        )}
        <span class="le-push" />
        <Check label="Tučně" testid="label-bold" value={type.text.bold} on={(bold) => upd({ bold })} />
        <Check
          label="Kurzíva"
          testid="label-italic"
          value={type.text.italic}
          on={(italic) => upd({ italic })}
        />
      </span>
    </Field>
  );
}

function PenField({ s, type, stylePen, upd }: Props) {
  const pens = s.model.display.penTable.pens.map((x) => x.pen);
  return (
    <Field label="Pero čáry">
      <select
        class={type.pen === null ? 'le-inherit' : ''}
        data-testid="label-pen"
        value={type.pen ?? ''}
        onChange={(e) => upd({ pen: Number(e.currentTarget.value) || null })}
      >
        <option value="">
          {slovo('podle stylu', 'podle sady')} – pero {stylePen} ({mm(widthOf(s, stylePen))})
        </option>
        {pens.map((n) => (
          <option key={n} value={n}>
            pero {n} ({mm(widthOf(s, n))})
          </option>
        ))}
      </select>
    </Field>
  );
}

function FillField({ type, upd }: Props) {
  const { fill } = type.shape;
  const own = fill !== null && fill !== 'paper';
  return (
    <Field label="Výplň">
      <span class="le-inline">
        <Seg
          testid="label-fill"
          value={own ? 'own' : (fill ?? 'none')}
          options={[
            ['none', 'Bez výplně'],
            ['paper', 'Barva papíru'],
            ['own', 'Vlastní…'],
          ]}
          on={(v) => upd({ fill: v === 'none' ? null : v === 'paper' ? 'paper' : '#e8eefb' })}
        />
        {own && (
          <input
            type="color"
            aria-label="Barva výplně"
            data-testid="label-fill-color"
            value={fill}
            onChange={(e) => upd({ fill: e.currentTarget.value })}
          />
        )}
      </span>
    </Field>
  );
}

export function TextSection(p: Props) {
  return (
    <>
      <FontField {...p} />
      <HeightField {...p} />
      <Field label="Barva textu">
        <ColorField
          testid="label-text-color"
          value={p.type.text.color}
          on={(textColor) => p.upd({ textColor })}
        />
      </Field>
      <PenField {...p} />
      <FillField {...p} />
    </>
  );
}
