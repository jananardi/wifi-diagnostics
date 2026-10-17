import { Controller, Get, Post, Param } from '@nestjs/common';
import { SessionsService } from './sessions.service.js';

@Controller('sessions')
export class SessionsController {
  constructor(
    private readonly sessionsService: SessionsService,
  ) {}

  @Post()
  createSession() {
    return this.sessionsService.createSession();
  }

  @Get()
  findAll() {
    return this.sessionsService.findAll();
  }

  @Post(':pin/activate')
  activateSession(@Param('pin') pin: string) {
    return this.sessionsService.activateSession(pin);
  }

  @Post(':pin/finish')
  finishSession(@Param('pin') pin: string) {
    return this.sessionsService.finishSession(pin);
  }
}