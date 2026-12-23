// Povrchy v Editoru typů: popis druhu pro kostru okna, hlava s místy a nabídka Nový ▾
// (docs/maketa-editor-typu-ostatni.md 2.9 a část 1).
import {
  allAppearances,
  categoryLabel,
  findAppearance,
  libraryAppearance,
  uniqueName,
  type Appearance,
  type Id,
} from '@bim-light/core';
import { useState } from 'preact/hooks';
import type { Session } from '../../../session/session.ts';
import { Pick } from '../../field-picture/parts.tsx';
import { panelStore } from '../../field-picture/panel-memory.ts';
import { lookThumb } from '../../surface-picture/index.ts';
import { TileButton } from '../shell/inputs.tsx';
import type { KindEditor } from '../shell/kind.ts';
import type { PlainHead } from '../shell/ShellHead.tsx';
import { CopyButton, CopyCard, UseBar } from '../shell/UseStrip.tsx';
import { LOOK_HELP } from './look-help.ts';
import { firstLook, lookDefs, lookGroups, lookViews, usesOf } from './look-list.ts';
import { lookSections, usesText } from './look-sections.tsx';
import { NEW_LOOKS, newLook } from './new-look.ts';
import { counted, MenuItem, openType, PurgeItem, ReplaceBox, ShowWhere } from './parts.tsx';
import { lookUsers } from './users.ts';

const PLACES = ['místo', 'místa', 'míst'] as const;
const lookOf = (s: Session, id: Id): Appearance => {
  const a = findAppearance(s.model.display, id);
  if (!a) throw new Error(`Povrch ${id} neexistuje`);
  return a;
};
const freeName = (s: Session, base: string) =>
  uniqueName(
    allAppearances(s.model.display).map((a) => a.name),
    base,
  );

function duplicate(s: Session, a: Appearance) {
  const r = s.run('appearance.duplicate', { appearanceId: a.id, name: freeName(s, `${a.name} – kopie`) });
  if (r.ok) openType(s, r.created[0]);
}

function remove(s: Session, a: Appearance, by?: string) {
  const ids = lookGroups(s.model)
    .find((g) => g.rows.some((r) => r.id === a.id))
    ?.rows.map((r) => r.id);
  const at = ids?.indexOf(a.id) ?? 0;
  const params = { appearanceId: a.id, ...(by ? { replacementId: by } : {}) };
  if (s.run('appearance.delete', params).ok)
    openType(s, by ?? ids?.[at + 1] ?? ids?.[at - 1] ?? firstLook(s.model) ?? '');
}

/** Smazat jde jen vlastní povrch; upravený knihovní se vrací do původní podoby (sekce Kde se používá). */
function More({ s, a, close }: { s: Session; a: Appearance; close: () => void }) {
  const m = s.model;
  const own = Object.values(m.display.appearances ?? {}).filter((x) => !libraryAppearance(x.id));
  const mine = own.some((x) => x.id === a.id);
  const used = usesOf(m, a.id).total;
  const near = [...lookGroups(m)].sort(
    (x, y) => Number(y.rows.some((r) => r.id === a.id)) - Number(x.rows.some((r) => r.id === a.id)),
  );
  const others = near.flatMap((g) => g.rows.filter((r) => r.id !== a.id).map((r) => [r.id, r.name] as const));
  const purge = () => {
    close();
    if (s.run('appearance.purgeUnused', {}).ok)
      openType(s, findAppearance(s.model.display, a.id) ? a.id : (firstLook(s.model) ?? ''));
  };
  return (
    <>
      {mine && used > 0 ? (
        <ReplaceBox
          who={`Povrch používá ${counted(used, PLACES)}.`}
          options={others}
          none=""
          onDelete={(by) => (close(), remove(s, a, by))}
        />
      ) : (
        <MenuItem
          testid="type-delete"
          icon="trash"
          label="Smazat povrch"
          note={mine ? undefined : 'povrch z knihovny smazat nejde'}
          disabled={!mine}
          onClick={() => (close(), remove(s, a))}
        />
      )}
      <PurgeItem
        label="Vyčistit nepoužité vlastní povrchy"
        unused={own.filter((x) => !usesOf(m, x.id).total).length}
        all={own.length}
        onClick={purge}
      />
    </>
  );
}

