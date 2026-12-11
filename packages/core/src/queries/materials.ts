// Dotazy pro AI: knihovna šraf a materiály projektu (s počtem použití).
import { S } from '../commands/schema.ts';
import { HATCH_LIBRARY } from '../hatch/registry.ts';
import { materialFill, materialLines } from '../material/colors.ts';
import { materialUsage } from '../material/usage.ts';
import { joinRank, materialLevel } from '../join-priority/rank.ts';
import { catalogInProject, materialCatalog } from '../material/catalog.ts';
import { defineQuery } from './types.ts';

export const hatchList = defineQuery<Record<string, never>, unknown>({
  name: 'hatch.list',
  label: 'Knihovna šraf',
  description:
    'Vrátí knihovnu šraf v pořadí: id (např. hatch.zdivo), název, skupina, varianta které šrafy, ' +
    'plná (vyčerněná), jednotky (units: paper = kreslicí v mm na papíře pro řez, model = modelová v mm ' +
    'skutečnosti pro povrchovou šrafu materiálu), dílec modelové šrafy (module: šířka, výška, spára, vazba) ' +
    'a zda je kopie už v projektu; na konci vlastní šrafy projektu (hatch.create). Šrafa nese jen tvar, ' +
    'barva je u materiálu.',
  group: 'Materiál',
  params: S.object({}, []),
  run(m) {
    const own = Object.values(m.display.hatches).filter((h) => !HATCH_LIBRARY.some((l) => l.id === h.id));
    return [...HATCH_LIBRARY, ...own].map((h) => ({
      id: h.id,
      name: h.name,
      group: h.group,
      variantOf: h.variantOf ?? null,
      solid: !!h.solid,
      units: h.units ?? 'paper',
      module: h.module ?? null,
      inProject: !!m.display.hatches[h.id],
    }));
  },
});

export const materialList = defineQuery<Record<string, never>, unknown>({
  name: 'material.list',
  label: 'Materiály',
  description:
    'Vrátí materiály projektu: id, název, kategorie, barva, šrafa řezu (id), pero šrafy, povrchová šrafa ' +
    '(surfaceHatchId, natočení surfaceHatchAngle °, pero surfaceHatchPen), výsledné 2D barvy ' +
    'čar a výplně (odvozené nebo přepsané), průhlednost ve 3D, úroveň priority spojování (joinLevelId, výslovně / podle kategorie, joinRank = pořadí zdola), poznámka a použití ' +
    '(počet prvků a skladeb), fyzikální vlastnosti lambda λ W/(m·K), density ρ kg/m³, heatCapacity c ' +
    'J/(kg·K), mu μ (null = neurčeno) a původ v knihovně (source).',
  group: 'Materiál',
  params: S.object({}, []),
  run(m) {
    return Object.values(m.materials).map((x) => ({
      id: x.id,
      name: x.name,
      category: x.category,
      color: x.color,
      hatchId: x.hatchId,
      hatchPen: x.hatchPen,
      surfaceHatchId: x.surfaceHatchId ?? null,
      surfaceHatchAngle: x.surfaceHatchAngle ?? 0,
      surfaceHatchPen: x.surfaceHatchPen ?? 1,
      lines2D: materialLines(x),
      fill2D: materialFill(x),
      transparent3D: x.transparent3D,
      joinLevelId: materialLevel(m, x.id)?.id ?? null,
      joinLevelExplicit: x.joinLevelId !== null,
      joinRank: joinRank(m, x.id),
      lambda: x.lambda,
      density: x.density,
      heatCapacity: x.heatCapacity,
      mu: x.mu,
      note: x.note,
      usage: materialUsage(m, x.id),
      source: x.source ?? null,
    }));
  },
});

export const materialLibrary = defineQuery<Record<string, never>, unknown>({
  name: 'material.library',
  label: 'Knihovna materiálů',
  description:
    'Vrátí materiály knihoven (základní, úpravy povrchů, střechy, trámy): klíč pro material.load, knihovna, ' +
    'název, kategorie, barva, šrafa, lambda / density / heatCapacity / mu (orientační tabulkové hodnoty) ' +
    'a inProject = id materiálu projektu se stejným původem nebo názvem (null = v projektu není).',
  group: 'Materiál',
  params: S.object({}, []),
  run(m) {
    return materialCatalog().map((e) => ({
      key: e.key,
      library: e.library,
      name: e.material.name,
      category: e.material.category,
      color: e.material.color,
      hatchId: e.material.hatchId,
      surfaceHatchId: e.material.surfaceHatchId ?? null,
      lambda: e.material.lambda,
      density: e.material.density,
      heatCapacity: e.material.heatCapacity,
      mu: e.material.mu,
      inProject: catalogInProject(m, e)?.id ?? null,
    }));
  },
});
