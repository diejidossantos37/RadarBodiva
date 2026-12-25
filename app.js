import { createDefaultPortfolio, createMacroConfig } from './core/models.js';
import { simulatePortfolio } from './core/calculator.js';
import { compareScenarios } from './core/scenarios.js';
import { StorageManager } from './data/storage.js';
import { DashboardUI } from './ui/dashboard.js';
import { ReportExporter } from './export/reporter.js';

function showBanner(elementId, message) {
    const banner = document.getElementById(elementId);
    if (!banner) return;
    banner.textContent = message;
    banner.classList.remove('d-none');
}

function hideBanner(elementId) {
    const banner = document.getElementById(elementId);
    if (!banner) return;
    banner.textContent = '';
    banner.classList.add('d-none');
}

document.addEventListener('DOMContentLoaded', async () => {
    try {
        const storage = new StorageManager('sad_bodiva_db');
        await storage.init();
        
        const savedState = await storage.loadLatestState();
        let state = savedState || {
            macro: createMacroConfig({
                currency: 'AOA',
                inflationRate: 0.18,
                usdExchangeRate: 915.0,
                custodyFeeRate: 0.0015
            }),
            portfolio: createDefaultPortfolio()
        };

    let ui = null;

    const recalculateAndRender = async (nextState, persist = true) => {
        hideBanner('alertBanner');
        state = nextState;
        const simulation = simulatePortfolio(state.portfolio, state.macro);
        const scenarios = compareScenarios(state.portfolio, state.macro);
        if (ui) {
        ui.renderResults(simulation, scenarios);
    }
      if (persist) {
          await storage.saveState(state);
      }
    };

    ui = new DashboardUI({
        inputContainer: document.getElementById('panel-inputs'),
        resultContainer: document.getElementById('panel-results'),
        onStateChange: async (updatedState) => {
            try {
                await recalculateAndRender(updatedState, true);
            } catch (err) {
                showBanner('alertBanner', `Erro ao atualizar simulação: ${err.message}`);
            }
        }
    });

    document.getElementById('btnExportJson').addEventListener('click', () => {
        try {
            storage.downloadJsonFile(state, 'carteira-bodiva.json');
            showBanner('statusBanner', 'Carteira exportada em JSON com sucesso.');
            setTimeout(() => hideBanner('statusBanner'), 3000);
        } catch (err) {
            showBanner('alertBanner', `Erro ao exportar JSON: ${err.message}`);
        }
    });
    
    document.getElementById('inpImportJson').addEventListener('change', async (event) => {
        const file = event.target.files?.[0];
        if (!file) return;
        try {
            const importedState = await storage.importJsonFile(file);
            ui.setState(importedState);
            await recalculateAndRender(importedState, true);
            showBanner('statusBanner', 'Carteira importada e validada com sucesso.');
            setTimeout(() => hideBanner('statusBanner'), 3000);
        } catch (err) {
            showBanner('alertBanner', `Erro ao importar JSON: ${err.message}`);
        } finally {
            event.target.value = '';
        }
    });

    document.getElementById('btnResetDemo').addEventListener('click', async () => {
        try {
            await storage.clearState();
            const resetState = {
                macro: createMacroConfig({
                    currency: 'AOA',
                    inflationRate: 0.18,
                    usdExchangeRate: 915.0,
                    custodyFeeRate: 0.0015
                }),
                portfolio: createDefaultPortfolio()
            };
            ui.setState(resetState);
            await recalculateAndRender(resetState, true);
            showBanner('statusBanner', 'Estado reposto para a carteira padrão.');
            setTimeout(() => hideBanner('statusBanner'), 3000);
        } catch (err) {
            showBanner('alertBanner', `Erro ao repor estado: ${err.message}`);
        }
    });

    document.getElementById('btnExportPdf').addEventListener('click', () => {
        try {
            const simulation = simulatePortfolio(state.portfolio, state.macro);
            ReportExporter.printDossier(state, simulation);
        } catch (err) {
            showBanner('alertBanner', `Erro ao gerar relatório: ${err.message}`);
        }
    });
    
    ui.init(state);
    await recalculateAndRender(state, false);
} catch (err) {
    showBanner('alertBanner', `Falha crítica na inicialização: ${err.message}`);
}
});