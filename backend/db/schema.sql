-- GREG server database schema, July 2026.
-- Recovered verbatim from greg-db-backup/greg.db. Structure only: no user data.
PRAGMA foreign_keys = ON;

CREATE TABLE users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    subscription_status TEXT NOT NULL DEFAULT 'free',
    preferred_payment_method TEXT,
    subscription_price_usd REAL NOT NULL DEFAULT 3.33,
    subscription_started_at TEXT,
    next_billing_at TEXT,
    notifications_opt_in INTEGER NOT NULL DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now'))
  , password_hash TEXT);

CREATE TABLE admin_users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    name TEXT NOT NULL DEFAULT 'Admin',
    created_at TEXT DEFAULT (datetime('now'))
  );

CREATE TABLE admin_sessions (
    token TEXT PRIMARY KEY,
    admin_id INTEGER NOT NULL,
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (admin_id) REFERENCES admin_users(id) ON DELETE CASCADE
  );

CREATE TABLE payments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    reference TEXT NOT NULL UNIQUE,
    amount_minor INTEGER NOT NULL,
    currency TEXT NOT NULL DEFAULT 'GHS',
    channel TEXT,
    status TEXT NOT NULL DEFAULT 'pending',
    paystack_data TEXT,
    created_at TEXT DEFAULT (datetime('now')),
    paid_at TEXT,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

CREATE TABLE sessions (
    token TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

CREATE TABLE cars (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    make TEXT NOT NULL DEFAULT '',
    model TEXT NOT NULL DEFAULT '',
    year INTEGER,
    nickname TEXT,
    plate TEXT,
    fuel_unit TEXT NOT NULL DEFAULT 'liters',
    distance_unit TEXT NOT NULL DEFAULT 'km',
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

CREATE TABLE fuel_records (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    car_id INTEGER NOT NULL,
    distance REAL NOT NULL CHECK (distance > 0),
    fuel_used REAL NOT NULL CHECK (fuel_used > 0),
    notes TEXT,
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (car_id) REFERENCES cars(id) ON DELETE CASCADE
  );

CREATE TABLE maintenance_tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    car_id INTEGER,
    title TEXT NOT NULL,
    due_date TEXT,
    completed INTEGER NOT NULL DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (car_id) REFERENCES cars(id) ON DELETE SET NULL
  );

CREATE TABLE vehicle_vitals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    car_id INTEGER NOT NULL,
    vital_key TEXT NOT NULL,
    last_checked_date TEXT NOT NULL,
    last_odometer_km REAL,
    next_due_date TEXT,
    next_due_odometer_km REAL,
    status TEXT NOT NULL DEFAULT 'ok',
    notes TEXT,
    updated_at TEXT DEFAULT (datetime('now')),
    UNIQUE(car_id, vital_key),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (car_id) REFERENCES cars(id) ON DELETE CASCADE
  );

CREATE TABLE prediction_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    car_id INTEGER NOT NULL,
    trip_distance REAL NOT NULL,
    predicted_fuel REAL,
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (car_id) REFERENCES cars(id) ON DELETE CASCADE
  );

CREATE TABLE activity_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    message TEXT NOT NULL,
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

CREATE TABLE password_reset_tokens (
    token TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    expires_at TEXT NOT NULL,
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

CREATE INDEX idx_sessions_user ON sessions(user_id);

CREATE INDEX idx_cars_user ON cars(user_id);

CREATE INDEX idx_fuel_car ON fuel_records(car_id);

CREATE INDEX idx_maintenance_user ON maintenance_tasks(user_id);

CREATE INDEX idx_prediction_user ON prediction_logs(user_id);

CREATE INDEX idx_activity_user ON activity_logs(user_id);

CREATE INDEX idx_payments_user ON payments(user_id);

CREATE INDEX idx_payments_status ON payments(status);

CREATE INDEX idx_admin_sessions ON admin_sessions(admin_id);

CREATE INDEX idx_vitals_car ON vehicle_vitals(car_id);

CREATE INDEX idx_reset_tokens_user ON password_reset_tokens(user_id);
