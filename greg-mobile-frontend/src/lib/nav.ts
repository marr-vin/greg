import { router, type Href } from 'expo-router';
let last = '', at = 0;
/** Opens a page once, however many times the button is tapped while it slides in. */
export function push(href: Href) {
  const now = Date.now(), key = JSON.stringify(href);
  if (key === last && now - at < 700) return;
  last = key; at = now; router.push(href);
}
