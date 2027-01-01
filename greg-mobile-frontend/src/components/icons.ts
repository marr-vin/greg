import type { IconName } from './ui';
export const PART_ICON: Record<string, IconName> = {
  engine_oil: 'oil', brake_fluid: 'car-brake-fluid-level', brake_pads: 'car-brake-worn-linings', windshield: 'car-windshield-outline', coolant: 'car-coolant-level', battery: 'car-battery', timing_system: 'cog-transfer', transmission_fluid: 'car-shift-pattern', air_filter: 'air-filter', tires: 'tire', fuel_system: 'gas-station',
  spark_plugs: 'flash', windshield_wipers: 'wiper', steering_suspension: 'steering', safety_airbags: 'airbag', lights_bulbs: 'car-light-high', wheel_alignment: 'axis-arrow', alternator_starter: 'engine', exhaust_emissions: 'smoke', ac_system: 'air-conditioner',
};
export const GUIDE_ICON: Record<string, IconName> = {
  'flat-tire': 'car-tire-alert', overheating: 'thermometer-alert', 'dead-battery': 'car-battery', 'brake-failure': 'car-brake-alert', accident: 'car-emergency', 'engine-stops': 'engine-off', blowout: 'tire', 'low-fuel': 'gas-station', 'locked-keys': 'key', headlights: 'car-light-high',
  visibility: 'wiper', skidding: 'car-traction-control', stuck: 'waves', smoke: 'smoke', fire: 'fire', flood: 'home-flood', noises: 'volume-high', dashboard: 'gauge', weather: 'weather-pouring',
};
