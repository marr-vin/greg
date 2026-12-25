// GREG data service, recovered from the compiled web build (29 October 2026).
// Behaviour matches the original, INCLUDING its known defects (marked DEFECT).
// Method names are original; local variable names and comments are not.

/** In-memory storage with the same interface as browser localStorage. */
export function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => void map.set(k, String(v)),
    removeItem: (k) => void map.delete(k),
    clear: () => map.clear(),
  };
}

/**
 * @param storage localStorage-compatible object
 * @param fetchFn fetch implementation used for NHTSA and Overpass
 */
export function createGregService({ storage = createMemoryStorage(), fetchFn = globalThis.fetch } = {}) {
  const deviceId = () => storage.getItem('greg_device_id') || 'anon';
  const read = (name, fallback = null) => {
    try {
      const raw = storage.getItem(`greg_${deviceId()}_${name}`);
      return raw !== null ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  };
  const write = (name, value) => storage.setItem(`greg_${deviceId()}_${name}`, JSON.stringify(value));
  const newId = () => `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const sameId = (a, b) => String(a) === String(b);
  const sum = (rows, field) => rows.reduce((total, row) => total + parseFloat(row[field] || 0), 0);

  const service = {
    async getProfileOverview() {
      const cars = read('cars', []);
      const tasks = read('tasks', []);
      const logs = read('fuel_logs', []);
      const completed = tasks.filter((t) => t.completed).length;
      return {
        user: { id: deviceId(), name: storage.getItem('greg_display_name') || 'Driver' },
        stats: {
          calculationsPerformed: logs.length, // counts fuel logs, not predictions
          carsTracked: cars.length,
          maintenanceTasksCompleted: completed,
          estimatedSavings: completed * 12,
        },
        // DEFECT: logs are stored newest first, so this returns the five OLDEST entries.
        recentActivity: logs.slice(-5).reverse()
          .map((l) => ({ id: l.id, message: `Logged ${l.distance} km · ${l.fuel_used} L`, created_at: l.created_at })),
      };
    },

    async getCars() {
      return { cars: read('cars', []) };
    },

    async createCar(input) {
      const cars = read('cars', []);
      const car = {
        id: newId(),
        make: input.make,
        model: input.model,
        year: parseInt(input.year, 10) || 2020,
        nickname: input.nickname || `${input.make} ${input.model}`,
        odometer: parseFloat(input.odometer) || 0,
        fuel_type: input.fuel_type || 'petrol',
        engine_type: input.engine_type || '',
        transmission_type: input.transmission_type || 'automatic',
        distance_unit: input.distance_unit || 'km',
        fuel_unit: input.fuel_unit || 'liters',
        avg_daily_distance: parseFloat(input.avg_daily_distance) || 0,
        avg_daily_distance_actual: 0,
        // The habits below are stored and displayed, but no calculation uses them.
        drive_environment: input.drive_environment || 'mixed',
        days_driven_per_week: input.days_driven_per_week || 7,
        heavy_traffic: input.heavy_traffic || 0,
        heavy_loads: input.heavy_loads || 0,
        rough_dusty_roads: input.rough_dusty_roads || 0,
        created_at: new Date().toISOString(),
      };
      cars.unshift(car);
      write('cars', cars);
      return { car };
    },

    async updateCar(id, changes) {
      const cars = read('cars', []);
      const index = cars.findIndex((c) => sameId(c.id, id));
      if (index === -1) throw new Error('Car not found');
      cars[index] = { ...cars[index], ...changes };
      write('cars', cars);
      return { car: cars[index] };
    },

    // DEFECT: leaves the car's fuel logs, tasks and vitals behind.
    async deleteCar(id) {
      write('cars', read('cars', []).filter((c) => !sameId(c.id, id)));
      return { success: true };
    },

    async getCarVitals(carId) {
      const saved = read('vitals', {})[carId] || {};
      const vitals = Object.entries(saved).map(([key, v]) => ({
        key,
        vital_key: key,
        last_checked_date: v.lastCheckedDate || '',
        last_odometer_km: v.lastOdometerKm || 0,
        status: v.status || 'ok',
        next_due_date: v.nextDueDate || null,
        remaining_km: v.remaining_km,
        days_remaining: v.days_remaining,
      }));
      return { vitals, dueItems: vitals.filter((v) => v.status === 'due_soon' || v.status === 'overdue') };
    },

    // DEFECT: status is always "ok" and due values are never calculated,
    // so nothing ever becomes due and reminders never fire.
    async saveCarVitals(carId, items) {
      const all = read('vitals', {});
      all[carId] ||= {};
      for (const item of items) {
        all[carId][item.vitalKey || item.key] = {
          lastCheckedDate: item.lastCheckedDate || new Date().toISOString().split('T')[0],
          lastOdometerKm: parseFloat(item.lastOdometerKm) || 0,
          status: 'ok',
          nextDueDate: null,
          remaining_km: null,
          days_remaining: null,
        };
      }
      write('vitals', all);
      return { success: true };
    },

    // DEFECT: returns tasks for every car, not only the active one.
    async getMaintenanceTasks() {
      return { tasks: read('tasks', []) };
    },

    async createMaintenanceTask(input) {
      const tasks = read('tasks', []);
      const task = {
        id: newId(), title: input.title, due_date: input.due_date || null,
        car_id: input.car_id, completed: false, created_at: new Date().toISOString(),
      };
      tasks.unshift(task);
      write('tasks', tasks);
      return { task };
    },

    async updateMaintenanceTask(id, changes) {
      const tasks = read('tasks', []);
      const index = tasks.findIndex((t) => sameId(t.id, id));
      if (index === -1) throw new Error('Task not found');
      tasks[index] = { ...tasks[index], ...changes };
      write('tasks', tasks);
      return { task: tasks[index] };
    },

    async getFuelRecords(carId) {
      const records = read('fuel_logs', [])
        .filter((r) => sameId(r.car_id, carId))
        .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
      if (records.length === 0) return { records: [], stats: { recordCount: 0, totalDistance: 0, totalFuel: 0 } };
      return {
        records,
        stats: {
          recordCount: records.length,
          totalDistance: sum(records, 'distance').toFixed(1), // strings, as in the original
          totalFuel: sum(records, 'fuel_used').toFixed(2),
        },
      };
    },

    // DEFECT: accepts zero and negative values.
    async addFuelRecord(carId, input) {
      const logs = read('fuel_logs', []);
      const record = {
        id: newId(), car_id: carId, distance: parseFloat(input.distance), fuel_used: parseFloat(input.fuel_used),
        notes: input.notes || '', created_at: new Date().toISOString(),
      };
      logs.unshift(record);
      write('fuel_logs', logs);

      // DEFECT: this is distance per LOG, although the interface labels it km/day.
      const own = logs.filter((l) => sameId(l.car_id, carId));
      const average = own.length > 1 ? sum(own, 'distance') / own.length : parseFloat(input.distance);
      const cars = read('cars', []);
      const index = cars.findIndex((c) => sameId(c.id, carId));
      if (index !== -1) {
        cars[index].avg_daily_distance_actual = parseFloat(average.toFixed(1));
        write('cars', cars);
      }
      return { record, stats: (await service.getFuelRecords(carId)).stats };
    },

    async deleteFuelRecord(carId, recordId) {
      write('fuel_logs', read('fuel_logs', []).filter((l) => !sameId(l.id, recordId)));
      return { success: true, stats: (await service.getFuelRecords(carId)).stats };
    },

    async predictFuel(carId, input) {
      const { stats } = await service.getFuelRecords(carId);
      const distance = parseFloat(input.distance) || 50;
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

    // Fixed text in the original, not live prices.
    async getFuelPrices() {
      return {
        prices: [
          { fuel: 'Petrol (RON 95)', price: '₵14.85', currency: 'GHS · GOIL / Shell' },
          { fuel: 'Diesel (AGO)', price: '₵15.20', currency: 'GHS · TotalEnergies' },
          { fuel: 'LPG', price: '₵13.90', currency: 'GHS · Ghana Gas' },
        ],
      };
    },

    async getNotificationPreference() {
      return { notificationsOptIn: read('notif_opt_in', false) };
    },

    async setNotificationPreference(value) {
      write('notif_opt_in', value);
      return { success: true };
    },

    // DEFECT: an undecodable VIN can return an empty make and model.
    async decodeVin(vin) {
      const url = `https://vpic.nhtsa.dot.gov/api/vehicles/decodevinvalues/${encodeURIComponent(vin)}?format=json`;
      const data = await (await fetchFn(url)).json();
      if (!data.Results || data.Results.length === 0) throw new Error('Could not decode VIN');
      const r = data.Results[0];
      return {
        decoded: {
          make: r.Make ? r.Make.trim() : '',
          model: r.Model ? r.Model.trim() : '',
          year: r.ModelYear ? parseInt(r.ModelYear, 10) : 2020,
          engine: r.DisplacementL ? `${r.DisplacementL}L ${r.EngineConfiguration || ''}` : '',
          fuelType: r.FuelTypePrimary ? r.FuelTypePrimary.trim() : 'Petrol',
          bodyClass: r.BodyClass || '',
        },
      };
    },

    // DEFECT: failures look like "no places"; counts and distanceKm, which the map expects, are absent.
    async getNearbyPlaces(lat, lng, { radius = 10000 } = {}) {
      const query = `[out:json][timeout:15];(node["amenity"="fuel"](around:${radius},${lat},${lng});node["shop"="car_repair"](around:${radius},${lat},${lng}););out body;`;
      try {
        const response = await fetchFn('https://overpass-api.de/api/interpreter?data=' + encodeURIComponent(query));
        return {
          places: ((await response.json()).elements || []).map((el) => {
            const fuel = el.tags?.amenity === 'fuel';
            return {
              id: el.id,
              name: el.tags?.name || (fuel ? 'Fuel Station' : 'Auto Repair'),
              type: fuel ? 'fuel' : 'mechanic',
              lat: el.lat,
              lng: el.lon,
            };
          }),
        };
      } catch {
        return { places: [] };
      }
    },
  };
  return service;
}
