// Seznam kusů sestavy v info boxu (A5c akceptační list 8): členové podle označení a společné díly; klik vybere
// jeden kus, × u člena = Vyjmout ze sestavy, × u společného dílu = smazat. Pod seznamem + Přidat kus (režim
// klikání na atypy, Esc konec) a + Společný díl ▾. Vše jsou příkazy assembly.* (stejné jako pro AI).
import {
  assemblyPickIds,
  memberMarks,
  SHARED_PART_KINDS,
  SHARED_PART_NAMES,
  sharedParts,
  type FurnitureAssembly,
} from '@bim-light/core';
import { addingTo, startAdding, stopAdding } from '../../session/assembly-add.ts';
import { selectIds } from '../../session/groups.ts';
import type { Session } from '../../session/session.ts';
import { MenuButton } from './MenuButton.tsx';

interface RowProps {
  label: string;
  testid: string;
  pick: () => void;
  drop: (() => void) | null;
  dropTitle: string;
}

function Row(p: RowProps) {
  return (
    <li class="ib-row">
      <button onClick={p.pick}>{p.label}</button>
      {p.drop && (
        <button class="ib-x" data-testid={p.testid} title={p.dropTitle} onClick={p.drop}>
          ×
        </button>
      )}
    </li>
  );
}

/** Seznam kusů a společných dílů; s `edit` i × (vyjmout / smazat). */
export function AssemblyPartList({ s, a, edit }: { s: Session; a: FurnitureAssembly; edit: boolean }) {
  const marks = memberMarks(s.model, a);
  const members = [...marks.entries()].sort((p, q) => p[1].localeCompare(q[1], 'cs', { numeric: true }));
  const pick = (id: string) => selectIds(s, [id]);
  const whole = () => {
    const now = s.model.furnitureAssemblies[a.id];
    if (now) selectIds(s, assemblyPickIds(s.model, now));
  };
  const out = (id: string) => {
    if (s.run('assembly.removeMember', { assemblyId: a.id, memberIds: [id] }).ok) whole();
  };
  const del = (id: string) => {
    if (s.run('assembly.removeSharedPart', { ids: [id] }).ok) whole();
  };
  return (
    <ul class="ib-list" data-testid="assembly-members">
      {members.map(([id, mark]) => (
        <Row
          key={id}
          label={`${mark} ${s.model.cabinets[id]?.name ?? ''}`}
          testid={`assembly-out-${mark}`}
          dropTitle="Vyjmout ze sestavy – kus zůstane jako samostatný atyp"
          pick={() => pick(id)}
          drop={edit ? () => out(id) : null}
        />
      ))}
      {sharedParts(s.model, a.id).map((c) => (
        <Row
          key={c.id}
          label={`${c.mark} ${c.name}`}
          testid={`assembly-del-${c.mark}`}
          dropTitle="Smazat společný díl"
          pick={() => pick(c.id)}
          drop={edit ? () => del(c.id) : null}
        />
      ))}
    </ul>
  );
}

/** + Přidat kus (režim) a + Společný díl ▾. */
export function AssemblyAddButtons({ s, a }: { s: Session; a: FurnitureAssembly }) {
  const on = addingTo(s) === a.id;
  const add = (kind: (typeof SHARED_PART_KINDS)[number]) => {
    if (s.run('assembly.addSharedPart', { assemblyId: a.id, kind }).ok) {
      const now = s.model.furnitureAssemblies[a.id];
      if (now) selectIds(s, assemblyPickIds(s.model, now));
    }
  };
  return (
    <div class="ib-buttons">
      <button
        data-testid="assembly-add-piece"
        aria-pressed={on}
        title="Klikej v půdorysu nebo ve 3D na atypy, které přidat; Esc ukončí"
        onClick={() => (on ? stopAdding(s) : startAdding(s, a.id))}
      >
        {on ? 'Přidávání… (Esc)' : '+ Přidat kus'}
      </button>
      <MenuButton
        label="+ Společný díl"
        testid="assembly-shared"
        title="Díl přes víc kusů v jednom kuse; délka a poloha se počítají z členů"
        items={SHARED_PART_KINDS.map((k) => [k, SHARED_PART_NAMES[k], () => add(k)] as const)}
      />
    </div>
  );
}
