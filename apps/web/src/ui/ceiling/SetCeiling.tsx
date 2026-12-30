// Vybraný podhled podle makety (docs/navrh-podhledy, stav #nastaveni): kontroly, úrovně, hrany, skladba, rošt, místnost
// a výměry, na kartě Přidat dlaždice (AddTab.tsx); stránku jedné úrovně dává Levels.tsx, stránku hrany EdgePage.tsx. Všechno čte souhrn z jádra (ceilingSummary).
import {
  ceilingSummary,
  type Ceiling,
  type CeilingSolved,
  type CeilingSummary,
  type CeilingType,
} from '@bim-light/core';
import { openCeilingBudget } from '../../session/ceiling-budget.ts';
import { openEdgeOf, pickedRuns } from '../../session/ceiling-edge.ts';
import { openLevelOf } from '../../session/ceiling-level.ts';
import { savePreset } from '../../session/ceiling-presets.ts';
import { ceilingTab } from '../../session/ceiling-tab.ts';
import { wordsOf } from '../../session/ceiling-words.ts';
import type { Session } from '../../session/session.ts';
import { Act, Section } from '../cabinet-menu/parts.tsx';
import { AddToWhole, TabBar } from './AddTab.tsx';
import { dec, m2, metres, mm, TypeTiles } from './fields.tsx';
import { GridFields } from './GridFields.tsx';
import { EdgePage } from './EdgePage.tsx';
import { Edges, WallEdges } from './EdgeList.tsx';
import { IslandForm } from './IslandForm.tsx';
import { LevelPage, LevelRows } from './Levels.tsx';
import { AtticWholePic, WholePic } from './pics.tsx';
import { AtticAmounts, AtticFields, AtticPaths } from './Attic.tsx';
import { TileGrid } from './TileGrid.tsx';
import { WordsPage } from './WordsPage.tsx';

interface P {
  readonly s: Session;
  readonly c: Ceiling;
  readonly type: CeilingType;
  readonly solved: CeilingSolved;
}
type Q = P & { readonly sum: CeilingSummary };

const update = (s: Session, c: Ceiling, p: Record<string, unknown>) =>
  s.run('ceiling.update', { ceilingIds: [c.id], ...p });

const place = ({ solved }: P) =>
  solved.room ? `${solved.room.number} ${solved.room.name}`.trim() : 'Mimo místnosti';

const Issues = ({ sum }: Q) =>
  sum.issues.length ? (
    <div>
      {sum.issues.map((i) => (
        <p key={i.message} class="vzkaz" data-testid={`ceiling-issue-${i.kind}`}>
          <b>{i.title}.</b> {i.message}
        </p>
      ))}
    </div>
  ) : null;

/** Místnost: vazba na obrys a co podhled do místnosti zapíše. */
function RoomTable({ s, c, sum, ...p }: Q) {
  const r = sum.room;
  return (
    <Section title="Místnost">
      <table class="vym">
        <tbody>
          <tr>
            <td>
              Drží se obrysu<small>{place({ s, c, ...p })}</small>
            </td>
            <td>
              <Act
                testid="ceiling-bound"
                run={() => s.run('ceiling.setOutline', { ceilingId: c.id, bound: !sum.bound })}
              >
                {sum.bound ? 'Ano' : 'Ne'}
              </Act>
            </td>
          </tr>
          {r && (
            <>
              <tr>
                <td>
                  Světlá výška<small>nejmenší, zapíše se do místnosti</small>
                </td>
                <td data-testid="ceiling-room-clear">{`${mm(r.clear)} mm`}</td>
              </tr>
              <tr>
                <td>
                  Pod 2 500 mm<small>dovolena nejvýš polovina</small>
                </td>
                <td data-testid="ceiling-room-low">{`${Math.round(r.lowShare * 100)} %`}</td>
              </tr>
              <tr>
                <td>Objem místnosti</td>
                <td data-testid="ceiling-room-volume">{`${dec(r.volume / 1e9, 1)} m³`}</td>
              </tr>
            </>
          )}
        </tbody>
      </table>
    </Section>
  );
}

