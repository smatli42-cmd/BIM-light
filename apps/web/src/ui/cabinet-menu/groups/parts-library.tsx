// Díly z AI (maketa menu nábytku 5): knihovna dílů s náhledy a filtrem, klik vezme díl do ruky. U vybraného dílu klik
// díl vymění na stejném místě. Druhá stránka nabízí předměty na desku.
import { itemPickId, partMountOf, pickedItem, templateOf, type Item } from '@bim-light/core';
import { useState } from 'preact/hooks';
import { pickBoard, pickedBoardsOf } from '../../../session/cabinet-board.ts';
import { openMenuPage, pickKindOf } from '../../../session/cabinet-menu.ts';
import { OWN_TEMPLATES_CAT, setFurnitureUi } from '../../../session/furniture-library-state.ts';
import { placeToolOf } from '../../../session/item-place-tool.ts';
import { openLibrary } from '../../../session/library-state.ts';
import type { Session } from '../../../session/session.ts';
import { DilPic } from '../../item-place/DilPic.tsx';
import { FILTERS, partsFor, type PartEntry, type PartKind } from '../../item-place/parts-list.ts';
import { takePart } from '../../item-place/take.ts';
import { menuKind } from '../catalog.ts';
import type { MenuCtx } from '../ctx.ts';
import { Act, Grid, Note, Section, Tile } from '../parts.tsx';

export const library = (s: Session, cat: string | null) => {
  setFurnitureUi(s, { cat });
  openLibrary(s, 'furniture');
};

/** Jiný díl na stejném místě; jeden krok Zpět. */
function swap({ s, c }: MenuCtx, it: Item, template: string) {
  const mark = s.editor.mark();
  const r = s.run('item.place', { template, mount: it.mount, status: it.status });
  if (!r.ok || !s.run('item.delete', { itemIds: [it.id] }).ok) return s.editor.rollback(mark);
  s.editor.squash(mark, 'Vyměnit díl');
  const made = r.created[0] && s.model.items[r.created[0]];
  pickBoard(s, c.id, (made && itemPickId(s.model, made)) ?? null);
}

/** Dlouhé slovo se v úzké dlaždici zalomí mezi slabikami se spojovníkem. */
const soft = (name: string) =>
  name.replace(/\p{L}{10,}/gu, (w) =>
    w.replace(/(?<=\p{L}{4})(?=[^aeiouyáéěíóúůý][aeiouyáéěíóúůý]\p{L})/giu, '\u00ad'),
  );

function use(x: MenuCtx, p: PartEntry) {
  const { s, c } = x;
  // Podnož drží pod deskou stolu sama, ostatní díly ukáže myš.
  if (p.kind === 'podnož')
    return s.run('cabinet.setTable', { cabinetId: c.id, basePart: { template: p.key } });
  const it = pickKindOf(c) === 'dil' && pickedItem(s.model, pickedBoardsOf(c.id)[0]);
  return it ? swap(x, it, p.key) : takePart(s, c, p.key);
}

export function AiParts({ x }: { x: MenuCtx }) {
  const { s, c } = x;
  const kinds = FILTERS[menuKind(c)];
  const [only, setOnly] = useState<PartKind | null>(null);
  const list = partsFor(s.model, menuKind(c)).filter((p) => !only || p.kind === only);
  const pill = (v: PartKind | null, name: string) => (
    <Act key={name} testid={`cm-dily-${name}`} on={only === v} run={() => setOnly(v)}>
      {name}
    </Act>
  );
  return (
    <>
      <div class="cm-tlac male" role="group" aria-label="Druh dílu">
        {pill(null, 'vše')}
        {kinds.map((k) => pill(k, k))}
      </div>
      <Grid>
        {list.map((p) => (
          <Tile
            key={p.key}
            testid={`cm-dil-${p.key}`}
            name={soft(p.name)}
            note={p.own ? `${p.kind}, vlastní` : p.kind}
            pic={p.pic ?? <DilPic m={s.model} id={p.key} />}
            on={placeToolOf(c.id)?.tile === `dil:${p.key}`}
            run={() => void use(x, p)}
          />
        ))}
        <Tile
          testid="cm-ai-new"
          name="Nechat AI vymode\u00adlovat…"
          pic="ai"
          run={() => openMenuPage(s, c, 'novyDil', 'pridat')}
        />
      </Grid>
      <Note>
        {pickKindOf(c) === 'dil'
          ? 'Klikněte na díl, který má být na místě vybraného.'
          : 'Klikněte na díl a ukažte místo. Přichytí se na osu, hranu a roh plochy.'}
      </Note>
      <div class="cm-tlac">
        <Act testid="cm-ai-library" run={() => library(s, OWN_TEMPLATES_CAT)}>
          Spravovat díly…
        </Act>
      </div>
    </>
  );
}

/** Předměty programu, které patří na desku nebo pod ni. */
const BUILT_IN = [
  ...(['printer', 'microwave', 'coffeeMachine', 'grommet', 'powerBlock'] as const),
  ...(['deskDrawer', 'cableTray', 'sink', 'washbasinTop'] as const),
];

export function Objects({ x }: { x: MenuCtx }) {
  const { s, c } = x;
  const own = Object.values(s.model.itemTemplates).filter((t) => !partMountOf(t));
  const tile = (key: string, name: string) => (
    <Tile
      key={key}
      testid={`cm-predmet-${key}`}
      name={name}
      pic={<DilPic m={s.model} id={key} />}
      on={placeToolOf(c.id)?.tile === `dil:${key}`}
      run={() => takePart(s, c, key)}
    />
  );
  return (
    <>
      <Note>Klikněte na předmět a ukažte místo na desce.</Note>
      {own.length > 0 && (
        <Section title="Vlastní">
          <Grid>{own.map((t) => tile(t.id, t.name))}</Grid>
        </Section>
      )}
      <Section title="Z programu">
        <Grid>{BUILT_IN.map((t) => tile(t, templateOf(t).name))}</Grid>
      </Section>
    </>
  );
}
