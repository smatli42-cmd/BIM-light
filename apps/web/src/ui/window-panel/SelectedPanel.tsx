// Info panel vybraných oken, dveří a střešních oken (docs/maketa-editor-typu.md, pravidlo 7): hlava, náhled se
// záložkami a sekce Tento kus, Typ, Označení, Zobrazení. Každá změna = jeden příkaz se Zpět.
import type { Opening } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { selectIds } from '../../session/groups.ts';
import type { Drafts } from '../field-picture/FieldScope.tsx';
import { panelStore } from '../field-picture/panel-memory.ts';
import { Btn, Strip } from '../field-picture/parts.tsx';
import { Preview } from '../field-picture/Preview.tsx';
import { BackToGroup } from '../group-edit/MemberList.tsx';
import { dimensionOpenings, inPlan } from '../infobox/DimItems.tsx';
import { Icon } from '../icons/Icon.tsx';
import { TileButton } from '../type-editor/shell/inputs.tsx';
import { Head, Sections, type PanelSection } from './parts.tsx';
import { pieceSection } from './PieceSection.tsx';
import { common, piecesText, shownType, titleOf, typeCounts, typeLine, type Piece } from './pieces.ts';
import { revealSection } from './RevealSection.tsx';
import { shadingSection } from './ShadingSection.tsx';
import { flag } from '../../flags.ts';
import { hostSection, tagSection, viewSection } from './sections-more.tsx';
import { typeSection } from './TypeSection.tsx';
import { panelLayers, thumb } from './views.ts';

const memory = panelStore('okna', { open: ['piece'], tab: 'el' });

/** Různé typy ve výběru: dlaždice s počty, klik nechá vybrané jen kusy toho typu. */
function TypeCounts({ s, list }: { s: Session; list: readonly Piece[] }) {
  return (
    <div class="fp-preview counts">
      <div class="fp-tiles-grid" style={{ '--cols': 4 }}>
        {typeCounts(list).map(({ type, count }) => (
          <TileButton
            key={type.id}
            testid={`window-count-${type.mark}`}
            label={`${count}× ${type.mark}`}
            title={`${type.name} – klik nechá vybrané jen tyto kusy`}
            svg={thumb(type, 44, 40)}
            onClick={() => {
              selectIds(
                s,
                list.filter((p) => p.type.id === type.id).map((p) => p.id),
              );
              s.changed();
            }}
          />
        ))}
      </div>
    </div>
  );
}

const MIXED_TYPES: PanelSection = {
  id: 'type',
  icon: 'window-types',
  title: 'Typ',
  sum: 'různé typy',
  body: (
    <p class="fp-note">
      Vybrané kusy mají různé typy. Klik na obrázek nahoře nechá vybrané jen kusy jednoho typu.
    </p>
  ),
};

function sections(s: Session, list: readonly Piece[], ops: Opening[]): PanelSection[] {
  const type = common(list.map((p) => p.type));
  const openingIds = list.map((p) => p.id);
  const host = ops.length ? hostSection(s, list, ops) : null;
  return [
    pieceSection(s, list),
    ...(ops.length ? [revealSection(s, list)] : []),
    ...(ops.length && flag('zaluzie') ? [shadingSection(s, ops)] : []),
    type
      ? typeSection(s, type, {
          label: list.length === 1 ? 'Kopie typu pro tento kus' : `Kopie typu pro ${piecesText(list.length)}`,
          run: () => s.run('windowType.duplicate', { typeId: type.id, openingIds }),
        })
      : MIXED_TYPES,
    ...(host ? [host] : []),
    tagSection(s, list, ops),
    viewSection(s, list.length, ops),
  ];
}

function Foot({ s, list }: { s: Session; list: readonly Piece[] }) {
  const ids = list.map((p) => p.id);
  const roof = !!list[0]?.roof;
  return (
    <div class="fp-foot">
      {!roof && inPlan(s) && (
        <Btn
          testid="openings-dim"
          title="Kóta šířky každého vybraného otvoru; otvory jedné stěny v jedné řadě"
          onClick={() => dimensionOpenings(s, ids)}
        >
          Okótovat otvory
        </Btn>
      )}
      {!roof && (
        <Btn testid="window-remove-fill" onClick={() => s.run('opening.removeFill', { openingIds: ids })}>
          Jen otvor (odebrat výplň)
        </Btn>
      )}
      <Btn
        testid="window-delete"
        kind="danger"
        title="Smazat i s otvorem – Delete"
        onClick={() => s.run('selection.delete', roof ? { slabOpeningIds: ids } : { openingIds: ids })}
      >
        <Icon name="trash" size={15} /> Smazat
      </Btn>
    </div>
  );
}

export function SelectedPanel({ s, list, drafts }: { s: Session; list: readonly Piece[]; drafts: Drafts }) {
  const [first] = list;
  if (!first) return null;
  const type = common(list.map((p) => p.type));
  const ops = list.flatMap((p) => (p.opening ? [p.opening] : []));
  const warnings = [...new Set(list.flatMap((p) => p.warnings))];
  const shown = {
    sill: common(list.map((p) => p.sill)),
    overlap: common(list.map((p) => p.overlap)),
    insulationReveal: common(list.map((p) => p.insulationReveal)),
    overlapTop: common(list.map((p) => p.overlapTop)),
    insulationRevealTop: common(list.map((p) => p.insulationRevealTop)),
    wrapExterior: common(list.map((p) => p.wraps.exterior)),
    mirror: common(list.map((p) => p.mirror)) ?? false,
  };
  return (
    <>
      <BackToGroup s={s} />
      <Head type={type ?? first.type} title={titleOf(list)}>
        {type
          ? typeLine(type)
          : typeCounts(list)
              .map((x) => `${x.count}× ${x.type.mark}`)
              .join(' · ')}
      </Head>
      {warnings.map((w) => (
        <Strip key={w} icon="tpl-warn" kind="warn" testid="window-warning">
          <span title={w}>{w}</span>
        </Strip>
      ))}
      {type ? (
        <Preview
          layers={panelLayers(shownType(type, shown, drafts))}
          tab={memory.get().tab}
          onTab={(t) => (memory.setTab(t), s.changed())}
        />
      ) : (
        <TypeCounts s={s} list={list} />
      )}
      <div class="fp-scroll">
        <Sections s={s} memory={memory} list={sections(s, list, ops)} />
        <Foot s={s} list={list} />
      </div>
    </>
  );
}
