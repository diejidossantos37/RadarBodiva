import { ASSET_TYPES, createAssetPosition, createMacroConfig } from '../core/models.js';

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function formatMoney(amount, currency = 'AOA') {
  const num = Number(amount || 0);
  return `${num.toLocaleString('pt-PT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${escapeHtml(currency)}`;
}

export class DashboardUI {
  constructor({ inputContainer, resultContainer, onStateChange }) {
    this.inputContainer = inputContainer;
    this.resultContainer = resultContainer;
    this.onStateChange = onStateChange;
    this.state = null;
    this.lastSimulation = null;
    this.lastScenarios = null;
    this.selectedXrayIndex = 0;
    this.evolutionChart = null;
    this.scenarioChart = null;
  }

  init(initialState) {
    this.state = initialState;
    this.selectedXrayIndex = 0;
    this.renderInputs();
    this.bindInputEvents();
  }

  setState(nextState) {
    this.state = nextState;
    this.selectedXrayIndex = 0;
    this.renderInputs();
    this.bindInputEvents();
  }

  renderInputs() {
    if (!this.inputContainer || !this.state) return;
    const { macro, portfolio } = this.state;

    this.inputContainer.innerHTML = `
      <div class="card shadow-sm border-0 mb-3">
        <div class="card-header card-header-bodiva fw-semibold">Parâmetros Macroeconómicos</div>
        <div class="card-body">
          <div class="mb-2">
            <label for="inpPortfolioName" class="form-label small fw-bold">Nome da Carteira</label>
            <input type="text" id="inpPortfolioName" class="form-control form-control-sm" value="${escapeHtml(portfolio.name)}">
          </div>
          <div class="row g-2">
            <div class="col-6">
              <label for="inpInflation" class="form-label small fw-bold">Inflação Anual (%)</label>
              <input type="number" step="0.1" id="inpInflation" class="form-control form-control-sm" value="${escapeHtml((macro.inflationRate * 100).toFixed(1))}">
            </div>
            <div class="col-6">
              <label for="inpUsd" class="form-label small fw-bold">Câmbio USD/AOA</label>
              <input type="number" step="1" id="inpUsd" class="form-control form-control-sm" value="${escapeHtml(macro.usdExchangeRate)}">
            </div>
            <div class="col-6">
              <label for="inpCustody" class="form-label small fw-bold">Custódia (% a.a.)</label>
              <input type="number" step="0.05" id="inpCustody" class="form-control form-control-sm" value="${escapeHtml((macro.custodyFeeRate * 100).toFixed(2))}">
            </div>
            <div class="col-6">
              <label for="selCurrency" class="form-label small fw-bold">Moeda Base</label>
              <select id="selCurrency" class="form-select form-select-sm">
                <option value="AOA" ${macro.currency === 'AOA' ? 'selected' : ''}>AOA</option>
                <option value="USD" ${macro.currency === 'USD' ? 'selected' : ''}>USD</option>
              </select>
            </div>
          </div>
          <button id="btnApplyMacro" type="button" class="btn btn-outline-dark btn-sm w-100 mt-3">
            Atualizar Parâmetros
          </button>
        </div>
      </div>

      <div class="card shadow-sm border-0">
        <div class="card-header bg-primary text-white fw-semibold">Adicionar Título à Carteira</div>
        <div class="card-body">
          <div class="row g-2 mb-2">
            <div class="col-7">
              <label for="inpTicker" class="form-label small fw-bold">Código / Ticker</label>
              <input type="text" id="inpTicker" class="form-control form-control-sm" placeholder="Ex: OT-NR-5A-2026">
            </div>
            <div class="col-5">
              <label for="inpType" class="form-label small fw-bold">Tipologia</label>
              <select id="inpType" class="form-select form-select-sm">
                <option value="${ASSET_TYPES.OT_NR}">OT-NR</option>
                <option value="${ASSET_TYPES.BT}">BT</option>
                <option value="${ASSET_TYPES.OT_TX}">OT-TX</option>
                <option value="${ASSET_TYPES.ACAO}">Ação</option>
              </select>
            </div>
          </div>

          <div class="row g-2 mb-2">
            <div class="col-4">
              <label for="inpQty" class="form-label small fw-bold">Qtd.</label>
              <input type="number" min="1" step="1" id="inpQty" class="form-control form-control-sm" value="10">
            </div>
            <div class="col-4">
              <label for="inpNominal" class="form-label small fw-bold">Nominal</label>
              <input type="number" min="1" step="1000" id="inpNominal" class="form-control form-control-sm" value="100000">
            </div>
            <div class="col-4">
              <label for="inpPrice" class="form-label small fw-bold">Compra</label>
              <input type="number" min="1" step="1000" id="inpPrice" class="form-control form-control-sm" value="100000">
            </div>
          </div>

          <div class="row g-2 mb-2">
            <div class="col-4">
              <label for="inpCoupon" class="form-label small fw-bold">Cupão (%)</label>
              <input type="number" min="0" step="0.1" id="inpCoupon" class="form-control form-control-sm" value="16.5">
            </div>
            <div class="col-4">
              <label for="inpFreq" class="form-label small fw-bold">Freq./Ano</label>
              <select id="inpFreq" class="form-select form-select-sm">
                <option value="1">1</option>
                <option value="2" selected>2</option>
                <option value="4">4</option>
              </select>
            </div>
            <div class="col-4">
              <label for="inpMaturity" class="form-label small fw-bold">Anos</label>
              <input type="number" min="0.5" max="50" step="0.5" id="inpMaturity" class="form-control form-control-sm" value="3">
            </div>
          </div>

          <div class="form-check mb-3">
            <input type="checkbox" id="chkReinvest" class="form-check-input">
            <label for="chkReinvest" class="form-check-label small">Reinvestir cupões líquidos</label>
          </div>

          <button id="btnAddAsset" type="button" class="btn btn-primary btn-sm w-100">
            Adicionar Ativo
          </button>
        </div>
      </div>
    `;
  }

