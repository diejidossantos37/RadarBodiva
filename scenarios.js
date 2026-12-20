import { createMacroConfig, validateStatePayload } from './models.js';
import { simulatePortfolio } from './calculator.js';

/**
 * Compara três cenários macroeconómicos e de reinvestimento de cupões:
 * - Base: parâmetros atuais
 * - Otimista: inflação -3 p.p. e reinvestimento ativado
 * - Conservador: inflação +4 p.p. e custo de custódia +50%
 */
export function compareScenarios(portfolioInput, macroInput) {
  const normalized = validateStatePayload({
    portfolio: portfolioInput,
    macro: macroInput
  });

  const baseMacro = createMacroConfig(normalized.macro);

  const optimisticMacro = createMacroConfig({
    ...baseMacro,
    inflationRate: Math.max(-0.5, baseMacro.inflationRate - 0.03)
  });

  const conservativeMacro = createMacroConfig({
    ...baseMacro,
    inflationRate: baseMacro.inflationRate + 0.04,
    custodyFeeRate: baseMacro.custodyFeeRate * 1.5
  });

  const optimisticPortfolio = {
    ...normalized.portfolio,
    positions: normalized.portfolio.positions.map((pos) => ({
      ...pos,
      reinvestCoupons: true
    }))
  };

  const baseSim = simulatePortfolio(normalized.portfolio, baseMacro);
  const optimisticSim = simulatePortfolio(optimisticPortfolio, optimisticMacro);
  const conservativeSim = simulatePortfolio(normalized.portfolio, conservativeMacro);

  return {
    labels: ['Base', 'Otimista', 'Conservador'],
    base: baseSim,
    optimistic: optimisticSim,
    conservative: conservativeSim,
    series: {
      grossValue: [
        baseSim.summary.grossProjectedValue,
        optimisticSim.summary.grossProjectedValue,
        conservativeSim.summary.grossProjectedValue
      ],
      netValue: [
        baseSim.summary.netProjectedValue,
        optimisticSim.summary.netProjectedValue,
        conservativeSim.summary.netProjectedValue
      ],
      realValue: [
        baseSim.summary.realProjectedValue,
        optimisticSim.summary.realProjectedValue,
        conservativeSim.summary.realProjectedValue
      ]
    }
  };
}