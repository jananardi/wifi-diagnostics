import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { SessionsService } from './sessions.service.js';
import { Session } from './session.entity.js';

describe('SessionsService', () => {
  let service: SessionsService;
  const repo = {
    find: vi.fn().mockResolvedValue([]),
    findOneBy: vi.fn(),
    save: vi.fn(async (s) => s),
    create: vi.fn((s) => s),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [SessionsService, { provide: getRepositoryToken(Session), useValue: repo }],
    }).compile();

    service = module.get<SessionsService>(SessionsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('finaliza a sessão salvando o resultado consolidado (RN08/RN09)', async () => {
    repo.findOneBy.mockResolvedValue({ id: 1, pin: '123456', status: 'ATIVO' });
    service.pushEvent('123456', 'WifiStatus', { pin: '123456', ssid: 'Casa', rssi: -80 });
    service.pushEvent('123456', 'PingPartial', { pin: '123456', label: 'internet', target: '8.8.8.8', ms: 30 });

    const saved: any = await service.finishSession('123456');

    expect(saved.status).toBe('FINALIZADO');
    expect(saved.resultado.wifi.ssid).toBe('Casa');
    expect(saved.resultado.quality.geral).toBe('Ruim');
    expect(service.getEvents('123456')).toEqual([]);
  });
});
