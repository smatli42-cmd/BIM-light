// Popisky v Editoru typů: dnešní obsah záložky (ui/label-editor, docs/maketa-editor-popisek.md) ve společné kostře
// (docs/maketa-editor-typu-ostatni.md 2.10). Pole, náhled na skutečném kusu i příkazy jsou stejné, mění se jen okno.
import { flag } from '../../../flags.ts';
import {
  defaultLabelType,
  defaultSpotsOf,
  homeSpot,
  LABEL_TARGET_DEFS,
  LABEL_TARGETS,
  labelTypesOf,
  labelTypeUsage,
  type Id,
  type LabelType,
  type Model,
} from '@bim-light/core';
import { selectIds } from '../../../session/groups.ts';
import type { Session } from '../../../session/session.ts';
import { Btn } from '../../field-picture/parts.tsx';
import { panelStore } from '../../field-picture/panel-memory.ts';
import { ImpactList } from '../../label-editor/Impact.tsx';
import { Paper, PieceSelect } from '../../label-editor/LabelPreview.tsx';
import { duplicateLabel, LabelMore, NEW_FOR } from '../../label-editor/LabelTypeList.tsx';
import { LeaderSection } from '../../label-editor/LeaderSection.tsx';
import { RowsSection } from '../../label-editor/RowsSection.tsx';
import { labelThumb, SQUARE_THUMB } from '../../label-editor/scene.ts';
import { ShapeSection } from '../../label-editor/ShapeSection.tsx';
import { labelUi, openLabelType } from '../../label-editor/state.ts';
import { axisOnly, previewOn, stylePen, withoutLeader } from '../../label-editor/subject.ts';
import { TextSection } from '../../label-editor/TextSection.tsx';
import {
  hiddenText,
  labelsCount,
  leaderSummary,
  listedTypes,
  rowsSummary,
  shapeSummary,
  sizeMm,
  textSummary,
  usedCount,
} from '../../label-editor/texts.ts';
import { TileButton } from '../shell/inputs.tsx';
import type { KindCtx, KindEditor } from '../shell/kind.ts';
import type { PlainHead } from '../shell/ShellHead.tsx';
import type { TypeGroup, TypeSection } from '../shell/types.ts';
import { CopyButton, CopyCard, UseBar } from '../shell/UseStrip.tsx';
import '../../../styles/label-editor.css';

const typeOf = (m: Model, id: Id): LabelType => {
  const t = labelTypesOf(m.display)[id];
  if (!t) throw new Error(`Typ popisky ${id} neexistuje`);
  return t;
};
const isDefault = (m: Model, t: LabelType) => defaultSpotsOf(m.display, t).length > 0;

/** „výchozí · 8 mm · 2 řádky“; typ, který styl teď nekreslí, „teď skryté“. */
function subOf(m: Model, t: LabelType): string {
  const use = labelTypeUsage(m, t.id);
  return [
    isDefault(m, t) ? 'výchozí' : '',
    axisOnly(m, t) ? 'v ose dveří' : sizeMm(t),
    t.rows.length > 1 ? `${t.rows.length} řádky` : '',
    !use.count && use.hidden ? 'teď skryté' : '',
  ]
    .filter(Boolean)
    .join(' · ');
}

const thumb = (m: Model, t: LabelType) => `<span class="st-label">${labelThumb(m, t, SQUARE_THUMB)}</span>`;

/** Štítky zařizovacích předmětů patří k nástroji za přepínačem. */
const targets = () => LABEL_TARGETS.filter((t) => t !== 'fixture' || flag('zarizovaci-predmety'));

const groups = (m: Model): TypeGroup[] =>
  targets().map((target) => ({
    id: target,
    title: LABEL_TARGET_DEFS[target].group,
    chip: '',
    sum: '',
    rows: listedTypes(m.display, target).map((t) => ({
      id: t.id,
      name: t.name,
      size: subOf(m, t),
      count: usedCount(labelTypeUsage(m, t.id)),
      thumb: thumb(m, t),
    })),
  }));

