// Texty a popisky stylu (připomínka uživatele 2026-12-12; obdoba Revit Text Type): výchozí výška písma nových
// textů a popisek 2D kresby a písmo textů bez vlastního písma. Příkaz style.setTextSettings (Ctrl+Z vrátí).
import { styleTextSettings, type Style } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { FontPicker } from './FontPicker.tsx';
import { Input } from '../kit/Input.tsx';
import { useRange } from '../kit/use-range.tsx';

const HEIGHT = { min: 1, max: 20 };

export function TextStyleFields({ s, style }: { s: Session; style: Style }) {
  const t = styleTextSettings(style);
  const range = useRange(HEIGHT.min, HEIGHT.max, 'mm');
  const set = (settings: Record<string, unknown>) =>
    s.run('style.setTextSettings', { styleId: style.id, settings });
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
            if (range.fits(height)) set({ height });
          }}
        />
        {range.note}
      </label>
      <FontPicker
        testid="style-text-font"
        label="Písmo textů a popisek"
        value={t.fontFamily}
        nullLabel="písmo výkresu stylu"
        onSet={(fontFamily) => set({ fontFamily })}
      />
    </fieldset>
  );
}
