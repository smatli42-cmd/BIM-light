// Dotaz na skříně (návrh nábytku N1): poloha, rozměry, nastavení rolí a dílce – stejná data jako info box.
// AI vidí totéž co UI (základ 15).
import { ATYP_NOTES } from '../cabinet/atyp.ts';
import { allCabinets } from '../cabinet/draw-view.ts';
import { furnitureCatalog } from '../cabinet/catalog.ts';
import { cabinetBox } from '../cabinet/frame.ts';
import { boardMaterialId } from '../cabinet/materials.ts';
import { ROLE_NAMES } from '../cabinet/roles.ts';
import { editorCutOf } from '../cabinet/editor-cut.ts';
import { autoDimLength, editorAutoDims } from '../cabinet/editor-auto-dims.ts';
import { CABINET_EDITOR_VIEWS } from '../cabinet/editor-view.ts';
import { slopeFromRoof, slopeOf } from '../cabinet/slope.ts';
import { S } from '../commands/schema.ts';
import { CommandFailure } from '../commands/types.ts';
import type { Cabinet } from '../cabinet/types.ts';
import type { Model } from '../model/types.ts';
import { defineQuery } from './types.ts';

const r1 = (v: number) => Math.round(v * 10) / 10;
const matName = (m: Model, id: string | null) => (id ? (m.materials[id]?.name ?? null) : null);

export const cabinetList = defineQuery<{ cabinetId?: string; storeyId?: string }, unknown>({
  name: 'cabinet.list',
  label: 'Skříně',
  description:
    'Skříně na míru: id, podlaží, označení atypu mark, název, library (odkaz na Moje atypy {itemId, version, name} nebo null), position (levý přední dolní roh), angle (°), ' +
    'elevation, size (šířka, výška, hloubka obálky dílců, mm), corpus (poslední parametry pomůcky), roles ' +
    '(role → materiál, dekor, hrana, tloušťka) a boards (dílce: id, role, název, natočení, roh x / y / z ' +
    'v lokální soustavě, length / width / thickness, materiál, závěs dvířek), slope (šikmina: offset od ' +
    'střechy, cover = zaklopení, manual = ruční šikmina se zámkem low / angle / height nebo null, roof = ' +
    'šikmina ze střechy v téže podobě nebo null, když skříň pod střechou není) a editorCut (poloha řezu ' +
    'v editoru skříně od levého boku, mm) a dims (vlastní kóty pohledů: id, view, a, b, offset), hiddenDims (smazané automatické kóty).',
  group: 'Nábytek',
  params: S.object({ cabinetId: S.id, storeyId: S.id }, []),
  run: (m: Model, p) =>
    allCabinets(m)
      .filter((c) => (!p.cabinetId || c.id === p.cabinetId) && (!p.storeyId || c.storeyId === p.storeyId))
      .map((c) => cabinetRow(m, c)),
});

export const cabinetGet = defineQuery<{ cabinetId: string }, unknown>({
  name: 'cabinet.get',
  label: 'Skříň podle id',
  description:
    'Jedna skříň podle id – stejné údaje jako položka cabinet.list (poloha, rozměry, corpus, role, dílce, šikmina, kóty).',
  group: 'Nábytek',
  params: S.object({ cabinetId: S.id }, ['cabinetId']),
  run: (m: Model, p) => {
    const c = allCabinets(m).find((x) => x.id === p.cabinetId);
    if (!c) throw new CommandFailure('not-found', `Skříň ${p.cabinetId} neexistuje`);
    return cabinetRow(m, c);
  },
});

/** Strana závěsu je uložená v dvířkách; corpus.hinge (zadání při vytvoření) se z nich dopočte. */
function corpusView(c: Cabinet) {
  const corpus = c.corpus;
  if (!corpus || corpus.doors !== 1) return corpus ?? null;
  const hinge = c.boards.find((b) => b.role === 'door')?.hinge;
  return hinge ? { ...corpus, hinge } : corpus;
}

function cabinetRow(m: Model, c: Cabinet) {
  const box = cabinetBox(c);
  return {
    id: c.id,
    storeyId: c.storeyId,
    mark: c.mark,
    name: c.name,
    status: c.status,
    library: c.library ?? null,
    position: { x: r1(c.position.x), y: r1(c.position.y) },
    angle: r1(c.angle),
    elevation: c.elevation,
    size: { width: r1(box.dx), height: r1(box.dz), depth: r1(box.dy) },
    corpus: corpusView(c),
    slope: { ...slopeOf(c), roof: slopeFromRoof(m, c) },
    editorCut: editorCutOf(c),
    dims: c.dims ?? [],
    hiddenDims: c.hiddenDims ?? [],
    roles: Object.fromEntries(
      Object.entries(c.roles).map(([role, r]) => [
        role,
        {
          ...r,
          roleName: ROLE_NAMES[role as keyof typeof ROLE_NAMES],
          material: matName(m, r.materialId),
        },
      ]),
    ),
    boards: c.boards.map((b) => ({
      ...b,
      roleName: ROLE_NAMES[b.role],
      material: matName(m, boardMaterialId(c, b)),
    })),
  };
}

