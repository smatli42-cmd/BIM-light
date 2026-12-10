// Vybrané pole v editoru okna: otevírání, závěsy, výplň, rozdělit sloupkem / příčkou, zrušit dělení
// a velikosti dílů dělení, spoj křídel se sloupkem / štulp (příkazy windowType.setPanel / splitPanel /
// mergePanel / setSplit).
import {
  nodeAt,
  OPERATION_NAMES,
  OPERATIONS,
  type GridNode,
  type GridPanel,
  type GridPath,
  type WindowType,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';

function safeNode(g: GridNode, p: GridPath): GridNode | null {
  try {
    return nodeAt(g, p);
  } catch {
    return null;
  }
}

const SELECTS: readonly [keyof Omit<GridPanel, 'kind'>, string, readonly [string, string][]][] = [
  ['op', 'Otevírání', OPERATIONS.map((o) => [o, OPERATION_NAMES[o]] as [string, string])],
  [
    'hinge',
    'Závěsy (zevnitř)',
    [
      ['left', 'vlevo'],
      ['right', 'vpravo'],
    ],
  ],
  [
    'fill',
    'Výplň',
    [
      ['glass', 'sklo'],
      ['solid', 'plná'],
      ['none', 'žádná'],
    ],
  ],
];

export function PanelProps({ s, t, path }: { s: Session; t: WindowType; path: GridPath }) {
  const n = safeNode(t.grid, path);
  if (!n || n.kind !== 'panel') return <p class="hint">Klikni na pole – vybere se.</p>;
  const parent = path.length ? safeNode(t.grid, path.slice(0, -1)) : null;
  const run = (name: string, extra: object) => s.run(name, { typeId: t.id, path, ...extra });
  return (
    <div data-testid="window-panel-props">
      {SELECTS.map(([k, label, items]) => (
        <label key={k}>
          {label}
          <select
            data-testid={`panel-${k}`}
            value={n[k]}
            onChange={(e) => run('windowType.setPanel', { [k]: e.currentTarget.value })}
          >
            {items.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
      ))}
      <div class="row-buttons">
        <button data-testid="panel-split-cols" onClick={() => run('windowType.splitPanel', { dir: 'cols' })}>
          Rozdělit sloupkem
        </button>
        <button
          data-testid="panel-split-stulp"
          title="Dvě křídla bez sloupku – dovírají se na sebe (štulp)"
          onClick={() => run('windowType.splitPanel', { dir: 'cols', bar: 0 })}
        >
          Rozdělit štulpem
        </button>
        <button data-testid="panel-split-rows" onClick={() => run('windowType.splitPanel', { dir: 'rows' })}>
          Rozdělit příčkou
        </button>
        {parent && (
          <button data-testid="panel-merge" onClick={() => run('windowType.mergePanel', {})}>
            Zrušit dělení
          </button>
        )}
      </div>
      {parent?.kind === 'split' && <Sizes s={s} t={t} path={path.slice(0, -1)} split={parent} />}
    </div>
  );
}

/**
 * Velikosti dílů dělení (prázdné = zbytek rovným dílem) a šířka sloupku / příčky – v grafickém editoru
 * u vybraného pole, v základním editoru pro hlavní dělení (nesymetrické okno, připomínka 2026-12-10).
 */
export function Sizes({
  s,
  t,
  path,
  split,
}: {
  s: Session;
  t: WindowType;
  path: GridPath;
  split: Extract<GridNode, { kind: 'split' }>;
}) {
  const setSize = (i: number, v: string) =>
    s.run('windowType.setSplit', {
      typeId: t.id,
      path,
      sizes: split.sizes.map((x, k) => (k === i ? (v === '' ? null : Number(v)) : x)),
    });
  const setBar = (bar: number | null) => s.run('windowType.setSplit', { typeId: t.id, path, bar });
  return (
    <fieldset>
      <legend title="mm od rámu k ose sloupku / štulpu; prázdné = zbytek, druhý díl se dopočte">
        {split.dir === 'cols'
          ? 'Šířky křídel / sloupců (prázdné = zbytek)'
          : 'Výšky řad shora (prázdné = zbytek)'}
      </legend>
      {split.sizes.map((v, i) => (
        <input
          key={i}
          type="number"
          placeholder="zbytek"
          value={v ?? ''}
          data-testid={`split-size-${i}`}
          onChange={(e) => setSize(i, e.currentTarget.value)}
        />
      ))}
      <BarFields split={split} setBar={setBar} />
    </fieldset>
  );
}

/** Spoj křídel (se sloupkem / štulp bez sloupku) a šířka sloupku / příčky. */
function BarFields({
  split,
  setBar,
}: {
  split: Extract<GridNode, { kind: 'split' }>;
  setBar: (bar: number | null) => void;
}) {
  return (
    <>
      {split.dir === 'cols' && (
        <label>
          Spoj křídel
          <select
            data-testid="split-joint"
            value={split.bar === 0 ? 'stulp' : 'post'}
            onChange={(e) => setBar(e.currentTarget.value === 'stulp' ? 0 : null)}
          >
            <option value="post">se sloupkem</option>
            <option value="stulp">bez sloupku (štulp)</option>
          </select>
        </label>
      )}
      {split.bar !== 0 && (
        <label>
          {split.dir === 'cols' ? 'Sloupek' : 'Příčka'} – šířka
          <input
            type="number"
            placeholder="jako rám"
            value={split.bar ?? ''}
            onChange={(e) => setBar(e.currentTarget.value === '' ? null : Number(e.currentTarget.value))}
          />
        </label>
      )}
    </>
  );
}
