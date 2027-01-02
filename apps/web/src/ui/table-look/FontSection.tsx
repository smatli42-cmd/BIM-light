// Podrobnosti písma vybrané části, podbarvení řádků a zobrazení názvu.
import { LOOK_LIMITS, type TableValign } from '@bim-light/core';
import { Color, NumRow, Row } from './fields.tsx';
import { forPart, partLook, type Look } from './use-look.ts';

const VALIGN: readonly (readonly [TableValign, string])[] = [
  ['top', 'nahoru'],
  ['middle', 'na střed'],
  ['bottom', 'dolů'],
];
/** Barva druhých řádků, dokud si uživatel nevybere jinou. */
const ZEBRA = '#f0f2f5';

function Check(p: { id: string; label: string; on: boolean; set: (on: boolean) => void }) {
  return (
    <input
      type="checkbox"
      id={p.id}
      data-testid={p.id}
      aria-label={p.label}
      checked={p.on}
      onChange={(e) => p.set(e.currentTarget.checked)}
    />
  );
}

/** Písmena, prostrkání a svislé zarovnání; název má vlastní řádek, svisle se v něm nezarovnává. */
function PartRows({ l }: { l: Look }) {
  const p = partLook(l);
  const pictures = l.view?.places?.columns.some((c) => c.label && !l.def.fields.includes(c.key));
  return (
    <fieldset
      class="tl-fields"
      disabled={!l.pick.part}
      title={l.pick.part ? undefined : 'Klikni na část tabulky'}
    >
      <Row label="Velká písmena" for="table-look-upper">
        <Check
          id="table-look-upper"
          label="Velká písmena"
          on={p.upper}
          set={(upper) => l.set(forPart(l, { upper }))}
        />
      </Row>
      <NumRow
        label="Prostrkání"
        testid="table-look-spacing"
        value={p.spacing}
        min={LOOK_LIMITS.spacing.minimum}
        max={LOOK_LIMITS.spacing.maximum}
        step={0.05}
        on={(spacing) => l.set(forPart(l, { spacing }))}
      />
      {l.pick.part !== 'title' && (
        <Row label="Svisle">
          <select
            aria-label="Svislé zarovnání"
            data-testid="table-look-valign"
            value={p.valign ?? (pictures ? 'middle' : 'top')}
            onChange={(e) => l.set(forPart(l, { valign: e.currentTarget.value as TableValign }))}
          >
            {VALIGN.map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
        </Row>
      )}
    </fieldset>
  );
}

function Zebra({ l }: { l: Look }) {
  const { zebra } = l.style;
  return (
    <Row label="Podbarvit každý druhý řádek" for="table-look-zebra">
      <Check
        id="table-look-zebra"
        label="Podbarvit každý druhý řádek"
        on={zebra !== null}
        set={(on) => l.set({ zebra: on ? ZEBRA : null })}
      />
      <Color
        l={l}
        label="Barva druhých řádků"
        testid="table-look-zebra-color"
        value={zebra ?? ZEBRA}
        change={(color) => ({ zebra: color })}
      />
    </Row>
  );
}

/** Zapnout = jak ho píše styl; styl bez názvu nebo upravené písmo názvu ho píše písmem tabulky. */
const titleOn = (l: Look) =>
  l.base.title === 'none' || l.def.look?.over?.parts?.title ? 'own' : l.base.title;

export function FontSection({ l }: { l: Look }) {
  const table = !!l.view?.places;
  return (
    <section>
      <h3>Podrobnosti písma</h3>
      {(table || l.pick.part === 'title') && <PartRows l={l} />}
      {table && <Zebra l={l} />}
      <Row label="Zobrazit název tabulky" for="table-look-title">
        <Check
          id="table-look-title"
          label="Zobrazit název tabulky"
          on={l.style.title !== 'none'}
          set={(on) => l.set({ title: on ? titleOn(l) : 'none' })}
        />
      </Row>
    </section>
  );
}
