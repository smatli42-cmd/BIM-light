// Skupiny panelu skříně R7 A: Rozměry (axonometrie a tři pole), Sokl (tři dlaždice a výška), Vnitřek
// (přihrádky vedle sebe, police, šatní tyč). Vše volá příkazy jádra; víc kroků = jeden krok Zpět.
import { spacesOf, type Cabinet } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { Hint, NumRow, Step, Tiles } from './fields.tsx';
import { AxonPic, FrontPic } from './pics-cabinet.tsx';
import { PlinthPic } from './pics-tiles.tsx';
import { columnsStep, insideName, leavesOf, type Leaf } from './summary.ts';
import type { PanelCtx } from './CabinetPanel.tsx';

const NO_CORPUS =
  'Skříň nemá korpus z parametrů – rozměry mají její dílce (Podrobnosti, výběr dílce v kresbě).';

const corpus = (s: Session, c: Cabinet, p: Record<string, unknown>) =>
  s.run('cabinet.setCorpus', { cabinetId: c.id, ...p });

export function Dims({ ctx }: { ctx: PanelCtx }) {
  const { s, c } = ctx;
  const k = c.corpus;
  return (
    <>
      <div class="cp-pic-box">
        <AxonPic c={c} />
      </div>
      {k ? (
        <>
          <NumRow label="Šířka" testid="cp-width" value={k.width} on={(width) => corpus(s, c, { width })} />
          <NumRow
            label="Výška"
            testid="cp-height"
            value={k.height}
            on={(height) => corpus(s, c, { height })}
          />
          <NumRow label="Hloubka" testid="cp-depth" value={k.depth} on={(depth) => corpus(s, c, { depth })} />
          <Hint>Výška je včetně soklu; hloubka bez čel.</Hint>
        </>
      ) : (
        <Hint>{NO_CORPUS}</Hint>
      )}
    </>
  );
}

type PlinthKind = 'none' | 'recessed' | 'flush';

export function Plinth({ ctx }: { ctx: PanelCtx }) {
  const { s, c } = ctx;
  const k = c.corpus;
  if (!k) return <Hint>{NO_CORPUS}</Hint>;
  const kind: PlinthKind = k.plinth > 0 ? (k.plinthStyle ?? 'recessed') : 'none';
  const set = (v: PlinthKind) =>
    v === 'none'
      ? corpus(s, c, { plinth: 0 })
      : corpus(s, c, { plinth: k.plinth > 0 ? k.plinth : 80, plinthStyle: v });
  const items = (
    [
      ['none', 'Bez soklu', 'Korpus stojí přímo na podlaze'],
      ['recessed', 'Zapuštěný', 'Sokl ustoupí pod korpus (prostor na špičky)'],
      ['flush', 'Předsazený', 'Sokl v líci korpusu'],
    ] as const
  ).map(([v, name, note]) => ({ v, name, note, pic: <PlinthPic kind={v} /> }));
  return (
    <>
      <Tiles testid="cp-plinth" value={kind} items={items} on={set} />
      {k.plinth > 0 && (
        <NumRow
          label="Výška soklu"
          testid="cp-plinth-h"
          value={k.plinth}
          on={(plinth) => corpus(s, c, { plinth })}
        />
      )}
    </>
  );
}

/** Počet přihrádek vedle sebe: kořen se rozdělí svisle na n dílů (n = 1 sloučí), jeden krok Zpět; u různých přihrádek nic (`columnsStep`). */
export function setColumns(s: Session, c: Cabinet, n: number) {
  if (columnsStep(c) === null) return;
  const m = s.editor.mark();
  if (spacesOf(c).kind === 'split') s.run('cabinet.mergeSpace', { cabinetId: c.id, path: [] });
  if (n > 1) s.run('cabinet.splitSpace', { cabinetId: c.id, path: [], dir: 'cols', count: n });
  s.editor.squash(m, 'Přihrádky vedle sebe');
  s.changed();
}

/** Police a šatní tyč vybrané přihrádky; u zásuvek jen odkaz na skupinu Čela. */
function LeafFields({ leaf, set }: { leaf: Leaf; set: (p: Record<string, unknown>) => void }) {
  if (leaf.panel.front === 'drawers')
    return <Hint>{`Přihrádka má ${insideName(leaf.panel)} – počet je ve skupině Čela.`}</Hint>;
  return (
    <>
      <Step
        label="Polic v přihrádce"
        testid="cp-shelves"
        value={leaf.panel.shelves}
        min={0}
        max={8}
        on={(shelves) => set({ shelves })}
      />
      <label class="field-row">
        <span>Šatní tyč</span>
        <input
          type="checkbox"
          data-testid="cp-rail"
          checked={!!leaf.panel.rails?.length}
          onChange={(e) => set({ rail: e.currentTarget.checked })}
        />
      </label>
    </>
  );
}

export function Inside({ ctx }: { ctx: PanelCtx }) {
  const { s, c, sel, pick } = ctx;
  const all = leavesOf(c);
  const leaf = all[sel];
  const cols = columnsStep(c);
  const set = (p: Record<string, unknown>) =>
    leaf && s.run('cabinet.setSpace', { cabinetId: c.id, path: leaf.path, ...p });
  return (
    <>
      <div class="cp-pic-box">
        <FrontPic c={c} mode="in" sel={sel} pick={pick} />
      </div>
      <Hint>
        {all.length > 1
          ? `Vybraná je přihrádka ${sel + 1} z ${all.length} – jinou vyberte klikem do obrázku.`
          : 'Skříň má jednu přihrádku.'}
      </Hint>
      <Step
        label="Přihrádek vedle sebe"
        testid="cp-columns"
        value={cols ?? all.length}
        min={1}
        max={6}
        disabled={cols === null}
        note={cols === null ? 'Přihrádky se liší – jejich počet změňte v liště nad kresbou' : undefined}
        on={(n) => setColumns(s, c, n)}
      />
      {leaf && <LeafFields leaf={leaf} set={set} />}
    </>
  );
}
