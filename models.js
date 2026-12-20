export const ASSET_TYPES = Object.freeze({
  BT: 'BT',          // Bilhetes do Tesouro (curto prazo)
  OT_NR: 'OT-NR',    // Obrigações do Tesouro Não Reajustáveis
  OT_TX: 'OT-TX',    // Obrigações do Tesouro Indexadas à Taxa de Câmbio
  ACAO: 'ACAO'       // Ações admitidas à negociação em bolsa
});

export const SUPPORTED_CURRENCIES = Object.freeze(['AOA', 'USD']);

/**
 * Determina a taxa de IAC aplicável segundo tipologia e maturidade em anos.
 * Regra de referência: maturidade >= 3 anos em títulos elegíveis => 5%; caso contrário => 10%.
 */
export function resolveIacRate(assetType, maturityYears) {
  const years = Number(maturityYears);
  if (!Number.isFinite(years) || years <= 0) {
    throw new Error('Maturidade deve ser um número positivo.');
  }
  if (assetType === ASSET_TYPES.ACAO) {
    return 0.10;
  }
  return years >= 3 ? 0.05 : 0.10;
}

export function createMacroConfig(config = {}) {
  const currency = SUPPORTED_CURRENCIES.includes(config.currency) ? config.currency : 'AOA';
  const inflationRate = Number(config.inflationRate ?? 0.18);
  const usdExchangeRate = Number(config.usdExchangeRate ?? 915.0);
  const custodyFeeRate = Number(config.custodyFeeRate ?? 0.0015);

  if (!Number.isFinite(inflationRate) || inflationRate < -0.9 || inflationRate > 5) {
    throw new Error('Taxa de inflação anual fora do intervalo válido.');
  }
  if (!Number.isFinite(usdExchangeRate) || usdExchangeRate <= 0) {
    throw new Error('Taxa de câmbio USD/AOA deve ser superior a zero.');
  }
  if (!Number.isFinite(custodyFeeRate) || custodyFeeRate < 0 || custodyFeeRate > 0.25) {
    throw new Error('Taxa de custódia fora do intervalo válido.');
  }

  return {
    currency,
    inflationRate,
    usdExchangeRate,
    custodyFeeRate
  };
}

function generateId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `pos_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function createAssetPosition(input = {}) {
  const ticker = String(input.ticker ?? '').trim().toUpperCase();
  if (!ticker) {
    throw new Error('O código/ticker do ativo é obrigatório.');
  }

  const type = Object.values(ASSET_TYPES).includes(input.type)
    ? input.type
    : ASSET_TYPES.OT_NR;

  const quantity = Number(input.quantity ?? 10);
  const nominalValue = Number(input.nominalValue ?? 100000);
  const purchasePrice = Number(input.purchasePrice ?? nominalValue);
  const annualCouponRate = Number(input.annualCouponRate ?? 0.165);
  const couponFrequency = Number(input.couponFrequency ?? 2);
  const maturityYears = Number(input.maturityYears ?? 3);
  const reinvestCoupons = Boolean(input.reinvestCoupons);

  if (!Number.isFinite(quantity) || quantity <= 0) {
    throw new Error('Quantidade deve ser superior a zero.');
  }
  if (!Number.isFinite(nominalValue) || nominalValue <= 0) {
    throw new Error('Valor nominal deve ser superior a zero.');
  }
  if (!Number.isFinite(purchasePrice) || purchasePrice <= 0) {
    throw new Error('Preço de compra deve ser superior a zero.');
  }
  if (!Number.isFinite(annualCouponRate) || annualCouponRate < 0 || annualCouponRate > 2) {
    throw new Error('Taxa anual de cupão/dividendo fora do intervalo válido.');
  }
  if (!Number.isInteger(couponFrequency) || couponFrequency < 1 || couponFrequency > 12) {
    throw new Error('Frequência de pagamento deve ser um inteiro entre 1 e 12.');
  }
  if (!Number.isFinite(maturityYears) || maturityYears <= 0 || maturityYears > 50) {
    throw new Error('Maturidade em anos deve estar entre 0 e 50.');
  }

  const iacRate = resolveIacRate(type, maturityYears);

  return {
    id: input.id ? String(input.id) : generateId(),
    ticker,
    type,
    quantity,
    nominalValue,
    purchasePrice,
    annualCouponRate,
    couponFrequency,
    maturityYears,
    iacRate,
    reinvestCoupons
  };
}

export function createDefaultPortfolio() {
  return {
    name: 'Carteira Conservadora MINFIN',
    createdAt: new Date().toISOString(),
    positions: [
      createAssetPosition({
        ticker: 'OT-NR-3A-2026',
        type: ASSET_TYPES.OT_NR,
        quantity: 10,
        nominalValue: 100000,
        purchasePrice: 100000,
        annualCouponRate: 0.165,
        couponFrequency: 2,
        maturityYears: 3,
        reinvestCoupons: false
      }),
      createAssetPosition({
        ticker: 'BT-364D-2026',
        type: ASSET_TYPES.BT,
        quantity: 5,
        nominalValue: 100000,
        purchasePrice: 92000,
        annualCouponRate: 0.14,
        couponFrequency: 1,
        maturityYears: 1,
        reinvestCoupons: false
      })
    ]
  };
}

export function validateStatePayload(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Estrutura JSON inválida.');
  }
  if (!payload.portfolio || !Array.isArray(payload.portfolio.positions)) {
    throw new Error('O JSON deve conter portfolio.positions como lista.');
  }

  const macro = createMacroConfig(payload.macro || {});
  const positions = payload.portfolio.positions.map((pos) => createAssetPosition(pos));

  return {
    macro,
    portfolio: {
      name: String(payload.portfolio.name || 'Carteira Importada').trim() || 'Carteira Importada',
      createdAt: payload.portfolio.createdAt || new Date().toISOString(),
      positions
    }
  };
}