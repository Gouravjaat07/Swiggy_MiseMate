import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  INITIAL_ORDER_HISTORY,
  INITIAL_SIMULATED_ORDERS,
  PERSONAS,
  buildInitialWeeklyMeals,
} from '../../../src/data/seedData';
import {
  generateDeterministicPlan,
  isAllergenSafe,
  isDietCompatible,
  validatePlan,
} from '../../../src/domain/planner';
import type { MenuItem, PlannedMeal, SimulatedOrder, StudentPersona } from '../../../src/domain/types';
import {
  getMenuItem,
  initializeDemoData,
  menuCatalog,
  placeDemoOrder,
  resetDemoData,
  saveCart,
  savePlan,
  saveProfile,
  type CartLine,
} from '../repositories/demoRepository';
import type { DemoSnapshot } from '../repositories/demoRepository';
import { calculateCartTotals } from '../domain/commerce';

interface DemoContextValue extends DemoSnapshot {
  catalog: MenuItem[];
  ready: boolean;
  error: string | null;
  validation: ReturnType<typeof validatePlan>;
  addToCart: (itemId: string) => Promise<void>;
  changeQuantity: (itemId: string, quantity: number) => Promise<void>;
  generatePlan: () => Promise<void>;
  toggleMealSkipped: (mealId: string) => Promise<void>;
  approvePlan: () => Promise<boolean>;
  checkout: () => Promise<SimulatedOrder>;
  changePersona: (persona: StudentPersona) => Promise<void>;
  reset: () => Promise<void>;
}

const DemoContext = createContext<DemoContextValue | null>(null);

export function DemoProvider({ children }: React.PropsWithChildren) {
  const [snapshot, setSnapshot] = useState<DemoSnapshot>(() => ({
    persona: PERSONAS[0],
    meals: buildInitialWeeklyMeals(PERSONAS[0]),
    history: INITIAL_ORDER_HISTORY,
    orders: INITIAL_SIMULATED_ORDERS,
    cart: [],
    planApproved: false,
  }));
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const catalog = useMemo(() => menuCatalog(), []);
  const checkoutInProgress = useRef(false);

  const refresh = useCallback(async () => {
    setReady(false);
    try {
      const state = await initializeDemoData();
      setSnapshot(state);
      setError(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to open local demo data.');
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const requireSnapshot = () => {
    return snapshot;
  };

  const persistCart = async (cart: CartLine[]) => {
    await saveCart(cart);
    setSnapshot((current) => ({ ...current, cart }));
  };

  const addToCart = async (itemId: string) => {
    const item = getMenuItem(itemId);
    if (!item?.available) throw new Error('This menu item is unavailable.');
    const current = requireSnapshot();
    if (!isDietCompatible(current.persona.diet, item)) throw new Error('This item does not match your saved diet preference.');
    if (!isAllergenSafe(current.persona.allergens, item).safe) throw new Error('This item is blocked by your saved allergy profile.');
    const line = current.cart.find((candidate) => candidate.menuItemId === itemId);
    if ((line?.quantity ?? 0) >= 10) throw new Error('A maximum of 10 of each item can be added.');
    const cart = line
      ? current.cart.map((candidate) => candidate.menuItemId === itemId ? { ...candidate, quantity: candidate.quantity + 1 } : candidate)
      : [...current.cart, { menuItemId: itemId, quantity: 1 }];
    await persistCart(cart);
  };

  const changeQuantity = async (itemId: string, quantity: number) => {
    const current = requireSnapshot();
    const cart = quantity < 1
      ? current.cart.filter((line) => line.menuItemId !== itemId)
      : current.cart.map((line) => line.menuItemId === itemId ? { ...line, quantity: Math.min(10, quantity) } : line);
    await persistCart(cart);
  };

  const persistPlan = async (meals: PlannedMeal[], approved: boolean) => {
    await savePlan(meals, approved);
    setSnapshot((current) => ({ ...current, meals, planApproved: approved }));
  };

  const generatePlan = async () => {
    const current = requireSnapshot();
    const result = generateDeterministicPlan(current.meals, catalog, current.persona);
    await persistPlan(result.meals, false);
  };

  const toggleMealSkipped = async (mealId: string) => {
    const current = requireSnapshot();
    const meals = current.meals.map((meal) => meal.id === mealId
      ? { ...meal, status: meal.status === 'SKIPPED' ? 'PLANNED' as const : 'SKIPPED' as const }
      : meal);
    await persistPlan(meals, false);
  };

  const validation = validatePlan(snapshot.meals, catalog, snapshot.persona);

  const approvePlan = async () => {
    if (!validation.ok) return false;
    await persistPlan(requireSnapshot().meals, true);
    return true;
  };

  const checkout = async () => {
    if (checkoutInProgress.current) throw new Error('Checkout is already being processed.');
    checkoutInProgress.current = true;
    const current = requireSnapshot();
    try {
      const { totalPaise } = calculateCartTotals(current.cart, catalog);
      const order = await placeDemoOrder(totalPaise, current.cart);
      const latest = await initializeDemoData();
      setSnapshot(latest);
      return order;
    } finally {
      checkoutInProgress.current = false;
    }
  };

  const changePersona = async (persona: StudentPersona) => {
    await saveProfile(persona);
    setSnapshot((current) => ({ ...current, persona }));
  };

  const reset = async () => {
    const state = await resetDemoData();
    setSnapshot(state);
  };

  const value = {
    ...snapshot,
    catalog,
    ready,
    error,
    validation,
    addToCart,
    changeQuantity,
    generatePlan,
    toggleMealSkipped,
    approvePlan,
    checkout,
    changePersona,
    reset,
  };
  return <DemoContext.Provider value={value}>{children}</DemoContext.Provider>;
}

export function useDemo(): DemoContextValue {
  const context = useContext(DemoContext);
  if (!context) throw new Error('useDemo must be used within DemoProvider.');
  return context;
}
