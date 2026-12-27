// Výběr prvků a anotací (pravidla-interakce: Výběr). Jen stav rozhraní, model se nemění.
// Jeden záznam „klíč výběru → id“ (revize 04-3, 52-2): klíče jsou z registru druhů jádra (`PICK_KEYS` = klíče
// přesunu a kopie + anotace okna řezu), stejné jako parametry selection.move / copy / delete. Nový druh
// v registru se tu objeví sám.
import {
  divisionAt,
  PICK_KEYS,
  pickKeyOf,
  type FaceSide,
  type Id,
  type Model,
  type PickIds,
  type PickKey,
  type Vec2,
} from '@bim-light/core';

export type { PickIds, PickKey } from '@bim-light/core';

/** Vybraný líc stěny v místnosti (přepis zón povrchů jedné stěny). */
export interface FacePick {
  readonly roomId: Id;
  readonly wallId: Id;
  readonly side: FaceSide;
  /** Vybraná výšková zóna líce (klik do pásu ve výkresu obkladu); chybí = celý líc. */
  readonly zone?: number;
  /** Vybraný díl dělení plochy (`DivisionPart.id`, návrh dělení ploch 3.3); dřív plocha přes zóny. */
  readonly region?: string;
  /** Další vybrané díly téže plochy (Shift+klik) – Sloučit; `region` je první z nich. */
  readonly parts?: readonly string[];
  /** Vybraná dělicí čára plochy (`Divider.id`, návrh ovládání výkresu obkladu VO1). */
  readonly divider?: string;
}

/** Vybraná podlaha nebo strop místnosti: díl dělení nebo dělicí čára (D3b, jako `FacePick` u líce). */
export interface FlatPick {
  readonly roomId: Id;
  readonly place: 'floor' | 'ceiling';
  readonly region?: string;
  readonly parts?: readonly string[];
  readonly divider?: string;
}

/** Vybraná plocha místnosti ještě existuje (místnost, díly a čára po Zpět nebo sloučení, D3b). */
function pickExists(model: Model, f: FlatPick | FacePick): boolean {
  const room = model.rooms[f.roomId];
  if (!room) return false;
  const d = divisionAt(room, 'place' in f ? f.place : `${f.wallId}:${f.side}`);
  const parts = [f.region, ...(f.parts ?? [])].filter((x): x is string => !!x);
  return (
    parts.every((id) => d.parts.some((x) => x.id === id)) &&
    (!f.divider || d.dividers.some((x) => x.id === f.divider))
  );
}

/**
 * Klíče, které rozhraní zatím neumí vybrat klikem ani zvýraznit (teď žádné):
 * rámeček, Ctrl+A a výběr podle id je vynechají. Výběr sám je umí (příkazy je berou).
 */
export const NOT_PICKED: readonly PickKey[] = [];

/** Bere rozhraní tento druh do výběru? */
export const isPicked = (key: PickKey): boolean => !NOT_PICKED.includes(key);

/** Výběr po klíčích bez druhů, které rozhraní vybrat neumí. */
export const uiPick = (sel: PickIds): PickIds =>
  Object.fromEntries(Object.entries(sel).filter(([k]) => isPicked(k as PickKey)));

type Lists = Record<PickKey, Id[]>;

const blank = (): Lists => Object.fromEntries(PICK_KEYS.map((k) => [k, []])) as unknown as Lists;
const unique = (ids: readonly Id[]): Id[] => [...new Set(ids)];

/** Otevřená úroveň vybraného podhledu (návrh podhledů P3). */
export interface LevelPick {
  readonly ceilingId: Id;
  readonly levelId: Id;
}

/** Otevřená hrana vybraného podhledu (P4): hranice dvou úrovní (nebo její úsek u bodu `at`), nebo ukončení u stěny. */
export type EdgePick = { readonly ceilingId: Id } & (
  | {
      readonly kind: 'edge';
      readonly a: Id;
      readonly b: Id;
      readonly at: Vec2 | null;
      /** Platí jen pro úsek u bodu `at`. */
      readonly one: boolean;
    }
  | {
      readonly kind: 'wall';
      readonly wallId: Id;
      readonly side: FaceSide;
      /** Platí pro všechny stěny. */
      readonly all: boolean;
    }
);

