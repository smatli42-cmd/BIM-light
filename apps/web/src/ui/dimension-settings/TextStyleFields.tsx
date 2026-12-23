// Texty a popisky stylu (připomínka uživatele 2026-12-12; obdoba Revit Text Type): výchozí výška písma nových
// textů a popisek 2D kresby a písmo textů bez vlastního písma. Příkaz style.setTextSettings (Ctrl+Z vrátí).
import { styleTextSettings, type Style } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { FontPicker } from './FontPicker.tsx';
import { Input } from '../kit/Input.tsx';

export function TextStyleFields({ s, style }: { s: Session; style: Style }) {
  const t = styleTextSettings(style);
  const set = (settings: Record<string, unknown>) =>
    s.run('style.setTextSettings', { styleId: style.id, settings });
  return (
    <fieldset class="dim-settings-font" data-testid="style-text-settings">
      <legend>Texty a popisky</legend>
      <label class="dim-row">
        Výška písma (mm na papíře)
        <Input
          type="number"
          min={1}
          max={20}
          step={0.5}
          data-testid="style-text-height"
          value={t.height}
          onChange={(e) => {
            const height = Number(e.currentTarget.value);
            if (height >= 1 && height <= 20) set({ height });
          }}
        />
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
