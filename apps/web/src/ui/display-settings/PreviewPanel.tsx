// Náhled v okně Nastavení zobrazení (návrh nastavení zobrazení 4, NZ2): vzorek vybrané skupiny nakreslený
// jádrem (displayPreview, stejná kresba jako výkres) pro každý sloupec tabulky vedle sebe – styly, tento
// pohled, nebo tovární podrobnosti. Změna v tabulce se v náhledu projeví hned. SVG je z jádra (texty
// escapované), proto se vkládá jako HTML.
import {
  displayPreview,
  previewKinds,
  previewSvg,
  type PreviewKind,
  type PreviewTarget,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { displayUi, setDisplayUi } from './state.ts';
import type { Column, TableView } from './table-model.ts';
import { svgHtml } from '../kit/svg-html.ts';

const KIND_NAMES: Readonly<Record<PreviewKind, string>> = { plan: 'půdorys', section: 'řez' };

function targetOf(col: Column, view: TableView): PreviewTarget | null {
  const t = col.target;
  if (t.kind === 'style') return { styleId: t.styleId };
  if (t.kind === 'view') return { styleId: t.styleId, local: view.local };
  if (t.kind === 'detail') return { detail: t.detail };
  return null;
}

function Sample(p: { s: Session; col: Column; view: TableView; group: string; kind: PreviewKind }) {
  const d = p.s.model.display;
  const target = targetOf(p.col, p.view);
  let svg = '';
  let error = '';
  try {
    const preview = target && displayPreview(d, p.group, p.kind, target);
    if (preview) svg = previewSvg(d, preview, 320).svg;
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }
  const on = displayUi(p.s).cell?.column === p.col.id;
  return (
    <figure class={`ds-sample${on ? ' on' : ''}`} data-testid={`ds-preview-${p.col.name}`}>
      {error ? (
        <div class="muted">Náhled se nepodařilo nakreslit: {error}</div>
      ) : (
        <div class="ds-svg" dangerouslySetInnerHTML={svgHtml(svg)} />
      )}
      <figcaption>{p.col.name}</figcaption>
    </figure>
  );
}

export function PreviewPanel(p: { s: Session; columns: readonly Column[]; view: TableView; group: string }) {
  const ui = displayUi(p.s);
  const kinds = previewKinds(p.group);
  const kind = kinds.includes(ui.preview) ? ui.preview : kinds[0];
  const columns = p.columns.filter((c) => c.target.kind !== 'project');
  if (!kind) return null;
  return (
    <div class="ds-preview" data-testid="ds-preview">
      <div class="ds-preview-head">
        <strong>Náhled</strong>
        {kinds.length > 1 &&
          kinds.map((k) => (
            <label key={k}>
              <input
                type="radio"
                name="ds-preview-kind"
                data-testid={`ds-preview-kind-${k}`}
                checked={k === kind}
                onChange={() => setDisplayUi(p.s, { preview: k })}
              />
              {KIND_NAMES[k]}
            </label>
          ))}
      </div>
      <div class="ds-samples">
        {columns.map((c) => (
          <Sample key={c.id} s={p.s} col={c} view={p.view} group={p.group} kind={kind} />
        ))}
      </div>
    </div>
  );
}
