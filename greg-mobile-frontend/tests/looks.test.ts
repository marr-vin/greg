import { guessShape, paintHex } from '@/lib/looks';
test('the drawn car is a sensible first guess', () => {
  const want = { Corolla: 'sedan', Vitz: 'sedan', Hilux: 'pickup', 'D-Max': 'pickup', HiAce: 'van', Urvan: 'van', RAV4: 'suv', Tucson: 'suv', 'Corolla Cross': 'suv', 'Range Rover Sport': 'suv' };
  for (const [model, shape] of Object.entries(want)) expect([model, guessShape(model)]).toEqual([model, shape]);
});
test('vehicles saved before colours existed still draw', () => { expect(paintHex(undefined)).toMatch(/^#/); });
test('every part and guide has an icon', () => {
  const { PART_ICON, GUIDE_ICON } = require('@/components/icons'); const { PARTS } = require('@/data/components'); const { GUIDES } = require('@/lib/emergency');
  for (const p of PARTS) expect(PART_ICON[p.key]).toBeTruthy(); for (const g of GUIDES) expect(GUIDE_ICON[g.id]).toBeTruthy();
});
