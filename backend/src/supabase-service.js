// GREG data service for the mobile app, using GREG's Supabase database
// after supabase/migrations/20270101110140_greg_upgrade.sql has been applied.
// Works in React Native and Node. Pass in your own signed-in Supabase client.
import { createGregService } from './greg-service.js';

const VEHICLE_FIELDS = ['year', 'make', 'model', 'trim', 'engine', 'fuel_type', 'transmission', 'nickname', 'plate', 'odometer', 'image_url'];
const HABIT_FIELDS = ['avg_daily_km', 'days_driven_per_week', 'driving_type', 'heavy_traffic_freq', 'rough_road_usage', 'heavy_load_usage'];
const STATUS_ORDER = { Overdue: 0, Due: 1, 'Due Soon': 2, 'No Schedule': 3, Good: 4 };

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
    async getProfile() {
      return one(supabase.from('profiles').select('*'), 'Profile not found. Please sign in again.');
    },

    /** changes: display_name, notifications_opt_in, active_vehicle_id. The plan can only be changed by the server. */
    async updateProfile(changes) {
      const allowed = pick(changes, ['display_name', 'notifications_opt_in', 'active_vehicle_id']);
      if (allowed.display_name !== undefined) {
        allowed.display_name = allowed.display_name.trim();
        if (allowed.display_name.length < 2) throw new Error('Please enter at least 2 characters.');
      }
      const { id } = await service.getProfile();
      return one(supabase.from('profiles').update(allowed).eq('id', id).select('*'), 'Profile not found');
    },

    async getProfileOverview() {
      const [profile, vehicles, tasks, logs, allLogs] = await Promise.all([
        service.getProfile(),
        run(supabase.from('vehicles').select('id')),
        run(supabase.from('tasks').select('id').eq('completed', true)),
        run(supabase.from('fuel_records').select('*').order('created_at', { ascending: false }).limit(5)),
        run(supabase.from('vehicle_fuel_stats').select('record_count')),
      ]);
      return {
        user: { id: profile.id, name: profile.display_name || 'Driver' },
        isPremium: profile.subscription_status === 'premium',
        activeVehicleId: profile.active_vehicle_id,
        stats: {
          calculationsPerformed: allLogs.reduce((n, row) => n + row.record_count, 0),
          carsTracked: vehicles.length,
          maintenanceTasksCompleted: tasks.length,
          estimatedSavings: tasks.length * 12,
        },
        recentActivity: logs.map((l) => ({ id: l.id, message: `Logged ${l.distance_km} km · ${l.fuel_litres} L`, created_at: l.created_at })),
      };
    },

    async getVehicles() {
      return run(supabase.from('vehicles').select('*').order('created_at', { ascending: false }));
    },

    /**
     * Creates the vehicle, its driving habits and all service records together, and makes it active.
     * history: { engine_oil: { date: '2026-01-31', odometer: 42000 }, ... }. Missing components start from today.
     */
    async createVehicle(details, habits = {}, history = {}) {
      return run(supabase.rpc('create_vehicle', { p_vehicle: pick(details, VEHICLE_FIELDS), p_habits: pick(habits, HABIT_FIELDS), p_history: history }));
    },

    async updateVehicle(id, changes) {
      return one(supabase.from('vehicles').update(pick(changes, VEHICLE_FIELDS)).eq('id', id).select('*'), 'Vehicle not found');
    },

    /** Also deletes the vehicle's fuel logs, tasks, habits, vitals and service history. */
    async deleteVehicle(id) {
      await one(supabase.from('vehicles').delete().eq('id', id).select('id'), 'Vehicle not found');
    },

    async getDrivingHabits(vehicleId) {
      const [row] = await run(supabase.from('driving_habits').select('*').eq('vehicle_id', vehicleId));
      return row ?? null;
    },

    async saveDrivingHabits(vehicleId, habits) {
      const row = { vehicle_id: vehicleId, ...pick(habits, HABIT_FIELDS) };
      const { id } = await service.getProfile();
      return one(supabase.from('driving_habits').upsert([{ user_id: id, ...row }], { onConflict: 'user_id,vehicle_id' }).select('*'), 'Habits not saved');
    },

    /** All components that apply to the vehicle, and the ones needing attention, most urgent first. */
    async getVitals(vehicleId) {
      const vitals = await run(supabase.from('vehicle_vitals_status').select('*').eq('vehicle_id', vehicleId).order('priority', { ascending: true }));
      const dueItems = vitals.filter((v) => ['Overdue', 'Due', 'Due Soon'].includes(v.status))
        .sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || a.priority - b.priority);
      return { vitals, dueItems };
    },

    /** Saves inspection answers (extra_data) without changing when the component was last serviced. */
    async saveInspection(vehicleId, component, answers) {
      return one(supabase.from('vehicle_vitals').update({ extra_data: answers }).eq('vehicle_id', vehicleId).eq('component', component).select('*'), 'Component not found');
    },

    /** details: service_description, cost, service_provider, notes, receipt_url. */
    async logService(vehicleId, { component, date, odometer, ...details }) {
      return run(supabase.rpc('log_service', {
        p_vehicle_id: vehicleId, p_component: component, p_service_date: date || null,
        p_odometer: odometer === '' || odometer == null ? null : Math.round(Number(odometer)), p_details: details,
      }));
    },

    async getServiceHistory(vehicleId) {
      return run(supabase.from('maintenance_history').select('*').eq('vehicle_id', vehicleId).order('service_date', { ascending: false }));
    },

    /** Makes with their models. onlyGhana limits the list to makes sold in Ghana. */
    async getCatalogue({ onlyGhana = false } = {}) {
      const query = supabase.from('catalog_makes').select('*');
      // Supabase sends at most 1,000 rows at a time.
      const allModels = async () => {
        const rows = [];
        for (let at = 0; ; at += 1000) {
          const page = await run(supabase.from('catalog_models').select('*').order('id', { ascending: true }).range(at, at + 999));
          rows.push(...page);
          if (page.length < 1000) return rows.sort((a, b) => a.model.localeCompare(b.model));
        }
      };
      const [makes, models] = await Promise.all([
        run((onlyGhana ? query.eq('ghana_market', true) : query).order('name', { ascending: true })),
        allModels(),
      ]);
      return makes.map((make) => ({ ...make, models: models.filter((m) => m.make_id === make.id).sort((a, b) => a.ghana_tier - b.ghana_tier) }));
    },

    async getEmergencyGuides() {
      return run(supabase.from('emergency_guides').select('*').eq('is_active', true).order('sort_order', { ascending: true }));
    },

    async getTasks(vehicleId) {
      return run(supabase.from('tasks').select('*').eq('vehicle_id', vehicleId).order('created_at', { ascending: false }));
    },

    async createTask(vehicleId, { title, due_date }) {
      return one(supabase.from('tasks').insert({ vehicle_id: vehicleId, title, due_date: due_date || null }).select('*'), 'Task not saved');
    },

    async updateTask(id, changes) {
      return one(supabase.from('tasks').update(pick(changes, ['title', 'due_date', 'completed'])).eq('id', id).select('*'), 'Task not found');
    },

    async deleteTask(id) {
      await one(supabase.from('tasks').delete().eq('id', id).select('id'), 'Task not found');
    },

    async getFuelStats(vehicleId) {
      const [row] = await run(supabase.from('vehicle_fuel_stats').select('*').eq('vehicle_id', vehicleId));
      return {
        recordCount: row?.record_count ?? 0,
        totalDistance: Number(row?.total_distance ?? 0),
        totalFuel: Number(row?.total_fuel ?? 0),
        avgDistancePerLog: Number(row?.avg_distance_per_log ?? 0),
      };
    },

    async getFuelRecords(vehicleId) {
      const [records, stats] = await Promise.all([
        run(supabase.from('fuel_records').select('*').eq('vehicle_id', vehicleId).order('created_at', { ascending: false })),
        service.getFuelStats(vehicleId),
      ]);
      return { records, stats };
    },

    async addFuelRecord(vehicleId, input) {
      const row = { vehicle_id: vehicleId, distance_km: positive(input.distance_km, 'Distance'), fuel_litres: positive(input.fuel_litres, 'Fuel used'), notes: input.notes || '' };
      const record = await one(supabase.from('fuel_records').insert(row).select('*'), 'Fuel log not saved');
      return { record, stats: await service.getFuelStats(vehicleId) };
    },

    async deleteFuelRecord(vehicleId, recordId) {
      await one(supabase.from('fuel_records').delete().eq('id', recordId).eq('vehicle_id', vehicleId).select('id'), 'Fuel log not found');
      return { stats: await service.getFuelStats(vehicleId) };
    },

    /** Same formula and confidence levels as the original. */
    async predictFuel(vehicleId, input) {
      const distance = positive(input.distance_km, 'Trip distance');
      const stats = await service.getFuelStats(vehicleId);
      const trip = { from: input.from, to: input.to, distance_km: distance };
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
