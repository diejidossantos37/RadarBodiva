import { ASSET_TYPES, createMacroConfig, validateStatePayload } from './models.js';

function round2(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

function buildXrayAudit(position, macro, metrics) {
  const effectiveIacPct = (position.iacRate * 100).toFixed(1);
  const inflationPct = (macro.inflationRate * 100).toFixed(1);
  const realPct = (metrics.realAnnualYield * 100).toFixed(2);
  const nominalPct = (metrics.annualizedNetYield * 100).toFixed(2);

  return {
    assetId: position.id,
    ticker: position.ticker,
    assetType: position.type,
    iacRuleApplied:
      position.type === ASSET_TYPES.ACAO
        ? 'Ações: 10% sobre dividendos simulados'
        : position.maturityYears >= 3
          ? 'Maturidade >= 3 anos: IAC reduzido de 5%'
          : 'Maturidade < 3 anos: IAC padrão de 10%',
    formulas: [
      `Investimento inicial = ${position.quantity} × ${position.purchasePrice} = ${round2(metrics.totalInvested)}`,
      `Cupão bruto/período = base × (${position.annualCouponRate} / ${position.couponFrequency})`,
      `IAC retido (${effectiveIacPct}%) e custódia (${(macro.custodyFeeRate * 100).toFixed(2)}% a.a.) descontados por período`,
      `Ganho/perda no reembolso ao par = (${position.quantity} × ${position.nominalValue}) - Investimento = ${round2(metrics.capitalGain)}`,
      `Equação de Fisher = ((1 + ${nominalPct}%) / (1 + ${inflationPct}%)) - 1 = ${realPct}% a.a.`
    ]
  };
}

export function simulateAsset(position, macroInput) {
  const macro = createMacroConfig(macroInput);

  const totalInvested = position.quantity * position.purchasePrice;
  const totalNominal = position.quantity * position.nominalValue;
  const totalPeriods = Math.max(1, Math.round(position.maturityYears * position.couponFrequency));
  const periodRate = position.annualCouponRate / position.couponFrequency;
  const periodCustodyRate = macro.custodyFeeRate / position.couponFrequency;

  let accumulatedCapital = totalInvested;
  let totalGrossCoupons = 0;
  let totalIacPaid = 0;
  let totalFees = 0;
  const cashflows = [];

  for (let period = 1; period <= totalPeriods; period += 1) {
    const baseAmount = position.reinvestCoupons ? accumulatedCapital : totalNominal;
    const grossCoupon = baseAmount * periodRate;
    const iacTax = grossCoupon * position.iacRate;
    const custodyFee = baseAmount * periodCustodyRate;
    const netCoupon = grossCoupon - iacTax - custodyFee;

    totalGrossCoupons += grossCoupon;
    totalIacPaid += iacTax;
    totalFees += custodyFee;
    
    
    if (position.reinvestCoupons) {
      accumulatedCapital += netCoupon;
    }

    cashflows.push({
      period,
      grossCoupon: round2(grossCoupon),
      iacTax: round2(iacTax),
      custodyFee: round2(custodyFee),
      netCoupon: round2(netCoupon),
      accumulatedCapital: round2(
        position.reinvestCoupons ? accumulatedCapital : totalNominal
      )
    });
  }

  const capitalGain = totalNominal - totalInvested;
  const totalNetCoupons = totalGrossCoupons - totalIacPaid - totalFees;
  const finalNetReturn = totalNetCoupons + capitalGain;
  const netYieldTotal = totalInvested > 0 ? finalNetReturn / totalInvested : 0;

  const baseForAnnual = Math.max(0.0001, 1 + netYieldTotal);
  const annualizedNetYield = Math.pow(baseForAnnual, 1 / position.maturityYears) - 1;
  const realAnnualYield = ((1 + annualizedNetYield) / (1 + macro.inflationRate)) - 1;

  const grossProjectedValue = totalInvested + totalGrossCoupons + Math.max(0, capitalGain);
  const netProjectedValue = totalInvested + finalNetReturn;
  const realProjectedValue = netProjectedValue / Math.pow(1 + macro.inflationRate, position.maturityYears);

  const metrics = {
    totalInvested: round2(totalInvested),
    totalNominal: round2(totalNominal),
    totalGrossCoupons: round2(totalGrossCoupons),
    totalIacPaid: round2(totalIacPaid),
    totalFees: round2(totalFees),
    capitalGain: round2(capitalGain),
    finalNetReturn: round2(finalNetReturn),
    netYieldTotal,
    annualizedNetYield,
    realAnnualYield,
    grossProjectedValue: round2(grossProjectedValue),
    netProjectedValue: round2(netProjectedValue),
    realProjectedValue: round2(realProjectedValue)
  };

  return {
    id: position.id,
    ticker: position.ticker,
    type: position.type,
    maturityYears: position.maturityYears,
    reinvestCoupons: position.reinvestCoupons,
    ...metrics,
    cashflows,
    xray: buildXrayAudit(position, macro, metrics)
  };
}

export function simulatePortfolio(portfolioInput, macroInput) {
  const normalized = validateStatePayload({
    portfolio: portfolioInput,
    macro: macroInput
  });

  const positions = normalized.portfolio.positions.map((pos) =>
    simulateAsset(pos, normalized.macro)
  );

  const summary = positions.reduce(
    (acc, pos) => {
      acc.totalInvested += pos.totalInvested;
      acc.totalNominal += pos.totalNominal;
      acc.totalGrossCoupons += pos.totalGrossCoupons;
      acc.totalIacPaid += pos.totalIacPaid;
      acc.totalFees += pos.totalFees;
      acc.totalCapitalGain += pos.capitalGain;
      acc.totalNetReturn += pos.finalNetReturn;
      acc.grossProjectedValue += pos.grossProjectedValue;
      acc.netProjectedValue += pos.netProjectedValue;
      acc.realProjectedValue += pos.realProjectedValue;
      return acc;
    },
    {
      totalInvested: 0,
      totalNominal: 0,
      totalGrossCoupons: 0,
      totalIacPaid: 0,
      totalFees: 0,
      totalCapitalGain: 0,
      totalNetReturn: 0,
      grossProjectedValue: 0,
      netProjectedValue: 0,
      realProjectedValue: 0
    }
  );

  Object.keys(summary).forEach((key) => {
    summary[key] = round2(summary[key]);
  });

  const maxPeriods = positions.reduce(
    (max, pos) => Math.max(max, pos.cashflows.length),
    0
  );

  const timeline = [];
  for (let period = 1; period <= maxPeriods; period += 1) {
    let netCashflow = 0;
    let grossCashflow = 0;
    for (const pos of positions) {
      const cf = pos.cashflows[period - 1];
      if (cf) {
        netCashflow += cf.netCoupon;
        grossCashflow += cf.grossCoupon;
      }
    }
    timeline.push({
      period,
      grossCashflow: round2(grossCashflow),
      netCashflow: round2(netCashflow)
    });
  }

  const usdEquivalentInvested =
    normalized.macro.currency === 'USD'
      ? summary.totalInvested
      : round2(summary.totalInvested / normalized.macro.usdExchangeRate);

  return {
    portfolioName: normalized.portfolio.name,
    currency: normalized.macro.currency,
    usdExchangeRate: normalized.macro.usdExchangeRate,
    usdEquivalentInvested,
    positions,
    summary,
    timeline
  };
}