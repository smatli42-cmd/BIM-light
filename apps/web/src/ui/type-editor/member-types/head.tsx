// Hlava typu trámu a zábradlí: stejná jako u stěn, desek a střech – značka, název, Duplikovat, kopie jen pro vybrané
// kusy a nabídka ⋯ s náhradou při mazání a vyčištěním nepoužitých (docs/maketa-editor-typu-ostatni.md, část 1).
import { nextTypeMark, uniqueName } from '@bim-light/core';
import { useState } from 'preact/hooks';
import { selectedIds, selectIds } from '../../../session/groups.ts';
import type { Session } from '../../../session/session.ts';
import { Btn, Pick } from '../../field-picture/parts.tsx';
import { Icon } from '../../icons/Icon.tsx';
import { pieces } from '../shell/keys.ts';
import type { HeadProps } from '../shell/ShellHead.tsx';
import { isUsed, type MemberKind, type MemberType } from './ctx.ts';

interface P {
  readonly s: Session;
  readonly kind: MemberKind;
  readonly t: MemberType;
}

const open = ({ s, kind }: Omit<P, 't'>, id: string | undefined) => {
  s.typeEditor = id ?? kind.tab;
  s.changed();
};
const rowIds = ({ s, kind }: Omit<P, 't'>) => kind.groups(s.model).flatMap((g) => g.rows.map((r) => r.id));

/** Smaže typ a otevře náhradu, jinak souseda v seznamu. */
function remove(p: P, replacementId?: string) {
  const ids = rowIds(p);
  const at = ids.indexOf(p.t.id);
  const params = { typeId: p.t.id, ...(replacementId ? { replacementId } : {}) };
  if (!p.s.run(`${p.kind.command}.delete`, params).ok) return;
  open(p, replacementId ?? ids[at + 1] ?? ids[at - 1]);
}

function purge(p: P) {
  if (!p.s.run(`${p.kind.command}.purgeUnused`, {}).ok) return;
  open(p, p.kind.types(p.s.model)[p.t.id] ? p.t.id : rowIds(p)[0]);
}

/** „3 kusy a nastavení krovu“ – kdo typ drží. */
function whoUses({ s, kind, t }: P): string {
  const own = kind.pieces(s.model, t.id).length;
  return [own ? (kind.words?.(s.model, t.id).count ?? pieces)(own) : '', kind.holders(s.model, t.id)]
    .filter(Boolean)
    .join(' a ');
}

/** Použitý typ jde smazat, jen když jeho kusy přejdou na jiný. */
function Replace(p: P & { close: () => void }) {
  const groups = p.kind.groups(p.s.model).map((g) => g.rows);
  const near = groups.find((rows) => rows.some((r) => r.id === p.t.id)) ?? [];
  const rest = p.kind.ownGroupOnly ? [] : groups.filter((g) => g !== near).flat();
  const others = [...near, ...rest].filter((r) => r.id !== p.t.id);
  const [to, setTo] = useState(others[0]?.id ?? '');
  if (!others.length) return <p class="lt-note">Poslední typ smazat nejde – používá ho {whoUses(p)}.</p>;
  return (
    <div class="lt-replace" data-testid="type-replace">
      <span>Typ používá {whoUses(p)}. Smazat ho a dát místo něj:</span>
      <Pick
        testid="type-replacement"
        value={to}
        options={others.map((o) => [o.id, `${o.mark} ${o.name}`] as const)}
        onPick={setTo}
      />
      <Btn testid="type-delete-replace" kind="danger" onClick={() => (p.close(), remove(p, to))}>
        <Icon name="trash" size={15} />
        Nahradit a smazat
      </Btn>
    </div>
  );
}

function More(p: P & { close: () => void }) {
  const ids = rowIds(p);
  const unused = ids.filter((id) => !isUsed(p.kind, p.s.model, id)).length;
  return (
    <>
      {isUsed(p.kind, p.s.model, p.t.id) ? (
        <Replace {...p} />
      ) : (
        <button
          type="button"
          class="menu-item"
          role="menuitem"
          data-testid="type-delete"
          onClick={() => (p.close(), remove(p))}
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
        onClick={() => (p.close(), purge(p))}
      >
        <Icon name="brush" size={16} />
        <span>
          Vyčistit nepoužité typy
          <small>{unused ? `smaže ${unused} z ${ids.length}` : 'všechny typy jsou použité'}</small>
        </span>
      </button>
    </>
  );
}

export function headOf(p: P): HeadProps {
  const { s, kind, t } = p;
  const own = kind.pieces(s.model, t.id);
  const elements = (id: string) => kind.elements?.(s.model, id) ?? [id];
  const chosen = new Set(selectedIds(s));
  const picked = own.filter((id) => elements(id).some((e) => chosen.has(e)));
  const types = Object.values(kind.types(s.model));
  const mark = nextTypeMark(
    types.map((x) => x.mark),
    t.mark,
  );
  const copy = (ids: readonly string[]) => {
    const name = uniqueName(
      types.map((x) => x.name),
      `${t.name} – kopie`,
    );
    const r = s.run(`${kind.command}.duplicate`, {
      ...{ typeId: t.id, mark, name },
      ...(ids.length ? { [kind.ids]: ids } : {}),
    });
    if (r.ok) open(p, r.created[0]);
  };
  const update = (patch: object) => void s.run(`${kind.command}.update`, { typeId: t.id, ...patch });
  return {
    mark: t.mark,
    name: t.name,
    count: own.length,
    // Kusy krovu drží typ i přes nastavení krovu; jmenovat ho má smysl, jen když typ kusy nemá.
    holders: own.length ? '' : kind.holders(s.model, t.id),
    picked: picked.length,
    copyMark: mark,
    ...(kind.words && { words: kind.words(s.model, t.id) }),
    onMark: (v) => update({ mark: v }),
    onName: (v) => update({ name: v }),
    onDuplicate: () => copy([]),
    onDelete: () => remove(p),
    onPick: () => (selectIds(s, own.flatMap(elements)), s.changed()),
    onCopy: (assign) => copy(assign ? picked : []),
    more: (close) => <More {...p} close={close} />,
  };
}
