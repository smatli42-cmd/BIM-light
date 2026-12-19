// Nástroj Předmět v info boxu (volný nábytek P1, P2): šablona ze seznamu (židle, křeslo, pohovky, stoly, postel,
// noční stolek, komoda, TV stolek), typ šablony v projektu (nebo nový) a natočení čela. Rozměry kusu se mění po vložení u kusu (item.update).
import { ITEM_TEMPLATES, sourceKey, templateOf, type Model } from '@bim-light/core';
import { itemDefaults } from '../../session/item-defaults.ts';
import type { Session } from '../../session/session.ts';
import { Section } from '../infobox/Section.tsx';
import { Num } from '../stair/StairFields.tsx';
import { flag } from '../../flags.ts';
import { TemplateShare } from './TemplateShare.tsx';

/** Vestavěné šablony, pak vlastní šablony projektu (navrh-p2b-sablony PS2). */
const templateItems = (m: Model) => [
  ...ITEM_TEMPLATES.filter((t) => !templateOf(t).front).map((t) => [t, templateOf(t).name] as const),
  ...Object.values(m.itemTemplates).map((t) => [t.id, `${t.name} (vlastní)`] as const),
];

function TemplatePick({ m, value, on }: { m: Model; value: string; on: (v: string) => void }) {
  return (
    <label>
      Šablona
      <select data-testid="item-new-template" value={value} onChange={(e) => on(e.currentTarget.value)}>
        {templateItems(m).map(([id, name]) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}

export function NewItemInfo({ s }: { s: Session }) {
  const d = itemDefaults(s);
  const set = (k: string, v: unknown) => {
    Object.assign(d, { [k]: v });
    s.changed();
  };
  const types = Object.values(s.model.itemTypes).filter((t) => sourceKey(t.source) === d.template);
  return (
    <div data-testid="item-new">
      <Section
        title="Předmět"
        info="Klik vloží předmět zadní hranou do bodu; čelo míří podle natočení (0 = dolů)."
      >
        <TemplatePick m={s.model} value={d.template} on={(v) => (set('typeId', null), set('template', v))} />
        {types.length > 0 && (
          <label>
            Typ
            <select
              data-testid="item-new-type"
              value={types.some((t) => t.id === d.typeId) ? (d.typeId ?? '') : ''}
              onChange={(e) => set('typeId', e.currentTarget.value || null)}
            >
              <option value="">{`první typ šablony (${types[0]?.mark})`}</option>
              {types.map((t) => (
                <option key={t.id} value={t.id}>{`${t.mark} ${t.name}`}</option>
              ))}
            </select>
          </label>
        )}
        <Num
          label="Natočení čela (°)"
          testid="item-new-rotation"
          value={d.rotation}
          on={(v) => set('rotation', v)}
        />
        {flag('sablony-sdileni') && <TemplateShare s={s} template={d.template} />}
      </Section>
    </div>
  );
}
