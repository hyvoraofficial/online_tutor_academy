import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { TransformInterceptor } from './common/interceptors/transform.interceptor';

// Guarantee safe string serialization for Prisma BigInt minor-unit monetary fields globally
if (!(BigInt.prototype as any).toJSON) {
  (BigInt.prototype as any).toJSON = function toJSON() {
    return this.toString();
  };
}

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Enable graceful shutdown signals
  app.enableShutdownHooks();

  // Disable X-Powered-By and attach baseline HTTP security headers
  const expressApp = app.getHttpAdapter().getInstance();
  if (typeof expressApp?.disable === 'function') {
    expressApp.disable('x-powered-by');
  }
  if (typeof expressApp?.set === 'function') {
    expressApp.set('trust proxy', process.env.TRUST_PROXY === 'false' ? false : 1);
  }
  const isProduction = process.env.NODE_ENV === 'production';
  app.use((_req: any, res: any, next: () => void) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader(
      'Permissions-Policy',
      'camera=(), microphone=(), geolocation=()',
    );
    if (isProduction) {
      res.setHeader(
        'Strict-Transport-Security',
        'max-age=31536000; includeSubDomains',
      );
    }
    next();
  });

  // Set global API version prefix
  app.setGlobalPrefix('api/v1');

  // Bind global exception formatting filter
  app.useGlobalFilters(new HttpExceptionFilter());

  // Bind global JSON envelope response interceptor
  app.useGlobalInterceptors(new TransformInterceptor());

  // Configure global DTO validation pipes with production safeguards
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // Strip undecorated properties from payloads
      transform: true, // Auto transform payload strings to types
      forbidNonWhitelisted: true, // Throw exception if undecorated properties exist
      disableErrorMessages: isProduction, // Avoid exposing internal validator details in production
    }),
  );

  // Production-safe CORS configuration (strict URL parsing, no wildcard with credentials)
  const rawOrigins = process.env.CORS_ORIGINS || '';
  const configuredOrigins = rawOrigins
    ? rawOrigins
        .split(',')
        .map((o) => o.trim())
        .filter((o) => Boolean(o) && o !== '*')
    : [];

  const defaultAllowedOrigins = isProduction
    ? []
    : [
        'http://localhost:3001',
        'http://localhost:3000',
        'http://localhost:3002',
      ];

  const allowedOriginsList = [...configuredOrigins, ...defaultAllowedOrigins];

  app.enableCors({
    origin: (
      origin: string | undefined,
      callback: (err: Error | null, allow?: boolean) => void,
    ) => {
      // Allow requests with no origin (e.g. server-to-server, mobile native, curl)
      if (!origin) {
        return callback(null, true);
      }

      let parsedOrigin: URL;
      try {
        parsedOrigin = new URL(origin);
      } catch {
        return callback(null, false);
      }

      if (
        parsedOrigin.protocol !== 'https:' &&
        parsedOrigin.protocol !== 'http:'
      ) {
        return callback(null, false);
      }

      const originHostname = parsedOrigin.hostname.toLowerCase();
      const originHost = parsedOrigin.host.toLowerCase();

      const isAllowed = allowedOriginsList.some((pattern) => {
        if (pattern === '*') return false; // Never allow wildcard with credentials
        const cleanPattern = pattern.toLowerCase();

        if (cleanPattern.startsWith('http://') || cleanPattern.startsWith('https://')) {
          try {
            const parsedPattern = new URL(cleanPattern);
            return (
              parsedOrigin.protocol === parsedPattern.protocol &&
              originHost === parsedPattern.host.toLowerCase()
            );
          } catch {
            return false;
          }
        }

        if (cleanPattern.startsWith('*.')) {
          const rootDomain = cleanPattern.slice(2);
          return (
            parsedOrigin.protocol === 'https:' &&
            (originHostname === rootDomain ||
              originHostname.endsWith(`.${rootDomain}`))
          );
        }

        return originHostname === cleanPattern;
      });

      if (isAllowed) {
        callback(null, true);
      } else {
        callback(null, false);
      }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS', 'HEAD'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'X-Academy-Subdomain',
      'Accept',
      'Origin',
      'X-Requested-With',
      'X-CSRF-Token',
      'Idempotency-Key',
    ],
    exposedHeaders: ['Set-Cookie'],
  });

  // Initialize Swagger Open API documentation (Development / Configurable)
  const enableSwagger = process.env.ENABLE_SWAGGER === 'true' || !isProduction;
  if (enableSwagger) {
    const config = new DocumentBuilder()
      .setTitle('ScholarB Academy API')
      .setDescription(
        'REST API documentation for the ScholarB Academy online tutoring, academic, and business management platform.',
      )
      .setVersion('1.0')
      .addBearerAuth()
      .build();

    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api-docs', app, document);
    SwaggerModule.setup('api/v1/docs', app, document);
  }

  const port = process.env.PORT ? parseInt(process.env.PORT, 10) : 3002;
  await app.listen(port, '0.0.0.0');
  console.log(
    `ScholarB Academy API running in [${process.env.NODE_ENV || 'development'}] mode (APP_MODE=${process.env.APP_MODE || 'demo'}) on port ${port}`,
  );
}

bootstrap();
