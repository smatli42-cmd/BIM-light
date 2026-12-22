// Osazení do desky v sekci Předmět editoru šablon (základ 19): které volby předmět dovolí, která je výchozí a kolik mm
// zůstane nad deskou u zapuštěného (vzorec). Zápis itemTemplate.setInfo › seating a setFormula seating.above.
import {
  defaultAbove,
  fullParams,
  SEATING_KINDS,
  SEATING_NAMES,
  templateFor,
  type CustomTemplate,
  type SeatingKind,
  type TemplateSeating,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { FormulaField } from './FormulaField.tsx';
import { Labeled, Pick, Row } from './inputs.tsx';

export function SeatingFields({ s, t }: { s: Session; t: CustomTemplate }) {
  if (!t.mounts?.includes('faceTop')) return null;
  const kinds = t.seating?.kinds ?? [];
  const set = (next: readonly SeatingKind[]) => {
    // Předmět nakreslený s výřezem si při zaškrtnutí Zapuštěné nechá výšku, jakou má v kresbě.
    const tpl = templateFor(s.model, { custom: t.id });
    const drawn = defaultAbove({ ...tpl, seating: { kinds: next } }, fullParams(tpl, {}));
    const above = next.includes('recessed') ? { above: t.seating?.above ?? drawn } : {};
    const seating: TemplateSeating | null = next.length ? { ...t.seating, kinds: next, ...above } : null;
    s.run('itemTemplate.setInfo', { id: t.id, seating });
    s.changed();
  };
  return (
    <>
      <span class="tpl-fl" title="Jak předmět sedí v desce nábytku; otvor se spočítá z tvaru dílů">
        Osazení do desky
      </span>
      {SEATING_KINDS.map((k) => (
        <label key={k} class="tpl-chk">
          <input
            type="checkbox"
            data-testid={`tpl-seating-${k}`}
            checked={kinds.includes(k)}
            onChange={(e) => set(e.currentTarget.checked ? [...kinds, k] : kinds.filter((x) => x !== k))}
          />
          {SEATING_NAMES[k].toLowerCase()}
        </label>
      ))}
      {kinds.length > 1 && (
        <Row label="Výchozí osazení">
          <Pick
            value={kinds[0] ?? 'top'}
            testid="tpl-seating-default"
            label="Výchozí osazení"
            items={kinds.map((k) => [k, SEATING_NAMES[k]])}
            on={(v) => set([v as SeatingKind, ...kinds.filter((x) => x !== v)])}
          />
        </Row>
      )}
      {kinds.includes('recessed') && (
        <Labeled label="Zapuštěné – nad deskou">
          <FormulaField
            s={s}
            t={t}
            path="seating.above"
            testid="tpl-seating-above"
            label="Výška okraje nad deskou"
          />
        </Labeled>
      )}
    </>
  );
}
