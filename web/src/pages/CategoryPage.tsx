import { useParams } from 'react-router-dom';
import { api } from '../api/client';
import { useApi } from '../hooks/useApi';
import { ProductGrid } from '../components/ProductTile';
import { ErrorMessage, Loading } from '../components/Status';

export function CategoryPage() {
  const { slug = '' } = useParams();
  const page = useApi((signal) => api.getCategory(slug, signal), [slug]);

  if (page.status === 'loading') return <Loading />;
  if (page.status === 'error') return <ErrorMessage error={page.error} />;

  const { category, topRated, additional } = page.data;
  return (
    <>
      <h1>{category.name}</h1>
      <section>
        <h2>Top rated in {category.name}</h2>
        <ProductGrid products={topRated} label={`Top rated in ${category.name}`} />
      </section>
      {additional.length > 0 && (
        <section>
          <h2>More in {category.name}</h2>
          <ProductGrid products={additional} label={`More in ${category.name}`} />
        </section>
      )}
    </>
  );
}
