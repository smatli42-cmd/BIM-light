// Stránky Nastavit celé sestavy: Materiály, Označení a poloha, Kóty a výkres, Výpisy, Uložit do knihovny.
import {
  assemblyMembers,
  orderedMembers,
  sharedParts,
  worktopsOfAssembly,
  type BoardRole,
  type FurnitureAssembly,
  type Model,
  shownName,
} from '@bim-light/core';
import type { ComponentType } from 'preact';
import { PieceDrawingBox } from '../../piece-drawing/PieceDrawingBox.tsx';
import { SaveAtypButton } from '../../atyp-library/SaveAtypButton.tsx';
import { Txt } from '../../cabinet/fields.tsx';
import { openLegend, show3d } from '../../cabinet-editor/head-actions.ts';
import { fittingsText } from '../../cabinet-panel/groups-adv.tsx';
import { plural } from '../../cabinet-panel/summary.ts';
import { MaterialRow } from '../../item-place/MaterialRow.tsx';
import { wallDrawing } from '../../infobox/CoveringDrawing.tsx';
import { Act, Grid, Note, Section, Tile } from '../parts.tsx';
import { itemName } from '../selection.ts';
import type { AsmSetting } from './catalog.ts';
import { appliancesIn, hoodsOver, itemsOnTop, type Asm } from './deck.ts';
import { markIn } from './names.ts';
import { AsmTile, type AsmCtx } from './parts.tsx';

type Page = ComponentType<{ x: AsmCtx }>;

const ROLES: readonly (readonly [string, string, readonly BoardRole[]])[] = [
  ['korpus', 'Korpusy', ['carcass', 'shelfFixed', 'shelfAdjustable']],
  ['cela', 'Čela', ['door', 'drawerFront']],
  ['zada', 'Záda', ['back']],
  ['sokl', 'Sokl', ['plinth']],
];

/** Společný materiál rolí všech kusů; null = kusy ho mají různý. */
export function commonMaterial(m: Model, a: FurnitureAssembly, roles: readonly BoardRole[]) {
  const all = assemblyMembers(m, a).flatMap((c) =>
    roles.filter((r) => c.boards.some((b) => b.role === r)).map((r) => c.roles[r]?.materialId ?? null),
  );
  return { used: all.length > 0, one: all.every((v) => v === all[0]) ? (all[0] ?? null) : undefined };
}

const Materials: Page = ({ x: { s, a } }) => {
  const m = s.model;
  return (
    <>
      <div>
        {ROLES.map(([key, label, roles]) => {
          const v = commonMaterial(m, a, roles);
          if (!v.used) return null;
          return (
            <MaterialRow
              key={key}
              s={s}
              testid={`asm-mat-${key}`}
              label={v.one === undefined ? `${label} (teď různé)` : label}
              value={v.one}
              on={(materialId) => s.run('assembly.setMaterial', { assemblyId: a.id, roles, materialId })}
            />
          );
        })}
        {worktopsOfAssembly(m, a).map((w) => (
          <MaterialRow
            key={w.id}
            s={s}
            testid={`asm-mat-${w.mark}`}
            label={`Pracovní deska ${w.mark}`}
            value={w.materialId}
            on={(materialId) => s.run('worktop.update', { worktopId: w.id, materialId })}
          />
        ))}
      </div>
      <Note>Platí pro všechny kusy najednou. Jiný materiál jednoho kusu nastavíte v jeho editoru.</Note>
    </>
  );
};

const Place: Page = ({ x: { s, a } }) => (
  <>
    <Txt
      label="Název"
      testid="asm-name"
      value={a.name}
      on={(name) => s.run('assembly.setName', { assemblyId: a.id, name })}
    />
    <Note>
      Označení {a.mark || '–'}, kusy{' '}
      {orderedMembers(s.model, a)
        .map((c) => markIn(s.model, a, c))
        .join(', ')}
      . Sestava se posouvá a otáčí v půdorysu projektu.
    </Note>
  </>
);

const Drawing: Page = ({ x }) => {
  const { s, a } = x;
  const wall = wallDrawing(s, a);
  return (
    <>
      <Grid>
        <AsmTile x={x} id="kota" />
        <Tile testid="cm-legend" name="Legenda dílců" pic="vypis" run={() => openLegend(s)} />
        <Tile testid="cm-3d" name="Ukázat ve 3D" pic="ve3d" run={() => show3d(s, false)} />
        <Tile testid="cm-3d-open" name="Ve 3D otevřená" pic="ve3d" run={() => show3d(s, true)} />
      </Grid>
      <Section title="Výkres kusu">
        <PieceDrawingBox key={a.id} s={s} id={a.id} />
      </Section>
      {wall && (
        <Section title="Stěna za sestavou">
          <Act testid="asm-wall-drawing" full run={wall}>
            Výkres obkladu stěny
          </Act>
        </Section>
      )}
    </>
  );
};

/** Spotřebiče v kusech, na desce a nad ní. */
function appliancesOf({ s, a }: Asm) {
  const m = s.model;
  const tops = worktopsOfAssembly(m, a);
  const on = tops.flatMap((w) => [...itemsOnTop(m, w), ...hoodsOver(m, w)]);
  return [
    ...assemblyMembers(m, a).flatMap((c) =>
      appliancesIn(m, c.id).map((f) => [f.id, f.kind, f.mark] as const),
    ),
    ...on.map((it) => [it.id, itemName(m, it), it.mark] as const),
  ];
}

const Line = ({ name, value }: { name: string; value: string }) => (
  <div class="cp-fit">
    <span>{name}</span>
    <b>{value}</b>
  </div>
);

const Lists: Page = ({ x }) => {
  const { s, a } = x;
  const m = s.model;
  const pieces = [...orderedMembers(m, a), ...sharedParts(m, a.id)];
  const apps = appliancesOf(x);
  return (
    <>
      <Grid>
        <Tile
          testid="asm-list-boards"
          name="Dílce"
          note="tabulka s hranami"
          pic="vypis"
          run={() => openLegend(s)}
        />
      </Grid>
      <Section title="Dílce">
        <div data-testid="asm-list-parts">
          {pieces.map((c) => (
            <Line
              key={c.id}
              name={`${markIn(m, a, c)} ${shownName(m, c)}`}
              value={plural(c.boards.length, 'dílec', 'dílce', 'dílců')}
            />
          ))}
        </div>
      </Section>
      <Section title="Kování">
        <div data-testid="asm-list-fittings">
          {orderedMembers(m, a).map((c) => (
            <Line key={c.id} name={markIn(m, a, c)} value={fittingsText(c)} />
          ))}
        </div>
      </Section>
      <Section title="Spotřebiče">
        <div data-testid="asm-list-appliances">
          {apps.map(([id, name, mark]) => (
            <Line key={id} name={name} value={mark ?? ''} />
          ))}
          {!apps.length && <Note>V sestavě není žádný spotřebič.</Note>}
        </div>
      </Section>
    </>
  );
};

const Save: Page = ({ x: { s, a } }) => (
  <Section title="Moje atypy">
    <SaveAtypButton
      s={s}
      id={a.id}
      kind="assembly"
      link={a.library}
      suggest={[a.mark, a.name].filter(Boolean).join(' ') || 'Nábytková sestava'}
      testid="asm-save-library"
    />
    <Note>Uloží se celá sestava i s deskou, společnými díly a spotřebiči.</Note>
  </Section>
);

export const ASM_SET_PAGES: Readonly<Record<AsmSetting, Page>> = {
  materialy: Materials,
  poloha: Place,
  vykres: Drawing,
  vypisy: Lists,
  ulozit: Save,
};
