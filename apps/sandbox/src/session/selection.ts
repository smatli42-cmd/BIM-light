// Výběr stěn, otvorů (ve stěnách i deskách), desek, střech, trámů, místností, řezů, kót a 2D kresby
// (pravidla-interakce: Výběr). Jen stav rozhraní, model se nemění.
import type { FaceSide, Id, Model } from '@bim-light/core';

/** Vybraný líc stěny v místnosti (přepis zón povrchů jedné stěny). */
export interface FacePick {
  readonly roomId: Id;
  readonly wallId: Id;
  readonly side: FaceSide;
}

export class Selection {
  walls: Id[] = [];
  dims: Id[] = [];
  /** Vybrané otvory (plán stěn Z4). */
  openings: Id[] = [];
  /** Vybrané desky (D2). */
  slabs: Id[] = [];
  /** Vybrané střechy (rozhodnutí 11, S1). */
  roofs: Id[] = [];
  /** Vybrané trámy krovu (S4a). */
  beams: Id[] = [];
  /** Vybraná schodiště (katalog-schodiste S2). */
  stairs: Id[] = [];
  /** Vybraná zábradlí (katalog-schodiste S3). */
  railings: Id[] = [];
  /** Vybrané otvory v deskách (D3). */
  slabOpenings: Id[] = [];
  /** Vybrané místnosti. */
  rooms: Id[] = [];
  /** Vybrané řezy (značka v půdorysu). */
  sections: Id[] = [];
  /** Vybrané výškové kóty v okně řezu. */
  levelDims: Id[] = [];
  /** Vybraná 2D kresba (základ 22). */
  drafts: Id[] = [];
  /** Vybraný líc stěny ve vybrané místnosti (klik u líce). */
  face: FacePick | null = null;

  get empty(): boolean {
    return this.count === 0;
  }

  private get count(): number {
    return this.lists().reduce((n, l) => n + l.length, 0);
  }

  private lists(): Id[][] {
    const { walls, dims, openings, slabs, roofs, beams, stairs, railings } = this;
    return [walls, dims, openings, slabs, roofs, beams, stairs, railings, ...this.annotationLists()];
  }

  private annotationLists(): Id[][] {
    return [this.slabOpenings, this.rooms, this.sections, this.levelDims, this.drafts];
  }

  /** Právě jedna vybraná stěna (ukazují se dočasné kóty a uzly). */
  get single(): Id | null {
    return this.walls.length === 1 && this.count === 1 ? (this.walls[0] as Id) : null;
  }

  /** Právě jeden vybraný otvor (dočasné kóty k sousedům, panel otvoru). */
  get singleOpening(): Id | null {
    return this.openings.length === 1 && this.count === 1 ? (this.openings[0] as Id) : null;
  }

  /** Právě jeden vybraný otvor v desce (uzly obrysu). */
  get singleSlabOpening(): Id | null {
    return this.slabOpenings.length === 1 && this.count === 1 ? (this.slabOpenings[0] as Id) : null;
  }

  /** Právě jedna vybraná deska (uzly obrysu). */
  get singleSlab(): Id | null {
    return this.slabs.length === 1 && this.count === 1 ? (this.slabs[0] as Id) : null;
  }

  /** Právě jedna vybraná střecha (info box střechy). */
  get singleRoof(): Id | null {
    return this.roofs.length === 1 && this.count === 1 ? (this.roofs[0] as Id) : null;
  }

  /** Právě jeden vybraný trám (úchopy konců). */
  get singleBeam(): Id | null {
    return this.beams.length === 1 && this.count === 1 ? (this.beams[0] as Id) : null;
  }

  /** Právě jedno vybrané schodiště (úchopy bodů čáry). */
  get singleStair(): Id | null {
    return this.stairs.length === 1 && this.count === 1 ? (this.stairs[0] as Id) : null;
  }

  /** Právě jedno vybrané zábradlí (úchopy volné trasy). */
  get singleRailing(): Id | null {
    return this.railings.length === 1 && this.count === 1 ? (this.railings[0] as Id) : null;
  }

  /** Právě jedna vybraná místnost (info box místnosti). */
  get singleRoom(): Id | null {
    return this.rooms.length === 1 && this.count === 1 ? (this.rooms[0] as Id) : null;
  }

