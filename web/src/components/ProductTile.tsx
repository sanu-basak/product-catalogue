import { Link } from 'react-router-dom';
import type { Product } from '../api/types';
import { formatPrice } from '../format';

export function ProductTile({ product }: { product: Product }) {
  return (
    <li className="tile">
      <Link to={`/products/${encodeURIComponent(product.id)}`} className="tile__link">
        <div className="tile__image">
          <img src={product.imageUrl} alt="" loading="lazy" />
        </div>
        <span className="tile__title">{product.title}</span>
        <span className="tile__meta">
          <span className="price">{formatPrice(product.price)}</span>
          {product.rating && (
            <span className="rating" aria-label={`Rated ${product.rating.average} out of 5`}>
              ★ {product.rating.average.toFixed(1)}
            </span>
          )}
        </span>
      </Link>
    </li>
  );
}

export function ProductGrid({ products, label }: { products: Product[]; label: string }) {
  return (
    <ul className="grid" aria-label={label}>
      {products.map((p) => (
        <ProductTile key={p.id} product={p} />
      ))}
    </ul>
  );
}
