// Nabídka polí výkazu s hledáním; vpravo hodnota u kusu v náhledu (maketa P3).
import {
  formatCell,
  labelFieldGroups,
  type LabelSubject,
  type LabelTarget,
  type ScheduleField,
} from '@bim-light/core';
import { useState } from 'preact/hooks';
import { Icon } from '../icons/Icon.tsx';
import type { IconName } from '../icons/paths.ts';
import { MenuHead, MenuItem } from '../kit/Menu.tsx';

const ICONS: Readonly<Record<string, IconName>> = {
  Označení: 'draft-label',
  Rozměry: 'dimension',
  Materiál: 'materials',
  Umístění: 'room',
  Stav: 'phase',
};
const plain = (t: string) =>
  t
    .toLocaleLowerCase('cs')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

const valueText = (f: ScheduleField, subject: LabelSubject): string => {
  const v = subject.values[f.key];
  const text = formatCell(f, v);
  return typeof v === 'number' && f.unit ? `${text} ${f.unit}` : text;
};

export function FieldMenu(p: { target: LabelTarget; subject: LabelSubject; pick: (key: string) => void }) {
  const [q, setQ] = useState('');
  const groups = labelFieldGroups(p.target)
    .map((g) => ({ ...g, fields: g.fields.filter((f) => plain(f.label).includes(plain(q.trim()))) }))
    .filter((g) => g.fields.length);
  const first = groups[0]?.fields[0];
  return (
    <>
      <div class="le-search">
        <Icon name="search" size={16} />
        <input
          type="text"
          placeholder="Hledat pole…"
          data-testid="label-field-search"
          value={q}
          ref={(el) => {
            if (el && document.activeElement !== el && !el.dataset['ready']) {
              el.dataset['ready'] = '1';
              el.focus();
            }
          }}
          onInput={(e) => setQ(e.currentTarget.value)}
          onKeyDown={(e) => e.key === 'Enter' && first && p.pick(first.key)}
        />
      </div>
      <div class="le-fields">
        {groups.map((g) => (
          <div key={g.name}>
            <MenuHead>{g.name}</MenuHead>
            {g.fields.map((f) => (
              <MenuItem
                key={f.key}
                icon={ICONS[g.name] ?? 'annotation'}
                label={f.label}
                shortcut={valueText(f, p.subject)}
                testid={`label-field-${f.key}`}
                onClick={() => p.pick(f.key)}
              />
            ))}
          </div>
        ))}
        {!groups.length && <p class="le-hint">Žádné pole neodpovídá.</p>}
      </div>
    </>
  );
}
