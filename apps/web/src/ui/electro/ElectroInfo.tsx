// Vybraný elektro prvek v info boxu (návrh elektro K2 3.4, E2a): typ (jen typy se stejným osazením),
// osazení (poloha podél stěny, strana, výška), označení, velikost značky a délka liniového svítidla.
// Každá změna = electro.update (jeden krok Zpět); prázdná výška = výška typu.
import { electroHeight, lengthOf, type ElectroElement } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { Section } from '../infobox/Section.tsx';
import { Num, Seg } from '../stair/StairFields.tsx';
import { Txt } from '../cabinet/fields.tsx';
import { FAMILY_NAMES } from './NewElectroInfo.tsx';

const SIDES = [
  ['ref', 'Referenční líc'],
  ['opp', 'Protilehlý líc'],
] as const;

function TypeField({ s, el, update }: { s: Session; el: ElectroElement; update: Update }) {
  const mount = s.model.electroTypes[el.typeId]?.mount;
  const types = Object.values(s.model.electroTypes).filter((t) => t.mount === mount);
  return (
    <label>
      Typ
      <select
        data-testid="electro-type"
        value={el.typeId}
        onChange={(e) => update({ typeId: e.currentTarget.value })}
      >
        {types.map((t) => (
          <option key={t.id} value={t.id}>{`${t.name} (${FAMILY_NAMES[t.family]})`}</option>
        ))}
      </select>
    </label>
  );
}

type Update = (p: Record<string, unknown>) => void;

function Placement({ s, el, update }: { s: Session; el: ElectroElement; update: Update }) {
  const h = el.host;
  const height = electroHeight(s.model, el);
  return (
    <Section title="Osazení" info="Poloha podél stěny se měří od začátku stěny; mezerník přehodí stranu.">
      {h.kind === 'wall' && (
        <>
          <Num
            label="Poloha podél stěny"
            testid="electro-offset"
            value={Math.round(h.offset)}
            on={(v) => update({ offset: v })}
          />
          <label>
            Strana stěny
            <Seg testid="electro-side" value={h.side} items={SIDES} on={(v) => update({ side: v })} />
          </label>
        </>
      )}
      {height !== null && (
        <Txt
          label="Výška osazení (prázdné = podle typu)"
          testid="electro-height"
          value={el.height === undefined ? '' : String(el.height)}
          on={(v) => update({ height: v === '' || !Number.isFinite(Number(v)) ? null : Number(v) })}
        />
      )}
    </Section>
  );
}

function OneElectro({ s, el }: { s: Session; el: ElectroElement }) {
  const update: Update = (p) => s.run('electro.update', { elementId: el.id, ...p });
  const t = s.model.electroTypes[el.typeId];
  const linear = t?.symbol.kind === 'linear';
  return (
    <div data-testid="electro-info">
      <Section title="Elektro prvek" info="Typ dává výchozí výšku, značku a popisky.">
        <TypeField s={s} el={el} update={update} />
        <Txt label="Označení" testid="electro-mark" value={el.mark} on={(v) => update({ mark: v })} />
      </Section>
      <Placement s={s} el={el} update={update} />
      <Section title="Značka v půdorysu" info="Velikost značky na papíře (mm); měřítko ji nemění.">
        <Num
          label="Velikost značky (mm)"
          testid="electro-symbol-size"
          value={el.symbol?.size ?? s.model.display.paperSizes.electroSymbol ?? 4}
          on={(v) => update({ symbol: { ...el.symbol, size: v } })}
        />
        {linear && (
          <Num
            label="Délka svítidla"
            testid="electro-length"
            value={lengthOf(s.model, el)}
            on={(v) => update({ length: v })}
          />
        )}
      </Section>
    </div>
  );
}

export function SelectedElectroInfo({ s, elements }: { s: Session; elements: readonly ElectroElement[] }) {
  const [one] = elements;
  if (elements.length === 1 && one) return <OneElectro s={s} el={one} />;
  return (
    <div data-testid="electro-info">
      <Section title={`Elektro prvky: ${elements.length}`} info="Hodnoty uprav u jednotlivého prvku.">
        <p class="hint">Vyber jeden prvek, ať vidíš jeho osazení a značku.</p>
      </Section>
    </div>
  );
}
