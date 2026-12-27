// Úrovně podhledu v panelu (docs/navrh-podhledy, stavy #nastaveni a #uroven): seznam úrovní, dlaždice pro přidání další,
// hrany mezi výškami a stránka jedné úrovně. Čísla dává souhrn z jádra, změny jdou příkazy ceiling.*Level.
import {
  solvedCeiling,
  tablesUnder,
  type Ceiling,
  type CeilingHeight,
  type CeilingSummary,
  type LevelSide,
  type LevelSummary,
} from '@bim-light/core';
import { addingLevel, pickLevelTile, type LevelTile } from '../../interaction/tools/select/level-add.ts';
import { deleteLevel, openLevel } from '../../session/ceiling-level.ts';
import type { Session } from '../../session/session.ts';
import { Num } from '../cabinet-panel/fields.tsx';
import { Act, Glyph, Grid, Note, Section, Tile } from '../cabinet-menu/parts.tsx';
import { dec, HeightFields, m2, TypeTiles } from './fields.tsx';
import { EdgePic, LevelPic } from './pics.tsx';

interface Q {
  readonly s: Session;
  readonly c: Ceiling;
  readonly sum: CeilingSummary;
}

export const heightParams = (h: CeilingHeight) =>
  h.from === 'slab' ? { drop: h.value } : { clearHeight: h.value };

export const LevelRows = ({ s, c, sum }: Q) => (
  <Section title="Úrovně">
    {sum.levels.map((l) => (
      <button
        key={l.id}
        type="button"
        class="cp-b cm-rad"
        data-testid={`ceiling-level-${l.id}`}
        onClick={() => openLevel(s, c.id, l.id)}
      >
        <LevelPic kind={l.kind} />
        <span>
          <b>{l.name}</b>
          <small>{`${l.level}, ${l.type.name}, ${m2(l.area)}`}</small>
        </span>
        <Glyph d="next" />
      </button>
    ))}
  </Section>
);

const TILES: readonly (readonly [LevelTile, string, string])[] = [
  ['band', 'Pás po obvodu', 'u stěn níž'],
  ['drop', 'Sníženina', 'část u stěny'],
  ['island', 'Ostrůvek', 'uvnitř plochy'],
  ['raise', 'Zvýšený střed', 'střed výš'],
  ['outline', 'Vlastní obrys', 'kreslí se'],
];

/** Přidat úroveň: pás hned, ostatní klikem nebo tahem v půdorysu. */
export const AddLevel = ({ s, c }: Q) => (
  <Section title="Přidat úroveň">
    <Grid>
      {TILES.map(([tile, name, note]) => (
        <Tile
          key={tile}
          testid={`ceiling-add-${tile}`}
          name={name}
          note={note}
          pic={<LevelPic kind={tile} />}
          on={addingLevel(s) === tile}
          run={() => pickLevelTile(s, c.id, tile)}
        />
      ))}
    </Grid>
  </Section>
);

/** Hrany mezi výškami: vzniknou samy, tady je jejich délka. */
export const Edges = ({ sum }: Q) => (
  <Section title="Hrany">
    {sum.edges.length ? (
      sum.edges.map((e) => (
        <div
          key={`${e.lower.id}|${e.upper?.id}|${e.height}`}
          class="cm-rad cl-hrana"
          data-testid="ceiling-edge"
        >
          <EdgePic />
          <span>
            <b>Rovné čelo</b>
            <small>{`${e.upper ? `${e.lower.name} / ${e.upper.name}` : 'volný okraj'}, ${dec(e.length / 1000, 2)} m`}</small>
          </span>
        </div>
      ))
    ) : (
      <Note>Podhled má jednu výšku, žádné čelo tu není.</Note>
    )}
  </Section>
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

type L = Q & { readonly l: LevelSummary; readonly set: (p: Record<string, unknown>) => void };

const SIDES: readonly (readonly [LevelSide, string])[] = [
  ['left', 'Zleva'],
  ['right', 'Zprava'],
  ['top', 'Shora'],
  ['bottom', 'Zdola'],
];

/** Rozměry a poloha: pás má jen šířku, vlastní tvar i odstupy od stěn a zarovnání. */
function Size({ s, c, l, set }: L) {
  const field = (label: string, key: string, value: number, unit = 'mm') => (
    <Num
      key={key}
      label={label}
      testid={`ceiling-level-${key}`}
      value={Math.round(value)}
      unit={unit}
      of={l.id}
      on={(v) => set({ [key]: v })}
    />
  );
  if (l.band !== undefined)
    return (
      <Section title="Rozměry">
        <div class="cp-row2">{field('Šířka pásu', 'width', l.band)}</div>
      </Section>
    );
  if (!l.box) return null;
  const { width, depth, gaps } = l.box;
  const solved = solvedCeiling(s.model, c.id);
  const move = (to: string) => void s.run('ceiling.moveLevel', { ceilingId: c.id, levelId: l.id, to });
  return (
    <>
      <Section title="Rozměry">
        <div class="cp-row2">
          {field('Šířka', 'width', width)}
          {field('Hloubka', 'depth', depth)}
        </div>
      </Section>
      <Section title="Od stěn">
        <div class="cp-row4">{SIDES.map(([k, name]) => field(name, k, gaps[k], ''))}</div>
      </Section>
      <div class="cm-tlac">
        <Act testid="ceiling-level-axis" run={() => move('roomAxis')}>
          Na osu místnosti
        </Act>
        {solved && tablesUnder(s.model, solved).length > 0 && (
          <Act testid="ceiling-level-table" run={() => move('table')}>
            Podle stolu
          </Act>
        )}
      </div>
    </>
  );
}

/** Stránka jedné úrovně; základní má jen výšku a skladbu. */
export function LevelPage({ s, c, sum, levelId }: Q & { levelId: string }) {
  const l = sum.levels.find((x) => x.id === levelId);
  if (!l) return null;
  const page = { ceilingId: c.id, levelId };
  const set = (p: Record<string, unknown>) => void s.run('ceiling.updateLevel', { ...page, ...p });
  return (
    <>
      <header class="cm-hd">
        <LevelPic kind={l.kind} />
        <div>
          <h2 data-testid="infobox-title">{l.name}</h2>
          <p data-testid="ceiling-level">{`Úroveň podhledu, ${l.level}`}</p>
        </div>
        <div class="cm-ak">
          <HeadAct testid="ceiling-delete" label="Smazat" icon="trash" run={() => deleteLevel(s, page)} />
          <HeadAct
            testid="ceiling-level-close"
            label="Celý podhled"
            icon="close"
            run={() => openLevel(s, c.id, null)}
          />
        </div>
      </header>
      <div class="cm-in" data-testid="ceiling-level-page">
        <HeightFields clear={l.clearHeight} drop={l.drop} of={l.id} on={(h) => set(heightParams(h))} />
        <Size s={s} c={c} sum={sum} l={l} set={set} />
        <TypeTiles s={s} title="Skladba" value={l.type.id} on={(t) => set({ typeId: t.ref })} />
        <Note>{`Plocha ${m2(l.area)}.`}</Note>
      </div>
    </>
  );
}
