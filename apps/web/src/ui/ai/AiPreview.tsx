// Náhled dávky AI (K6, navrh-schodiste-ai B2 bod 2): kresba půdorysu z kopie modelu, n × h × b, nálezy
// kontroly a seznam příkazů. Potvrdit = jeden krok Zpět v projektu, Zahodit = beze stopy.
import type { BatchPreview, PreviewStair } from '@bim-light/core';
import { confirmAi, discardAi } from '../../ai/ai-actions.ts';
import type { Session } from '../../session/session.ts';

/** SVG kresby jako obrázek (img nespouští skripty ani odkazy uvnitř kresby). */
const svgSrc = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

function Stair({ st }: { st: PreviewStair }) {
  return (
    <div class="ai-stair" data-testid="ai-preview-stair">
      {st.svg && <img class="ai-drawing" src={svgSrc(st.svg)} alt={st.caption ?? 'Půdorys schodiště'} />}
      <strong>{st.label}</strong>
      {st.perFlight.length > 1 && <span class="muted"> výšky po ramenech {st.perFlight.join(' + ')}</span>}
      {st.findings.length ? (
        <ul class="ai-findings" data-testid="ai-findings">
          {st.findings.map((f, i) => (
            <li key={i}>{f}</li>
          ))}
        </ul>
      ) : (
        <p class="ai-ok">Kontrola bez nálezů.</p>
      )}
    </div>
  );
}

export function AiPreview({ s, p }: { s: Session; p: BatchPreview }) {
  const { added, removed, changed } = p.counts;
  return (
    <section class="ai-preview" data-testid="ai-preview">
      <h3>Náhled – projekt se zatím nezměnil</h3>
      <div class="ai-preview-body">
        <p class="muted">
          Přibude {added}, ubude {removed}, změní se {changed} · nálezy kontroly +{p.findings.added} / −
          {p.findings.removed}, zbývá {p.findings.open}
        </p>
        {p.stairs.map((st) => (
          <Stair key={st.id} st={st} />
        ))}
        <details>
          <summary>Příkazy ({p.writes.length})</summary>
          <ol class="ai-writes" data-testid="ai-writes">
            {p.writes.map((w, i) => (
              <li key={i}>
                {w.label} <code>{w.name}</code>
              </li>
            ))}
          </ol>
        </details>
      </div>
      <div class="ai-buttons">
        <button class="primary" data-testid="ai-confirm" onClick={() => confirmAi(s)}>
          Potvrdit
        </button>
        <button data-testid="ai-discard" onClick={() => discardAi(s)}>
          Zahodit
        </button>
      </div>
    </section>
  );
}
