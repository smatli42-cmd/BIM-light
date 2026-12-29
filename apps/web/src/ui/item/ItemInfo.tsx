// Předmět v info boxu (volný nábytek P1): typ (označení, název, přepnutí na jiný typ téže šablony), parametry
// kusu generované z popisu šablony (základ 15 – rozsahy a volby z jádra), natočení, zrcadlení a výška.
// Změna parametru mění jen tento kus (rozhodnutí uživatele 2026-12-12); hodnoty jdou do item.update.
import {
  fullParams,
  isFurniturePart,
  sourceKey,
  typeTemplate,
  type Item,
  type ItemType,
  type ParamSpec,
} from '@bim-light/core';
import { bodyParams } from '../../session/fixture-outlets.ts';
import type { Session } from '../../session/session.ts';
import { PieceDrawingSection } from '../piece-drawing/PieceDrawingSection.tsx';
import { Section } from '../infobox/Section.tsx';
import { Num, Seg } from '../stair/StairFields.tsx';
import { Txt } from '../cabinet/fields.tsx';
import { ItemSymbolInfo } from './ItemSymbolInfo.tsx';
import { FurnitureFacts } from '../furniture/FurnitureFacts.tsx';
import { ApplianceFactsSection, ApplianceTypeSection } from './ApplianceInfo.tsx';
import { MountSection } from './MountInfo.tsx';
import { placeLimits } from './place-limits.ts';
import { SeatingSection } from './SeatingInfo.tsx';
import { openTemplateEditor } from '../../session/template-editor.ts';
import { TemplateShare } from './TemplateShare.tsx';
import { FurniturePartInfo } from './FurniturePartInfo.tsx';
import { ItemFunctionFields } from './ItemFunctionInfo.tsx';

const OPTION_NAMES: Readonly<Record<string, string>> = {
  four: '4 nohy',
  pedestal: 'Podnož',
  plinth: 'Sokl',
  legs: 'Nožky',
  plain: 'Hladké',
  channelsV: 'Svislé kanály',
  channelsH: 'Vodorovné kanály',
  squares: 'Prošité čtverce',
  diamonds: 'Kosočtverce s knoflíky',
  piped: 'Hladké s lemem',
};

/** Víc voleb se do řady tlačítek nevejde – seznam. */
const MANY = 4;

interface FieldProps {
  spec: ParamSpec;
  value: unknown;
  on: (v: unknown) => void;
  testid: string;
}

function OptionField({ spec, value, on, testid }: FieldProps) {
  const options = spec.options ?? [];
  if (options.length > MANY)
    return (
      <label>
        {spec.label}
        <select data-testid={testid} value={String(value)} onChange={(e) => on(e.currentTarget.value)}>
          {options.map((o) => (
            <option key={o} value={o}>
              {OPTION_NAMES[o] ?? o}
            </option>
          ))}
        </select>
      </label>
    );
  return (
    <label>
      {spec.label}
      <Seg
        testid={testid}
        value={String(value)}
        items={options.map((o) => [o, OPTION_NAMES[o] ?? o] as const)}
        on={on}
      />
    </label>
  );
}

function ParamField({ spec, value, on, testid }: FieldProps) {
  // Ano/ne vlastní šablony (PS2) se ukládá jako 1 / 0.
  const flag = spec.unit === 'ano/ne';
  if (typeof spec.default === 'boolean' || flag)
    return (
      <label class="check">
        <input
          type="checkbox"
          data-testid={testid}
          checked={!!value}
          onChange={(e) => on(flag ? (e.currentTarget.checked ? 1 : 0) : e.currentTarget.checked)}
        />
        {spec.label}
      </label>
    );
  if (spec.options) return <OptionField {...{ spec, value, on, testid }} />;
  return (
    <Num
      label={`${spec.label}${spec.unit === 'ks' ? ' (ks)' : ''}`}
      testid={testid}
      value={Number(value)}
      on={on}
    />
  );
}

type Update = (p: Record<string, unknown>) => void;

function TypeSection(props: { s: Session; type: ItemType; it: Item; update: Update }) {
  const { s, type, it, update } = props;
  const t = typeTemplate(s.model, type);
  const sameTemplate = Object.values(s.model.itemTypes).filter(
    (x) => sourceKey(x.source) === sourceKey(type.source),
  );
  const setType = (p: Record<string, unknown>) => s.run('itemType.update', { typeId: type.id, ...p });
  return (
    <Section
      title={`Typ – ${t.name}`}
      info="Typ dává výchozí rozměry nových kusů a materiály; rozměry tohoto kusu se mění níže."
    >
      <Txt label="Označení" testid="item-type-mark" value={type.mark} on={(v) => setType({ mark: v })} />
      <Txt label="Název" testid="item-type-name" value={type.name} on={(v) => setType({ name: v })} />
      <ItemFunctionFields s={s} type={type} />
      <ItemSymbolInfo s={s} type={type} />
      <button
        data-testid="item-type-duplicate"
        title="Kopie typu s dalším označením; kus ji hned dostane – pak ji přejmenuj a uprav"
        onClick={() => s.run('itemType.duplicate', { typeId: type.id, itemIds: [it.id] })}
      >
        Duplikovat typ
      </button>
      {sameTemplate.length > 1 && (
        <label>
          Typ kusu
          <select
            data-testid="item-type"
            value={type.id}
            onChange={(e) => update({ typeId: e.currentTarget.value })}
          >
            {sameTemplate.map((x) => (
              <option key={x.id} value={x.id}>{`${x.mark} ${x.name}`}</option>
            ))}
          </select>
        </label>
      )}
    </Section>
  );
}

