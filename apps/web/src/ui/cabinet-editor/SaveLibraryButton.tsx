// Uložit do knihovny… (docs/STAV-nabytek-knihovna.md SK 1): skříň i se spotřebiči do vlastní knihovny skříní
// mimo projekt – název a sada (složka). Stejný název ve stejné sadě, nebo skříň už z té položky, se po
// potvrzení přepíše jako nová verze (Rozhodl Code 4). Za přepínačem knihovna-skrini.
import type { Cabinet } from '@bim-light/core';
import { useEffect, useState } from 'preact/hooks';
import {
  cabinetLibraryState,
  ensureCabinetLibrary,
  saveCabinetToLibrary,
  sameEntry,
} from '../../session/cabinet-library.ts';
import type { Session } from '../../session/session.ts';

/** Sady, které v knihovně už jsou (nabídka u pole Sada). */
const knownSets = () =>
  [...new Set([...cabinetLibraryState().entries.values()].map((e) => e.set).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b, 'cs'),
  );

/** Položka, kterou uložení přepíše (stejný název a sada, jinak ta, ze které skříň je); null = nová. */
function target(c: Cabinet, name: string, set: string) {
  const same = sameEntry(name, set);
  if (same) return same;
  const own = c.library ? cabinetLibraryState().entries.get(c.library.itemId) : undefined;
  return own && own.name === name.trim() && own.set === set.trim() ? own : undefined;
}

export function SaveLibraryButton({ s, c }: { s: Session; c: Cabinet }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [set, setSet] = useState('');
  useEffect(() => void ensureCabinetLibrary(), []);
  const save = async () => {
    const old = target(c, name, set);
    if (old && !window.confirm(`V knihovně už je „${old.name}“ (verze ${old.version}). Přepsat novou verzí?`))
      return;
    if (await saveCabinetToLibrary(s, c.id, { name, set, replaceId: old?.id })) setOpen(false);
  };
  if (!open)
    return (
      <button
        data-testid="cab-editor-save-library"
        title="Uloží skříň i se spotřebiči do vlastní knihovny skříní v programu (mimo projekt) – v jiném projektu ji vložíš nástrojem Skříň › Moje skříně"
        onClick={() => {
          const own = c.library ? cabinetLibraryState().entries.get(c.library.itemId) : undefined;
          setName(own?.name ?? ([c.mark, c.name].filter(Boolean).join(' ') || 'Skříň'));
          setSet(own?.set ?? knownSets()[0] ?? '');
          setOpen(true);
        }}
      >
        Uložit do knihovny…
      </button>
    );
  return (
    <SaveLibraryForm
      {...{ name, setName, set, setSet }}
      save={() => void save()}
      close={() => setOpen(false)}
    />
  );
}

interface FormProps {
  name: string;
  setName: (v: string) => void;
  set: string;
  setSet: (v: string) => void;
  save: () => void;
  close: () => void;
}

/** Pole název a sada s nabídkou sad, které v knihovně už jsou. */
function SaveLibraryForm(p: FormProps) {
  const keys = (e: KeyboardEvent) => {
    if (e.key === 'Enter' && p.name.trim()) p.save();
    if (e.key === 'Escape') p.close();
  };
  return (
    <span class="save-type" data-testid="cab-save-library">
      <input
        data-testid="cab-save-library-name"
        value={p.name}
        placeholder="Název skříně"
        onInput={(e) => p.setName(e.currentTarget.value)}
        onKeyDown={keys}
      />
      <input
        data-testid="cab-save-library-set"
        value={p.set}
        list="cab-library-sets"
        placeholder="Sada (např. Kuchyň – spodní)"
        title="Sada = složka v knihovně (Moje skříně v nástroji Skříň)"
        onInput={(e) => p.setSet(e.currentTarget.value)}
        onKeyDown={keys}
      />
      <datalist id="cab-library-sets">
        {knownSets().map((x) => (
          <option key={x} value={x} />
        ))}
      </datalist>
      <button data-testid="cab-save-library-ok" disabled={!p.name.trim()} onClick={p.save}>
        Uložit
      </button>
      <button onClick={() => p.close()}>Zrušit</button>
    </span>
  );
}
