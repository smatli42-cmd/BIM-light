// Skupiny panelu skříně: Rozměry (šikmý pohled se třemi kótami a tři pole), Sokl (tři dlaždice a výška),
// Vnitřek (přihrádky vedle sebe, police, šatní tyč) podle schválené makety var. A. Vše volá příkazy jádra;
// víc kroků = jeden krok Zpět.
import { LEG_HEIGHT, spacesOf, type Cabinet } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { pickSpaces } from '../../session/cabinet-board.ts';
import { merge } from '../cabinet-editor/editor-actions.ts';
import { addBoard } from '../cabinet-editor/one-actions.ts';
import { Button } from '../kit/Button.tsx';
import { Cap, Check, Num, Step, Sub, Tiles } from './fields.tsx';
import { SpacePicker, useLeaf } from './groups-fronts.tsx';
import { AxonPic } from './pics-cabinet.tsx';
import { PlinthPic, type PlinthKind } from './pics-tiles.tsx';
import { columnsShown, columnsStep } from './summary.ts';
import { LegFields } from './LegFields.tsx';
import { SpaceMore } from './space-more.tsx';
import type { PanelCtx } from './CabinetPanel.tsx';

export const NO_CORPUS =
  'Skříň nemá korpus z parametrů. Rozměry mají její dílce – vyber dílec v kresbě, nebo začni šablonou.';

const corpus = (s: Session, c: Cabinet, p: Record<string, unknown>) =>
  s.run('cabinet.setCorpus', { cabinetId: c.id, ...p });

export function Dims({ ctx }: { ctx: PanelCtx }) {
  const { s, c } = ctx;
  const k = c.corpus;
  return (
    <>
      <div class="cp-pic">
        <AxonPic m={s.model} c={c} w={ctx.w} h={ctx.wide ? 220 : 190} />
      </div>
      {k ? (
        <>
          <div class="cp-row3">
            <Num
              label="Šířka"
              testid="cp-width"
              dim="W"
              value={k.width}
              on={(width) => corpus(s, c, { width })}
            />
            <Num
              label="Výška"
              testid="cp-height"
              dim="H"
              value={k.height}
              on={(height) => corpus(s, c, { height })}
            />
            <Num
              label="Hloubka"
              testid="cp-depth"
              dim="D"
              value={k.depth}
              on={(depth) => corpus(s, c, { depth })}
            />
          </div>
          <Cap>Hloubka je i s dvířky, výška i se soklem. Lišty se nepočítají.</Cap>
        </>
      ) : (
        <Cap>{NO_CORPUS}</Cap>
      )}
    </>
  );
}

const PLINTHS: readonly (readonly [PlinthKind, string, string])[] = [
  ['none', 'Bez soklu', 'dno na zemi'],
  ['recessed', 'Zapuš­těný', 'za dvířky'],
  ['flush', 'Před­sazený', 'v líci dvířek'],
  ['legs', 'Na nožkách', 'lišta 50 za dvířky'],
];
const DEFAULT_PLINTH = 80;

export function Plinth({ ctx }: { ctx: PanelCtx }) {
  const { s, c } = ctx;
  const k = c.corpus;
  if (!k) return <Cap>{NO_CORPUS}</Cap>;
  const kind: PlinthKind = k.plinth > 0 ? (k.plinthStyle ?? 'recessed') : 'none';
  const set = (v: PlinthKind) =>
    v === 'none'
      ? corpus(s, c, { plinth: 0 })
      : corpus(s, c, {
          plinth: k.plinth > 0 ? k.plinth : v === 'legs' ? LEG_HEIGHT : DEFAULT_PLINTH,
          plinthStyle: v,
        });
  const items = PLINTHS.map(([v, name, note]) => ({
    v,
    name,
    note,
    pic: <PlinthPic c={c} kind={v} on={v === kind} />,
  }));
  return (
    <>
      <Tiles testid="cp-plinth" label="Druh soklu" cols={2} value={kind} items={items} on={set} />
      {k.plinth > 0 && (
        <Num
          label="Výška soklu"
          testid="cp-plinth-h"
          dim="P"
          line
          value={k.plinth}
          on={(plinth) => corpus(s, c, { plinth })}
        />
      )}
      {kind === 'legs' && <LegFields s={s} c={c} />}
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
function LeafFields({ ctx }: { ctx: PanelCtx }) {
  const { leaf, set } = useLeaf(ctx);
  if (!leaf) return null;
  const n = ctx.sel + 1;
  if (leaf.panel.front === 'drawers')
    return (
      <Cap>V přihrádce {n} jsou zásuvky, police se do ní nedávají. Počet zásuvek je ve skupině Čela.</Cap>
    );
  return (
    <>
      <Step
        label={`Polic v přihrádce ${n}`}
        testid="cp-shelves"
        value={leaf.panel.shelves}
        min={0}
        max={8}
        on={(shelves) => set({ shelves })}
      />
      <Check
        label={`Šatní tyč v přihrádce ${n}`}
        testid="cp-rail"
        on={!!leaf.panel.rails?.length}
        set={(rail) => set({ rail })}
      />
    </>
  );
}

/**
 * Pevné desky vybrané přihrádky (připomínka uživatele 2026-12-25: v novém panelu dělení deskou chybělo):
 * příčka, pevná police a sloučení – totéž co ikony Rozdělit a Sloučit v paletě vlevo.
 */
function BoardFields({ ctx }: { ctx: PanelCtx }) {
  const { s, c } = ctx;
  const { leaf } = useLeaf(ctx);
  if (!leaf) return null;
  const join = () => {
    pickSpaces(s, c.id, [leaf.path]);
    merge(s, c);
  };
  return (
    <>
      <Sub>{`Rozdělit přihrádku ${ctx.sel + 1} deskou`}</Sub>
      <div class="cp-row2">
        <Button testid="cp-add-divider" onClick={() => addBoard(s, c, leaf.path, 'cols')}>
          Příčka svisle
        </Button>
        <Button testid="cp-add-fixed" onClick={() => addBoard(s, c, leaf.path, 'rows')}>
          Pevná police
        </Button>
        {leaf.path.length > 0 && (
          <Button testid="cp-join" onClick={join}>
            Sloučit
          </Button>
        )}
      </div>
    </>
  );
}

export function Inside({ ctx }: { ctx: PanelCtx }) {
  const { s, c } = ctx;
  const fixed = columnsStep(c) === null;
  const { leaf } = useLeaf(ctx);
  return (
    <>
      <SpacePicker ctx={ctx} mode="in" />
      <Step
        label="Přihrádek vedle sebe"
        testid="cp-columns"
        value={columnsShown(c)}
        min={1}
        max={6}
        disabled={fixed}
        note={fixed ? 'Přihrádky se liší – jejich počet změň tlačítky Rozdělit přihrádku níže' : undefined}
        on={(n) => setColumns(s, c, n)}
      />
      <LeafFields ctx={ctx} />
      <BoardFields ctx={ctx} />
      {leaf && <SpaceMore ctx={ctx} path={leaf.path} sp={leaf.panel} />}
    </>
  );
}
