// Materiály v Editoru typů: dnešní obsah záložky ve společné kostře (docs/maketa-editor-typu-ostatni.md 2.10).
// Výběr materiálu přes „…“ ukáže nad kostrou lištu Použít / Zpět (SurfaceShell).
import { materialUsage, uniqueName, unusedMaterials, type Id, type Material } from '@bim-light/core';
import { useState } from 'preact/hooks';
import { MATERIALS_TAB, materialPickOf } from '../../../session/material-pick.ts';
import type { Session } from '../../../session/session.ts';
import { Btn, Pick } from '../../field-picture/parts.tsx';
import { panelStore } from '../../field-picture/panel-memory.ts';
import { Icon } from '../../icons/Icon.tsx';
import { MaterialLibrary } from '../../materials/MaterialLibrary.tsx';
import { createMaterial } from '../../materials/new-material.ts';
import { materialUses } from '../../surface-picture/index.ts';
import type { KindEditor } from '../shell/kind.ts';
import type { PlainHead } from '../shell/ShellHead.tsx';
import { CopyButton, CopyCard, DeleteUnused, UseBar } from '../shell/UseStrip.tsx';
import { firstMaterial, materialGroups, materialViews, usesCount } from './material-list.ts';
import { materialSections } from './material-sections.tsx';
import { MenuItem, openType, PurgeItem, ReplaceBox, ShowWhere } from './parts.tsx';

const rowIds = (s: Session) => materialGroups(s.model).flatMap((g) => g.rows.map((r) => r.id));
const freeName = (s: Session, base: string) =>
  uniqueName(
    Object.values(s.model.materials).map((x) => x.name),
    base,
  );

function remove(s: Session, id: Id, by?: string) {
  const ids = rowIds(s);
  const at = ids.indexOf(id);
  const params = { materialId: id, ...(by ? { replacementId: by } : {}) };
  if (s.run('material.delete', params).ok) openType(s, by ?? ids[at + 1] ?? ids[at - 1] ?? MATERIALS_TAB);
}

function copy(s: Session, m: Material, typeIds: readonly Id[] = []) {
  const params = { materialId: m.id, name: freeName(s, `${m.name} – kopie`) };
  const r = s.run('material.duplicate', { ...params, ...(typeIds.length ? { typeIds } : {}) });
  if (r.ok) openType(s, r.created[0]);
}

function More({ s, m, close }: { s: Session; m: Material; close: () => void }) {
  const used = materialUsage(s.model, m.id).types > 0;
  const groups = materialGroups(s.model);
  const rows = [...groups]
    .sort((a, b) => Number(b.title === m.category) - Number(a.title === m.category))
    .flatMap((g) => g.rows);
  const unused = unusedMaterials(s.model).length;
  const purge = () => {
    close();
    if (s.run('material.purgeUnused', {}).ok)
      openType(s, s.model.materials[m.id] ? m.id : (rowIds(s)[0] ?? MATERIALS_TAB));
  };
  return (
    <>
      {used ? (
        <ReplaceBox
          who={`Materiál používá ${usesCount(s.model, m.id)}.`}
          options={rows.filter((r) => r.id !== m.id).map((r) => [r.id, r.name] as const)}
          none="Poslední materiál smazat nejde."
          onDelete={(by) => (close(), remove(s, m.id, by))}
        />
      ) : (
        <MenuItem
          testid="type-delete"
          icon="trash"
          label="Smazat materiál"
          onClick={() => (close(), remove(s, m.id))}
        />
      )}
      {/* Jeden materiál v projektu vždy zůstane. */}
      <PurgeItem
        label="Vyčistit nepoužité materiály"
        unused={Math.min(unused, rows.length - 1)}
        all={rows.length}
        onClick={purge}
      />
    </>
  );
}

