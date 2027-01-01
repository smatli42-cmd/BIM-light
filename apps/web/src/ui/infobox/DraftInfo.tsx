// Info box 2D kresby (základ 22; Archicad info box Čára / Šrafa): nástroj = metoda a výchozí pero, typ čáry,
// šrafa; vybraná kresba = totéž přes příkaz draft.update, míry (délka, plocha), zámek. Rozhraní Arditu zatím
// nemáme (screenshot), proto drží uspořádání Archicadu (Rozhodl Code 9).
import { DimPanelActions } from '../DimActions.tsx';
import {
  areaText,
  DRAFT_KIND_NAMES,
  hatchArea,
  keysToLabels,
  shapeLength,
  type DraftItem,
} from '@bim-light/core';
import { draftDefaults, type DraftDefaults } from '../../session/draft-defaults.ts';
import type { Session } from '../../session/session.ts';
import { IconButton } from '../icons/Icon.tsx';
import type { IconName } from '../icons/paths.ts';
import { DRAFT_TOOL_KIND, DRAFT_TOOL_LABEL } from '../../interaction/tools/draft/draft-kinds.ts';
import { HatchFields, LineFields } from './DraftFields.tsx';
import { LabelLeaders } from './LabelLeaders.tsx';
import { Section } from './Section.tsx';
import type { ToolId } from '../../interaction/types.ts';
import { DraftToWall } from './DraftToWall.tsx';
import { TextFields } from './TextFields.tsx';
import { DraftNudge } from './DraftNudge.tsx';
import { isLinkedLabel, LabelSections } from '../infopanel/LabelInfo.tsx';
import type { LinePatch } from '../line-pick/LineProps.tsx';
import { RoleField } from './LineLook.tsx';
import { common, Tick } from '../kit/mixed.tsx';
import { slovo } from '../../session/sada-okna.ts';

/** Zapamatuje tloušťku a barvu pro další kreslení (jen pole, která patch mění). */
function rememberLook(s: Session, patch: Record<string, unknown>) {
  const d = draftDefaults(s);
  if ('pen' in patch) d.pen = patch['pen'] as number | null;
  if ('color' in patch) d.color = patch['color'] as string | null;
}

/** Volba metody: nástroj, který zapne, a hodnota metody ve výchozím nastavení (pole, hodnota). */
interface Choice {
  readonly id: string;
  readonly icon: IconName;
  readonly label: string;
  readonly tool: ToolId;
  readonly field?: 'rect' | 'arc' | 'circle' | 'hatch';
  readonly value?: string | undefined;
}

const c = (
  id: string,
  icon: IconName,
  label: string,
  tool: ToolId,
  field?: Choice['field'],
  value?: string,
): Choice => ({
  id,
  icon,
  label,
  tool,
  ...(field && { field, value }),
});

/** Metody podle nástroje: obdélník je metoda řetězové čáry, kružnice metoda oblouku (palety Archicadu). */
const CHOICES: Readonly<Record<string, readonly Choice[]>> = {
  polyline: [
    c('polyline', 'draft-polyline', 'Řetězová čára', 'draftPolyline'),
    c('rect', 'slab-rect', 'Obdélník', 'draftRect', 'rect', '2pt'),
    c('rotated', 'slab-rotated', 'Natočený obdélník', 'draftRect', 'rect', 'rotated'),
  ],
  arc: [
    c('arc3', 'arc-3pt', 'Oblouk třemi body', 'draftArc', 'arc', '3pt'),
    c('arcc', 'arc-center', 'Oblouk středem', 'draftArc', 'arc', 'center'),
    c('circc', 'circle-center', 'Kružnice středem', 'draftCircle', 'circle', 'center'),
    c('circ3', 'circle-3pt', 'Kružnice třemi body', 'draftCircle', 'circle', '3pt'),
  ],
  hatch: [
    c('polygon', 'slab-polygon', 'Mnohoúhelník', 'draftHatch', 'hatch', 'polygon'),
    c('rect', 'slab-rect', 'Obdélník', 'draftHatch', 'hatch', 'rect'),
    c('rotated', 'slab-rotated', 'Natočený obdélník', 'draftHatch', 'hatch', 'rotated'),
  ],
};
const choices = (kind: string) =>
  CHOICES[kind === 'rect' ? 'polyline' : kind === 'circle' ? 'arc' : kind] ?? [];

const isOn = (x: Choice, d: DraftDefaults, s: Session) =>
  s.tool.id === x.tool && (!x.field || (d as unknown as Record<string, string>)[x.field] === x.value);

function pick(x: Choice, d: DraftDefaults, s: Session) {
  if (x.field) (d as unknown as Record<string, string>)[x.field] = x.value ?? '';
  if (s.tool.id !== x.tool) s.setTool(x.tool);
  s.changed();
}

