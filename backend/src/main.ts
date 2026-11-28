import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { buildValidationPipe } from './shared/infrastructure/http/error-response';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  // Behind proxies (CloudFront -> Nginx in production): trust that many hops so
  // req.ip is the real client IP (used for rate limiting and fraud traces).
  app.set('trust proxy', Number(process.env.TRUST_PROXY_HOPS ?? 1));
  app.use(helmet());
  app.enableCors({
    origin: (process.env.CORS_ORIGINS ?? '').split(',').filter(Boolean),
    methods: ['GET', 'POST'],
  });
  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(buildValidationPipe());

  const swagger = new DocumentBuilder()
    .setTitle('FastPay Checkout API')
    .setDescription('Products, transactions, customers and deliveries')
    .setVersion('1.0')
    .build();
  SwaggerModule.setup(
    'api/docs',
    app,
    SwaggerModule.createDocument(app, swagger),
  );

  await app.listen(process.env.PORT ?? 3000);
}
void bootstrap();
