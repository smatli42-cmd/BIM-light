// Editor typů › Střechy – přesah jen z části skladby (pokyn uživatele 2026-12-01, návrh P1 + P2): u vrstvy
// „V přesahu“ (auto / pokračuje / končí u stěny) a u typu hranice přesahu a podbití okapu a štítu. Model
// mění jen příkazy roofType.setLayerOverhang / roofType.setOverhang (stejně jako AI).
import { layerOverhang, type RoofType, type Soffit, type WallLayer } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { NumberInput } from '../NumberInput.tsx';

const LABEL = { continue: 'pokračuje', stop: 'končí u stěny' } as const;

/** Volba „V přesahu“ u vrstvy skladby střechy. */
export function LayerOverhangChoice(p: {
  s: Session;
  typeId: string;
  layers: readonly WallLayer[];
  i: number;
}) {
  const own = p.layers[p.i]?.overhang;
  const auto =
    LABEL[
      layerOverhang(
        p.layers.map(({ overhang: _o, ...l }) => l),
        p.i,
      )
    ];
  return (
    <label class="type-layer-more">
      V přesahu
      <select
        data-testid={`layer-overhang-${p.i}`}
        value={own ?? 'auto'}
        onChange={(e) =>
          p.s.run('roofType.setLayerOverhang', {
            typeId: p.typeId,
            layerIndex: p.i,
            overhang: e.currentTarget.value,
          })
        }
      >
        <option value="auto">auto ({auto})</option>
        <option value="continue">{LABEL.continue}</option>
        <option value="stop">{LABEL.stop}</option>
      </select>
    </label>
  );
}

function SoffitMaterial(p: { s: Session; value: string; onPick: (id: string) => void }) {
  return (
    <label>
      Materiál
      <select value={p.value} onChange={(e) => p.onPick(e.currentTarget.value)}>
        {Object.values(p.s.model.materials).map((m) => (
          <option key={m.id} value={m.id}>
            {m.name}
          </option>
        ))}
      </select>
    </label>
  );
}

function SoffitFields(p: { s: Session; type: RoofType; which: 'eave' | 'gable'; label: string }) {
  const v: Soffit | null = p.type.overhang?.[p.which] ?? null;
  const set = (x: Partial<Soffit> | null) =>
    p.s.run('roofType.setOverhang', { typeId: p.type.id, [p.which]: x });
  return (
    <fieldset class="te-soffit" data-testid={`soffit-${p.which}`}>
      <label class="check">
        <input
          type="checkbox"
          data-testid={`soffit-${p.which}-on`}
          checked={!!v}
          onChange={(e) => set(e.currentTarget.checked ? {} : null)}
        />
        {p.label}
      </label>
      {v && (
        <>
          <SoffitMaterial s={p.s} value={v.materialId} onPick={(materialId) => set({ materialId })} />
          <label>
            Tloušťka (mm)
            <NumberInput
              testid={`soffit-${p.which}-thickness`}
              value={v.thickness}
              onSet={(t) => set({ thickness: t })}
            />
          </label>
          {p.which === 'eave' && (
            <label>
              Poloha
              <select
                data-testid="soffit-eave-placement"
                value={v.placement}
                onChange={(e) => set({ placement: e.currentTarget.value as Soffit['placement'] })}
              >
                <option value="parallel">rovnoběžně s krokvemi</option>
                <option value="horizontal">vodorovně</option>
              </select>
            </label>
          )}
        </>
      )}
    </fieldset>
  );
}

/** Přesah a podbití typu střechy. */
export function RoofOverhangSection({ s, type }: { s: Session; type: RoofType }) {
  return (
    <div class="te-composition" data-testid="roof-overhang">
      <p class="muted">
        Přesah: vrstvy „končí u stěny“ se zastaví na hranici přesahu (líc zdi = referenční čára), ostatní jdou
        až k čelu okapu a štítu.
      </p>
      <label>
        Hranice přesahu od líce zdi (mm, + ven)
        <NumberInput
          testid="overhang-offset"
          value={type.overhang?.offset ?? 0}
          onSet={(offset) => s.run('roofType.setOverhang', { typeId: type.id, offset })}
        />
      </label>
      <SoffitFields s={s} type={type} which="eave" label="Podbití okapu" />
      <SoffitFields s={s} type={type} which="gable" label="Podbití štítu" />
    </div>
  );
}
