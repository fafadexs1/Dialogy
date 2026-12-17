import type { CompiledPolicy, PolicyRule } from './types';

function extractDelayDaysLimitFromText(text: string): number | null {
  if (!text) return null;
  const patterns = [
    /(?:promessa|libera[cç][aã]o|desbloqueio|confian[cç]a|atraso)[\s\S]{0,120}?(?:at[eé]|no\s+m[aá]ximo|m[aá]ximo\s+de|somente\s+com\s+at[eé]|apenas\s+com\s+at[eé]|limite\s+de)\s+(\d{1,3})\s+dias?/i,
    /(?:at[eé]|no\s+m[aá]ximo|somente\s+(?:com\s+)?at[eé]|n[aã]o\s+liberar\s+acima\s+de)\s+(\d{1,3})\s+dias?\s+(?:de\s+)?(?:atraso|vencid\w*)/i,
    /liberar\s+(?:somente|apenas)?\s*(?:com\s+)?at[eé]\s+(\d{1,3})\s+dias/i,
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match?.[1]) {
      const days = Number.parseInt(match[1], 10);
      if (Number.isFinite(days) && days > 0 && days <= 365) {
        return days;
      }
    }
  }
  return null;
}

function shouldForceConfirmationFromText(text: string): boolean {
  return /\b(sempre\s+pergunt|antes\s+de\s+liberar|confirmar\s+com\s+o\s+cliente|pedir\s+confirma[cç][aã]o)\b/i.test(text);
}

export function compileAgentPolicy(input: {
  businessRules?: PolicyRule[] | null;
  instructions?: string | null;
  excludedTopics?: string[] | null;
  prohibitedDataLabels?: string[] | null;
  requireConfirmationForMutations?: boolean;
}): CompiledPolicy {
  const byId = new Map<string, PolicyRule>();

  for (const rule of input.businessRules || []) {
    if (!rule || !rule.id || !Array.isArray(rule.toolNames) || rule.toolNames.length === 0) continue;
    byId.set(rule.id, {
      ...rule,
      priority: rule.priority ?? 50,
    });
  }

  const instructionsText = String(input.instructions || '').trim();
  const inferredDays = extractDelayDaysLimitFromText(instructionsText);
  if (inferredDays !== null) {
    const id = `compiled:financial-overdue-limit-${inferredDays}`;
    if (!byId.has(id)) {
      byId.set(id, {
        id,
        name: `Limite de atraso para liberação (${inferredDays} dias)`,
        description: `Impede promessa/liberação provisória quando há fatura vencida há mais de ${inferredDays} dias.`,
        toolNames: ['sgp_create_payment_promise'],
        condition: {
          field: 'overdueDays',
          op: '>',
          value: inferredDays,
        },
        effect: 'deny',
        priority: 100,
        customerExplanation: `Pela regra de atendimento, a liberação provisória / promessa de pagamento é permitida apenas para faturas com até ${inferredDays} dias de atraso.`,
        alternativeGuidance: 'Explique com calma a regra, informe os dias em atraso verificados, ofereça PIX ou boleto da fatura em aberto e pergunte se deseja falar com um atendente ou encerrar caso não precise de mais ajuda.',
        allowCloseAfterExplanation: true,
      });
    }
  }

  const requireConfirmation =
    input.requireConfirmationForMutations !== false ||
    shouldForceConfirmationFromText(instructionsText);

  const rules = [...byId.values()].sort((a, b) => (b.priority ?? 50) - (a.priority ?? 50));

  return {
    version: 1,
    compiledAt: new Date().toISOString(),
    rules,
    requireConfirmationForMutations: requireConfirmation,
    excludedTopics: (input.excludedTopics || []).map((t) => t.trim()).filter(Boolean),
    prohibitedDataLabels: (input.prohibitedDataLabels || []).map((t) => t.trim()).filter(Boolean),
  };
}
