// Zkouška rozsahů (schválená maketa A4): řádek = míra, sloupce nejmenší / výchozí / největší hodnota. Klik na
// hodnotu ukáže ten případ v kresbě (jen zkouší, šablonu nemění); nález má vysvětlení a opravu na jedno kliknutí.
import type { CustomTemplate, FlexCell, FlexFinding, FlexMatrix } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { setTemplateUi, templateFlex, trialOf } from '../../session/template-editor.ts';
import { Icon } from '../icons/Icon.tsx';
import { Button } from '../kit/Button.tsx';
import { count } from './texts.ts';

interface Ctx {
  readonly s: Session;
  readonly t: CustomTemplate;
}

const same = (a: object, b: object) => JSON.stringify(a) === JSON.stringify(b);

/** Ukáže případ v kresbě: zkoušené hodnoty = hodnoty případu (výchozí se nepíšou). */
function show({ s, t }: Ctx, params: Readonly<Record<string, number | string>>) {
  const trial = Object.fromEntries(
    Object.entries(params).filter(([k, v]) => t.params.find((p) => p.key === k)?.default !== v),
  );
  setTemplateUi(s, t.id, { trial, editing: null });
}

function Cell({ x, cell, testid }: { x: Ctx; cell: FlexCell | null; testid: string }) {
  if (!cell) return <i class="none">–</i>;
  const on = same(trialOf(x.t), cell.params) ? ' on' : '';
  return (
    <button
      type="button"
      class={`${cell.ok ? 'ok' : 'ko'}${on}`}
      data-testid={testid}
      title={cell.ok ? 'V pořádku – klik ukáže tenhle případ' : 'Neprošlo – klik ukáže tenhle případ'}
      onClick={() => show(x, cell.params)}
    >
      {String(cell.value)}
    </button>
  );
}

function Matrix({ x, m }: { x: Ctx; m: FlexMatrix }) {
  return (
    <div class="tpl-fx" data-testid="tpl-flex-table">
      <div class="tpl-fxr hd">
        <span>Míra</span>
        <i>nejm.</i>
        <i>výchozí</i>
        <i>nejv.</i>
      </div>
      {m.rows.map((r) => (
        <div class="tpl-fxr" key={r.key ?? '*'}>
          <span title={r.label}>{r.label}</span>
          {r.cells.map((c, i) => (
            <Cell
              key={i}
              x={x}
              cell={c}
              testid={`tpl-flex-${r.key ?? 'all'}-${['min', 'default', 'max'][i] ?? ''}`}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

function Finding({ x, f }: { x: Ctx; f: FlexFinding }) {
  const { s, t } = x;
  const { fix, checkIndex } = f;
  const apply = () => {
    if (!fix) return;
    s.run('itemTemplate.setParam', { id: t.id, key: fix.key, [fix.field]: fix.value });
    setTemplateUi(s, t.id, { trial: {} });
  };
  const edit = () =>
    setTemplateUi(s, t.id, { flex: false, part: null, open: 'rules', expanded: `check:${checkIndex ?? 0}` });
  return (
    <div class="tpl-find" data-testid="tpl-finding">
      <button type="button" class="tpl-find-t" onClick={() => show(x, f.params)}>
        {f.title}
      </button>
      <p>{f.message}</p>
      <div>
        {fix && (
          <Button small testid="tpl-finding-fix" onClick={apply}>
            {fix.label}
          </Button>
        )}
        {checkIndex !== undefined && (
          <Button small testid="tpl-finding-check" onClick={edit}>
            Upravit kontrolu
          </Button>
        )}
      </div>
    </div>
  );
}

export function FlexPanel({ s, t }: Ctx) {
  const m = templateFlex(s, t);
  const n = m.findings.length;
  const close = () => setTemplateUi(s, t.id, { flex: false });
  return (
    <div class="tpl-panel" data-testid="tpl-flex-panel">
      <button type="button" class="tpl-cr" data-testid="tpl-back" onClick={close}>
        <Icon name="tpl-back" size={14} />
        <span>{t.name}</span>
      </button>
      <header class="tpl-ph">
        <span class="tpl-hi">
          <Icon name="tpl-range" size={18} />
        </span>
        <div>
          <h4 data-testid="tpl-title">Zkouška rozsahů</h4>
          <small data-testid="tpl-sub">
            {`${count(m.tried, 'případ', 'případy', 'případů')} · ${n ? count(n, 'nález', 'nálezy', 'nálezů') : 'bez nálezu'}`}
          </small>
        </div>
      </header>
      <div class="tpl-flex">
        <Matrix x={{ s, t }} m={m} />
        {m.findings.map((f) => (
          <Finding key={`${f.key ?? '*'}${f.side}`} x={{ s, t }} f={f} />
        ))}
        <p class="tpl-msg">
          {n
            ? 'Klik na červenou hodnotu ukáže ten případ v kresbě.'
            : 'Všechny případy prošly. Klik na hodnotu ukáže ten případ v kresbě.'}
        </p>
      </div>
    </div>
  );
}
