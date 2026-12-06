import { get, post, put, patch, del } from './client';
import type {
  BudgetDto, CampusDto, DashboardDto, MealLogDto, MenuItemDto, PickupPointDto,
  PlanDetail, PlanDto, PreferencesDto, ProfileDto, RecommendationDto, RestaurantDto,
} from './types';

// ---- Profile / preferences ----
export const getProfile = (signal?: AbortSignal) =>
  get<{ profile: ProfileDto }>('/api/v1/users/me/profile', signal);
export const patchProfile = (body: Partial<ProfileDto>) =>
  patch<{ profile: ProfileDto }>('/api/v1/users/me/profile', body);
export const getPreferences = (signal?: AbortSignal) =>
  get<{ preferences: PreferencesDto }>('/api/v1/users/me/preferences', signal);
export const putPreferences = (body: { dietType: string; cuisineInclude?: string[]; cuisineExclude?: string[]; dislikedIngredients?: string[]; allergens?: string[]; spice?: string; mealTimes?: Record<string, string>; restrictions?: string[] }) =>
  put<{ preferences: PreferencesDto }>('/api/v1/users/me/preferences', body);
export const putLanguage = (body: { localeId: string; languagePackVersion?: number }) =>
  put<{ profile: ProfileDto }>('/api/v1/users/me/preferences/language', body);
export const postConsent = (body: { purpose: string; granted: boolean; noticeVersion: string; locale?: string }) =>
  post('/api/v1/users/me/consents', body);

// ---- Catalog ----
export const getCampuses = (signal?: AbortSignal) =>
  get<{ items: CampusDto[] }>('/api/v1/campuses', signal);
export const getPickupPoints = (campusId: string, signal?: AbortSignal) =>
  get<{ items: PickupPointDto[] }>(`/api/v1/campuses/${campusId}/pickup-points`, signal);
export const getRestaurants = (params: Record<string, string> = {}, signal?: AbortSignal) => {
  const qs = new URLSearchParams(params).toString();
  return get<{ items: RestaurantDto[]; total: number }>(`/api/v1/restaurants${qs ? `?${qs}` : ''}`, signal);
};
export const getMenuItems = (params: Record<string, string> = {}, signal?: AbortSignal) => {
  const qs = new URLSearchParams(params).toString();
  return get<{ items: MenuItemDto[]; total: number }>(`/api/v1/menu-items${qs ? `?${qs}` : ''}`, signal);
};
export const getRestaurantMenu = (id: string, params: Record<string, string> = {}, signal?: AbortSignal) => {
  const qs = new URLSearchParams(params).toString();
  return get<{ restaurant: RestaurantDto; items: MenuItemDto[]; total: number }>(
    `/api/v1/restaurants/${id}/menu${qs ? `?${qs}` : ''}`, signal,
  );
};

// ---- Budget ----
export const getBudget = (signal?: AbortSignal) =>
  get<{ budget: BudgetDto | null }>('/api/v1/budget', signal);
export const putBudget = (body: { dailyPaise?: number | null; weeklyPaise?: number | null; monthlyPaise?: number | null; perMealPaise?: number | null }) =>
  put<{ budget: BudgetDto }>('/api/v1/budget', body);

// ---- Meal plans ----
export const generatePlan = (body: { periodType: 'WEEK' | 'MONTH'; date?: string; slotMeals?: string[]; seedOffset?: number }) =>
  post<PlanDetail>('/api/v1/meal-plans/generate', body);
export const startBlankPlan = (body: { periodType: 'WEEK' | 'MONTH'; date?: string; slotMeals?: string[] }) =>
  post<PlanDetail>('/api/v1/meal-plans/blank', body);
export const getCurrentPlan = (params: { period?: string; date?: string } = {}, signal?: AbortSignal) => {
  const qs = new URLSearchParams(params).toString();
  return get<PlanDetail>(`/api/v1/meal-plans/current${qs ? `?${qs}` : ''}`, signal);
};
export const getPlan = (planId: string, signal?: AbortSignal) =>
  get<PlanDetail>(`/api/v1/meal-plans/${planId}`, signal);
