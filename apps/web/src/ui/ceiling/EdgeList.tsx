// Seznam hran podhledu v panelu (maketa, stav #nastaveni): hrany mezi výškami s délkou a ukončení u stěn. Klik otevře
// stránku hrany (session/ceiling-edge.ts); bez přepínače `podhledy-hrany` jsou řádky jen údaj.
import type { AnyEdgeKind, Ceiling, CeilingSummary } from '@bim-light/core';
import { edgesOn, openEdge, rowPick } from '../../session/ceiling-edge.ts';
import type { Session } from '../../session/session.ts';
import { Glyph, Note, Section } from '../cabinet-menu/parts.tsx';
import { EdgePic } from './edge-pics.tsx';
import { metres } from './fields.tsx';

interface Q {
  readonly s: Session;
  readonly c: Ceiling;
  readonly sum: CeilingSummary;
}

function Row(p: { testid: string; kind: AnyEdgeKind; name: string; note: string; run: () => void }) {
  const text = (
    <>
      <EdgePic kind={p.kind} />
      <span>
        <b>{p.name}</b>
        <small>{p.note}</small>
      </span>
    </>
  );
  if (!edgesOn())
    return (
      <div class="cm-rad cl-hrana" data-testid={p.testid}>
        {text}
      </div>
    );
  return (
    <button type="button" class="cp-b cm-rad" data-testid={p.testid} onClick={p.run}>
      {text}
      <Glyph d="next" />
    </button>
  );
}

/** Hrany mezi výškami vzniknou samy, tady je jejich tvar a délka. */
export const Edges = ({ s, c, sum }: Q) => (
  <Section title="Hrany">
    {sum.edges.map((e) => (
      <Row
        key={`${e.pair.join('|')}|${e.height}|${e.type.id}`}
        testid="ceiling-edge"
        kind={e.type.kind}
        name={e.type.name}
        note={`${e.upper ? `${e.lower.name} / ${e.upper.name}` : 'volný okraj'}, ${metres(e.length)}`}
        run={() => openEdge(s, rowPick(c, e))}
      />
    ))}
    {!sum.edges.length && <Note>Podhled má jednu výšku, žádné čelo tu není.</Note>}
  </Section>
);

export const WallEdges = ({ s, c, sum }: Q) =>
  sum.wallEdges.length && edgesOn() ? (
    <Section title="U stěny">
      {sum.wallEdges.map((e) => (
        <Row
          key={`${e.wallId}|${e.side}`}
          testid="ceiling-wall-edge"
          kind={e.type.kind}
          name={e.type.name}
          note={`stěna ${e.facing}${e.windows ? ', okna' : ''}, ${metres(e.length)}`}
          run={() =>
            openEdge(s, {
              ceilingId: c.id,
              kind: 'wall',
              wallId: e.wallId,
              side: e.side,
              all: c.wallEdges?.length === 1 && c.wallEdges[0]?.wallId === null,
            })
          }
        />
      ))}
    </Section>
  ) : null;
