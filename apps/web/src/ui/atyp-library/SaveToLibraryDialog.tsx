// Okno „Uložit do knihovny…“ (maketa docs/maketa-moje-atypy.md bod 4, obrazovka Ulozeni; A5b-1,
// ?flags=moje-atypy): náhled 3D / Pohled, Název, Kategorie (+ Nová…), Druh (pozná program). Při stejném názvu
// volba „Uložit jako novou verzi N“ (výchozí) nebo „Uložit jako novou položku „… (2)““.
import {
  ATYP_KIND_NAMES,
  defaultCategory,
  freeName,
  libraryCategories,
  type AtypEntry,
  type AtypKind,
  type ClipPackage,
  type Model,
  type Id,
} from '@bim-light/core';
import { useMemo, useRef, useState } from 'preact/hooks';
import {
  atypLibraryOf,
  packForLibrary,
  sameAtypEntry,
  saveToAtypLibrary,
} from '../../session/atyp-library.ts';
import type { FurnitureView } from '../../session/furniture-library-state.ts';
import type { Session } from '../../session/session.ts';
import { Dialog } from '../kit/Dialog.tsx';
import { FurniturePreview } from '../library/furniture/FurniturePreview.tsx';
import { Segment } from '../library/kit.tsx';

interface Props {
  s: Session;
  id: Id;
  suggest: string;
  onClose: () => void;
}

const NEW = '\u0000new';

function CategoryField({ s, ...p }: { s: Session; value: string; onSet: (v: string) => void }) {
  const st = atypLibraryOf(s);
  const all = libraryCategories(st.categories, [...st.entries.values()]);
  const [adding, setAdding] = useState(false);
  if (adding)
    return (
      <input
        data-testid="save-lib-new-cat"
        placeholder="Název nové kategorie"
        ref={(el) => el?.focus()}
        onKeyDown={(e) => {
          if (e.key !== 'Enter') return;
          e.preventDefault();
          p.onSet(e.currentTarget.value.trim() || p.value);
          setAdding(false);
        }}
        onBlur={(e) => (p.onSet(e.currentTarget.value.trim() || p.value), setAdding(false))}
      />
    );
  return (
    <select
      data-testid="save-lib-category"
      value={p.value}
      onChange={(e) => (e.currentTarget.value === NEW ? setAdding(true) : p.onSet(e.currentTarget.value))}
    >
      {[...new Set([...all, p.value])].map((c) => (
        <option key={c} value={c}>
          {c}
        </option>
      ))}
      <option value={NEW}>+ Nová…</option>
    </select>
  );
}

function Choice(p: {
  old: AtypEntry;
  mode: 'version' | 'new';
  setMode: (m: 'version' | 'new') => void;
  next: string;
}) {
  const { old, mode, setMode } = p;
  return (
    <div class="save-lib-choice" data-testid="save-lib-choice">
      <p class="muted">
        V knihovně už je „{old.name}“ (verze {old.version}).
      </p>
      <label class="fp-radio">
        <input
          type="radio"
          data-testid="save-lib-version"
          checked={mode === 'version'}
          onChange={() => setMode('version')}
        />
        Uložit jako novou verzi {old.version + 1}
      </label>
      <label class="fp-radio">
        <input
          type="radio"
          data-testid="save-lib-new"
          checked={mode === 'new'}
          onChange={() => setMode('new')}
        />
        Uložit jako novou položku „{p.next}“
      </label>
    </div>
  );
}

function Preview({ entry, model }: { entry: AtypEntry; model: Model }) {
  const [view, setView] = useState<FurnitureView>('3d');
  return (
    <>
      <div class="save-lib-prev">
        <FurniturePreview entry={entry} view={view} model={model} />
      </div>
      <Segment
        value={view}
        testid="save-lib-view"
        items={[
          ['3d', '3D', 'Kosoúhlý pohled'],
          ['front', 'Pohled', 'Pohled zepředu'],
        ]}
        onChange={setView}
      />
    </>
  );
}

function Foot(p: { ok: boolean; onClose: () => void; onSave: () => void }) {
  return (
    <>
      <button type="button" class="btn" onClick={p.onClose}>
        Zrušit
      </button>
      <button type="button" class="btn primary" data-testid="save-lib-ok" disabled={!p.ok} onClick={p.onSave}>
        Uložit
      </button>
    </>
  );
}

/** Neuložená položka jen pro náhled. */
const draftEntry = (name: string, kind: AtypKind, category: string, pkg: ClipPackage): AtypEntry => ({
  id: '',
  name,
  kind,
  category,
  version: 1,
  savedAt: '',
  package: pkg,
});

export function SaveToLibraryDialog({ s, id, suggest, onClose }: Props) {
  const pack = useMemo(() => packForLibrary(s, id), [s, id]);
  const st = atypLibraryOf(s);
  const [name, setName] = useState(suggest);
  const [picked, setCat] = useState<string | null>(null);
  const [mode, setMode] = useState<'version' | 'new'>('version');
  const saving = useRef(false); // druhý klik během zápisu by položku uložil znovu
  if (!pack) return null;
  const old = sameAtypEntry(s, name.trim(), pack.kind);
  // Nová verze zůstává ve své kategorii, dokud ji uživatel nezmění (kontrola rozdílu A5b-1).
  const cat = picked ?? old?.category ?? defaultCategory(pack.kind);
  const entry = draftEntry(name, pack.kind, cat, pack.pkg);
  const taken = [...st.entries.values()].map((e) => e.name);
  const save = async () => {
    if (saving.current) return;
    saving.current = true;
    const o = {
      name: name.trim(),
      category: cat,
      ...(old && { mode, replaceId: mode === 'version' ? old.id : undefined }),
      // Stejný název u jiného druhu se nepřepisuje – uloží se jako nová položka „… (2)“.
      ...(!old && taken.includes(name.trim()) && { mode: 'new' as const }),
    };
    if (await saveToAtypLibrary(s, id, o)) onClose();
    saving.current = false;
  };
  return (
    <Dialog
      title="Uložit do knihovny"
      testid="save-lib"
      size="sm"
      modal
      enter="field"
      onClose={onClose}
      footEnd={<Foot ok={!!name.trim()} onClose={onClose} onSave={() => void save()} />}
    >
      <Preview entry={entry} model={s.model} />
      <div class="fields">
        <label>
          Název
          <input data-testid="save-lib-name" value={name} onInput={(e) => setName(e.currentTarget.value)} />
        </label>
        <label>
          Kategorie
          <CategoryField s={s} value={cat} onSet={setCat} />
        </label>
        <label>
          Druh{' '}
          <span data-testid="save-lib-kind" class="muted">
            {ATYP_KIND_NAMES[pack.kind]} (pozná program)
          </span>
        </label>
      </div>
      {old && <Choice old={old} mode={mode} setMode={setMode} next={freeName(taken, name)} />}
    </Dialog>
  );
}