  bindInputEvents() {
    const btnApplyMacro = document.getElementById('btnApplyMacro');
    if (btnApplyMacro) {
      btnApplyMacro.addEventListener('click', () => {
        try {
          const nextMacro = createMacroConfig({
            currency: document.getElementById('selCurrency').value,
            inflationRate: Number(document.getElementById('inpInflation').value) / 100,
            usdExchangeRate: Number(document.getElementById('inpUsd').value),
            custodyFeeRate: Number(document.getElementById('inpCustody').value) / 100
          });
          const nextName =
            String(document.getElementById('inpPortfolioName').value || '').trim() ||
            'Carteira BODIVA';
          this.state = {
            ...this.state,
            macro: nextMacro,
            portfolio: {
              ...this.state.portfolio,
              name: nextName
            }
          };
          this.onStateChange(this.state);
        } catch (err) {
          alert(err.message);
        }
      });
    }

    const btnAddAsset = document.getElementById('btnAddAsset');
    if (btnAddAsset) {
      btnAddAsset.addEventListener('click', () => {
        try {
          const newPosition = createAssetPosition({
            ticker: document.getElementById('inpTicker').value,
            type: document.getElementById('inpType').value,
            quantity: Number(document.getElementById('inpQty').value),
            nominalValue: Number(document.getElementById('inpNominal').value),
            purchasePrice: Number(document.getElementById('inpPrice').value),
            annualCouponRate: Number(document.getElementById('inpCoupon').value) / 100,
            couponFrequency: Number(document.getElementById('inpFreq').value),
            maturityYears: Number(document.getElementById('inpMaturity').value),
            reinvestCoupons: document.getElementById('chkReinvest').checked
          });

          this.state = {
            ...this.state,
            portfolio: {
              ...this.state.portfolio,
              positions: [...this.state.portfolio.positions, newPosition]
            }
          };
          this.selectedXrayIndex = this.state.portfolio.positions.length - 1;
          document.getElementById('inpTicker').value = '';
          this.onStateChange(this.state);
        } catch (err) {
          alert(err.message);
        }
      });
    }
  }

