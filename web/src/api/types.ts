/**
 * The API contract as the client sees it. Mirrors api/src/domain/product.ts
 * and the route payloads in api/src/http/routes.ts. (Next step: generate both
 * from one OpenAPI spec or a shared package so they cannot drift.)
 */

export interface Category {
  slug: string;
  name: string;
}

export interface Product {
  id: string;
  title: string;
  description: string;
  price: { amount: number; currency: string };
  imageUrl: string;
  category: Category;
  rating: { average: number; count: number } | null;
}

export interface HomeResponse {
  topRated: Product[];
}

export interface CategoriesResponse {
  categories: Category[];
}

export interface CategoryPageResponse {
  category: Category;
  topRated: Product[];
  additional: Product[];
}

export interface SearchResponse {
  query: string;
  results: Product[];
}

export interface ProductResponse {
  product: Product;
}

export interface EnquiryRequest {
  productId: string;
  name: string;
  email: string;
  phone?: string;
  message?: string;
}

export interface EnquiryResponse {
  reference: string;
}

export interface ApiErrorBody {
  error: { code: string; message: string; fields?: Record<string, string> };
}