function PlaceSection({ it, update }: { it: Item; update: Update }) {
  const has = placeLimits(it);
  return (
    <Section title="Umístění">
      {has.rotation && (
        <Num
          label="Natočení (°)"
          testid="item-rotation"
          value={it.rotation}
          on={(v) => update({ rotation: v })}
        />
      )}
      {has.elevation && (
        <Num
          label="Výška nad podlahou (mm)"
          testid="item-elevation"
          value={it.elevation}
          on={(v) => update({ elevation: v })}
        />
      )}
      {has.mirrored && (
        <label class="check">
          <input
            type="checkbox"
            data-testid="item-mirrored"
            checked={it.mirrored}
            onChange={(e) => update({ mirrored: e.currentTarget.checked })}
          />
          Zrcadlově
        </label>
      )}
      {has.why && (
        <p class="muted" data-testid="item-place-why">
          {has.why}
        </p>
      )}
    </Section>
  );
}

/** Vlastní šablona se upravuje v editoru šablon (PS6); vestavěná jen kopií v knihovně. */
function EditTemplate({ s, id }: { s: Session; id: string }) {
  return (
    <button
      data-testid="item-template-edit"
      title="Míry, díly, vzorce a kontroly šablony; změna se projeví u všech jejích kusů"
      onClick={() => openTemplateEditor(s, id)}
    >
      Upravit šablonu
    </button>
  );
}

function OneItem({ s, it, seated }: { s: Session; it: Item; seated: boolean }) {
  const type = s.model.itemTypes[it.typeId];
  if (!type) return null;
  const t = typeTemplate(s.model, type);
  const update: Update = (p) => s.run('item.update', { itemId: it.id, ...p });
  // Spotřebič (S1, S2): vlastní údaje místo označení N01.
  const appliance = type.function === 'appliance';
  return (
    <div data-testid="item-info">
      {!seated && <SeatingSection key={it.id} s={s} type={type} it={it} />}
      {appliance ? (
        <ApplianceFactsSection s={s} it={it} />
      ) : (
        <Section title="Kus" info="Označení kusu (N01…) do výpisu nábytku a popisky; typ má vlastní značku.">
          <FurnitureFacts s={s} id={it.id} />
        </Section>
      )}
      <PieceDrawingSection s={s} id={it.id} />
      <TypeSection s={s} type={type} it={it} update={update} />
      <Section title="Šablona" info="Šablonu kusu jde uložit jako .json a načíst v jiném projektu (PS8).">
        <div data-testid="item-template-name">{t.name}</div>
        {'custom' in type.source && <EditTemplate s={s} id={type.source.custom} />}
        <TemplateShare s={s} template={'custom' in type.source ? type.source.custom : type.source.template} />
      </Section>
      {appliance && <ApplianceTypeSection s={s} type={type} />}
      <Section title="Rozměry kusu" info="Mění jen tento kus; typ a ostatní kusy zůstanou.">
        {bodyParams(sourceKey(type.source), t.params, fullParams(t, it.params)).map((spec) => (
          <ParamField
            key={spec.key}
            spec={spec}
            value={fullParams(t, it.params)[spec.key]}
            testid={`item-param-${spec.key}`}
            on={(v) => update({ params: { [spec.key]: v } })}
          />
        ))}
      </Section>
      <MountSection s={s} it={it} />
      <PlaceSection it={it} update={update} />
    </div>
  );
}

interface SelectedProps {
  s: Session;
  items: readonly Item[];
  /** Osazení do desky ukázal už panel předmětu (cabinet-menu/item). */
  seated?: boolean;
}

export function SelectedItemsInfo({ s, items, seated = false }: SelectedProps) {
  const one = items.length === 1 ? items[0] : undefined;
  if (one && isFurniturePart(s.model, one)) return <FurniturePartInfo s={s} it={one} />;
  if (one) return <OneItem s={s} it={one} seated={seated} />;
  return <div data-testid="item-info-many">Vybráno předmětů: {items.length}</div>;
}
