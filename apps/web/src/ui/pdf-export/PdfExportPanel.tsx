// Export výkresů do PDF: co (výkresy po složkách), jak (soubory, barvy, vrstvy) a průběh. Stejný panel je v okně
// Soubor › Exportovat PDF…, v Obsahu › Export a v Organizátoru.
import { folderLabel, orderedFolders, sheetLabel, sheetsInFolder, type Sheet } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import {
  cancelPdfExport,
  pdfState,
  pickedSheets,
  pickSheets,
  setPdfChoice,
  startPdfExport,
} from '../../session/pdf-export.ts';
import { sheetFromWindow, windowSource } from '../../session/sheet-from-window.ts';
import { Button } from '../kit/Button.tsx';
import '../../styles/pdf-export.css';

/** „1 výkres“, „3 výkresy“, „5 výkresů“ */
export const sheetCount = (n: number): string =>
  `${n} ${n === 1 ? 'výkres' : n > 1 && n < 5 ? 'výkresy' : 'výkresů'}`;

function Check(p: { label: string; testid: string; on: number; of: number; set: (on: boolean) => void }) {
  const all = p.of > 0 && p.on === p.of;
  return (
    <label class="pdf-check">
      <input
        type="checkbox"
        data-testid={p.testid}
        checked={all}
        disabled={!p.of}
        ref={(el) => {
          if (el) el.indeterminate = p.on > 0 && !all;
        }}
        onChange={() => p.set(!all)}
      />
      <span class="pdf-name" title={p.label}>
        {p.label}
      </span>
    </label>
  );
}

function Sheets({ s }: { s: Session }) {
  const m = s.model;
  const picked = new Set(pickedSheets(s));
  const check = (label: string, testid: string, sheets: readonly Sheet[]) => {
    const ids = sheets.map((x) => x.id);
    const on = ids.filter((id) => picked.has(id)).length;
    return <Check label={label} testid={testid} on={on} of={ids.length} set={(v) => pickSheets(s, ids, v)} />;
  };
  const folders = orderedFolders(m).map((f) => ({
    key: f.id,
    label: folderLabel(f),
    list: sheetsInFolder(m, f.id),
  }));
  const all = [...folders, { key: '', label: 'Bez složky', list: sheetsInFolder(m, null) }].filter(
    (g) => g.list.length,
  );
  return (
    <div class="pdf-sheets" data-testid="pdf-sheets">
      {check('Všechny výkresy', 'pdf-all', Object.values(m.sheets))}
      {all.map((g) => (
        <div key={g.key} class="pdf-folder">
          {check(g.label, `pdf-folder-${g.label}`, g.list)}
          {g.list.map((x) => (
            <div key={x.id} class="pdf-sheet">
              {check(sheetLabel(m, x), `pdf-sheet-${sheetLabel(m, x)}`, [x])}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

function Pick<T extends string>(p: {
  label: string;
  value: T;
  options: readonly (readonly [T, string])[];
  set: (v: T) => void;
}) {
  return (
    <div class="pdf-row">
      <span>{p.label}</span>
      <div class="seg" role="radiogroup" aria-label={p.label}>
        {p.options.map(([v, text]) => (
          <button
            key={v}
            type="button"
            aria-pressed={p.value === v}
            data-testid={`pdf-${v}`}
            onClick={() => p.set(v)}
          >
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

const FILES = [
  ['one', 'Jeden soubor'],
  ['each', 'Každý výkres zvlášť'],
] as const;
const COLORS = [
  ['color', 'Barevně'],
  ['mono', 'Černobíle'],
] as const;

function Choices({ s }: { s: Session }) {
  const c = pdfState(s).choices;
  return (
    <div class="pdf-choices">
      <Pick label="Soubory" value={c.files} options={FILES} set={(files) => setPdfChoice(s, { files })} />
      <Pick label="Barvy" value={c.colors} options={COLORS} set={(colors) => setPdfChoice(s, { colors })} />
      <label
        class="pdf-check"
        title="V prohlížeči PDF půjdou vypínat stěny, kóty, nábytek… (v Acrobatu panel Vrstvy)"
      >
        <input
          type="checkbox"
          data-testid="pdf-layers"
          checked={c.layers}
          onChange={(e) => setPdfChoice(s, { layers: e.currentTarget.checked })}
        />
        <span>S vrstvami, které jdou v PDF vypínat</span>
      </label>
    </div>
  );
}

function Running({ s }: { s: Session }) {
  const p = pdfState(s).progress;
  const text = p ? `${p.done + 1} z ${p.total} · ${p.label}` : 'Připravuji export…';
  return (
    <div class="pdf-running" data-testid="pdf-running">
      <progress max={p?.total ?? 1} value={p ? p.done : undefined} aria-label="Průběh exportu" />
      <span class="pdf-name">{text}</span>
      <Button testid="pdf-cancel" onClick={() => cancelPdfExport(s)}>
        Zrušit export
      </Button>
    </div>
  );
}

function Outcome({ s }: { s: Session }) {
  const o = pdfState(s).outcome;
  if (!o) return null;
  return (
    <div class={`pdf-outcome${o.ok ? '' : ' bad'}`} role="status" data-testid="pdf-outcome">
      <strong>{o.text}</strong>
      {o.notes.length > 0 && (
        <ul>
          {o.notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Projekt bez výkresu: do PDF jdou jen výkresy, tak ho jde založit rovnou z toho, co je v okně (A1). */
function NoSheet({ s }: { s: Session }) {
  const from = windowSource(s);
  if (!from) return <p class="muted">Zatím žádný výkres. Založ ho v Obsahu › Výkresy nebo v Organizátoru.</p>;
  const make = () => {
    if (sheetFromWindow(s)) pickSheets(s, Object.keys(s.model.sheets), true);
  };
  return (
    <div class="pdf-export">
      <p class="muted">Zatím žádný výkres. Do PDF jdou jen výkresy – listy s razítkem.</p>
      <Button kind="primary" testid="pdf-new-sheet" onClick={make}>
        Založit výkres {from.label}
      </Button>
    </div>
  );
}

export function PdfExportPanel({ s }: { s: Session }) {
  if (!Object.keys(s.model.sheets).length) return <NoSheet s={s} />;
  const n = pickedSheets(s).length;
  return (
    <div class="pdf-export" data-testid="pdf-export">
      <Sheets s={s} />
      <Choices s={s} />
      <div class="pdf-run">
        {pdfState(s).run ? (
          <Running s={s} />
        ) : (
          <Button kind="primary" testid="pdf-run" disabled={!n} onClick={() => void startPdfExport(s)}>
            {n ? `Exportovat ${sheetCount(n)} do PDF` : 'Vyber výkres'}
          </Button>
        )}
      </div>
      <Outcome s={s} />
    </div>
  );
}
