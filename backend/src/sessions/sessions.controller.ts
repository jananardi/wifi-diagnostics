
import { Controller, Get, Post } from '@nestjs/common';
import { SessionsService } from './sessions.service.js';

@Controller('sessions')
export class SessionsController {
  constructor(private readonly sessionsService: SessionsService) {}

  @Post()
  createSession() {
    return this.sessionsService.createSession();
  }

  @Get()
  findAll() {
    return this.sessionsService.findAll();
  }
}