/** Kusy s popiskou typu, jak se vybírají v modelu: popisky nábytku, značky stěn, okna a dveře. */
const piecesOf = (m: Model, id: Id) => {
  const u = labelTypeUsage(m, id);
  return {
    labels: [...u.labelIds, ...u.wallTagIds],
    openings: [...new Set(u.openings.map((o) => o.openingId))],
  };
};

function CopyLabel({ s, type, close }: { s: Session; type: LabelType; close: () => void }) {
  const own = piecesOf(s.model, type.id);
  const now = new Set(s.selection.ids());
  const labelIds = own.labels.filter((id) => now.has(id));
  const elementIds = own.openings.filter((id) => now.has(id));
  const n = labelIds.length + elementIds.length;
  const place = homeSpot(s.model.display, type) === 'door.tag' ? 'tag' : 'axis';
  const copy = (assign: boolean) => {
    const r = s.run('labelType.duplicate', {
      typeId: type.id,
      ...(assign && labelIds.length ? { labelIds } : {}),
      ...(assign && elementIds.length ? { elementIds } : {}),
      ...(assign && elementIds.length && type.target === 'door' ? { place } : {}),
    });
    if (r.ok) openLabelType(s, r.created[0], true);
  };
  return (
    <CopyCard
      title={`Kopie typu „${type.name}“`}
      text={`Typ má ${labelsCount(usedCount(labelTypeUsage(s.model, type.id)))}. Úprava typu změní všechny, kopii upravuješ zvlášť.`}
      choices={[
        {
          id: 'assign',
          testid: 'type-copy-assign',
          title: `Kopii dát vybraným popiskám (${n})`,
          text: n
            ? 'vybrané přejdou na kopii na všech výkresech, ostatní zůstanou'
            : 'v modelu teď není vybraná žádná popiska tohoto typu',
          disabled: !n,
        },
        {
          id: 'only',
          testid: 'type-copy-only',
          title: 'Jen založit kopii',
          text: 'žádná popiska se nezmění, typ přiřadíš později',
        },
      ]}
      create="Vytvořit kopii"
      close={close}
      onCopy={(c) => copy(c === 'assign')}
    />
  );
}

function Labels({ s, type }: { s: Session; type: LabelType }) {
  const m = s.model;
  const use = labelTypeUsage(m, type.id);
  const own = piecesOf(m, type.id);
  // Dveře: výchozí v místě, na kterém náhled typ ukazuje.
  const place = homeSpot(m.display, type) === 'door.tag' ? { place: 'tag' } : {};
  if (!use.count)
    return (
      <UseBar zero text={use.hidden ? hiddenText(use.hidden) : 'Typ zatím nepoužívá žádná popiska.'}>
        {!isDefault(m, type) && (
          <Btn
            testid="label-type-make-default"
            onClick={() => void s.run('labelType.setDefault', { typeId: type.id, ...place })}
          >
            Nastavit jako výchozí
          </Btn>
        )}
      </UseBar>
    );
  return (
    <UseBar
      text={
        <>
          <ImpactList s={s} type={type} text={labelsCount(use.count)} /> – změna typu se projeví{' '}
          {use.count === 1 ? 'na ní' : 'na všech'}.
        </>
      }
    >
      <Btn
        testid="type-pick"
        title="Vybere v modelu popisky (u oken a dveří prvky) tohoto typu"
        onClick={() => (selectIds(s, [...own.labels, ...own.openings]), s.changed())}
      >
        Vybrat kusy
      </Btn>
      <CopyButton card={(close) => <CopyLabel s={s} type={type} close={close} />} />
    </UseBar>
  );
}

