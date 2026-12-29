// Úrovně podhledu v panelu (docs/navrh-podhledy, stavy #nastaveni a #uroven): seznam úrovní, dlaždice pro přidání další
// a stránka jedné úrovně s poloměrem rohů a tvarem hran dokola. Čísla dává souhrn z jádra, změny jdou příkazy ceiling.*Level.
import {
  CEILING_EDGE_KINDS,
  solvedCeiling,
  tablesUnder,
  type Ceiling,
  type CeilingHeight,
  type CeilingSummary,
  type LevelSide,
  type LevelSummary,
  type AnyEdgeKind,
} from '@bim-light/core';
import { addingLevel, pickLevelTile, type LevelTile } from '../../interaction/tools/select/level-add.ts';
import { rowPick } from '../../session/ceiling-edge.ts';
import { deleteLevel, openLevel } from '../../session/ceiling-level.ts';
import { ceilingTab } from '../../session/ceiling-tab.ts';
import { openWords, wordsOn } from '../../session/ceiling-words.ts';
import type { Session } from '../../session/session.ts';
import { Num } from '../cabinet-panel/fields.tsx';
import { Act, Glyph, Grid, Note, Section, Tile } from '../cabinet-menu/parts.tsx';
import { TabBar } from './AddTab.tsx';
import { Measures } from './EdgeFields.tsx';
import { KindTiles } from './EdgePage.tsx';
import { HeadAct, HeightFields, m2, TypeTiles } from './fields.tsx';
import { AddFixture } from './FixtureTiles.tsx';
import { IslandForm } from './IslandForm.tsx';
import { LedIslandPic, LevelPic, WordsPic } from './pics.tsx';
import { TileGrid } from './TileGrid.tsx';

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
export const AddLevel = ({ s, c, title }: Q & { title: string }) => (
  <Section title={title}>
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
      {wordsOn() && (
        <Tile
          testid="ceiling-add-words"
          name="Popsat slovy"
          note="navrhne AI"
          pic={<WordsPic />}
          run={() => openWords(s, c.id)}
        />
      )}
    </Grid>
  </Section>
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
  // Ostrůvek s LED má šířku a hloubku u svého řezu.
  const sizes = !l.island && (
    <Section title="Rozměry">
      <div class="cp-row2">
        {field('Šířka', 'width', width)}
        {field('Hloubka', 'depth', depth)}
      </div>
    </Section>
  );
  if (!gaps) return <>{sizes}</>;
  const solved = solvedCeiling(s.model, c.id);
  const move = (to: string) => void s.run('ceiling.moveLevel', { ceilingId: c.id, levelId: l.id, to });
  return (
    <>
      {sizes}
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

/** Poloměr rohů úrovně; u základní úrovně rohů vlastního obrysu podhledu. */
function Radius({ l, set }: L) {
  if (l.radius === undefined || !l.radiusMax) return null;
  return (
    <Section title="Rohy">
      <div class="cp-row2">
        <Num
          label="Poloměr rohu"
          testid="ceiling-level-radius"
          value={Math.round(l.radius)}
          unit="mm"
          of={l.id}
          on={(radius) => set({ radius })}
        />
      </div>
    </Section>
  );
}

/** Tvar všech hran kolem úrovně najednou a hned pod ním jejich míry. */
function Around({ s, c, sum, l }: L) {
  const edges = sum.edges.filter((e) => e.pair.includes(l.id));
  const [first] = edges;
  if (!first) return null;
  const same = edges.every((e) => e.type.kind === first.type.kind);
  const one = edges.every((e) => e.type.id === first.type.id);
  return (
    <>
      <KindTiles
        title="Hrana dokola"
        kinds={CEILING_EDGE_KINDS}
        value={same ? first.type.kind : null}
        on={(edge: AnyEdgeKind) => void s.run('ceiling.setEdge', { ceilingId: c.id, a: l.id, edge })}
      />
      {one && !l.island && (
        <Measures s={s} pick={rowPick(c, first)} type={first.type} around={l.id} title="Míry hrany" />
      )}
    </>
  );
}

/** Karta Přidat u otevřené úrovně: tvar celé hrany kolem ní a další úroveň. */
const AddToLevel = (p: L) => (
  <div class="cm-in" data-testid="ceiling-level-add">
    <Around {...p} />
    <AddFixture s={p.s} c={p.c} />
    <AddLevel {...p} title="Další úroveň" />
  </div>
);

/** Karta Nastavit: míry, poloha a skladba úrovně. */
const SetLevel = (p: L) => {
  const { s, l, set } = p;
  return (
    <div class="cm-in" data-testid="ceiling-level-page">
      {l.island && (
        <IslandForm
          z={l.island}
          of={l.id}
          on={(z) => void s.run('ceiling.updateIsland', { ceilingId: p.c.id, levelId: l.id, ...z })}
        />
      )}
      <HeightFields clear={l.clearHeight} drop={l.drop} of={l.id} on={(h) => set(heightParams(h))} />
      <Size {...p} />
      {!l.island && <Radius {...p} />}
      <Around {...p} />
      <TypeTiles s={s} title="Skladba" value={l.type.id} on={(t) => set({ typeId: t.ref })} />
      <TileGrid s={s} ceilingId={p.c.id} l={l} />
      <Note>{`Plocha ${m2(l.area)}.`}</Note>
    </div>
  );
};

/** Stránka jedné úrovně; základní, která drží obrys místnosti, má jen výšku a skladbu. */
export function LevelPage({ s, c, sum, levelId }: Q & { levelId: string }) {
  const l = sum.levels.find((x) => x.id === levelId);
  if (!l) return null;
  const page = { ceilingId: c.id, levelId };
  const set = (p: Record<string, unknown>) => void s.run('ceiling.updateLevel', { ...page, ...p });
  const q = { s, c, sum, l, set };
  return (
    <>
      <header class="cm-hd">
        {l.island ? <LedIslandPic /> : <LevelPic kind={l.kind} />}
        <div>
          <h2 data-testid="infobox-title">{l.island ? 'Ostrůvek s LED' : l.name}</h2>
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
      <TabBar s={s} />
      {ceilingTab(s) === 'add' ? <AddToLevel {...q} /> : <SetLevel {...q} />}
    </>
  );
}
