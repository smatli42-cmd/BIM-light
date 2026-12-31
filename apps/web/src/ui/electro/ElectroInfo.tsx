// Vybraný elektro prvek v info boxu (návrh elektro K2 3.4, E2a): typ (jen typy se stejným osazením),
// osazení (poloha podél stěny, strana, výška), označení, velikost značky a délka liniového svítidla.
// Každá změna = electro.update (jeden krok Zpět); prázdná výška = výška typu.
import {
  electroHeight,
  electroSymbolSize,
  lengthOf,
  offeredElectroTypes,
  type ElectroElement,
} from '@bim-light/core';
import { oneStep } from '../../session/history.ts';
import type { Session } from '../../session/session.ts';
import { Section } from '../infobox/Section.tsx';
import { StatusSelect } from '../infobox/StatusSelect.tsx';
import { Num, Seg } from '../stair/StairFields.tsx';
import { TextField } from '../infobox/RoomFields.tsx';
import { ElectroTypeCard } from './ElectroTypeCard.tsx';
import { FAMILY_NAMES, setHeight } from './NewElectroInfo.tsx';

const SIDES = [
  ['ref', 'Referenční líc'],
  ['opp', 'Protilehlý líc'],
] as const;

function TypeField({ s, el, update }: { s: Session; el: ElectroElement; update: Update }) {
  const mount = s.model.electroTypes[el.typeId]?.mount;
  const types = offeredElectroTypes(s.model).filter(
    (t) => t.mount === mount && (t.family !== 'ceiling' || t.id === el.typeId),
  );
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
            value={h.offset}
            on={(v) => update({ offset: v })}
          />
          <label>
            Strana stěny
            <Seg testid="electro-side" value={h.side} items={SIDES} on={(v) => update({ side: v })} />
          </label>
        </>
      )}
      {height !== null && (
        <TextField
          label="Výška osazení (prázdné = podle typu)"
          testid="electro-height"
          value={el.height === undefined ? '' : String(el.height)}
          onSet={(v) => setHeight(v, (height) => update({ height }))}
        />
      )}
    </Section>
  );
}

/** Stav (fáze) jednoho i víc prvků jedním krokem Zpět. */
function StatusField({ s, elements }: { s: Session; elements: readonly ElectroElement[] }) {
  const first = elements[0]?.status;
  const pick = (status: string) =>
    oneStep(s, 'Stav elektro prvků', () => {
      for (const el of elements) s.run('electro.update', { elementId: el.id, status });
    });
  const same = elements.every((el) => el.status === first);
  return <StatusSelect testid="electro-status" value={same ? first : undefined} onPick={pick} />;
}

function OneElectro({ s, el }: { s: Session; el: ElectroElement }) {
  const update: Update = (p) => s.run('electro.update', { elementId: el.id, ...p });
  const t = s.model.electroTypes[el.typeId];
  const linear = t?.symbol.kind === 'linear';
  return (
    <div data-testid="electro-info">
      <Section title="Elektro prvek" info="Typ dává výchozí výšku, značku a popisky.">
        <TypeField s={s} el={el} update={update} />
        <ElectroTypeCard
          s={s}
          typeId={el.typeId}
          copyLabel="Kopie typu pro tuto značku"
          onCopy={(copy) =>
            oneStep(s, 'Kopie elektro typu', () => {
              const typeId = copy();
              if (typeId) update({ typeId });
            })
          }
        />
        <TextField
          label="Označení"
          testid="electro-mark"
          value={el.mark}
          onSet={(v) => update({ mark: v.trim() })}
        />
        <StatusField s={s} elements={[el]} />
      </Section>
      <Placement s={s} el={el} update={update} />
      <Section title="Značka v půdorysu" info="Velikost značky na papíře (mm); měřítko ji nemění.">
        <Num
          label="Velikost značky (mm)"
          testid="electro-symbol-size"
          value={electroSymbolSize(s.model, s.view, el)}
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
        <StatusField s={s} elements={elements} />
        <p class="hint">Vyber jeden prvek, ať vidíš jeho osazení a značku.</p>
      </Section>
    </div>
  );
}
