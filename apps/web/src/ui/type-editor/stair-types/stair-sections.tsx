// Sekce typu schodiště (docs/maketa-editor-typu-ostatni.md 2.6): Konstrukce a díly, Uložení dole a nahoře, Stupně,
// Kresba v půdorysu, Vlastnosti a výpis.
import type { StairStructure } from '@bim-light/core';
import { comma1 } from '../../beam-picture/index.ts';
import { Pick, Row, Value } from '../../field-picture/parts.tsx';
import { cutTile, STRUCTURE_TILES } from '../../stair-picture/index.ts';
import { IconNote, MaterialRow, MaterialsLink, Note } from '../layer-types/controls.tsx';
import type { MemberCtx } from '../member-types/ctx.ts';
import { Check, TextField, Tiles } from '../shell/inputs.tsx';
import { Num } from '../shell/num.tsx';
import type { TypeSection } from '../shell/types.ts';
import { Ends } from './ends-section.tsx';
import { partRows, structureOf } from './part-rows.ts';
import { PartList, type P } from './PartList.tsx';
import { PartEnd } from './PartMenu.tsx';
import { pickedRow } from './pick-part.ts';
import { CUT_NAMES, rowView, stairSums, stepLength, VIEW_CUT } from './stair-fields.ts';

const STRUCTURES: readonly (readonly [StairStructure, string, string])[] = [
  ['slab', 'deska', STRUCTURE_TILES.slab],
  ['carriage', 'schodnice\npod stupni', STRUCTURE_TILES.carriage],
  ['stringers', 'schodnice\npo stranách', STRUCTURE_TILES.stringers],
  ['cantilever', 'stupně\nze zdi', STRUCTURE_TILES.cantilever],
];

function Parts({ c, t }: P) {
  const structure = structureOf(t);
  return (
    <>
      <div class="mt-cuts">
        <Tiles
          label="Nosná konstrukce"
          testid="stair-structure"
          k="kind"
          v="re"
          cols={4}
          items={STRUCTURES}
          value={structure}
          onPick={(v) => void c.s.run('stairType.setStructure', { typeId: t.id, structure: v })}
        />
      </div>
      {structure === '' && (
        <Note testid="stair-spindle-note">
          Stupně nese vřeteno. Volba nahoře ho nahradí jinou nosnou konstrukcí.
        </Note>
      )}
      <PartList c={c} t={t} />
      <PartEnd c={c} t={t} />
    </>
  );
}

function Steps({ c, t }: P) {
  const rules = Object.values(c.m.stairRules).map(
    (r) => [r.id, r.verified ? r.name : `${r.name} (k ověření)`] as const,
  );
  const headroom = c.m.stairRules[t.rulesId]?.headroomMin;
  return (
    <>
      <Row label="Pravidla" box>
        <Pick
          testid="stair-type-rules"
          value={t.rulesId}
          options={rules}
          onPick={(rulesId) => void c.update({ rulesId })}
        />
      </Row>
      <Num c={c} id="stair-type-riser-max" />
      <Num c={c} id="stair-type-tread-min" />
      <Value label="2 × výška + šířka" testid="stair-type-step">
        {comma1(stepLength(t))} mm
      </Value>
      <Note>
        Počet stupňů a přesná výška vyjdou z výšky podlaží.
        {headroom ? ` Průchod nad stupni hlídá kontrola: nejméně ${headroom.toLocaleString('cs')} mm.` : ''}
      </Note>
    </>
  );
}

const SHOW = [
  ['both', 'obě části'],
  ['below', 'jen pod řezem'],
  ['above', 'jen nad řezem'],
  ['all', 'celé plně, bez řezu'],
] as const;
const CUTS = (['default', 'double', 'single', 'none'] as const).map(
  (k) => [k, CUT_NAMES[k], cutTile(k)] as const,
);

function Plan({ c, t }: P) {
  const set = (patch: object) => void c.update({ plan: patch });
  const own = t.plan.cutAbove !== null;
  const cut = t.plan.show !== 'all';
  return (
    <>
      <Row label="Zobrazit" k="pbelow pabove" v="pl" box>
        <Pick testid="stair-type-show" value={t.plan.show} options={SHOW} onPick={(show) => set({ show })} />
      </Row>
      {cut && (
        <>
          <Row label="Rovina řezu" k="pcutz pcut" v="pl" box>
            <Pick
              testid="stair-type-cut-own"
              value={own ? 'own' : 'view'}
              options={[
                ['view', 'jako pohled'],
                ['own', 'vlastní výška'],
              ]}
              onPick={(v) => set({ cutAbove: v === 'own' ? VIEW_CUT : null })}
            />
          </Row>
          <Num c={c} id="stair-type-cut" />
          <Tiles
            label="Čára řezu"
            testid="stair-type-cut-line"
            k="pcut"
            v="pl"
            cols={4}
            items={CUTS}
            value={t.plan.cutLine}
            onPick={(cutLine) => set({ cutLine })}
          />
          <Num c={c} id="stair-type-angle" />
        </>
      )}
      <Check
        testid="stair-type-walkline"
        label="Výstupní čára se šipkou"
        k="walk"
        v="pl"
        on={t.plan.walkline}
        onSet={(walkline) => set({ walkline })}
      />
    </>
  );
}

const Props = ({ c, t }: P) => (
  <>
    <Row label="Popis do výpisu">
      <TextField
        key={t.id}
        testid="stair-type-description"
        value={t.description ?? t.name}
        onSet={(description) => void c.update({ description })}
      />
    </Row>
    <Value label="Třída IFC" testid="stair-type-ifc">
      IfcStairType
    </Value>
    <MaterialRow
      s={c.s}
      title="Materiál typu"
      testid="stair-type-material"
      label="materiál typu"
      value={t.materialId ?? ''}
      none="bez materiálu"
      onPick={(v) => void c.update({ materialId: v || null })}
    />
    <Note>Platí pro díly, které nemají vlastní materiál.</Note>
    <IconNote icon="hatch">
      Barvy a šrafy se berou z materiálu. <MaterialsLink s={c.s} id={t.materialId ?? ''} />
    </IconNote>
  </>
);

export function stairSections(c: MemberCtx): TypeSection[] {
  const t = c.m.stairTypes[c.id];
  if (!t) return [];
  const sum = stairSums(c.m, t);
  const p = { c, t };
  const keys = partRows(t).map((r) => r.k);
  return [
    {
      ...{ id: 'parts', icon: 'layers', title: 'Konstrukce a díly', sum: sum.parts },
      ...{ view: rowView(pickedRow(c.s, t)), keys: ['kind under sh nose ext body', ...keys].join(' ') },
      body: () => <Parts {...p} />,
    },
    {
      ...{ id: 'ends', icon: 'extend', title: 'Uložení dole a nahoře', sum: sum.ends, view: 're' },
      ...{ keys: 'foot head', body: () => <Ends {...p} /> },
    },
    {
      ...{ id: 'rules', icon: 'stair', title: 'Stupně', sum: sum.rules, view: 'st' },
      ...{ keys: 'rise go', body: () => <Steps {...p} /> },
    },
    {
      ...{ id: 'plan', icon: 'eye', title: 'Kresba v půdorysu', sum: sum.plan, view: 'pl' },
      ...{ keys: 'pbelow pabove pcutz pcut pang walk', body: () => <Plan {...p} /> },
    },
    {
      ...{ id: 'props', icon: 'contents', title: 'Vlastnosti a výpis', sum: sum.props, view: 'd3' },
      ...{ keys: '', body: () => <Props {...p} /> },
    },
  ];
}
