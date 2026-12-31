import 'reflect-metadata';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { DemoService } from './demo/demo.service';
import { LaunchService } from './launch/launch.service';
import { NestExpressApplication } from '@nestjs/platform-express';
import { UPLOAD_DIR } from './uploads/uploads.controller';
import { runMigrations } from './db/migrate';
import { seed } from './db/seed';

export function configureApp(app: INestApplication) {
  // One proxy (Coolify's) stands in front, so req.ip is the address that reached it.
  app.getHttpAdapter().getInstance().set?.('trust proxy', 1);
  app.setGlobalPrefix('v1', { exclude: ['health'] });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: false }));
  // '*' only means every site when it is passed on its own, not inside a list.
  const origins = (process.env.CORS_ORIGINS || '*').split(',').map((o) => o.trim());
  app.enableCors({ origin: origins.includes('*') ? '*' : origins, credentials: !origins.includes('*') });
  app.enableShutdownHooks();
  return app;
}

async function bootstrap() {
  if (process.env.NODE_ENV === 'production' && (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32)) {
    throw new Error('Set JWT_SECRET to at least 32 random characters in production');
  }
  if (process.env.RUN_MIGRATIONS !== 'false') await runMigrations();
  // Base data (Nepal, modules, launch zones, admin). Safe to repeat on every start.
  if (process.env.SEED_ON_START === 'true') await seed();
  const app = configureApp(await NestFactory.create<NestExpressApplication>(AppModule)) as NestExpressApplication;
  const launch = app.get(LaunchService);
  await launch.retireSamples().catch((e) => console.error('Removing sample stores failed', e));
  await launch.startOrWait().catch((e) => console.error('Launch stores failed', e));
  const sample = await app.get(DemoService).loadOnStartIfWanted().catch((e) => { console.error('Sample catalog failed', e); return null; });
  if (sample?.created) console.log(`Sample catalog loaded: ${sample.stores} stores`);
  app.useStaticAssets(UPLOAD_DIR, { prefix: '/uploads', maxAge: '30d' });
  const doc = SwaggerModule.createDocument(
    app,
    new DocumentBuilder().setTitle('Super App API').setVersion('0.1').addBearerAuth().build(),
  );
  SwaggerModule.setup('docs', app, doc);
  await app.listen(Number(process.env.PORT ?? 4000), '0.0.0.0');
  console.log(`API on :${process.env.PORT ?? 4000}  docs at /docs`);
}

if (require.main === module) bootstrap();
