// Nástroj Předmět v info boxu (volný nábytek P1, P2): šablona ze seznamu (židle, křeslo, pohovky, stoly, postel,
// noční stolek, komoda, TV stolek; zařizovací předměty umyvadlo, WC, vana – skupiny Z3), typ šablony v projektu (nebo nový) a natočení čela. Rozměry kusu se mění po vložení u kusu (item.update).
import {
  fullParams,
  ITEM_TEMPLATES,
  partMountOf,
  sourceKey,
  sourceOf,
  templateFor,
  templateOf,
  type ItemType,
  type Model,
  type Seating,
} from '@bim-light/core';
import { flag } from '../../flags.ts';
import { itemDefaults, type ItemDefaults } from '../../session/item-defaults.ts';
import type { Session } from '../../session/session.ts';
import { Section } from '../infobox/Section.tsx';
import { Num } from '../stair/StairFields.tsx';
import { newTemplate } from '../../session/template-editor.ts';
import { SeatedPreview } from './SeatedPreview.tsx';
import { SeatingFields } from './SeatingInfo.tsx';
import { TemplateShare } from './TemplateShare.tsx';

type Group = readonly [string, readonly (readonly [string, string])[]];

/** Skupina vestavěné šablony podle funkce (návrh Značky 2D kap. 13, Z3). */
const groupOf = (f: string | undefined) =>
  !f || f === 'furniture' ? 'Nábytek' : f === 'fixture' ? 'Zařizovací předměty' : 'Doplňky a spotřebiče';

/** Vestavěné šablony ve skupinách Nábytek / Zařizovací předměty / Doplňky a spotřebiče, pak Vlastní (PS2). */
const templateGroups = (m: Model): Group[] => {
  // Čalounění a vlastní kování se přidávají v editoru nábytku jako pracovní deska (pokyn uživatele 2026-12-26).
  const inEditor = flag('nabytek-menu');
  const built = ITEM_TEMPLATES.filter((t) => !templateOf(t).front && !(inEditor && templateOf(t).panel));
  const names = ['Nábytek', 'Zařizovací předměty', 'Doplňky a spotřebiče'];
  const groups: Group[] = names.map((g) => [
    g,
    built.filter((t) => groupOf(templateOf(t).function) === g).map((t) => [t, templateOf(t).name] as const),
  ]);
  const own = Object.values(m.itemTemplates)
    // Šablona čalounění jde vložit i jako samostatný panel (STAV-nabytek-atyp / panel 1).
    .filter((t) => !partMountOf(t) || (partMountOf(t) === 'upholstery' && !inEditor))
    .filter((t) => !(inEditor && t.function === 'hardware'))
    .map((t) => [t.id, `${t.name} (vlastní)`] as const);
  return [...groups, ['Vlastní', own] as const].filter(([, xs]) => xs.length);
};

function TemplatePick({ m, value, on }: { m: Model; value: string; on: (v: string) => void }) {
  return (
    <label>
      Šablona
      <select data-testid="item-new-template" value={value} onChange={(e) => on(e.currentTarget.value)}>
        {templateGroups(m).map(([g, xs]) => (
          <optgroup key={g} label={g}>
            {xs.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
    </label>
  );
}

/** Osazení do desky před vložením (umyvadlo, dřez, varná deska); výchozí podle typu, který se vloží. */
function NewSeating({ s, d, on }: { s: Session; d: ItemDefaults; on: (v: Seating) => void }) {
  const source = sourceOf(s.model, d.template);
  if (!source) return null;
  const types = Object.values(s.model.itemTypes).filter((x) => sourceKey(x.source) === d.template);
  const type = types.find((x) => x.id === d.typeId) ?? types[0];
  const t = templateFor(s.model, source);
  const params = fullParams(t, type?.params ?? {});
  const value = d.seating ?? type?.seating;
  return (
    <>
      <SeatedPreview t={t} params={params} value={value} testid="item-new-preview" />
      <SeatingFields t={t} params={params} value={value} testid="item-new-seating" on={on} />
    </>
  );
}

function TypePick(p: { types: readonly ItemType[]; value: string | null; on: (id: string | null) => void }) {
  if (!p.types.length) return null;
  return (
    <label>
      Typ
      <select
        data-testid="item-new-type"
        value={p.types.some((t) => t.id === p.value) ? (p.value ?? '') : ''}
        onChange={(e) => p.on(e.currentTarget.value || null)}
      >
        <option value="">{`první typ šablony (${p.types[0]?.mark})`}</option>
        {p.types.map((t) => (
          <option key={t.id} value={t.id}>{`${t.mark} ${t.name}`}</option>
        ))}
      </select>
    </label>
  );
}

export function NewItemInfo({ s }: { s: Session }) {
  const d = itemDefaults(s);
  const set = (p: Partial<ItemDefaults>) => {
    Object.assign(d, p);
    s.changed();
  };
  const types = Object.values(s.model.itemTypes).filter((t) => sourceKey(t.source) === d.template);
  return (
    <div data-testid="item-new">
      <Section
        title="Předmět"
        info="Klik vloží předmět zadní hranou do bodu; čelo míří podle natočení (0 = dolů)."
      >
        <TemplatePick
          m={s.model}
          value={d.template}
          on={(v) => set({ typeId: null, seating: null, template: v })}
        />
        <NewSeating s={s} d={d} on={(seating) => set({ seating })} />
        <TypePick types={types} value={d.typeId} on={(typeId) => set({ typeId, seating: null })} />
        <Num
          label="Natočení čela (°)"
          testid="item-new-rotation"
          value={d.rotation}
          on={(v) => set({ rotation: v })}
        />
        <button
          data-testid="item-template-new"
          title="Prázdná šablona s mírami šířka, hloubka a výška; díly přidáš v editoru"
          onClick={() => newTemplate(s)}
        >
          Nová šablona
        </button>
        <TemplateShare s={s} template={d.template} />
      </Section>
    </div>
  );
}
