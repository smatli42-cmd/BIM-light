// Vlastní vzhled vybraných stěn (rozhodnutí 4, základ 11 patra 5 a 6): barva, typ a tloušťka čáry, výplň a šrafa
// jen těchto prvků – všude, nebo jen v tomto pohledu. Příkaz element.setGraphicOverride; u místnosti, která má barvu
// výplně ve Vlastnostech, jen poznámka a návrat.
import type { GraphicEffect, Id, LineType, Wall } from '@bim-light/core';
import { useState } from 'preact/hooks';
import { oneStep } from '../../session/history.ts';
import type { Session } from '../../session/session.ts';
import { Button } from '../kit/Button.tsx';
import { ColorPicker, LineTypePicker, WidthPicker } from '../line-pick/LinePickers.tsx';
import { PreviewSelect } from '../line-pick/PreviewSelect.tsx';
import { inPlan } from './DimItems.tsx';
import { HATCH_PEN, hatchOptions, lookText, ownLook, withoutLook } from './own-look.ts';
import { Section } from './Section.tsx';
import { slovo } from '../../session/sada-okna.ts';

const BY_STYLE = slovo('podle stylu', 'podle sady');

/** Co je jinak než ve stylu a návrat; bez vlastního vzhledu nic. */
export function OwnLookNote({ s, ids }: { s: Session; ids: readonly Id[] }) {
  const text = lookText(s, ids);
  if (!text) return null;
  return (
    <div class="own-look" data-testid="own-look-note">
      <span>
        <b>Vlastní vzhled</b> {text}
      </span>
      <Button small testid="own-look-reset" onClick={() => withoutLook(s, ids)}>
        {slovo('Vrátit podle stylu', 'Vrátit podle sady')}
      </Button>
    </div>
  );
}

type Scope = 'all' | 'view';

function ScopeSeg({ value, onPick }: { value: Scope; onPick: (v: Scope) => void }) {
  return (
    <div class="seg" role="group" aria-label="Kde vlastní vzhled platí">
      {(['all', 'view'] as const).map((v) => (
        <button
          key={v}
          type="button"
          data-testid={`own-look-${v}`}
          aria-pressed={value === v}
          onClick={() => onPick(v)}
        >
          {v === 'all' ? 'Všude' : 'Jen tento pohled'}
        </button>
      ))}
    </div>
  );
}

/** Změna jedné vlastnosti; ostatní vlastní hodnoty každé stěny zůstanou. null = podle stylu. */
function patchLook(s: Session, ids: readonly Id[], view: boolean, patch: Record<string, unknown>) {
  oneStep(s, 'Vlastní vzhled prvku', () => {
    for (const id of ids) {
      const next = Object.fromEntries(
        Object.entries({ ...ownLook(s, id, view), ...patch }).filter(([k, v]) => v !== null || !(k in patch)),
      );
      s.run('element.setGraphicOverride', {
        elementIds: [id],
        effect: Object.keys(next).length ? next : null,
        ...(view && { viewId: s.viewId }),
      });
    }
  });
}

function LookFields(p: { s: Session; look: GraphicEffect; set: (patch: Record<string, unknown>) => void }) {
  const { s, look, set } = p;
  const hatch = look.hatch;
  const hatchId = typeof hatch === 'object' ? hatch.hatchId : null;
  return (
    <div class="line-props own-look-fields">
      <span class="lp-name">Barva čar</span>
      <ColorPicker
        value={look.lineColor ?? null}
        testid="own-look-color"
        nullLabel={BY_STYLE}
        on={(lineColor) => set({ lineColor })}
      />
      <span class="lp-name">Typ čáry</span>
      <LineTypePicker
        value={look.lineType ?? null}
        testid="own-look-linetype"
        nullLabel={BY_STYLE}
        on={(t) => set({ lineType: t as LineType | null })}
      />
      <span class="lp-name">Obrys v řezu</span>
      <WidthPicker
        s={s}
        value={look.cutPen ?? null}
        testid="own-look-width"
        nullLabel={BY_STYLE}
        on={(cutPen) => set({ cutPen })}
      />
      <span class="lp-name">Výplň</span>
      <ColorPicker
        value={look.fillColor ?? null}
        testid="own-look-fill"
        nullLabel={BY_STYLE}
        on={(fillColor) => set({ fillColor })}
      />
      <span class="lp-name">Šrafa</span>
      <PreviewSelect
        value={hatchId}
        label="Šrafa"
        testid="own-look-hatch"
        options={hatchOptions(s, BY_STYLE)}
        on={(id) => set({ hatch: id && { hatchId: id, pen: HATCH_PEN, lineColor: null } })}
      />
    </div>
  );
}

/** Sekce v info boxu vybraných stěn. */
export function OwnLookSection({ s, walls }: { s: Session; walls: readonly Wall[] }) {
  const ids = walls.map((w) => w.id);
  const plan = inPlan(s);
  const inView = plan && ids.some((id) => ownLook(s, id, true));
  const [scope, setScope] = useState<Scope>(inView ? 'view' : 'all');
  const view = plan && scope === 'view';
  return (
    <Section
      title="Vlastní vzhled"
      testid="own-look"
      info={slovo(
        'Barva, čára a šrafa jen vybraných stěn. Přebije styl i pravidla; v pohledu má přednost úprava jen pro tento pohled.',
        'Barva, čára a šrafa jen vybraných stěn. Přebije sadu i pravidla; v pohledu má přednost úprava jen pro tento pohled.',
      )}
    >
      <OwnLookNote s={s} ids={ids} />
      {plan && <ScopeSeg value={scope} onPick={setScope} />}
      <LookFields
        s={s}
        look={ownLook(s, ids[0] ?? '', view) ?? {}}
        set={(patch) => patchLook(s, ids, view, patch)}
      />
    </Section>
  );
}
