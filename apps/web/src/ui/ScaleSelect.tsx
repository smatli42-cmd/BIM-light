// Výběr měřítka (ovládání pohledu, řezu, rozvinu a výchozí měřítko stylu): obvyklá měřítka 1:1 … 1:500
// a „Vlastní…“ – políčko 1 : N (celé číslo), Enter potvrdí, Esc zruší (připomínka uživatele 2026-12-12).
// Zápis jde stejným příkazem jako výběr ze seznamu (onPick), tedy i z AI a s krokem Zpět.
import { parseScale, scaleChoices } from '@bim-light/core';
import { useState } from 'preact/hooks';

const CUSTOM = 'custom';

export function ScaleSelect(props: { value: number; onPick: (v: number) => void; testid: string }) {
  const [custom, setCustom] = useState(false);
  if (custom)
    return (
      <span class="scale-custom">
        1 :
        <input
          data-testid={`${props.testid}-custom`}
          type="number"
          min={1}
          step={1}
          defaultValue={String(props.value)}
          ref={(el) => el?.focus()}
          title="Vlastní měřítko 1 : N – celé číslo (Enter potvrdí, Esc zruší)"
          onKeyDown={(e) => {
            if (e.key === 'Escape') setCustom(false);
            if (e.key !== 'Enter') return;
            const n = parseScale(e.currentTarget.value);
            if (n === null) return;
            setCustom(false);
            if (n !== props.value) props.onPick(n);
          }}
          onBlur={() => setCustom(false)}
        />
      </span>
    );
  return (
    <select
      data-testid={props.testid}
      value={props.value}
      onChange={(e) => {
        const v = e.currentTarget.value;
        if (v === CUSTOM) {
          e.currentTarget.value = String(props.value);
          setCustom(true);
        } else props.onPick(Number(v));
      }}
    >
      {scaleChoices(props.value).map((v) => (
        <option key={v} value={v}>
          1:{v}
        </option>
      ))}
      <option value={CUSTOM}>Vlastní…</option>
    </select>
  );
}
