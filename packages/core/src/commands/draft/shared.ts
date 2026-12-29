// Společné části příkazů 2D kresby: hledání položky, kontrola před uložením (vlastník, skupina anotací,
// pero, šrafa z knihovny se zkopíruje do projektu – základ 21), schémata parametrů pro AI (základ 15).
import { labelsToKeys } from '../../sheet/field-text.ts';
import {
  DRAFT_ROLES,
  isPaperOwner,
  LABEL_MARKERS,
  TEXT_ALIGNS,
  type DraftItem,
  type DraftOwner,
  type DraftPath,
  type DraftShape,
  type LabelLink,
} from '../../drafting/types.ts';
import { pieceTypeId } from '../label/piece-type.ts';
import { linkedLabelText } from '../../furniture/label.ts';
import { cleanFontName } from '../../style/drawing-font.ts';
import { viewTextSettings } from '../../style/text-settings.ts';
import { labelTypesOf } from '../../label/registry.ts';
import { LABEL_SPOTS, spotTarget } from '../../label/types.ts';
import { hatchCopy, libraryHatch } from '../../hatch/registry.ts';
import type { Id } from '../../ids/index.ts';
import { HEX_COLOR } from '../../material/types.ts';
import type { Model } from '../../model/types.ts';
import { LINE_TYPES } from '../../style/types.ts';
import { activeAnnotationLayer } from '../../view/effective.ts';
import { S, type JsonSchema } from '../schema.ts';
import { fail } from '../types.ts';
import { DIM_SHAPE_SCHEMA } from './dim-schema.ts';
import { DIM_POINTS } from '../../drafting/dim2d.ts';

export const draftOf = (m: Model, id: Id): DraftItem =>
  m.drafts[id] ?? fail('not-found', `Položka 2D kresby ${id} neexistuje`);

/** Uzavřený obrys potřebuje 3 body, se dvěma jen když má oblouk (dva půloblouky = kruh). */
function checkPath(p: DraftPath, min: number, what: string) {
  const arcs = p.bulges.some((b) => Math.abs(b) > 1e-9);
  const need = p.closed && arcs ? 2 : min;
  if (p.points.length < need) fail('invalid', `${what}: aspoň ${need} body`);
  const segs = p.closed ? p.points.length : p.points.length - 1;
  if (p.bulges.length !== segs) fail('invalid', `${what}: bulges musí mít ${segs} hodnot (jedna na úsek)`);
}

function checkShape(s: DraftShape) {
  if (s.kind === 'line' && Math.hypot(s.b.x - s.a.x, s.b.y - s.a.y) < 0.5)
    fail('invalid', 'Čára má nulovou délku');
  if ((s.kind === 'arc' || s.kind === 'circle') && !(s.radius > 0.5))
    fail('invalid', 'Poloměr musí být kladný');
  if (s.kind === 'polyline') {
    checkPath(s.path, 2, 'Řetězová čára');
    const [a, ...rest] = s.path.points;
    // Jen shodné body: z výkresu DXF přijde i platná kresba menší než půl milimetru.
    if (rest.every((p) => a && Math.hypot(p.x - a.x, p.y - a.y) < 1e-6))
      fail('invalid', 'Čára má nulovou délku');
  }
  if ((s.kind === 'text' || s.kind === 'label') && !s.text.trim()) fail('invalid', 'Text je prázdný');
  if ((s.kind === 'text' || s.kind === 'label') && !(s.height >= 1 && s.height <= 20))
    fail('invalid', 'Výška písma 1–20 mm na papíře');
  if (s.kind === 'dim' && s.points.length !== DIM_POINTS[s.dim])
    fail('invalid', `Kóta ${s.dim} potřebuje ${DIM_POINTS[s.dim]} body`);
  if (s.kind === 'hatch') {
    if (!s.boundary.closed) fail('invalid', 'Obrys šrafy musí být uzavřený');
    checkPath(s.boundary, 3, 'Obrys šrafy');
    s.holes.forEach((h) => checkPath(h, 3, 'Ostrůvek šrafy'));
  }
}