const Amounts = ({ s, sum }: Q) => (
  <Section title="Výměry">
    <table class="vym">
      <tbody>
        {sum.attic ? (
          <AtticAmounts a={sum.attic} />
        ) : (
          <tr>
            <td>Podhled</td>
            <td data-testid="ceiling-area">{m2(sum.area)}</td>
          </tr>
        )}
        {sum.faceArea > 0 && (
          <tr>
            <td>Čela a kaslíky</td>
            <td data-testid="ceiling-face-area">{m2(sum.faceArea)}</td>
          </tr>
        )}
        {sum.ledLength > 0 && (
          <tr>
            <td>LED pásek</td>
            <td data-testid="ceiling-led">{metres(sum.ledLength)}</td>
          </tr>
        )}
      </tbody>
    </table>
    <div class="cm-tlac">
      <Act testid="ceiling-open-budget" run={() => openCeilingBudget(s)}>
        Otevřít výpis
      </Act>
    </div>
  </Section>
);

/** Podhled, který je celý jen ostrůvek s LED, má jeho šest mír hned po vybrání. */
function OnlyIsland({ s, c, sum }: Q) {
  const [base, more] = sum.levels;
  if (!base?.island || more) return null;
  return (
    <IslandForm
      z={base.island}
      of={c.id}
      on={(z) => void s.run('ceiling.updateIsland', { ceilingId: c.id, ...z })}
    />
  );
}

/** Podhled v jedné výšce má rastr kazet hned pod skladbou; s víc úrovněmi ho má každá na své stránce. */
function OnlyTiles({ s, c, sum }: Q) {
  const [base, more] = sum.levels;
  return base && !more ? <TileGrid s={s} ceilingId={c.id} l={base} /> : null;
}

const Skin = (q: Q) => (
  <>
    <TypeTiles
      s={q.s}
      title={q.c.attic ? 'Skladba' : 'Skladba celého podhledu'}
      value={q.type.id}
      on={(t) => update(q.s, q.c, { typeId: t.ref })}
    />
    <OnlyTiles {...q} />
  </>
);

/** Karta Nastavit celého podhledu; v podkroví jsou skladba a výměry hned pod mírami (stav #podkrovi). */
const SetWhole = (q: Q) => (
  <div class="cm-in" data-testid="ceiling-whole">
    <Issues {...q} />
    <OnlyIsland {...q} />
    <AtticPaths {...q} />
    <AtticFields {...q} />
    {q.c.attic && <Skin {...q} />}
    {q.c.attic && <Amounts {...q} />}
    <LevelRows {...q} />
    <Edges {...q} />
    <WallEdges {...q} />
    {!q.c.attic && <Skin {...q} />}
    <GridFields s={q.s} type={q.type} />
    <RoomTable {...q} />
    {!q.c.attic && <Amounts {...q} />}
    <div class="cm-tlac">
      <Act testid="ceiling-save-preset" run={() => savePreset(q.s, q.solved)}>
        Uložit jako předlohu
      </Act>
    </div>
  </div>
);

const Head = (p: P) => (
  <header class="cm-hd">
    {p.c.attic ? <AtticWholePic /> : <WholePic />}
    <div>
      <h2 data-testid="infobox-title">{p.c.attic ? 'Podhled v podkroví' : 'Podhled'}</h2>
      <p data-testid="ceiling-place">{p.c.attic ? 'Drží se krokví a kleštin' : place(p)}</p>
    </div>
  </header>
);

const Whole = (q: Q) => (
  <>
    <Head {...q} />
    <TabBar s={q.s} />
    {ceilingTab(q.s) === 'add' ? <AddToWhole {...q} /> : <SetWhole {...q} />}
  </>
);

export function SetCeiling(p: P) {
  const q = { ...p, sum: ceilingSummary(p.s.model, p.solved) };
  const pick = openEdgeOf(p.s, p.c);
  if (pick && pickedRuns(p.s, p.solved, pick).length)
    return <EdgePage s={p.s} solved={p.solved} sum={q.sum} pick={pick} />;
  const levelId = openLevelOf(p.s, p.c);
  if (levelId) return <LevelPage {...q} levelId={levelId} />;
  const words = wordsOf(p.s, p.c);
  if (!words) return <Whole {...q} />;
  return (
    <>
      <Head {...p} />
      <WordsPage s={p.s} p={words} solved={p.solved} sum={q.sum} />
    </>
  );
}
