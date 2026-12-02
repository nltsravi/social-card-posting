import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { CryptoService } from '../src/auth/crypto.service';

describe('Social Card Posting API (e2e)', () => {
  let app: INestApplication;
  let cryptoService: CryptoService;

  beforeAll(async () => {
    process.env.AUTH_ENCRYPTION_KEY =
      '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
    process.env.JWT_SECRET = 'test-jwt-secret-key';
    process.env.AUTH_UID = 'admin';
    process.env.AUTH_PWD = 'SuperSecretPassword123!';
    process.env.DRY_RUN = 'true';

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );

    cryptoService = app.get(CryptoService);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/v1/health returns ok', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/health')
      .expect(200);
    expect(res.body.status).toBe('ok');
  });

  it('rejects unauthenticated requests to /api/v1/social/posts', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/social/posts')
      .send({
        text: 'Hello',
        imageUrl: 'https://example.com/image.jpg',
      })
      .expect(401);
  });

  it('authenticates via POST /api/v1/auth/login with encrypted uid/pwd and returns JWT', async () => {
    const encryptedCredentials = cryptoService.encryptJson({
      uid: 'admin',
      pwd: 'SuperSecretPassword123!',
      ts: Date.now(),
    });

    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ encryptedCredentials })
      .expect(200);

    expect(loginRes.body.accessToken).toBeDefined();
    expect(loginRes.body.tokenType).toBe('Bearer');
    expect(loginRes.body.uid).toBe('admin');

    const verifyRes = await request(app.getHttpServer())
      .get('/api/v1/auth/verify')
      .set('Authorization', `Bearer ${loginRes.body.accessToken}`)
      .expect(200);

    expect(verifyRes.body.authenticated).toBe(true);
    expect(verifyRes.body.user.authMethod).toBe('bearer-jwt');
  });

  it('rejects expired encrypted credentials', async () => {
    const expiredToken = cryptoService.encryptJson({
      uid: 'admin',
      pwd: 'SuperSecretPassword123!',
      ts: Date.now() - 10 * 60 * 1000, // 10 minutes ago
    });

    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ encryptedCredentials: expiredToken })
      .expect(401);
  });

  it('POST /api/v1/social/posts publishes to linkedin, instagram, facebook using X-Encrypted-Auth', async () => {
    const encryptedHeader = cryptoService.encryptJson({
      uid: 'admin',
      pwd: 'SuperSecretPassword123!',
      ts: Date.now(),
    });

    const res = await request(app.getHttpServer())
      .post('/api/v1/social/posts')
      .set('X-Encrypted-Auth', encryptedHeader)
      .send({
        text: 'Launching our new social card API!',
        imageUrl: 'https://example.com/card.png',
        dryRun: true,
      })
      .expect(200);

    expect(res.body.summary).toEqual({ total: 3, succeeded: 3, failed: 0 });
    expect(res.body.results.map((r: any) => r.platform)).toEqual([
      'linkedin',
      'instagram',
      'facebook',
    ]);
  });

  it('POST /api/v1/social/status sets instagram, facebook, and whatsapp status', async () => {
    const encryptedHeader = cryptoService.encryptJson({
      uid: 'admin',
      pwd: 'SuperSecretPassword123!',
      ts: Date.now(),
    });

    const res = await request(app.getHttpServer())
      .post('/api/v1/social/status')
      .set('X-Encrypted-Auth', encryptedHeader)
      .send({
        imageUrl: 'https://example.com/story.png',
        text: 'Daily status update!',
        whatsappNumber: '+15551234567',
        whatsappMode: 'status',
        dryRun: true,
      })
      .expect(200);

    expect(res.body.summary).toEqual({ total: 3, succeeded: 3, failed: 0 });
    expect(res.body.results.map((r: any) => r.platform)).toEqual([
      'instagram',
      'facebook',
      'whatsapp',
    ]);
  });

  it('POST /api/v1/social/publish-all publishes posts and statuses in one JSON request', async () => {
    const encryptedHeader = cryptoService.encryptJson({
      uid: 'admin',
      pwd: 'SuperSecretPassword123!',
      ts: Date.now(),
    });

    const res = await request(app.getHttpServer())
      .post('/api/v1/social/publish-all')
      .set('X-Encrypted-Auth', encryptedHeader)
      .send({
        text: 'All-in-one publish test!',
        imageUrl: 'https://example.com/promo.jpg',
        whatsappNumber: '+15559876543',
        dryRun: true,
      })
      .expect(200);

    expect(res.body.posts.summary.succeeded).toBe(3);
    expect(res.body.statuses.summary.succeeded).toBe(3);
  });

  it('validates imageUrl and rejects invalid URLs', async () => {
    const encryptedHeader = cryptoService.encryptJson({
      uid: 'admin',
      pwd: 'SuperSecretPassword123!',
      ts: Date.now(),
    });

    await request(app.getHttpServer())
      .post('/api/v1/social/posts')
      .set('X-Encrypted-Auth', encryptedHeader)
      .send({
        text: 'Bad URL test',
        imageUrl: 'not-a-valid-url',
      })
      .expect(400);
  });
});
