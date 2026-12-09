import { useSearchParams } from 'react-router-dom';
import { api } from '../api/client';
import { useApi } from '../hooks/useApi';
import { ProductGrid } from '../components/ProductTile';
import { ErrorMessage, Loading } from '../components/Status';

export function SearchPage() {
  const [params] = useSearchParams();
  const query = (params.get('q') ?? '').trim();

  if (!query) {
    return <p className="status">Enter a search term to find products.</p>;
  }
  return <SearchResults key={query} query={query} />;
}

function SearchResults({ query }: { query: string }) {
  const search = useApi((signal) => api.search(query, signal), [query]);

  return (
    <>
      <h1>Results for &ldquo;{query}&rdquo;</h1>
      {search.status === 'loading' && <Loading label="Searching…" />}
      {search.status === 'error' && <ErrorMessage error={search.error} />}
      {search.status === 'success' &&
        (search.data.results.length === 0 ? (
          <p className="status">No products match &ldquo;{query}&rdquo;. Try a different term.</p>
        ) : (
          <>
            <p className="muted">
              {search.data.results.length} {search.data.results.length === 1 ? 'product' : 'products'} found
            </p>
            <ProductGrid products={search.data.results} label="Search results" />
          </>
        ))}
    </>
  );
}
