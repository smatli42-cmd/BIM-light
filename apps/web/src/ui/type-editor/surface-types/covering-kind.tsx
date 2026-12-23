// Úpravy povrchů v Editoru typů: popis druhu pro kostru okna, hlava s místnostmi a nabídka Nový ▾
// (docs/maketa-editor-typu-ostatni.md 2.8 a část 1).
import {
  COVERING_KIND_LABELS,
  COVERING_KIND_PLACES,
  COVERING_KINDS,
  COVERING_TYPE_LIBRARY,
  coveringTypePlaces,
  coveringTypeUsage,
  roomUsesCoveringType,
  uniqueName,
  type CoveringKind,
  type CoveringType,
  type Id,
} from '@bim-light/core';
import { selectIds } from '../../../session/groups.ts';
import type { Session } from '../../../session/session.ts';
import type { FieldHint } from '../../field-picture/active-field.ts';
import { Btn } from '../../field-picture/parts.tsx';
import { panelStore } from '../../field-picture/panel-memory.ts';
import { KIND_TILES, lookThumb, coveringLook } from '../../surface-picture/index.ts';
import { COVERINGS_TAB } from '../covering-tab.ts';
import { TileButton } from '../shell/inputs.tsx';
import type { KindEditor } from '../shell/kind.ts';
import type { PlainHead } from '../shell/ShellHead.tsx';
import { CopyButton, CopyCard, DeleteUnused, UseBar } from '../shell/UseStrip.tsx';
import { coveringGroups, coveringViews, KIND_NAMES } from './covering-list.ts';
import { coveringSections } from './covering-sections.tsx';
import { LOOK_HELP } from './look-help.ts';
import { counted, MenuItem, openType, PurgeItem, ReplaceBox } from './parts.tsx';

const ROOMS = ['místnost', 'místnosti', 'místností'] as const;
const rowIds = (s: Session) => coveringGroups(s.model).flatMap((g) => g.rows.map((r) => r.id));
const typeOf = (s: Session, id: Id): CoveringType => {
  const t = s.model.coveringTypes[id];
  if (!t) throw new Error(`Typ úpravy ${id} neexistuje`);
  return t;
};
const freeName = (s: Session, base: string) =>
  uniqueName(
    Object.values(s.model.coveringTypes).map((t) => t.name),
    base,
  );
const roomsOf = (s: Session, id: Id): Id[] =>
  Object.values(s.model.rooms)
    .filter((r) => roomUsesCoveringType(r.coverings, id))
    .map((r) => r.id);

/** Smaže typ a otevře náhradu, jinak souseda v seznamu; `by` '' = plochy zůstanou bez úpravy. */
function remove(s: Session, id: Id, by?: string) {
  const ids = rowIds(s);
  const at = ids.indexOf(id);
  const params = { typeId: id, ...(by === undefined ? {} : { replacementId: by || null }) };
  if (!s.run('coveringType.delete', params).ok) return;
  openType(s, by || ids[at + 1] || ids[at - 1] || COVERINGS_TAB);
}

function copy(s: Session, t: CoveringType, roomIds: readonly Id[]) {
  const params = { typeId: t.id, name: freeName(s, `${t.name} – kopie`) };
  const r = s.run('coveringType.duplicate', { ...params, ...(roomIds.length ? { roomIds } : {}) });
  if (r.ok) openType(s, r.created[0]);
}

function More({ s, t, close }: { s: Session; t: CoveringType; close: () => void }) {
  const used = coveringTypeUsage(s.model, t.id);
  const places = [...coveringTypePlaces(s.model, t.id)];
  const fits = Object.values(s.model.coveringTypes).filter(
    (x) => x.id !== t.id && places.every((p) => COVERING_KIND_PLACES[x.kind].includes(p)),
  );
  const options = [...fits.filter((x) => x.kind === t.kind), ...fits.filter((x) => x.kind !== t.kind)];
  const ids = rowIds(s);
  const unused = ids.filter((id) => !coveringTypeUsage(s.model, id)).length;
  const purge = () => {
    close();
    if (s.run('coveringType.purgeUnused', {}).ok)
      openType(s, s.model.coveringTypes[t.id] ? t.id : rowIds(s)[0]);
  };
  return (
    <>
      {used ? (
        <ReplaceBox
          who={`Úpravu používá ${counted(used, ROOMS)}.`}
          options={[...options.map((x) => [x.id, x.name] as const), ['', 'bez úpravy'] as const]}
          initial={fits.find((x) => x.kind === t.kind)?.id ?? ''}
          none=""
          onDelete={(by) => (close(), remove(s, t.id, by))}
        />
      ) : (
        <MenuItem
          testid="type-delete"
          icon="trash"
          label="Smazat typ"
          onClick={() => (close(), remove(s, t.id))}
        />
      )}
      {/* Jeden typ v projektu vždy zůstane. */}
      <PurgeItem
        label="Vyčistit nepoužité typy"
        unused={Math.min(unused, ids.length - 1)}
        all={ids.length}
        onClick={purge}
      />
    </>
  );
}

