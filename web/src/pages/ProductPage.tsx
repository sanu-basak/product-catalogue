import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api/client';
import { useApi } from '../hooks/useApi';
import { ErrorMessage, Loading } from '../components/Status';
import { EnquiryForm } from '../components/EnquiryForm';
import { formatPrice } from '../format';

export function ProductPage() {
  const { id = '' } = useParams();
  const state = useApi((signal) => api.getProduct(id, signal), [id]);
  const [enquiring, setEnquiring] = useState(false);

  if (state.status === 'loading') return <Loading />;
  if (state.status === 'error') return <ErrorMessage error={state.error} />;

  const { product } = state.data;
  return (
    <article className="product">
      <div className="product__image">
        <img src={product.imageUrl} alt={product.title} />
      </div>
      <div className="product__body">
        <Link to={`/categories/${product.category.slug}`} className="muted">
          {product.category.name}
        </Link>
        <h1>{product.title}</h1>
        <p className="product__price">{formatPrice(product.price)}</p>
        {product.rating && (
          <p className="muted">
            ★ {product.rating.average.toFixed(1)} from {product.rating.count} reviews
          </p>
        )}
        <p>{product.description}</p>

        {enquiring ? (
          <EnquiryForm productId={product.id} productTitle={product.title} />
        ) : (
          <button type="button" className="button" onClick={() => setEnquiring(true)}>
            Enquire
          </button>
        )}
      </div>
    </article>
  );
}
