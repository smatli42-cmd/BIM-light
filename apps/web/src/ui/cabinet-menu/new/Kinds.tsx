// Přehled druhů nového nábytku (maketa „Nový kus“): dlaždice záložky, výsledky hledání a stránky s dalšími obrázky –
// židle a křesla, moje atypy (uložené kusy i typy projektu) a předměty.
import type { Cabinet, Model } from '@bim-light/core';
import { atypLibraryOf } from '../../../session/atyp-library.ts';
import { chooseFurniture, furnitureUi } from '../../../session/furniture-library-state.ts';
import { openLibrary } from '../../../session/library-state.ts';
import {
  NEW_TABS,
  PIECES,
  typePiece,
  type NewPage,
  type Piece,
} from '../../../session/new-furniture-pieces.ts';
import { chooseItem, choosePiece, newFurniture } from '../../../session/new-furniture.ts';
import type { Session } from '../../../session/session.ts';
import { FurniturePreview } from '../../library/furniture/FurniturePreview.tsx';
import { Act, Grid, Note, Section, Tile } from '../parts.tsx';
import { plain } from '../search.ts';
import { wholePic } from '../selection.ts';
import { itemGroups, seatKinds, type ItemKind } from './item-groups.ts';
import { ItemPic } from './ItemPic.tsx';

const EMPTY_ATYPS = 'Zatím tu nic není. Kus uložíte v jeho editoru: Nastavit › Uložit do knihovny.';

const PieceTile = ({ s, x, note }: { s: Session; x: Piece; note?: string | undefined }) => (
  <Tile
    testid={`cm-new-${x.id}`}
    name={x.name}
    note={note ?? x.note}
    pic={x.pic ?? x.id}
    run={() => choosePiece(s, x)}
  />
);

const ItemTile = ({ s, x, note }: { s: Session; x: ItemKind; note?: string }) => (
  <Tile
    testid={`cm-new-item-${x.id}`}
    name={x.name.replace('Konferenční', 'Konferen\u00adční')}
    note={note}
    pic={<ItemPic m={s.model} template={x.id} />}
    run={() => chooseItem(s, x.id)}
  />
);

/** Typy skříní projektu jako druhy s obrázkem podle toho, co v nich je. */
export const projectPieces = (m: Model): Piece[] =>
  Object.values(m.cabinetTypes)
    .sort((a, b) => a.name.localeCompare(b.name, 'cs'))
    .map((t) => typePiece(t, wholePic(t.body as Cabinet)));

const atyps = (s: Session) =>
  [...atypLibraryOf(s).entries.values()].sort((a, b) => a.name.localeCompare(b.name, 'cs'));

const AtypTile = ({ s, id, name, note }: { s: Session; id: string; name: string; note?: string }) => {
  const entry = atypLibraryOf(s).entries.get(id);
  return (
    <Tile
      testid={`cm-new-atyp-${id}`}
      name={name}
      note={note}
      pic={<span class="cm-thumb">{entry && <FurniturePreview entry={entry} view="3d" />}</span>}
      run={() => chooseFurniture(s, id)}
    />
  );
};

/** Kolik naposledy použitých atypů panel ukazuje. */
const RECENT_SHOWN = 4;

/** Naposledy použité kusy z Moje atypy: další vložení na jeden klik. */
export function Recent({ s }: { s: Session }) {
  const { entries } = atypLibraryOf(s);
  const list = furnitureUi(s).recent.flatMap((id) => entries.get(id) ?? []);
  if (!list.length) return null;
  return (
    <Section title="Naposledy použité">
      <Grid>
        {list.slice(0, RECENT_SHOWN).map((e) => (
          <AtypTile key={e.id} s={s} id={e.id} name={e.name} />
        ))}
      </Grid>
    </Section>
  );
}

