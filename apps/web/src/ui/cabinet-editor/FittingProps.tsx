// Hláška průhybu police v panelu editoru skříně (E4b).
import { allApplianceFacts, shelfSpans, type Cabinet } from '@bim-light/core';
import '../../styles/cabinet-e4.css';
import { WarnText } from '../cabinet-menu/warn-text.tsx';
import type { Session } from '../../session/session.ts';

/** Police se stejným rozpětím mají jednu hlášku: „Police d7, d8: rozpětí…“. */
export function joinSpans(messages: readonly string[]): string[] {
  const names = new Map<string, string[]>();
  for (const x of messages) {
    const at = x.indexOf(': ');
    const text = x.slice(at);
    names.set(text, [...(names.get(text) ?? []), x.slice(0, at)]);
  }
  return [...names].map(([text, [first = '', ...more]]) => {
    const rest = more.map((n) => n.replace(/^Police /, ''));
    return [first, ...rest].join(', ') + text;
  });
}

/** Hlášky průhybu všech polic skříně a spotřebičů, které se nevejdou do přihrádky (nahoře v panelu). */
export function SpanWarnings({ s, c }: { s: Session; c: Cabinet }) {
  const tight = allApplianceFacts(s.model).flatMap((f) =>
    f.cabinetId === c.id && f.nicheMessage ? [f.nicheMessage] : [],
  );
  const bad = [...joinSpans(shelfSpans(s.model, c).flatMap((x) => x.message ?? [])), ...tight];
  if (!bad.length) return null;
  return (
    <div class="cab-warn" data-testid="span-warnings" role="status">
      {bad.map((x) => (
        <p key={x}>
          ⚠ <WarnText s={s} c={c} text={x} />
        </p>
      ))}
    </div>
  );
}
