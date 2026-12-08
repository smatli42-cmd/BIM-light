// Sekce „Položky kresby“ v info boxu vybraného prvku (návrh nastavení zobrazení 4, NZ2 „proč“ v info boxu):
// položky kresby druhu prvku s hodnotou u tohoto prvku v aktivním pohledu a důvodem (patro · zdroj, základ 11).
// Data jsou z jádra (elementGraphicsData = dotaz element.graphics pro AI). „Upravit ve stylu…“ otevře okno
// Nastavení zobrazení na řádku položky ve sloupci stylu pohledu; vše se pak mění jen příkazy.
import { elementGraphicsData, lineTypeDef, styleOfView, type Reason } from '@bim-light/core';
import { windowSection } from '../../session/section-windows.ts';
import type { Session } from '../../session/session.ts';
import { openDisplaySettings } from '../display-settings/state.ts';
import { Section } from './Section.tsx';

interface ItemInfo {
  readonly key: string;
  readonly label: string;
  readonly group: string;
  readonly hasLine: boolean;
  readonly visible: boolean;
  readonly pen: number;
  readonly lineType: string;
  readonly why: { readonly visible: Reason; readonly pen: Reason };
}

function itemsOf(s: Session): ItemInfo[] {
  const ids = s.selection.ids();
  if (ids.length !== 1) return [];
  const view = windowSection(s, s.active) ?? s.view;
  try {
    return elementGraphicsData(s.model, view, ids[0] as string).items as ItemInfo[];
  } catch {
    return []; // druh bez vlastní grafiky (krov, vikýř, skupina) – položky nemá
  }
}

const why = (r: Reason) => `patro ${r.level} · ${r.source}`;

function value(it: ItemInfo): string {
  if (!it.visible) return 'skryto';
  return it.hasLine ? `pero ${it.pen} · ${lineTypeDef(it.lineType).name}` : 'kreslí se';
}

export function DrawItemsInfo({ s }: { s: Session }) {
  const items = itemsOf(s);
  if (!items.length) return null;
  const view = windowSection(s, s.active) ?? s.view;
  const style = styleOfView(s.model.display, view);
  return (
    <Section
      title="Položky kresby"
      testid="ib-draw-items"
      info="Části kresby prvku v tomto pohledu a proč tak vypadají (patro · zdroj). Mění se v okně Nastavení zobrazení."
    >
      <dl class="why">
        {items.map((it) => (
          <div key={it.key} data-testid={`ib-item-${it.key}`}>
            <dt>{it.label}</dt>
            <dd>
              {value(it)}
              <span class="muted"> · {why(it.visible && it.hasLine ? it.why.pen : it.why.visible)}</span>{' '}
              <button
                class="link"
                data-testid={`ib-item-edit-${it.key}`}
                title={`Otevře Nastavení zobrazení na řádku ${it.label}, sloupec stylu ${style.name}`}
                onClick={() => openDisplaySettings(s, it.group, { row: it.key, column: style.id })}
              >
                Upravit ve stylu…
              </button>
            </dd>
          </div>
        ))}
      </dl>
    </Section>
  );
}
