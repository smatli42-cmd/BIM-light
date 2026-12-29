// Vybraná židle, křeslo nebo jiný předmět v půdorysu (maketa-menu-nabytku, etapa 4): stejná hlava, míry, materiály
// a řádky jako Nastavit u skříně. Typ, šablona a sezení mají dál svůj dosavadní panel pod řádkem Všechno.
import {
  fullParams,
  furnitureFactsOf,
  isFurniturePart,
  sourceKey,
  typeTemplate,
  type Item,
  type ItemType,
} from '@bim-light/core';
import { useState } from 'preact/hooks';
import { shownParams } from '../../../session/fixtures.ts';
import type { Session } from '../../../session/session.ts';
import { Txt } from '../../cabinet/fields.tsx';
import { Check, Num } from '../../cabinet-panel/fields.tsx';
import { ItemStatus } from '../../furniture/FurnitureStatus.tsx';
import { PlanOrder } from '../../furniture/PlanOrder.tsx';
import {
  FIXTURE_LABEL,
  rimFields,
  FixtureKinds,
  FixturePlace,
  choicesNamed,
  fixtureShown,
  fixtureSubtitle,
  FixtureWallPage,
} from '../../fixtures/FixtureParts.tsx';
import { OutletsPage, OutletsRow } from '../../fixtures/Outlets.tsx';
import { PRODUCT_PAGE, ProductPage, ProductRow } from '../../fixtures/Product.tsx';
import { SelectedItemsInfo } from '../../item/ItemInfo.tsx';
import { placeLimits } from '../../item/place-limits.ts';
import { SeatingSection } from '../../item/SeatingInfo.tsx';
import { MatRow } from '../material.tsx';
import { ItemFields } from '../new/ItemField.tsx';
import { ItemPic } from '../new/ItemPic.tsx';
import { Glyph, Note, Row, Section } from '../parts.tsx';
import '../../../styles/cabinet-panel.css';
import '../../../styles/cabinet-fields.css';
import '../../../styles/cabinet-menu.css';
import '../../../styles/cabinet-menu-parts.css';
import '../../../styles/cabinet-menu-new.css';

/** Jediný vybraný předmět, který má panel v podobě menu nábytku (kuchyňské spotřebiče mají své údaje v info boxu). */
export function panelItem(s: Session): Item | null {
  if (s.tool.id !== 'select') return null;
  const it = s.model.items[s.selection.sole('itemIds') ?? ''];
  // Panel a díl nábytku má v projektu jen souhrn (item/FurniturePartInfo.tsx), upravuje se v editoru.
  if (!it || isFurniturePart(s.model, it)) return null;
  const type = s.model.itemTypes[it.typeId];
  return type && (type.function !== 'appliance' || fixtureShown({ s, it })) ? it : null;
}

type P = { s: Session; it: Item; type: ItemType };
type PageKey = 'poloha' | 'vse' | 'stena' | 'vyvody' | 'vyrobek';
const PAGE_NAMES: Readonly<Record<PageKey, string>> = {
  poloha: 'Označení a poloha',
  vse: 'Typ a šablona',
  stena: 'Stěna',
  vyvody: 'Vývody',
  vyrobek: PRODUCT_PAGE,
};
const capital = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);

/** Materiály podle rolí šablony; platí pro celý typ. */
function Materials({ s, type }: P) {
  const { roles } = typeTemplate(s.model, type);
  const same = Object.values(s.model.items).filter((x) => x.typeId === type.id).length;
  if (!roles.length) return null;
  return (
    <Section title="Materiály">
      {roles.map((r) => (
        <MatRow
          key={r.key}
          m={s.model}
          label={capital(r.label)}
          {...(same > 1 && { note: `platí pro všech ${same} kusů typu ${type.mark}` })}
          testid={`cm-item-mat-${r.key}`}
          value={type.materials[r.key] ?? null}
          on={(id) => s.run('itemType.update', { typeId: type.id, materials: { [r.key]: id } })}
        />
      ))}
    </Section>
  );
}