function CopyMaterial({ s, m, close }: { s: Session; m: Material; close: () => void }) {
  const uses = materialUses(s.model, m.id);
  const [to, setTo] = useState(uses[0]?.id ?? '');
  return (
    <CopyCard
      title={`Kopie materiálu „${m.name}“`}
      text={`Materiál používá ${usesCount(s.model, m.id)}. Úprava materiálu změní všechny, kopii upravuješ zvlášť.`}
      choices={[
        {
          id: 'assign',
          testid: 'type-copy-assign',
          title: 'Kopii dát jen jedné skladbě',
          text: 'ostatní zůstanou na původním materiálu',
          disabled: !uses.length,
        },
        {
          id: 'only',
          testid: 'type-copy-only',
          title: 'Jen založit kopii',
          text: 'žádná skladba se nezmění, materiál přiřadíš později',
        },
      ]}
      extra={(c) =>
        c === 'assign' && (
          <Pick
            testid="type-copy-to"
            value={to}
            options={uses.map((u) => [u.id, `${u.name} (${u.kind})`] as const)}
            onPick={setTo}
          />
        )
      }
      create="Vytvořit kopii"
      close={close}
      onCopy={(c) => copy(s, m, c === 'assign' ? [to] : [])}
    />
  );
}

function Stacks({ s, m }: { s: Session; m: Material }) {
  const uses = materialUses(s.model, m.id);
  if (!uses.length)
    return (
      <UseBar zero text="Materiál zatím nemá žádná skladba.">
        <DeleteUnused label="Smazat" onDelete={() => remove(s, m.id)} />
      </UseBar>
    );
  const items = uses.map((u) => ({ ...u, onOpen: u.opens ? () => openType(s, u.id) : undefined }));
  return (
    <UseBar
      text={
        <>
          <b>{usesCount(s.model, m.id)}</b> – změna materiálu se projeví{' '}
          {uses.length === 1 ? 'tam' : 'na všech'}.
        </>
      }
    >
      <ShowWhere items={items} />
      <CopyButton card={(close) => <CopyMaterial s={s} m={m} close={close} />} />
    </UseBar>
  );
}

const head = (s: Session, id: Id): PlainHead => {
  const m = s.model.materials[id];
  if (!m) throw new Error(`Materiál ${id} neexistuje`);
  return {
    name: m.name,
    onName: (name) => void s.run('material.update', { materialId: id, name }),
    onDuplicate: () => copy(s, m),
    strip: <Stacks s={s} m={m} />,
    more: (close) => <More s={s} m={m} close={close} />,
  };
};

/** Nový prázdný materiál (kategorie otevřeného) a knihovna s výběrem víc materiálů najednou. */
const Create = ({ s, close }: { s: Session; close: () => void }) => (
  <>
    <div class="st-new-row">
      <Btn
        testid="mat-tab-new"
        kind="main"
        onClick={() => {
          close();
          openType(s, createMaterial(s, s.model.materials[s.typeEditor ?? '']?.category) ?? undefined);
        }}
      >
        <Icon name="tpl-plus" size={15} />
        Prázdný materiál
      </Btn>
      <span>nebo zaškrtni materiály z knihovny a načti je najednou:</span>
    </div>
    <MaterialLibrary s={s} onDone={close} />
  </>
);

export const MATERIAL_KIND: KindEditor = {
  // Při výběru přes „…“ se nic nepředvybere: Použít smí zapsat jen to, na co se kliklo.
  current: (s) =>
    s.model.materials[s.typeEditor ?? '']?.id ?? (materialPickOf(s) ? null : firstMaterial(s.model)),
  groups: materialGroups,
  head,
  defs: () => [],
  views: materialViews,
  help: () => ({ hat: ['Šrafa a barva', 'jak se materiál kreslí v řezu ve všech skladbách.'] }),
  sections: materialSections,
  create: (s, close) => <Create s={s} close={close} />,
  memory: panelStore('editor-typu-materialy', { open: ['cut'], tab: 'pl' }),
  empty: 'Vyber materiál vlevo, založ nový nebo ho načti z knihovny (tlačítko Nový).',
  find: 'Hledat materiál…',
  findIn: (m, id) => `${m.materials[id]?.category ?? ''} ${m.materials[id]?.note ?? ''}`,
};
