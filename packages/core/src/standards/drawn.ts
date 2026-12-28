// Definice s kresbou v převzetí nastavení: značka 2D a razítko nesou svou kresbu v záznamu (clipboard/drawings.ts)
// a kreslený profil v sobě nese i svůj blok. Blok profilu tak není samostatná položka: přepíše se, zůstane nebo
// přibude vždy spolu se svým profilem, jinak by obrys profilu a jeho kresba mohly být každý z jiného projektu.
import { isLibraryBlock } from '../block/types.ts';
import type { Def } from '../clipboard/def-rules.ts';
import { takenIds } from '../clipboard/definitions.ts';
import { folded, unfolded } from '../clipboard/drawings.ts';
import { definitionDrafts, draftDefinition } from '../drafting/definition-draft.ts';
import type { Id, IdGenerator } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { uniqueName } from '../model/unique-name.ts';
import { omitIds } from '../model/update.ts';

type Recs = Readonly<Record<Id, Def>>;
type Shape = { readonly kind: string; readonly blockId?: Id; readonly block?: Def };

const recs = (m: Model, part: 'blocks' | 'profiles') => (m[part] ?? {}) as unknown as Recs;
const shapeOf = (profile: Def) => profile['shape'] as Shape;

/** Model s kresbou uvnitř značek, razítek a kreslených profilů (porovnání, otisky a přenos). */
export function withDrawings(m: Model): Model {
  const f = folded(m);
  const profiles = Object.values(recs(f, 'profiles')).map((p): [Id, Def] => {
    const { blockId, ...shape } = shapeOf(p);
    const block = blockId && recs(f, 'blocks')[blockId];
    if (!block) return [p.id, p];
    const { id: _id, name: _name, ...content } = block;
    return [p.id, { ...p, shape: { ...shape, block: content } }];
  });
  return { ...f, profiles: Object.fromEntries(profiles) } as unknown as Model;
}

/** Balíček k přenosu: kresby uvnitř záznamů a ze značek jen ty z knihovny (bez pracovních kreseb). */
export function packedDrawings(pkg: Model): Model {
  const f = withDrawings(pkg);
  const blocks = Object.fromEntries(Object.entries(f.blocks).filter(([, b]) => isLibraryBlock(b)));
  return { ...f, blocks };
}

/** Kreslené profily po přenosu zpět na odkaz na blok; přepsaný profil si nechá svůj blok s novou kresbou. */
function profilesUnpacked(m: Model, target: Model, packed: Model, newId: IdGenerator): Model {
  const profiles: Record<Id, Def> = {};
  const blocks: Record<Id, Def> = { ...recs(m, 'blocks') };
  const gone: Id[] = [];
  for (const p of Object.values(recs(m, 'profiles'))) {
    const old = recs(target, 'profiles')[p.id];
    if (old && p === recs(packed, 'profiles')[p.id]) {
      profiles[p.id] = old;
      continue;
    }
    const { block, ...shape } = shapeOf(p);
    const own = old && shapeOf(old).blockId;
    profiles[p.id] = p;
    if (!block) {
      if (own) gone.push(own);
      continue;
    }
    const id = own ?? newId();
    const names = Object.values(blocks).flatMap((b) => (b.id === id ? [] : [String(b.name)]));
    blocks[id] = { ...block, id, name: uniqueName(names, String(p.name)) };
    profiles[p.id] = { ...p, shape: { ...shape, blockId: id } };
  }
  return { ...m, profiles, blocks: omitIds(blocks, gone) } as unknown as Model;
}

/** Bez kreseb, jejichž značka, razítko nebo profil v modelu už nejsou. */
function withoutOrphans(m: Model): Model {
  const own = definitionDrafts(m);
  const lost = Object.values(m.drafts).filter((d) => draftDefinition(d) && !own[d.id]);
  return lost.length
    ? {
        ...m,
        drafts: omitIds(
          m.drafts,
          lost.map((d) => d.id),
        ),
      }
    : m;
}

/** Opak `withDrawings` po přenosu; `packed` = cíl před přenosem s kresbami uvnitř záznamů. */
export function withoutDrawings(m: Model, target: Model, packed: Model, newId: IdGenerator): Model {
  // Převzaté položky si nechávají id ze zdroje, nové id kresby se s nimi nesmí potkat.
  const taken = takenIds(m);
  const fresh = () => {
    let id = newId();
    while (taken.has(id)) id = newId();
    return id;
  };
  return withoutOrphans(unfolded(profilesUnpacked(m, target, packed, fresh), target, fresh, packed));
}
