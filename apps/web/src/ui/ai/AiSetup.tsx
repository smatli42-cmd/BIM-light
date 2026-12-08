// Nastavení okna AI (K6): vlastní klíč k API Claude, model a strop počtu kol. Klíč se nikdy neukazuje celý
// a jde smazat; kde ho vzít a kolik to stojí, říká nápověda Okno AI.
import { useState } from 'preact/hooks';
import { AI_MODELS } from '../../ai/ai-models.ts';
import { aiState } from '../../ai/ai-state.ts';
import { forgetKey, maskKey, ROUNDS_MAX, ROUNDS_MIN, saveAiSettings, saveKey } from '../../ai/ai-settings.ts';
import { openHelp } from '../../help/help-state.ts';
import type { Session } from '../../session/session.ts';

function KeyForm({ s }: { s: Session }) {
  const st = aiState(s);
  const [key, setKey] = useState('');
  const [remember, setRemember] = useState(true);
  const save = () => {
    if (!key.trim()) return;
    saveKey(key, remember);
    st.key = key.trim();
    st.setup = false;
    setKey('');
    s.changed();
  };
  return (
    <div class="ai-key">
      <label>
        Klíč k API Claude
        <input
          type="password"
          autocomplete="off"
          spellcheck={false}
          placeholder="sk-ant-…"
          value={key}
          data-testid="ai-key-input"
          onInput={(e) => setKey((e.target as HTMLInputElement).value)}
          onKeyDown={(e) => e.key === 'Enter' && save()}
        />
      </label>
      <label class="ai-check">
        <input
          type="checkbox"
          checked={remember}
          data-testid="ai-key-remember"
          onChange={(e) => setRemember((e.target as HTMLInputElement).checked)}
        />
        Pamatovat si klíč v tomto prohlížeči
      </label>
      <button class="primary" data-testid="ai-key-save" disabled={!key.trim()} onClick={save}>
        Uložit klíč
      </button>
    </div>
  );
}

function KeyRow({ s }: { s: Session }) {
  const st = aiState(s);
  const forget = () => {
    forgetKey();
    st.key = '';
    s.changed();
  };
  return (
    <div class="ai-key-row">
      <span>
        Klíč: <code data-testid="ai-key-mask">{maskKey(st.key)}</code>
      </span>
      <button class="danger" data-testid="ai-key-forget" onClick={forget}>
        Smazat klíč
      </button>
    </div>
  );
}

function ModelSettings({ s }: { s: Session }) {
  const st = aiState(s);
  const set = (patch: Partial<typeof st.settings>) => {
    st.settings = { ...st.settings, ...patch };
    saveAiSettings(st.settings);
    s.changed();
  };
  return (
    <>
      <label>
        Model
        <select
          value={st.settings.model}
          data-testid="ai-model"
          onChange={(e) => set({ model: (e.target as HTMLSelectElement).value })}
        >
          {AI_MODELS.map((m) => (
            <option key={m.id} value={m.id}>
              {m.label} – {m.note}
            </option>
          ))}
        </select>
      </label>
      <label>
        Nejvýš kol na dotaz
        <input
          type="number"
          min={ROUNDS_MIN}
          max={ROUNDS_MAX}
          value={st.settings.maxRounds}
          data-testid="ai-rounds"
          onChange={(e) => {
            const v = Math.round(Number((e.target as HTMLInputElement).value));
            if (v >= ROUNDS_MIN && v <= ROUNDS_MAX) set({ maxRounds: v });
          }}
        />
      </label>
    </>
  );
}

export function AiSetup({ s }: { s: Session }) {
  const st = aiState(s);
  const help = (e: Event) => {
    e.preventDefault();
    openHelp(s, 'okno-ai');
  };
  const close = () => {
    st.setup = false;
    s.changed();
  };
  return (
    <div class="ai-setup" data-testid="ai-setup">
      {st.key ? <KeyRow s={s} /> : <KeyForm s={s} />}
      <p class="muted">
        Klíč zůstane jen v tomto prohlížeči a posílá se jen na api.anthropic.com. AI vidí z projektu jen to,
        na co se zeptá nástroji.{' '}
        <a href="#" onClick={help}>
          Jak získat klíč a kolik to stojí
        </a>
      </p>
      <ModelSettings s={s} />
      {st.key && (
        <button data-testid="ai-setup-close" onClick={close}>
          Hotovo
        </button>
      )}
    </div>
  );
}
