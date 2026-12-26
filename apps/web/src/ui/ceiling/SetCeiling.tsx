// Vybraný podhled podle makety (docs/navrh-podhledy, stav #nastaveni): kontroly, úrovně, hrany, skladba, rošt, místnost
// a výměry; stránka úrovně Základní má výšku a skladbu. Všechno čte souhrn z jádra (ceilingSummary).
import {
  ceilingSummary,
  type Ceiling,
  type CeilingHeight,
  type CeilingSolved,
  type CeilingSummary,
  type CeilingType,
} from '@bim-light/core';
import { deleteCeilings, levelOpen, openLevel } from '../../session/ceiling-state.ts';
import type { Session } from '../../session/session.ts';
import { Act, Glyph, Note, Section } from '../cabinet-menu/parts.tsx';
import { dec, HeightFields, m2, mm, TypeTiles } from './fields.tsx';
import { GridFields } from './GridFields.tsx';
import { FlatPic, WholePic } from './pics.tsx';

interface P {
  readonly s: Session;
  readonly c: Ceiling;
  readonly type: CeilingType;
  readonly solved: CeilingSolved;
}
type Q = P & { readonly sum: CeilingSummary };

export const heightParams = (h: CeilingHeight) =>
  h.from === 'slab' ? { drop: h.value } : { clearHeight: h.value };

const update = (s: Session, c: Ceiling, p: Record<string, unknown>) =>
  s.run('ceiling.update', { ceilingIds: [c.id], ...p });

const place = ({ solved }: P) =>
  solved.room ? `${solved.room.number} ${solved.room.name}`.trim() : 'Mimo místnosti';

const Issues = ({ sum }: Q) =>
  sum.issues.length ? (
    <div>
      {sum.issues.map((i) => (
        <p key={i.kind} class="vzkaz" data-testid={`ceiling-issue-${i.kind}`}>
          <b>{i.title}.</b> {i.message}
        </p>
      ))}
    </div>
  ) : null;

const Levels = ({ s, c, type, sum }: Q) => (
  <Section title="Úrovně">
    <button
      type="button"
      class="cp-b cm-rad"
      data-testid="ceiling-level-base"
      onClick={() => openLevel(s, c.id)}
    >
      <FlatPic />
      <span>
        <b>Základní</b>
        <small>{`${sum.level}, ${type.name}, ${m2(sum.area)}`}</small>
      </span>
      <Glyph d="next" />
    </button>
  </Section>
);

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
      <Levels {...q} />
      <Section title="Hrany">
        <Note>Podhled má jednu výšku, žádné čelo tu není.</Note>
      </Section>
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
          </tbody>
        </table>
      </Section>
    </div>
  </>
);

const HeadAct = (p: { testid: string; label: string; icon: 'trash' | 'close'; run: () => void }) => (
  <button
    type="button"
    class="cp-b cm-x"
    data-testid={p.testid}
    aria-label={p.label}
    title={p.label}
    onClick={p.run}
  >
    <Glyph d={p.icon} />
  </button>
);

const Level = ({ s, c, type, sum }: Q) => (
  <>
    <header class="cm-hd">
      <FlatPic />
      <div>
        <h2 data-testid="infobox-title">Základní</h2>
        <p data-testid="ceiling-level">{`Úroveň podhledu, ${sum.level}`}</p>
      </div>
      <div class="cm-ak">
        <HeadAct testid="ceiling-delete" label="Smazat" icon="trash" run={() => deleteCeilings(s, [c.id])} />
        <HeadAct
          testid="ceiling-level-close"
          label="Celý podhled"
          icon="close"
          run={() => openLevel(s, null)}
        />
      </div>
    </header>
    <div class="cm-in" data-testid="ceiling-level-page">
      <HeightFields
        clear={sum.clearHeight}
        drop={sum.drop}
        of={c.id}
        on={(h) => update(s, c, heightParams(h))}
      />
      <TypeTiles s={s} title="Skladba" value={type.id} on={(t) => update(s, c, { typeId: t.ref })} />
      <Note>{`Plocha ${m2(sum.area)}.`}</Note>
    </div>
  </>
);

export function SetCeiling(p: P) {
  const q = { ...p, sum: ceilingSummary(p.s.model, p.solved) };
  return levelOpen(p.s, p.c.id) ? <Level {...q} /> : <Whole {...q} />;
}
