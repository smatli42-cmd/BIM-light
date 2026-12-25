// Pole „Změnit slovy“ v panelu skříně: věta uživatele jde AI i s označením kusu.
import type { Cabinet } from '@bim-light/core';
import { useState } from 'preact/hooks';
import { askAi } from '../../ai/ai-actions.ts';
import { aiState } from '../../ai/ai-state.ts';
import { svgToPng } from '../../ai/svg-png.ts';
import type { Session } from '../../session/session.ts';

/** Pole „Změnit slovy“: text pošle AI se skříní; okno AI ukáže náhled změny k Potvrdit / Zahodit. */
export function AskWords({ s, c }: { s: Session; c: Cabinet }) {
  const [text, setText] = useState('');
  const send = () => {
    const t = text.trim();
    if (!t) return;
    void askAi(s, `Skříň ${c.mark} (id ${c.id}): ${t}`, { toPng: svgToPng });
    aiState(s).request++;
    setText('');
    s.changed();
  };
  return (
    <form
      class="cp-ask"
      onSubmit={(e) => {
        e.preventDefault();
        send();
      }}
    >
      <label for="cp-ask">Změnit slovy</label>
      <div class="cp-aif">
        <textarea
          id="cp-ask"
          data-testid="cp-ask"
          rows={1}
          placeholder="dvířka na dvě poloviny, 3 police"
          value={text}
          onInput={(e) => setText(e.currentTarget.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' || e.shiftKey) return;
            e.preventDefault();
            send();
          }}
        />
        <button type="submit" class="btn btn-sm btn-primary" data-testid="cp-ask-send">
          Upravit
        </button>
      </div>
    </form>
  );
}
