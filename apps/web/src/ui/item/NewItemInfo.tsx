// Nástroj Předmět v info boxu (volný nábytek P1): šablona (židle, stůl, pohovka, postel), typ šablony
// v projektu (nebo nový) a natočení čela. Rozměry kusu se mění po vložení u kusu (item.update).
import { ITEM_TEMPLATES, templateOf } from '@bim-light/core';
import { itemDefaults } from '../../session/item-defaults.ts';
import type { Session } from '../../session/session.ts';
import { Section } from '../infobox/Section.tsx';
import { Num, Seg } from '../stair/StairFields.tsx';

const TEMPLATE_ITEMS = ITEM_TEMPLATES.map((t) => [t, templateOf(t).name] as const);

export function NewItemInfo({ s }: { s: Session }) {
  const d = itemDefaults(s);
  const set = (k: string, v: unknown) => {
    Object.assign(d, { [k]: v });
    s.changed();
  };
  const types = Object.values(s.model.itemTypes).filter((t) => t.source.template === d.template);
  return (
    <div data-testid="item-new">
      <Section
        title="Předmět"
        info="Klik vloží předmět zadní hranou do bodu; čelo míří podle natočení (0 = dolů)."
      >
        <Seg
          testid="item-new-template"
          value={d.template}
          items={TEMPLATE_ITEMS}
          on={(v) => (set('typeId', null), set('template', v))}
        />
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
      </Section>
    </div>
  );
}