const head = (s: Session, id: Id): PlainHead => {
  const type = typeOf(s.model, id);
  return {
    name: type.name,
    onName: (name) => void s.run('labelType.update', { typeId: id, name }),
    onDuplicate: () => duplicateLabel(s, type),
    strip: <Labels s={s} type={type} />,
    more: (close) => <LabelMore s={s} type={type} close={close} />,
    fresh: labelUi(s).fresh === id ? () => void (labelUi(s).fresh = null) : undefined,
  };
};

function sections(c: KindCtx): TypeSection[] {
  const { s, m } = c;
  const type = typeOf(m, c.id);
  const upd = (patch: Record<string, unknown>) =>
    void s.run('labelType.update', { typeId: type.id, ...patch });
  const on = previewOn(s, type);
  const pen = stylePen(s, on, type);
  const sec = (
    id: string,
    icon: TypeSection['icon'],
    title: string,
    sum: string,
    body: TypeSection['body'],
  ): TypeSection => ({
    id,
    icon,
    title,
    sum,
    // Sekce popisek pohled nepřepínají: zůstane zvolené přiblížení.
    view: LABEL_MEMORY.get().tab,
    keys: '',
    body: () => (
      <div class="le-body le-secs le-shelled ib5">
        <div class="ib5-gb">{body()}</div>
      </div>
    ),
  });
  return [
    sec('rows', 'draft-text', 'Obsah', rowsSummary(type), () => (
      <RowsSection s={s} type={type} subject={on.subject} upd={upd} />
    )),
    sec('shape', 'status-tag', 'Tvar a velikost', shapeSummary(type), () => (
      <ShapeSection type={type} scale={on.scale} upd={upd} />
    )),
    sec('text', 'curve', 'Písmo, čára a výplň', textSummary(type, pen, axisOnly(m, type)), () => (
      <TextSection s={s} type={type} stylePen={pen} upd={upd} />
    )),
    ...(withoutLeader(m, type)
      ? []
      : [
          sec('leader', 'slope', 'Odkazová čára', leaderSummary(type), () => (
            <LeaderSection type={type} upd={upd} />
          )),
        ]),
  ];
}

const Create = ({ s, close }: { s: Session; close: () => void }) => (
  <>
    <section>
      <h5>Nový typ popisky pro</h5>
      <div class="fp-tiles-grid" style={{ '--cols': 4 }}>
        {targets().map((target) => (
          <TileButton
            key={target}
            testid={`label-type-new-${target}`}
            label={NEW_FOR[target]}
            svg={thumb(s.model, listedTypes(s.model.display, target)[0] as LabelType)}
            onClick={() => {
              close();
              const r = s.run('labelType.create', { target });
              if (r.ok) openLabelType(s, r.created[0], true);
            }}
          />
        ))}
      </div>
    </section>
    <p>
      Nový typ se rovnou otevře a název je připravený k přepsání. Podobný typ založíš tlačítkem Duplikovat.
    </p>
  </>
);

const LABEL_MEMORY = panelStore('editor-typu-popisky', { open: ['shape'], tab: 'zv' });

export const LABEL_KIND: KindEditor = {
  current: (s) =>
    (labelTypesOf(s.model.display)[s.typeEditor ?? ''] ?? defaultLabelType(s.model.display, 'furniture')).id,
  groups,
  head,
  defs: () => [],
  views: (m, id, s) => {
    const type = typeOf(m, id);
    const on = previewOn(s, type);
    const paper = (mode: 'zoom' | 'real') => () => <Paper key={id} s={s} type={type} on={on} mode={mode} />;
    return [
      { id: 'zv', label: 'Zvětšeně', draw: () => '', body: paper('zoom') },
      { id: 'vy', label: `Na výkrese 1 : ${on.scale}`, draw: () => '', body: paper('real') },
    ];
  },
  help: () => ({}),
  sections,
  create: (s, close) => <Create s={s} close={close} />,
  memory: LABEL_MEMORY,
  empty: '',
  find: 'Hledat typ…',
  aside: (s, id) => {
    const type = typeOf(s.model, id);
    return <PieceSelect s={s} type={type} piece={previewOn(s, type).piece} />;
  },
};
