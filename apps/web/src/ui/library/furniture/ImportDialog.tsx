// Import souboru knihovny (maketa docs/maketa-moje-atypy.md bod 6, A5b-2): seznam položek se zaškrtnutím,
// kategorií a stavem (nová / máš vN · v souboru vM / stejnou verzi už máš); u konfliktu Nahradit / Ponechat obě /
// Přeskočit. Plán i provedení počítá jádro (importPlan / applyImport, dotaz atypLibrary.import).
import { ATYP_KIND_NAMES, libraryCategories, type ImportChoice, type ImportRow } from '@bim-light/core';
import { useRef, useState } from 'preact/hooks';
import { atypLibraryOf, importAtypLibrary } from '../../../session/atyp-library.ts';
import type { Session } from '../../../session/session.ts';
import { Dialog } from '../../kit/Dialog.tsx';
import { Segment } from '../kit.tsx';

interface Props {
  s: Session;
  text: string;
  rows: readonly ImportRow[];
  onClose: () => void;
}

const status = (r: ImportRow) =>
  r.status === 'new'
    ? 'nová'
    : r.status === 'same'
      ? 'stejnou verzi už máš'
      : `máš v${r.have ?? 0} · v souboru v${r.version}`;

const CHOICES: readonly (readonly [ImportChoice, string, string])[] = [
  ['replace', 'Nahradit', 'Položka v knihovně dostane obsah ze souboru jako novou verzi'],
  ['both', 'Ponechat obě', 'Položka ze souboru se uloží vedle jako „… (2)“'],
  ['skip', 'Přeskočit', 'Položka v knihovně zůstane beze změny'],
];

type Pick = { on: boolean; choice: ImportChoice; category: string };

function Row(p: { r: ImportRow; v: Pick; cats: string[]; set: (v: Pick) => void }) {
  const { r, v } = p;
  return (
    <tr data-testid="import-row" data-status={r.status}>
      <td>
        <input
          type="checkbox"
          checked={v.on}
          onChange={(e) => p.set({ ...v, on: e.currentTarget.checked })}
        />
      </td>
      <td>
        <strong>{r.name}</strong> <span class="muted">{ATYP_KIND_NAMES[r.kind]}</span>
      </td>
      <td>
        <select value={v.category} onChange={(e) => p.set({ ...v, category: e.currentTarget.value })}>
          {[...new Set([...p.cats, v.category])].map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </td>
      <td class={r.status === 'new' ? 'muted' : 'warn'}>{status(r)}</td>
      <td>
        {r.status !== 'new' && (
          <Segment
            value={v.choice}
            items={CHOICES}
            testid="import-choice"
            onChange={(c) => p.set({ ...v, choice: c })}
          />
        )}
      </td>
    </tr>
  );
}

/** Výchozí volby: nová a novější zaškrtnuté s Nahradit, stejná a starší nezaškrtnuté. */
const initial = (rows: readonly ImportRow[]): Record<string, Pick> =>
  Object.fromEntries(
    rows.map((r) => [
      r.id,
      { on: r.choice !== 'skip', choice: r.choice === 'skip' ? 'replace' : r.choice, category: r.category },
    ]),
  );

export function ImportDialog({ s, text, rows, onClose }: Props) {
  const st = atypLibraryOf(s);
  const cats = libraryCategories(st.categories, [...st.entries.values()]);
  const [picks, setPicks] = useState<Record<string, Pick>>(() => initial(rows));
  const n = Object.values(picks).filter((p) => p.on).length;
  const busy = useRef(false); // druhý klik během zápisu by položky přidal znovu
  const go = async () => {
    if (busy.current) return;
    busy.current = true;
    const out = Object.fromEntries(
      Object.entries(picks).map(([id, p]) => [
        id,
        { choice: p.on ? p.choice : 'skip', category: p.category },
      ]),
    );
    await importAtypLibrary(s, text, out);
    onClose();
    busy.current = false;
  };
  const foot = (
    <>
      <button type="button" class="btn" onClick={onClose}>
        Zrušit
      </button>
      <button
        type="button"
        class="btn primary"
        data-testid="import-ok"
        disabled={!n}
        onClick={() => void go()}
      >
        Importovat {n} {n === 1 ? 'položku' : n < 5 ? 'položky' : 'položek'}
      </button>
    </>
  );
  return (
    <Dialog
      title="Import do knihovny"
      testid="import"
      size="lg"
      modal
      enter="outside"
      onClose={onClose}
      footEnd={foot}
    >
      <table class="import-table">
        <tbody>
          {rows.map((r) => (
            <Row
              key={r.id}
              r={r}
              v={picks[r.id] ?? { on: false, choice: 'skip', category: r.category }}
              cats={cats}
              set={(v) => setPicks({ ...picks, [r.id]: v })}
            />
          ))}
        </tbody>
      </table>
    </Dialog>
  );
}
