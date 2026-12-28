// 192 → 193 (docs/navrh-zarizovaci-predmety.md, Z5): sprcha má novou míru Ruční sprcha, u nových kusů zapnutou. Starší
// sprcha a její typ ji dostanou vypnutou, aby se hotový projekt otevřením nezměnil.
type Data = Record<string, unknown>;
const isData = (v: unknown): v is Data => !!v && typeof v === 'object' && !Array.isArray(v);

const SHOWERS = ['shower', 'showerTray'];

const without = (x: Data): Data => {
  const params = isData(x['params']) ? x['params'] : {};
  return 'hand' in params ? x : { ...x, params: { ...params, hand: 0 } };
};

export function handShowerOff(data: Data): Data {
  const [types, items] = [data['itemTypes'], data['items']];
  if (!isData(types)) return data;
  const shower = (t: unknown) =>
    isData(t) && isData(t['source']) && SHOWERS.includes(String(t['source']['template']));
  const ids = new Set(Object.keys(types).filter((id) => shower(types[id])));
  if (!ids.size) return data;
  const each = (list: Data, own: (id: string, x: Data) => boolean) =>
    Object.fromEntries(Object.entries(list).map(([id, x]) => [id, isData(x) && own(id, x) ? without(x) : x]));
  return {
    ...data,
    itemTypes: each(types, (id) => ids.has(id)),
    ...(isData(items) && { items: each(items, (_id, x) => ids.has(String(x['typeId']))) }),
  };
}
