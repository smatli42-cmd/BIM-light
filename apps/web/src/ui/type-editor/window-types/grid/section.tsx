// Sekce Členění a otevírání s úpravou přímo v náhledu (docs/maketa-editor-typu.md, pravidlo 5): vybrané pole a jeho otevírání obrázkovou nabídkou, velikosti dílů, zrušení dělení
// a převzetí členění z jiného typu.
import {
  nodeAt,
  OPERATION_NAMES,
  OPERATIONS,
  panelsOf,
  type GridPanel,
  type GridPath,
  type Operation,
  type WindowType,
} from '@bim-light/core';
import { NumField } from '../../../field-picture/NumField.tsx';
import { Btn, Row, Seg, Stack, Sub, type Option } from '../../../field-picture/parts.tsx';
import { Popover } from '../../../kit/Popover.tsx';
import { miniature } from '../../../window-picture/elev.ts';
import { picParts } from '../../../window-picture/parts.ts';
import { operationTile } from '../../../window-picture/tiles.ts';
import { Tiles } from '../../shell/inputs.tsx';
import type { TypeSection } from '../../shell/types.ts';
import type { TypeCtx } from '../controls.tsx';
import { gridText } from '../summary.ts';
import { cellFields } from './cell-field.ts';
import { runGrid, splitAcross, splitAround, type GridEdit } from './state.ts';
import { svgHtml } from '../../../kit/svg-html.ts';

const ROOF_OPS: readonly Operation[] = ['fixed', 'pivot', 'pivot-top-hung', 'top-hung', 'turn'];
const HINGES: readonly Option[] = [
  ['left', 'vlevo'],
  ['right', 'vpravo'],
];
const FILLS: readonly Option[] = [
  ['glass', 'sklo'],
  ['solid', 'plná'],
  ['none', 'žádná'],
];
const JOINS: readonly Option[] = [
  ['bar', 'sloupek'],
  ['stulp', 'štulp'],
];

/** Otevírání, která druh typu nabízí; to, co pole už má, nabídka ukáže vždy. */
export function operationsOf(t: WindowType, now: Operation): readonly Operation[] {
  const fits = (op: Operation) =>
    t.roof ? ROOF_OPS.includes(op) : t.kind === 'door' || !op.startsWith('door');
  return OPERATIONS.filter((op) => fits(op) || op === now);
}

interface Props {
  c: TypeCtx;
  g: GridEdit;
}

function PanelFields({ c, g }: Props) {
  const { s, t } = c;
  const q = nodeAt(t.grid, g.path) as GridPanel;
  const { panels } = picParts(t);
  const at = panels.findIndex((p) => p.path.join() === g.path.join()) + 1;
  const total = panelsOf(t.grid).length;
  const set = (patch: object) => runGrid(s, t, 'setPanel', { path: g.path, ...patch });
  return (
    <>
      <Sub>
        <span data-testid="grid-picked-name">Vybrané pole{total > 1 ? ` – ${at}. z ${total}` : ''}</span>
      </Sub>
      <Tiles
        label="Otevírání"
        testid="grid-op"
        k="op"
        v="el"
        cols={4}
        items={operationsOf(t, q.op).map(
          (op) => [op, OPERATION_NAMES[op], operationTile(op, q.hinge)] as const,
        )}
        value={q.op}
        onPick={(op) => set({ op })}
      />
      <Row label="Závěsy (zevnitř)" k="op" v="el" box>
        <Seg
          label="Závěsy"
          testid="grid-hinge"
          options={HINGES}
          value={q.hinge}
          onPick={(hinge) => set({ hinge })}
        />
      </Row>
      <Row label="Výplň" k="glazing" v="el" box>
        <Seg
          label="Výplň"
          testid="grid-fill"
          options={FILLS}
          value={q.fill}
          onPick={(fill) => set({ fill })}
        />
      </Row>
    </>
  );
}

/** Velikosti dílů dělení na cestě `path`; prázdné pole = zbytek. */
function Cells({ c, path, cols }: { c: TypeCtx; path: GridPath; cols: boolean }) {
  const label = cols ? 'Šířky křídel' : 'Výšky polí';
  const cells = cellFields(c.t, path);
  const set = (p: object) => runGrid(c.s, c.t, 'setSplit', { path, ...p });
  const chips = (
    <span class="tg-cells">
      {cells.map((f) => {
        const typed = c.dim?.id === f.id ? c.dim.v : undefined;
        const free = f.free && typed === undefined;
        return (
          <span key={f.id} data-k={`cols ${f.key}`} data-v="el">
            <NumField
              testid={f.id}
              value={typed ?? f.shown}
              onSet={(v) => set(f.params(v))}
              empty={{ text: 'zbytek', on: free, onClear: () => set(f.params(null)) }}
            />
          </span>
        );
      })}
    </span>
  );
  return cells.length > 2 ? (
    <Stack label={label} k="cols" v="el">
      {chips}
    </Stack>
  ) : (
    <Row label={label} k="cols" v="el" box>
      {chips}
    </Row>
  );
}

