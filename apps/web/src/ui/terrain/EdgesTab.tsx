// Záložka Hrany (maketa DX3): seznam hran v souboru, druh a odchylka vybrané, kresba s výškami vrcholů, průběh po
// délce a co s koncem bez výšky.
import { unplaced, type Placing, type ResolvedEdge, type Vec2 } from '@bim-light/core';
import { Icon } from '../icons/Icon.tsx';
import { DrawingView } from './DrawingView.tsx';
import type { DrawnLine } from './edge-paint.ts';
import { edgeDetail, isOpen } from './edge-texts.ts';
import { EdgeEnds, EdgeKind, EdgeTolerance, WallHeight } from './EdgeOptions.tsx';
import { EdgeProfile } from './EdgeProfile.tsx';
import { cz, Note } from './parts.tsx';
import type { SurveyWork } from './survey-work.ts';

export function EdgeRows(p: {
  list: readonly ResolvedEdge[];
  picked: string | null;
  pick: (id: string) => void;
}) {
  return (
    <div class="tw-issues tw-edges">
      {p.list.slice(0, 200).map((r) => {
        const on = r.line.id === p.picked;
        return (
          <button
            type="button"
            key={r.line.id}
            class={`tw-issue${on ? ' on' : ''}`}
            aria-pressed={on}
            data-testid="edge-row"
            onClick={() => p.pick(r.line.id)}
          >
            <Icon name="terrain-edge" size={18} />
            <span>
              <b>{r.line.name}</b>
              <small>{edgeDetail(r)}</small>
            </span>
            {isOpen(r) && (
              <em title="Chybí výška">
                <Icon name="tpl-warn" size={16} />
              </em>
            )}
          </button>
        );
      })}
      {p.list.length > 200 && <p class="tw-hint">… a dalších {cz(p.list.length - 200, 0)}</p>}
    </div>
  );
}

function Crossings({ w }: { w: SurveyWork }) {
  const names = new Map(w.edges.map((r) => [r.line.id, r.line.name]));
  const list = w.crossings;
  if (!list.length) return null;
  return (
    <>
      {list.slice(0, 3).map((c) => (
        <Note key={`${c.a}${c.b}${c.at[0]}`} kind="warn" icon="tpl-warn">
          <b data-testid="edge-crossing">
            {names.get(c.a) ?? 'Hrana'} a {names.get(c.b) ?? 'hrana'} se kříží.
          </b>{' '}
          {Math.abs(c.za - c.zb) > 0.02
            ? `V místě křížení mají ${cz(c.za, 2)} a ${cz(c.zb, 2)} m.`
            : `V místě křížení mají obě ${cz(c.za, 2)} m.`}{' '}
          Rozdělil jsem je tam, v kresbě je kroužek.
        </Note>
      ))}
      {list.length > 3 && <p class="tw-hint">… a dalších {cz(list.length - 3, 0)} křížení.</p>}
    </>
  );
}

const drawnOf = (p: Placing, r: ResolvedEdge): DrawnLine => {
  const at = (v: { e: number; n: number }): Vec2 => {
    const [x, y] = unplaced(p, v.e, v.n);
    return { x, y };
  };
  return { r, at: r.vertices.map(at), foot: r.foot.map(at) };
};

export function EdgesTab({ w }: { w: SurveyWork }) {
  const { doc, result, edges } = w;
  if (doc?.format !== 'dxf' || !result) return null;
  const { placing } = result.facts;
  const r = edges.find((x) => x.line.id === w.pickedEdge) ?? edges.find(isOpen) ?? edges[0];
  const set = (c: Parameters<typeof w.changeEdge>[1]) => r && w.changeEdge(r.line.id, c);
  const lines = placing ? edges.map((x) => drawnOf(placing, x)) : [];
  const crossings = placing ? w.crossings.map((c) => unplaced(placing, ...c.at)).map(([x, y]) => ({ x, y })) : []; // prettier-ignore
  return (
    <>
      <div class="tw-left">
        <h5>Hrany v souboru</h5>
        {edges.length ? (
          <EdgeRows list={edges} picked={r?.line.id ?? null} pick={(id) => w.pickEdge(id)} />
        ) : (
          <p class="tw-hint" data-testid="edges-none">
            Žádná čára s aspoň dvěma výškami tu není. Které čáry jsou terénní hrany, přepneš v záložce Body a výšky.
          </p>
        )}
        <p class="tw-hint">V kresbě jsou to ploché čáry. Výšku jim dají body, které na nich leží.</p>
        {r && (
          <>
            <hr />
            <h5>Vybraná hrana je</h5>
            <EdgeKind r={r} set={set} />
            <EdgeTolerance r={r} set={set} />
          </>
        )}
      </div>
      <div class="tw-mid">
        <div class="tw-top edges">
          <DrawingView w={w} d={doc.drawing} r={result} show={{ links: false, edges: true }} edges={{ lines, crossings, picked: r?.line.id ?? null }} />
        </div>
        {r && <EdgeProfile r={r} />}
      </div>
      <div class="tw-right keep">
        <h5>Odkud je výška</h5>
        <Note kind="ok" icon="tpl-ok">
          <b>Plný kroužek: bod geodeta.</b> Leží na čáře, výšku má svou.
        </Note>
        <Note icon="info">
          <b>Prázdný kroužek: dopočteno.</b> Čára mezi dvěma body klesá rovnoměrně.
        </Note>
        <Note kind="bad" icon="tpl-warn">
          <b>Čárkovaně: bez výšky.</b> Za posledním bodem ji nehádám.
        </Note>
        <Crossings w={w} />
        {(result.facts.edgesLeft ?? 0) > 0 && (
          <Note kind="warn" icon="tpl-warn">
            <b>Hran je moc,</b> {cz(result.facts.edgesLeft ?? 0, 0)} zůstalo jen jako podklad. Vypni hladiny, které terén nelámou.
          </Note>
        )}
        {r && (
          <>
            <hr />
            <WallHeight r={r} set={set} />
            <EdgeEnds r={r} set={set} shift={w.shiftZ} />
          </>
        )}
      </div>
    </>
  );
} // prettier-ignore
