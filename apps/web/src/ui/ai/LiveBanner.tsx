// Pruh mostu k AI naživo (navrh-most-nazivo část 2, bezpečnost): když je AI připojená, je to vidět vždy –
// „AI připojena (Claude Code) · Odpojit“, během dávky „AI upravuje projekt · Přerušit“ (vrátí celou úpravu),
// při hledání a při více mostech nabídka. Poprvé připojí uživatel (Soubor › Připojit AI), pak se spojení
// obnovuje samo, dokud nedá Odpojit.
import { bridgeLabel, newestPort } from '../../ai/live/live-label.ts';
import { chooseBridge, connectedName, disconnectAi, interruptAi, liveLink } from '../../ai/live/live-link.ts';
import { liveBatch } from '../../ai/live/live-runner.ts';
import type { Session } from '../../session/session.ts';
import { useSession } from '../use-session.ts';

/** Víc mostů najednou (víc oken Claude Code): uživatel vybere, ke kterému se stránka připojí. */
function Choose() {
  const newest = newestPort(liveLink.found);
  return (
    <>
      <span title="Napiš ve svém okně Claude Code „připoj se k BIM-light“ – jeho tlačítko pak bude první se „volá vás“ a stránka se k němu připojí sama.">
        Běží víc mostů k AI (víc oken Claude Code) – vyber, ke kterému se připojit, nebo řekni AI ve svém okně
        „připoj se k BIM-light“:
      </span>
      {liveLink.found.map((f) => (
        <button
          key={f.port}
          data-testid="live-choose"
          data-port={f.port}
          class={f.calling ? 'calling' : undefined}
          onClick={() => chooseBridge(f.port)}
        >
          {bridgeLabel(f, f.port === newest)}
        </button>
      ))}
    </>
  );
}

export function LiveBanner({ s }: { s: Session }) {
  useSession(s);
  const l = liveLink;
  if (l.status === 'off') return null;
  const batch = liveBatch(s);
  return (
    <div class={`live-banner${batch ? ' busy' : ''}`} role="status" data-testid="live-banner">
      {l.status === 'searching' && <span>Hledám most k AI na tomto počítači…</span>}
      {l.status === 'choose' && <Choose />}
      {l.status === 'on' && (
        <span data-testid="live-banner-text">
          {batch ? (
            <>
              <strong>AI upravuje projekt</strong> („{batch}“) – ruční úpravy počkají, pohled jde dál.
            </>
          ) : (
            <>
              <strong>AI připojena ({connectedName()})</strong> – pracuje v tomto projektu, změny uvidíš hned.
            </>
          )}
        </span>
      )}
      {batch && (
        <button
          data-testid="live-interrupt"
          title="Vrátit vše, co AI v této úpravě udělala"
          onClick={interruptAi}
        >
          Přerušit
        </button>
      )}
      <button data-testid="live-disconnect" onClick={disconnectAi}>
        {l.status === 'on' ? 'Odpojit' : 'Zrušit'}
      </button>
    </div>
  );
}
