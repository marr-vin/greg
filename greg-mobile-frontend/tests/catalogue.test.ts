import { fetchCatalogue } from '@/lib/catalogue';
const mockPages: [number, number][] = [];
const mockRows = Array.from({ length: 2637 }, (_, i) => ({ model: `M${i}`, year_from: null, year_to: null, default_fuel_type: i ? null : 'Petrol', default_transmission: null, default_engine: null, ghana_tier: 3, catalog_makes: { name: 'Make' } }));
let mockFail = -1;
jest.mock('@/lib/supabase', () => {
  const q = { select: () => q, order: () => q, range: async (a: number, b: number) => { mockPages.push([a, b]); return a === mockFail ? { data: null, error: { message: 'x' } } : { data: mockRows.slice(a, Math.min(b + 1, a + 1000)), error: null }; } };
  return { supabase: { from: () => q } };
});
test('reads the whole list, 1,000 rows at a time, and leaves unknown values empty', async () => {
  const cars = await fetchCatalogue();
  expect(cars).toHaveLength(2637); expect(new Set(cars!.map((c) => c.model)).size).toBe(2637);
  expect(mockPages).toEqual([[0, 999], [1000, 1999], [2000, 2999]]);
  expect(cars![0].fuel).toBe('Petrol'); expect(cars![1].fuel).toBeUndefined(); expect(cars![1].engine).toBeUndefined();
});
test('a dropped connection part way keeps the old list', async () => { mockFail = 1000; expect(await fetchCatalogue()).toBeNull(); });
