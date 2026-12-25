// Info box situace: sítě z technické mapy po druzích (maketa SI1). Barevný proužek otevře sílu a odebrání podkladu.
import {
  imageOfBackdrop,
  NETWORK_ITEM,
  NETWORK_LAYERS,
  NETWORK_NAMES,
  siteGraphics,
  viewBackdrops,
  type Backdrop,
  type Model,
  type NetworkLayer,
  type View,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { pickBackdrop } from '../../session/site-ui.ts';
import { Group } from '../infopanel/parts.tsx';
import { Check } from '../terrain/parts.tsx';
import { dayText } from './check.ts';

/** Podklady pohledu, které jsou sítě, po druzích. */
export const networkRows = (m: Model, v: View): readonly (readonly [NetworkLayer, readonly Backdrop[]])[] => {
  const list = viewBackdrops(m, v);
  return NETWORK_LAYERS.flatMap((layer) => {
    const own = list.filter((b) => imageOfBackdrop(m, b.id)?.layer === layer);
    return own.length ? [[layer, own] as const] : [];
  });
};

/** Víc výřezů jednoho druhu se zapíná spolu. */
const show = (s: Session, v: View, own: readonly Backdrop[], visible: boolean) =>
  s.run('situace.setBackdrops', {
    viewId: v.id,
    backdrops: viewBackdrops(s.model, v).map((b) => ({ id: b.id, ...(own.includes(b) && { visible }) })),
  });

export function Networks({ s, v }: { s: Session; v: View }) {
  const rows = networkRows(s.model, v);
  if (!rows.length) return null;
  const days = rows.flatMap(([, own]) => own.flatMap((b) => imageOfBackdrop(s.model, b.id)?.fetched ?? []));
  const gx = siteGraphics(s.model, v);
  return (
    <Group
      s={s}
      k="sit-site"
      icon="tpl-link"
      title="Sítě z technické mapy"
      sum={`obrázek, staženo ${dayText(days.sort()[0])}`}
    >
      {rows.map(([layer, own]) => (
        <div class="sp-line" key={layer}>
          <Check
            on={own.some((b) => b.visible)}
            testid={`network-on-${layer}`}
            set={(on) => show(s, v, own, on)}
          >
            {NETWORK_NAMES[layer]}
          </Check>
          <button
            type="button"
            title="Síla a odebrání z projektu"
            aria-label={`Nastavit: ${NETWORK_NAMES[layer]}`}
            data-testid={`network-set-${layer}`}
            onClick={() => own[0] && pickBackdrop(s, own[0].id)}
          >
            <i style={{ background: gx.item(NETWORK_ITEM[layer])?.stroke.color }} />
          </button>
        </div>
      ))}
      {rows.some(([layer]) => layer === 'telecom') && (
        <p class="tw-hint">Rovné čáry přes celé území jsou rádiové spoje ve vzduchu.</p>
      )}
    </Group>
  );
}