  set(
    walls: readonly Id[],
    dims: readonly Id[] = [],
    openings: readonly Id[] = [],
    slabs: readonly Id[] = [],
    slabOpenings: readonly Id[] = [],
    rooms: readonly Id[] = [],
    sections: readonly Id[] = [],
    levelDims: readonly Id[] = [],
    roofs: readonly Id[] = [],
    beams: readonly Id[] = [],
    drafts: readonly Id[] = [],
    stairs: readonly Id[] = [],
    railings: readonly Id[] = [],
  ) {
    this.walls = [...new Set(walls)];
    this.dims = [...new Set(dims)];
    this.openings = [...new Set(openings)];
    this.slabs = [...new Set(slabs)];
    this.slabOpenings = [...new Set(slabOpenings)];
    this.rooms = [...new Set(rooms)];
    this.sections = [...new Set(sections)];
    this.levelDims = [...new Set(levelDims)];
    this.roofs = [...new Set(roofs)];
    this.beams = [...new Set(beams)];
    this.drafts = [...new Set(drafts)];
    this.stairs = [...new Set(stairs)];
    this.railings = [...new Set(railings)];
    if (this.face && !this.rooms.includes(this.face.roomId)) this.face = null;
  }

  clear() {
    this.set([]);
  }

  private static toggle(list: Id[], id: Id): Id[] {
    return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
  }

  /** Shift+klik: přidá nebo ubere. */
  toggleWall(id: Id) {
    this.walls = Selection.toggle(this.walls, id);
  }

  toggleDim(id: Id) {
    this.dims = Selection.toggle(this.dims, id);
  }

  toggleOpening(id: Id) {
    this.openings = Selection.toggle(this.openings, id);
  }

  toggleSlab(id: Id) {
    this.slabs = Selection.toggle(this.slabs, id);
  }

  toggleRoof(id: Id) {
    this.roofs = Selection.toggle(this.roofs, id);
  }

  toggleBeam(id: Id) {
    this.beams = Selection.toggle(this.beams, id);
  }

  toggleStair(id: Id) {
    this.stairs = Selection.toggle(this.stairs, id);
  }

  toggleRailing(id: Id) {
    this.railings = Selection.toggle(this.railings, id);
  }

  toggleSlabOpening(id: Id) {
    this.slabOpenings = Selection.toggle(this.slabOpenings, id);
  }

  toggleSection(id: Id) {
    this.sections = Selection.toggle(this.sections, id);
  }

  toggleLevelDim(id: Id) {
    this.levelDims = Selection.toggle(this.levelDims, id);
  }

  toggleDraft(id: Id) {
    this.drafts = Selection.toggle(this.drafts, id);
  }

  toggleRoom(id: Id) {
    this.rooms = Selection.toggle(this.rooms, id);
  }

  has(id: Id): boolean {
    return this.lists().some((l) => l.includes(id));
  }

  /** Parametry příkazu selection.delete pro celý výběr. */
  deleteParams() {
    return {
      wallIds: this.walls,
      dimensionIds: this.dims,
      openingIds: this.openings,
      slabIds: this.slabs,
      roofIds: this.roofs,
      beamIds: this.beams,
      stairIds: this.stairs,
      railingIds: this.railings,
      slabOpeningIds: this.slabOpenings,
      roomIds: this.rooms,
      sectionIds: this.sections,
      levelDimIds: this.levelDims,
      draftIds: this.drafts,
    };
  }

  /** Po Undo / smazání odstraní id, která už v modelu nejsou. */
  prune(model: Model) {
    this.walls = this.walls.filter((id) => model.elements[id]?.category === 'wall');
    this.dims = this.dims.filter((id) => model.dimensions[id]);
    this.openings = this.openings.filter((id) => model.openings[id]);
    this.slabs = this.slabs.filter((id) => model.elements[id]?.category === 'slab');
    this.roofs = this.roofs.filter((id) => model.elements[id]?.category === 'roof');
    this.beams = this.beams.filter((id) => model.elements[id]?.category === 'beam');
    this.stairs = this.stairs.filter((id) => model.stairs[id]);
    this.railings = this.railings.filter((id) => model.railings[id]);
    this.slabOpenings = this.slabOpenings.filter((id) => model.slabOpenings[id]);
    this.rooms = this.rooms.filter((id) => model.rooms[id]);
    this.sections = this.sections.filter((id) => model.sections[id]);
    this.levelDims = this.levelDims.filter(
      (id) =>
        model.levelDims[id] || model.planLevelDims[id] || model.sectionDims[id] || model.compositionTags[id],
    );
    this.drafts = this.drafts.filter((id) => model.drafts[id]);
    if (this.face && (!model.rooms[this.face.roomId] || !model.elements[this.face.wallId])) this.face = null;
  }
}
