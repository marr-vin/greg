// GREG data service for the mobile app, backed by Supabase.
// Same method names as greg-service.js, with its known defects fixed.
// Works in React Native and Node. Pass in your own signed-in Supabase client.
import { createGregService } from './greg-service.js';

const CAR_FIELDS = ['make', 'model', 'year', 'nickname', 'plate', 'odometer', 'fuel_type', 'engine_type', 'transmission_type',
  'avg_daily_distance', 'drive_environment', 'days_driven_per_week', 'heavy_traffic', 'heavy_loads', 'rough_dusty_roads'];
const STATUS_ORDER = { overdue: 0, due_soon: 1, ok: 2 };

const pick = (source, fields) => Object.fromEntries(fields.filter((f) => source[f] !== undefined).map((f) => [f, source[f]]));

const positive = (value, name) => {
  const number = Number(value);
  if (!Number.isFinite(number) || number <= 0) throw new Error(`${name} must be a number above zero.`);
  return number;
};

const distanceKm = (lat1, lng1, lat2, lng2) => {
  const rad = (d) => (d * Math.PI) / 180;
  const a = Math.sin(rad(lat2 - lat1) / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lng2 - lng1) / 2) ** 2;
  return Math.round(2 * 6371 * Math.asin(Math.sqrt(a)) * 10) / 10;
};

