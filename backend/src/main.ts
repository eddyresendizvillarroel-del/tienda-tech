import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { NestExpressApplication } from '@nestjs/platform-express';
import { join } from 'path';
import { existsSync, readFileSync } from 'fs';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.enableCors();

  const staticPath = join(__dirname, '..', '..', 'frontend', 'dist');
  if (existsSync(staticPath)) {
    app.useStaticAssets(staticPath);

    const indexHtml = readFileSync(join(staticPath, 'index.html'), 'utf-8');
    const httpAdapter = app.getHttpAdapter();
    httpAdapter.get('*', (req: any, res: any, next: any) => {
      if (req.url.startsWith('/api')) return next();
      res.type('html').send(indexHtml);
    });
  }

  await app.listen(process.env.PORT ?? 3000);
}
bootstrap();
