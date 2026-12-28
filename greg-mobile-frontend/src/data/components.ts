import type { ImageSourcePropType } from 'react-native';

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
  tier: Tier | null;
  priority: number;
  why: string;
  /** Vehicles that do not have this part. */
  hiddenFor?: FuelType[];
};

const NOT_ELECTRIC: FuelType[] = ['Electric'];

/**
 * The 18 parts in the live mobile database.
 *
 * Intervals, tiers, priorities and "why" text come from the web build wherever it has
 * the same part (timing_system uses timing_belt, fuel_system uses fuel_filter,
 * windshield_wipers uses wiper_blades). They are PROVISIONAL until a mechanic reviews them.
 * The seven parts with `interval: null` have no recovered interval, and their "why"
 * text is new.
 */
export const PARTS: PartDefinition[] = [
  { key: 'engine_oil', label: 'Engine oil', interval: { months: 6, km: 10000 }, tier: 'critical', priority: 1, why: 'Lubricates the engine; overdue oil risks serious engine damage.', hiddenFor: NOT_ELECTRIC },
  { key: 'brake_fluid', label: 'Brake fluid', interval: { months: 24, km: 40000 }, tier: 'critical', priority: 2, why: 'Stopping safety — moisture and wear reduce brake performance.' },
  { key: 'coolant', label: 'Coolant', interval: { months: 24, km: 50000 }, tier: 'critical', priority: 5, why: 'Prevents overheating and protects the engine from heat damage.' },
  { key: 'battery', label: 'Battery', interval: { months: 36, km: 60000 }, tier: 'critical', priority: 6, why: 'Reliable starts and stable electrical systems.' },
  { key: 'timing_system', label: 'Timing system', interval: { months: 60, km: 100000 }, tier: 'high', priority: 7, why: 'Failure can destroy the engine on interference engines.', hiddenFor: NOT_ELECTRIC },
  { key: 'transmission_fluid', label: 'Transmission fluid', interval: { months: 36, km: 60000 }, tier: 'high', priority: 8, why: 'Protects gears and clutch packs in automatic/manual transmissions.' },
  { key: 'air_filter', label: 'Air filter', interval: { months: 12, km: 20000 }, tier: 'high', priority: 9, why: 'Clean air improves performance, fuel economy, and engine life.', hiddenFor: NOT_ELECTRIC },
  { key: 'tires', label: 'Tires', interval: { months: 24, km: 20000 }, tier: 'high', priority: 11, why: 'Ensures proper traction, road grip, and even tread wear.' },
  { key: 'fuel_system', label: 'Fuel system', interval: { months: 18, km: 30000 }, tier: 'high', priority: 12, why: 'Blocks contaminants that can clog injectors and hurt performance.', hiddenFor: NOT_ELECTRIC },
  { key: 'spark_plugs', label: 'Spark plugs', interval: { months: 36, km: 60000 }, tier: 'high', priority: 13, why: 'Worn plugs cause misfires, poor economy, and hard starts.', hiddenFor: ['Electric', 'Diesel'] },
  { key: 'windshield_wipers', label: 'Windshield wipers', interval: { months: 12, km: 15000 }, tier: 'routine', priority: 17, why: 'Clear windshield in rain; replace when streaking.' },
  { key: 'steering_suspension', label: 'Steering and suspension', interval: null, tier: null, priority: 20, why: 'Keeps the car stable and pointed where you steer.' },
  { key: 'safety_airbags', label: 'Safety airbags', interval: null, tier: null, priority: 21, why: 'Protect you and your passengers in a crash.' },
  { key: 'lights_bulbs', label: 'Lights and bulbs', interval: null, tier: null, priority: 22, why: 'Let you see the road, and let others see you.' },
  { key: 'wheel_alignment', label: 'Wheel alignment', interval: null, tier: null, priority: 23, why: 'Poor alignment wears tires unevenly and pulls the car to one side.' },
  { key: 'alternator_starter', label: 'Alternator and starter', interval: null, tier: null, priority: 24, why: 'The starter turns the engine over; the alternator keeps the battery charged.', hiddenFor: NOT_ELECTRIC },
  { key: 'exhaust_emissions', label: 'Exhaust and emissions', interval: null, tier: null, priority: 25, why: 'Carries exhaust fumes away from the cabin.', hiddenFor: NOT_ELECTRIC },
  { key: 'ac_system', label: 'AC system', interval: null, tier: null, priority: 26, why: 'Cools the cabin and clears a misted windshield.' },
];

export const PART_BY_KEY: Record<string, PartDefinition> = Object.fromEntries(PARTS.map((p) => [p.key, p]));
export const TIER_LABEL: Record<Tier, string> = { critical: 'Critical', high: 'High', routine: 'Routine' };
/** Tier filters appear by themselves once every part has a tier. */
export const TIERS_COMPLETE = PARTS.every((p) => p.tier !== null);

export type ConditionOption = { value: string; label: string; image: ImageSourcePropType };
export const CONDITIONS: Record<string, { question: string; options: ConditionOption[] }> = {
  engine_oil: {
    question: 'Which one looks like your dipstick?',
    // The source photo has no meanings attached, so these labels only describe the colour.
    options: [
      { value: '1', label: '1. Light amber', image: require('../../assets/conditions/oil-1.jpg') },
      { value: '2', label: '2. Brown', image: require('../../assets/conditions/oil-2.jpg') },
      { value: '3', label: '3. Black', image: require('../../assets/conditions/oil-3.jpg') },
    ],
  },
  transmission_fluid: {
    question: 'What colour is the fluid?',
    options: [
      { value: 'healthy', label: 'Bright pinkish-red (healthy)', image: require('../../assets/conditions/trans-1.jpg') },
      { value: 'aging', label: 'Light brown (aging)', image: require('../../assets/conditions/trans-2.jpg') },
      { value: 'dirty', label: 'Dark brown or black (dirty)', image: require('../../assets/conditions/trans-3.jpg') },
    ],
  },
  timing_system: {
    question: 'Which one looks like your belt?',
    options: [
      { value: 'healthy', label: 'Healthy', image: require('../../assets/conditions/belt-1.jpg') },
      { value: 'worn', label: 'Worn or cracked', image: require('../../assets/conditions/belt-2.jpg') },
      { value: 'damaged', label: 'Severely damaged', image: require('../../assets/conditions/belt-3.jpg') },
    ],
  },
};
export const REFERENCE_PHOTO: Record<string, { caption: string; image: ImageSourcePropType }> = {
  battery: { caption: 'Heavy corrosion on a battery terminal looks like this.', image: require('../../assets/conditions/corrosion.jpg') },
};
