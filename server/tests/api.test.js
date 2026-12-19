const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../src/app');

const user = { name: 'Test User', email: 'test@example.com', password: 'secret123' };

const register = (u = user) => request(app).post('/api/auth/register').send(u);

const authed = async (u = user) => {
  const res = await register(u);
  return { Authorization: `Bearer ${res.body.data.token}` };
};

const makeProject = (headers) =>
  request(app).post('/api/projects').set(headers).send({ name: 'Demo' });

const makeBug = (projectId, headers, data = {}) =>
  request(app)
    .post(`/api/projects/${projectId}/bugs`)
    .set(headers)
    .send({
      title: 'Login button not working on mobile',
      description: 'Tapping login does nothing',
      severity: 'High',
      ...data,
    });

describe('auth', () => {
  test('register returns 201, a token, and never the password hash', async () => {
    const res = await register();
    expect(res.status).toBe(201);
    expect(res.body.data.token).toBeTruthy();
    expect(res.body.data.user.email).toBe(user.email);
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash/);
  });

  test('duplicate registration returns 409', async () => {
    await register();
    const res = await register();
    expect(res.status).toBe(409);
    expect(res.body.message).toBe('Email already registered');
  });

  test('short password is rejected with 400 and a field message', async () => {
    const res = await register({ ...user, password: '123' });
    expect(res.status).toBe(400);
    expect(res.body.details.some((d) => d.field === 'password')).toBe(true);
  });

  test('login succeeds with correct credentials', async () => {
    await register();
    const res = await request(app).post('/api/auth/login').send({ email: user.email, password: user.password });
    expect(res.status).toBe(200);
    expect(res.body.data.token).toBeTruthy();
  });

  test('wrong password and unknown email both return the same 401 message', async () => {
    await register();
    const wrong = await request(app).post('/api/auth/login').send({ email: user.email, password: 'nope-nope' });
    const unknown = await request(app).post('/api/auth/login').send({ email: 'nobody@example.com', password: 'secret123' });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body.message).toBe(unknown.body.message);
  });

  test('/me requires a token and returns the user with one', async () => {
    expect((await request(app).get('/api/auth/me')).status).toBe(401);
    const headers = await authed();
    const res = await request(app).get('/api/auth/me').set(headers);
    expect(res.status).toBe(200);
    expect(res.body.data.email).toBe(user.email);
  });

  test('a token with a malformed id returns 401, not 400', async () => {
    const token = jwt.sign({ id: 'abc' }, process.env.JWT_SECRET);
    const res = await request(app).get('/api/auth/me').set({ Authorization: `Bearer ${token}` });
    expect(res.status).toBe(401);
    expect(res.body.message).toBe('Invalid or expired token');
  });
});

describe('bugs', () => {
  let headers;
  let projectId;

  beforeEach(async () => {
    headers = await authed();
    projectId = (await makeProject(headers)).body.data._id;
  });

  test('creates a bug with defaults and the reporter set', async () => {
    const res = await makeBug(projectId, headers, { severity: undefined });
    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe('Open');
    expect(res.body.data.severity).toBe('Medium');
    expect(res.body.data.reporter.email).toBe(user.email);
  });

  test('missing title and invalid severity are rejected with 400', async () => {
    const noTitle = await makeBug(projectId, headers, { title: '' });
    expect(noTitle.status).toBe(400);
    expect(noTitle.body.details.some((d) => d.field === 'title')).toBe(true);

    const badSeverity = await makeBug(projectId, headers, { severity: 'Catastrophic' });
    expect(badSeverity.status).toBe(400);
  });

  test('bug routes require authentication', async () => {
    const res = await request(app).get(`/api/projects/${projectId}/bugs`);
    expect(res.status).toBe(401);
  });

  test("another user cannot read a project's bugs (403)", async () => {
    const other = await authed({ name: 'Other', email: 'other@example.com', password: 'secret123' });
    const res = await request(app).get(`/api/projects/${projectId}/bugs`).set(other);
    expect(res.status).toBe(403);
  });

  test('a status change is saved and recorded in the activity timeline', async () => {
    const bugId = (await makeBug(projectId, headers)).body.data._id;
    const patch = await request(app).patch(`/api/bugs/${bugId}`).set(headers).send({ status: 'In Progress' });
    expect(patch.status).toBe(200);
    expect(patch.body.data.status).toBe('In Progress');

    const activity = (await request(app).get(`/api/bugs/${bugId}/activity`).set(headers)).body.data;
    const change = activity.find((a) => a.action === 'status_changed');
    expect(change).toMatchObject({ from: 'Open', to: 'In Progress' });
    expect(activity.some((a) => a.action === 'created')).toBe(true);
  });

  test('an invalid status is rejected with 400', async () => {
    const bugId = (await makeBug(projectId, headers)).body.data._id;
    const res = await request(app).patch(`/api/bugs/${bugId}`).set(headers).send({ status: 'Banana' });
    expect(res.status).toBe(400);
  });

  test('editing the title logs exactly one "edited" entry, repeating it logs none', async () => {
    const bugId = (await makeBug(projectId, headers)).body.data._id;
    await request(app).patch(`/api/bugs/${bugId}`).set(headers).send({ title: 'New title' });
    await request(app).patch(`/api/bugs/${bugId}`).set(headers).send({ title: 'New title' });
    const activity = (await request(app).get(`/api/bugs/${bugId}/activity`).set(headers)).body.data;
    expect(activity.filter((a) => a.action === 'edited')).toHaveLength(1);
  });

  test('similar-bug search ranks matching titles and ignores unrelated ones', async () => {
    await makeBug(projectId, headers);
    await makeBug(projectId, headers, { title: 'Payment page crashes on checkout', description: 'Card form freezes' });

    const res = await request(app)
      .get(`/api/projects/${projectId}/bugs/similar`)
      .query({ title: 'login button mobile' })
      .set(headers);
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThanOrEqual(1);
    expect(res.body.data[0].title).toBe('Login button not working on mobile');
    expect(res.body.data.some((b) => /Payment/.test(b.title))).toBe(false);

    const short = await request(app).get(`/api/projects/${projectId}/bugs/similar`).query({ title: 'lo' }).set(headers);
    expect(short.body.data).toEqual([]);
  });

  test('comments can be added and listed, and empty comments are rejected', async () => {
    const bugId = (await makeBug(projectId, headers)).body.data._id;
    const add = await request(app).post(`/api/bugs/${bugId}/comments`).set(headers).send({ text: 'Reproduced on iOS 17' });
    expect(add.status).toBe(201);
    const list = await request(app).get(`/api/bugs/${bugId}/comments`).set(headers);
    expect(list.body.data).toHaveLength(1);
    expect(list.body.data[0].text).toBe('Reproduced on iOS 17');

    const empty = await request(app).post(`/api/bugs/${bugId}/comments`).set(headers).send({ text: '  ' });
    expect(empty.status).toBe(400);
  });

  test('dashboard stats count bugs by severity and status', async () => {
    await makeBug(projectId, headers);
    await makeBug(projectId, headers, { title: 'Other bug', severity: 'Low' });
    const res = await request(app).get(`/api/projects/${projectId}/stats`).set(headers);
    expect(res.body.data.total).toBe(2);
    expect(res.body.data.bySeverity).toEqual(
      expect.arrayContaining([{ label: 'High', count: 1 }, { label: 'Low', count: 1 }])
    );
    expect(res.body.data.byStatus).toEqual([{ label: 'Open', count: 2 }]);
  });
});