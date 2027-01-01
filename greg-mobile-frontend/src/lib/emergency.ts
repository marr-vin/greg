import raw from '@/data/emergency.json';
export type Guide = {
  id: string; title: string; signs?: string[]; steps?: string[]; spareSteps?: string[]; jumpStart?: string[]; prevention?: string[];
  checks?: string[]; important?: string[]; after?: string[]; donts?: string[]; subsections?: { title: string; steps: string[] }[];
};
export type Hotline = { label: string; number: string };
/** The guides were written with "tire". The app says "tyre", as people do in Ghana. */
const localWords = <V,>(value: V): V => JSON.parse(JSON.stringify(value), (_key, v) => (typeof v === 'string' && /[ A-Z]/.test(v) ? v.replace(/\b([Tt])ire(s?)\b/g, '$1yre$2') : v));
/** Copied by script from the web build. Do not edit the wording by hand. */
export const GUIDES = localWords(raw.guides) as Guide[];
export const HOTLINES = raw.hotlines as Hotline[];
export const ACCIDENT_CHECKLIST = localWords(raw.accidentChecklist);
export const ESSENTIALS = localWords(raw.essentials);
export const FLAT_TIRE = localWords(raw.flatTire);

/** Signs people notice. Each opens the guide section that already explains it. */
export const SYMPTOMS = ['smoke', 'noises', 'dashboard'].flatMap((id) =>
  GUIDES.find((g) => g.id === id)!.subsections!.map((s) => ({
    label: id === 'noises' ? `${s.title} noise` : s.title.charAt(0) + s.title.slice(1).toLowerCase(), meaning: s.steps.join('. '), guideId: id,
  })));

const guideText = (g: Guide) => [g.title, ...(g.signs ?? []), ...(g.steps ?? []), ...(g.spareSteps ?? []), ...(g.jumpStart ?? []), ...(g.prevention ?? []), ...(g.checks ?? []), ...(g.important ?? []), ...(g.after ?? []), ...(g.donts ?? []), ...(g.subsections ?? []).flatMap((s) => [s.title, ...s.steps])].join('\n').toLowerCase();
const INDEX = GUIDES.map((g) => ({ guide: g, text: guideText(g) }));

/** Finds "tire" and "tyre" alike. */
const clean = (query: string) => query.trim().toLowerCase().replace(/\btire/g, 'tyre');
/** Guides named after the search come first, then the ones that mention it. */
export function searchGuides(query: string): Guide[] {
  const q = clean(query);
  if (!q) return GUIDES;
  const named = (g: Guide) => g.title.toLowerCase().includes(q), hits = INDEX.filter((x) => x.text.includes(q)).map((x) => x.guide);
  return [...hits.filter(named), ...hits.filter((g) => !named(g))];
}
export const searchSymptoms = (query: string) => (clean(query) ? SYMPTOMS.filter((s) => s.label.toLowerCase().includes(clean(query))) : []);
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
