import { api } from '../api/client';
import { useApi } from '../hooks/useApi';
import { ProductGrid } from '../components/ProductTile';
import { ErrorMessage, Loading } from '../components/Status';
import { brand } from '../brand';

export function HomePage() {
  const home = useApi((signal) => api.getHome(signal), []);

  return (
    <>
      <section className="hero">
        <h1>{brand.name}</h1>
        <p>{brand.tagline}</p>
      </section>
      <section>
        <h2>Top rated</h2>
        {home.status === 'loading' && <Loading />}
        {home.status === 'error' && <ErrorMessage error={home.error} />}
        {home.status === 'success' && <ProductGrid products={home.data.topRated} label="Top rated products" />}
      </section>
    </>
  );
}
