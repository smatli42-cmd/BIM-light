// 195 → 196 (revize 2026-12-29, vydání 3): výkres bez vlastního názvu, na kterém leží tabulka dřív než půdorys, se do
// vydání 2 jmenoval po tabulce. Nové pravidlo by ho přejmenovalo v razítku i v obsahu, proto starý název zůstane zapsaný.
type Data = Record<string, unknown>;
const isData = (v: unknown): v is Data => !!v && typeof v === 'object' && !Array.isArray(v);

export function keepSheetNames(data: Data): Data {
  const { sheets, schedules } = data;
  if (!isData(sheets) || !isData(schedules)) return data;
  const tableName = (d: unknown): string => {
    const source = isData(d) ? d['source'] : null;
    if (!isData(source) || source['kind'] !== 'schedule') return '';
    const table = schedules[String(source['id'])];
    return isData(table) && typeof table['name'] === 'string' ? table['name'] : '';
  };
  const kept = (s: unknown): string => {
    if (!isData(s) || s['name'] || !Array.isArray(s['drawings'])) return '';
    const drawings: unknown[] = s['drawings'];
    const other = drawings.some(
      (d) => isData(d) && isData(d['source']) && d['source']['kind'] !== 'schedule',
    );
    return other ? tableName(drawings[0]) : '';
  };
  if (!Object.values(sheets).some(kept)) return data;
  const named = Object.entries(sheets).map(([id, s]) => {
    const name = kept(s);
    return [id, name && isData(s) ? { ...s, name } : s];
  });
  return { ...data, sheets: Object.fromEntries(named) };
}
