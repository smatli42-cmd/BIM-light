// Informační panel vybrané popisky prvku (docs/maketa-editor-popisek.md 13, schváleno 2026-12-22): typ s obrázkem
// a Upravit typ…, poloha a odkazová čára, prvek a vazba. Obsah a vzhled má typ, tady se nemění. Každá volba je
// jeden příkaz label.* (jako AI), i pro víc popisek najednou.
import {
  defaultLabelType,
  furnitureFactsOf,
  LABEL_TARGET_DEFS,
  labelTypeFor,
  labelTypeUsage,
  isClosedShape,
  labelTextHeight,
  type DraftItem,
  type FurnitureFacts,
  type LabelType,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { BackToGroup } from '../group-edit/MemberList.tsx';
import { Icon } from '../icons/Icon.tsx';
import { LayerSelect } from '../infobox/SectionFields.tsx';
import { MenuItem, MenuSep } from '../kit/Menu.tsx';
import { Popover } from '../kit/Popover.tsx';
import { openLabelType, setLabelUi } from '../label-editor/state.ts';
import { labelsCount, num } from '../label-editor/texts.ts';
import { TypePick } from '../label-editor/TypePick.tsx';
import { Group, Groups, InfoHead, Link } from './parts.tsx';

type LabelShape = Extract<DraftItem['shape'], { kind: 'label' }>;
export type Linked = DraftItem & { shape: LabelShape & { link: NonNullable<LabelShape['link']> } };
export const isLinkedLabel = (d: DraftItem | undefined): d is Linked =>
  d?.shape.kind === 'label' && !!d.shape.link;

/** Vybrané popisky prvků, když ve výběru nic jiného není; jinak null. */
export function selectedLabels(s: Session): Linked[] | null {
  const all = s.selection.ids().map((id) => s.model.drafts[id]);
  return all.length && all.every(isLinkedLabel) ? (all as Linked[]) : null;
}

interface Props {
  s: Session;
  labels: readonly Linked[];
}
const typeOf = (s: Session, d: Linked): LabelType =>
  labelTypeFor(s.model.display, 'furniture', d.shape.link.typeId).type;
const factsOf = (s: Session, d: Linked): FurnitureFacts | null =>
  furnitureFactsOf(s.model, d.shape.link.elementId);
const idsOf = (labels: readonly Linked[]) => labels.map((d) => d.id);

/** Společná hodnota, nebo undefined, když se popisky liší. */
function common<T>(labels: readonly Linked[], of: (d: Linked) => T): T | undefined {
  const v = of(labels[0] as Linked);
  return labels.every((d) => of(d) === v) ? v : undefined;
}

/** Otevře Editor typů na typu popisky; náhled ukáže tento kus. */
export function editLabelType(s: Session, type: LabelType, pieceId: string | null) {
  setLabelUi(s, { pieceId, offset: null });
  openLabelType(s, type.id);
}

/** „výchozí typ · 8 mm na výkrese“. */
const sizeText = (t: LabelType): string =>
  isClosedShape(t.shape.kind) ? `${num(t.size.mm)} mm na výkrese` : `písmo ${num(labelTextHeight(t))} mm`;

function TypeSection({ s, labels }: Props) {
  const first = labels[0] as Linked;
  const type = typeOf(s, first);
  const same = common(labels, (d) => typeOf(s, d).id) !== undefined;
  const def = defaultLabelType(s.model.display, type.target);
  const used = labelTypeUsage(s.model, type.id).labelIds.length;
  const isDefault = def.id === type.id;
  const labelIds = idsOf(labels);
  const edit = () => editLabelType(s, type, first.shape.link.elementId);
  const sum = same ? `${type.name}${isDefault ? ' · výchozí' : ''}` : 'různé typy';
  return (
    <Group s={s} k="pop-typ" icon="draft-label" title="Typ" sum={sum}>
      <TypePick
        s={s}
        value={type}
        {...(!same && { title: 'Různé typy' })}
        sub={`${isDefault ? 'výchozí typ · ' : ''}${sizeText(type)}`}
        head={`Typ popisky ${LABEL_TARGET_DEFS[type.target].genitive}`}
        note={(t) => (t.id === def.id ? 'výchozí' : '')}
        testid="label-type-pick"
        on={(t) => s.run('label.setType', { labelIds, typeId: t.id === def.id ? null : t.id })}
      >
        {(close) => (
          <>
            <MenuSep />
            <MenuItem
              icon="pen"
              label={`Upravit typ ${type.name}…`}
              testid="label-pick-edit"
              onClick={() => (close(), edit())}
            />
            <MenuItem
              icon="copy"
              label="Nový typ z tohoto…"
              testid="label-pick-copy"
              onClick={() => {
                close();
                const r = s.run('labelType.duplicate', { typeId: type.id, labelIds });
                setLabelUi(s, { pieceId: first.shape.link.elementId, offset: null });
                if (r.ok) openLabelType(s, r.created[0], true);
              }}
            />
            <MenuSep />
            <p class="le-menu-foot">
              Jiný typ dostane jen {labels.length === 1 ? 'tenhle prvek' : 'vybrané prvky'}, na všech
              výkresech. Úprava typu změní {used === 1 ? 'jen tuhle popisku' : `všech ${used} popisek`}.
            </p>
          </>
        )}
      </TypePick>
      <Link icon="pen" testid="label-edit-type" onClick={edit}>
        Upravit typ…
      </Link>
      <p class="ib5-cap" data-testid="label-type-hint">
        Obsah, tvar a velikost jsou v typu.{' '}
        {used === 1
          ? 'Typ má jen tahle popiska.'
          : `Úprava změní ${used < 5 ? 'všechny' : 'všech'} ${labelsCount(used)} tohoto typu.`}
      </p>
    </Group>
  );
}

const LEADERS = { type: null, auto: 'auto', off: 'off' } as const;
const leaderOf = (d: Linked): keyof typeof LEADERS =>
  d.shape.leader === true ? 'auto' : d.shape.leader === false ? 'off' : 'type';
const LEADER_SUM = { type: 'čára podle typu', auto: 'čára automaticky', off: 'bez čáry' } as const;
const inCenter = (d: Linked) =>
  Math.hypot(d.shape.elbow.x - d.shape.tip.x, d.shape.elbow.y - d.shape.tip.y) < 0.5;

function PlaceSection({ s, labels }: Props) {
  const labelIds = idsOf(labels);
  const leader = common(labels, leaderOf);
  const locked = labels.filter((d) => d.locked).length;
  const byType = typeOf(s, labels[0] as Linked).leader.show === 'auto' ? 'automaticky' : 'nikdy';
  const centered = labels.every(inCenter);
  const sum = `${centered ? 'na prvku' : 'odtažená'} · ${leader ? LEADER_SUM[leader] : 'čára různě'}`;
  return (
    <Group s={s} k="pop-poloha" icon="move" title="Poloha a čára" sum={sum}>
      <label class="le-stack">
        <span>Odkazová čára této popisky</span>
        <select
          data-testid="label-own-leader"
          disabled={locked > 0}
          value={leader ?? ''}
          onChange={(e) => {
            const v = e.currentTarget.value as keyof typeof LEADERS;
            s.run('label.setLeader', { labelIds, leader: LEADERS[v] });
          }}
        >
          {!leader && (
            <option value="" disabled>
              různé
            </option>
          )}
          <option value="type">Podle typu ({byType})</option>
          <option value="auto">Automaticky</option>
          <option value="off">Nikdy</option>
        </select>
      </label>
      <button
        type="button"
        class="ib5-link"
        data-testid="label-to-center"
        disabled={centered || locked > 0}
        onClick={() => s.run('label.move', { labelIds, offset: null })}
      >
        <Icon name="place-center" size={18} />
        Vrátit na střed prvku
      </button>
      <label class="check">
        <input
          type="checkbox"
          data-testid="draft-locked"
          checked={locked === labels.length}
          ref={(el) => {
            if (el) el.indeterminate = locked > 0 && locked < labels.length;
          }}
          onChange={(e) => s.run('draft.update', { draftIds: labelIds, locked: e.currentTarget.checked })}
        />
        Zamknout polohu
      </label>
    </Group>
  );
}

const size = (f: FurnitureFacts) => [f.width, f.depth, f.height].map((v) => Math.round(v)).join(' × ');

function PieceSection({ s, labels }: Props) {
  const all = labels.map((d) => factsOf(s, d)).filter((f): f is FurnitureFacts => !!f);
  const f = all[0];
  const one = labels.length === 1;
  const sum = !f
    ? 'prvek už v modelu není'
    : one
      ? `${f.mark} ${f.name} · ${size(f)}`
      : `${all.length} prvků`;
  return (
    <Group s={s} k="pop-prvek" icon={f?.kind === 'item' ? 'item' : 'cabinet'} title="Prvek" sum={sum}>
      {one && f && (
        <>
          <div class="ib5-row">
            <span>Označení</span>
            <b>{f.mark}</b>
          </div>
          <div class="ib5-row">
            <span>Název</span>
            <b>{f.name}</b>
          </div>
          <div class="ib5-row">
            <span>Rozměry</span>
            <b>{size(f)}</b>
          </div>
        </>
      )}
      {f && (
        <Link
          icon="select"
          testid="label-select-piece"
          onClick={() => {
            s.selection.clear();
            const ids = (kind: string) => all.filter((x) => x.kind === kind).map((x) => x.id);
            s.selection.add({ cabinetIds: ids('cabinet'), itemIds: ids('item') });
            s.changed();
          }}
        >
          Vybrat {one ? 'prvek' : 'prvky'}
        </Link>
      )}
    </Group>
  );
}

const unlink = (s: Session, labels: readonly Linked[]) =>
  s.run('draft.update', { draftIds: idsOf(labels), link: null });

function LinkSection({ s, labels }: Props) {
  const layer = common(labels, (d) => d.annotationLayerId);
  return (
    <Group s={s} k="pop-vazba" icon="tpl-link" title="Vazba na prvek" sum="text se mění s prvkem">
      <LayerSelect
        s={s}
        value={layer ?? ''}
        testid="draft-layer"
        onPick={(id) => id && s.run('draft.update', { draftIds: idsOf(labels), annotationLayerId: id })}
      />
      <Link icon="disconnect" testid="draft-link-off" onClick={() => unlink(s, labels)}>
        Zrušit vazbu (text pevný)
      </Link>
    </Group>
  );
}

/** Sekce popisky (i když výběr ukazuje starší info box, např. s nástrojem Měřit). */
export const LabelSections = (p: Props) => (
  <Groups>
    <TypeSection {...p} />
    <PlaceSection {...p} />
    <PieceSection {...p} />
    <LinkSection {...p} />
  </Groups>
);

function More({ s, labels }: Props) {
  const first = labels[0] as Linked;
  return (
    <Popover class="icon-btn" right title="Další" testid="label-more" button="⋯">
      {(close) => (
        <>
          <MenuItem
            icon="pen"
            label="Upravit typ…"
            testid="label-more-edit"
            onClick={() => (close(), editLabelType(s, typeOf(s, first), first.shape.link.elementId))}
          />
          <MenuItem
            icon="disconnect"
            label="Zrušit vazbu (text pevný)"
            testid="label-more-unlink"
            onClick={() => (close(), unlink(s, labels))}
          />
          <MenuSep />
          <MenuItem
            icon="trash"
            label={labels.length > 1 ? 'Smazat popisky' : 'Smazat popisku'}
            testid="label-more-delete"
            onClick={() => (close(), s.run('draft.delete', { draftIds: idsOf(labels) }))}
          />
        </>
      )}
    </Popover>
  );
}

export function LabelInfo({ s, labels }: Props) {
  const one = labels.length === 1;
  const f = factsOf(s, labels[0] as Linked);
  const sub = one ? (f ? `${f.mark} ${f.name}` : 'prvek už v modelu není') : `vybráno: ${labels.length}`;
  return (
    <div class="le-info" data-testid="label-info">
      <BackToGroup s={s} />
      <InfoHead
        icon="draft-label"
        title={one ? 'Popiska' : 'Popisky'}
        sub={sub}
        more={<More s={s} labels={labels} />}
      />
      <LabelSections s={s} labels={labels} />
    </div>
  );
}
