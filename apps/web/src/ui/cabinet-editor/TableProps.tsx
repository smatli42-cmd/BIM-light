// Panel stolu na míru (atyp A4, navrh-atyp-nabytek-2): tvar, rozměry, podnož a její profil (cabinet.setTable)
// a doplňky desky – průchodka, blok zásuvek, zásuvka, kabelový žlab. Doplňky jsou předměty (navrh-jednotny-
// predmet J3): „Přidat“ čeká na klik do desky v půdorysu (item.place na desce), × předmět smaže (item.delete).
// Logika je v jádře, panel jen volá příkazy.
import { tableAccessories, tableTop, TEMPLATES, type Cabinet, type ItemTemplateId } from '@bim-light/core';
import { boardCutoutPlacing, startBoardCutoutPlacing } from '../../session/board-cutout-place.ts';
import type { Session } from '../../session/session.ts';
import { IconButton } from '../icons/Icon.tsx';
import { TableBaseTiles } from '../cabinet-panel/part-tiles.tsx';
import { Button } from '../kit/Button.tsx';
import { Num, Pick } from '../stair/StairFields.tsx';

/** Doplňky desky v nabídce (šablony předmětů, J3). */
const ACCESSORIES = ['grommet', 'powerBlock', 'deskDrawer', 'cableTray'] as const;

/** Výchozí rozměr šablony (průchodka = průměr). */
function sizeOf(t: ItemTemplateId) {
  const d = (k: string) => Number(TEMPLATES[t].params.find((p) => p.key === k)?.default ?? 0);
  return t === 'grommet'
    ? { width: d('diameter'), depth: d('diameter') }
    : { width: d('width'), depth: d('depth') };
}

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

const COUNTS = [
  ['1', 'jedna pod celou deskou'],
  ['2', 'dvě na koncích'],
] as const;

function place(s: Session, c: Cabinet, template: ItemTemplateId) {
  const top = tableTop(c);
  if (!top) return;
  const size = sizeOf(template);
  startBoardCutoutPlacing(s, {
    cabinetId: c.id,
    boardId: top.id,
    ...size,
    radius: template === 'grommet' ? size.width / 2 : 5,
    view: 'plan',
    template,
  });
}

function Accessories({ s, c }: { s: Session; c: Cabinet }) {
  const waiting = boardCutoutPlacing(c.id)?.template;
  return (
    <div data-testid="table-accessories">
      <h3>Doplňky desky</h3>
      <ul class="table-acc">
        {tableAccessories(s.model, c.id).map((it) => {
          const t = s.model.itemTypes[it.typeId];
          const p = { ...t?.params, ...it.params };
          const size = p.diameter !== undefined ? `ø ${p.diameter}` : `${p.width} × ${p.depth}`;
          return (
            <li key={it.id} data-testid={`table-acc-${it.id}`}>
              {t?.name} {size}
              <IconButton
                icon="close"
                label="Odebrat doplněk"
                onClick={() => s.run('item.delete', { itemIds: [it.id] })}
              />
            </li>
          );
        })}
      </ul>
      {ACCESSORIES.map((k) => (
        <Button key={k} testid={`table-add-${k}`} onClick={() => place(s, c, k)}>
          {waiting === k ? 'Klikni do desky…' : `+ ${TEMPLATES[k].name}`}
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
  const key = s.model.profiles[t.profileId ?? '']?.source?.itemId ?? '';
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
      <h3>Podnož</h3>
      <TableBaseTiles s={s} c={c} />
      {t.base === 'custom' ? (
        t.shape === 'rect' && (
          <Pick
            label="Počet podnoží"
            testid="table-base-count"
            value={String(t.baseCount ?? 1)}
            items={COUNTS}
            on={(v) => set({ baseCount: Number(v) })}
          />
        )
      ) : (
        <Pick
          label="Profil podnože"
          testid="table-profile"
          value={key}
          items={BASE_PROFILES}
          on={(v) => set({ template: v })}
        />
      )}
      <p class="hint">Tah hrany desky v editoru mění velikost stolu; ručně upravená noha zůstane zamčená.</p>
      <Accessories s={s} c={c} />
    </div>
  );
}
