function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export class ReportExporter {
  static printDossier(state, simulation) {
    const { summary, positions, currency } = simulation;
    const printWindow = window.open('', '_blank', 'width=960,height=760');
    if (!printWindow) {
      window.print();
      return;
    }

    const rowsHtml = positions
      .map(
        (pos) => `
          <tr>
            <td><strong>${escapeHtml(pos.ticker)}</strong> (${escapeHtml(pos.type)})</td>
            <td>${pos.totalInvested.toLocaleString('pt-PT', { minimumFractionDigits: 2 })}</td>
            <td>${pos.totalIacPaid.toLocaleString('pt-PT', { minimumFractionDigits: 2 })}</td>
            <td>${(pos.realAnnualYield * 100).toFixed(2)}%</td>
            <td><strong>${pos.finalNetReturn.toLocaleString('pt-PT', { minimumFractionDigits: 2 })}</strong></td>
          </tr>
        `
      )
      .join('');

    const html = `
      <!DOCTYPE html>
      <html lang="pt">
      <head>
        <meta charset="UTF-8">
        <title>Dossiê Consolidado BODIVA — ${escapeHtml(simulation.portfolioName)}</title>
        <style>
          body { font-family: Arial, sans-serif; padding: 24px; color: #1e293b; font-size: 13px; }
          h1 { color: #0f294a; border-bottom: 2px solid #0f294a; padding-bottom: 6px; font-size: 20px; }
          table { width: 100%; border-collapse: collapse; margin-top: 14px; }
          th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; }
          th { background-color: #0f294a; color: #ffffff; }
          .disclaimer { margin-top: 18px; padding: 10px; background: #f8fafc; border-left: 4px solid #d97706; font-size: 11px; }
        </style>
      </head>
      <body>
        <h1>Relatório Consolidado de Carteira — SAD BODIVA</h1>
        <p>
          <strong>Carteira:</strong> ${escapeHtml(simulation.portfolioName)} (${positions.length} ativos) |
          <strong>Data:</strong> ${escapeHtml(new Date().toLocaleDateString('pt-AO'))}
        </p>
        <p>
          <strong>Capital Investido:</strong> ${summary.totalInvested.toLocaleString('pt-PT', { minimumFractionDigits: 2 })} ${escapeHtml(currency)} |
          <strong>IAC Retido:</strong> ${summary.totalIacPaid.toLocaleString('pt-PT', { minimumFractionDigits: 2 })} ${escapeHtml(currency)} |
          <strong>Retorno Líquido:</strong> ${summary.totalNetReturn.toLocaleString('pt-PT', { minimumFractionDigits: 2 })} ${escapeHtml(currency)}
        </p>
        <h3>Detalhamento por Título em Carteira</h3>
        <table>
          <thead>
            <tr>
              <th>Ativo</th>
              <th>Investido</th>
              <th>IAC Pago</th>
              <th>Taxa Real Anual</th>
              <th>Retorno Líquido</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml || '<tr><td colspan="5">Sem posições registadas.</td></tr>'}
          </tbody>
        </table>
        <div class="disclaimer">
          <strong>Nota de Limitação:</strong> Relatório gerado por ferramenta de apoio à decisão e literacia financeira. Não constitui consultoria ou aconselhamento financeiro certificado.
        </div>
      </body>
      </html>
    `;

    printWindow.document.open();
    printWindow.document.write(html);
    printWindow.document.close();
    printWindow.focus();
    printWindow.print();
  }
}