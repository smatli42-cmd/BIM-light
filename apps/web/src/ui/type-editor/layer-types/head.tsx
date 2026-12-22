// Hlava typu stěny, desky a střechy: značka, název, Duplikovat, kopie jen pro vybrané kusy a nabídka ⋯ s náhradou při
// mazání a vyčištěním nepoužitých (docs/maketa-editor-typu-ostatni.md, část 1; Revit Purge Unused).
import { nextTypeMark, uniqueName } from '@bim-light/core';
import { useState } from 'preact/hooks';
import { selectedIds, selectIds } from '../../../session/groups.ts';
import type { Session } from '../../../session/session.ts';
import { Btn, Pick } from '../../field-picture/parts.tsx';
import { Icon } from '../../icons/Icon.tsx';
import { pieces } from '../shell/keys.ts';
import type { HeadProps } from '../shell/ShellHead.tsx';
import { EMPTY_TAB, typesOf, type LayerKind, type LayerType } from './ctx.ts';
import { dormersOf, layerGroups, piecesOf, usageOf } from './groups.ts';

const IDS = { wallType: 'wallIds', slabType: 'slabIds', roofType: 'roofIds' } as const;

const open = (s: Session, kind: LayerKind, id: string | undefined) => {
  s.typeEditor = id ?? EMPTY_TAB[kind];
  s.changed();
};
const rowIds = (s: Session, kind: LayerKind) =>
  layerGroups(s.model, kind).flatMap((g) => g.rows.map((r) => r.id));

/** Smaže typ a otevře náhradu, jinak souseda v seznamu. */
function remove(s: Session, kind: LayerKind, id: string, replacementId?: string) {
  const ids = rowIds(s, kind);
  const at = ids.indexOf(id);
  if (!s.run(`${kind}.delete`, { typeId: id, ...(replacementId ? { replacementId } : {}) }).ok) return;
  open(s, kind, replacementId ?? ids[at + 1] ?? ids[at - 1]);
}

function purge(s: Session, kind: LayerKind, id: string) {
  if (!s.run(`${kind}.purgeUnused`, {}).ok) return;
  open(s, kind, typesOf(s.model, kind)[id] ? id : rowIds(s, kind)[0]);
}

/** „3 kusy a typ vikýře V1“ – kdo typ drží. */
function whoUses(s: Session, kind: LayerKind, id: string): string {
  const own = piecesOf(s.model, kind, id).length;
  return [own ? pieces(own) : '', dormersOf(s.model, kind, id)].filter(Boolean).join(' a ');
}

/** Použitý typ jde smazat, jen když jeho kusy přejdou na jiný. */
function Replace(p: { s: Session; kind: LayerKind; t: LayerType; close: () => void }) {
  // Nejdřív typy stejné skupiny (podlaha za podlahu), pak ostatní.
  const groups = layerGroups(p.s.model, p.kind).map((g) => g.rows);
  const near = groups.find((rows) => rows.some((r) => r.id === p.t.id)) ?? [];
  const others = [...near, ...groups.filter((g) => g !== near).flat()].filter((r) => r.id !== p.t.id);
  const [to, setTo] = useState(others[0]?.id ?? '');
  if (!others.length)
    return <p class="lt-note">Poslední typ smazat nejde – používá ho {whoUses(p.s, p.kind, p.t.id)}.</p>;
  return (
    <div class="lt-replace" data-testid="type-replace">
      <span>Typ používá {whoUses(p.s, p.kind, p.t.id)}. Smazat ho a dát místo něj:</span>
      <Pick
        testid="type-replacement"
        value={to}
        options={others.map((o) => [o.id, `${o.mark} ${o.name}`] as const)}
        onPick={setTo}
      />
      <Btn
        testid="type-delete-replace"
        kind="danger"
        onClick={() => (p.close(), remove(p.s, p.kind, p.t.id, to))}
      >
        <Icon name="trash" size={15} />
        Nahradit a smazat
      </Btn>
    </div>
  );
}

function More(p: { s: Session; kind: LayerKind; t: LayerType; close: () => void }) {
  const { s, kind, t, close } = p;
  const used = usageOf(s.model, kind, t.id);
  const unused = rowIds(s, kind).filter((id) => !usageOf(s.model, kind, id)).length;
  return (
    <>
      {used ? (
        <Replace {...p} />
      ) : (
        <button
          type="button"
          class="menu-item"
          role="menuitem"
          data-testid="type-delete"
          onClick={() => (close(), remove(s, kind, t.id))}
        >
          <Icon name="trash" size={16} />
          <span>Smazat typ</span>
        </button>
      )}
      <button
        type="button"
        class="menu-item"
        role="menuitem"
        data-testid="type-purge"
        disabled={!unused}
        onClick={() => (close(), purge(s, kind, t.id))}
      >
        <Icon name="brush" size={16} />
        <span>
          Vyčistit nepoužité typy
          <small>
            {unused ? `smaže ${unused} z ${rowIds(s, kind).length}` : 'všechny typy jsou použité'}
          </small>
        </span>
      </button>
    </>
  );
}

export function headOf(s: Session, kind: LayerKind, t: LayerType): HeadProps {
  const own = piecesOf(s.model, kind, t.id);
  const set = new Set(own);
  const picked = selectedIds(s).filter((id) => set.has(id));
  const types = Object.values(typesOf(s.model, kind));
  const marks = types.map((x) => x.mark);
  const mark = nextTypeMark(marks, t.mark);
  const copy = (ids: readonly string[]) => {
    // Stěně dá jméno i vlastní skladbu jádro; deska a střecha potřebují volné jméno odsud.
    const names = types.map((x) => x.name);
    const extra =
      kind === 'wallType'
        ? { mark }
        : { mark, ownComposition: true, name: uniqueName(names, `${t.name} – kopie`) };
    const r = s.run(`${kind}.duplicate`, {
      typeId: t.id,
      ...extra,
      ...(ids.length ? { [IDS[kind]]: ids } : {}),
    });
    if (r.ok) open(s, kind, r.created[0]);
  };
  const rename = (p: { mark?: string; name?: string }) =>
    void (kind !== 'wallType'
      ? s.run(`${kind}.update`, { typeId: t.id, ...p })
      : p.mark !== undefined
        ? s.run('wallType.setMark', { typeId: t.id, mark: p.mark })
        : s.run('wallType.rename', { typeId: t.id, name: p.name }));
  return {
    mark: t.mark,
    name: t.name,
    count: own.length,
    holders: dormersOf(s.model, kind, t.id),
    picked: picked.length,
    copyMark: mark,
    onMark: (v) => rename({ mark: v }),
    onName: (v) => rename({ name: v }),
    onDuplicate: () => copy([]),
    onDelete: () => remove(s, kind, t.id),
    onPick: () => (selectIds(s, own), s.changed()),
    onCopy: (assign) => copy(assign ? picked : []),
    more: (close) => <More s={s} kind={kind} t={t} close={close} />,
  };
}
