import type { Chat, User } from '@/lib/types';

type Assignment = Pick<Chat, 'workspace_id' | 'agentId' | 'agent' | 'assigned_system_agent_id' | 'assignedSystemAgent'>;

// Realtime may update the assignment ID before the new profile arrives.
// A cached profile can supply a name, never decide who owns the conversation.
export function resolveInboxAssignee(chat: Assignment, currentUser: User | null, cache: Assignment[] = []) {
  const aiId = chat.assigned_system_agent_id === undefined
    ? chat.assignedSystemAgent?.id
    : chat.assigned_system_agent_id;
  const humanId = chat.agentId ?? chat.agent?.id;
  const sameWorkspace = (candidate: Assignment) => candidate.workspace_id === chat.workspace_id;

  if (aiId && aiId !== 'unknown') {
    const ai = chat.assignedSystemAgent?.id === aiId && chat.assignedSystemAgent.name
      ? chat.assignedSystemAgent
      : cache.find(c => sameWorkspace(c) && c.assignedSystemAgent?.id === aiId && c.assignedSystemAgent.name)?.assignedSystemAgent;
    return { id: aiId, kind: 'ai' as const, name: ai?.name, avatar: ai?.avatar_url, isSelf: false };
  }

  if (!humanId || humanId === 'unknown') return null;
  const isSelf = currentUser?.id === humanId;
  const agent = isSelf && currentUser.name
    ? currentUser
    : chat.agent?.id === humanId && chat.agent.name
      ? chat.agent
      : cache.find(c => sameWorkspace(c) && c.agent?.id === humanId && c.agent.name)?.agent;
  return { id: humanId, kind: 'human' as const, name: agent?.name, avatar: agent?.avatar || agent?.avatar_url, isSelf };
}
