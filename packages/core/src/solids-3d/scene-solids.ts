// Tělesa 3D okna s pamětí po prvcích (nálezy 55-1, 56-1, docs/STAV-3d.md „Přírůstková scéna“): po změně modelu se
// přepočítají jen prvky, jejichž vstupy se liší; ostatní vrátí tatáž tělesa. Výsledek je stejný jako od nuly.
// Skrytí v pohledu a dočasné skrytí / izolace (F4, Alt+H / Alt+I) prvek jen nekreslí – napojení a ořezy (stěna pod
// skrytou střechou) se počítají dál z celého modelu. Napojení jen mezi zobrazenými stěnami.
import type { Id } from '../ids/global-id.ts';
import type { Model } from '../model/types.ts';
import { allSlabs } from '../slab/queries.ts';
import { viewShows } from '../view/hidden.ts';
import type { GraphicView } from '../view/types.ts';
import { hasFill, openingFill3d, roofFill3d, roofWindowsOf } from './fill-solids-3d.ts';
import { overlapping, withoutOverlap } from './overlaps.ts';
import { keepSolids } from './item-mesh.ts';
import { NOT_BUILT, openingsOn, partsWithout, ROOM_PARTS, sameRefs, ViewLook } from './scene-inputs.ts';
import { FIXED_KINDS, FREE_KINDS, type SolidKind } from './scene-kinds.ts';
import { PartCache, slabKey, slabParts, wallKey, wallParts, type Stamp } from './scene-parts.ts';
import { isShown, shownModel, type Shown } from './scene-shown.ts';
import { TrackedCache } from './scene-track.ts';
import type { Slab } from './slice.ts';
import type { Solid } from './solids.ts';

export interface SolidScope {
  /** Jen tyto prvky; null = vše. */
  readonly only?: ReadonlySet<Id> | null;
  /** Jen prvky těchto podlaží; null = všechna. */
  readonly storeys?: ReadonlySet<Id> | null;
  /** Skříně s otevřenými dvířky. */
  readonly openCabinets?: boolean;
}

/** Jeden průchod: model, pohled a co se z něj ukazuje. */
interface Pass {
  readonly model: Model;
  readonly view: GraphicView;
  readonly shown: Shown;
  readonly look: unknown;
  readonly stamp: Stamp;
  readonly open: boolean;
  readonly inScope: (e: { readonly id: Id; readonly storeyId: Id }) => boolean;
}

interface CutSlab {
  readonly own: readonly Solid[];
  readonly over: readonly (readonly Slab[])[];
  readonly solids: readonly Solid[];
}

type Solids = readonly Solid[];

export class SolidScene {
  private readonly parts = new PartCache();
  private readonly tracked = new TrackedCache<Solids>();
  private readonly look = new ViewLook();
  private cut = new Map<Id, CutSlab>();
  private built: { inputs: readonly unknown[]; stamp: Stamp } | null = null;
  private last: Solids = [];
  private narrowed = false;

  /** Tělesa pohledu; beze změny tentýž seznam. */
  solids(model: Model, view: GraphicView, scope: SolidScope = {}): Solids {
    const { only, storeys } = scope;
    const look = this.look.of(view);
    const pass: Pass = {
      model,
      view,
      look,
      shown: shownModel(model, view),
      stamp: this.stampOf(model, look),
      open: !!scope.openCabinets,
      inScope: (e) => (!only || only.has(e.id)) && (!storeys || storeys.has(e.storeyId)),
    };
    this.narrowed = pass.shown.model !== model;
    this.parts.prune(model);
    this.tracked.begin();
    this.last = keepSolids(this.last, this.collect(pass));
    return this.last;
  }

  /**
   * Vstupy prvku jako objekty, které se vymění s každou jejich změnou: stejné = tělesa i plochy prvku platí dál. Plochy
   * (povrchové šrafy) počítá jádro z celého modelu, takže se skrytými stěnami rozhoduje celá stavba.
   */
  tokens(id: Id): readonly unknown[] {
    const own = this.parts.token(id) ?? this.tracked.token(id);
    return this.narrowed ? [own, this.built?.stamp] : [own];
  }