export class Selection {
  private levelSel: LevelPick | null = null;
  private edgeSel: EdgePick | null = null;
  private lists: Lists = blank();
  private total = 0;
  private levels: Id[] = [];
  private writes = 0;
  private ceilingRuns = 0;
  private faceSel: FacePick | null = null;
  private flatSel: FlatPick | null = null;

  /** Otevřená úroveň podhledu; zavře se, jakmile podhled přestane být vybraný. Zavře otevřenou hranu. */
  get level(): LevelPick | null {
    return this.levelSel;
  }
  set level(v: LevelPick | null) {
    this.levelSel = v;
    this.edgeSel = null;
  }

  /** Otevřená hrana podhledu; zavře otevřenou úroveň. */
  get edge(): EdgePick | null {
    return this.edgeSel;
  }
  set edge(v: EdgePick | null) {
    this.edgeSel = v;
    this.levelSel = null;
  }

  /** Vybraný líc stěny ve vybrané místnosti (klik u líce); výběr líce zruší výběr podlahy / stropu. */
  get face(): FacePick | null {
    return this.faceSel;
  }
  set face(v: FacePick | null) {
    this.faceSel = v;
    if (v) this.flatSel = null;
  }

  /** Vybraný díl nebo čára podlahy / stropu (D3b); zruší výběr líce. */
  get flat(): FlatPick | null {
    return this.flatSel;
  }
  set flat(v: FlatPick | null) {
    this.flatSel = v;
    if (v) this.faceSel = null;
  }

  /** Jediné místo, kde se výběr mění: seznamy se vždy nahrazují (nikdy neupravují na místě). */
  private write(lists: Lists) {
    if (lists.ceilingIds.join() !== this.lists.ceilingIds.join()) this.ceilingRuns++;
    this.lists = lists;
    this.total = PICK_KEYS.reduce((n, k) => n + lists[k].length, 0);
    this.levels = [...lists.levelDimIds, ...lists.planLevelDimIds];
    this.writes++;
    if (this.face && !lists.roomIds.includes(this.face.roomId)) this.face = null;
    const ceilingId = (this.level ?? this.edge)?.ceilingId;
    if (ceilingId && !lists.ceilingIds.includes(ceilingId)) this.level = null;
    if (this.flat && !lists.roomIds.includes(this.flat.roomId)) this.flat = null;
  }

  /** Roste s každou změnou výběru (otisk stavu sezení při pohybu myši, revize 58-1). */
  get version(): number {
    return this.writes;
  }

  /** Roste, když se vyberou jiné podhledy: karta panelu patří jednomu výběru. */
  get ceilingRun(): number {
    return this.ceilingRuns;
  }

  /** Vybraná id jednoho druhu. */
  of(key: PickKey): Id[] {
    return this.lists[key];
  }

  /** Nahradí celý výběr; druhy, které v `sel` nejsou, se zruší. */
  setKinds(sel: PickIds) {
    const lists = blank();
    for (const k of PICK_KEYS) lists[k] = unique(sel[k] ?? []);
    this.write(lists);
  }

  /** Nahradí celý výběr prvky jednoho druhu. */
  only(key: PickKey, ids: readonly Id[]) {
    this.setKinds({ [key]: ids });
  }

  /** Přidá k výběru (Shift + rámeček): slučuje po klíčích, nic neubere (revize 52-1). */
  add(sel: PickIds) {
    const lists = { ...this.lists };
    for (const k of PICK_KEYS) if (sel[k]?.length) lists[k] = unique([...lists[k], ...(sel[k] ?? [])]);
    this.write(lists);
  }

  /** Ubere z výběru. */
  remove(sel: PickIds) {
    const lists = { ...this.lists };
    for (const k of PICK_KEYS) if (sel[k]?.length) lists[k] = lists[k].filter((id) => !sel[k]?.includes(id));
    this.write(lists);
  }

  /** Shift+klik: přidá, nebo ubere. */
  toggle(key: PickKey, id: Id) {
    const list = this.lists[key];
    this.write({ ...this.lists, [key]: list.includes(id) ? list.filter((x) => x !== id) : [...list, id] });
  }

