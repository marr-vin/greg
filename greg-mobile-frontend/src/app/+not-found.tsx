import { router } from 'expo-router';
import { Empty, Screen } from '@/components/ui';
/** A link to a page that doesn't exist, such as an old one. */
export default function NotFound() {
  return <Screen><Empty icon="map-marker-question-outline" title="That page isn't here" body="The link may be old. Everything in your garage is fine." action="Go to my garage" onAction={() => router.replace('/')} /></Screen>;
}