/** Nástroj 2D kresby: metoda a výchozí vlastnosti nové kresby. */
export function NewDraftInfo({ s }: { s: Session }) {
  const kind = DRAFT_TOOL_KIND[s.tool.id] ?? 'line';
  const d = draftDefaults(s);
  const set = (patch: Partial<DraftDefaults>) => (Object.assign(d, patch), s.changed());
  const cs = choices(kind);
  return (
    <Section
      title={DRAFT_TOOL_LABEL[kind]}
      info="2D kresba patří podlaží (v řezu řezu) a skupině anotací „Kresba 2D“; nejsou to BIM prvky."
    >
      {cs.length > 0 && (
        <div class="ib-buttons" data-testid="draft-method">
          {cs.map((x) => (
            <IconButton
              key={x.id}
              icon={x.icon}
              label={x.label}
              testid={`draft-method-${x.id}`}
              pressed={isOn(x, d, s)}
              onClick={() => pick(x, d, s)}
            />
          ))}
        </div>
      )}
      <LineFields
        s={s}
        v={d}
        prefix="draft-default"
        layer={{ value: d.layerId, empty: 'výchozí (Kresba 2D)', on: (layerId) => set({ layerId }) }}
        on={set}
      />
      {kind === 'hatch' && <HatchFields v={d} prefix="draft-default" on={set} />}
    </Section>
  );
}

type Hatch = Extract<DraftItem['shape'], { kind: 'hatch' }>;
const sharedHatch = (hs: readonly Hatch[]) => ({
  hatchId: common(hs, (x) => x.hatchId),
  fillColor: common(hs, (x) => x.fillColor),
  outline: common(hs, (x) => x.outline),
});

const isTextKind = (d: DraftItem) => d.shape.kind === 'text' || d.shape.kind === 'label';

/** Vybraná 2D kresba (jedna nebo víc): společné vlastnosti, míry, zámek. */
export function DraftSelection({ s }: { s: Session }) {
  const items = s.selection.drafts.map((id) => s.model.drafts[id]).filter((x): x is DraftItem => !!x);
  const first = items[0];
  if (!first) return null;
  // Popisky prvků mají vzhled v typu (label.*, labelType.*), pole 2D kresby pro ně neplatí.
  if (items.every(isLinkedLabel)) return <LabelSections s={s} labels={items} />;
  const ids = items.map((x) => x.id);
  const upd = (patch: Record<string, unknown>) => s.run('draft.update', { draftIds: ids, ...patch });
  // ED2: tloušťka a barva vybrané kresby se zapamatují pro další kreslení (Archicad: naposledy použité).
  const look = (patch: LinePatch) => {
    rememberLook(s, { ...patch });
    upd({ ...patch });
  };
  const h = first.shape.kind === 'hatch' ? first.shape : null;
  const hatches = items.flatMap((x) => (x.shape.kind === 'hatch' ? [x.shape] : []));
  const title = items.length === 1 ? DRAFT_KIND_NAMES[first.shape.kind] : `2D kresba (${items.length})`;
  return (
    <Section
      title={title}
      info={slovo(
        'Čára se kreslí v nakreslené tloušťce a barvě; styl pohledu a pravidla ji mohou jen přepsat (Podle stylu = z kategorie Kresba 2D).',
        'Čára se kreslí v nakreslené tloušťce a barvě; sada pohledu a pravidla ji mohou jen přepsat (Podle sady = z kategorie Kresba 2D).',
      )}
    >
      <TextFields
        items={items}
        on={upd}
        {...(first.owner.kind === 'titleBlock' ? { show: (t: string) => keysToLabels(s.model, t) } : {})}
      />
      {items.length === 1 && <LabelLeaders s={s} d={first} />}
      {items.length === 1 && <DimPanelActions s={s} d={first} />}
      <DraftNudge s={s} items={items} />
      <LineFields
        s={s}
        v={{
          pen: common(items, (x) => x.pen),
          lineType: common(items, (x) => x.lineType),
          color: common(items, (x) => x.color),
        }}
        prefix="draft"
        layer={{
          value: common(items, (x) => x.annotationLayerId),
          on: (id) => id && upd({ annotationLayerId: id }),
        }}
        on={look}
      />
      {first.owner.kind === 'block' && (
        <RoleField role={common(items, (x) => x.role ?? null)} on={(role) => upd({ role })} />
      )}
      {hatches.length === items.length && <HatchFields v={sharedHatch(hatches)} prefix="draft" on={upd} />}
      {items.length === 1 && !isTextKind(first) && (
        <p class="muted" data-testid="draft-measure">
          {h ? `Plocha ${areaText(hatchArea(h))}` : `Délka ${Math.round(shapeLength(first.shape))} mm`}
        </p>
      )}
      <label class="check">
        <Tick
          testid="draft-locked"
          checked={common(items, (x) => x.locked)}
          on={(locked) => upd({ locked })}
        />
        <span title="Zamčenou kresbu kóta ani tah neposune (Shift+Z v editoru razítka a na výkrese)">
          {first.locked ? '🔒' : '🔓'} Zamčeno
        </span>
      </label>
      {items.length === 1 && <DraftToWall s={s} d={first} />}
      <ToBlock s={s} d={first} />
    </Section>
  );
}

/** Vytvořit blok z výběru (ED2, příklad 4): kresba půdorysu → symbol v Knihovně 2D. */
function ToBlock({ s, d }: { s: Session; d: DraftItem }) {
  if (d.owner.kind !== 'storey') return null;
  return (
    <button
      data-testid="draft-to-block"
      title="Klikni bod vložení; z vybrané kresby vznikne symbol v Knihovně 2D, kresba zůstane"
      onClick={() => s.setTool('blockFromSelection')}
    >
      Vytvořit blok z výběru
    </button>
  );
}
