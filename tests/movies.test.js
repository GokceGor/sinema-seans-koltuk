const { request, app, pool, createAdmin, registerAndLogin, bearer } = require('./helpers');

let adminToken;
let userToken;

beforeAll(async () => {
  adminToken = await createAdmin('admin@movies.test');
  userToken = await registerAndLogin('kullanici@movies.test');

  await pool.query(
    `INSERT INTO movies (title, genre, duration_min) VALUES
     ('Baba', 'Suç', 175), ('Babam ve Oğlum', 'Dram', 108), ('Matrix', 'Bilim Kurgu', 136)`
  );
});

afterAll(() => pool.end());

describe('Filmler (/api/movies)', () => {
  test('liste herkese açık; arama ve sayfalama çalışır', async () => {
    const res = await request(app).get('/api/movies?search=bab&limit=1');
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.pagination.total).toBe(2);
    expect(res.body.pagination.totalPages).toBe(2);
  });

  test('olmayan film 404 döner', async () => {
    const res = await request(app).get('/api/movies/999999');
    expect(res.status).toBe(404);
  });

  test('normal kullanıcı film ekleyemez (403)', async () => {
    const res = await request(app)
      .post('/api/movies')
      .set(bearer(userToken))
      .send({ title: 'Yetkisiz Film', duration_min: 90 });
    expect(res.status).toBe(403);
  });
  test('afiş adresi: site içi yol kabul edilir, tehlikeli adres reddedilir (400)', async () => {
    const ok = await request(app)
      .post('/api/movies')
      .set(bearer(adminToken))
      .send({ title: 'Afişli Film', duration_min: 95, poster_url: '/img/posters/baba.svg' });
    expect(ok.status).toBe(201);
    expect(ok.body.poster_url).toBe('/img/posters/baba.svg');

    const bad = await request(app)
      .post('/api/movies')
      .set(bearer(adminToken))
      .send({ title: 'Zararlı Afiş', duration_min: 95, poster_url: 'javascript:alert(1)' });
    expect(bad.status).toBe(400);
  });
  test('admin film ekler (201), günceller (200) ve siler (204)', async () => {
    const created = await request(app)
      .post('/api/movies')
      .set(bearer(adminToken))
      .send({ title: 'Yeni Film', genre: 'Dram', duration_min: 100 });
    expect(created.status).toBe(201);
    const id = created.body.id;

    const updated = await request(app)
      .put(`/api/movies/${id}`)
      .set(bearer(adminToken))
      .send({ title: 'Yeni Film (Güncel)', genre: 'Dram', duration_min: 105 });
    expect(updated.status).toBe(200);
    expect(updated.body.duration_min).toBe(105);

    const deleted = await request(app).delete(`/api/movies/${id}`).set(bearer(adminToken));
    expect(deleted.status).toBe(204);

    const after = await request(app).get(`/api/movies/${id}`);
    expect(after.status).toBe(404);
  });
});