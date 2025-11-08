import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // ✅ Swagger Configuration
  const config = new DocumentBuilder()
    .setTitle('API') // Change title as needed
    .setDescription('API documentation for backend built with NestJS + MongoDB')
    .setVersion('1.0')
    .addBearerAuth() // Adds JWT Bearer token support in Swagger UI
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api-docs', app, document); // Swagger URL => http://localhost:3000/api-docs

  await app.listen(process.env.PORT ?? 3000);
  console.log(`🚀 Server running on http://localhost:${process.env.PORT ?? 3000}`);
  console.log(`📘 Swagger available at http://localhost:${process.env.PORT ?? 3000}/api-docs`);
}
bootstrap();
