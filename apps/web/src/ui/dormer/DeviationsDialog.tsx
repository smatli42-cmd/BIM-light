// Odchylky dílů od vikýře (docs/STAV-vikyr.md, Rozhodl Code 37): co se složením srovná, co zůstane ruční a co by se
// ztratilo. Data jsou z dotazu dormer.composePlan, model se mění až tlačítkem.
import type { ComposeChange, ComposeDiff, ComposePart, ComposePlan } from '@bim-light/core';
import '../../styles/dormer-deviations.css';
import { Button } from '../kit/Button.tsx';
import { Dialog } from '../kit/Dialog.tsx';

function shown(v: number | string, unit: string): string {
  if (typeof v === 'string') return v;
  const digits = unit === 'mm' ? 1 : 2;
  const text = v.toLocaleString('cs-CZ', { maximumFractionDigits: digits }).replace('-', '−');
  return unit ? `${text} ${unit}` : text;
}

function Row({ title, rows, d }: { title: string | null; rows: number; d: ComposeDiff | string }) {
  return (
    <tr>
      {title !== null && (
        <th scope="rowgroup" rowSpan={rows}>
          {title}
        </th>
      )}
      {typeof d === 'string' ? (
        <td colSpan={4} class="muted">
          {d}
        </td>
      ) : (
        <>
          <td>{d.name}</td>
          <td class="num">{shown(d.now, d.unit)}</td>
          <td class="num">{shown(d.after, d.unit)}</td>
          <td class="num">{d.diff === null ? '–' : shown(d.diff, d.unit)}</td>
        </>
      )}
    </tr>
  );
}

function Parts(p: { title: string; after: string; testid: string; parts: readonly ComposePart[] }) {
  if (!p.parts.length) return null;
  return (
    <section data-testid={p.testid}>
      <h4>{p.title}</h4>
      <table class="deviations">
        <thead>
          <tr>
            <th>Díl</th>
            <th>Míra</th>
            <th class="num">Dnes</th>
            <th class="num">{p.after}</th>
            <th class="num">Rozdíl</th>
          </tr>
        </thead>
        {p.parts.map((part) => {
          const rows = [...part.diffs, ...(part.note ? [part.note] : [])];
          return (
            <tbody key={part.part}>
              {rows.map((d, i) => (
                <Row key={i} title={i ? null : part.title} rows={rows.length} d={d} />
              ))}
            </tbody>
          );
        })}
      </table>
    </section>
  );
}

/** Výměry ve výkazech, které se složením změní: bez nich by se změna poznala až ve výkazu. */
function Changes({ changes }: { changes: readonly ComposeChange[] }) {
  if (!changes.length) return null;
  const titles = [...new Set(changes.map((c) => c.title))];
  return (
    <section data-testid="dormer-deviations-changes">
      <h4>Výměry ve výkazech se změní</h4>
      <table class="deviations">
        <thead>
          <tr>
            <th>Položka</th>
            <th>Výměra</th>
            <th class="num">Dnes</th>
            <th class="num">Po složení</th>
            <th class="num">Rozdíl</th>
          </tr>
        </thead>
        {titles.map((title) => {
          const rows = changes.filter((c) => c.title === title);
          return (
            <tbody key={title}>
              {rows.map((c, i) => (
                <Row key={c.name} title={i ? null : title} rows={rows.length} d={c} />
              ))}
            </tbody>
          );
        })}
      </table>
    </section>
  );
}

export function DeviationsDialog(p: { plan: ComposePlan; onClose: () => void; onCompose: () => void }) {
  const { aligned, manual, lost, notes, changes } = p.plan;
  const foot = (
    <>
      <Button onClick={p.onClose} testid="dormer-deviations-cancel">
        Zrušit
      </Button>
      <Button kind="primary" onClick={p.onCompose} testid="dormer-deviations-ok">
        Složit s odchylkami
      </Button>
    </>
  );
  return (
    <Dialog
      title="Díly se od vikýře liší"
      testid="dormer-deviations"
      modal
      enter="outside"
      onClose={p.onClose}
      footEnd={foot}
    >
      <Parts
        title="Srovná se podle vikýře"
        after="Po složení"
        testid="dormer-deviations-aligned"
        parts={aligned}
      />
      <Parts
        title="Zůstane ruční, jak je"
        after="Podle vikýře"
        testid="dormer-deviations-manual"
        parts={manual}
      />
      <Changes changes={changes} />
      <p class={lost.length ? 'ib-warn' : ''} data-testid="dormer-deviations-lost">
        {lost.length
          ? `Ztratí se: ${lost.join(', ')}.`
          : 'Žádný prvek se neztratí: okna, dveře, skladby, obklady, kóty a popisky zůstanou.'}
      </p>
      {notes.map((t) => (
        <p key={t} class="muted">
          {t}.
        </p>
      ))}
    </Dialog>
  );
}
