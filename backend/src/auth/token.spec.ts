import { createToken, verifyToken } from './token.js';

describe('token', () => {
  const payload = { sub: 1, nome: 'João Silva', usuario: 'joao.silva' };

  it('aceita um token válido', () => {
    const t = createToken(payload, 'segredo', 60);
    expect(verifyToken(t, 'segredo')).toMatchObject(payload);
  });

  it('recusa token com outra chave, adulterado ou expirado', () => {
    const t = createToken(payload, 'segredo', 60);
    expect(verifyToken(t, 'outra')).toBeNull();
    expect(verifyToken(t.slice(0, -2) + 'xx', 'segredo')).toBeNull();
    expect(verifyToken(createToken(payload, 'segredo', -1), 'segredo')).toBeNull();
    expect(verifyToken(undefined, 'segredo')).toBeNull();
  });
});
