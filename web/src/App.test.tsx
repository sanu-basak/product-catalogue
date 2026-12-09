import { describe, expect, it } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { App, routerFuture } from './App';
import { mockFetch, product } from './test/fixtures';

/**
 * One test per acceptance criterion, driving the real components and API
 * client through the UI; only the network (`fetch`) is faked.
 */

const categories = {
  categories: [
    { slug: 'electronics', name: 'Electronics' },
    { slug: 'mens-clothing', name: "Men's clothing" },
  ],
};

const topFive = ['1', '2', '3', '4', '5'].map((id) => product({ id, title: `Featured ${id}` }));

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]} future={routerFuture}>
      <App />
    </MemoryRouter>,
  );
}

describe('Home page', () => {
  it('shows the 5 chosen top-rated products', async () => {
    mockFetch({ '/api/categories': { body: categories }, '/api/home': { body: { topRated: topFive } } });
    renderAt('/');

    const grid = await screen.findByRole('list', { name: 'Top rated products' });
    const tiles = within(grid).getAllByRole('link');
    expect(tiles).toHaveLength(5);
    expect(tiles.map((t) => t.textContent)).toEqual(topFive.map((p) => expect.stringContaining(p.title)));
  });

  it('shows an error message when the API is unavailable', async () => {
    mockFetch({
      '/api/categories': { body: categories },
      '/api/home': {
        status: 502,
        body: { error: { code: 'UPSTREAM_UNAVAILABLE', message: 'A service we depend on is unavailable.' } },
      },
    });
    renderAt('/');
    expect(await screen.findByRole('alert')).toHaveTextContent('A service we depend on is unavailable.');
  });
});

describe('Category page', () => {
  it('shows top-rated and additional products after clicking a category link', async () => {
    mockFetch({
      '/api/categories/electronics': {
        body: {
          category: { slug: 'electronics', name: 'Electronics' },
          topRated: [product({ id: '11', title: 'Fast SSD' })],
          additional: [product({ id: '13', title: 'Monitor' })],
        },
      },
      '/api/categories': { body: categories },
      '/api/home': { body: { topRated: topFive } },
    });
    renderAt('/');

    await userEvent.click(await screen.findByRole('link', { name: 'Electronics' }));

    const top = await screen.findByRole('list', { name: 'Top rated in Electronics' });
    expect(within(top).getByText('Fast SSD')).toBeInTheDocument();
    const more = screen.getByRole('list', { name: 'More in Electronics' });
    expect(within(more).getByText('Monitor')).toBeInTheDocument();
  });
});

describe('Search', () => {
  it('shows only matching products after clicking the search button', async () => {
    const fetchSpy = mockFetch({
      '/api/search': { body: { query: 'jacket', results: [product({ title: 'Mens Cotton Jacket' })] } },
      '/api/categories': { body: categories },
      '/api/home': { body: { topRated: topFive } },
    });
    renderAt('/');

    await userEvent.type(screen.getByRole('searchbox', { name: 'Search products' }), 'jacket');
    await userEvent.click(screen.getByRole('button', { name: 'Search' }));

    const results = await screen.findByRole('list', { name: 'Search results' });
    expect(within(results).getAllByRole('link')).toHaveLength(1);
    expect(within(results).getByText('Mens Cotton Jacket')).toBeInTheDocument();
    expect(fetchSpy).toHaveBeenCalledWith('/api/search?q=jacket', expect.anything());
  });

  it('asks for a term instead of searching when the box is empty', async () => {
    const fetchSpy = mockFetch({ '/api/categories': { body: categories }, '/api/home': { body: { topRated: topFive } } });
    renderAt('/');

    await userEvent.click(screen.getByRole('button', { name: 'Search' }));

    expect(screen.getByRole('alert')).toHaveTextContent('Enter a search term');
    expect(fetchSpy).not.toHaveBeenCalledWith(expect.stringContaining('/api/search'), expect.anything());
  });

  it('says so when nothing matches', async () => {
    mockFetch({
      '/api/search': { body: { query: 'zzz', results: [] } },
      '/api/categories': { body: categories },
    });
    renderAt('/search?q=zzz');
    expect(await screen.findByText(/No products match/)).toBeInTheDocument();
  });
});

describe('Product page', () => {
  it('opens the product details page when a tile is clicked', async () => {
    mockFetch({
      '/api/products/3': {
        body: { product: product({ id: '3', title: 'Featured 3', description: 'A very nice jacket.' }) },
      },
      '/api/categories': { body: categories },
      '/api/home': { body: { topRated: topFive } },
    });
    renderAt('/');

    await userEvent.click(await screen.findByRole('link', { name: /Featured 3/ }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Featured 3' })).toBeInTheDocument();
    expect(screen.getByText('A very nice jacket.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Enquire' })).toBeInTheDocument();
  });
});

describe('Enquiry', () => {
  const routes = {
    '/api/products/3': { body: { product: product({ id: '3', title: 'Mens Cotton Jacket' }) } },
    '/api/categories': { body: categories },
  };

  async function openForm() {
    renderAt('/products/3');
    await userEvent.click(await screen.findByRole('button', { name: 'Enquire' }));
  }

  it('submits contact details and shows a thank-you message', async () => {
    const fetchSpy = mockFetch({ ...routes, '/api/enquiries': { status: 201, body: { reference: 'abc' } } });
    await openForm();

    await userEvent.type(screen.getByLabelText('Name'), 'Ada Lovelace');
    await userEvent.type(screen.getByLabelText('Email'), 'ada@example.com');
    await userEvent.type(screen.getByLabelText('Message (optional)'), 'Is this in stock?');
    await userEvent.click(screen.getByRole('button', { name: 'Send enquiry' }));

    expect(await screen.findByRole('heading', { name: 'Thank you!' })).toBeInTheDocument();

    const [, init] = fetchSpy.mock.calls.find(([url]) => url === '/api/enquiries')!;
    expect(init?.method).toBe('POST');
    expect(JSON.parse(init?.body as string)).toEqual({
      productId: '3',
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      phone: '',
      message: 'Is this in stock?',
    });
  });

  it('validates required fields before sending', async () => {
    const fetchSpy = mockFetch(routes);
    await openForm();

    await userEvent.type(screen.getByLabelText('Email'), 'not-an-email');
    await userEvent.click(screen.getByRole('button', { name: 'Send enquiry' }));

    expect(screen.getByText('Please enter your name')).toBeInTheDocument();
    expect(screen.getByText('Please enter a valid email address')).toBeInTheDocument();
    expect(fetchSpy).not.toHaveBeenCalledWith('/api/enquiries', expect.anything());
  });

  it('keeps the form and shows the error when sending fails', async () => {
    mockFetch({
      ...routes,
      '/api/enquiries': {
        status: 502,
        body: { error: { code: 'UPSTREAM_UNAVAILABLE', message: 'Please try again shortly.' } },
      },
    });
    await openForm();

    await userEvent.type(screen.getByLabelText('Name'), 'Ada');
    await userEvent.type(screen.getByLabelText('Email'), 'ada@example.com');
    await userEvent.click(screen.getByRole('button', { name: 'Send enquiry' }));

    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Please try again shortly.'));
    expect(screen.getByLabelText('Name')).toHaveValue('Ada');
  });
});
