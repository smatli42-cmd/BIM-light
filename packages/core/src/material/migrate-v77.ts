// Migrace projektu 77 → 78 (rozhodnutí uživatele 2026-12-08, skladba × úprava povrchu): materiály z knihovny
// úprav povrchů (malby, štuková omítka, obklad, dlažba, vinyl, podhled) přejdou do nové kategorie
// „Povrchové úpravy“; vlastní materiály uživatele zůstanou beze změny. Nová kategorie dostane v prioritách
// spojování stejnou úroveň jako Omítky, takže se spoje v existujících projektech nezmění. Doplní výchozí
// „Výpis povrchových úprav“ (výkaz místností).
type Obj = Record<string, unknown>;

const COVERINGS_LIBRARY = 'bim-light-coverings';
const FINISH = 'Povrchové úpravy';

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);

function migrateMaterial(m: unknown): unknown {
  if (!isObj(m)) return m;
  const src = isObj(m['source']) ? m['source'] : {};
  return src['libraryId'] === COVERINGS_LIBRARY ? { ...m, category: FINISH } : m;
}

function migratePriorities(jp: unknown): unknown {
  if (!isObj(jp) || !isObj(jp['categoryLevels'])) return jp;
  const levels = jp['categoryLevels'];
  if (typeof levels[FINISH] === 'string') return jp;
  const plaster = typeof levels['Omítky'] === 'string' ? levels['Omítky'] : 'join-finish';
  return { ...jp, categoryLevels: { ...levels, [FINISH]: plaster } };
}

/** Výpis povrchových úprav ve verzi 78 (zmrazený; dnešní je `ROOM_FINISHES_SCHEDULE`). */
const V78_SCHEDULE: Obj = {
  id: 'schedule-room-finishes',
  name: 'Výpis povrchových úprav',
  source: 'rooms',
  fields: [
    'number',
    'name',
    'floorBuildup',
    'floorTop',
    'floorFinish',
    'skirting',
    'wallZones',
    'tileHeight',
    'ceilingFinish',
    'shade',
    'product',
    'finishCheck',
  ],
  groupBy: ['storey'],
  itemize: true,
  sortBy: 'number',
  filter: { storeyIds: [], statuses: [], variants: 'main', onlyUsed: true },
  minOpeningArea: 0,
};

export function projectV77toV78(data: Obj): Obj {
  const materials = isObj(data['materials']) ? data['materials'] : {};
  const schedules = isObj(data['schedules']) ? data['schedules'] : {};
  const schedule = V78_SCHEDULE;
  const id = String(schedule['id']);
  return {
    ...data,
    materials: Object.fromEntries(Object.entries(materials).map(([k, m]) => [k, migrateMaterial(m)])),
    ...('joinPriorities' in data && { joinPriorities: migratePriorities(data['joinPriorities']) }),
    schedules: schedules[id] ? schedules : { ...schedules, [id]: schedule },
  };
}
