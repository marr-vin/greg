import type { ImageSourcePropType } from 'react-native';
import type { Level } from './advice';
import type { PictureName } from './pictures';

export type Tier = 'critical' | 'high' | 'routine';
export type Interval = { months: number | null; km: number | null };
export type FuelType = 'Petrol' | 'Diesel' | 'Hybrid' | 'Electric';
export type Transmission = 'Automatic' | 'Manual';

export type PartDefinition = {
  /** Same keys as vehicle_vitals.component in the live database. */
  key: string;
  label: string;
  /** null = no interval has been agreed. The app never makes one up. */
  interval: Interval | null;
  /** Looked at on a schedule, not changed. Only the wording differs. */
  check?: boolean;
  tier: Tier | null;
  priority: number;
  why: string;
  /** Vehicles that do not have this part. */
  hiddenFor?: FuelType[];
};

const NOT_ELECTRIC: FuelType[] = ['Electric'];

/**
 * The 18 parts in the live mobile database, plus brake_pads and windshield, which exist
 * only in the app so far.
 *
 * Intervals follow the owner's maintenance research (see advice.ts). Where it gives a range,
 * GREG counts from the earlier end. brake_fluid, transmission_fluid and windshield_wipers
 * keep the web build's figures, because the research gives none. They are all PROVISIONAL
 * until a mechanic reviews them, and the owner's manual always comes first.
 */
export const PARTS: PartDefinition[] = [
  { key: 'engine_oil', label: 'Engine oil', interval: { months: 6, km: 5000 }, tier: 'critical', priority: 1, why: 'Lubricates the engine; overdue oil risks serious engine damage.', hiddenFor: NOT_ELECTRIC },
  { key: 'brake_fluid', label: 'Brake fluid', interval: { months: 24, km: 40000 }, tier: 'critical', priority: 2, why: 'Stopping safety — moisture and wear reduce brake performance.' },
  { key: 'brake_pads', label: 'Brake pads', interval: { months: null, km: 40000 }, tier: null, priority: 3, why: 'Press on the discs to stop the car, and wear down as they do.' },
  { key: 'coolant', label: 'Coolant', interval: { months: 36, km: 48000 }, tier: 'critical', priority: 5, why: 'Prevents overheating and protects the engine from heat damage.' },
  { key: 'battery', label: 'Battery', interval: { months: 36, km: null }, tier: 'critical', priority: 6, why: 'Reliable starts and stable electrical systems.' },
  { key: 'timing_system', label: 'Timing system', interval: { months: 60, km: 80000 }, tier: 'high', priority: 7, why: 'Failure can destroy the engine on interference engines.', hiddenFor: NOT_ELECTRIC },
  { key: 'transmission_fluid', label: 'Gearbox and fluid', interval: { months: 36, km: 60000 }, tier: 'high', priority: 8, why: 'Protects gears and clutch packs in automatic/manual transmissions.' },
  { key: 'air_filter', label: 'Air filter', interval: { months: 12, km: 19000 }, tier: 'high', priority: 9, why: 'Clean air improves performance, fuel economy, and engine life.', hiddenFor: NOT_ELECTRIC },
  { key: 'tires', label: 'Tyres', check: true, interval: { months: 60, km: null }, tier: 'high', priority: 11, why: 'Ensures proper traction, road grip, and even tread wear.' },
  { key: 'fuel_system', label: 'Fuel system', interval: { months: null, km: 30000 }, tier: 'high', priority: 12, why: 'Blocks contaminants that can clog injectors and hurt performance.', hiddenFor: NOT_ELECTRIC },
  { key: 'spark_plugs', label: 'Spark plugs', interval: { months: null, km: 48000 }, tier: 'high', priority: 13, why: 'Worn plugs cause misfires, poor economy, and hard starts.', hiddenFor: ['Electric', 'Diesel'] },
  { key: 'windshield', label: 'Windshield', check: true, interval: { months: 1, km: null }, tier: null, priority: 18, why: 'A small chip can spread into a crack that blocks your view.' },
  { key: 'windshield_wipers', label: 'Windshield wipers', interval: { months: 12, km: 15000 }, tier: 'routine', priority: 17, why: 'Clear windshield in rain; replace when streaking.' },
  { key: 'steering_suspension', label: 'Steering and suspension', check: true, interval: { months: 12, km: 19000 }, tier: null, priority: 20, why: 'Keeps the car stable and pointed where you steer.' },
  { key: 'safety_airbags', label: 'Safety airbags', interval: null, tier: null, priority: 21, why: 'Protect you and your passengers in a crash.' },
  { key: 'lights_bulbs', label: 'Lights and bulbs', check: true, interval: { months: 1, km: null }, tier: null, priority: 22, why: 'Let you see the road, and let others see you.' },
  { key: 'wheel_alignment', label: 'Wheel alignment', check: true, interval: { months: 12, km: 10000 }, tier: null, priority: 23, why: 'Poor alignment wears tyres unevenly and pulls the car to one side.' },
  { key: 'alternator_starter', label: 'Alternator and starter', interval: null, tier: null, priority: 24, why: 'The starter turns the engine over; the alternator keeps the battery charged.', hiddenFor: NOT_ELECTRIC },
  { key: 'exhaust_emissions', label: 'Exhaust and emissions', check: true, interval: { months: 12, km: null }, tier: null, priority: 25, why: 'Carries exhaust fumes away from the cabin.', hiddenFor: NOT_ELECTRIC },
  { key: 'ac_system', label: 'AC system', check: true, interval: { months: 12, km: null }, tier: null, priority: 26, why: 'Cools the cabin and clears a misted windshield.' },
];

