// Údaje o síti pod kurzorem (navrh-situace kap. 8, S3 bod 3): klik na nakreslenou síť se zeptá technické mapy na správce
// a způsob pořízení. Do projektu se nic neukládá; bez internetu to okénko řekne.
import {
  fetchNetworkInfo,
  fromPlan,
  networkLayersAt,
  type NetworkInfo,
  type Vec2,
  type View,
} from '@bim-light/core';
import { frameOf } from '../../interaction/site/plan-snap.ts';
import { browserPlatform } from '../../platform/browser.ts';
import type { Session } from '../../session/session.ts';
import { pickParcel, siteUi } from '../../session/site-ui.ts';
import { messageOf } from '../terrain/wizard-data.ts';

export interface NetworkAsk {
  readonly viewId: string;
  /** Bod situace, na který se kliklo (mm). */
  readonly at: Vec2;
  readonly state: 'run' | 'ok' | 'fail';
  readonly list: readonly NetworkInfo[];
  /** Proč to nešlo. */
  readonly error?: string;
}

/** Klik do `reach` mm od nakreslené sítě pošle dotaz; false = žádná síť tu není a nic neodešlo. */
export function askNetwork(s: Session, v: View, at: Vec2, reach: number): boolean {
  const p = fromPlan(frameOf(s, v), at);
  const layers = networkLayersAt(s.model, v, p, reach / 1000);
  if (!layers.length) return false;
  pickParcel(s, null);
  const ui = siteUi(s);
  const ask: NetworkAsk = { viewId: v.id, at, state: 'run', list: [] };
  ui.network = ask;
  const done = (patch: Partial<NetworkAsk>) => {
    // Mezitím se kliklo jinam: odpověď už k ničemu nepatří.
    if (ui.network !== ask) return;
    ui.network = { ...ask, ...patch };
    s.changed();
  };
  void fetchNetworkInfo(ui.net ?? browserPlatform, p, layers).then(
    (list) => done({ state: 'ok', list }),
    (e: unknown) => done({ state: 'fail', error: messageOf(e) }),
  );
  s.changed();
  return true;
}
