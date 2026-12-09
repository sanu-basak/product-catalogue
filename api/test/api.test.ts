import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { UpstreamError } from '../src/domain/errors.js';
import { buildTestApp } from './helpers.js';

const validEnquiry = {
  productId: '3',
  name: 'Ada Lovelace',
  email: 'Ada@Example.com',
  phone: '+44 20 7946 0000',
  message: 'Do you have this in a large?',
};

describe('GET /api/home', () => {
  it('returns the 5 chosen top-rated products in the chosen order', async () => {
    const { app } = buildTestApp();
    const res = await request(app).get('/api/home').expect(200);
    expect(res.body.topRated.map((p: { id: string }) => p.id)).toEqual(['3', '11', '5', '18', '12']);
    expect(res.body.topRated[0]).toMatchObject({
      title: 'Mens Cotton Jacket',
      category: { slug: 'mens-clothing', name: "Men's clothing" },
      price: { currency: 'USD' },
    });
  });
});

describe('GET /api/categories', () => {
  it('lists categories with URL-safe slugs', async () => {
    const { app } = buildTestApp();
    const res = await request(app).get('/api/categories').expect(200);
    expect(res.body.categories.map((c: { slug: string }) => c.slug)).toEqual([
      'electronics',
      'jewelery',
      'mens-clothing',
      'womens-clothing',
    ]);
  });
});

describe('GET /api/categories/:slug', () => {
  it('splits a category into top-rated and additional products', async () => {
    const { app } = buildTestApp();
    const res = await request(app).get('/api/categories/electronics').expect(200);
    expect(res.body.category).toEqual({ slug: 'electronics', name: 'Electronics' });
    expect(res.body.topRated.map((p: { id: string }) => p.id)).toEqual(['11', '12', '9']);
    expect(res.body.additional.map((p: { id: string }) => p.id)).toEqual(['10', '13', '14']);
  });

  it('returns 404 for an unknown category', async () => {
    const { app } = buildTestApp();
    const res = await request(app).get('/api/categories/garden').expect(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});

describe('GET /api/search', () => {
  it('returns only products matching the search term', async () => {
    const { app } = buildTestApp();
    const res = await request(app).get('/api/search').query({ q: 'ssd' }).expect(200);
    const titles: string[] = res.body.results.map((p: { title: string }) => p.title);
    expect(titles.length).toBeGreaterThan(0);
    for (const p of res.body.results) {
      expect(`${p.title} ${p.description} ${p.category.name}`.toLowerCase()).toContain('ssd');
    }
  });

  it('returns an empty list when nothing matches', async () => {
    const { app } = buildTestApp();
    const res = await request(app).get('/api/search').query({ q: 'zzqqxx' }).expect(200);
    expect(res.body.results).toEqual([]);
  });

  it('rejects an empty search term', async () => {
    const { app } = buildTestApp();
    const res = await request(app).get('/api/search').query({ q: '   ' }).expect(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('GET /api/products/:id', () => {
  it('returns product details', async () => {
    const { app } = buildTestApp();
    const res = await request(app).get('/api/products/1').expect(200);
    expect(res.body.product).toMatchObject({ id: '1', price: { amount: 109.95 } });
  });

  it('returns 404 for an unknown product', async () => {
    const { app } = buildTestApp();
    await request(app).get('/api/products/999').expect(404);
  });
});

describe('POST /api/enquiries', () => {
  it('emails the sales inbox and returns a reference', async () => {
    const { app, email } = buildTestApp();
    const res = await request(app).post('/api/enquiries').send(validEnquiry).expect(201);

    expect(res.body.reference).toMatch(/^[0-9a-f-]{36}$/);
    expect(email.sent).toHaveLength(1);
    const [message] = email.sent;
    expect(message).toMatchObject({
      to: 'sales@example.com',
      replyTo: 'ada@example.com',
      subject: 'Enquiry: Mens Cotton Jacket - from Ada Lovelace',
    });
    expect(message!.text).toContain('Do you have this in a large?');
    expect(message!.text).toContain(res.body.reference);
  });

  it('accepts an enquiry without the optional fields', async () => {
    const { app, email } = buildTestApp();
    await request(app)
      .post('/api/enquiries')
      .send({ productId: '3', name: 'Ada', email: 'ada@example.com', phone: '', message: '' })
      .expect(201);
    expect(email.sent[0]!.text).toContain('Phone: -');
  });

  it('escapes customer input in the HTML email', async () => {
    const { app, email } = buildTestApp();
    await request(app)
      .post('/api/enquiries')
      .send({ ...validEnquiry, name: '<script>alert(1)</script>' })
      .expect(201);
    expect(email.sent[0]!.html).not.toContain('<script>');
    expect(email.sent[0]!.html).toContain('&lt;script&gt;');
  });

  it('returns field-level validation errors and sends nothing', async () => {
    const { app, email } = buildTestApp();
    const res = await request(app)
      .post('/api/enquiries')
      .send({ productId: '3', name: '', email: 'not-an-email' })
      .expect(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(Object.keys(res.body.error.fields)).toEqual(expect.arrayContaining(['name', 'email']));
    expect(email.sent).toHaveLength(0);
  });

  it('rejects malformed JSON', async () => {
    const { app } = buildTestApp();
    await request(app)
      .post('/api/enquiries')
      .set('Content-Type', 'application/json')
      .send('{"name":')
      .expect(400);
  });

  it('returns 404 when the product does not exist', async () => {
    const { app, email } = buildTestApp();
    await request(app).post('/api/enquiries').send({ ...validEnquiry, productId: '999' }).expect(404);
    expect(email.sent).toHaveLength(0);
  });

  it('returns 502 when the email provider fails', async () => {
    const { app, email } = buildTestApp();
    email.failWith = new UpstreamError('SMTP down');
    const res = await request(app).post('/api/enquiries').send(validEnquiry).expect(502);
    expect(res.body.error.code).toBe('UPSTREAM_UNAVAILABLE');
  });

  it('rate-limits repeated submissions', async () => {
    const { app } = buildTestApp({ enquiryRateLimitPerMinute: 2 });
    await request(app).post('/api/enquiries').send(validEnquiry).expect(201);
    await request(app).post('/api/enquiries').send(validEnquiry).expect(201);
    const res = await request(app).post('/api/enquiries').send(validEnquiry).expect(429);
    expect(res.body.error.code).toBe('RATE_LIMITED');
  });
});

describe('unknown routes', () => {
  it('return a JSON 404', async () => {
    const { app } = buildTestApp();
    const res = await request(app).get('/api/nope').expect(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});