function CopyRooms({ s, t, close }: { s: Session; t: CoveringType; close: () => void }) {
  const own = new Set(roomsOf(s, t.id));
  const picked = s.selection.rooms.filter((id) => own.has(id));
  const rest = own.size - picked.length;
  return (
    <CopyCard
      title={`Kopie úpravy „${t.name}“`}
      text={`Úpravu má ${counted(own.size, ROOMS)}. Úprava typu změní všechny, kopii upravuješ zvlášť.`}
      choices={[
        {
          id: 'assign',
          testid: 'type-copy-assign',
          title: `Kopii dát vybraným místnostem (${picked.length})`,
          text: picked.length
            ? `místnosti vybrané v modelu přejdou na kopii na všech plochách, ${rest ? `${counted(rest, ROOMS)} beze změny` : 'žádná jiná nezbyde'}`
            : 'v modelu teď není vybraná žádná místnost s touto úpravou',
          disabled: !picked.length,
        },
        {
          id: 'only',
          testid: 'type-copy-only',
          title: 'Jen založit kopii',
          text: 'žádná místnost se nezmění, úpravu přiřadíš později',
        },
      ]}
      create="Vytvořit kopii"
      close={close}
      onCopy={(c) => copy(s, t, c === 'assign' ? picked : [])}
    />
  );
}

function Rooms({ s, t }: { s: Session; t: CoveringType }) {
  const rooms = roomsOf(s, t.id);
  if (!rooms.length)
    return (
      <UseBar zero text="Úpravu zatím nemá žádná místnost.">
        <DeleteUnused label="Smazat typ" onDelete={() => remove(s, t.id)} />
      </UseBar>
    );
  const all =
    rooms.length === s.selection.rooms.length && rooms.every((id) => s.selection.rooms.includes(id));
  return (
    <UseBar
      text={
        <>
          <b>{counted(rooms.length, ROOMS)}</b> – změna typu se projeví na{' '}
          {rooms.length === 1 ? 'ní' : 'všech'}.
        </>
      }
    >
      <Btn
        testid="type-pick"
        title="Vybere v modelu místnosti s touto úpravou"
        onClick={() => (selectIds(s, rooms), s.changed())}
      >
        {all ? 'Kusy vybrané' : 'Vybrat kusy'}
      </Btn>
      <CopyButton card={(close) => <CopyRooms s={s} t={t} close={close} />} />
    </UseBar>
  );
}

const head = (s: Session, id: Id): PlainHead => {
  const t = typeOf(s, id);
  return {
    name: t.name,
    onName: (name) => void s.run('coveringType.update', { typeId: id, name }),
    onDuplicate: () => copy(s, t, []),
    strip: <Rooms s={s} t={t} />,
    more: (close) => <More s={s} t={t} close={close} />,
  };
};

function Create({ s, close }: { s: Session; close: () => void }) {
  const inProject = new Set(Object.values(s.model.coveringTypes).map((t) => t.source?.itemId));
  const missing = COVERING_TYPE_LIBRARY.filter((t) => !inProject.has(t.id));
  const run = (name: string, params: object) => {
    close();
    const r = s.run(name, params);
    if (r.ok) openType(s, r.created[0]);
  };
  const fresh = (kind: CoveringKind) =>
    run('coveringType.create', { name: freeName(s, `Nový typ – ${COVERING_KIND_LABELS[kind]}`), kind });
  return (
    <>
      <section>
        <h5>Nová úprava podle druhu</h5>
        <div class="fp-tiles-grid" style={{ '--cols': 8 }}>
          {COVERING_KINDS.map((k) => (
            <TileButton
              key={k}
              testid={`type-template-${k}`}
              label={KIND_NAMES[k]}
              svg={KIND_TILES[k]}
              onClick={() => fresh(k)}
            />
          ))}
        </div>
      </section>
      {missing.length > 0 && (
        <section>
          <h5>Z knihovny úprav</h5>
          <div class="fp-tiles-grid" style={{ '--cols': 6 }}>
            {missing.map((t) => (
              <TileButton
                key={t.id}
                testid={`type-library-${t.id}`}
                label={t.name}
                svg={lookThumb(coveringLook(s.model, t), 48)}
                onClick={() => run('coveringType.load', { key: t.id })}
              />
            ))}
          </div>
        </section>
      )}
      <p>Klik založí úpravu a rovnou ji otevře. Obklad, dlažba a sokl dostanou povrch s dílci z knihovny.</p>
    </>
  );
}

const HELP: Readonly<Record<string, FieldHint>> = {
  ...LOOK_HELP,
  al: ['Zarovnání spárořezu', 'odkud se dílce začnou klást.'],
  face: ['Úprava povrchu', 'v řezu je jen čára na líci, tloušťku má skladba stěny nebo podlahy.'],
};

export const COVERING_KIND: KindEditor = {
  current: (s) => s.model.coveringTypes[s.typeEditor ?? '']?.id ?? null,
  groups: coveringGroups,
  head,
  defs: () => [],
  views: coveringViews,
  help: () => HELP,
  sections: coveringSections,
  create: (s, close) => <Create s={s} close={close} />,
  memory: panelStore('editor-typu-upravy', { open: ['look'], tab: 'pl' }),
  empty: 'Projekt zatím nemá žádnou úpravu povrchu – založ ji tlačítkem Nový.',
  find: 'Hledat úpravu…',
};

/** Po Zpět / Znovu mohl otevřený typ zmizet. */
export function keepCovering(s: Session): void {
  if (s.typeEditor && s.typeEditor !== COVERINGS_TAB && !s.model.coveringTypes[s.typeEditor])
    s.typeEditor = rowIds(s)[0] ?? COVERINGS_TAB;
}
