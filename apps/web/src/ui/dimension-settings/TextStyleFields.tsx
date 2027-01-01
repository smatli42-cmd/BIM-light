// Texty a popisky stylu (připomínka uživatele 2026-12-12; obdoba Revit Text Type): výchozí výška písma nových
// textů a popisek 2D kresby a písmo textů bez vlastního písma. Položka kresby `text.draft` (Ctrl+Z vrátí).
import { viewTextSettings } from '@bim-light/core';
import { setLookItems, type LookView } from '../../session/look-items.ts';
import type { Session } from '../../session/session.ts';
import { FontPicker } from './FontPicker.tsx';
import { Input } from '../kit/Input.tsx';
import { useRange } from '../kit/use-range.tsx';
import { slovo } from '../../session/sada-okna.ts';

const HEIGHT = { min: 1, max: 20 };

export function TextStyleFields({ s, v }: { s: Session; v: LookView }) {
  const t = viewTextSettings(s.model.display, v);
  const range = useRange(HEIGHT.min, HEIGHT.max, 'mm');
  const set = (options: Record<string, number | string | null>) =>
    setLookItems(s, v, { 'text.draft': { options } });
  return (
    <fieldset class="dim-settings-font" data-testid="style-text-settings">
      <legend>Texty a popisky</legend>
      <label class="dim-row" onInput={range.clear}>
        Výška písma (mm na papíře)
        <Input
          type="number"
          min={HEIGHT.min}
          max={HEIGHT.max}
          step={0.5}
          data-testid="style-text-height"
          value={t.height}
          onChange={(e) => {
            const height = Number(e.currentTarget.value);
            if (range.fits(height)) set({ size: height });
          }}
        />
        {range.note}
      </label>
      <FontPicker
        testid="style-text-font"
        label="Písmo textů a popisek"
        value={t.fontFamily}
        nullLabel={slovo('písmo výkresu stylu', 'písmo výkresu sady')}
        onSet={(font) => set({ font })}
      />
    </fieldset>
  );
}
