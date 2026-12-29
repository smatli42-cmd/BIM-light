// Sekce Kování a Vlastnosti a výpis.
import { defaultLabelType, type WindowHardware, type WindowProps } from '@bim-light/core';
import { openLabelType } from '../../label-editor/state.ts';
import { LinkBtn, Row } from '../../field-picture/parts.tsx';
import { handleTile, lockTile, rosetteTile } from '../../window-picture/hardware-tiles.ts';
import { Check, TextField } from '../shell/inputs.tsx';
import type { TypeSection } from '../shell/types.ts';
import { Choice, Num, type TypeCtx } from './controls.tsx';
import { handleOptions, LOCKS, ROSETTES } from './options.ts';
import { hardwareSum, propsSum } from './summary.ts';

function Extras({ c, h }: { c: TypeCtx; h: WindowHardware }) {
  const set = (p: Partial<WindowHardware>) => c.set({ hardware: p });
  return (
    <>
      <span class="ts-checks start">
        <Check testid="tf-closer" label="Samozavírač" on={h.closer} onSet={(closer) => set({ closer })} />
        <Check
          testid="tf-ventilation"
          label="Mikroventilace"
          on={h.ventilation}
          onSet={(ventilation) => set({ ventilation })}
        />
        <Check
          testid="tf-child-lock"
          label="Dětská pojistka"
          on={h.childLock}
          onSet={(childLock) => set({ childLock })}
        />
      </span>
      <Row label="Výrobek kování">
        <TextField
          testid="tf-hardware-product"
          value={h.product}
          placeholder="výrobce a řada"
          onSet={(product) => set({ product: product.trim() })}
        />
      </Row>
    </>
  );
}

function Numbers({ c }: { c: TypeCtx }) {
  return (
    <>
      <Num c={c} id="handleH" />
      <Num c={c} id="hinges" />
      {c.t.roof && (
        <p class="fp-note">Náhled kreslí ovládání podle sekce Montáž ve střeše; kyvné okno závěsy nemá.</p>
      )}
    </>
  );
}

function HardwareBody({ c }: { c: TypeCtx }) {
  const h = c.t.hardware;
  const handles = handleOptions(c.t);
  return (
    <>
      <Choice
        c={c}
        id="handle"
        label="Klika / madlo"
        k="handle hh"
        v="el"
        cols={Math.min(4, handles.length)}
        options={handles}
        value={h.handle}
        draw={handleTile}
        patch={(handle) => ({ hardware: { handle } })}
      />
      <Choice
        c={c}
        id="rosette"
        label="Rozeta / štít"
        k="rosette handle"
        v="el"
        cols={4}
        options={ROSETTES}
        value={h.rosette}
        draw={rosetteTile}
        patch={(rosette) => ({ hardware: { rosette } })}
      />
      <Choice
        c={c}
        id="lock"
        label="Zámek"
        k="lock"
        v="el"
        cols={4}
        options={LOCKS}
        value={h.lock}
        draw={lockTile}
        patch={(lock) => ({ hardware: { lock } })}
      />
      <Numbers c={c} />
      <Extras c={c} h={h} />
    </>
  );
}

export const hardwareSection = (c: TypeCtx): TypeSection => ({
  id: 'hw',
  icon: 'lock',
  title: 'Kování',
  sum: hardwareSum(c.t),
  view: 'el',
  keys: 'handle hh hinges rosette lock',
  body: () => <HardwareBody c={c} />,
});

const PROPS: readonly (readonly [keyof WindowProps, string, string?])[] = [
  ['reference', 'Reference'],
  ['product', 'Výrobek', 'výrobce a řada'],
  ['lintel', 'Překlad (text do výpisu)'],
  ['glazing', 'Zasklení'],
  ['thermal', 'Uw [W/m²K]'],
  ['fire', 'Požární odolnost'],
  ['security', 'Bezpečnostní třída'],
  ['acoustic', 'Akustická třída'],
  ['note', 'Poznámka'],
];

function PropsBody({ c }: { c: TypeCtx }) {
  const spot = c.t.kind === 'door' ? 'door.tag' : 'window.tag';
  const labels = () => (openLabelType(c.s, defaultLabelType(c.s.model.display, spot).id), c.s.changed());
  return (
    <>
      {PROPS.map(([key, label, placeholder]) => (
        <Row key={key} label={label} {...(key === 'glazing' ? { k: 'glazing', v: 'el' } : {})}>
          <TextField
            testid={`window-prop-${key}`}
            value={c.t.props[key]}
            {...(placeholder ? { placeholder } : {})}
            onSet={(v) => c.set({ props: { [key]: v.trim() } })}
          />
        </Row>
      ))}
      <p class="fp-note">
        Vzhled značky a popisek ve výkresu:{' '}
        <LinkBtn testid="type-labels" icon="draft-label" onClick={labels}>
          Popisky…
        </LinkBtn>
      </p>
    </>
  );
}

export const propsSection = (c: TypeCtx): TypeSection => ({
  id: 'props',
  icon: 'contents',
  title: 'Vlastnosti a výpis',
  sum: propsSum(c.t),
  view: 'd3',
  keys: '',
  body: () => <PropsBody c={c} />,
});
