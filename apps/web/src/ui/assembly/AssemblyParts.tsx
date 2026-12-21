// Tlačítka + Přidat kus (režim klikání na atypy, Esc konec) a + Společný díl ▾ u sestavy (A5c akceptační
// list 8). Vše jsou příkazy assembly.* (stejné jako pro AI).
import {
  assemblyPickIds,
  SHARED_PART_KINDS,
  SHARED_PART_NAMES,
  type FurnitureAssembly,
} from '@bim-light/core';
import { addingTo, startAdding, stopAdding } from '../../session/assembly-add.ts';
import { selectIds } from '../../session/groups.ts';
import type { Session } from '../../session/session.ts';
import { MenuButton } from './MenuButton.tsx';

/** Tlačítka přidání; `only` ukáže jen jedno (editor sestavy je má pod svou skupinou, maketa A5d). */
export function AssemblyAddButtons(p: { s: Session; a: FurnitureAssembly; only?: 'piece' | 'shared' }) {
  const { s, a, only } = p;
  const on = addingTo(s) === a.id;
  const add = (kind: (typeof SHARED_PART_KINDS)[number]) => {
    if (s.run('assembly.addSharedPart', { assemblyId: a.id, kind }).ok) {
      const now = s.model.furnitureAssemblies[a.id];
      if (now) selectIds(s, assemblyPickIds(s.model, now));
    }
  };
  return (
    <div class="ib-buttons">
      {only !== 'shared' && (
        <button
          data-testid="assembly-add-piece"
          aria-pressed={on}
          title="Klikej v půdorysu nebo ve 3D na atypy, které přidat; Esc ukončí"
          onClick={() => (on ? stopAdding(s) : startAdding(s, a.id))}
        >
          {on ? 'Přidávání… (Esc)' : '+ Přidat kus'}
        </button>
      )}
      {only !== 'piece' && (
        <MenuButton
          label="+ Společný díl"
          testid="assembly-shared"
          title="Díl přes víc kusů v jednom kuse; délka a poloha se počítají z členů"
          items={SHARED_PART_KINDS.map((k) => [k, SHARED_PART_NAMES[k], () => add(k)] as const)}
        />
      )}
    </div>
  );
}
