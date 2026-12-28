import { BackHeader, Card, Empty, Icon, Row, Screen } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
/**
 * The layout is ready, but Pro's features and price have not been decided and RevenueCat is
 * not connected, so nothing here can be bought. Add the offer above the "Always free" list.
 */
export default function Paywall() {
  const { colors } = useTheme();
  const free = ['Emergency numbers and all guides', 'Service tracking for your vehicles', 'Fill-up log and trip estimates', 'Nearby mechanics and fuel stations'];
  return <Screen header={<BackHeader title="GREG Pro" />}>
    <Empty icon="star-four-points-outline" title="Pro isn't available yet" body="There is nothing to buy. Everything in GREG works without it." />
    <Card flush title="In your app now">{free.map((f, i) => <Row key={f} first={i === 0} title={f} left={<Icon name="check" color={colors.accent} />} />)}</Card>
  </Screen>;
}