export const PART_BY_KEY: Record<string, PartDefinition> = Object.fromEntries(PARTS.map((p) => [p.key, p]));
export const TIER_LABEL: Record<Tier, string> = { critical: 'Critical', high: 'High', routine: 'Routine' };
/** Tier filters appear by themselves once every part has a tier. */
export const TIERS_COMPLETE = PARTS.every((p) => p.tier !== null);

/** What a picture means. `ok` clears it, `soon` and `now` raise the part's status. */
export type ConditionOption = { value: string; label: string; level: 'ok' | Level; says: string; /** Short form for lists. Missing when the picture is fine. */ reason?: string; image?: ImageSourcePropType; picture?: PictureName };
/** Values are saved on the phone, so don't rename them. */
export const CONDITIONS: Record<string, { question: string; options: ConditionOption[] }> = {
  engine_oil: {
    question: 'Which one looks like your dipstick?',
    options: [
      { value: '1', label: 'Amber', level: 'ok', says: 'Smooth and amber. The oil still looks good.', picture: 'oil-amber' },
      { value: '2', label: 'Brown', level: 'soon', reason: 'Oil is brown', says: 'The oil is ageing. Check the level and plan a change soon.', picture: 'oil-brown' },
      { value: '3', label: 'Black', level: 'now', reason: 'Oil is black', says: 'Thick, black oil no longer protects the engine. Change it now.', picture: 'oil-black' },
    ],
  },
  battery: {
    question: 'What does your battery look like?',
    options: [
      { value: 'clean', label: 'Clean', level: 'ok', says: 'The case and terminals look fine.', picture: 'battery-clean' },
      { value: 'corroded', label: 'Crusty terminals', level: 'soon', reason: 'Crust on the terminals', says: 'Have the terminals cleaned and the battery tested.', picture: 'battery-corroded' },
      { value: 'swollen', label: 'Swollen or leaking', level: 'now', reason: 'Swollen or leaking', says: 'Replace the battery now. Don’t touch any leaking fluid.', picture: 'battery-swollen' },
    ],
  },
  tires: {
    question: 'How deep is your tread?',
    options: [
      { value: 'deep', label: 'Deep', level: 'ok', says: 'The rubber stands well above the wear bars, shown in orange.', picture: 'tread-deep' },
      { value: 'low', label: 'Close to the bars', level: 'soon', reason: 'Tread is getting low', says: 'Start looking for new tyres, especially before the rains.', picture: 'tread-low' },
      { value: 'worn', label: 'Level with the bars', level: 'now', reason: 'Tread is worn out', says: 'The tread is down to 1.6 mm. Replace the tyres now.', picture: 'tread-worn' },
    ],
  },
  coolant: {
    question: 'What does your coolant look like?',
    options: [
      { value: 'clear', label: 'Bright and clear', level: 'ok', says: 'The coolant looks good. Its colour can differ by brand.', picture: 'coolant-clear' },
      { value: 'cloudy', label: 'Cloudy or milky', level: 'soon', reason: 'Coolant is cloudy', says: 'It may be mixed with oil or dirt. Have it checked soon.', picture: 'coolant-cloudy' },
      { value: 'rusty', label: 'Rusty, with bits', level: 'soon', reason: 'Coolant is rusty', says: 'Rust or dirt is moving through the engine. Have the coolant changed soon.', picture: 'coolant-rusty' },
    ],
  },
  brake_pads: {
    question: 'How thick is the pad?',
    options: [
      { value: 'thick', label: 'Thick', level: 'ok', says: 'There is plenty of pad left, shown in brown.', picture: 'pad-thick' },
      { value: 'thin', label: 'Getting thin', level: 'soon', reason: 'Pads are getting thin', says: 'Book a brake service before the pad reaches 3 mm.', picture: 'pad-thin' },
      { value: 'worn', label: '3 mm or less', level: 'now', reason: 'Pads are worn out', says: 'The pads are worn out. Have them replaced now.', picture: 'pad-worn' },
    ],
  },
  air_filter: {
    question: 'What does your filter look like?',
    options: [
      { value: 'clean', label: 'Light', level: 'ok', says: 'The filter still lets air through.', picture: 'filter-clean' },
      { value: 'grey', label: 'Grey', level: 'soon', reason: 'Filter is grey', says: 'It is filling up. Hold a torch behind it. Replace it if hardly any light shows.', picture: 'filter-grey' },
      { value: 'dark', label: 'Dark and packed', level: 'now', reason: 'Filter is blocked', says: 'The filter is blocked. Replace it now and wipe out the housing.', picture: 'filter-dark' },
    ],
  },
  windshield: {
    question: 'What do you see on the glass?',
    options: [
      { value: 'clear', label: 'Nothing', level: 'ok', says: 'The glass is clear.', picture: 'glass-clear' },
      { value: 'chip', label: 'A chip', level: 'soon', reason: 'Chip in the glass', says: 'Have it repaired soon, before heat or rain makes it spread.', picture: 'glass-chip' },
      { value: 'crack', label: 'A crack', level: 'now', reason: 'Crack in the glass', says: 'Have the glass checked now. Cracks spread quickly.', picture: 'glass-crack' },
    ],
  },
  transmission_fluid: {
    question: 'What colour is the fluid?',
    options: [
      { value: 'healthy', label: 'Bright red', level: 'ok', says: 'The fluid looks healthy.', image: require('../../assets/conditions/trans-1.jpg') },
      { value: 'aging', label: 'Light brown', level: 'soon', reason: 'Fluid is ageing', says: 'The fluid is ageing. Ask a mechanic when to change it.', image: require('../../assets/conditions/trans-2.jpg') },
      { value: 'dirty', label: 'Dark or black', level: 'now', reason: 'Fluid is dark or black', says: 'Old or burnt fluid can damage the gearbox. Have it checked now.', image: require('../../assets/conditions/trans-3.jpg') },
    ],
  },
  timing_system: {
    question: 'Which one looks like your belt?',
    options: [
      { value: 'healthy', label: 'Healthy', level: 'ok', says: 'The belt looks sound. Its age and distance still count.', image: require('../../assets/conditions/belt-1.jpg') },
      { value: 'worn', label: 'Cracked', level: 'soon', reason: 'Belt is cracked', says: 'The rubber is drying out. Plan a new belt soon.', image: require('../../assets/conditions/belt-2.jpg') },
      { value: 'damaged', label: 'Torn', level: 'now', reason: 'Belt is torn', says: 'Don’t start the engine. If the belt breaks it can ruin the engine.', image: require('../../assets/conditions/belt-3.jpg') },
    ],
  },
};
/** Diesel engines turn fresh oil black quickly, so colour alone says less. */
export const DIESEL_OIL: Pick<ConditionOption, 'level' | 'says'> = { level: 'soon', says: 'Diesel engines darken oil quickly, so colour alone isn’t proof. Rub a drop between your fingers. If it feels gritty, change it now.' };
export const REFERENCE_PHOTO: Record<string, { caption: string; image: ImageSourcePropType }> = {
  battery: { caption: 'Heavy corrosion on a battery terminal looks like this.', image: require('../../assets/conditions/corrosion.jpg') },
};
