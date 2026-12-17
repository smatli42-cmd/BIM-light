// Uložit do knihovny skříní (připomínka uživatele 2026-12-11 – 2): položka nabídky Další ▾ otevře
// pole pro název a kategorii (nabídka Nábytek, připomínka 2); Enter / Uložit spustí cabinetType.save.
import { CABINET_CATEGORIES, DEFAULT_CABINET_CATEGORY, type Cabinet } from '@bim-light/core';
import { useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';

function CategorySelect({ value, set }: { value: string; set: (v: string) => void }) {
  return (
    <select
      data-testid="cab-save-type-category"
      title="Kategorie v nabídce Nábytek"
      value={value}
      onChange={(e) => set(e.currentTarget.value)}
    >
      {CABINET_CATEGORIES.map((k) => (
        <option key={k.key} value={k.key}>
          {k.name}
        </option>
      ))}
    </select>
  );
}

const nameOf = (c: Cabinet) => [c.mark, c.name].filter(Boolean).join(' ');

/** Pole názvu a kategorie otevřené z nabídky Další ▾; `onClose` ho po uložení / zrušení schová. */
export function SaveTypeForm({ s, c, onClose }: { s: Session; c: Cabinet; onClose: () => void }) {
  const [name, setName] = useState(nameOf(c));
  const [category, setCategory] = useState(DEFAULT_CABINET_CATEGORY);
  const save = () => {
    const r = s.run('cabinetType.save', { cabinetId: c.id, name: name.trim(), category });
    if (!r.ok) return;
    s.toast(`Skříň uložena do knihovny skříní jako „${name.trim()}“`);
    onClose();
  };
  return (
    <span class="save-type">
      <input
        data-testid="cab-save-type-name"
        value={name}
        placeholder="Název skříně v knihovně"
        onInput={(e) => setName(e.currentTarget.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') save();
          if (e.key === 'Escape') onClose();
        }}
      />
      <CategorySelect value={category} set={setCategory} />
      <button data-testid="cab-save-type-ok" disabled={!name.trim()} onClick={save}>
        Uložit
      </button>
      <button onClick={onClose}>Zrušit</button>
    </span>
  );
}
