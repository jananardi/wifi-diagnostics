import { Controller, Get, Post, Param, Req, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiParam, ApiBearerAuth } from '@nestjs/swagger';

import { SessionsService } from './sessions.service.js';
import { PinValidationPipe } from './pipes/pin-validation.pipe.js';
import { AuthGuard } from '../auth/auth.guard.js';

@ApiTags('Sessions')
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Controller('sessions')
export class SessionsController {
  constructor(
    private readonly sessionsService: SessionsService,
  ) {}

  @Post()
  @ApiOperation({
    summary: 'Criar uma nova sessão com PIN (vinculada ao operador logado)',
  })
  createSession(@Req() req: any) {
    return this.sessionsService.createSession(req.operator?.sub);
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