export const cabinetAutoDimsQuery = defineQuery<{ cabinetId: string; view: 'front' | 'section' }, unknown>({
  name: 'cabinet.autoDims',
  label: 'Automatické kóty skříně',
  description:
    'Automatické kóty skříně v pohledu editoru view (front = čelo, section = řez): key (klíč pro ' +
    'cabinet.hideAutoDims), value (délka v mm), text („1/2“ u stejných čel), vertical. Smazané kóty chybí.',
  group: 'Nábytek',
  params: S.object({ cabinetId: S.id, view: S.enumOf(CABINET_EDITOR_VIEWS, 'pohled: front / section') }, [
    'cabinetId',
    'view',
  ]),
  run: (m: Model, p) => {
    const c = m.cabinets?.[p.cabinetId];
    if (!c) return [];
    return editorAutoDims(m, c, p.view).map((d) => ({
      key: d.key,
      value: autoDimLength(d),
      text: d.text,
      vertical: d.vertical,
    }));
  },
});

export const cabinetTypeList = defineQuery<Record<string, never>, unknown>({
  name: 'cabinetType.list',
  label: 'Knihovna skříní',
  description:
    'Typy skříní v knihovně skříní projektu (připomínka uživatele – uložit a vložit skříň): id, name, ' +
    'category (nabídka Nábytek), size (šířka, výška, hloubka, mm) a source (odkaz na knihovnu, když typ přišel z šablony). Vložení: cabinetType.place.',
  group: 'Nábytek',
  params: S.object({}, []),
  run: (m: Model) =>
    Object.values(m.cabinetTypes ?? {}).map((t) => {
      const c = t.body.corpus;
      return {
        id: t.id,
        name: t.name,
        category: t.category ?? 'custom',
        size: c ? { width: c.width, height: c.height, depth: c.depth } : null,
        source: t.source ?? null,
      };
    }),
});

export const furnitureCatalogQuery = defineQuery<{ search?: string }, unknown>({
  name: 'furniture.catalog',
  label: 'Nabídka Nábytek',
  description:
    'Nabídka Nábytek (po vzoru Revitu): druhy nábytku (cabinet, chair, table) → kategorie → položky ' +
    '(source template = vestavěná šablona, vložení cabinet.create + cabinet.fromTemplate; source type = typ ' +
    'z knihovny skříní, vložení cabinetType.place; source table = šablona stolu – parametry v cabinet.table › ' +
    'templates, vložení cabinet.createTable). search filtruje podle názvu (bez diakritiky).',
  group: 'Nábytek',
  params: S.object({ search: { type: 'string', description: 'hledaný text' } }, []),
  run: (m: Model, p) => furnitureCatalog(m, p.search ?? ''),
});

export const cabinetDrawingQuery = defineQuery<{ cabinetId: string }, unknown>({
  name: 'cabinet.drawing',
  label: 'Výkres atypu skříně',
  description:
    'Pohledy výkresu atypu (cabinet.createDrawingViews): půdorys (planViewId), pohled A (frontId), řez B ' +
    '(sectionId; sectionAt = poloha od levého konce, null = střed), další řezy sections [{id, name, mark, at}], legenda (legendId, výkaz – schedule.table), řetězové kóty pohledů (chains) a ustálené ' +
    'poznámky (notes). Chybějící pohled = null.',
  group: 'Nábytek',
  params: S.object({ cabinetId: S.id }, ['cabinetId']),
  run: (m: Model, p) => {
    const c = m.cabinets?.[p.cabinetId];
    if (!c) return null;
    const r = c.drawing ?? {};
    const ok = (id: string | undefined, rec: Readonly<Record<string, unknown>>) =>
      id && rec[id] ? id : null;
    const sec = (id: string | undefined) => {
      const s = id ? m.sections[id] : undefined;
      return s ? { id: s.id, name: s.name, mark: s.mark, chains: s.cabinetChains ?? false } : null;
    };
    return {
      mark: c.mark,
      planViewId: ok(r.planViewId, m.views),
      front: sec(r.frontId),
      section: sec(r.sectionId),
      sectionAt: r.sectionAt ?? null,
      sections: (r.sections ?? []).flatMap((x) => {
        const s = sec(x.id);
        return s ? [{ ...s, at: x.at }] : [];
      }),
      legendId: ok(r.legendId, m.schedules),
      notes: ATYP_NOTES,
    };
  },
});