/** Uloží položku po kontrole; šrafu z knihovny zkopíruje do projektu. */
export function putDraft(m: Model, d: DraftItem): Model {
  if (d.owner.kind === 'storey' && !m.storeys[d.owner.storeyId]) fail('not-found', 'Podlaží neexistuje');
  if (d.owner.kind === 'section' && !m.sections[d.owner.sectionId]) fail('not-found', 'Řez neexistuje');
  if (d.owner.kind === 'sheet' && !m.sheets[d.owner.sheetId]) fail('not-found', 'Výkres neexistuje');
  if (d.owner.kind === 'titleBlock' && !m.titleBlocks?.[d.owner.titleBlockId])
    fail('not-found', 'Vlastní razítko neexistuje (vestavěné razítko nejdřív duplikuj)');
  if (m.display.layers[d.annotationLayerId]?.kind !== 'annotation')
    fail('not-found', 'Vrstva 2D kresby musí být skupina anotací');
  if (d.owner.kind === 'block' && !m.blocks?.[d.owner.blockId]) fail('not-found', 'Blok 2D neexistuje');
  if (d.pen !== null && !m.display.penTable.pens.some((p) => p.pen === d.pen))
    fail('invalid', `Pero ${d.pen} neexistuje`);
  checkShape(d.shape);
  let display = m.display;
  const hatchId = d.shape.kind === 'hatch' ? d.shape.hatchId : null;
  if (hatchId && !display.hatches[hatchId]) {
    const lib = libraryHatch(hatchId) ?? fail('not-found', `Šrafa ${hatchId} neexistuje`);
    display = { ...display, hatches: { ...display.hatches, [hatchId]: hatchCopy(lib) } };
  }
  // 2D kresba je na papíře: modelová (povrchová) šrafa v mm skutečnosti sem nepatří (navrh-povrchove-srafy 4.1).
  if (hatchId && display.hatches[hatchId]?.units === 'model')
    fail('invalid', 'Šrafa 2D kresby musí být kreslicí (mm na papíře), ne povrchová');
  return { ...m, display, drafts: { ...m.drafts, [d.id]: d } };
}

/** Pohled, ve kterém kresba vlastníka leží: řez, nebo první pohled podlaží; papír pohled nemá. */
function ownerView(m: Model, owner: DraftOwner) {
  if (isPaperOwner(owner)) return undefined;
  return owner.kind === 'section'
    ? m.sections[owner.sectionId]
    : Object.values(m.views).find((v) => owner.kind === 'storey' && v.storeyId === owner.storeyId);
}

/** Výška textů stylu pohledu, ve kterém kresba vlastníka leží (mm na papíře). */
export const ownerTextHeight = (m: Model, owner: DraftOwner): number =>
  viewTextSettings(m.display, ownerView(m, owner)).height;

/**
 * Text a popiska bez výšky dostanou výšku textů stylu pohledu (připomínka uživatele 2026-12-12: výchozí
 * velikost patří do stylu); jméno písma se upraví (bez uvozovek, prázdné = písmo stylu).
 */
export function withTextDefaults(m: Model, owner: DraftOwner, s: DraftShape): DraftShape {
  if (s.kind !== 'text' && s.kind !== 'label') return s;
  if (s.kind === 'label' && s.link) return linkedDefaults(m, owner, s, s.link);
  const height = (s as { height?: number }).height ?? ownerTextHeight(m, owner);
  const font = s.font === undefined ? {} : { font: s.font && cleanFontName(s.font) };
  // Razítko: pole česky {Číslo výkresu} se uloží klíčem (návrh výkresových listů, Rozhodl Code 6).
  const text = owner.kind === 'titleBlock' ? labelsToKeys(m, s.text) : s.text;
  return { ...s, text, height, ...font };
}

/** Navázaná popiska nábytku nebo základu (I1c): prvek musí existovat, uložený text = aktuální text z údajů kusu. */
function linkedDefaults(m: Model, owner: DraftOwner, s: DraftShape & { kind: 'label' }, given: LabelLink) {
  // Popiska základu bez udaného místa je popis.
  const link: LabelLink = m.footings[given.elementId] && !given.spot ? { ...given, spot: 'footing' } : given;
  // Základ má víc popisek různého obsahu, vlastní typ jedné proto ostatní nepřebírají.
  const own = link.typeId ?? (link.spot ? undefined : pieceTypeId(m, link.elementId));
  if (own && labelTypesOf(m.display)[own]?.target !== spotTarget(link.spot ?? 'furniture'))
    fail('not-found', `Typ popisky ${own} pro tento druh prvku neexistuje`);
  const { typeId: _t, ...place } = link;
  const to: LabelLink = { ...place, ...(own && { typeId: own }) };
  // Smazaný kus: vazba i poslední text zůstanou (popiska jde dál upravit); nová vazba se ověří v draft.create.
  const live = linkedLabelText(m, to) ?? s.text;
  // leader null = podle typu popisky, neukládá se.
  // Popiska kusu ukazuje jen na svůj kus, další čáry nemá.
  const { link: _l, tips: _tips, leader, ...rest } = s;
  const base = withTextDefaults(m, owner, { ...rest, text: live });
  return { ...base, link: to, ...(typeof leader === 'boolean' && { leader }) } as DraftShape;
}

