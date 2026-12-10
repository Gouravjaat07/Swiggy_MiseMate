import * as SQLite from 'expo-sqlite';
import {
  INITIAL_ORDER_HISTORY,
  INITIAL_SIMULATED_ORDERS,
  MENU_CATALOG,
  PERSONAS,
  buildInitialWeeklyMeals,
} from '../../../src/data/seedData';
import type {
  HistoricalMealRecord,
  MenuItem,
  PlannedMeal,
  SimulatedOrder,
  StudentPersona,
} from '../../../src/domain/types';
import { calculateCartTotals } from '../domain/commerce';

export interface CartLine {
  menuItemId: string;
  quantity: number;
}

export interface DemoSnapshot {
  persona: StudentPersona;
  meals: PlannedMeal[];
  history: HistoricalMealRecord[];
  orders: SimulatedOrder[];
  cart: CartLine[];
  planApproved: boolean;
}

let databasePromise: Promise<SQLite.SQLiteDatabase> | undefined;

async function database(): Promise<SQLite.SQLiteDatabase> {
  if (!databasePromise) {
    databasePromise = SQLite.openDatabaseAsync('swiggy-misemate.db').then(async (db) => {
      await db.execAsync('PRAGMA journal_mode = WAL;');
      const versionRow = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
      const version = versionRow?.user_version ?? 0;
      if (version > 1) throw new Error(`Local database version ${version} is newer than this app supports.`);
      if (version < 1) {
        await db.withTransactionAsync(async () => {
          await db.execAsync(`
            CREATE TABLE IF NOT EXISTS demo_meta (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
            CREATE TABLE IF NOT EXISTS profiles (id TEXT PRIMARY KEY NOT NULL, data TEXT NOT NULL);
            CREATE TABLE IF NOT EXISTS planned_meals (id TEXT PRIMARY KEY NOT NULL, data TEXT NOT NULL);
            CREATE TABLE IF NOT EXISTS meal_history (id TEXT PRIMARY KEY NOT NULL, data TEXT NOT NULL);
            CREATE TABLE IF NOT EXISTS orders (id TEXT PRIMARY KEY NOT NULL, data TEXT NOT NULL);
            CREATE TABLE IF NOT EXISTS cart_lines (
              menu_item_id TEXT PRIMARY KEY NOT NULL,
              quantity INTEGER NOT NULL CHECK(quantity BETWEEN 1 AND 10)
            );
            PRAGMA user_version = 1;
          `);
        });
      }
      return db;
    }).catch((error: unknown) => {
      databasePromise = undefined;
      throw error;
    });
  }
  return databasePromise;
}

export async function initializeDemoData(): Promise<DemoSnapshot> {
  const db = await database();
  const seeded = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM demo_meta WHERE key = ?',
    'seed-version',
  );
  if (!seeded) {
    await db.withTransactionAsync(async () => {
      const persona = PERSONAS[0];
      await db.runAsync('INSERT OR REPLACE INTO profiles (id, data) VALUES (?, ?)', 'active', JSON.stringify(persona));
      for (const meal of buildInitialWeeklyMeals(persona)) {
        await db.runAsync('INSERT OR REPLACE INTO planned_meals (id, data) VALUES (?, ?)', meal.id, JSON.stringify(meal));
      }
      for (const record of INITIAL_ORDER_HISTORY) {
        await db.runAsync('INSERT OR REPLACE INTO meal_history (id, data) VALUES (?, ?)', record.id, JSON.stringify(record));
      }
      for (const order of INITIAL_SIMULATED_ORDERS) {
        await db.runAsync('INSERT OR REPLACE INTO orders (id, data) VALUES (?, ?)', order.id, JSON.stringify(order));
      }
      await db.runAsync('INSERT OR REPLACE INTO demo_meta (key, value) VALUES (?, ?)', 'plan-approved', 'false');
      await db.runAsync('INSERT INTO demo_meta (key, value) VALUES (?, ?)', 'seed-version', '1');
    });
  }
  return loadDemoData(db);
}

async function loadDemoData(db: SQLite.SQLiteDatabase): Promise<DemoSnapshot> {
  const profiles = await db.getAllAsync<{ data: string }>('SELECT data FROM profiles WHERE id = ?', 'active');
  const meals = await db.getAllAsync<{ data: string }>('SELECT data FROM planned_meals ORDER BY id');
  const history = await db.getAllAsync<{ data: string }>('SELECT data FROM meal_history ORDER BY id');
  const orders = await db.getAllAsync<{ data: string }>('SELECT data FROM orders ORDER BY rowid DESC');
  const cart = await db.getAllAsync<{ menu_item_id: string; quantity: number }>(
    'SELECT menu_item_id, quantity FROM cart_lines ORDER BY rowid',
  );
  const approval = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM demo_meta WHERE key = ?',
    'plan-approved',
  );
  return {
    persona: profiles[0] ? JSON.parse(profiles[0].data) as StudentPersona : PERSONAS[0],
    meals: meals.map((row) => JSON.parse(row.data) as PlannedMeal),
    history: history.map((row) => JSON.parse(row.data) as HistoricalMealRecord),
    orders: orders.map((row) => JSON.parse(row.data) as SimulatedOrder),
    cart: cart.map((row) => ({ menuItemId: row.menu_item_id, quantity: row.quantity })),
    planApproved: approval?.value === 'true',
  };
}

