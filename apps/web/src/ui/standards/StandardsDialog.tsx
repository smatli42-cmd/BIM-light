// Soubor › Převzít nastavení… a Soubor › Uložit do šablony… (návrh šablon a pohledů 5.1–5.3): jeden dialog dvěma
// směry. „from“ = do projektu ze šablony, jiného projektu v prohlížeči nebo ze souboru (příkaz
// project.applyStandards, jeden krok Zpět); „to“ = nastavení projektu do uložené šablony jako nová verze (dotaz
// template.merge + project.linkTemplate). Náhled počítá jádro přesně tak, jak to pak udělá příkaz.
import type { StandardsPreview } from '@bim-light/core';
import { useMemo, useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { TemplateDialog } from '../templates/TemplateDialog.tsx';
import { Button } from '../kit/Button.tsx';
import { summaryText } from './selection.ts';
import { saveIntoTemplate } from './sources.ts';
import {
  autoOf,
  linkOf,
  paramsOf,
  previewOf,
  useStandards,
  type Choice,
  type Direction,
  type PreviewResult,
} from './standards-state.ts';
import { ModeRow, QuickPicks, SourceRow } from './StandardsControls.tsx';
import { StandardsTree } from './StandardsTree.tsx';

/** Výběr: rychlé volby, strom částí, společný režim a shrnutí toho, co se stane. */
function Selection(p: {
  preview: StandardsPreview;
  choice: Choice;
  set: (patch: Partial<Choice>) => void;
  from: boolean;
  linked: boolean;
}) {
  const [hideSame, setHideSame] = useState(true);
  const { choice, set } = p;
  return (
    <>
      <QuickPicks
        preview={p.preview}
        linked={p.from && p.linked}
        set={(picked, auto = {}) => set({ picked, auto })}
        hideSame={hideSame}
        setHideSame={setHideSame}
      />
      <StandardsTree
        preview={p.preview}
        picked={choice.picked}
        setPicked={(picked) => set({ picked, auto: p.from && p.linked ? autoOf(p.preview, picked) : {} })}
        setMode={(part, mode) => set({ modes: { ...choice.modes, [part]: mode } })}
        target={p.from ? 'projekt' : 'šablona'}
        hideSame={hideSame}
      />
      <ModeRow mode={choice.mode} set={(mode) => set({ mode, modes: {} })} />
      <p class="standards-summary" data-testid="standards-summary">
        {summaryText(p.preview)}
      </p>
    </>
  );
}

/** Hlášky nad výběrem: chybějící šablona, chyba zdroje nebo náhledu, „šablona má změny“. */
function Notes(p: {
  from: boolean;
  empty: boolean;
  error: string;
  preview: PreviewResult | null;
  newerFrom: number | null;
}) {
  return (
    <>
      {!p.from && p.empty && (
        <p class="muted">Žádná uložená šablona – nejdřív Soubor › Uložit jako šablonu….</p>
      )}
      {p.error && <p class="bad">{p.error}</p>}
      {p.preview && !p.preview.ok && (
        <p class="bad" data-testid="standards-error">
          {p.preview.error}
        </p>
      )}
      {p.from && p.newerFrom !== null && (
        <p class="standards-news" data-testid="standards-news">
          Šablona má změny od verze {p.newerFrom}. Předvybrané jsou jen položky, které se změnily v šabloně;
          co jste změnili v projektu, zůstává.
        </p>
      )}
    </>
  );
}

export function StandardsDialog(p: { s: Session; direction: Direction; onClose: () => void }) {
  const { s, direction } = p;
  const st = useStandards(s, direction);
  const { source, choice } = st;
  const preview = useMemo(
    () => (source ? previewOf(s, direction, source.file, choice) : null),
    [source, choice, s.model],
  );
  const link = linkOf(s, source?.file);
  const counts = preview?.ok ? preview.data.counts : null;
  const ready = !!counts && counts.add + counts.overwrite + counts.rename > 0;
  function confirm() {
    if (!source) return;
    if (direction === 'to')
      return void saveIntoTemplate(s, st.key.slice(2), paramsOf(choice)).then((ok) => ok && p.onClose());
    if (!s.run('project.applyStandards', { source: source.file, ...paramsOf(choice) }).ok) return;
    s.toast(`Nastavení převzato z „${source.label}“. ${preview?.ok ? summaryText(preview.data) : ''}`, 'ok');
    p.onClose();
  }
  const from = direction === 'from';
  return (
    <TemplateDialog
      title={from ? 'Převzít nastavení' : 'Uložit do šablony'}
      note={
        from
          ? 'z projektu nebo šablony; prvky modelu se nemění'
          : 'nastavení projektu do šablony (nová verze)'
      }
      testid="standards-dialog"
      onClose={p.onClose}
      form
      footEnd={
        <>
          <Button onClick={p.onClose}>Zrušit</Button>
          <Button kind="primary" testid="standards-confirm" disabled={!ready} onClick={confirm}>
            {from ? 'Převzít' : 'Uložit do šablony'}
          </Button>
        </>
      }
    >
      <SourceRow
        direction={direction}
        options={st.options}
        value={st.key}
        pick={st.pick}
        fromFile={st.fromFile}
      />
      <Notes
        from={from}
        empty={st.options?.length === 0}
        error={st.error}
        preview={preview}
        newerFrom={link.newerFrom}
      />
      {preview?.ok && (
        <Selection
          preview={preview.data}
          choice={choice}
          set={(patch) => st.setChoice({ ...choice, ...patch })}
          from={from}
          linked={link.linked}
        />
      )}
    </TemplateDialog>
  );
}
