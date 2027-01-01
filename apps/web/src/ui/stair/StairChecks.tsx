// Kontrola ČSN 73 4130 v info boxu schodiště (katalog-schodiste 9a, navrh-schodiste-2 část 5.2): nálezy
// z jádra se stavem; u nálezu, který jádro umí opravit, tlačítka oprav = hotová volání příkazů (stejná vidí
// AI přes stair.check). Kontrola upozorní, nikdy nebrání (rozhodnutí C2).
import type { StairCheck, StairFix } from '@bim-light/core';
import type { ComponentChildren } from 'preact';
import { plainText } from '../../session/plain-text.ts';
import { Section } from '../infobox/Section.tsx';

/** Kontrola ČSN 73 4130 se stavem každého pravidla (✓ / ⚠) a mezí v závorce. */
export function ChecksSection(props: {
  checks: readonly StairCheck[] | null;
  extra?: ComponentChildren;
  /** Spustí nabídnutou opravu nálezu (hotové volání příkazu z jádra); bez něj se opravy nenabízejí. */
  run?: (command: string, args: Record<string, unknown>) => void;
  /** Vybere prvky, kterých se nález týká (stěna, dveře); bez něj nález jen čteš. */
  pick?: (ids: readonly string[]) => void;
}) {
  const { run, pick } = props;
  // Táž oprava patří často k více nálezům (2h + b i nestejná ramena) – nabídne se jen u prvního.
  const seen = new Set<string>();
  const fresh = (f: StairFix) => {
    const k = `${f.command} ${JSON.stringify(f.args)}`;
    return seen.has(k) ? false : !!seen.add(k);
  };
  return (
    <Section
      title="Kontrola ČSN 73 4130"
      testid="stair-checks"
      info="Kontrola upozorní, nebrání (u rekonstrukcí se norma použije přiměřeně). Meze jsou ze sady pravidel typu – hodnoty k ověření v textu normy."
    >
      <ul class="stair-checks">
        {(props.checks ?? []).map((c, i) => (
          <li
            key={`${c.key}-${i}`}
            class={c.ok ? 'ok' : 'warn'}
            title={c.source}
            data-testid={`stair-check-${c.key}`}
          >
            {c.ok ? '✓' : '⚠'}{' '}
            {pick && c.elementIds?.length ? (
              <button
                class="stair-fix"
                data-testid={`stair-pick-${c.key}`}
                title="Vybrat prvek, kterého se nález týká"
                onClick={() => pick(c.elementIds ?? [])}
              >
                {plainText(c.text)}
              </button>
            ) : (
              plainText(c.text)
            )}
            {run &&
              c.fixes?.filter(fresh).map((f, j) => (
                <button
                  key={j}
                  class="stair-fix"
                  data-testid={`stair-fix-${c.key}-${j + 1}`}
                  onClick={() => run(f.command, f.args)}
                >
                  {f.effect}
                </button>
              ))}
          </li>
        ))}
      </ul>
      {props.extra}
    </Section>
  );
}
