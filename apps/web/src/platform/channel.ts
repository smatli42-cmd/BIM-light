// Pracovní verze (…/BIM-light/prace/, docs/postup-ci-prepinace.md 8) sdílí s vývojovou verzí a náhledy jednu doménu,
// a tím i úložiště prohlížeče. Každé jméno v něm (databáze, klíč, zámek) proto jde přes `storageName`: ve vývojové
// verzi zůstává beze změny, pracovní verze má vlastní. Hlídá tools/uloziste-prohlizece.test.mjs.

declare global {
  interface ImportMetaEnv {
    /** Kanál a commit sestavení doplní vite.config.ts; v testech chybí. */
    readonly BIM_CHANNEL?: string;
    readonly BIM_BUILD?: string;
  }
}

type KeyStore = Pick<Storage, 'getItem' | 'setItem' | 'removeItem' | 'key' | 'length'>;

const PREFIX = 'bim-light';

/** Kanál sestavení z vite.config.ts: '' = vývojová verze a náhledy, 'prace' = pracovní verze. */
export const CHANNEL: string = import.meta.env.BIM_CHANNEL ?? '';

/** Z čeho je sestavení (zkrácený commit); místně prázdné. */
export const BUILD: string = import.meta.env.BIM_BUILD ?? '';

/** Jméno v úložišti prohlížeče: „bim-light.ui“ → v pracovní verzi „bim-light-prace.ui“. */
export function storageName(name: string, channel = CHANNEL): string {
  if (!name.startsWith(PREFIX)) throw new Error(`Jméno v úložišti musí začínat ${PREFIX}: ${name}`);
  return channel ? `${PREFIX}-${channel}${name.slice(PREFIX.length)}` : name;
}

/** Úložiště klíč–hodnota, jak ho vidí program daného kanálu: klíče beze změny, jména uvnitř podle kanálu. */
export function channelStore(store: KeyStore, channel = CHANNEL): KeyStore {
  if (!channel) return store;
  const own = `${PREFIX}-${channel}`;
  const keys = () => {
    const all = Array.from({ length: store.length }, (_, i) => store.key(i));
    return all.flatMap((k) => (k?.startsWith(own) ? [`${PREFIX}${k.slice(own.length)}`] : []));
  };
  return {
    getItem: (k) => store.getItem(storageName(k, channel)),
    setItem: (k, v) => store.setItem(storageName(k, channel), v),
    removeItem: (k) => store.removeItem(storageName(k, channel)),
    key: (i) => keys()[i] ?? null,
    get length() {
      return keys().length;
    },
  };
}