export const listPlans = (signal?: AbortSignal) =>
  get<{ items: PlanDto[] }>('/api/v1/meal-plans', signal);
export const patchDraft = (planId: string, body: { expectedVersion: number; meals: Array<{ mealSlotId: string; menuItemId?: string | null; status?: string; reason?: string; plannedTime?: string }>; notes?: string }) =>
  patch<PlanDetail>(`/api/v1/meal-plans/${planId}/draft`, body);
export const replaceMeal = (planId: string, body: { expectedVersion: number; mealSlotId: string; menuItemId: string }) =>
  post<PlanDetail>(`/api/v1/meal-plans/${planId}/draft/replace-meal`, body);
export const copyDay = (planId: string, body: { expectedVersion: number; fromDate: string; toDates: string[] }) =>
  post<PlanDetail>(`/api/v1/meal-plans/${planId}/draft/copy-day`, body);
export const validateDraft = (planId: string) =>
  post<PlanDetail>(`/api/v1/meal-plans/${planId}/draft/validate`, {});
export const approvePlan = (planId: string, expectedVersion: number) =>
  post<PlanDetail>(`/api/v1/meal-plans/${planId}/approve`, { expectedVersion });
export const discardDraft = (planId: string, expectedVersion: number) =>
  post<PlanDetail>(`/api/v1/meal-plans/${planId}/draft/discard`, { expectedVersion });
export const skipMeal = (planId: string, mealSlotId: string, expectedVersion: number) =>
  post<PlanDetail>(`/api/v1/meal-plans/${planId}/meals/${encodeURIComponent(mealSlotId)}/skip`, { expectedVersion });
export const restoreMeal = (planId: string, mealSlotId: string, expectedVersion: number) =>
  post<PlanDetail>(`/api/v1/meal-plans/${planId}/meals/${encodeURIComponent(mealSlotId)}/restore`, { expectedVersion });
export const pausePlan = (planId: string, expectedVersion: number) =>
  post(`/api/v1/meal-plans/${planId}/pause`, { expectedVersion });
export const resumePlan = (planId: string, expectedVersion: number) =>
  post(`/api/v1/meal-plans/${planId}/resume`, { expectedVersion });

// ---- Nutrition ----
export const getNutritionSummary = (params: { from?: string; to?: string } = {}, signal?: AbortSignal) => {
  const qs = new URLSearchParams(params).toString();
  return get<{ summary: DashboardDto['nutrition']; count: number }>(`/api/v1/nutrition/summary${qs ? `?${qs}` : ''}`, signal);
};
export const getNutritionHistory = (params: Record<string, string> = {}, signal?: AbortSignal) => {
  const qs = new URLSearchParams(params).toString();
  return get<{ items: MealLogDto[]; total: number; page: number }>(`/api/v1/nutrition/history${qs ? `?${qs}` : ''}`, signal);
};
export const createMealLog = (body: { menuItemId?: string; customName?: string; mealType: string; recordedAt?: string; dateLabel?: string; nutrition?: Record<string, number | null>; note?: string }) =>
  post<{ item: MealLogDto }>('/api/v1/nutrition/meal-logs', body);
export const deleteMealLog = (id: string) =>
  del<{ deleted: boolean }>(`/api/v1/nutrition/meal-logs/${id}`);
export const getRecommendations = (status?: string, signal?: AbortSignal) =>
  get<{ items: RecommendationDto[] }>(`/api/v1/nutrition/recommendations${status ? `?status=${status}` : ''}`, signal);
export const generateRecommendations = () =>
  post<{ items: RecommendationDto[] }>('/api/v1/nutrition/recommendations/generate', {});
export const dismissRecommendation = (id: string) =>
  post(`/api/v1/nutrition/recommendations/${id}/dismiss`, {});
export const approveRecommendation = (id: string, body: { planId: string; mealSlotId: string; expectedVersion: number }) =>
  post<PlanDetail & { item: RecommendationDto }>(`/api/v1/nutrition/recommendations/${id}/approve`, body);

// ---- Dashboard ----
export const getDashboard = (signal?: AbortSignal) =>
  get<DashboardDto>('/api/v1/dashboard', signal);
