// Nástroj mostu site_fetchLimits (navrh-situace 6.8 a kap. 7, etapa S4): zeptá se veřejných služeb na ochrany a omezení
// v místě stavby a uloží je stejným příkazem jako okno. Adresy jsou pevný seznam v jádře, AI je nezadává.
import { CuzkError, fetchLimits, limitsCommand, NO_LIMIT_PLACE, type AskedPlace, type ToolDescription } from '@bim-light/core'; // prettier-ignore
import { error, text, type McpResult } from './result.ts';
import { call, download, today, type Run } from './situace-tool.ts';

export const LIMITS_TOOL = 'site.fetchLimits';
const HOSTS =
  'geoportal.npu.cz (NPÚ), ags.vuv.cz (VÚV), gis.nature.cz (AOPK), mapy.geology.cz (ČGS) a ags.cuzk.gov.cz (ČÚZK)';

export const LIMITS_TOOLS: readonly ToolDescription[] = [
  {
    name: LIMITS_TOOL,
    description:
      `Zjistí ochrany a omezení v místě stavby: dotaz jde jen na ${HOSTS} a odejde v něm jen obrys řešeného pozemku (bez ` +
      'něj stavby) v S-JTSK, žádný údaj o projektu ani uživateli. Výsledek uloží do projektu (site.setLimits) se zdrojem a ' +
      'dnem a vrátí seznam jako dotaz site.limits. unknown = nezjištěno: služba neodpověděla, neznamená to, že omezení ' +
      'není; na stejném místě pak zůstane starší údaj. Územní plán služba nedává. dryRun: true jen řekne, co a kam by ' +
      'odešlo. Vždy uživateli řekni, že přehled je orientační a nenahrazuje vyjádření úřadů. Na výkres ho vloží ' +
      'situace.placeLimits.',
    inputSchema: {
      type: 'object',
      properties: { dryRun: { type: 'boolean', description: 'nic neposílat, jen říct, kam se dotaz pošle' } },
      required: [],
      additionalProperties: false,
    },
    readOnly: false,
    examples: [{ dryRun: true }, {}],
  },
]; // prettier-ignore

export async function fetchSiteLimits(args: Record<string, unknown>, run: Run): Promise<McpResult> {
  try {
    const { nextPlace: place } = await call<{ nextPlace: AskedPlace | null }>(run, 'site.limits', {});
    if (!place) return error('invalid', NO_LIMIT_PLACE);
    const sent = { to: HOSTS, sent: 'jen obrys místa', place: place.label };
    if (args['dryRun'] === true) return { content: [text({ dryRun: true, ...sent, rings: place.rings })] };
    const { rows } = await fetchLimits({ download }, place, today());
    const [name, params] = limitsCommand(place, rows);
    await call(run, name, { ...params });
    const { nextPlace: _n, ...now } = await call<Record<string, unknown>>(run, 'site.limits', {});
    return { content: [text({ ...sent, ...now })] };
  } catch (e) {
    if (e instanceof CuzkError) return error('invalid', e.message);
    throw e;
  }
}
