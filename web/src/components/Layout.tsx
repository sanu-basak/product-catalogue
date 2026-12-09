import { Link, NavLink, Outlet } from 'react-router-dom';
import { api } from '../api/client';
import { useApi } from '../hooks/useApi';
import { brand } from '../brand';
import { SearchBar } from './SearchBar';

export function Layout() {
  const categories = useApi((signal) => api.getCategories(signal), []);

  return (
    <div className="app">
      <header className="header">
        <div className="header__inner container">
          <Link to="/" className="brand">
            {brand.name}
          </Link>
          <SearchBar />
        </div>
        <nav className="category-nav container" aria-label="Categories">
          {categories.status === 'success' &&
            categories.data.categories.map((c) => (
              <NavLink key={c.slug} to={`/categories/${c.slug}`}>
                {c.name}
              </NavLink>
            ))}
        </nav>
      </header>
      <main className="container main">
        <Outlet />
      </main>
      <footer className="footer container">
        <small>
          {brand.name} &middot; {brand.tagline}
        </small>
      </footer>
    </div>
  );
}
