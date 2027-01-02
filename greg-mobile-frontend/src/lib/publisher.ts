import details from '@/config/publisher.json';
import legal from '@/data/legal.json';
/** Who stands behind GREG. Filled in once in src/config/publisher.json, and used by the app and the web pages. */
export const PUBLISHER = details as { name: string | null; email: string | null; pages: string | null };
export type Section = { title: string; body?: string[]; list?: string[]; needs?: string };
export type Doc = { title: string; intro: string; sections: Section[] };
/** The text with our details in it. A part that needs an email is left out until there is one, so nobody is sent nowhere. */
export function readLegal(id: 'privacy' | 'terms', who = PUBLISHER): Doc {
  const fill = (s: string) => s.replaceAll('{publisher}', who.name ?? 'the GREG team').replaceAll('{email}', who.email ?? '');
  const doc = legal[id] as Doc;
  return { title: doc.title, intro: fill(doc.intro), sections: doc.sections.filter((s) => !s.needs || who.email).map((s) => ({ ...s, body: s.body?.map(fill), list: s.list?.map(fill) })) };
}
export const LEGAL_DATE = legal.updated;
