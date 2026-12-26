// Funkce místností projektu (Archicad Zone Category) v kartě u pole Kategorie: přidat, přejmenovat, barva výplně,
// druh plochy a smazat. Příkazy roomCategory.create / update / delete.
import { uniqueName, type RoomAreaKind, type RoomCategory } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { Button } from '../kit/Button.tsx';
import { Chevron } from '../kit/Chevron.tsx';
import { DeleteUsed } from '../kit/DeleteUsed.tsx';
import { Input } from '../kit/Input.tsx';
import { Popover } from '../kit/Popover.tsx';

/** Barva nové funkce, dokud si uživatel nevybere vlastní (data projektu, ne vzhled rozhraní). */
const NEW_COLOR = '#e6e6e6';

/** „1 místnost zůstane“, „3 místnosti zůstanou“, „5 místností zůstane“. */
function freed(n: number): string {
  const text = n === 1 ? 'místnost zůstane' : n < 5 ? 'místnosti zůstanou' : 'místností zůstane';
  return `${n} ${text} bez funkce.`;
}

function Row({ s, c }: { s: Session; c: RoomCategory }) {
  const used = Object.values(s.model.rooms).filter((r) => r.categoryId === c.id).length;
  const set = (p: { name?: string; color?: string; areaKind?: RoomAreaKind }) =>
    s.run('roomCategory.update', { categoryId: c.id, ...p });
  return (
    <li>
      <input
        type="color"
        aria-label={`Barva: ${c.name}`}
        data-testid={`room-cat-color-${c.id}`}
        value={c.color}
        onChange={(e) => set({ color: e.currentTarget.value })}
      />
      <Input
        aria-label="Název funkce"
        data-testid={`room-cat-name-${c.id}`}
        value={c.name}
        onChange={(e) => set({ name: e.currentTarget.value })}
      />
      <select
        aria-label={`Druh plochy: ${c.name}`}
        data-testid={`room-cat-kind-${c.id}`}
        value={c.areaKind}
        onChange={(e) => set({ areaKind: e.currentTarget.value as RoomAreaKind })}
      >
        <option value="living">obytná</option>
        <option value="utility">užitková</option>
      </select>
      <DeleteUsed
        what={`funkci ${c.name}`}
        note={used ? freed(used) : null}
        testid={`room-cat-delete-${c.id}`}
        onDelete={() => s.run('roomCategory.delete', { categoryId: c.id })}
      />
    </li>
  );
}

export function RoomCategoriesCard({ s }: { s: Session }) {
  const list = Object.values(s.model.roomCategories);
  const add = () =>
    s.run('roomCategory.create', {
      name: uniqueName(
        list.map((c) => c.name),
        'Nová funkce',
      ),
      color: NEW_COLOR,
    });
  return (
    <Popover
      card
      class="btn btn-sm"
      testid="room-categories"
      panelClass="room-cats"
      button={
        <>
          Upravit funkce <Chevron />
        </>
      }
    >
      {() => (
        <>
          <h5>
            Funkce místností <small>platí pro celý projekt</small>
          </h5>
          <ul class="edit-list">
            {list.map((c) => (
              <Row key={c.id} s={s} c={c} />
            ))}
          </ul>
          <Button small testid="room-cat-new" onClick={add}>
            Přidat funkci
          </Button>
        </>
      )}
    </Popover>
  );
}
