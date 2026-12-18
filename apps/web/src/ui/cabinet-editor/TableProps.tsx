// Panel stolu na míru (atyp A4, navrh-atyp-nabytek-2): tvar, rozměry, podnož a její profil (cabinet.setTable)
// a doplňky desky – průchodka, blok zásuvek, zásuvka, kabelový žlab. „Přidat“ čeká na klik do desky
// v půdorysu (cabinet.addAccessory), × doplněk odebere. Logika je v jádře, panel jen volá příkazy.
import {
  ACCESSORY_KINDS,
  ACCESSORY_NAMES,
  accessorySize,
  TABLE_BASE_NAMES,
  TABLE_BASES,
  tableTop,
  type AccessoryKind,
  type Cabinet,
} from '@bim-light/core';
import { boardCutoutPlacing, startBoardCutoutPlacing } from '../../session/board-cutout-place.ts';
import type { Session } from '../../session/session.ts';
import { IconButton } from '../icons/Icon.tsx';
import { Button } from '../kit/Button.tsx';
import { Num, Pick } from '../stair/StairFields.tsx';

/** Profily podnože v nabídce (šablony profile/templates.ts). */
const BASE_PROFILES = [
  ['rhs-40x40', 'Jekl 40 × 40'],
  ['rhs-60x30', 'Jekl 60 × 30'],
  ['tube-80x3', 'Trubka ø 80'],
] as const;

const SHAPES = [
  ['rect', 'obdélník'],
  ['round', 'kruh'],
] as const;

function place(s: Session, c: Cabinet, kind: AccessoryKind) {
  const top = tableTop(c);
  if (!top) return;
  const size = accessorySize({ id: '', kind, x: 0, y: 0 });
  const round = kind === 'grommet';
  startBoardCutoutPlacing(s, {
    cabinetId: c.id,
    boardId: top.id,
    width: size.width,
    depth: size.depth,
    radius: round ? size.width / 2 : 5,
    view: 'plan',
    accessory: kind,
  });
}

function Accessories({ s, c }: { s: Session; c: Cabinet }) {
  const waiting = boardCutoutPlacing(c.id)?.accessory;
  return (
    <div data-testid="table-accessories">
      <h3>Doplňky desky</h3>
      <ul class="table-acc">
        {(c.accessories ?? []).map((a) => {
          const z = accessorySize(a);
          return (
            <li key={a.id} data-testid={`table-acc-${a.id}`}>
              {ACCESSORY_NAMES[a.kind]} {a.kind === 'grommet' ? `ø ${z.width}` : `${z.width} × ${z.depth}`}
              <IconButton
                icon="close"
                label="Odebrat doplněk"
                onClick={() => s.run('cabinet.removeAccessory', { cabinetId: c.id, accessoryId: a.id })}
              />
            </li>
          );
        })}
      </ul>
      {ACCESSORY_KINDS.map((k) => (
        <Button key={k} testid={`table-add-${k}`} onClick={() => place(s, c, k)}>
          {waiting === k ? 'Klikni do desky…' : `+ ${ACCESSORY_NAMES[k]}`}
        </Button>
      ))}
    </div>
  );
}

/** Vlastnosti stolu místo skupin skříně. */
export function TableProps({ s, c }: { s: Session; c: Cabinet }) {
  const t = c.table;
  if (!t) return null;
  const set = (p: Record<string, unknown>) => s.run('cabinet.setTable', { cabinetId: c.id, ...p });
  const key = s.model.profiles[t.profileId]?.source?.itemId ?? '';
  return (
    <div data-testid="table-props">
      <h3>Stůl</h3>
      <Pick
        label="Tvar desky"
        testid="table-shape"
        value={t.shape}
        items={SHAPES}
        on={(v) => set({ shape: v })}
      />
      <Num label="Šířka (ø)" testid="table-width" value={t.width} on={(v) => set({ width: v })} />
      {t.shape === 'rect' && (
        <Num label="Hloubka" testid="table-depth" value={t.depth} on={(v) => set({ depth: v })} />
      )}
      <Num label="Výška" testid="table-height" value={t.height} on={(v) => set({ height: v })} />
      <Pick
        label="Podnož"
        testid="table-base"
        value={t.base}
        items={TABLE_BASES.map((b) => [b, TABLE_BASE_NAMES[b]] as const)}
        on={(v) => set({ base: v })}
      />
      <Pick
        label="Profil podnože"
        testid="table-profile"
        value={key}
        items={BASE_PROFILES}
        on={(v) => set({ template: v })}
      />
      <p class="hint">Tah hrany desky v editoru mění velikost stolu; ručně upravená noha zůstane zamčená.</p>
      <Accessories s={s} c={c} />
    </div>
  );
}
