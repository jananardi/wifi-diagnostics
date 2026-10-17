import { Controller, Get, Post, Param } from '@nestjs/common';
import {ApiTags, ApiOperation, ApiParam,} from '@nestjs/swagger';

import { SessionsService } from './sessions.service.js';
import { PinValidationPipe } from './pipes/pin-validation.pipe.js';

@ApiTags('Sessions')
@Controller('sessions')
export class SessionsController {
  constructor(
    private readonly sessionsService: SessionsService,
  ) {}

  @Post()
  @ApiOperation({
    summary: 'Criar uma nova sessão com PIN',
  })
  createSession() {
    return this.sessionsService.createSession();
  }

  @Get()
  @ApiOperation({
    summary: 'Listar todas as sessões',
  })
  findAll() {
    return this.sessionsService.findAll();
  }

  @Post(':pin/activate')
  @ApiOperation({
    summary: 'Ativar uma sessão pelo PIN',
  })
  @ApiParam({
    name: 'pin',
    description: 'PIN com exatamente seis dígitos',
    example: '123456',
  })
  activateSession(
    @Param('pin', PinValidationPipe) pin: string,
  ) {
    return this.sessionsService.activateSession(pin);
  }

  @Post(':pin/finish')
  @ApiOperation({
    summary: 'Finalizar uma sessão pelo PIN',
  })
  @ApiParam({
    name: 'pin',
    description: 'PIN com exatamente seis dígitos',
    example: '123456',
  })
  finishSession(
    @Param('pin', PinValidationPipe) pin: string,
  ) {
    return this.sessionsService.finishSession(pin);
  }
}