  /** Značka stavby: nová, když se změnila část modelu nebo vzhled, na kterých stěny a desky mohou záviset. */
  private stampOf(model: Model, look: unknown): Stamp {
    const inputs = [look, ...partsWithout(model, [...NOT_BUILT, ...ROOM_PARTS])];
    if (!sameRefs(this.built?.inputs, inputs)) this.built = { inputs, stamp: Symbol('stavba') };
    return (this.built as { stamp: Stamp }).stamp;
  }

  private collect(p: Pass): Solid[] {
    const { view, shown } = p;
    const walls = shown.walls.filter((w) => p.inScope(w) && viewShows(p.model, view, w.id));
    const wallSolids = walls.flatMap((w) =>
      this.parts.take(
        w.id,
        p.stamp,
        () => wallKey(shown.model, view, w, p.stamp),
        () => wallParts(shown.model, view, w),
      ),
    );
    const fills = walls.flatMap((w) =>
      openingsOn(shown.model, w.id)
        .filter(hasFill)
        .flatMap((o) => this.track(p, o, [p.look], (m) => openingFill3d(m, view, o), shown.model)),
    );
    const slabs = this.slabs(p, wallSolids);
    const fixed = FIXED_KINDS.flatMap((k) => this.ofKind(p, k));
    const windows = this.roofWindows(p);
    const free = FREE_KINDS.flatMap((k) => this.ofKind(p, k));
    return [...wallSolids, ...slabs, ...fixed, ...fills, ...windows, ...free];
  }

  /** Tělesa jednoho druhu z vlastních záznamů. */
  private ofKind(p: Pass, k: SolidKind): Solids {
    return k
      .shown(p.model, p.view)
      .filter(p.inScope)
      .flatMap((el) =>
        this.track(p, el, k.key(p.look, p.open), (m) => k.build(m, p.view, el, p.open), p.model, k.seen),
      );
  }

  private track(
    p: Pass,
    el: { readonly id: Id },
    key: readonly unknown[],
    build: (m: Model) => Solid[],
    model = p.model,
    seen: SolidKind['seen'] = null,
  ): Solids {
    return this.tracked.take(model, el.id, { key: [el, ...key], seen, keep: keepSolids }, build);
  }

  private roofWindows(p: Pass): Solids {
    const roofs = FIXED_KINDS.filter((k) => k.kind === 'roof').flatMap((k) => k.shown(p.model, p.view));
    return roofs
      .filter(p.inScope)
      .flatMap((r) =>
        roofWindowsOf(p.model, r as Parameters<typeof roofWindowsOf>[1]).flatMap((o) =>
          this.track(p, o, [p.look], (m) => roofFill3d(m, p.view, o)),
        ),
      );
  }

  /**
   * Desky po vyříznutí stěn. Uložení stropu řeší jádro (junction/slab-wall.ts, priorita materiálů); zbylé překryvy
   * (pojistka proti prolínání ploch): stěna má přednost, deska se v ní vyřízne – znovu jen, když se liší deska
   * nebo pásy stěn, které do ní zasahují.
   */
  private slabs(p: Pass, walls: Solids): Solids {
    const next = new Map<Id, CutSlab>();
    const list = allSlabs(p.model).filter(
      (d) => p.inScope(d) && viewShows(p.model, p.view, d.id) && isShown(p.model, p.view, d),
    );
    for (const d of list) {
      const own = this.parts.take(
        d.id,
        p.stamp,
        () => slabKey(p.model, p.view, d, p.stamp),
        () => slabParts(p.model, p.view, d),
      );
      const over = own.map((s) => (s.mesh ? [] : overlapping(s, walls)));
      const old = this.cut.get(d.id);
      const same = old?.own === own && old.over.every((x, i) => sameRefs(x, over[i] ?? []));
      const cut = () => own.flatMap((s, i) => withoutOverlap(s, over[i] ?? []) ?? []);
      next.set(d.id, same && old ? old : { own, over, solids: keepSolids(old?.solids, cut()) });
    }
    this.cut = next;
    return [...next.values()].flatMap((x) => x.solids);
  }
}
