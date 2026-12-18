import { NestFactory } from '@nestjs/core';
import { getConnectionToken } from '@nestjs/mongoose';
import type { Connection } from 'mongoose';
import { AppModule } from './app.module';
import helmet from 'helmet';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import {
  json,
  urlencoded,
  type Express,
  type Request,
  type Response,
  type NextFunction,
} from 'express';
import { MongooseExceptionFilter } from './common/mongoose-exception.filter';
import { RedisIoAdapter } from './common/adapters/redis-io.adapter';
import { Logger } from '@nestjs/common';

const logger = new Logger('Bootstrap');

export async function configureApp(app: INestApplication) {
  if (process.env.TRUST_PROXY === '1')
    (app.getHttpAdapter().getInstance() as Express).set('trust proxy', 1);
  const redisIoAdapter = new RedisIoAdapter(app);
  if (process.env.REDIS_URL && process.env.REDIS_DISABLED !== 'true') {
    await redisIoAdapter.connectToRedis(process.env.REDIS_URL);
  }
  app.useWebSocketAdapter(redisIoAdapter);

  // Security Headers
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' }, // Allow resource loading
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          scriptSrc: ["'self'"],
          imgSrc: ["'self'", 'data:', 'https:'],
        },
      },
    }),
  );

  // Request size limits (10MB for JSON, 50MB for multipart)
  app.use(json({ limit: '10mb' }));
  app.use(urlencoded({ extended: true, limit: '10mb' }));

  app.useGlobalFilters(new MongooseExceptionFilter());

  // Log health probes and failed requests with Render's edge request ID. A
  // gateway 502 that never reaches this middleware will remain absent here.
  app.use((request: Request, response: Response, next: NextFunction) => {
    const startedAt = Date.now();
    response.once('finish', () => {
      if (request.path === '/api/health' || response.statusCode >= 500) {
        logger.log(
          `${request.method} ${request.path} ${response.statusCode} ${Date.now() - startedAt}ms cf-ray=${String(request.headers['cf-ray'] ?? 'none')}`,
        );
      }
    });
    next();
  });

  // Global validation pipe
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  app.enableCors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE',
    credentials: true,
    exposedHeaders: ['Content-Disposition'],
  });

  app.setGlobalPrefix('api');
}

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bodyParser: false });
  app.enableShutdownHooks();
  await configureApp(app);
  const database = app.get<Connection>(getConnectionToken());
  await Promise.all(
    Object.values(database.models).map((model) => model.init()),
  );
  const port = Number(process.env.PORT) || 3000;
  await app.listen(port, '0.0.0.0');

  logger.log(`Pulse API listening on 0.0.0.0:${port}`);
}

if (require.main === module) {
  void bootstrap().catch((error: unknown) => {
    logger.error(
      'Pulse API failed during startup',
      error instanceof Error ? error.stack : String(error),
    );
    process.exitCode = 1;
  });
}
