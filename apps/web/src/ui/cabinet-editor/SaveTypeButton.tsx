// Uložit do knihovny skříní (připomínka uživatele 2026-12-11 – 2): tlačítko v hlavičce editoru skříně otevře
// pole pro název; Enter / Uložit spustí cabinetType.save. Vložení z knihovny: dialog Nová skříň.
import type { Cabinet } from '@bim-light/core';
import { useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';

export function SaveTypeButton({ s, c }: { s: Session; c: Cabinet }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const save = () => {
    const r = s.run('cabinetType.save', { cabinetId: c.id, name: name.trim() });
    if (!r.ok) return;
    s.toast(`Skříň uložena do knihovny skříní jako „${name.trim()}“`);
    setOpen(false);
  };
  if (!open)
    return (
      <button
        data-testid="cab-editor-save-type"
        title="Uloží skříň do knihovny skříní projektu (vložíš ji tlačítkem Nová skříň › Z knihovny skříní; přenáší se šablonou)"
        onClick={() => {
          setName([c.mark, c.name].filter(Boolean).join(' '));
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
      <button data-testid="cab-save-type-ok" disabled={!name.trim()} onClick={save}>
        Uložit
      </button>
      <button onClick={() => setOpen(false)}>Zrušit</button>
    </span>
  );
}
