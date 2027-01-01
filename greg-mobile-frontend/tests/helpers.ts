import { emptyData, type AppData, type ServiceRecord, type Vehicle } from '@/lib/data';
export const car = (over: Partial<Vehicle> = {}): Vehicle => ({ id: 'v1', make: 'Toyota', model: 'Corolla', year: 2020, nickname: '', odometer: 84210, fuel: 'Petrol', engine: '1.8L I4', transmission: 'Automatic', habits: null, restored: [], intervals: {}, createdAt: '2026-01-01T00:00:00Z', ...over });
export const service = (part: string, date: string, odometer: number | null, over: Partial<ServiceRecord> = {}): ServiceRecord => ({ id: `${part}-${date}`, vehicleId: 'v1', part, date, odometer, notes: '', ...over });
export const garage = (over: Partial<AppData> = {}): AppData => ({ ...emptyData(), vehicles: [car()], activeId: 'v1', prefs: { ...emptyData().prefs, onboarded: true }, ...over });
