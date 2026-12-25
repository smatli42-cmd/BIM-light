// Nad kresbou situace (maketa SI1): okénko s údaji o síti a stálé upozornění, že sítě jsou jen orientační.
import { NETWORK_WARNING, networkWarning, type NetworkInfo, type View } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { pickParcel, siteUi } from '../../session/site-ui.ts';
import { Icon } from '../icons/Icon.tsx';
import { dayText } from './check.ts';

/** „Pořízeno přibližným zákresem, neúplná data“ */
const taken = ({ method, incomplete }: NetworkInfo): string =>
  `${method ? `Pořízeno ${method.charAt(0).toLocaleLowerCase('cs')}${method.slice(1)}` : 'Způsob pořízení mapa neuvádí'}${incomplete ? ', neúplná data' : ''}`;

function Info({ i }: { i: NetworkInfo }) {
  return (
    <>
      <h4>{i.title}</h4>
      <p>
        Správce: {i.manager ?? 'mapa ho neuvádí'}
        <br />
        {taken(i)}
        {i.material && (
          <>
            <br />
            Materiál: {i.material}
          </>
        )}
        {i.added && (
          <>
            <br />
            Do mapy vloženo {dayText(i.added)}
          </>
        )}
      </p>
    </>
  );
}

export function NetworkPopover({ s, v }: { s: Session; v: View }) {
  const n = siteUi(s).network;
  if (n?.viewId !== v.id) return null;
  return (
    <aside class="sp-net" aria-live="polite" data-testid="network-info">
      <button
        type="button"
        aria-label="Zavřít"
        data-testid="network-close"
        onClick={() => pickParcel(s, null)}
      >
        ×
      </button>
      {n.state === 'run' && <h4>Ptám se technické mapy…</h4>}
      {n.state === 'fail' && (
        <>
          <h4>Teď to nejde zjistit</h4>
          <p>{n.error}</p>
        </>
      )}
      {n.state === 'ok' && !n.list.length && (
        <>
          <h4>Tady mapa údaje nemá</h4>
          <p>Klikni přesněji na čáru.</p>
        </>
      )}
      {n.list.map((i) => (
        <Info key={JSON.stringify(i)} i={i} />
      ))}
      <small>Dotaz do technické mapy, jen s internetem.</small>
    </aside>
  );
}

/** Upozornění je vidět, dokud je v pohledu nějaká síť; zavřít nejde. */
export function NetworkWarning({ s, v }: { s: Session; v: View }) {
  if (!networkWarning(s.model, v)) return null;
  return (
    <p class="sp-warn" role="note" data-testid="network-warning">
      <Icon name="tpl-warn" size={18} />
      <span>
        <b>{NETWORK_WARNING.title}</b> {NETWORK_WARNING.text} Věta se doplní i na výkres.
      </span>
    </p>
  );
}
