// Příkazový řádek pod plátnem Editoru 2D (ED2, příklad 3): výpis posledních příkazů, výzva nástroje
// s volbami ke kliknutí a právě psaná zkratka. Psaní jde přes plátno (klávesy hostitele), řádek jen ukazuje;
// klik na volbu pošle její písmeno nástroji, jako by se napsalo.
import { promptOf } from '../../interaction/editor2d/command-line.ts';
import type { Editor2DInput } from '../../interaction/editor2d/host.ts';
import type { Session } from '../../session/session.ts';

export function CommandLine({ s, h }: { s: Session; h: Editor2DInput | null }) {
  if (!h) return null;
  const pr = promptOf(h.hint(), h.draft.tracker());
  const option = (key: string) => {
    h.draft.key({ key, shift: false, ctrl: false, alt: false });
    s.changed();
  };
  return (
    <div class="ed2-cmd" data-testid="editor2d-cmd">
      <div class="ed2-cmd-log" data-testid="editor2d-cmd-log">
        {h.line.history.slice(-2).map((l, i) => (
          <div key={i}>{l}</div>
        ))}
      </div>
      <div class="ed2-cmd-prompt" data-testid="editor2d-cmd-prompt">
        <span class="ed2-cmd-text">{pr.text || 'Příkaz:'}</span>
        {pr.options.map((o) => (
          <button
            key={o.key}
            class={o.on ? 'on' : ''}
            data-testid={`editor2d-cmd-opt-${o.key}`}
            title={`Volba ${o.key}`}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => option(o.key)}
          >
            {o.key} {o.label}
          </button>
        ))}
      </div>
      <div class="ed2-cmd-input" data-testid="editor2d-cmd-input">
        <span class="muted">›</span> {h.line.buffer}
        <span class="ed2-caret">▏</span>
      </div>
    </div>
  );
}
