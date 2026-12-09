import type {
  ApiErrorBody,
  CategoriesResponse,
  CategoryPageResponse,
  EnquiryRequest,
  EnquiryResponse,
  HomeResponse,
  ProductResponse,
  SearchResponse,
} from './types';

/**
 * The only module that knows how to reach the backend. Components call these
 * functions and never `fetch` directly, so the transport can change (auth
 * headers, a different base URL, React Query, a mobile client) in one place.
 */
const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '/api';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fields: Record<string, string> = {},
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      ...init,
      headers: { Accept: 'application/json', ...init.headers },
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new ApiError(0, 'NETWORK_ERROR', 'Could not reach the server. Check your connection and try again.');
  }

  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const err = (body as ApiErrorBody | null)?.error;
    throw new ApiError(
      response.status,
      err?.code ?? 'UNKNOWN',
      err?.message ?? 'Something went wrong. Please try again.',
      err?.fields,
    );
  }
  return body as T;
}

export const api = {
  getHome: (signal?: AbortSignal) => request<HomeResponse>('/home', { signal }),
  getCategories: (signal?: AbortSignal) => request<CategoriesResponse>('/categories', { signal }),
  getCategory: (slug: string, signal?: AbortSignal) =>
    request<CategoryPageResponse>(`/categories/${encodeURIComponent(slug)}`, { signal }),
  search: (query: string, signal?: AbortSignal) =>
    request<SearchResponse>(`/search?${new URLSearchParams({ q: query })}`, { signal }),
  getProduct: (id: string, signal?: AbortSignal) =>
    request<ProductResponse>(`/products/${encodeURIComponent(id)}`, { signal }),
  submitEnquiry: (enquiry: EnquiryRequest) =>
    request<EnquiryResponse>('/enquiries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(enquiry),
    }),
};

export type Api = typeof api;
