import { del, get, post, put } from './client';

export interface ServerCartLine {
  menuItemId: string;
  quantity: number;
}

export interface ServerCart {
  lines: ServerCartLine[];
  version: number;
}

export const getCart = (signal?: AbortSignal): Promise<ServerCart> =>
  get<ServerCart>('/api/v1/cart', signal);

export const putCart = (
  lines: ServerCartLine[],
  expectedVersion: number,
  signal?: AbortSignal,
): Promise<ServerCart> => put<ServerCart>('/api/v1/cart', { lines, expectedVersion }, signal);

export const mergeCart = (lines: ServerCartLine[], signal?: AbortSignal): Promise<ServerCart> =>
  post<ServerCart>('/api/v1/cart/merge', { lines }, signal);

export const clearServerCart = (signal?: AbortSignal): Promise<ServerCart> =>
  del<ServerCart>('/api/v1/cart', signal);
