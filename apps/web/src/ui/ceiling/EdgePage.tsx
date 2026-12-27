// Stránka jedné hrany podhledu podle makety (docs/navrh-podhledy, sHrana a sStena): tvar dlaždicí s řezem, míry, pro co
// platí a LED pásek. Čelo i kaslík vznikají samy z výšek, stránka mění jen jejich tvar.
import {
  CEILING_EDGE_KINDS,
  CEILING_WALL_KINDS,
  EDGE_KINDS,
  profiledRuns,
  type AnyEdgeKind,
  type CeilingEdgeType,
  type CeilingSolved,
  type CeilingSummary,
  type EdgeRun,
} from '@bim-light/core';
import { openEdge, pickedRuns, plainEdge, setEdge, wholeType } from '../../session/ceiling-edge.ts';
import { stropOn } from '../../session/ceiling-flags.ts';
import type { EdgePick } from '../../session/selection.ts';
import type { Session } from '../../session/session.ts';
import { Grid, Note, Section, Tabs, Tile } from '../cabinet-menu/parts.tsx';
import { Light, Measures, OwnProfile } from './EdgeFields.tsx';
import { EdgePic } from './edge-pics.tsx';
import { EdgeSection } from './EdgeSection.tsx';
import { HeadAct, metres, mm } from './fields.tsx';

interface P {
  readonly s: Session;
  readonly solved: CeilingSolved;
  readonly sum: CeilingSummary;
  readonly pick: EdgePick;
}

/** Dlaždice tvarů s řezem hranou; `value` null = úrovni patří hrany různých tvarů. */
export const KindTiles = (p: {
  title: string;
  kinds: readonly AnyEdgeKind[];
  value: AnyEdgeKind | null;
  on: (kind: AnyEdgeKind) => void;
}) => (
  <Section title={p.title}>
    <Grid>
      {p.kinds.map((k) => (
        <Tile
          key={k}
          testid={`ceiling-kind-${k}`}
          name={EDGE_KINDS[k].defaults.name}
          note={EDGE_KINDS[k].note}
          pic={<EdgePic kind={k} />}
          on={k === p.value}
          run={() => p.on(k)}
        />
      ))}
    </Grid>
  </Section>
);

const lengthOf = (runs: readonly EdgeRun[]) =>
  runs.flatMap((r) => r.edges).reduce((a, e) => a + Math.hypot(e.b.x - e.a.x, e.b.y - e.a.y), 0);

/** Kde hrana je: dvojice úrovní, volný okraj, nebo stěna. */
function placeOf({ sum, pick }: P): string {
  if (pick.kind === 'wall') return `Stěna ${wallName(sum, pick)}`;
  const row = sum.edges.find((e) => [pick.a, pick.b].every((id) => e.pair.includes(id)));
  if (!row) return '';
  return row.upper ? `Hrana ${row.lower.name} / ${row.upper.name}` : 'Volný okraj podhledu';
}

export function wallName(sum: CeilingSummary, w: { wallId: string; side: string }): string {
  const row = sum.wallEdges.find((e) => e.wallId === w.wallId && e.side === w.side);
  return row ? `${row.facing}${row.windows ? ', okna' : ''}` : '';
}

function Scope({ s, pick, runs }: P & { runs: readonly EdgeRun[] }) {
  if (pick.kind === 'wall')
    return (
      <Tabs
        testid="ceiling-edge-scope"
        label="Platí pro"
        value={pick.all ? 'all' : 'one'}
        items={[
          ['one', 'Tuto stěnu'],
          ['all', 'Všechny stěny'],
        ]}
        on={(v) => {
          const next = { ...pick, all: v === 'all' };
          openEdge(s, next);
          // Volba pro všechny stěny platí hned, jako v maketě.
          const type = runs[0]?.type;
          if (next.all && type) setEdge(s, next, type.kind === 'fixed' ? 'fixed' : type.id);
        }}
      />
    );
  return (
    <Tabs
      testid="ceiling-edge-scope"
      label="Platí pro"
      value={pick.one ? 'one' : 'all'}
      items={[
        ['all', 'Celou hranici'],
        ['one', 'Jen tento úsek'],
      ]}
      on={(v) => openEdge(s, { ...pick, one: v === 'one' })}
    />
  );
}

function noteOf({ pick, sum }: P, runs: readonly EdgeRun[]): string {
  const [run] = runs;
  if (pick.kind === 'edge')
    return `Délka ${metres(lengthOf(runs))}, rozdíl výšek ${mm((run?.top ?? 0) - (run?.bottom ?? 0))} mm. Čelo vznikne samo mezi dvěma výškami, měníte jen jeho tvar.`;
  const what = run?.type.kind.startsWith('curtain') ? 'kaslík' : 'podhled';
  return `Stěna ${wallName(sum, pick)}, délka ${metres(lengthOf(runs))}. Když stěnu posunete, ${what} jde s ní.`;
}

/** Velký řez úsekem, který má tvar celé hranice. */
function BigSection(p: {
  s: Session;
  solved: CeilingSolved;
  runs: readonly EdgeRun[];
  type: CeilingEdgeType;
}) {
  const all = profiledRuns(p.s.model, p.solved).filter((x) => p.runs.includes(x.run));
  const shown = all.find((x) => x.run.type.id === p.type.id) ?? all[0];
  return shown ? <EdgeSection p={shown} structure={p.solved.structure} /> : null;
}

export function EdgePage(p: P) {
  const { s, solved, pick } = p;
  const runs = pickedRuns(s, solved, pick);
  const type = pick.kind === 'edge' && !pick.one ? wholeType(solved.ceiling, pick, runs) : runs[0]?.type;
  const [run] = runs;
  if (!type || !run) return null;
  const wall = pick.kind === 'wall';
  return (
    <>
      <header class="cm-hd">
        <EdgePic kind={type.kind} />
        <div>
          <h2 data-testid="infobox-title">{type.name}</h2>
          <p data-testid="ceiling-edge-place">{placeOf(p)}</p>
        </div>
        <div class="cm-ak">
          <HeadAct
            testid="ceiling-edge-plain"
            label="Vrátit na obyčejné"
            icon="trash"
            run={() => void plainEdge(s, pick)}
          />
          <HeadAct
            testid="ceiling-edge-close"
            label="Celý podhled"
            icon="close"
            run={() => openEdge(s, null)}
          />
        </div>
      </header>
      <div class="cm-in" data-testid="ceiling-edge-page">
        <KindTiles
          title={wall ? 'Ukončení u stěny' : 'Tvar hrany'}
          kinds={wall ? CEILING_WALL_KINDS : CEILING_EDGE_KINDS}
          value={type.kind}
          on={(k) => void setEdge(s, pick, k)}
        />
        {stropOn() && <BigSection s={s} solved={solved} runs={runs} type={type} />}
        <Measures s={s} pick={pick} type={type} />
        <Section title="Platí pro">
          <Scope {...p} runs={runs} />
        </Section>
        <Light s={s} pick={pick} type={type} />
        <OwnProfile s={s} pick={pick} type={type} dz={run.top - run.bottom} />
        <Note>{noteOf(p, runs)}</Note>
      </div>
    </>
  );
}
