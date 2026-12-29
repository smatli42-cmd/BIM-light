// Vybraný druh nového nábytku (maketa „Nový kus“, druhý krok): velký náhled a míry, které jdou změnit před vložením.
// Prázdný korpus má i desky, sokl a záda z dosavadního úvodního formuláře, nástěnné kusy výšku nad podlahou.
import { fullParams, sourceOf, templateFor } from '@bim-light/core';
import { atypPlacing } from '../../../session/atyp-library.ts';
import { newParams } from '../../../session/fixture-outlets.ts';
import { furnitureUi, setFurnitureUi } from '../../../session/furniture-library-state.ts';
import { itemDefaults, newItemType, ownParams } from '../../../session/item-defaults.ts';
import type { Piece, PieceSource, Size } from '../../../session/new-furniture-pieces.ts';
import {
  backToKinds,
  isLow,
  isRound,
  isThin,
  newFurniture,
  setItemParams,
  setNewFurniture,
} from '../../../session/new-furniture.ts';
import type { Session } from '../../../session/session.ts';
import { Txt } from '../../cabinet/fields.tsx';
import { More, Num } from '../../cabinet-panel/fields.tsx';
import { NewStatusField } from '../../infobox/NewStatus.tsx';
import { NewItemInfo, NewSeating } from '../../item/NewItemInfo.tsx';
import { FurniturePreview } from '../../library/furniture/FurniturePreview.tsx';
import { Act, Note, Section } from '../parts.tsx';
import { Pic } from '../Pic.tsx';
import { wholePic } from '../selection.ts';
import { EmptyFields, Repeat } from './EmptyFields.tsx';
import { ItemFields } from './ItemField.tsx';
import { ItemPic } from './ItemPic.tsx';
import { Recent } from './Kinds.tsx';

const LATER = 'Míry jde změnit hned i potom. Po umístění se otevře editor a panel nabídne, co jde přidat.';

function Sizes({ s, x }: { s: Session; x: Piece & { source: PieceSource } }) {
  const n = newFurniture(s);
  const set = (p: Partial<Size>) => setNewFurniture(s, { size: { ...n.size, ...p } });
  const field = (key: keyof Size, label: string, also: Partial<Size> = {}) => (
    <Num
      label={label}
      testid={`cm-new-${key}`}
      of={x.id}
      value={n.size[key]}
      on={(v) => set({ ...also, [key]: v })}
    />
  );
  const round = isRound(x.source);
  const row = x.source.by === 'row' ? x.source.key : null;
  return (
    <div class="cp-row3">
      {round ? (
        <Num
          label="Průměr"
          testid="cm-new-width"
          of={x.id}
          value={n.size.width}
          on={(v) => set({ width: v, depth: v })}
        />
      ) : (
        <>
          {field('width', row || x.source.by === 'table' ? 'Délka' : 'Šířka')}
          {field('depth', 'Hloubka')}
        </>
      )}
      {!isThin(x.source) &&
        !isLow(s.model, x.source) &&
        field('height', row === 'kitchen' ? 'Prac. deska' : 'Výška')}
      {n.elevation !== null && (
        <Num
          label="Nad podlahou"
          testid="cm-new-elevation"
          of={x.id}
          value={n.elevation}
          on={(elevation) => setNewFurniture(s, { elevation })}
        />
      )}
    </div>
  );
}

const NewStatus = ({ s }: { s: Session }) => (
  <div class="cm-dnes">
    <NewStatusField s={s} />
  </div>
);

function DropType({ s, id }: { s: Session; id: string }) {
  const drop = () => {
    if (s.run('cabinetType.delete', { typeId: id }).ok) backToKinds(s);
  };
  return (
    <Act testid="cm-new-type-delete" full run={drop}>
      Smazat uložený kus z projektu
    </Act>
  );
}

export function PieceDetail({ s, x }: { s: Session; x: Piece & { source: PieceSource } }) {
  const { source } = x;
  const type = source.by === 'type' ? s.model.cabinetTypes[source.key] : undefined;
  return (
    <>
      <div class="cm-velky">
        <Pic name={type ? wholePic(type.body as never) : (x.pic ?? x.id)} />
      </div>
      <Section title={x.name}>
        <Sizes s={s} x={x} />
      </Section>
      {source.by === 'empty' && <EmptyFields s={s} />}
      <Repeat s={s} />
      <NewStatus s={s} />
      <Note>{LATER}</Note>
      {!type && source.by !== 'row' && (
        <More label="Označení" testid="cm-new-more">
          <Txt
            label="Označení kusu (prázdné = podle pořadí)"
            testid="cm-new-mark"
            value={newFurniture(s).mark}
            on={(mark) => setNewFurniture(s, { mark: mark.trim() })}
          />
        </More>
      )}
      {type && <DropType s={s} id={type.id} />}
    </>
  );
}

/** Židle, křeslo a předmět: míry kusu předem; typ, natočení a šablona jako dosud. */
export function ItemDetail({ s }: { s: Session }) {
  const d = itemDefaults(s);
  const source = sourceOf(s.model, d.template);
  if (!source) return null;
  const t = templateFor(s.model, source);
  const params = fullParams(t, { ...newItemType(s.model, d)?.params, ...ownParams(d) });
  return (
    <>
      <div class="cm-velky">
        <ItemPic m={s.model} template={d.template} params={params} />
      </div>
      <Section title={t.name}>
        <ItemFields
          params={newParams(d.template, t.params, params)}
          values={params}
          of={d.template}
          id="cm-new-param"
          on={(v) => setItemParams(s, v)}
        />
      </Section>
      <NewSeating s={s} />
      <NewStatus s={s} />
      <Note>Míry jde změnit hned i potom. Klik vloží kus zadní hranou k bodu.</Note>
      <More label="Typ, natočení a šablona" testid="cm-new-item-more">
        <NewItemInfo s={s} />
      </More>
    </>
  );
}

/** Uložený kus z Moje atypy: míry má pevné, po vložení se mění v editoru. */
export function AtypDetail({ s }: { s: Session }) {
  const e = atypPlacing(s);
  if (!e) return <Note>Kus v knihovně už není.</Note>;
  const ui = furnitureUi(s);
  return (
    <>
      <div class="cm-velky cm-thumb">
        <FurniturePreview entry={e} view="3d" />
      </div>
      <Section title={e.name}>
        <div class="cp-row3">
          <Num
            label="Natočení"
            testid="cm-new-turn"
            unit="°"
            value={ui.turn}
            on={(turn) => setFurnitureUi(s, { turn })}
          />
          <Num
            label="Nad podlahou"
            testid="cm-new-lift"
            value={ui.lift}
            on={(lift) => setFurnitureUi(s, { lift })}
          />
        </div>
      </Section>
      <NewStatus s={s} />
      <Note>Kus se vloží v uložených mírách. Změníte je potom v jeho editoru.</Note>
      <Recent s={s} />
    </>
  );
}