/** Kopie pro jeden materiál nebo úpravu; ostatní zůstanou na původním povrchu. */
function CopyLook({ s, a, close }: { s: Session; a: Appearance; close: () => void }) {
  const users = lookUsers(s, a.id).filter((u) => s.model.materials[u.id] || s.model.coveringTypes[u.id]);
  const [to, setTo] = useState(users[0]?.id ?? '');
  const own = () => {
    const holder = s.model.materials[to] ? { materialId: to } : { coveringTypeId: to };
    const r = s.run('appearance.own', { appearanceId: a.id, ...holder });
    if (r.ok) openType(s, r.created[0]);
  };
  return (
    <CopyCard
      title={`Kopie povrchu „${a.name}“`}
      text={`Povrch používá ${usesText(s.model, a.id)}. Úprava povrchu změní všechno, kopii upravuješ zvlášť.`}
      choices={[
        {
          id: 'assign',
          testid: 'type-copy-assign',
          title: 'Kopii dát jen jednomu materiálu nebo úpravě',
          text: users.length
            ? 'ostatní zůstanou na původním povrchu'
            : 'povrch je jen na přetřených plochách',
          disabled: !users.length,
        },
        {
          id: 'only',
          testid: 'type-copy-only',
          title: 'Jen založit kopii',
          text: 'nic v projektu se nezmění, povrch přiřadíš později',
        },
      ]}
      extra={(c) =>
        c === 'assign' && (
          <Pick
            testid="type-copy-to"
            value={to}
            options={users.map((u) => [u.id, `${u.name} (${u.kind})`] as const)}
            onPick={setTo}
          />
        )
      }
      create="Vytvořit kopii"
      close={close}
      onCopy={(c) => (c === 'assign' ? own() : duplicate(s, a))}
    />
  );
}

function Places({ s, a }: { s: Session; a: Appearance }) {
  const { total } = usesOf(s.model, a.id);
  if (!total) return <UseBar zero text="Povrch zatím nic nepoužívá." />;
  return (
    <UseBar
      text={
        <>
          <b>{counted(total, PLACES)}</b> – změna povrchu se projeví {total === 1 ? 'na něm' : 'na všech'}.
        </>
      }
    >
      <ShowWhere items={lookUsers(s, a.id)} />
      <CopyButton card={(close) => <CopyLook s={s} a={a} close={close} />} />
    </UseBar>
  );
}

const head = (s: Session, id: Id): PlainHead => {
  const a = lookOf(s, id);
  return {
    name: a.name,
    onName: (name) => void s.run('appearance.update', { appearanceId: id, name }),
    onDuplicate: () => duplicate(s, a),
    strip: <Places s={s} a={a} />,
    more: (close) => <More s={s} a={a} close={close} />,
  };
};

const Create = ({ s, close }: { s: Session; close: () => void }) => (
  <>
    <section>
      <h5>Nový povrch podle druhu</h5>
      <div class="fp-tiles-grid" style={{ '--cols': 6 }}>
        {NEW_LOOKS.map((t) => (
          <TileButton
            key={t.id}
            testid={`type-template-${t.id}`}
            label={t.label}
            svg={lookThumb(newLook(s.model, t), 48)}
            onClick={() => {
              close();
              const r = s.run('appearance.create', { name: freeName(s, t.name), ...t.params });
              if (r.ok) openType(s, r.created[0]);
            }}
          />
        ))}
      </div>
    </section>
    <p>
      Povrchy z knihovny jsou rovnou v seznamu vlevo – stačí je vybrat a upravit. Nový povrch se založí v
      kategorii Vlastní.
    </p>
  </>
);

export const LOOK_KIND: KindEditor = {
  current: (s) => findAppearance(s.model.display, s.typeEditor ?? '')?.id ?? firstLook(s.model),
  groups: lookGroups,
  head,
  defs: lookDefs,
  views: lookViews,
  help: () => LOOK_HELP,
  sections: lookSections,
  create: (s, close) => <Create s={s} close={close} />,
  memory: panelStore('editor-typu-povrchy', { open: ['fmt'], tab: 'pl' }),
  empty: 'Vyber povrch vlevo.',
  find: 'Cihla, dub, RAL…',
  findIn: (m, id) => {
    const a = findAppearance(m.display, id);
    return a ? `${a.colorRef ?? ''} ${categoryLabel(a.category)}` : '';
  },
};
