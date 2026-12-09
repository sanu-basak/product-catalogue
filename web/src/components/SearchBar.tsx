import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';

export function SearchBar() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const currentQuery = params.get('q') ?? '';
  const [value, setValue] = useState(currentQuery);
  const [hint, setHint] = useState<string | null>(null);

  // Keep the box in sync when the URL changes (back button, links).
  useEffect(() => setValue(currentQuery), [currentQuery]);

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const query = value.trim();
    if (!query) {
      setHint('Enter a search term');
      return;
    }
    setHint(null);
    navigate(`/search?${new URLSearchParams({ q: query })}`);
  }

  return (
    <form className="search" role="search" onSubmit={onSubmit} noValidate>
      <label htmlFor="search-input" className="visually-hidden">
        Search products
      </label>
      <input
        id="search-input"
        type="search"
        placeholder="Search products"
        value={value}
        maxLength={100}
        onChange={(e) => {
          setValue(e.target.value);
          setHint(null);
        }}
        aria-describedby={hint ? 'search-hint' : undefined}
      />
      <button type="submit">Search</button>
      {hint && (
        <span id="search-hint" className="search__hint" role="alert">
          {hint}
        </span>
      )}
    </form>
  );
}
