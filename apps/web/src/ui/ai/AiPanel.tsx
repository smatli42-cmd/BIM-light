// Okno AI v pravém panelu (etapa K6; panel jako Nápověda podle koncepce rozhraní, vzor Autodesk Assistant
// a AI Assistant Archicadu – postranní panel s rozhovorem). Zadání slovy → AI pracuje na kopii modelu →
// náhled → Potvrdit / Zahodit. Klíč a model v Nastavení AI.
import { useEffect, useRef, useState } from 'preact/hooks';
import { askAi, stopAi } from '../../ai/ai-actions.ts';
import { modelById, usageText, usdText } from '../../ai/ai-models.ts';
import { aiState, newChat, type AiState, type ChatLine } from '../../ai/ai-state.ts';
import { svgToPng } from '../../ai/svg-png.ts';
import type { Session } from '../../session/session.ts';
import { IconButton } from '../icons/Icon.tsx';
import { useSession } from '../use-session.ts';
import { AiPreview } from './AiPreview.tsx';
import { AiSetup } from './AiSetup.tsx';

const ROLE: Record<ChatLine['role'], string> = {
  user: 'Ty',
  ai: 'AI',
  tool: '›',
  note: 'ℹ',
  error: '⚠',
};

function Lines({ lines }: { lines: readonly ChatLine[] }) {
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => end.current?.scrollIntoView?.({ block: 'end' }), [lines.length]);
  return (
    <div class="ai-lines" data-testid="ai-lines">
      {lines.map((l, i) => (
        <div key={i} class={`ai-line ai-${l.role}`} data-role={l.role}>
          <span class="ai-who">{ROLE[l.role]}</span>
          <span class="ai-text">{l.text}</span>
        </div>
      ))}
      <div ref={end} />
    </div>
  );
}

function Prompt({ s }: { s: Session }) {
  const st = aiState(s);
  const [text, setText] = useState('');
  const running = st.status === 'running';
  const send = () => {
    if (!text.trim() || running) return;
    void askAi(s, text, { toPng: svgToPng });
    setText('');
  };
  return (
    <div class="ai-prompt">
      <textarea
        rows={3}
        value={text}
        disabled={running}
        data-testid="ai-input"
        placeholder="Např. „v tomto otvoru udělej schodiště do L s podestou, ŽB s dřevěným obkladem“"
        onInput={(e) => setText((e.target as HTMLTextAreaElement).value)}
        onKeyDown={(e) => {
          if (e.key !== 'Enter' || e.shiftKey) return;
          e.preventDefault();
          send();
        }}
      />
      {running ? (
        <button class="danger" data-testid="ai-stop" onClick={() => stopAi(s)}>
          Přerušit
        </button>
      ) : (
        <button class="primary" data-testid="ai-send" disabled={!text.trim()} onClick={send}>
          Odeslat
        </button>
      )}
    </div>
  );
}

/** „AI pracuje… kolo 3 / 12 · 25 s“ – obnovuje se každou sekundu, dokud AI běží. */
function Running({ st }: { st: AiState }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, []);
  const sec = Math.max(0, Math.round((Date.now() - st.startedAt) / 1000));
  return (
    <p class="ai-running muted" data-testid="ai-running">
      AI pracuje… kolo {Math.max(1, st.round)} / {st.settings.maxRounds} · {sec} s (projekt se nemění)
    </p>
  );
}

export function AiPanel({ s }: { s: Session }) {
  useSession(s);
  const st = aiState(s);
  const model = modelById(st.settings.model);
  return (
    <div class="ai" data-testid="ai-panel">
      <div class="ai-bar">
        <span class="muted">{model.label}</span>
        <IconButton icon="new-file" label="Nový rozhovor" testid="ai-new" onClick={() => newChat(s)} />
        <IconButton
          icon="settings"
          label="Nastavení AI (klíč, model)"
          testid="ai-settings"
          pressed={st.setup}
          onClick={() => ((st.setup = !st.setup), s.changed())}
        />
      </div>
      {st.setup && <AiSetup s={s} />}
      <Lines lines={st.lines} />
      {st.status === 'running' && <Running st={st} />}
      {st.status === 'preview' && st.preview && <AiPreview s={s} p={st.preview} />}
      {(st.total.input > 0 || st.total.output > 0) && (
        <p class="ai-usage muted" data-testid="ai-usage" title="Odhad podle ceníku; přesně v Claude Console">
          Poslední dotaz: {usageText(st.usage, model)}
          {st.total.output > st.usage.output && ` · rozhovor celkem ≈ ${usdText(st.total, model)}`}
        </p>
      )}
      <Prompt s={s} />
    </div>
  );
}
