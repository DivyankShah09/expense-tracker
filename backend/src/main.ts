import { NestExpressApplication } from '@nestjs/platform-express';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { HttpErrors } from './common/http-errors';
async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bodyParser: false,
  });
  const express = app.getHttpAdapter().getInstance();
  express.disable('x-powered-by');
  app.enableCors({
    origin: process.env.FRONTEND_URL || false,
    credentials: true,
  });
  app.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  app.useBodyParser('json', { limit: '32kb' });
  app.useGlobalFilters(new HttpErrors());
  await app.listen(process.env.PORT ?? 8000);
}
bootstrap();
