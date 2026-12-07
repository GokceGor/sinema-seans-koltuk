const { request, app, pool } = require('./helpers');

afterAll(() => pool.end());

describe('Kimlik doğrulama (/api/auth)', () => {
  test('kayıt 201 döner ve "role: admin" gönderilse bile kullanıcı "user" olur', async () => {
    const res = await request(app).post('/api/auth/register').send({
      full_name: 'Ayşe Yılmaz',
      email: 'ayse@test.com',
      password: 'Sifre12345',
      role: 'admin'
    });
    expect(res.status).toBe(201);
    expect(res.body.role).toBe('user');
  });

  test('aynı e-postayla ikinci kayıt 409 döner', async () => {
    const res = await request(app).post('/api/auth/register').send({
      full_name: 'Ayşe Yılmaz',
      email: 'ayse@test.com',
      password: 'Sifre12345'
    });
    expect(res.status).toBe(409);
  });

  test('geçersiz girdi 400 döner', async () => {
    const res = await request(app).post('/api/auth/register').send({
      full_name: 'A',
      email: 'bozuk-eposta',
      password: '123'
    });
    expect(res.status).toBe(400);
    expect(res.body.details.length).toBeGreaterThan(0);
  });

  test('şifre veritabanında düz metin olarak saklanmaz (bcrypt)', async () => {
    const [rows] = await pool.execute('SELECT password_hash FROM users WHERE email = ?', ['ayse@test.com']);
    expect(rows[0].password_hash).not.toBe('Sifre12345');
    expect(rows[0].password_hash).toMatch(/^\$2[aby]\$/);
  });

  test('doğru bilgilerle giriş token döner, /me bu token ile çalışır', async () => {
    const login = await request(app).post('/api/auth/login').send({
      email: 'ayse@test.com',
      password: 'Sifre12345'
    });
    expect(login.status).toBe(200);
    expect(login.body.token).toBeDefined();

    const me = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${login.body.token}`);
    expect(me.status).toBe(200);
    expect(me.body.email).toBe('ayse@test.com');
  });

  test('yanlış şifre 401 döner', async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: 'ayse@test.com',
      password: 'YanlisSifre1'
    });
    expect(res.status).toBe(401);
  });

  test('token olmadan /me 401 döner', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });
});