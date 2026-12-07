const { request, app, pool, createAdmin, registerAndLogin, futureDate, bearer } = require('./helpers');

let adminToken;
let aliToken;
let veliToken;
let screeningId;
let seatIds; // salonun koltuk id'leri (A1, A2, ...)

beforeAll(async () => {
  adminToken = await createAdmin('admin@rez.test');
  aliToken = await registerAndLogin('ali@rez.test');
  veliToken = await registerAndLogin('veli@rez.test');

  // Hazırlık: film + salon (koltuklar otomatik) + seans, hepsi API üzerinden
  const movie = await request(app)
    .post('/api/movies').set(bearer(adminToken))
    .send({ title: 'Test Filmi', duration_min: 120 });

  const hall = await request(app)
    .post('/api/halls').set(bearer(adminToken))
    .send({ name: 'Test Salonu', row_count: 2, seats_per_row: 5 });

  const screening = await request(app)
    .post('/api/screenings').set(bearer(adminToken))
    .send({ movie_id: movie.body.id, hall_id: hall.body.id, starts_at: futureDate('20:00'), price: 150 });
  screeningId = screening.body.id;

  const map = await request(app).get(`/api/screenings/${screeningId}/seats`);
  seatIds = map.body.seats.map((s) => s.id);
});

afterAll(() => pool.end());

describe('Salon, seans ve rezervasyon', () => {
  test('salon eklenince koltuklar otomatik üretilir (2 x 5 = 10)', () => {
    expect(seatIds).toHaveLength(10);
  });

  test('aynı salonda çakışan seans eklenemez (409)', async () => {
    const [[screening]] = await pool.execute('SELECT movie_id, hall_id FROM screenings WHERE id = ?', [screeningId]);
    const res = await request(app)
      .post('/api/screenings').set(bearer(adminToken))
      .send({ movie_id: screening.movie_id, hall_id: screening.hall_id, starts_at: futureDate('21:00'), price: 150 });
    expect(res.status).toBe(409);
  });

  test('rezervasyon 201 döner, koltuklar haritada dolu görünür', async () => {
    const res = await request(app)
      .post('/api/reservations').set(bearer(aliToken))
      .send({ screening_id: screeningId, seat_ids: [seatIds[0], seatIds[1]] });
    expect(res.status).toBe(201);
    expect(res.body.seats).toBe('A1, A2');

    const map = await request(app).get(`/api/screenings/${screeningId}/seats`);
    const taken = map.body.seats.filter((s) => s.taken).map((s) => s.id);
    expect(taken).toEqual([seatIds[0], seatIds[1]]);
  });

  test('dolu koltuğa ikinci rezervasyon 409 döner ve yarım kayıt kalmaz (transaction)', async () => {
    const res = await request(app)
      .post('/api/reservations').set(bearer(veliToken))
      .send({ screening_id: screeningId, seat_ids: [seatIds[1], seatIds[2]] }); // A2 dolu, A3 boş
    expect(res.status).toBe(409);

    // A3 de alınmamış olmalı: rollback çalıştı
    const map = await request(app).get(`/api/screenings/${screeningId}/seats`);
    const a3 = map.body.seats.find((s) => s.id === seatIds[2]);
    expect(a3.taken).toBe(false);
  });

  test('kullanıcı başkasının rezervasyonunu iptal edemez (403), kendisininkini edebilir (204)', async () => {
    const mine = await request(app).get('/api/reservations/me').set(bearer(aliToken));
    const reservationId = mine.body[0].id;

    const forbidden = await request(app).delete(`/api/reservations/${reservationId}`).set(bearer(veliToken));
    expect(forbidden.status).toBe(403);

    const ok = await request(app).delete(`/api/reservations/${reservationId}`).set(bearer(aliToken));
    expect(ok.status).toBe(204);
  });

  test('token olmadan rezervasyon yapılamaz (401)', async () => {
    const res = await request(app)
      .post('/api/reservations')
      .send({ screening_id: screeningId, seat_ids: [seatIds[3]] });
    expect(res.status).toBe(401);
  });
});