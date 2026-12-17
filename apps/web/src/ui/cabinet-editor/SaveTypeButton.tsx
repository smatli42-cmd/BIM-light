// Uložit do knihovny skříní (připomínka uživatele 2026-12-11 – 2): tlačítko v hlavičce editoru skříně otevře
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

/** `form` = rovnou pole (z nabídky Další ▾ záhlaví R7); `onClose` ho po uložení / zrušení schová. */
export function SaveTypeButton(p: { s: Session; c: Cabinet; form?: boolean; onClose?: () => void }) {
  const { s, c } = p;
  const [open, show] = useState(!!p.form);
  const [name, setName] = useState(p.form ? nameOf(c) : '');
  const setOpen = (v: boolean) => {
    show(v);
    if (!v) p.onClose?.();
  };
  const [category, setCategory] = useState(DEFAULT_CABINET_CATEGORY);
  const save = () => {
    const r = s.run('cabinetType.save', { cabinetId: c.id, name: name.trim(), category });
    if (!r.ok) return;
    s.toast(`Skříň uložena do knihovny skříní jako „${name.trim()}“`);
    setOpen(false);
  };
  if (!open)
    return (
      <button
        data-testid="cab-editor-save-type"
        title="Uloží skříň do knihovny skříní projektu (vložíš ji z nabídky Nábytek v její kategorii; přenáší se šablonou)"
        onClick={() => {
          setName(nameOf(c));
          setOpen(true);
        }}
      >
        Uložit do knihovny
      </button>
    );
  return (
    <span class="save-type">
      <input
        data-testid="cab-save-type-name"
        value={name}
        placeholder="Název skříně v knihovně"
        onInput={(e) => setName(e.currentTarget.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') save();
          if (e.key === 'Escape') setOpen(false);
        }}
      />
      <CategorySelect value={category} set={setCategory} />
      <button data-testid="cab-save-type-ok" disabled={!name.trim()} onClick={save}>
        Uložit
      </button>
      <button onClick={() => setOpen(false)}>Zrušit</button>
    </span>
  );
}
