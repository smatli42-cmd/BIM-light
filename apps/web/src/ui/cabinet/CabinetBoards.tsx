// Role a dílce skříně v info boxu (návrh nábytku N1): role nese materiál, dekor, hranu a tloušťku; dílec
// se vybere ze seznamu a jeho poloha, rozměry, role, materiál a závěs se upraví (cabinet.setBoard); u čela
// přihrádky druh pantu (cabinet.setSpace).
import {
  BOARD_ROLES,
  boardMaterialId,
  cabinetBox,
  cabinetCut,
  frontSpacePath,
  ROLE_DEFAULTS,
  ROLE_NAMES,
  type Board,
  type BoardRole,
  type Cabinet,
  type DoorHinge,
} from '@bim-light/core';
import { hingesFor } from './hinges.ts';
import { pickBoard, pickedBoardOf } from '../../session/cabinet-board.ts';
import { BoardCutouts } from '../cutout/CutoutList.tsx';
import type { Session } from '../../session/session.ts';
import { Section } from '../infobox/Section.tsx';
import { Num, Pick, Seg } from '../stair/StairFields.tsx';
import { Txt } from './fields.tsx';
import { OverlayPick } from './OverlayPick.tsx';
import { PlinthStyle } from './PlinthStyle.tsx';

const ORIENT = [
  ['front', 'Svislý podélný'],
  ['side', 'Svislý příčný'],
  ['flat', 'Vodorovný'],
] as const;
const HINGES: readonly (readonly [DoorHinge, string])[] = [
  ['left', 'Závěs vlevo'],
  ['right', 'Závěs vpravo'],
  ['top', 'Výklop'],
  ['bottom', 'Sklopná'],
];

const roleItems = BOARD_ROLES.map((r) => [r, ROLE_NAMES[r]] as const);
const materials = (s: Session) =>
  Object.values(s.model.materials)
    .map((m) => [m.id, m.name] as const)
    .sort((a, b) => a[1].localeCompare(b[1], 'cs'));

/** Role, které skříň používá: materiál, dekor, hrana a tloušťka (legenda výkresu po skupinách). */
export function CabinetRoles({ s, c }: { s: Session; c: Cabinet }) {
  return (
    <Section
      title="Role dílců"
      info="Materiál, dekor a hrana platí pro všechny dílce role (legenda výkresu)."
    >
      <RoleFields s={s} c={c} />
    </Section>
  );
}

/** Pole rolí bez nadpisu sekce (panel skříně R7). */
export function RoleFields({ s, c }: { s: Session; c: Cabinet }) {
  // Zaklopení není dílec v datech – role se ukáže, když skříň zaklopení má.
  const covered = cabinetCut(s.model, c).cover.length > 0;
  const used = BOARD_ROLES.filter((r) => c.boards.some((b) => b.role === r) || (r === 'cover' && covered));
  const set = (role: BoardRole, key: string, v: unknown) =>
    s.run('cabinet.setRole', { cabinetId: c.id, role, [key]: v });
  const mats = [['', '(bez materiálu)'] as const, ...materials(s)];
  return (
    <>
      {used.map((r) => {
        const spec = c.roles[r] ?? { ...ROLE_DEFAULTS[r], materialId: null };
        return (
          <fieldset key={r} data-testid={`cabinet-role-${r}`}>
            <legend>{ROLE_NAMES[r]}</legend>
            <Pick
              label="Materiál"
              testid={`cabinet-role-${r}-material`}
              value={spec.materialId ?? ''}
              items={mats}
              on={(v) => set(r, 'materialId', v || null)}
            />
            <Txt
              label="Dekor"
              testid={`cabinet-role-${r}-decor`}
              value={spec.decor}
              on={(v) => set(r, 'decor', v)}
            />
            <Txt
              label="Hrana"
              testid={`cabinet-role-${r}-edge`}
              value={spec.edge}
              on={(v) => set(r, 'edge', v)}
            />
            <Num
              label="Tloušťka"
              testid={`cabinet-role-${r}-thickness`}
              value={spec.thickness}
              on={(v) => set(r, 'thickness', v)}
            />
          </fieldset>
        );
      })}
    </>
  );
}

type SetBoard = (key: string, v: unknown) => void;

/** Poloha a rozměry dílce v místních souřadnicích skříně. */
function BoardSize({ b, set }: { b: Board; set: SetBoard }) {
  return (
    <>
      <Num label="Poloha x (zleva)" testid="cabinet-board-x" of={b.id} value={b.x} on={(v) => set('x', v)} />
      <Num
        label="Poloha y (od čela)"
        testid="cabinet-board-y"
        of={b.id}
        value={b.y}
        on={(v) => set('y', v)}
      />
      <Num
        label="Poloha z (od spodku)"
        testid="cabinet-board-z"
        of={b.id}
        value={b.z}
        on={(v) => set('z', v)}
      />
      <Num
        label="Délka"
        testid="cabinet-board-length"
        of={b.id}
        value={b.length}
        on={(v) => set('length', v)}
      />
      <Num label="Šířka" testid="cabinet-board-width" of={b.id} value={b.width} on={(v) => set('width', v)} />
      <Num
        label="Tloušťka"
        testid="cabinet-board-thickness"
        of={b.id}
        value={b.thickness}
        on={(v) => set('thickness', v)}
      />
    </>
  );
}

