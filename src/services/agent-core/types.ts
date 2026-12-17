export type PolicyOperator =
  | '<='
  | '<'
  | '>='
  | '>'
  | '=='
  | '!='
  | 'in'
  | 'not_in'
  | 'exists'
  | 'not_exists';

export type PolicyCondition =
  | {
      field: string;
      op: PolicyOperator;
      value?: unknown;
    }
  | {
      all: PolicyCondition[];
    }
  | {
      any: PolicyCondition[];
    };

export type PolicyRuleEffect = 'deny' | 'require_confirmation' | 'allow';

export type PolicyRule = {
  id: string;
  name: string;
  description?: string;
  toolNames: string[];
  condition: PolicyCondition;
  effect: PolicyRuleEffect;
  priority?: number;
  customerExplanation?: string;
  alternativeGuidance?: string;
  allowCloseAfterExplanation?: boolean;
};

export type CompiledPolicy = {
  version: 1;
  compiledAt: string;
  rules: PolicyRule[];
  requireConfirmationForMutations: boolean;
  excludedTopics: string[];
  prohibitedDataLabels: string[];
};