export const LINK_SCHEMA: JsonSchema = S.object(
  {
    elementId: { ...S.id, description: 'skříň nebo předmět (furniture.list), nebo základ (se spot)' },
    spot: S.enumOf(
      [...LABEL_SPOTS.footing, ...LABEL_SPOTS.fixture],
      'základ: popis, výšky, nebo zemnicí pásek; fixture = štítek zařizovacího předmětu; chybí = nábytek',
    ),
    along: S.number('jen pas: díl délky (0–1), kde začíná odkazová čára', { minimum: 0, maximum: 1 }),
    typeId: { ...S.id, description: 'typ popisky (labelType.list); chybí = výchozí typ projektu' },
  },
  ['elementId'],
);

export const LEADER_SCHEMA: JsonSchema = {
  oneOf: [{ type: 'boolean' }, { type: 'null' }],
  description:
    'jen popiska nábytku: odkazová čára sama, když je celá popiska mimo kus (true), nebo nikdy (false); ' +
    'null = podle typu popisky (výchozí)',
};

/** Skupina anotací nové kresby: zadaná, jinak „Kresba 2D“, jinak aktivní skupina pohledu (Rozhodl Code 3). */
export function draftLayer(m: Model, owner: DraftOwner, given?: Id): Id {
  if (given) return given;
  const named = Object.values(m.display.layers).find(
    (l) => l.kind === 'annotation' && l.name === 'Kresba 2D',
  );
  if (named) return named.id;
  if (isPaperOwner(owner))
    return Object.values(m.display.layers).find((l) => l.kind === 'annotation')?.id ?? '';
  const view =
    owner.kind === 'storey' ? Object.values(m.views).find((v) => v.storeyId === owner.storeyId) : undefined;
  return view ? activeAnnotationLayer(m, view) : '';
}

const ARRAY_PTS: JsonSchema = { type: 'array', items: S.point, description: 'body (mm)' };
const BULGES: JsonSchema = {
  type: 'array',
  items: { type: 'number' },
  description:
    'jedna hodnota na úsek: tan(středový úhel / 4), 0 = rovný úsek, kladná = oblouk proti směru hodin',
};
const PATH: JsonSchema = S.object({ points: ARRAY_PTS, bulges: BULGES, closed: { type: 'boolean' } }, [
  'points',
  'bulges',
  'closed',
]);
const kind = (k: string, d: string) => S.enumOf([k], d);
const TEXT_HEIGHT: JsonSchema = {
  type: 'number',
  minimum: 1,
  maximum: 20,
  description: 'výška písma v mm na papíře',
};

/** Písmo textu a popisky (připomínka uživatele 2026-12-12). */
export const TEXT_LOOK: Record<string, JsonSchema> = {
  font: { oneOf: [{ type: 'string' }, { type: 'null' }], description: 'rodina písma; null = písmo stylu' },
  bold: { type: 'boolean' },
  italic: { type: 'boolean' },
};

export const SHAPE_SCHEMA: JsonSchema = {
  description:
    'Tvar: line (a, b), polyline (path), arc (center, radius, start, end = úhly v rad, proti směru hodin), ' +
    'circle (center, radius), hatch (boundary = uzavřená path, holes = ostrůvky, hatchId z hatch.list nebo ' +
    'null = jen výplň, hatchPen, fillColor nebo null, outline = kreslit obrys), text (at = vložný bod vlevo, ' +
    'text, height = výška písma v mm na papíře, výchozí ze stylu pohledu, align left / center / right), ' +
    'label = popiska (tip = hrot, tips = hroty dalších čar, elbow = zalomení, text nad vodorovnou poličkou, height, textColor = barva ' +
    'textu, marker dot / arrow / none, dim = kóta 2D (ED4), link = popiska nábytku: obsah, tvar a písmo podle typu popisky, střed v elbow, text živě z údajů kusu – text pak může být prázdný, ' +
    'tip se doplní na střed kusu, leader = odkazová čára). Text i popiska: font (rodina písma, null = písmo stylu), bold, italic',
  oneOf: [
    S.object({ kind: kind('line', 'čára'), a: S.point, b: S.point }, ['kind', 'a', 'b']),
    S.object({ kind: kind('polyline', 'řetězová čára'), path: PATH }, ['kind', 'path']),
    S.object(
      {
        kind: kind('arc', 'oblouk'),
        center: S.point,
        radius: { type: 'number' },
        start: { type: 'number' },
        end: { type: 'number' },
      },
      ['kind', 'center', 'radius', 'start', 'end'],
    ),
    S.object({ kind: kind('circle', 'kružnice'), center: S.point, radius: { type: 'number' } }, [
      'kind',
      'center',
      'radius',
    ]),
    S.object(
      {
        kind: kind('hatch', 'šrafa'),
        boundary: PATH,
        holes: { type: 'array', items: PATH },
        hatchId: { oneOf: [{ type: 'string' }, { type: 'null' }] },
        hatchPen: { type: 'integer' },
        fillColor: { oneOf: [{ type: 'string' }, { type: 'null' }] },
        outline: { type: 'boolean' },
      },
      ['kind', 'boundary', 'holes', 'hatchId', 'hatchPen', 'fillColor', 'outline'],
    ),
    S.object(
      {
        kind: kind('text', 'text'),
        at: S.point,
        text: { type: 'string' },
        height: TEXT_HEIGHT,
        align: S.enumOf(TEXT_ALIGNS, 'zarovnání k vložnému bodu'),
        fit: { type: 'number', description: 'nejvýš tak široký (mm); delší text se zmenší (pole razítka)' },
        ...TEXT_LOOK,
      },
      ['kind', 'at', 'text'],
    ),
    S.object(
      {
        kind: kind('label', 'popiska'),
        tip: S.point,
        tips: { type: 'array', items: S.point, description: 'hroty dalších odkazových čar (jen bez link)' },
        elbow: S.point,
        text: { type: 'string' },
        height: TEXT_HEIGHT,
        textColor: { oneOf: [{ type: 'string' }, { type: 'null' }], description: 'barva textu; null = čáry' },
        marker: S.enumOf(LABEL_MARKERS, 'zakončení na hrotu'),
        link: LINK_SCHEMA,
        leader: LEADER_SCHEMA,
        ...TEXT_LOOK,
      },
      ['kind', 'tip', 'elbow', 'text'],
    ),
    DIM_SHAPE_SCHEMA,
  ],
};