/** Čelo: druh pantu přihrádky, u dvířek strana závěsu. */
function BoardFront({ s, c, b, set }: { s: Session; c: Cabinet; b: Board; set: SetBoard }) {
  return (
    <>
      {frontSpacePath(b) && (
        <OverlayPick
          s={s}
          c={c}
          paths={[frontSpacePath(b) as number[]]}
          value={b.overlay ?? 'full'}
          testid="cabinet-board-overlay"
        />
      )}
      {b.role === 'door' && (
        <Seg
          testid="cabinet-board-hinge"
          value={b.hinge ?? 'left'}
          items={hingesFor(HINGES, b.hinge)}
          on={(v) => set('hinge', v)}
        />
      )}
    </>
  );
}

/** Zámek ruční úpravy: dílec se vrátí podle přihrádek (navrh-editor-skrine 2.5). */
function Unlock({ s, c, b }: { s: Session; c: Cabinet; b: Board }) {
  if (!b.locked) return null;
  return (
    <button
      data-testid="cabinet-board-unlock"
      title="Dílec se vrátí podle přihrádek (navrh-editor-skrine 2.5)"
      onClick={() => s.run('cabinet.setBoard', { cabinetId: c.id, boardId: b.id, locked: false })}
    >
      🔒 Zrušit ruční úpravu
    </button>
  );
}

function BoardFields({ s, c, b }: { s: Session; c: Cabinet; b: Board }) {
  const set: SetBoard = (key, v) => s.run('cabinet.setBoard', { cabinetId: c.id, boardId: b.id, [key]: v });
  const own = b.materialId !== undefined;
  const mats = [['@role', '(podle role)'] as const, ['', '(bez materiálu)'] as const, ...materials(s)];
  const mat = own ? (b.materialId ?? '') : '@role';
  return (
    <div data-testid="cabinet-board" class="ib-sub">
      <Unlock s={s} c={c} b={b} />
      <Txt label="Název" testid="cabinet-board-name" value={b.name} on={(v) => set('name', v)} />
      <Pick
        label="Role"
        testid="cabinet-board-role"
        value={b.role}
        items={roleItems}
        on={(v) => set('role', v)}
      />
      {b.role === 'plinth' && <PlinthStyle s={s} c={c} testid="cabinet-board-plinth-style" />}
      {b.role !== 'plinth' && (
        <Pick
          label="Natočení"
          testid="cabinet-board-orientation"
          value={b.orientation}
          items={ORIENT}
          on={(v) => set('orientation', v)}
        />
      )}
      <BoardSize b={b} set={set} />
      <Pick
        label="Materiál"
        testid="cabinet-board-material"
        value={mat}
        items={mats}
        on={(v) =>
          v === '@role'
            ? s.run('cabinet.setBoard', { cabinetId: c.id, boardId: b.id, useRole: true })
            : set('materialId', v || null)
        }
      />
      <BoardFront s={s} c={c} b={b} set={set} />
      <BoardCutouts s={s} c={c} b={b} />
    </div>
  );
}

const size = (b: Board) => `${Math.round(b.length)} × ${Math.round(b.width)} × ${Math.round(b.thickness)}`;

/** Nový dílec: police přes vnitřní šířku v půlce výšky (pak se upraví úchopy nebo poli). */
function addShelf(s: Session, c: Cabinet) {
  const k = cabinetBox(c);
  const t = c.roles.shelfAdjustable.thickness;
  const r = s.run('cabinet.addBoard', {
    cabinetId: c.id,
    role: 'shelfAdjustable',
    orientation: 'flat',
    x: k.x + t,
    y: k.y,
    z: Math.round(k.z + k.dz / 2),
    length: Math.max(1, k.dx - 2 * t),
    width: Math.max(1, k.dy - t),
  });
  const last = r.ok ? s.model.cabinets[c.id]?.boards.at(-1) : undefined;
  if (last) pickBoard(s, c.id, last.id);
}

/** Seznam dílců; klik vybere dílec (zvýrazní ho v půdorysu s úchopy) a ukáže jeho vlastnosti. */
export function CabinetBoards({ s, c }: { s: Session; c: Cabinet }) {
  const pick = pickedBoardOf(c.id);
  const b = c.boards.find((x) => x.id === pick);
  const setPick = (id: string | null) => pickBoard(s, c.id, id);
  return (
    <Section
      title={`Dílce (${c.boards.length})`}
      info="Klikni na dílec – ukáže se jeho poloha, rozměry a materiál."
    >
      <ul class="ib-list" data-testid="cabinet-boards">
        {c.boards.map((x) => (
          <li key={x.id}>
            <button
              aria-pressed={x.id === pick}
              data-testid={`cabinet-board-${x.id}`}
              title={s.model.materials[boardMaterialId(c, x) ?? '']?.name ?? ''}
              onClick={() => setPick(x.id === pick ? null : x.id)}
            >
              {x.name} – {size(x)}
            </button>
          </li>
        ))}
      </ul>
      <div class="ib-row">
        <button data-testid="cabinet-board-add" onClick={() => addShelf(s, c)}>
          Přidat dílec
        </button>
        <button
          data-testid="cabinet-board-delete"
          disabled={!b || c.boards.length < 2}
          onClick={() => b && s.run('cabinet.deleteBoards', { cabinetId: c.id, boardIds: [b.id] })}
        >
          Smazat dílec
        </button>
      </div>
      {b && <BoardFields s={s} c={c} b={b} />}
    </Section>
  );
}
