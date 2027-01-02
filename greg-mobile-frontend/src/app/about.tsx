import Constants from 'expo-constants';
import { Linking, View } from 'react-native';
import { BackHeader, Card, Icon, Row, Screen, T } from '@/components/ui';
import { PUBLISHER } from '@/lib/publisher';
import { space } from '@/theme/tokens';
/** The licences of the map and the car list ask for these to be shown, with a link. */
const CREDITS: [string, string, string][] = [
  ['Map, places and roads', '© OpenStreetMap contributors', 'https://www.openstreetmap.org/copyright'],
  ['Car list', 'Vehicle data by VehiclesDB (vehiclesdb.com)', 'https://vehiclesdb.com'],
  ['Directions', 'FOSSGIS and Project OSRM', 'https://routing.openstreetmap.de/'],
  ['VIN lookup', 'NHTSA, United States', 'https://vpic.nhtsa.dot.gov/api/'],
];
export default function About() {
  return <Screen header={<BackHeader title="About GREG" />}>
    <View style={{ gap: space.sm }}><T>GREG helps drivers in Ghana know what their car needs and when, plan fuel, and get help when something goes wrong.</T>
      <T v="secondary">{[`Version ${Constants.expoConfig?.version ?? '1.0.0'}`, PUBLISHER.name ? `Published by ${PUBLISHER.name}` : null].filter(Boolean).join('. ')}</T></View>
    <Card title="Good to know">
      <T>GREG&apos;s service dates, fuel figures and guides are general guidance. Your owner&apos;s manual and a mechanic who has seen your car come first.</T>
      <T>GREG isn&apos;t an emergency service, and isn&apos;t run or approved by the police, fire or ambulance service or any government body.</T></Card>
    <Card flush title="Credits">{CREDITS.map(([title, by, url], i) => <Row key={title} first={i === 0} title={title} detail={by} right={<Icon name="open-in-new" size={20} />} onPress={() => { Linking.openURL(url).catch(() => {}); }} />)}</Card>
  </Screen>;
}
