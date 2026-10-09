import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { SessionsModule } from './sessions/sessions.module.js';

@Module({
  imports: [SessionsModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}