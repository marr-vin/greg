import raw from '@/data/emergency.json';
export type Guide = {
  id: string; title: string; signs?: string[]; steps?: string[]; spareSteps?: string[]; jumpStart?: string[]; prevention?: string[];
  checks?: string[]; important?: string[]; after?: string[]; donts?: string[]; subsections?: { title: string; steps: string[] }[];
};
export type Hotline = { label: string; number: string };
/** Copied by script from the web build. Do not edit the wording by hand. */
export const GUIDES = raw.guides as Guide[];
export const HOTLINES = raw.hotlines as Hotline[];
export const ACCIDENT_CHECKLIST = raw.accidentChecklist;
export const ESSENTIALS = raw.essentials;
export const FLAT_TIRE = raw.flatTire;
export const CRITICAL_GUIDES = ['flat-tire', 'overheating', 'dead-battery', 'brake-failure', 'blowout', 'fire'];

/** Each chip opens the guide section that already explains it. */
export const SYMPTOMS = ['smoke', 'noises', 'dashboard'].flatMap((id) =>
  GUIDES.find((g) => g.id === id)!.subsections!.map((s) => ({
    label: id === 'noises' ? `${s.title} noise` : s.title.charAt(0) + s.title.slice(1).toLowerCase(), meaning: s.steps.join('. '), guideId: id,
  })));

const guideText = (g: Guide) => [g.title, ...(g.signs ?? []), ...(g.steps ?? []), ...(g.spareSteps ?? []), ...(g.jumpStart ?? []), ...(g.prevention ?? []), ...(g.checks ?? []), ...(g.important ?? []), ...(g.after ?? []), ...(g.donts ?? []), ...(g.subsections ?? []).flatMap((s) => [s.title, ...s.steps])].join('\n').toLowerCase();
const INDEX = GUIDES.map((g) => ({ guide: g, text: guideText(g) }));

export function searchGuides(query: string, criticalOnly = false): Guide[] {
  const q = query.trim().toLowerCase();
  return INDEX.filter(({ guide, text }) => (!criticalOnly || CRITICAL_GUIDES.includes(guide.id)) && (!q || text.includes(q))).map((x) => x.guide);
}
export function searchHotlines(query: string): Hotline[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return raw.hotlineKeywords.filter((k) => k.keywords.some((w) => q.includes(w)) || k.hotline.label.toLowerCase().includes(q) || k.hotline.number.includes(q)).map((k) => k.hotline);
}
export function searchPlaceKind(query: string): 'fuel' | 'mechanic' | null {
  const q = query.toLowerCase();
  if (/fuel|petrol|diesel|gas station|filling/.test(q)) return 'fuel';
  return /mechanic|repair|garage|tyre|tire|vulcani/.test(q) ? 'mechanic' : null;
}
