import { isStandaloneCopyablePaymentBlock, splitCopyablePaymentBlocks } from '@/lib/ai-response-format';

export type PreSendCriticInput = {
  customerMessage: string;
  draftResponse: string;
  knownVariables?: Record<string, unknown>;
  verifiedToolValues?: Record<string, unknown>;
};

export type PreSendCriticResult = {
  approved: boolean;
  response: string;
  injectedPixCode?: string;
  injectedDigitableLine?: string;
  strippedHallucinatedPaymentCode: boolean;
  warnings: string[];
};

const PIX_REQUEST_PATTERN = /\bpix\b/i;
const BOLETO_REQUEST_PATTERN = /\b(?:boleto|linha\s+digit[aá]vel|c[oó]digo\s+de\s+barras)\b/i;
const PROMISED_PIX_DELIVERY_PATTERN =
  /\b(?:segue\s+(?:abaixo\s+)?(?:o\s+|seu\s+)?(?:c[oó]digo\s+)?pix|aqui\s+est[aá]\s+(?:o\s+|seu\s+)?pix|enviei\s+(?:o\s+|seu\s+)?pix|pix\s+copia\s+e\s+cola\s*:)\b/i;

function normalizeText(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function collectStringsDeep(source: unknown, bucket: Set<string>, depth = 0) {
  if (depth > 6 || source == null) return;
  if (typeof source === 'string') {
    const trimmed = source.trim();
    if (trimmed) bucket.add(trimmed);
    return;
  }
  if (Array.isArray(source)) {
    for (const item of source) collectStringsDeep(item, bucket, depth + 1);
    return;
  }
  if (typeof source === 'object') {
    for (const value of Object.values(source as Record<string, unknown>)) {
      collectStringsDeep(value, bucket, depth + 1);
    }
  }
}

const EMV_PIX_FULL_PATTERN = /^000201(?:[^\r\n]*?6304[0-9A-Za-z]{4}|\S{10,})$/i;

function findVerifiedPixCode(values?: Record<string, unknown>): string | undefined {
  if (!values) return undefined;
  const priorityKeys = [
    'pix_copy_paste',
    'asaas_pix_copy_paste',
    'pixCode',
    'codigoPix',
    'copiaECola',
    'copiaecola',
    'qrCode',
    'qrcode',
  ];
  for (const key of priorityKeys) {
    const candidate = values[key];
    if (typeof candidate === 'string' && EMV_PIX_FULL_PATTERN.test(candidate.trim())) {
      return candidate.trim();
    }
  }
  const allStrings = new Set<string>();
  collectStringsDeep(values, allStrings);
  for (const str of allStrings) {
    if (EMV_PIX_FULL_PATTERN.test(str)) return str;
  }
  return undefined;
}

function findVerifiedDigitableLine(values?: Record<string, unknown>): string | undefined {
  if (!values) return undefined;
  const priorityKeys = ['digitable_line', 'digitableLine', 'linhaDigitavel', 'linha_digitavel', 'identificationField'];
  for (const key of priorityKeys) {
    const candidate = values[key];
    if (typeof candidate === 'string' && isStandaloneCopyablePaymentBlock(candidate) && !/^000201/i.test(candidate.trim())) {
      return candidate.trim();
    }
  }
  return undefined;
}

/**
 * Fast, deterministic Pre-Send Semantic Critic:
 * 1. Prevents hallucinated PIX EMVCo / Boleto barcodes that do not appear in `verifiedToolValues`.
 * 2. Injects verified PIX / Boleto codes when the customer asked for them (or the draft promised them)
 *    and a tool succeeded in this session, but the LLM forgot to paste the actual code.
 */
export function runPreSendSemanticCritic(input: PreSendCriticInput): PreSendCriticResult {
  const warnings: string[] = [];
  let response = input.draftResponse.trim();
  let strippedHallucinatedPaymentCode = false;
  let injectedPixCode: string | undefined;
  let injectedDigitableLine: string | undefined;

  if (!response) {
    return { approved: false, response: '', strippedHallucinatedPaymentCode: false, warnings: ['empty_draft'] };
  }

  const verifiedStrings = new Set<string>();
  collectStringsDeep(input.verifiedToolValues, verifiedStrings);
  collectStringsDeep(input.knownVariables, verifiedStrings);

  // 1. Strip any hallucinated EMVCo PIX or boleto barcode not backed by verified data
  if (input.verifiedToolValues !== undefined) {
    const segments = splitCopyablePaymentBlocks(response);
    const hasPaymentBlocks = segments.some((segment) => isStandaloneCopyablePaymentBlock(segment));
    if (hasPaymentBlocks) {
      const sanitizedSegments: string[] = [];
      for (const segment of segments) {
        if (!isStandaloneCopyablePaymentBlock(segment)) {
          sanitizedSegments.push(segment);
          continue;
        }
        const cleanCode = segment.trim();
        const cleanDigits = cleanCode.replace(/\D/g, '');
        const isVerified = [...verifiedStrings].some((verified) => (
          verified.includes(cleanCode)
          || (cleanDigits.length >= 30 && verified.replace(/\D/g, '').includes(cleanDigits))
        ));
        if (isVerified) {
          sanitizedSegments.push(segment);
        } else {
          strippedHallucinatedPaymentCode = true;
          warnings.push('hallucinated_payment_code_removed');
        }
      }
      if (strippedHallucinatedPaymentCode) {
        response = sanitizedSegments.join('\n\n').trim();
      }
    }
  }

  // 2. Inject missing verified PIX code if customer asked for PIX (or draft promised PIX) and tool returned it
  const verifiedPix = findVerifiedPixCode(input.verifiedToolValues);
  const customerAskedPix = PIX_REQUEST_PATTERN.test(normalizeText(input.customerMessage));
  const draftPromisedPix = PROMISED_PIX_DELIVERY_PATTERN.test(response);
  if (
    verifiedPix
    && (customerAskedPix || draftPromisedPix)
    && !response.includes(verifiedPix)
  ) {
    injectedPixCode = verifiedPix;
    warnings.push('verified_pix_auto_injected');
    if (!draftPromisedPix) {
      response = `${response}\n\nSegue o código PIX Copia e Cola abaixo (basta copiar a próxima mensagem):\n${verifiedPix}`;
    } else {
      response = `${response}\n\n${verifiedPix}`;
    }
  }

  // 3. Inject missing verified Boleto digitable line if customer explicitly asked for digitable line / barcode
  const verifiedBoleto = findVerifiedDigitableLine(input.verifiedToolValues);
  const customerAskedBoletoLine = BOLETO_REQUEST_PATTERN.test(normalizeText(input.customerMessage));
  if (
    verifiedBoleto
    && customerAskedBoletoLine
    && !customerAskedPix
    && !response.replace(/\D/g, '').includes(verifiedBoleto.replace(/\D/g, ''))
  ) {
    injectedDigitableLine = verifiedBoleto;
    warnings.push('verified_boleto_line_auto_injected');
    response = `${response}\n\nSegue a linha digitável do boleto para copiar:\n${verifiedBoleto}`;
  }

  return {
    approved: Boolean(response),
    response,
    injectedPixCode,
    injectedDigitableLine,
    strippedHallucinatedPaymentCode,
    warnings,
  };
}
