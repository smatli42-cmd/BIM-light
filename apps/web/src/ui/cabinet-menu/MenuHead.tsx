// Hlava panelu nábytku (maketa 1.1–1.3): obrázek a název kusu nebo vybrané věci, drobeček zpět na celý kus, koš a
// zrušení výběru; pod ní záložky Přidat / Nastavit, hledání a karta zapnutého nástroje.
import { MAX_SEVERAL, pickedItem, shownName, sourceKey, type Cabinet } from '@bim-light/core';
import { DilPic } from '../item-place/DilPic.tsx';
import { pickBoard, pickedBoardsOf } from '../../session/cabinet-board.ts';
import { insideToolOf, setSeveral } from '../../session/cabinet-inside-tool.ts';
import { menuOf, pickKindOf, setMenuQuery, setMenuTab, type PickKind } from '../../session/cabinet-menu.ts';
import { selectEditorTool } from '../../session/cabinet-tools.ts';
import { remove } from '../cabinet-editor/editor-actions.ts';
import { toolCard } from './hints.ts';
import { Glyph, Stepper, Tabs } from './parts.tsx';
import { Pic } from './Pic.tsx';
import { picOfPick, pickName, wholePic } from './selection.ts';
import type { Ctx } from './targets.ts';

export const IconAct = (p: { testid: string; label: string; icon: 'trash' | 'close'; run: () => void }) => (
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

/** Zruší výběr: panel zase nabízí celý kus. */
export const dropPick = ({ s, c }: Ctx) => pickBoard(s, c.id, null);

/** Vybraný díl svou vlastní kresbou. */
function PickedPart({ x: { s, c } }: { x: Ctx }) {
  const it = pickedItem(s.model, pickedBoardsOf(c.id)[0]);
  const type = it && s.model.itemTypes[it.typeId];
  return <span class="cm-pic">{type && <DilPic m={s.model} id={sourceKey(type.source)} />}</span>;
}

/** Nožky dává pravidlo soklu a vlastní podnož druh podnože – koš by nic neudělal. */
const deletable = (c: Cabinet, k: PickKind) =>
  k !== 'nozka' && !(k === 'podnozS' && c.table?.base === 'custom');

export function Title({ x }: { x: Ctx }) {
  const { s, c } = x;
  const kind = pickKindOf(c);
  const name = shownName(s.model, c) || c.mark;
  const title = kind ? pickName(s.model, c, kind) : name;
  return (
    <header class="cm-hd cm-hd1">
      {kind === 'dil' ? (
        <PickedPart x={x} />
      ) : (
        <Pic name={kind ? picOfPick(s.model, c, kind) : wholePic(c)} plain={!kind} />
      )}
      <div>
        {kind && (
          <button
            type="button"
            class="cp-b cm-drob"
            data-testid="cm-crumb"
            title={name}
            onClick={() => dropPick(x)}
          >
            <Glyph d="back" />
            <span>{name}</span>
          </button>
        )}
        <h2 data-testid="cm-title" title={title}>
          {title}
        </h2>
        {!kind && <p data-testid="cm-mark">{c.mark}</p>}
      </div>
      {kind && (
        <div class="cm-ak">
          {deletable(c, kind) && (
            <IconAct
              testid="cm-delete"
              icon="trash"
              label={kind === 'prihradka' ? 'Vyprázdnit přihrádku' : 'Smazat'}
              run={() => remove(s, c)}
            />
          )}
          <IconAct testid="cm-unpick" icon="close" label="Zrušit výběr" run={() => dropPick(x)} />
        </div>
      )}
    </header>
  );
}

const TABS = [
  ['pridat', 'Přidat'],
  ['nastavit', 'Nastavit'],
] as const;
const DIRS = [
  ['cols', 'Příčky'],
  ['rows', 'Police'],
] as const;

export const MenuTabs = ({ x: { s, c } }: { x: Ctx }) => (
  <Tabs
    testid="cm-tab"
    label="Co panel ukazuje"
    value={menuOf(c).tab}
    items={TABS}
    on={(t) => setMenuTab(s, c, t)}
  />
);

/** Hledání jen nad přehledem skupin. */
export function Search({ x: { s, c } }: { x: Ctx }) {
  const m = menuOf(c);
  if (m.tab !== 'pridat' || m.page || pickKindOf(c)) return null;
  return (
    <div class="cm-najdi">
      <Glyph d="find" />
      <input
        data-testid="cm-search"
        placeholder="Najít funkci"
        aria-label="Najít funkci"
        autocomplete="off"
        value={m.query}
        onInput={(e) => setMenuQuery(s, c, e.currentTarget.value)}
      />
    </div>
  );
}

/** Zapnutý nástroj: jméno, co dělá klik, u Víc naráz počet a směr, křížek ho ukončí. */
export function ToolStrip({ x: { s, c } }: { x: Ctx }) {
  const card = toolCard(c);
  if (!card) return null;
  const t = insideToolOf(c.id);
  return (
    <div class="cm-ukaz" role="status" data-testid="cm-tool">
      <span>
        <b>{card.name}</b>
        <br />
        {card.hint}
      </span>
      <IconAct
        testid="cm-tool-stop"
        icon="close"
        label="Ukončit nástroj"
        run={() => selectEditorTool(s, c.id)}
      />
      {t?.kind === 'several' && (
        <div class="cm-vice">
          <Stepper
            label="Počet"
            testid="cm-several"
            value={t.count}
            min={1}
            max={MAX_SEVERAL}
            on={(count) => setSeveral(s, { count })}
          />
          <Tabs
            testid="cm-dir"
            label="Směr"
            value={t.dir}
            items={DIRS}
            on={(dir) => setSeveral(s, { dir })}
          />
        </div>
      )}
    </div>
  );
}
