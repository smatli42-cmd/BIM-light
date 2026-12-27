// Vybraný podhled podle makety (docs/navrh-podhledy, stav #nastaveni): kontroly, úrovně, hrany, skladba, rošt, místnost
// a výměry; stránku jedné úrovně dává Levels.tsx, stránku hrany EdgePage.tsx. Všechno čte souhrn z jádra (ceilingSummary).
import {
  ceilingSummary,
  type Ceiling,
  type CeilingSolved,
  type CeilingSummary,
  type CeilingType,
} from '@bim-light/core';
import { edgesOn, openEdgeOf, pickedRuns } from '../../session/ceiling-edge.ts';
import { openLevelOf } from '../../session/ceiling-level.ts';
import type { Session } from '../../session/session.ts';
import { Act, Section } from '../cabinet-menu/parts.tsx';
import { dec, m2, metres, mm, TypeTiles } from './fields.tsx';
import { GridFields } from './GridFields.tsx';
import { EdgePage } from './EdgePage.tsx';
import { Edges, WallEdges } from './EdgeList.tsx';
import { AddLevel, LevelPage, LevelRows } from './Levels.tsx';
import { WholePic } from './pics.tsx';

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

const Whole = (q: Q) => (
  <>
    <header class="cm-hd">
      <WholePic />
      <div>
        <h2 data-testid="infobox-title">Podhled</h2>
        <p data-testid="ceiling-place">{place(q)}</p>
      </div>
    </header>
    <div class="cm-in" data-testid="ceiling-whole">
      <Issues {...q} />
      <LevelRows {...q} />
      <AddLevel {...q} />
      <Edges {...q} />
      <WallEdges {...q} />
      <TypeTiles
        s={q.s}
        title="Skladba celého podhledu"
        value={q.type.id}
        on={(t) => update(q.s, q.c, { typeId: t.ref })}
      />
      <GridFields s={q.s} type={q.type} />
      <RoomTable {...q} />
      <Section title="Výměry">
        <table class="vym">
          <tbody>
            <tr>
              <td>Podhled</td>
              <td data-testid="ceiling-area">{m2(q.sum.area)}</td>
            </tr>
            {q.sum.faceArea > 0 && (
              <tr>
                <td>{edgesOn() ? 'Čela a kaslíky' : 'Čela'}</td>
                <td data-testid="ceiling-face-area">{m2(q.sum.faceArea)}</td>
              </tr>
            )}
            {q.sum.ledLength > 0 && (
              <tr>
                <td>LED pásek</td>
                <td data-testid="ceiling-led">{metres(q.sum.ledLength)}</td>
              </tr>
            )}
          </tbody>
        </table>
      </Section>
    </div>
  </>
);

export function SetCeiling(p: P) {
  const q = { ...p, sum: ceilingSummary(p.s.model, p.solved) };
  const pick = openEdgeOf(p.s, p.c);
  if (pick && pickedRuns(p.s, p.solved, pick).length)
    return <EdgePage s={p.s} solved={p.solved} sum={q.sum} pick={pick} />;
  const levelId = openLevelOf(p.s, p.c);
  return levelId ? <LevelPage {...q} levelId={levelId} /> : <Whole {...q} />;
}