export function createSupabaseGregService({ supabase, fetchFn = (...args) => fetch(...args) }) {
  const external = createGregService({ fetchFn });
  const run = async (query) => {
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return data;
  };
  const one = async (query, missing) => {
    const rows = await run(query);
    if (!rows.length) throw new Error(missing);
    return rows[0];
  };

  const service = {
    async getProfileOverview() {
      const [profiles, cars, tasks, logs, allLogs] = await Promise.all([
        run(supabase.from('profiles').select('*')),
        run(supabase.from('cars').select('id')),
        run(supabase.from('maintenance_tasks').select('id').eq('completed', true)),
        run(supabase.from('fuel_records').select('*').order('created_at', { ascending: false }).limit(5)),
        run(supabase.from('car_fuel_stats').select('record_count')),
      ]);
      return {
        user: { id: profiles[0]?.id, name: profiles[0]?.display_name || 'Driver' },
        stats: {
          calculationsPerformed: allLogs.reduce((n, row) => n + row.record_count, 0),
          carsTracked: cars.length,
          maintenanceTasksCompleted: tasks.length,
          estimatedSavings: tasks.length * 12,
        },
        recentActivity: logs.map((l) => ({ id: l.id, message: `Logged ${l.distance} km · ${l.fuel_used} L`, created_at: l.created_at })),
      };
    },

    async setDisplayName(name) {
      const { user } = await service.getProfileOverview();
      return one(supabase.from('profiles').update({ display_name: name.trim() }).eq('id', user.id).select('*'), 'Profile not found');
    },

    async getCars() {
      return { cars: await run(supabase.from('cars').select('*').order('created_at', { ascending: false })) };
    },

    /** history: { engine_oil: { lastCheckedDate, lastOdometerKm }, ... }. Missing components start from today. */
    async createCar(input, history = {}) {
      return { car: await run(supabase.rpc('create_vehicle', { p_car: pick(input, CAR_FIELDS), p_history: history })) };
    },

    async updateCar(id, changes) {
      return { car: await one(supabase.from('cars').update(pick(changes, CAR_FIELDS)).eq('id', id).select('*'), 'Car not found') };
    },

    /** Also deletes the car's fuel logs, tasks and service records. */
    async deleteCar(id) {
      await one(supabase.from('cars').delete().eq('id', id).select('id'), 'Car not found');
      return { success: true };
    },

    async getCarVitals(carId) {
      const rows = await run(supabase.from('vehicle_vitals_status').select('*').eq('car_id', carId).order('priority', { ascending: true }));
      const vitals = rows.map((row) => ({ ...row, key: row.vital_key }));
      const dueItems = vitals.filter((v) => v.status !== 'ok')
        .sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || a.priority - b.priority);
      return { vitals, dueItems };
    },

    async saveCarVitals(carId, items) {
      const rows = items.map((item) => {
        if (!item.lastCheckedDate) throw new Error('Enter a service date.');
        const km = item.lastOdometerKm === '' || item.lastOdometerKm == null ? NaN : Number(item.lastOdometerKm);
        if (!Number.isFinite(km) || km < 0) throw new Error('Enter the odometer reading at the time of service.');
        return { car_id: carId, vital_key: item.vitalKey || item.key, last_checked_date: item.lastCheckedDate, last_odometer_km: km };
      });
      await run(supabase.from('vehicle_vitals').upsert(rows, { onConflict: 'car_id,vital_key' }).select('vital_key'));
      return { success: true };
    },

    async getMaintenanceTasks(carId) {
      return { tasks: await run(supabase.from('maintenance_tasks').select('*').eq('car_id', carId).order('created_at', { ascending: false })) };
    },

    async createMaintenanceTask({ title, due_date, car_id }) {
      return { task: await one(supabase.from('maintenance_tasks').insert({ title, due_date: due_date || null, car_id }).select('*'), 'Task not saved') };
    },

    async updateMaintenanceTask(id, changes) {
      const allowed = pick(changes, ['title', 'due_date', 'completed']);
      return { task: await one(supabase.from('maintenance_tasks').update(allowed).eq('id', id).select('*'), 'Task not found') };
    },

    async deleteMaintenanceTask(id) {
      await one(supabase.from('maintenance_tasks').delete().eq('id', id).select('id'), 'Task not found');
      return { success: true };
    },

    async getFuelStats(carId) {
      const [row] = await run(supabase.from('car_fuel_stats').select('*').eq('car_id', carId));
      return {
        recordCount: row?.record_count ?? 0,
        totalDistance: Number(row?.total_distance ?? 0),
        totalFuel: Number(row?.total_fuel ?? 0),
        avgDistancePerLog: Number(row?.avg_distance_per_log ?? 0),
      };
    },

    async getFuelRecords(carId) {
      const [records, stats] = await Promise.all([
        run(supabase.from('fuel_records').select('*').eq('car_id', carId).order('created_at', { ascending: false })),
        service.getFuelStats(carId),
      ]);
      return { records, stats };
    },

    async addFuelRecord(carId, input) {
      const row = { car_id: carId, distance: positive(input.distance, 'Distance'), fuel_used: positive(input.fuel_used, 'Fuel used'), notes: input.notes || '' };
      const record = await one(supabase.from('fuel_records').insert(row).select('*'), 'Fuel log not saved');
      return { record, stats: await service.getFuelStats(carId) };
    },

    async deleteFuelRecord(carId, recordId) {
      await one(supabase.from('fuel_records').delete().eq('id', recordId).eq('car_id', carId).select('id'), 'Fuel log not found');
      return { success: true, stats: await service.getFuelStats(carId) };
    },

    /** Same formula and confidence levels as the original. */
    async predictFuel(carId, input) {
      const distance = positive(input.distance, 'Trip distance');
      const stats = await service.getFuelStats(carId);
      const trip = { from: input.from_label, to: input.to_label, distance };
      if (stats.recordCount < 2) {
        return { trip, prediction: { predictedFuel: null, message: 'Log at least 2 fuel entries to enable predictions.', confidence: 'none' } };
      }
      const rate = stats.totalFuel / stats.totalDistance;
      return {
        trip,
        prediction: {
          predictedFuel: (distance * rate).toFixed(2),
          message: `Based on your average of ${(rate * 100).toFixed(1)} L/100km.`,
          confidence: stats.recordCount >= 5 ? 'high' : 'medium',
        },
      };
    },

    async getNotificationPreference() {
      const [profile] = await run(supabase.from('profiles').select('*'));
      return { notificationsOptIn: profile?.notifications_opt_in ?? false };
    },

    async setNotificationPreference(value) {
      const { user } = await service.getProfileOverview();
      await one(supabase.from('profiles').update({ notifications_opt_in: Boolean(value) }).eq('id', user.id).select('id'), 'Profile not found');
      return { success: true };
    },

    async decodeVin(vin) {
      const clean = vin.trim().toUpperCase();
      if (!/^[A-HJ-NPR-Z0-9]{11,17}$/.test(clean)) throw new Error('A VIN has 11 to 17 letters and numbers, without I, O or Q.');
      const result = await external.decodeVin(clean);
      if (!result.decoded.make || !result.decoded.model) throw new Error('Could not decode VIN');
      return result;
    },

    /** Throws when the map service fails, so the app can tell that apart from "nothing nearby". */
    async getNearbyPlaces(lat, lng, options) {
      let failure = null;
      const checked = createGregService({
        fetchFn: async (url) => {
          try {
            const response = await fetchFn(url);
            if (response.ok === false) throw new Error(`HTTP ${response.status}`);
            const body = await response.json();
            return { json: async () => body };
          } catch (error) {
            failure = error;
            throw error;
          }
        },
      });
      const { places } = await checked.getNearbyPlaces(lat, lng, options);
      if (failure) throw new Error('Nearby places are unavailable right now. Please try again.');
      const sorted = places.map((p) => ({ ...p, distanceKm: distanceKm(lat, lng, p.lat, p.lng) })).sort((a, b) => a.distanceKm - b.distanceKm);
      const mechanics = sorted.filter((p) => p.type === 'mechanic').length;
      return { places: sorted, counts: { mechanics, fuelStations: sorted.length - mechanics, total: sorted.length } };
    },

    /** Still the original fixed text from 2026, NOT live prices. */
    getFuelPrices: external.getFuelPrices,
  };
  return service;
}