function Atyps({ s }: { s: Session }) {
  const own = atyps(s);
  const types = projectPieces(s.model);
  return (
    <>
      {own.length > 0 && (
        <Section title="Moje atypy">
          <Grid>
            {own.map((e) => (
              <AtypTile key={e.id} s={s} id={e.id} name={e.name} />
            ))}
          </Grid>
        </Section>
      )}
      {types.length > 0 && (
        <Section title="Uložené v projektu">
          <Grid>
            {types.map((x) => (
              <PieceTile key={x.id} s={s} x={x} note="" />
            ))}
          </Grid>
        </Section>
      )}
      {!own.length && !types.length && <Note>{EMPTY_ATYPS}</Note>}
      <Act testid="cm-new-library" full run={() => openLibrary(s, 'furniture')}>
        Otevřít okno Knihovna…
      </Act>
    </>
  );
}

const Items = ({ s }: { s: Session }) => (
  <>
    {itemGroups(s.model).map(([title, kinds]) => (
      <Section key={title} title={title}>
        <Grid>
          {kinds.map((x) => (
            <ItemTile key={x.id} s={s} x={x} />
          ))}
        </Grid>
      </Section>
    ))}
    <Act testid="cm-new-electro" full run={() => s.setTool('electro')}>
      Zásuvky a vypínače (Elektro)…
    </Act>
  </>
);

const Seats = ({ s }: { s: Session }) => (
  <Grid>
    {seatKinds().map((x) => (
      <ItemTile key={x.id} s={s} x={x} />
    ))}
  </Grid>
);

export const NEW_PAGES: Readonly<
  Record<NewPage, { name: string; Body: (p: { s: Session }) => preact.JSX.Element }>
> = {
  zidle: { name: 'Židle a křesla', Body: Seats },
  atypy: { name: 'Moje atypy', Body: Atyps },
  predmety: { name: 'Předměty', Body: Items },
};

/** Sedí všechna slova hledání na začátek některého slova textu? */
function hits(query: string, ...text: string[]): boolean {
  const words = plain(text.join(' ')).split(/\s+/);
  return plain(query)
    .split(/\s+/)
    .filter(Boolean)
    .every((q) => words.some((w) => w.startsWith(q)));
}

const tabName = (x: Piece) => NEW_TABS.find(([id]) => id === x.tab)?.[1] ?? '';

export function Found({ s, query }: { s: Session; query: string }) {
  const kinds = PIECES.filter((x) => hits(query, x.name, x.note ?? '', x.words ?? '', tabName(x)));
  const types = projectPieces(s.model).filter((x) => hits(query, x.name, 'uložený atyp'));
  const own = atyps(s).filter((e) => hits(query, e.name, 'moje atypy'));
  const items = [['Židle a křesla', seatKinds()] as const, ...itemGroups(s.model)].flatMap(([g, xs]) =>
    xs.filter((x) => hits(query, x.name, g)).map((x) => ({ g, x })),
  );
  if (!kinds.length && !types.length && !own.length && !items.length)
    return <Note>Nic takového tu není. Zkuste „skříň“, „lavice“ nebo „police“.</Note>;
  return (
    <Grid>
      {kinds.map((x) => (
        <PieceTile key={x.id} s={s} x={x} note={tabName(x)} />
      ))}
      {types.map((x) => (
        <PieceTile key={x.id} s={s} x={x} note="v projektu" />
      ))}
      {own.map((e) => (
        <AtypTile key={e.id} s={s} id={e.id} name={e.name} note="Moje atypy" />
      ))}
      {items.map(({ g, x }) => (
        <ItemTile key={x.id} s={s} x={x} note={g} />
      ))}
    </Grid>
  );
}

export function Kinds({ s }: { s: Session }) {
  const n = newFurniture(s);
  return (
    <>
      <Grid>
        {PIECES.filter((x) => x.tab === n.tab).map((x) => (
          <PieceTile key={x.id} s={s} x={x} />
        ))}
        {/* Uložené kusy jsou po ruce v každé záložce, ne jen v Sestavách. */}
        {n.tab !== 'sestavy' &&
          PIECES.filter((x) => x.id === 'd_atyp').map((x) => <PieceTile key={x.id} s={s} x={x} />)}
      </Grid>
      <Recent s={s} />
    </>
  );
}
