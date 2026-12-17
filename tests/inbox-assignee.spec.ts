import { describe, expect, it } from 'vitest';
import { resolveInboxAssignee } from '@/lib/inbox-assignee';
import type { Chat, User } from '@/lib/types';

const me: User = { id: 'me', firstName: 'Ana', lastName: 'Lima', name: 'Ana Lima' };
const other: User = { ...me, id: 'other', name: 'Rui Santos' };
const chat = { workspace_id: 'a' };
const ai: Chat['assignedSystemAgent'] = { id: 'bot', name: 'Lia', type: 'intelligent_attendant', avatar_url: '' };

describe('Responsável no contexto do inbox', () => {
  it('identifica o usuário atual mesmo se apenas o ID chegou', () => {
    expect(resolveInboxAssignee({ ...chat, agentId: me.id }, me)).toMatchObject({ name: me.name, isSelf: true });
  });

  it('nunca reaproveita o nome do atendente anterior ou de outro workspace', () => {
    const transferred = { ...chat, agentId: other.id, agent: me };
    const cached = { ...chat, agent: other };
    expect(resolveInboxAssignee(transferred, me, [{ ...cached, workspace_id: 'b' }])?.name).toBeUndefined();
    expect(resolveInboxAssignee(transferred, me, [cached])).toMatchObject({ name: other.name, isSelf: false });
  });

  it('diferencia o agente de IA e remove o perfil antigo depois da transferência', () => {
    const automated = { ...chat, assignedSystemAgent: ai, assigned_system_agent_id: ai.id };
    expect(resolveInboxAssignee(automated, me)).toMatchObject({ name: 'Lia', kind: 'ai' });
    expect(resolveInboxAssignee({ ...automated, assigned_system_agent_id: null, agent: other }, me))
      .toMatchObject({ name: other.name, kind: 'human' });
    expect(resolveInboxAssignee({ ...automated, assigned_system_agent_id: 'bot2' }, me)?.name).toBeUndefined();
  });

  it('não atribui um responsável a conversas em fila', () => {
    expect(resolveInboxAssignee(chat, me)).toBeNull();
    expect(resolveInboxAssignee({ ...chat, agent: { ...other, id: 'unknown' } }, me)).toBeNull();
  });
});
