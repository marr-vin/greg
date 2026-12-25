// Service intervals, guides and checklists, copied verbatim from the web build.
import { readFileSync } from 'node:fs';

export const rules = JSON.parse(readFileSync(new URL('../data/greg-rules.json', import.meta.url), 'utf8'));
export const maintenanceComponents = rules.maintenanceComponents;

const priorityByKey = Object.fromEntries(maintenanceComponents.map((c) => [c.key, c.priority]));
const keyOf = (item) => item?.key || item?.vital_key || '';

/** Order due items: overdue, due soon, ok; then by component priority. */
export function sortDueItems(items) {
  return [...items].sort((a, b) => {
    const byStatus = (rules.statusSortOrder[a.status] ?? 9) - (rules.statusSortOrder[b.status] ?? 9);
    return byStatus !== 0 ? byStatus : (priorityByKey[keyOf(a)] ?? 99) - (priorityByKey[keyOf(b)] ?? 99);
  });
}

/** Hotlines whose keywords, label or number match the search text. */
export function findHotlines(text) {
  const query = text.trim().toLowerCase();
  if (!query) return [];
  const found = new Map();
  for (const { hotline, keywords } of rules.hotlineKeywords) {
    if (keywords.some((k) => query.includes(k)) || hotline.label.toLowerCase().includes(query) || hotline.number.includes(query)) {
      found.set(hotline.number, hotline);
    }
  }
  return [...found.values()];
}

/** Guides whose title or any text field contains the search text. */
export function searchGuides(text, { criticalOnly = false } = {}) {
  const query = text.trim().toLowerCase();
  const guides = criticalOnly
    ? rules.emergencyGuides.filter((g) => rules.criticalGuideIds.includes(g.id))
    : rules.emergencyGuides;
  if (!query) return guides;
  const lists = ['signs', 'steps', 'donts', 'prevention', 'important', 'checks', 'after', 'jumpStart', 'spareSteps'];
  return guides.filter((g) =>
    [g.title, ...lists.flatMap((f) => g[f] || []), ...(g.subsections || []).flatMap((s) => [s.title, ...(s.steps || [])])]
      .join(' ').toLowerCase().includes(query));
}

/** Initial service records for a new vehicle, as built by the setup wizard. */
export function initialVitals({ odometer, knowsHistory = false, history = {}, today = new Date().toISOString().split('T')[0] }) {
  const current = parseFloat(odometer) || 0;
  return maintenanceComponents.map(({ key }) => {
    const entry = knowsHistory ? history[key] : null;
    return entry?.lastCheckedDate
      ? { vitalKey: key, lastCheckedDate: entry.lastCheckedDate, lastOdometerKm: entry.lastOdometerKm || current }
      : { vitalKey: key, lastCheckedDate: today, lastOdometerKm: current };
  });
}

/** Achievement points shown on the dashboard. */
export const achievementPoints = ({ calculationsPerformed, maintenanceTasksCompleted }) =>
  calculationsPerformed * 10 + maintenanceTasksCompleted * 15;

/** Kilograms of CO2 shown on the achievements tab. */
export const co2SavedKg = ({ calculationsPerformed }) => (calculationsPerformed * 0.3).toFixed(1);
