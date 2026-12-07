// Značka schodiště v půdorysu (navrh-schodiste-2 část 5.1, U2, E8, E10): nastavení patří stylu pohledu, ne
// schodišti – mění všechna schodiště v pohledech s tímto stylem. Volby i popisy z jádra (STAIR_SYMBOL_NAMES),
// zápis jen příkazem style.setStairSymbol (Undo, totéž umí AI).
import { STAIR_SYMBOL_NAMES, stairSymbolOf, styleOfView } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { Section } from '../infobox/Section.tsx';
import { Pick } from './StairFields.tsx';

const items = (o: Readonly<Record<string, string>>) => Object.entries(o) as [string, string][];

export function StairSymbolSection({ s }: { s: Session }) {
  const style = styleOfView(s.model.display, s.view);
  const sym = stairSymbolOf(style);
  const set = (k: string, v: unknown) => s.run('style.setStairSymbol', { styleId: style.id, [k]: v });
  return (
    <Section title={`Značka schodiště (styl ${style.name})`} testid="stair-symbol">
      <Pick
        label="Zlom"
        testid="stair-symbol-break"
        value={sym.breakLine}
        items={items(STAIR_SYMBOL_NAMES.breakLine)}
        on={(v) => set('breakLine', v)}
      />
      <Pick
        label="Popis"
        testid="stair-symbol-label"
        value={sym.label}
        items={items(STAIR_SYMBOL_NAMES.label)}
        on={(v) => set('label', v)}
      />
      <Pick
        label="Čísla stupňů"
        testid="stair-symbol-numbers"
        value={sym.numbers}
        items={items(STAIR_SYMBOL_NAMES.numbers)}
        on={(v) => set('numbers', v)}
      />
      <Pick
        label="Číslování"
        testid="stair-symbol-numbering"
        value={sym.numbering}
        items={items(STAIR_SYMBOL_NAMES.numbering)}
        on={(v) => set('numbering', v)}
      />
      <Pick
        label="Podlaží nad"
        testid="stair-symbol-upper"
        value={sym.upper}
        items={items(STAIR_SYMBOL_NAMES.upper)}
        on={(v) => set('upper', v)}
      />
      <label class="check">
        <input
          type="checkbox"
          data-testid="stair-symbol-landing"
          checked={sym.walkOverLanding}
          onChange={(e) => set('walkOverLanding', e.currentTarget.checked)}
        />
        Výstupní čára i přes podestu
      </label>
      <label class="check">
        <input
          type="checkbox"
          data-testid="stair-symbol-section-label"
          checked={sym.sectionLabel}
          onChange={(e) => set('sectionLabel', e.currentTarget.checked)}
        />
        Popis ramen v řezu (n × h × b)
      </label>
    </Section>
  );
}
