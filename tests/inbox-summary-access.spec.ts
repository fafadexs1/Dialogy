import { beforeEach, describe, expect, it, vi } from 'vitest';
import { generateChatSummaryAction } from '@/actions/ai';

const mocks = vi.hoisted(() => ({
  user: vi.fn(), access: vi.fn(), query: vi.fn(), config: vi.fn(), summary: vi.fn(),
}));

vi.mock('@/actions/user', () => ({ getCurrentUser: mocks.user }));
vi.mock('@/server/inbox/access', () => ({ requireChatAccess: mocks.access }));
vi.mock('@/lib/db', () => ({ db: { query: mocks.query } }));
vi.mock('@/actions/autopilot', () => ({ getWorkspaceAiRuntimeConfig: mocks.config }));
vi.mock('@/lib/genkit', () => ({ generateSummary: mocks.summary }));

describe('Resumo de IA no inbox', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.user.mockResolvedValue({ id: 'agente' });
  });

  it('não lê mensagens sem uma sessão', async () => {
    mocks.user.mockResolvedValue(null);
    expect((await generateChatSummaryAction('conversa')).success).toBe(false);
    expect(mocks.access).not.toHaveBeenCalled();
    expect(mocks.query).not.toHaveBeenCalled();
  });

  it('verifica a conversa antes de ler o histórico ou chamar a IA', async () => {
    mocks.access.mockResolvedValue({ ok: false, error: 'Sem permissão' });
    expect(await generateChatSummaryAction('conversa')).toEqual({ success: false, error: 'Sem permissão' });
    expect(mocks.access).toHaveBeenCalledWith('agente', 'conversa');
    expect(mocks.query).not.toHaveBeenCalled();
    expect(mocks.summary).not.toHaveBeenCalled();
  });

  it('usa a conversa autorizada e preserva a ordem das mensagens', async () => {
    mocks.access.mockResolvedValue({ ok: true });
    mocks.query.mockResolvedValueOnce({ rows: [
      { from_me: true, type: 'text', content: 'Sim' },
      { from_me: false, type: 'text', content: 'Posso retirar?' },
    ] }).mockResolvedValueOnce({ rows: [{ workspace_id: 'loja' }] });
    mocks.config.mockResolvedValue({ hasGlobalKey: true });
    mocks.summary.mockResolvedValue('Retirada confirmada.');
    expect(await generateChatSummaryAction('conversa')).toEqual({ success: true, summary: 'Retirada confirmada.' });
    expect(mocks.summary).toHaveBeenCalledWith('Cliente: Posso retirar?\nAtendente: Sim', undefined, undefined, 'loja');
  });
});