export const OWNER_FIELDS: Record<string, JsonSchema> = {
  storeyId: { ...S.id, description: 'podlaží (kresba v půdorysu)' },
  sectionId: {
    ...S.id,
    description: 'řez / pohled (kresba jen v něm, souřadnice u = po výkrese, y = z výška)',
  },
  sheetId: { ...S.id, description: 'výkres (text a kresba na listu, mm papíru od levého dolního rohu)' },
  titleBlockId: {
    ...S.id,
    description:
      'vlastní razítko (mm od jeho levého dolního rohu; text s poli {Číslo výkresu}, dotaz titleBlock.fields)',
  },
  blockId: { ...S.id, description: 'blok Editoru 2D (symbol; mm bloku, osa y nahoru; dotaz block.list)' },
};

export const PROP_FIELDS: Record<string, JsonSchema> = {
  pen: {
    oneOf: [{ type: 'integer' }, { type: 'null' }],
    description:
      'tloušťka čáry jako číslo pera řady ISO 128 (1 = 0,13 · 2 = 0,18 · 3 = 0,25 · 4 = 0,35 · 5 = 0,5 · ' +
      '6 = 0,7 · 7 = 1,0 mm); null = Dle hladiny (tloušťka skupiny anotací, jinak z kategorie Kresba 2D)',
  },
  role: {
    oneOf: [S.enumOf(DRAFT_ROLES, 'role čáry v bloku'), { type: 'null' }],
    description: 'role čáry (volitelná pomůcka v bloku): aux = pomocná, netiskne se; null = bez role',
  },
  lineType: {
    oneOf: [S.enumOf(LINE_TYPES, 'typ čáry'), { type: 'null' }],
    description: 'typ čáry (dotaz lineType.list); null = Dle hladiny',
  },
  color: {
    oneOf: [{ type: 'string', pattern: HEX_COLOR }, { type: 'null' }],
    description: 'barva čáry #rrggbb; null = Dle hladiny',
  },
  annotationLayerId: { ...S.id, description: 'hladina = skupina anotací (annotationLayer.list)' },
};

export interface OwnerParams {
  storeyId?: Id;
  sectionId?: Id;
  sheetId?: Id;
  titleBlockId?: Id;
  blockId?: Id;
}

/** Vlastník z parametrů (právě jedno ze storeyId / sectionId / sheetId / titleBlockId / blockId). */
export function ownerOf(p: OwnerParams): DraftOwner {
  const given = [p.storeyId, p.sectionId, p.sheetId, p.titleBlockId, p.blockId].filter(Boolean).length;
  if (given > 1)
    fail('invalid-params', 'Zadej jen jedno z storeyId, sectionId, sheetId, titleBlockId, blockId');
  if (p.blockId) return { kind: 'block', blockId: p.blockId };
  if (p.sectionId) return { kind: 'section', sectionId: p.sectionId };
  if (p.storeyId) return { kind: 'storey', storeyId: p.storeyId };
  if (p.sheetId) return { kind: 'sheet', sheetId: p.sheetId };
  if (p.titleBlockId) return { kind: 'titleBlock', titleBlockId: p.titleBlockId };
  return fail(
    'invalid-params',
    'Zadej storeyId (půdorys), sectionId (řez), sheetId (výkres), titleBlockId nebo blockId',
  );
}
