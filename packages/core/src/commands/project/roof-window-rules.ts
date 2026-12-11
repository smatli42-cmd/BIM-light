// Příkaz: hranice kontrol střešních oken v projektu (návrh střešních oken 3.5) – výška spodní a horní hrany
// nad podlahou a nejmenší odstup dvou oken. Kontroly jsou varování (dotaz roofWindow.list).
import { roofWindowRules } from '../../roof-window/checks.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';

type Params = { sillMin?: number; headMin?: number; gap?: number };

export const projectSetRoofWindowRules = defineCommand<Params>({
  name: 'project.setRoofWindowRules',
  label: 'Kontroly střešních oken',
  description:
    'Nastaví hranice kontrol střešních oken (mm): sillMin = nejnižší spodní hrana otevíravého okna nad ' +
    'podlahou (výchozí 850, zábrana proti vypadnutí), headMin = nejnižší horní hrana (výchozí 1850, výhled ' +
    'vestoje), gap = nejmenší odstup dvou oken v rovině (výchozí 100). Neuvedené hodnoty zůstanou.',
  group: 'Projekt',
  params: S.object(
    { sillMin: S.number('mm (0–3000)'), headMin: S.number('mm (0–4000)'), gap: S.number('mm (0–2000)') },
    [],
  ),
  run(model, p) {
    const next = { ...roofWindowRules(model), ...p };
    const ok = next.sillMin >= 0 && next.sillMin <= 3000 && next.headMin >= 0 && next.headMin <= 4000;
    if (!ok || !(next.gap >= 0 && next.gap <= 2000)) fail('invalid', 'Hranice mimo rozsah');
    return { model: { ...model, project: { ...model.project, roofWindowRules: next } } };
  },
});
