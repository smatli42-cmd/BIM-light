// Značka schodiště v půdorysu (navrh-schodiste-2 část 5.1, U2, E8, E10; NZ5): rychlé volby nad položkami kresby
// `stair.*` – nastavení patří stylu pohledu, ne schodišti, takže mění všechna schodiště v pohledech s tímto
// stylem. Hodnoty i úpravu dává jádro (stair/symbol-form.ts), zápis jen příkazem display.setItems (Undo, totéž
// umí AI a okno Nastavení zobrazení).
import {
  stairSymbolCheckEdit,
  stairSymbolChecks,
  stairSymbolEdit,
  stairSymbolFields,
  stairSymbolLocal,
  styleOfView,
  type SymbolEdit,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { Section } from '../infobox/Section.tsx';
import { Pick } from './StairFields.tsx';
import { slovo } from '../../session/sada-okna.ts';

export function StairSymbolSection({ s }: { s: Session }) {
  const d = s.model.display;
  const checks = stairSymbolChecks(d, s.view);
  const put = (e: SymbolEdit) => s.run('display.setItems', { ...e });
  return (
    <Section
      title={`Značka schodiště (${slovo('styl', 'sada')} ${styleOfView(d, s.view).name})`}
      testid="stair-symbol"
    >
      {stairSymbolFields(d, s.view).map((f) => (
        <Pick
          key={f.id}
          label={f.label}
          testid={`stair-symbol-${f.id}`}
          value={f.value}
          items={f.items}
          on={(v) => put(stairSymbolEdit(d, s.view, f.id, v))}
        />
      ))}
      <label class="check">
        <input
          type="checkbox"
          data-testid="stair-symbol-landing"
          checked={checks.landing}
          onChange={(e) => put(stairSymbolCheckEdit(s.view, 'landing', e.currentTarget.checked))}
        />
        Výstupní čára i přes podestu
      </label>
      <label class="check">
        <input
          type="checkbox"
          data-testid="stair-symbol-section-label"
          checked={checks.sectionLabel}
          onChange={(e) => put(stairSymbolCheckEdit(s.view, 'sectionLabel', e.currentTarget.checked))}
        />
        Popis ramen v řezu (n × h × b)
      </label>
      {stairSymbolLocal(s.view) && (
        <p class="hint" data-testid="stair-symbol-local">
          Tento pohled má značku upravenou místně – upravené volby se mění jen v něm.
        </p>
      )}
    </Section>
  );
}
