import type { IconName } from '@/components/ui';
/** The sections of Vitals. `parts` maps each part to its short name, or null to leave it out of the summary line. */
export type Category = { id: string; name: string; icon: IconName; parts: Record<string, string | null> };
/** Brake fluid sits in two sections because people look for it in both. Totals count it once. */
export const CATEGORIES: Category[] = [
  { id: 'fluids', name: 'Fluids & lubrication', icon: 'oil', parts: { engine_oil: 'oil', coolant: 'coolant', brake_fluid: null, transmission_fluid: 'gearbox' } },
  { id: 'electrical', name: 'Electrical system', icon: 'car-battery', parts: { battery: 'battery', alternator_starter: 'alternator', spark_plugs: null } },
  { id: 'brakes', name: 'Brakes & tyres', icon: 'tire', parts: { brake_pads: 'brake pads', tires: 'tyres', brake_fluid: null, wheel_alignment: null } },
  { id: 'exterior', name: 'Exterior & visibility', icon: 'wiper', parts: { windshield: 'windshield', windshield_wipers: 'wipers', lights_bulbs: 'lights' } },
  { id: 'mechanical', name: 'Mechanical components', icon: 'cog', parts: { steering_suspension: 'steering, suspension', timing_system: 'timing', fuel_system: null, air_filter: null, exhaust_emissions: null } },
  { id: 'cabin', name: 'Cabin & safety', icon: 'car-seat', parts: { safety_airbags: 'airbags', ac_system: 'air conditioning' } },
];

export type EmergencyGroup = { id: string; name: string; icon: IconName; ask: string; guides: string[]; urgent?: boolean };
/** The picture shortcuts. One with a single guide opens that guide directly. */
export const EMERGENCY_GROUPS: EmergencyGroup[] = [
  { id: 'accident', name: 'Car accident', icon: 'car-emergency', ask: '', guides: ['accident'], urgent: true },
  { id: 'smoke-fire', name: 'Smoke or fire', icon: 'fire', ask: 'Can you see flames, or only smoke?', guides: ['fire', 'smoke'], urgent: true },
  { id: 'engine', name: 'Engine issues', icon: 'engine', ask: 'What is the car doing?', guides: ['overheating', 'engine-stops', 'dead-battery', 'dashboard', 'noises'] },
  { id: 'tyres', name: 'Tyre problems', icon: 'car-tire-alert', ask: 'What happened to the tyre?', guides: ['flat-tire', 'blowout'] },
  { id: 'fuel', name: 'Fuel issues', icon: 'gas-station', ask: '', guides: ['low-fuel'] },
];
/** The full list, in sections. Every guide appears once. */
export const ALL_EMERGENCIES: { title: string; guides: string[] }[] = [
  { title: 'The car has a problem', guides: ['brake-failure', 'overheating', 'engine-stops', 'dead-battery', 'fire', 'smoke', 'dashboard', 'noises'] },
  { title: 'Tyres, fuel and keys', guides: ['flat-tire', 'blowout', 'low-fuel', 'locked-keys'] },
  { title: 'Road and weather', guides: ['accident', 'skidding', 'stuck', 'flood', 'weather', 'visibility', 'headlights'] },
];
