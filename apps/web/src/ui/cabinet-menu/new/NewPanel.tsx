// Přehled „Nový kus nábytku“ vedle půdorysu podle schválené makety (docs/maketa-menu-nabytku.md 1.7): hlava, záložky
// druhů a hledání; vybraný druh má nahoře kartu nástroje, šipku zpět, náhled a míry. Stejnou podobu mají i nástroje
// Předmět a Moje atypy, které se z přehledu spouštějí.
import { atypPlacing } from '../../../session/atyp-library.ts';
import { itemDefaults } from '../../../session/item-defaults.ts';
import { NEW_TABS, type NewPage } from '../../../session/new-furniture-pieces.ts';
import { backToKinds, newFurniture, pieceOf, setNewFurniture } from '../../../session/new-furniture.ts';
import type { Session } from '../../../session/session.ts';
import { sourceOf, templateFor } from '@bim-light/core';
import { useAtypLibrary } from '../../atyp-library/use-library.ts';
import { Glyph, Tabs } from '../parts.tsx';
import { Pic } from '../Pic.tsx';
import { AtypDetail, ItemDetail, PieceDetail } from './Detail.tsx';
import { SEATS } from './item-groups.ts';
import { Found, Kinds, NEW_PAGES } from './Kinds.tsx';
import '../../../styles/cabinet-panel.css';
import '../../../styles/cabinet-fields.css';
import '../../../styles/cabinet-menu.css';
import '../../../styles/cabinet-menu-parts.css';
import '../../../styles/cabinet-menu-new.css';

/** Ukazuje se přehled místo info boxu? */
export const newPanelOn = (s: Session): boolean => ['newFurniture', 'item', 'atyp'].includes(s.tool.id);

interface Armed {
  readonly name: string;
  /** Stránka, na kterou se šipka vrací; null = přehled druhů. */
  readonly page: NewPage | null;
  readonly body: preact.JSX.Element | null;
}

/** Co drží nástroj pod kurzorem; null = vybírá se druh. */
function armed(s: Session): Armed | null {
  if (s.tool.id === 'atyp')
    return { name: atypPlacing(s)?.name ?? 'Moje atypy', page: 'atypy', body: <AtypDetail s={s} /> };
  if (s.tool.id === 'item') {
    const { template } = itemDefaults(s);
    const source = sourceOf(s.model, template);
    const name = source ? templateFor(s.model, source).name : 'Předmět';
    const page = SEATS.includes(template) ? 'zidle' : 'predmety';
    return { name, page, body: <ItemDetail s={s} /> };
  }
  const x = pieceOf(s);
  return x && { name: x.name, page: newFurniture(s).page, body: <PieceDetail s={s} x={x} /> };
}

const Head = () => (
  <header class="cm-hd">
    <Pic name="d_atyp" />
    <div>
      <h2 data-testid="cm-title">Nový kus nábytku</h2>
      <p>vyberte druh</p>
    </div>
  </header>
);

function Card({ name, stop }: { name: string; stop: () => void }) {
  return (
    <div class="cm-ukaz" role="status" data-testid="cm-tool">
      <span>
        <b>{name}</b>
        <br />
        Klikněte v půdorysu.
      </span>
      <button
        type="button"
        class="cp-b cm-x"
        data-testid="cm-tool-stop"
        aria-label="Ukončit nástroj"
        title="Ukončit nástroj"
        onClick={stop}
      >
        <Glyph d="close" />
      </button>
    </div>
  );
}

const Back = ({ name, run }: { name: string; run: () => void }) => (
  <button type="button" class="cp-b cm-zpet" data-testid="cm-back" onClick={run}>
    <Glyph d="back" />
    {name}
  </button>
);

function Search({ s }: { s: Session }) {
  return (
    <div class="cm-najdi">
      <Glyph d="find" />
      <input
        data-testid="cm-new-search"
        placeholder="Najít nábytek"
        aria-label="Najít nábytek"
        autocomplete="off"
        value={newFurniture(s).query}
        onInput={(e) => setNewFurniture(s, { query: e.currentTarget.value })}
      />
    </div>
  );
}

/** Přehled: záložky a hledání, nebo otevřená stránka. */
function Choose({ s }: { s: Session }) {
  const { page, query, tab } = newFurniture(s);
  if (page) {
    const { name, Body } = NEW_PAGES[page];
    return (
      <div class="cm-in" key={page} data-testid="cm-page">
        <Back name={name} run={() => setNewFurniture(s, { page: null })} />
        <Body s={s} />
      </div>
    );
  }
  return (
    <>
      <Tabs
        testid="cm-new-tab"
        label="Druh nábytku"
        value={tab}
        items={NEW_TABS}
        on={(t) => setNewFurniture(s, { tab: t, query: '' })}
      />
      <Search s={s} />
      <div class="cm-in" key={query ? 'hledat' : tab} data-testid="cm-page">
        {query.trim() ? <Found s={s} query={query} /> : <Kinds s={s} />}
      </div>
    </>
  );
}

export function NewPanel({ s }: { s: Session }) {
  useAtypLibrary(s);
  const a = armed(s);
  const back = () => {
    setNewFurniture(s, { page: a?.page ?? null });
    backToKinds(s);
  };
  return (
    <aside class="infobox panel cab-editor-props cab-r7-panel" data-testid="infobox">
      <div class="cm cp cm-novy" data-testid="cabinet-new-menu">
        <Head />
        {a ? (
          <>
            <Card name={a.name} stop={() => s.setTool('select')} />
            {/* Jiná šablona předmětu nechá rozbalené volby být. */}
            <div class="cm-in" key={`a/${s.tool.id === 'item' ? 'predmet' : a.name}`} data-testid="cm-page">
              <Back name={a.page ? NEW_PAGES[a.page].name : 'Druhy nábytku'} run={back} />
              {a.body}
            </div>
          </>
        ) : (
          <Choose s={s} />
        )}
      </div>
    </aside>
  );
}
