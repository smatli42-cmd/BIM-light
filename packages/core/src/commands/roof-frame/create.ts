// Příkazy generátoru krovu (S4b): vytvoření a změna nastavení – OK v okně průvodce i změna v info boxu je
// jeden příkaz (jedno Undo). Parametry vznikají z popisu polí (roof-frame/params.ts, základ 15).
import type { Model } from '../../model/types.ts';
import { defaultFrameSettings } from '../../roof-frame/defaults.ts';
import { frameOfRoof, generateFrame } from '../../roof-frame/generate.ts';
import { FRAME_FIELDS, FRAME_SETTINGS_SCHEMA } from '../../roof-frame/params.ts';
import { FRAME_PRESETS, presetPatch, type FramePreset } from '../../roof-frame/params-trusses.ts';
import type { RoofFrame, RoofFrameSettings } from '../../roof-frame/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { roofOf } from '../roof/shared.ts';

export type FrameSettingsParams = Partial<RoofFrameSettings>;

/** Nastavení po změně; typy trámů musí v projektu existovat. */
export function mergeSettings(m: Model, base: RoofFrameSettings, p: FrameSettingsParams): RoofFrameSettings {
  const next: Record<string, unknown> = { ...base };
  for (const f of FRAME_FIELDS) {
    const v = p[f.key];
    if (v === undefined) continue;
    if (f.kind === 'beamType' && !m.beamTypes[v as string])
      fail('not-found', `Typ trámu ${String(v)} neexistuje (${f.label})`);
    next[f.key] = v;
  }
  return next as unknown as RoofFrameSettings;
}

const PRESET = S.enumOf(
  FRAME_PRESETS,
  'předvolba skladby: standing2 = stojatá stolice se 2 vaznicemi na sloupcích (vzpěry, dolní a horní kleštiny, ' +
    'hambalek; bez vrcholové vaznice a samostatných kleštin), lying2 = ležatá stolice (šikmé sloupky, rozpěra, ' +
    'pásky k rozpěře, kleštiny přes rozpětí) – zadaná pole ji přepíšou',
);

export const roofFrameCreate = defineCommand<{ roofId: string; preset?: FramePreset } & FrameSettingsParams>({
  name: 'roofFrame.create',
  label: 'Vytvořit krov',
  description:
    'Vytvoří generátor krovu na střeše roofId (Archicad průvodce krovem): pozednice, krokve v rozteči ' +
    '(námětky mezi nárožím / úžlabím), vrcholová vaznice, nárožní a úžlabní krokve, kleštiny nebo vazný ' +
    'trám ve výšce k podlaží. Nezadaná pole = výchozí (krokve podle tloušťky nosné vrstvy, rozteč 900). ' +
    'Trámy se přepočítají při každé změně střechy; ručně upravený trám se zamkne. Vrací id generátoru.',
  group: 'Krov',
  icon: 'beam',
  params: S.object({ roofId: S.id, preset: PRESET, ...FRAME_SETTINGS_SCHEMA }, ['roofId']),
  run(model, p, ctx) {
    const roof = roofOf(model, p.roofId);
    if (frameOfRoof(model, roof.id))
      fail('invalid', 'Střecha už krov má – změň ho příkazem roofFrame.update');
    const { roofId: _r, preset, ...own } = p;
    const rest = { ...(preset ? presetPatch(preset) : {}), ...own };
    const frame: RoofFrame = {
      id: ctx.newId(),
      roofId: roof.id,
      variant: ctx.variant,
      settings: mergeSettings(model, defaultFrameSettings(model, roof), rest),
      removed: [],
    };
    const m = { ...model, roofFrames: { ...model.roofFrames, [frame.id]: frame } };
    return { model: generateFrame(m, frame, ctx.newId), created: [frame.id] };
  },
});
