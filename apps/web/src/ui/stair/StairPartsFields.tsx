// Díly typu schodiště podle konstrukce (připomínka uživatele 2026-12-02 – čtyři konstrukce, Revit Assembled
// stair: Tread / Riser / Stringer / Carriage / Landing): nášlapy (otevřené, tloušťka, přesah, materiál),
// schodnice (pod stupni: jedna / dvě, rovná / zubová; boční: tloušťka a výška plechu), podesta deskou / rámem.
// U monolitu jen podesta. Každá změna = stairType.update.
import type { StairType } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { Section } from '../infobox/Section.tsx';
import { MaterialField } from '../materials/MaterialPicker.tsx';
import { Num, Pick } from './StairFields.tsx';
import { WithPicture } from '../type-editor/OptionPicture.tsx';

const LAYOUT = [
  ['center', 'jedna středová'],
  ['sides', 'dvě pod okraji'],
] as const;
const SHAPE = [
  ['sawtooth', 'zubová (pilová)'],
  ['straight', 'rovná'],
] as const;
const LANDING = [
  ['slab', 'deska'],
  ['frame', 'rám s pochozí vrstvou'],
] as const;

export function StairPartsSections({ s, t }: { s: Session; t: StairType }) {
  const up = (p: Record<string, unknown>) => s.run('stairType.update', { typeId: t.id, ...p });
  const tr = (k: string, v: unknown) => up({ treads: { [k]: v } });
  const st = (k: string, v: unknown) => up({ stringers: { [k]: v } });
  const kind = t.structure;
  return (
    <>
      {kind !== 'slab' && (
        <Section title="Nášlapy" testid="stair-treads">
          <WithPicture first="treads.open">
            <label data-pic="treads.open">
              Otevřené stupně (bez podstupnic)
              <input
                type="checkbox"
                data-testid="stair-treads-open"
                checked={t.treads.open}
                onChange={(e) => tr('open', e.currentTarget.checked)}
              />
            </label>
            <Num
              label="Tloušťka nášlapu"
              testid="stair-treads-thickness"
              pic="treads.thickness"
              value={t.treads.thickness}
              on={(v) => tr('thickness', v)}
            />
            <Num
              label="Přesah nášlapu"
              testid="stair-treads-nosing"
              pic="treads.nosing"
              value={t.treads.nosing}
              on={(v) => tr('nosing', v)}
            />
            <MaterialField
              s={s}
              title="Materiál nášlapu"
              testid="stair-treads-material"
              pic="treads.materialId"
              value={t.treads.materialId ?? ''}
              empty="jako konstrukce"
              onPick={(v) => tr('materialId', v || null)}
            />
          </WithPicture>
        </Section>
      )}
      {(kind === 'carriage' || kind === 'stringers') && (
        <Section
          title={kind === 'carriage' ? 'Schodnice pod stupni' : 'Boční schodnice'}
          testid="stair-stringers"
        >
          <WithPicture first="stringers.width">
            {kind === 'carriage' && (
              <>
                <Pick
                  label="Počet"
                  testid="stair-stringers-layout"
                  pic="stringers.layout"
                  value={t.stringers.layout}
                  items={LAYOUT}
                  on={(v) => st('layout', v)}
                />
                <Pick
                  label="Tvar"
                  testid="stair-stringers-shape"
                  pic="stringers.shape"
                  value={t.stringers.shape}
                  items={SHAPE}
                  on={(v) => st('shape', v)}
                />
              </>
            )}
            <Num
              label="Tloušťka (plech / profil)"
              testid="stair-stringers-width"
              pic="stringers.width"
              value={t.stringers.width}
              on={(v) => st('width', v)}
            />
            <Num
              label="Výška kolmo ke sklonu"
              testid="stair-stringers-depth"
              pic="stringers.depth"
              value={t.stringers.depth}
              on={(v) => st('depth', v)}
            />
            <Num
              label="Odsazení od okraje ramene"
              testid="stair-stringers-inset"
              pic="stringers.inset"
              value={t.stringers.inset}
              on={(v) => st('inset', v)}
            />
            <MaterialField
              s={s}
              title="Materiál schodnic"
              testid="stair-stringers-material"
              pic="stringers.materialId"
              value={t.stringers.materialId ?? ''}
              empty="jako konstrukce"
              onPick={(v) => st('materialId', v || null)}
            />
          </WithPicture>
        </Section>
      )}
      <Section title="Podesta" testid="stair-landing">
        <WithPicture first="landing">
          <Pick
            label="Podesta"
            testid="stair-landing-kind"
            pic="landing"
            value={t.landing}
            items={LANDING}
            on={(v) => up({ landing: v })}
          />
        </WithPicture>
      </Section>
    </>
  );
}