  renderResults(simulation, scenarios) {
    if (!this.resultContainer) return;
    this.lastSimulation = simulation;
    this.lastScenarios = scenarios;

    const { summary, positions, currency } = simulation;

    if (this.selectedXrayIndex >= positions.length) {
      this.selectedXrayIndex = 0;
    }

    const activeXray = positions[this.selectedXrayIndex]
      ? positions[this.selectedXrayIndex].xray
      : null;

    const rowsHtml = positions
      .map(
        (pos, idx) => `
          <tr>
            <td><strong>${escapeHtml(pos.ticker)}</strong> <span class="badge bg-secondary">${escapeHtml(pos.type)}</span></td>
            <td>${formatMoney(pos.totalInvested, currency)}</td>
            <td>${formatMoney(pos.totalIacPaid, currency)}</td>
            <td>${(pos.realAnnualYield * 100).toFixed(2)}%</td>
            <td><strong>${formatMoney(pos.finalNetReturn, currency)}</strong></td>
            <td class="text-end no-print">
              <button type="button" class="btn btn-outline-primary btn-sm me-1" data-xray-idx="${idx}">Raio-X</button>
              <button type="button" class="btn btn-outline-danger btn-sm" data-remove-id="${escapeHtml(pos.id)}">Remover</button>
            </td>
          </tr>
        `
      )
      .join('');

    this.resultContainer.innerHTML = `
      <div class="row g-3 mb-3">
        <div class="col-md-3">
          <div class="card shadow-sm border-0 h-100">
            <div class="card-body">
              <div class="small text-muted">Investido</div>
              <div class="metric-value">${formatMoney(summary.totalInvested, currency)}</div>
            </div>
          </div>
        </div>
        <div class="col-md-3">
          <div class="card shadow-sm border-0 h-100">
            <div class="card-body">
              <div class="small text-muted">IAC Retido</div>
              <div class="metric-value">${formatMoney(summary.totalIacPaid, currency)}</div>
            </div>
          </div>
        </div>
        <div class="col-md-3">
          <div class="card shadow-sm border-0 h-100">
            <div class="card-body">
              <div class="small text-muted">Retorno Líquido</div>
              <div class="metric-value">${formatMoney(summary.totalNetReturn, currency)}</div>
            </div>
          </div>
        </div>
        <div class="col-md-3">
          <div class="card shadow-sm border-0 h-100">
            <div class="card-body">
              <div class="small text-muted">Valor Real Projetado</div>
              <div class="metric-value">${formatMoney(summary.realProjectedValue, currency)}</div>
            </div>
          </div>
        </div>
      </div>

      <div class="card shadow-sm border-0 mb-3">
        <div class="card-header card-header-bodiva fw-semibold">
          Carteira Consolidada: ${escapeHtml(simulation.portfolioName)} (${positions.length} ativos)
        </div>
        <div class="card-body table-responsive">
          <table class="table table-sm table-striped align-middle mb-0">
            <thead>
              <tr>
                <th>Ativo</th>
                <th>Investido</th>
                <th>IAC</th>
                <th>Taxa Real</th>
                <th>Retorno Líquido</th>
                <th class="text-end no-print">Ações</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml || '<tr><td colspan="6" class="text-center text-muted">Sem ativos na carteira.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>

      <div class="row g-3 mb-3">
        <div class="col-md-6">
          <div class="card shadow-sm border-0 h-100">
            <div class="card-header fw-semibold">Evolução de Fluxos (Bruto vs. Líquido)</div>
            <div class="card-body chart-container">
              <canvas id="evolutionChartCanvas"></canvas>
              <div id="evolutionFallback" class="small text-muted d-none">Gráfico indisponível em modo offline sem Chart.js local.</div>
            </div>
          </div>
        </div>
        <div class="col-md-6">
          <div class="card shadow-sm border-0 h-100">
            <div class="card-header fw-semibold">Cenários Consolidados</div>
            <div class="card-body chart-container">
              <canvas id="scenarioChartCanvas"></canvas>
              <div id="scenarioFallback" class="small text-muted d-none">Gráfico indisponível em modo offline sem Chart.js local.</div>
            </div>
          </div>
        </div>
      </div>

      <div class="card shadow-sm border-0">
        <div class="card-header fw-semibold">Raio-X do Cálculo ${activeXray ? `— ${escapeHtml(activeXray.ticker)}` : ''}</div>
        <div class="card-body">
          ${
            activeXray
              ? `
                <div class="xray-box">
                  <div class="fw-bold mb-1">${escapeHtml(activeXray.iacRuleApplied)}</div>
                  <ul class="mb-0 ps-3">
                    ${activeXray.formulas.map((f) => `<li>${escapeHtml(f)}</li>`).join('')}
                  </ul>
                </div>
              `
              : '<div class="text-muted small">Selecione um ativo para inspecionar a memória de cálculo.</div>'
          }
        </div>
      </div>
    `;

    this.bindResultEvents();
    this.renderCharts(simulation, scenarios);
  }