export async function savePlan(meals: PlannedMeal[], approved: boolean): Promise<void> {
  const db = await database();
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM planned_meals');
    for (const meal of meals) {
      await db.runAsync('INSERT INTO planned_meals (id, data) VALUES (?, ?)', meal.id, JSON.stringify(meal));
    }
    await db.runAsync(
      'INSERT OR REPLACE INTO demo_meta (key, value) VALUES (?, ?)',
      'plan-approved',
      approved ? 'true' : 'false',
    );
  });
}

export async function saveCart(lines: CartLine[]): Promise<void> {
  const db = await database();
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM cart_lines');
    for (const line of lines) {
      await db.runAsync(
        'INSERT INTO cart_lines (menu_item_id, quantity) VALUES (?, ?)',
        line.menuItemId,
        Math.min(10, Math.max(1, Math.floor(line.quantity))),
      );
    }
  });
}

export async function saveProfile(persona: StudentPersona): Promise<void> {
  const db = await database();
  await db.runAsync(
    'INSERT OR REPLACE INTO profiles (id, data) VALUES (?, ?)',
    'active',
    JSON.stringify(persona),
  );
}

export async function placeDemoOrder(totalPaise: number, lines: CartLine[]): Promise<SimulatedOrder> {
  if (lines.length === 0) throw new Error('Your cart is empty.');
  const items = lines.map((line) => {
    const item = MENU_CATALOG.find((candidate) => candidate.id === line.menuItemId);
    if (!item || !item.available) throw new Error('An item in your cart is no longer available.');
    return { item, quantity: line.quantity };
  });
  const { subtotalPaise: itemTotal, feesPaise } = calculateCartTotals(lines, MENU_CATALOG);
  if (totalPaise !== itemTotal + feesPaise) throw new Error('Cart total changed. Review your order before checkout.');
  const first = items[0].item;
  const now = new Date().toISOString();
  const order: SimulatedOrder = {
    id: `ORD-DEMO-${Date.now()}`,
    plannedMealId: '',
    istDate: now.slice(0, 10),
    mealType: 'DINNER',
    itemName: items.map(({ item, quantity }) => `${quantity}× ${item.name}`).join(', '),
    restaurantName: first.restaurantName,
    mode: 'SIMULATED',
    state: 'CONFIRMED',
    itemsPaise: itemTotal,
    feesPaise,
    discountPaise: 0,
    totalPaise,
    idempotencyKey: `mobile-${Date.now()}`,
    providerRef: 'DEMO-ONLY',
    timeline: [{ state: 'CONFIRMED', at: now, note: 'Demo order confirmed locally. No payment was made.' }],
  };
  const db = await database();
  await db.withTransactionAsync(async () => {
    await db.runAsync('INSERT INTO orders (id, data) VALUES (?, ?)', order.id, JSON.stringify(order));
    for (const { item, quantity } of items) {
      for (let index = 0; index < quantity; index += 1) {
        const history: HistoricalMealRecord = {
          id: `${order.id}-${item.id}-${index}`,
          istDate: order.istDate,
          mealType: 'DINNER',
          menuItemId: item.id,
          outcome: 'FOLLOWED',
          paidPaise: item.pricePaise,
        };
        await db.runAsync('INSERT INTO meal_history (id, data) VALUES (?, ?)', history.id, JSON.stringify(history));
      }
    }
    await db.runAsync('DELETE FROM cart_lines');
  });
  return order;
}

export async function resetDemoData(): Promise<DemoSnapshot> {
  const db = await database();
  await db.withTransactionAsync(async () => {
    await db.execAsync('DELETE FROM profiles; DELETE FROM planned_meals; DELETE FROM meal_history; DELETE FROM orders; DELETE FROM cart_lines; DELETE FROM demo_meta;');
  });
  return initializeDemoData();
}

export function getMenuItem(id: string): MenuItem | undefined {
  return MENU_CATALOG.find((item) => item.id === id);
}

export function menuCatalog(): MenuItem[] {
  return MENU_CATALOG;
}
