import { ALL_EMERGENCIES, EMERGENCY_GROUPS } from '@/data/groups';
import { ACCIDENT_CHECKLIST, ESSENTIALS, FLAT_TIRE, GUIDES, HOTLINES, searchGuides, searchHotlines, searchPlaceKind, searchSymptoms, SYMPTOMS } from '@/lib/emergency';
import { decodeVin, mapVinResult } from '@/lib/nhtsa';
import { ACCRA, distanceKm, findNearby, savedPlaces, savePlaces } from '@/lib/places';
import { mapState } from '@/map/html';
import { palette } from '@/theme/tokens';
const reply = (body: unknown, ok = true) => (async () => ({ ok, json: async () => body })) as unknown as typeof fetch;
const broken = (async () => { throw new Error('network'); }) as unknown as typeof fetch;

describe('emergency', () => {
  test('content is all there', () => { expect(GUIDES).toHaveLength(19); expect(HOTLINES.map((h) => h.number)).toEqual(['191', '192', '193']); expect(SYMPTOMS).toHaveLength(11); });
  test('search covers every field', () => { expect(searchGuides('jumper').map((g) => g.id)).toEqual(['dead-battery']); expect(searchGuides('FLASHlight')).toHaveLength(0); });
  test('named guides come first, tire finds tyre, and signs are found', () => {
    expect(searchGuides('fire')[0].id).toBe('fire'); expect(searchGuides('tire')).toEqual(searchGuides('tyre')); expect(searchGuides('tyre').slice(0, 2).map((g) => g.title)).toEqual(['Flat Tyre Emergency', 'Tyre Blowout at High Speed']);
    expect(searchSymptoms('white smoke')).toMatchObject([{ guideId: 'smoke' }]); expect(searchSymptoms('')).toEqual([]);
    expect(JSON.stringify([GUIDES, ACCIDENT_CHECKLIST, ESSENTIALS, FLAT_TIRE])).not.toMatch(/\btires?\b[^"-]/i);
  });
  test('every guide is in the full list once, and shortcuts point at real guides', () => {
    const ids = GUIDES.map((g) => g.id).sort();
    expect(ALL_EMERGENCIES.flatMap((s) => s.guides).sort()).toEqual(ids); for (const g of EMERGENCY_GROUPS) for (const id of g.guides) expect(ids).toContain(id);
  });
  test('hotline keywords', () => { expect(searchHotlines('robbery')[0].number).toBe('191'); expect(searchHotlines('injury')[0].number).toBe('193'); expect(searchHotlines('')).toEqual([]); });
  test('place links', () => { expect(searchPlaceKind('petrol')).toBe('fuel'); expect(searchPlaceKind('flat tyre')).toBe('mechanic'); expect(searchPlaceKind('smoke')).toBeNull(); });
});
describe('VIN', () => {
  test('maps a decoded car', () => { expect(mapVinResult({ Make: 'HONDA', Model: 'Accord', ModelYear: '2003', DisplacementL: '2.998832712', EngineConfiguration: 'V-Shaped', FuelTypePrimary: 'Gasoline', TransmissionStyle: 'Automatic' })).toEqual({ make: 'Honda', model: 'Accord', year: 2003, fuel: 'Petrol', engine: '3.0L V-Shaped', transmission: 'Automatic' }); });
  test('never guesses a missing year or fuel', () => { expect(mapVinResult({ Make: 'BMW', Model: 'X5' })).toMatchObject({ make: 'BMW', year: null, fuel: null, transmission: null }); });
  test('blank make or model is a failure', async () => { expect(await decodeVin('X', reply({ Results: [{ Make: '', Model: '' }] }))).toEqual({ ok: false, reason: 'not_found' }); });
  test('no network is reported differently', async () => { expect(await decodeVin('X', broken)).toEqual({ ok: false, reason: 'unavailable' }); expect(await decodeVin('X', reply({}, false))).toEqual({ ok: false, reason: 'unavailable' }); });
});
describe('places', () => {
  test('distance: Accra to Tema is about 20 km', () => { expect(distanceKm(ACCRA, { lat: 5.6698, lng: -0.0166 })).toBeCloseTo(20.2, 0); });
  test('sorts, names, drops far ones and reads buildings', async () => {
    const r = await findNearby(ACCRA, reply({ elements: [{ type: 'way', id: 2, center: { lat: 5.62, lon: -0.187 }, tags: { shop: 'car_repair', name: 'Kofi Motors' } }, { type: 'node', id: 1, lat: 5.605, lon: -0.187, tags: { amenity: 'fuel' } }, { type: 'node', id: 3, lat: 6.7, lon: -1.6, tags: { amenity: 'fuel' } }, { type: 'way', id: 4 }] }));
    expect(r.ok && r.places.map((p) => [p.name, p.kind])).toEqual([['Fuel station', 'fuel'], ['Kofi Motors', 'mechanic']]);
  });
  test('service failure is not "nothing nearby"', async () => {
    for (const f of [broken, reply({}, false), reply({}), reply({ elements: [], remark: 'runtime error: Query timed out' })]) expect(await findNearby(ACCRA, f)).toEqual({ ok: false });
    expect(await findNearby(ACCRA, reply({ elements: [] }))).toEqual({ ok: true, places: [], km: 10 });
  });
  test('says who it is, hides the exact spot, and tries the second server once', async () => {
    const calls: { url: string; init: RequestInit }[] = [], ok = { ok: true, status: 200, json: async () => ({ elements: [] }) };
    const f = (async (url: string, init: RequestInit) => { calls.push({ url, init }); return calls.length === 1 ? { ok: false, status: 504 } : ok; }) as unknown as typeof fetch;
    expect(await findNearby({ lat: 6.698765, lng: -1.612345 }, f)).toEqual({ ok: true, places: [], km: 10 });
    expect(calls.map((c) => new URL(c.url).host)).toEqual(['ovp.dresel.systems', 'overpass.private.coffee']);
    expect((calls[0].init.headers as Record<string, string>)['User-Agent']).toMatch(/^GREG\//);
    const sent = decodeURIComponent(calls[0].url); expect(sent).toContain('6.699,-1.612'); expect(sent).not.toContain('6.698765');
  });
  test('outside Africa it skips the Africa-only server', async () => {
    const hosts: string[] = [];
    await findNearby({ lat: 51.5, lng: -0.12 }, (async (u: string) => { hosts.push(new URL(u).host); return { ok: true, status: 200, json: async () => ({ elements: [] }) }; }) as unknown as typeof fetch);
    expect(hosts).toEqual(['overpass.private.coffee']);
  });
  test('a server that says it is busy is left alone for a while', async () => {
    let n = 0; const busy = (async () => { n += 1; return { ok: false, status: 429 }; }) as unknown as typeof fetch;
    const now = jest.spyOn(Date, 'now').mockReturnValue(1e12);
    expect(await findNearby(ACCRA, busy)).toEqual({ ok: false }); expect(n).toBe(2);
    await findNearby(ACCRA, busy); expect(n).toBe(2);
    now.mockReturnValue(1e12 + 31000); await findNearby(ACCRA, busy); expect(n).toBe(4); now.mockReturnValue(1e12 + 90000); now.mockRestore();
  });
  test('the last list is kept, but only used close to where it was made', async () => {
    await savePlaces(ACCRA, [{ id: 'node/1', name: 'Kofi Motors', kind: 'mechanic', lat: 5.61, lng: -0.187, distanceKm: 9, detail: '' }]);
    const near = await savedPlaces(ACCRA); expect(near?.[0].name).toBe('Kofi Motors'); expect(near![0].distanceKm).toBeLessThan(1);
    expect(await savedPlaces({ lat: 6.69, lng: -1.62 })).toBeNull();
  });
  test('place names never reach the map page', () => { expect(mapState(ACCRA, true, [{ id: 'node/1', name: '</script><b>x', kind: 'fuel', lat: 1, lng: 2, distanceKm: 1, detail: '' }], null)).not.toContain('script'); });
});
describe('contrast', () => {
  const lum = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((t, c, i) => t + c * [0.2126, 0.7152, 0.0722][i], 0);
  const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  test.each(['light', 'dark'] as const)('%s text passes 4.5:1 and controls pass 3:1', (k) => {
    const c = palette[k], low: string[] = [];
    const need = (a: keyof typeof c, b: keyof typeof c, min: number) => { const r = ratio(c[a], c[b]); if (r < min) low.push(`${a} on ${b} ${r.toFixed(2)}`); };
    for (const bg of ['canvas', 'surface', 'sunken', 'goodTint', 'warnTint', 'badTint'] as const) need('text', bg, 4.5);
    for (const bg of ['canvas', 'surface'] as const) { for (const fg of ['textMuted', 'primary', 'dangerText'] as const) need(fg, bg, 4.5); need('control', bg, 3); }
    need('onPrimary', 'primary', 4.5); need('onDangerFill', 'dangerFill', 4.5); need('onHero', 'hero', 4.5); need('heroMuted', 'hero', 4.5); need('bad', 'surface', 3);
    expect(low).toEqual([]);
  });
});