  bindResultEvents() {
    this.resultContainer.querySelectorAll('[data-xray-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.selectedXrayIndex = Number(btn.getAttribute('data-xray-idx')) || 0;
        if (this.lastSimulation && this.lastScenarios) {
          this.renderResults(this.lastSimulation, this.lastScenarios);
        } else {
          this.onStateChange(this.state);
        }
      });
    });

    this.resultContainer.querySelectorAll('[data-remove-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idToRemove = btn.getAttribute('data-remove-id');
        const remaining = this.state.portfolio.positions.filter((p) => p.id !== idToRemove);
        this.state = {
          ...this.state,
          portfolio: {
            ...this.state.portfolio,
            positions: remaining
          }
        };
        this.onStateChange(this.state);
      });
    });
  }

  renderCharts(simulation, scenarios) {
    if (typeof Chart === 'undefined') {
      document.getElementById('evolutionFallback')?.classList.remove('d-none');
      document.getElementById('scenarioFallback')?.classList.remove('d-none');
      return;
    }
y
    if (this.evolutionChart) {
      this.evolutionChart.destroy();
      this.evolutionChart = null;
    }
    if (this.scenarioChart) {
      this.scenarioChart.destroy();
      this.scenarioChart = null;
    }

    const evoCanvas = document.getElementById('evolutionChartCanvas');
    if (evoCanvas) {
      const labels = simulation.timeline.map((t) => `P${t.period}`);
      this.evolutionChart = new Chart(evoCanvas, {
        type: 'line',
        data: {
          labels,
          datasets: [
            {
              label: 'Bruto',
              data: simulation.timeline.map((t) => t.grossCashflow),
              borderColor: '#0f294a',
              tension: 0.2
            },
            {
              label: 'Líquido',
              data: simulation.timeline.map((t) => t.netCashflow),
              borderColor: '#d97706',
              tension: 0.2
            }
          ]
        },
        options: { responsive: true, maintainAspectRatio: false }
      });
    }

    const scenCanvas = document.getElementById('scenarioChartCanvas');
    if (scenCanvas && scenarios) {
      this.scenarioChart = new Chart(scenCanvas, {
        type: 'bar',
        data: {
          labels: scenarios.labels,
          datasets: [
            {
              label: 'Valor Líquido',
              data: scenarios.series.netValue,
              backgroundColor: '#0f294a'
            },
            {
              label: 'Valor Real',
              data: scenarios.series.realValue,
              backgroundColor: '#d97706'
            }
          ]
        },
        options: { responsive: true, maintainAspectRatio: false }
      });
    }
  }
}