function Main({ s, it, type, open }: P & { open: (p: PageKey) => void }) {
  const t = typeTemplate(s.model, type);
  const update = (p: Record<string, unknown>) => s.run('item.update', { itemId: it.id, ...p });
  const fixture = fixtureShown({ s, it });
  const values = fullParams(t, it.params);
  const key = sourceKey(type.source);
  const fields = {
    ...{ params: shownParams(key, t.params, values), values },
    on: (params: Record<string, unknown>) => update({ params }),
  };
  return (
    <>
      {fixture && <FixtureKinds s={s} it={it} />}
      {/* Osazení je první, aby bylo vidět bez rolování (STAV-predmet 14). */}
      <SeatingSection key={it.id} s={s} type={type} it={it} />
      <Section title="Rozměry">
        <ItemFields
          {...(fixture ? rimFields(key, fields) : fields)}
          of={it.id}
          id="cm-item-param"
          {...(fixture && { label: FIXTURE_LABEL })}
          named={choicesNamed({ s, it })}
        />
      </Section>
      {fixture && <FixturePlace s={s} it={it} open={() => open('stena')} />}
      <OutletsRow s={s} it={it} open={() => open('vyvody')} />
      <ProductRow s={s} it={it} type={type} open={() => open('vyrobek')} />
      <Materials s={s} it={it} type={type} />
      <ItemStatus s={s} id={it.id} />
      <PlanOrder s={s} ids={[it.id]} />
      <div class="cm-sez">
        <Row
          testid="cm-item-poloha"
          name={PAGE_NAMES.poloha}
          pic="oznaceni"
          note={`natočení ${it.rotation}°, výška ${it.elevation} mm`}
          run={() => open('poloha')}
        />
        <Row
          testid="cm-item-vse"
          name={PAGE_NAMES.vse}
          pic="d_atyp"
          note={`${type.mark}, sezení, značka`}
          run={() => open('vse')}
        />
      </div>
    </>
  );
}

function PlacePage({ s, it }: P) {
  const facts = furnitureFactsOf(s.model, it.id);
  const update = (p: Record<string, unknown>) => s.run('item.update', { itemId: it.id, ...p });
  const has = placeLimits(it);
  return (
    <div class="cm-dnes">
      {/* Zařizovací předmět a spotřebič má označení typu, vlastní číslo kusu nemá. */}
      {facts && (
        <Txt
          label="Označení"
          testid="cm-item-mark"
          value={facts.mark}
          on={(mark) => s.run('furniture.setMark', { elementId: it.id, mark })}
        />
      )}
      <div class="cp-row3">
        {has.rotation && (
          <Num
            label="Natočení"
            unit="°"
            testid="cm-item-rotation"
            of={it.id}
            value={it.rotation}
            on={(rotation) => update({ rotation })}
          />
        )}
        {has.elevation && (
          <Num
            label="Nad podlahou"
            testid="cm-item-elevation"
            of={it.id}
            value={it.elevation}
            on={(elevation) => update({ elevation })}
          />
        )}
      </div>
      {has.mirrored && (
        <Check
          label="Zrcadlově"
          testid="cm-item-mirrored"
          on={it.mirrored}
          set={(mirrored) => update({ mirrored })}
        />
      )}
      {has.why && <Note>{has.why}</Note>}
    </div>
  );
}

export function ItemPanel({ s, it }: { s: Session; it: Item }) {
  const [page, open] = useState<PageKey | null>(null);
  const type = s.model.itemTypes[it.typeId];
  if (!type) return null;
  const p = { s, it, type };
  return (
    <aside class="infobox panel cab-editor-props cab-r7-panel" data-testid="infobox">
      <div class="cm cp cm-novy" data-testid="cabinet-item-menu">
        <header class="cm-hd">
          <ItemPic m={s.model} template={sourceKey(type.source)} params={it.params} />
          <div>
            <h2 data-testid="cm-title">{type.name}</h2>
            <p>
              {fixtureShown({ s, it }) ? fixtureSubtitle({ s, it }) : furnitureFactsOf(s.model, it.id)?.mark}
            </p>
          </div>
        </header>
        <div class="cm-in" key={page ?? 'hlavni'} data-testid="cm-page">
          {page && (
            <button type="button" class="cp-b cm-zpet" data-testid="cm-back" onClick={() => open(null)}>
              <Glyph d="back" />
              {PAGE_NAMES[page]}
            </button>
          )}
          {!page && <Main {...p} open={open} />}
          {page === 'poloha' && <PlacePage {...p} />}
          {page === 'stena' && <FixtureWallPage s={s} it={it} />}
          {page === 'vyvody' && <OutletsPage s={s} it={it} />}
          {page === 'vyrobek' && <ProductPage {...p} />}
          {page === 'vse' && <SelectedItemsInfo s={s} items={[it]} seated />}
        </div>
      </div>
    </aside>
  );
}
