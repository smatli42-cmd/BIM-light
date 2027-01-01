// Sekce, které mají všechny skladby: Tepelná technika (orientační U jen z hodnot v materiálech) a název skladby s jejím
// použitím pro stěnu, desku a střechu. Požadované hodnoty U se neukazují (Rozhodl Code: norma doložit nešla).
import { compositionUserCount, compositionUsers, USE_KEYS, type CompositionUse } from '@bim-light/core';
import { Row } from '../../field-picture/parts.tsx';
import { comma } from '../../layer-picture/index.ts';
import { Check, TextField } from '../shell/inputs.tsx';
import type { TypeSection } from '../shell/types.ts';
import { IconNote, MaterialsLink, Note } from './controls.tsx';
import type { LayerCtx } from './ctx.ts';
import { heatSum, thermal, u2 } from './summary.ts';
import { slovo } from '../../../session/sada-okna.ts';

function HeatTable({ c, r }: { c: LayerCtx; r: ReturnType<typeof thermal> }) {
  const n = r.layers.length;
  const rows = r.layers.map((l, i) => ({ l, no: n - i })).reverse();
  return (
    <table class="lt-table" data-testid="heat-table">
      <thead>
        <tr>
          <th />
          <th>vrstva</th>
          <th title="tepelná vodivost λ, W/(m·K)">λ</th>
          <th title="tepelný odpor R = d / λ, m²·K/W">R</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(({ l, no }) => (
          <tr key={no} data-k={`l${no}`} data-v="sc" class={l.lambda === null ? 'missing' : ''}>
            <td>{no}</td>
            <td>{c.m.materials[l.materialId]?.name ?? '—'}</td>
            <td>{l.lambda === null ? '–' : comma(l.lambda, 3)}</td>
            <td>{l.r === null ? '–' : u2(l.r)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Missing({ c, missing }: { c: LayerCtx; missing: readonly number[] }) {
  const ids = [...new Set(missing.map((i) => c.layers[i]?.materialId ?? ''))];
  if (!ids.length) return null;
  const names = ids.map((id) => c.m.materials[id]?.name ?? '—').join(', ');
  return (
    <IconNote icon="tpl-warn" testid="heat-missing">
      Chybí λ: {names}. Vrstva se nezapočetla, skutečné U je nižší.{' '}
      <MaterialsLink s={c.s} {...(ids[0] ? { id: ids[0] } : {})} />
    </IconNote>
  );
}

export function heatSection(c: LayerCtx): TypeSection {
  const r = thermal(c.m, c.id, c.layers);
  const bands = c.m.wallTypes[c.id]?.bands.length ?? 1;
  return {
    id: 'heat',
    icon: 'tpl-fx',
    title: 'Tepelná technika',
    sum: heatSum(r),
    view: 'sc',
    keys: '',
    body: () => (
      <>
        <div class="lt-u">
          <b data-testid="heat-u">{r.u === null ? '–' : u2(r.u)}</b>
          <span>
            W/m²K
            <br />
            součinitel prostupu tepla U
          </span>
        </div>
        <HeatTable c={c} r={r} />
        <Missing c={c} missing={r.missing} />
        {bands > 1 && (
          <Note testid="heat-band">
            U platí pro vybraný pás. Stěna má ve výkazu průměr pásů podle jejich výšky.
          </Note>
        )}
        {r.layers.some((l) => l.ventilated) && (
          <Note>Nad pojistnou hydroizolací se vrstvy nezapočtou (větraná mezera).</Note>
        )}
        <Note>
          Orientačně, bez tepelných mostů. Hodnoty λ jsou v materiálu; bez λ se vrstva nezapočte. Přestup
          tepla Rsi {u2(r.rsi)}, Rse {u2(r.rse)} m²K/W.
        </Note>
      </>
    ),
  };
}

const USE_LABELS: Readonly<Record<keyof CompositionUse, string>> = {
  wall: 'stěnu',
  slab: 'desku',
  roof: 'střechu',
};

/** Název skladby, kde se smí použít, sdílení a odkaz na materiály. */
export function CompositionFields({ c, pens }: { c: LayerCtx; pens?: boolean }) {
  const { c: comp } = c;
  const wallUsed = compositionUsers(c.m, comp.id).length > 0;
  return (
    <>
      <Row label="Název skladby">
        <TextField
          key={comp.id}
          testid="composition-name"
          value={comp.name}
          onSet={(name) => void c.s.run('composition.rename', { compositionId: comp.id, name })}
        />
      </Row>
      <div class="fp-stack lt-uses">
        <span>Skladba platí pro</span>
        <div class="ts-checks start">
          {USE_KEYS.map((k) => (
            <Check
              key={k}
              testid={`composition-use-${k}`}
              label={USE_LABELS[k]}
              on={comp.use[k]}
              disabled={k === 'wall' && wallUsed}
              onSet={(on) => void c.s.run('composition.setUse', { compositionId: comp.id, [k]: on })}
            />
          ))}
        </div>
      </div>
      {compositionUserCount(c.m, comp.id) === 1 && (
        <IconNote icon="tpl-link">Skladbu používá jen tento typ.</IconNote>
      )}
      <IconNote icon="hatch">
        Šrafy a barvy se berou z materiálu
        {pens ? slovo(', pera ze stylu pohledu', ', pera ze sady pohledu') : ''}. <MaterialsLink s={c.s} />
      </IconNote>
    </>
  );
}
