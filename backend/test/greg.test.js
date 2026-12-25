import test from 'node:test';
import assert from 'node:assert/strict';
import { createGregService } from '../src/greg-service.js';
import * as catalogue from '../src/catalogue.js';

const respond = (body) => async () => ({ json: async () => body });

test('createCar applies the original defaults', async () => {
  const { car } = await createGregService().createCar({ make: 'Toyota', model: 'Corolla' });
  assert.equal(car.year, 2020);
  assert.equal(car.nickname, 'Toyota Corolla');
  assert.equal(car.transmission_type, 'automatic');
  assert.equal(car.days_driven_per_week, 7);
});

test('fuel prediction needs two logs and uses total fuel / total distance', async () => {
  const s = createGregService();
  const { car } = await s.createCar({ make: 'A', model: 'B' });
  await s.addFuelRecord(car.id, { distance: 100, fuel_used: 8 });
  assert.equal((await s.predictFuel(car.id, { distance: 50 })).prediction.confidence, 'none');
  await s.addFuelRecord(car.id, { distance: 300, fuel_used: 27 });
  const { prediction } = await s.predictFuel(car.id, { distance: 50 });
  assert.equal(prediction.predictedFuel, '4.38');
  assert.equal(prediction.confidence, 'medium');
});

// Documents a known defect. Change this test when due dates are implemented.
test('KNOWN DEFECT: long-overdue components are still reported as ok', async () => {
  const s = createGregService();
  await s.saveCarVitals('car', [{ vitalKey: 'engine_oil', lastCheckedDate: '2015-01-01', lastOdometerKm: 1000 }]);
  const { vitals, dueItems } = await s.getCarVitals('car');
  assert.equal(vitals[0].status, 'ok');
  assert.deepEqual(dueItems, []);
});

test('VIN and nearby-place responses are mapped', async () => {
  const vin = createGregService({ fetchFn: respond({ Results: [{ Make: 'HONDA ', Model: 'Civic', ModelYear: '2019' }] }) });
  assert.deepEqual((await vin.decodeVin('X')).decoded, { make: 'HONDA', model: 'Civic', year: 2019, engine: '', fuelType: 'Petrol', bodyClass: '' });
  const map = createGregService({ fetchFn: respond({ elements: [{ id: 1, lat: 5, lon: 0, tags: { amenity: 'fuel' } }] }) });
  assert.deepEqual((await map.getNearbyPlaces(5, 0)).places, [{ id: 1, name: 'Fuel Station', type: 'fuel', lat: 5, lng: 0 }]);
});

test('catalogue is complete, and search and ordering work', () => {
  assert.equal(catalogue.maintenanceComponents.length, 17);
  assert.equal(catalogue.rules.emergencyGuides.length, 19);
  assert.deepEqual(catalogue.findHotlines('robbery'), [{ label: 'Police', number: '191' }]);
  assert.ok(catalogue.searchGuides('coolant').some((g) => g.id === 'overheating'));
  assert.equal(catalogue.initialVitals({ odometer: 100 }).length, 17);
  assert.deepEqual(
    catalogue.sortDueItems([{ key: 'tires', status: 'overdue' }, { key: 'engine_oil', status: 'due_soon' }, { key: 'brake_pads', status: 'overdue' }]).map((i) => i.key),
    ['brake_pads', 'tires', 'engine_oil']);
});
