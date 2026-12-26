// Vybraný druh nového nábytku (maketa „Nový kus“, druhý krok): velký náhled a míry, které jdou změnit před vložením.
// Prázdný korpus má i desky, sokl a záda z dosavadního úvodního formuláře, nástěnné kusy výšku nad podlahou.
import { fullParams, sourceOf, templateFor, type ParamSpec } from '@bim-light/core';
import { atypPlacing } from '../../../session/atyp-library.ts';
import { furnitureUi, setFurnitureUi } from '../../../session/furniture-library-state.ts';
import { itemDefaults } from '../../../session/item-defaults.ts';
import type { Piece, PieceSource, Size } from '../../../session/new-furniture-pieces.ts';
import {
  backToKinds,
  isRound,
  isThin,
  newFurniture,
  setItemParams,
  setNewFurniture,
  type EmptyForm,
} from '../../../session/new-furniture.ts';
import type { Session } from '../../../session/session.ts';
import { Txt } from '../../cabinet/fields.tsx';
import { Check, More, Num } from '../../cabinet-panel/fields.tsx';
import { NewItemInfo } from '../../item/NewItemInfo.tsx';
import { FurniturePreview } from '../../library/furniture/FurniturePreview.tsx';
import { Act, Note, Section, Tabs } from '../parts.tsx';
import { Pic } from '../Pic.tsx';
import { wholePic } from '../selection.ts';
import { ItemPic } from './ItemPic.tsx';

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
          {field('width', x.source.by === 'table' ? 'Délka' : 'Šířka')}
          {field('depth', 'Hloubka')}
        </>
      )}
      {!isThin(x.source) && field('height', 'Výška')}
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

/** Desky, sokl a záda prázdného korpusu. */
function EmptyFields({ s }: { s: Session }) {
  const { empty } = newFurniture(s);
  const set = (p: Partial<EmptyForm>) => setNewFurniture(s, { empty: { ...empty, ...p } });
  return (
    <Section title="Korpus">
      <div class="cp-row3">
        <Num
          label="Tloušťka desek"
          testid="cm-new-thickness"
          value={empty.thickness}
          on={(thickness) => set({ thickness })}
        />
        {empty.plinthOn && (
          <Num
            label="Výška soklu"
            testid="cm-new-plinth"
            value={empty.plinth}
            on={(plinth) => set({ plinth })}
          />
        )}
      </div>
      <Check
        label="Sokl"
        testid="cm-new-plinth-on"
        on={empty.plinthOn}
        set={(plinthOn) => set({ plinthOn })}
      />
      {empty.plinthOn && (
        <Check
          label="Sokl v líci dvířek"
          testid="cm-new-plinth-flush"
          on={empty.plinthFlush}
          set={(plinthFlush) => set({ plinthFlush })}
        />
      )}
      <Check label="Záda" testid="cm-new-back" on={empty.back} set={(back) => set({ back })} />
    </Section>
  );
}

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
      <Note>{LATER}</Note>
      {!type && (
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

const OPTIONS: Readonly<Record<string, string>> = {
  four: '4 nohy',
  pedestal: 'Podnož',
  plinth: 'Sokl',
  legs: 'Nožky',
};

/** Pole jedné míry nebo volby předmětu podle popisu šablony (základ 15). */
function ItemField(p: {
  spec: ParamSpec;
  value: unknown;
  of: string;
  on: (v: number | string | boolean) => void;
}) {
  const { spec, value, on } = p;
  const testid = `cm-new-param-${spec.key}`;
  const flag = spec.unit === 'ano/ne';
  if (typeof spec.default === 'boolean' || flag)
    return <Check label={spec.label} testid={testid} on={!!value} set={(v) => on(flag ? (v ? 1 : 0) : v)} />;
  if (spec.options)
    return (
      <Tabs
        testid={testid}
        label={spec.label}
        value={String(value)}
        items={spec.options.map((o) => [o, OPTIONS[o] ?? o] as const)}
        on={on}
      />
    );
  return (
    <Num
      label={spec.label}
      testid={testid}
      of={p.of}
      unit={spec.unit === 'ks' ? 'ks' : 'mm'}
      value={Number(value)}
      on={on}
    />
  );
}

/** Židle, křeslo a předmět: míry kusu předem; typ, natočení a osazení jako dosud. */
export function ItemDetail({ s }: { s: Session }) {
  const d = itemDefaults(s);
  const source = sourceOf(s.model, d.template);
  if (!source) return null;
  const t = templateFor(s.model, source);
  const type = d.typeId ? s.model.itemTypes[d.typeId] : undefined;
  const own = d.own?.template === d.template ? d.own.params : {};
  const params = fullParams(t, { ...type?.params, ...own });
  const wide = (x: ParamSpec) => !!x.options || typeof x.default === 'boolean' || x.unit === 'ano/ne';
  const field = (spec: ParamSpec) => (
    <ItemField
      key={`${d.template}/${spec.key}`}
      spec={spec}
      of={d.template}
      value={params[spec.key]}
      on={(v) => setItemParams(s, { [spec.key]: v })}
    />
  );
  return (
    <>
      <div class="cm-velky">
        <ItemPic m={s.model} template={d.template} params={params} />
      </div>
      <Section title={t.name}>
        <div class="cp-row3">{t.params.filter((x) => !wide(x)).map(field)}</div>
        {t.params.filter(wide).map(field)}
      </Section>
      <Note>Míry jde změnit hned i potom. Klik vloží kus zadní hranou k bodu.</Note>
      <More label="Typ, natočení, osazení a šablona" testid="cm-new-item-more">
        <NewItemInfo s={s} />
      </More>
    </>
  );
}

/** Uložený kus z Moje atypy: míry má pevné, po vložení se mění v editoru. */
export function AtypDetail({ s }: { s: Session }) {
  const e = atypPlacing();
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
      <Note>Kus se vloží v uložených mírách. Změníte je potom v jeho editoru.</Note>
    </>
  );
}