function SplitFields({ c, g }: Props) {
  const { s, t } = c;
  const around = splitAround(t.grid, g.path);
  if (!around) return null;
  const { path, node } = around;
  const cols = node.dir === 'cols';
  const across = splitAcross(t.grid, g.path);
  const set = (p: object) => runGrid(s, t, 'setSplit', { path, ...p });
  return (
    <>
      <Sub>Dělení</Sub>
      <Cells c={c} path={path} cols={cols} />
      {cols && (
        <Row label="Spoj křídel" k="bar" v="el" box>
          <Seg
            label="Spoj křídel"
            testid="grid-join"
            options={JOINS}
            value={node.bar === 0 ? 'stulp' : 'bar'}
            onPick={(v) => set({ bar: v === 'stulp' ? 0 : null })}
          />
        </Row>
      )}
      {node.bar !== 0 && (
        <Row label="Šířka sloupku / příčky" k="bar" v="el">
          <NumField testid="tf-gridBar" value={node.bar ?? t.frame.width} onSet={(bar) => set({ bar })} />
        </Row>
      )}
      {across && <Cells c={c} path={across} cols={!cols} />}
    </>
  );
}

/** Převzetí členění z jiného typu projektu; typy stejného druhu jsou první. */
function CopyGrid({ c }: { c: TypeCtx }) {
  const { s, t } = c;
  const other = (o: WindowType) => (o.kind === t.kind && !!o.roof === !!t.roof ? 0 : 1);
  const others = Object.values(s.model.windowTypes)
    .filter((o) => o.id !== t.id)
    .sort((a, b) => other(a) - other(b) || a.mark.localeCompare(b.mark, 'cs', { numeric: true }));
  return (
    <Popover
      class="fp-btn"
      testid="grid-copy"
      right
      disabled={!others.length}
      panelClass="tg-copy"
      title="Převezme členění, otevírání, rám a tvar horní hrany; rozměr otvoru zůstane"
      button="Převzít členění z typu…"
    >
      {(close) =>
        others.map((o) => (
          <button
            key={o.id}
            type="button"
            class="menu-item"
            role="menuitem"
            data-testid={`grid-copy-${o.mark}`}
            onClick={() => (close(), runGrid(s, t, 'copyGrid', { fromTypeId: o.id }))}
          >
            <span class="tg-copy-pic" dangerouslySetInnerHTML={svgHtml(miniature(o, 30, 30))} />
            <span>
              {o.mark} – {o.name}
              <small>{gridText(o.grid)}</small>
            </span>
          </button>
        ))
      }
    </Popover>
  );
}

function GridBody({ c, g }: Props) {
  const { s, t } = c;
  const split = t.grid.kind === 'split';
  return (
    <>
      <p class="fp-note" data-testid="window-grid-text">
        <b>{gridText(t.grid)}</b>
        <br />
        Pole vyber kliknutím v náhledu; sloupek přetáhni myší.
      </p>
      <PanelFields c={c} g={g} />
      <SplitFields c={c} g={g} />
      <div class="fp-buttons tg-buttons">
        <Btn
          testid="grid-merge"
          disabled={!split}
          onClick={() => runGrid(s, t, 'mergePanel', { path: g.path, part: true })}
        >
          Zrušit dělení pole
        </Btn>
        <Btn testid="grid-reset" disabled={!split} onClick={() => runGrid(s, t, 'resetGrid', {})}>
          Zrušit celé členění
        </Btn>
        <CopyGrid c={c} />
      </div>
    </>
  );
}

/** `g` = null: jen hlavička a souhrn (info panel). */
export const gridEditSection = (c: TypeCtx, g: GridEdit | null): TypeSection => ({
  id: 'grid',
  icon: 'tiles-large',
  title: 'Členění a otevírání',
  sum: gridText(c.t.grid),
  view: 'el',
  keys: 'cols bar op glazing',
  body: () => g && <GridBody c={c} g={g} />,
});
