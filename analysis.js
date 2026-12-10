/* Human review of the manifestation of interest. Uploaded documents remain in this browser. */
(() => {
  'use strict';

  const OFFICE = 'Ofício de manifestação de interesse';
  const GEO = 'Arquivo de georreferenciamento (KMZ/KML)';
  const checks = [
    ['officeIdentity', 'O arquivo corresponde ao ofício'],
    ['officeReadable', 'O documento está legível e não está em branco'],
    ['officeSignature', 'Há assinatura visível no documento'],
    ['officeTemplate', 'O conteúdo segue o modelo fornecido'],
    ['geoOpen', 'O arquivo de georreferenciamento abre corretamente'],
    ['geoLocation', 'A localização corresponde à proposta']
  ];
  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  const hasFile = (record, name) => Boolean(record.documentFiles?.[name]?.length);

  function flags(record, review = record.review || {}) {
    const result = [];
    if (!record.sourceNumber) result.push('Protocolo SRV não informado.');
    if (!hasFile(record, OFFICE)) result.push('Ofício sem arquivo associado.');
    if (review.corrections?.length) result.push(`${review.corrections.length} ajuste(s) indicado(s) na ficha.`);
    if (review.formResult === 'Ajuste necessário') result.push('Dados do formulário exigem ajuste.');
    for (const [key, label] of checks) {
      if (review.checks?.[key] === 'Ajuste necessário') result.push(label + '.');
    }
    return result;
  }

  function summary(record) {
    if (flags(record).length) return 'Ajustes sinalizados';
    const review = record.review || {};
    const required = checks.filter(([key]) => !key.startsWith('geo') || hasFile(record, GEO));
    const complete = review.formResult === 'Conforme' && required.every(([key]) => review.checks?.[key] === 'Conforme' || (key === 'officeTemplate' && review.checks?.[key] === 'Não aplicável'));
    return complete ? 'Análise concluída' : 'Análise pendente';
  }

  function select(key, label, value) {
    const options = ['Não verificado', 'Conforme', 'Ajuste necessário'];
    if (key === 'officeTemplate') options.push('Não aplicável');
    return `<label class="analysis-check"><span>${esc(label)}</span><select data-analysis-key="${key}" aria-label="${esc(label)}">${options.map(option => `<option${value === option ? ' selected' : ''}>${option}</option>`).join('')}</select></label>`;
  }

  function fileList(names, group) {
    return names.length ? names.map((name, index) => `<button type="button" class="text-button analysis-file" data-open-doc="${group}" data-file-index="${index}">Abrir ${esc(name)}</button>`).join('') : '<span>nenhum</span>';
  }

  function render(container, record, onSave, onRequest, onMessage) {
    const review = record.review || {};
    const issues = flags(record);
    const officeFiles = record.documentFiles?.[OFFICE] || [];
    const geoFiles = record.documentFiles?.[GEO] || [];
    container.innerHTML = `<article class="card analysis-card">
      <div class="analysis-head"><div><span class="eyebrow blue-text">ETAPA 1 · MANIFESTAÇÃO DE INTERESSE</span><h3>Concluir análise da ficha</h3><p>Revise os campos acima, escreva os ajustes necessários em cada um e salve ou envie a solicitação ao município.</p></div><span class="analysis-badge ${issues.length ? 'issue' : ''}">${esc(summary(record))}</span></div>
      <div class="analysis-link"><strong>Protocolo de origem: ${esc(record.sourceNumber || 'Não informado')}</strong><small>Vínculo declarado pelo município. A prévia não consulta nem valida o sistema SRV.</small></div>
      <div class="analysis-alert ${issues.length ? 'issue' : ''}"><strong>${issues.length ? `${issues.length} ponto(s) sinalizado(s)` : 'Nenhum ajuste sinalizado até o momento'}</strong>${issues.length ? `<ul>${issues.map(item => `<li>${esc(item)}</li>`).join('')}</ul>` : ''}</div>
      <div class="analysis-group"><h4>Dados do formulário</h4>${select('formResult', 'Cadastro e proposta estão coerentes e completos', review.formResult)}<label class="analysis-note">Observação sobre o formulário<textarea id="analysisFormNote" rows="2" placeholder="Descreva divergências ou pontos conferidos">${esc(review.formNote || '')}</textarea></label></div>
      <div class="analysis-group"><h4>Ofício de manifestação de interesse</h4><p>Arquivo informado: ${fileList(officeFiles, 'office')}</p>${checks.filter(([key]) => key.startsWith('office')).map(([key, label]) => select(key, label, review.checks?.[key])).join('')}<label class="analysis-note">Observação sobre o ofício<textarea id="analysisOfficeNote" rows="2" placeholder="Ex.: assinatura ausente, página em branco, modelo divergente">${esc(review.officeNote || '')}</textarea></label></div>
      <div class="analysis-group"><h4>Georreferenciamento</h4><p>Arquivo informado: ${fileList(geoFiles, 'geo')}</p>${checks.filter(([key]) => key.startsWith('geo')).map(([key, label]) => select(key, label, review.checks?.[key])).join('')}<label class="analysis-note">Observação sobre a localização<textarea id="analysisGeoNote" rows="2">${esc(review.geoNote || '')}</textarea></label></div>
      <div class="analysis-group"><h4>Arquivos adicionais</h4><p>${fileList(record.additionalFiles || [], 'additional')}</p></div>
      <p class="analysis-limit">Arquivos novos ficam somente neste navegador e podem ser abertos aqui. Registros antigos que guardaram apenas nomes não têm conteúdo disponível. A conferência de assinatura é visual; OCR e validação criptográfica ainda não estão implementados.</p>
      <div class="analysis-actions"><button type="button" class="button secondary" id="saveAnalysis">Salvar análise</button><button type="button" class="button primary" id="requestAnalysisChanges">Solicitar alterações ao município</button></div>
    </article>`;
    const collect = () => {
      const values = Object.fromEntries([...container.querySelectorAll('[data-analysis-key]')].map(input => [input.dataset.analysisKey, input.value]));
      const { formResult, ...checkValues } = values;
      return { formResult, checks: checkValues, formNote: container.querySelector('#analysisFormNote').value.trim(), officeNote: container.querySelector('#analysisOfficeNote').value.trim(), geoNote: container.querySelector('#analysisGeoNote').value.trim(), updatedAt: new Date().toISOString() };
    };
    container.querySelector('#saveAnalysis').addEventListener('click', () => onSave(collect()));
    container.querySelector('#requestAnalysisChanges').addEventListener('click', () => onRequest(collect()));
    container.querySelectorAll('[data-open-doc]').forEach(button => button.addEventListener('click', async () => {
      const group = button.dataset.openDoc === 'office' ? OFFICE : button.dataset.openDoc === 'geo' ? GEO : 'Arquivos adicionais';
      const opened = window.open('about:blank', '_blank');
      try {
        const files = await window.PravidaDocumentStore.get(record.id, group);
        const file = files[Number(button.dataset.fileIndex)];
        if (!file) { opened?.close(); onMessage('O conteúdo deste arquivo não está disponível neste navegador.'); return; }
        const url = URL.createObjectURL(file.blob);
        if (opened) opened.location.href = url;
        else { const link = document.createElement('a'); link.href = url; link.download = file.name; link.click(); }
        setTimeout(() => URL.revokeObjectURL(url), 60000);
      } catch (_) { opened?.close(); onMessage('Não foi possível abrir este arquivo local.'); }
    }));
  }

  window.PravidaAnalysis = { render, flags, summary };
})();