  clear() {
    this.write(blank());
  }

  get empty(): boolean {
    return this.total === 0;
  }

  has(id: Id): boolean {
    return PICK_KEYS.some((k) => this.lists[k].includes(id));
  }

  /** Všechna vybraná id; `skip` = klíče, které se vynechají. */
  ids(skip: readonly PickKey[] = []): Id[] {
    return PICK_KEYS.filter((k) => !skip.includes(k)).flatMap((k) => this.lists[k]);
  }

  /** Výběr po klíčích (jen neprázdné druhy) – rovnou parametry příkazu selection.delete. */
  byKind(): PickIds {
    return Object.fromEntries(PICK_KEYS.filter((k) => this.lists[k].length).map((k) => [k, this.lists[k]]));
  }

  /** Právě jeden vybraný prvek, a to tohoto druhu (úchopy, dočasné kóty, info box). */
  sole(key: PickKey): Id | null {
    return this.total === 1 && this.lists[key].length === 1 ? (this.lists[key][0] as Id) : null;
  }

  /** Po Undo / smazání odstraní id, která už v modelu nejsou (nebo patří jinému druhu). */
  prune(model: Model) {
    let lists: Lists | null = null;
    for (const k of PICK_KEYS) {
      const kept = this.lists[k].filter((id) => pickKeyOf(model, id) === k);
      if (kept.length !== this.lists[k].length) (lists ??= { ...this.lists })[k] = kept;
    }
    if (lists) this.write(lists);
    if (this.face && (!model.rooms[this.face.roomId] || !model.elements[this.face.wallId])) this.face = null;
    // Zmizelý díl nebo čára (Zpět): zůstane vybraný celý líc.
    else if (this.face && !pickExists(model, this.face)) {
      const { roomId, wallId, side } = this.face;
      this.face = { roomId, wallId, side };
    }
    if (this.flat && !pickExists(model, this.flat)) this.flat = null;
  }

  // Pohodlné čtení jednotlivých druhů – vše odvozené z jednoho záznamu.
  get walls(): Id[] {
    return this.lists.wallIds;
  }
  get dims(): Id[] {
    return this.lists.dimensionIds;
  }
  get openings(): Id[] {
    return this.lists.openingIds;
  }
  get slabs(): Id[] {
    return this.lists.slabIds;
  }
  get roofs(): Id[] {
    return this.lists.roofIds;
  }
  get beams(): Id[] {
    return this.lists.beamIds;
  }
  get stairs(): Id[] {
    return this.lists.stairIds;
  }
  get railings(): Id[] {
    return this.lists.railingIds;
  }
  get slabOpenings(): Id[] {
    return this.lists.slabOpeningIds;
  }
  get rooms(): Id[] {
    return this.lists.roomIds;
  }
  /** Vybrané řezy (značka v půdorysu). */
  get sections(): Id[] {
    return this.lists.sectionIds;
  }
  get drafts(): Id[] {
    return this.lists.draftIds;
  }
  /** Výškové kóty půdorysu. */
  get planLevelDims(): Id[] {
    return this.lists.planLevelDimIds;
  }
  /** Výškové kóty, kóty a popisy v okně řezu i výškové kóty půdorysu dohromady (info box, zvýraznění). */
  get levelDims(): Id[] {
    return this.levels;
  }

  /** Právě jedna vybraná stěna (ukazují se dočasné kóty a uzly). */
  get single(): Id | null {
    return this.sole('wallIds');
  }
  get singleOpening(): Id | null {
    return this.sole('openingIds');
  }
  get singleSlabOpening(): Id | null {
    return this.sole('slabOpeningIds');
  }
  get singleSlab(): Id | null {
    return this.sole('slabIds');
  }
  get singleRoof(): Id | null {
    return this.sole('roofIds');
  }
  get singleFooting(): Id | null {
    return this.sole('footingIds');
  }
  get singleBeam(): Id | null {
    return this.sole('beamIds');
  }
  get singleStair(): Id | null {
    return this.sole('stairIds');
  }
  get singleRailing(): Id | null {
    return this.sole('railingIds');
  }
  get singleRoom(): Id | null {
    return this.sole('roomIds');
  }
}
