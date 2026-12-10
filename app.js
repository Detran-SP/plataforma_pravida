(() => {
  'use strict';

  const reference = { cities: (window.PRAVIDA_MAP?.cities || []).map(item => ({ ibge: item.ibge, name: item.name })) };
  const cityByIbge = new Map(reference.cities.map(item => [item.ibge, item]));
  const STORAGE_KEY = 'pravida-prototype-records-v3';
  const DRAFT_KEY = 'pravida-prototype-draft-v3';
  const publishedRecordIds = new Set((window.PRAVIDA_PUBLIC_RECORDS || []).map(record => record.id));
  const STATUSES = ['Recebido', 'Em análise', 'Pendência', 'Aprovado', 'Não aprovado'];
  const DOCUMENT_FIELDS = [
    { id: 'documents', label: 'Documentos marcados', value: record => (record.documents || []).join(', ') || 'Nenhum' },
    { id: 'document-office', label: 'Ofício de manifestação de interesse', value: record => (record.documentFiles?.['Ofício de manifestação de interesse'] || []).join(', ') || 'Nenhum arquivo' },
    { id: 'document-geo', label: 'Arquivo de georreferenciamento (KMZ/KML)', value: record => (record.documentFiles?.['Arquivo de georreferenciamento (KMZ/KML)'] || []).join(', ') || 'Nenhum arquivo' },
    { id: 'additionalFiles', label: 'Arquivos adicionais', value: record => (record.additionalFiles || record.files || []).join(', ') || 'Nenhum' }
  ];
  const fieldIds = ['city', 'ibge', 'cnpj', 'institutionEmail', 'phone', 'address', 'district', 'zip', 'mayor', 'manager', 'managerRole', 'managerEmail', 'alternate', 'technicalLead', 'professionalRegistration', 'financialLead', 'mayorEmail', 'mayorPhone', 'managerPhone', 'alternateRole', 'alternateEmail', 'alternatePhone', 'technicalRole', 'technicalEmail', 'technicalPhone', 'financialRole', 'financialEmail', 'financialPhone', 'component', 'interventionType', 'scale', 'interventionAddress', 'reference', 'dimension', 'municipalRoads', 'justification', 'latitude', 'longitude', 'submissionNotes'];
  const $ = selector => document.querySelector(selector);
  const $$ = selector => [...document.querySelectorAll(selector)];
  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  const niceDate = value => { if (/^\d{4}-\d{2}-\d{2}$/.test(String(value))) { const [year, month, day] = value.split('-'); return `${day}/${month}/${year}`; } const date = new Date(value); return Number.isNaN(date.getTime()) ? '—' : new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric' }).format(date); };
  const dateTime = () => new Date().toISOString();
  let records = loadRecords();
  let step = 0;
  let map = null;
  let overviewMap = null;
  let detailMap = null;
  let municipalMap = null;
  let municipalRecordId = null;
  let municipalEditRecordId = null;
  let editingRecordId = null;
  let toastTimer;
  let mode = 'home';
  let documentFiles = {};

  function initDocumentUploads() {
    $$('.document-list .doc-item').forEach((label, index) => {
      const checkbox = label.querySelector('[data-doc]');
      const wrapper = document.createElement('div');
      wrapper.className = 'doc-item';
      label.classList.remove('doc-item');
      label.classList.add('doc-choice');
      label.before(wrapper);
      wrapper.append(label);
      const upload = document.createElement('div');
      upload.className = 'doc-upload';
      const accept = checkbox.dataset.doc.startsWith('Ofício') ? '.pdf' : '.kmz,.kml';
      upload.innerHTML = `<label for="docUpload${index}">Anexar arquivo(s)</label><input id="docUpload${index}" type="file" multiple accept="${accept}" aria-label="Anexar arquivo(s): ${esc(checkbox.dataset.doc)}"><small class="doc-file-names">O arquivo fica neste navegador para análise.</small>`;
      wrapper.append(upload);
      upload.querySelector('input').addEventListener('change', event => {
        documentFiles[checkbox.dataset.doc] = [...event.target.files].map(file => file.name);
        if (documentFiles[checkbox.dataset.doc].length) checkbox.checked = true;
        renderDocumentFileNames();
        saveDraft();
      });
    });
  }
  function renderDocumentFileNames() {
    $$('.doc-item').forEach(item => {
      const names = documentFiles[item.querySelector('[data-doc]').dataset.doc] || [];
      item.querySelector('.doc-file-names').textContent = names.length ? `Selecionados: ${names.join(', ')}` : 'O arquivo fica neste navegador para análise.';
    });
  }
  function restoreDocumentFiles(files = {}) {
    documentFiles = Object.fromEntries(Object.entries(files).filter(([, names]) => Array.isArray(names) && names.length));
    $$('.doc-upload input').forEach(input => { input.value = ''; });
    renderDocumentFileNames();
  }
  function loadRecords() {
    const published = Array.isArray(window.PRAVIDA_PUBLIC_RECORDS) ? window.PRAVIDA_PUBLIC_RECORDS : [];
    try {
      for (const key of ['pravida-prototype-records-v1', 'pravida-prototype-records-v2', 'pravida-prototype-draft-v1', 'pravida-prototype-draft-v2']) localStorage.removeItem(key);
      const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      const local = Array.isArray(stored) ? stored : [];
      return [...new Map([...published, ...local].filter(record => record && typeof record.id === 'string').map(record => [record.id, record])).values()];
    } catch (_) { return published; }
  }
  function saveRecords() { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(records)); } catch (_) { toast('Não foi possível salvar neste navegador.'); } }
  function toast(message) { const el = $('#toast'); el.textContent = message; el.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 3600); }

  function showView(view) {
    if (view === 'home') setMode('home');
    else if (['municipalHome', 'municipal', 'receipt'].includes(view)) setMode('external');
    else if (['overview', 'monitor', 'editor', 'detail'].includes(view)) setMode('internal');
    else if (view === 'form' && mode === 'home') setMode('external');
    $$('.view').forEach(el => el.classList.toggle('active', el.id === `${view}View`));
    $$('.nav-item').forEach(el => el.classList.toggle('active', el.dataset.view === (view === 'detail' ? 'monitor' : view)));
    $('#pageTitle').textContent = { home: 'Tela inicial', municipalHome: 'Área do município', overview: 'Visão geral', form: mode === 'internal' ? 'Prévia do formulário' : 'Formulário do município', monitor: 'Monitoramento', editor: 'Editar formulário', detail: 'Ficha do protocolo', receipt: 'Comprovante de envio', municipal: 'Minha ficha' }[view];
    $('#headerNew').classList.toggle('hidden', view === 'municipalHome');
    if (view === 'overview') renderOverview();
    if (view === 'monitor') renderMonitor();
    if (view === 'form' && step === 2) setTimeout(initMap, 100);
    if (view === 'municipal') renderMunicipal();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function setMode(nextMode) {
    mode = nextMode;
    if (mode !== 'external') { municipalRecordId = null; municipalEditRecordId = null; $('#municipalLookup').value = ''; }
    document.body.classList.toggle('external-mode', mode === 'external');
    document.body.classList.toggle('home-mode', mode === 'home');
    $('#headerFicha').classList.toggle('hidden', mode !== 'external');
    $('#headerNew').innerHTML = mode === 'external' ? '<span class="material-icons">dashboard</span> Opções do município' : '<span class="material-icons">post_add</span> Prévia do formulário';
  }
  function statusClass(status) { return ({ 'Recebido': 'recebido', 'Em análise': 'analise', 'Pendência': 'pendencia', 'Aprovado': 'aprovado', 'Não aprovado': 'nao-aprovado' })[status] || 'recebido'; }
  function statusTag(status) { return `<span class="status ${statusClass(status)}">${esc(status)}</span>`; }
  function renderOverview() {
    $('#statTotal').textContent = records.length;
    $('#statPending').textContent = records.filter(r => ['Recebido', 'Em análise', 'Pendência'].includes(r.status)).length;
    $('#statDone').textContent = records.filter(r => ['Aprovado', 'Não aprovado'].includes(r.status)).length;
    $('#statCities').textContent = new Set(records.map(r => r.ibge).filter(Boolean)).size;
    $('#recentList').innerHTML = [...records].sort((a, b) => b.submittedAt.localeCompare(a.submittedAt)).slice(0, 5).map(record => `<button class="recent-row" type="button" data-detail="${esc(record.id)}"><span class="recent-icon"><span class="material-icons">description</span></span><span class="recent-copy"><strong>${esc(record.city)} <span style="color:#94a3b8;font-weight:400">· ${esc(record.sourceNumber || record.id)}</span></strong><small>${esc(record.component)} · ${niceDate(record.submittedAt)}${record.demo ? ' · Demonstração' : ''}</small></span>${statusTag(record.status)}<span class="material-icons">chevron_right</span></button>`).join('') || '<p>Nenhum protocolo cadastrado.</p>';
    setTimeout(initOverviewMap, 80);
  }
  function initOverviewMap() {
    if (!$('#overviewView').classList.contains('active')) return;
    const mapped = records.filter(record => Number.isFinite(Number(record.fields?.latitude)) && Number.isFinite(Number(record.fields?.longitude)) && record.fields?.latitude !== '' && record.fields?.longitude !== '');
    $('#overviewMapCount').textContent = `${mapped.length} ponto${mapped.length === 1 ? '' : 's'}`;
    $('#overviewMapDetails').textContent = mapped.length ? 'Clique em um marcador para ver os detalhes.' : 'Nenhuma intervenção registrada.';
    if (!overviewMap) overviewMap = new window.StreetMap($('#overviewMap'), { readOnly: true, fitRecords: true });
    overviewMap.resize();
    const showMapRecord = record => {
      const lat = Number(record.fields.latitude), lng = Number(record.fields.longitude);
      const streetUrl = `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=17/${lat}/${lng}`;
      $('#overviewMapDetails').innerHTML = `<div class="overview-record-summary"><div><strong>${esc(record.city)} · ${esc(record.sourceNumber || record.id)}</strong><p>${esc(record.fields?.interventionType || 'Intervenção')} · ${esc(record.fields?.interventionAddress || 'Local não informado')} · ${esc(record.status)}${record.demo ? ' · Demonstração' : ''}</p><a href="${streetUrl}" target="_blank" rel="noopener noreferrer">Ver via no OpenStreetMap</a></div><button type="button" class="button secondary" data-detail="${esc(record.id)}">Abrir ficha</button></div>`;
    };
    overviewMap.setRecords(mapped, showMapRecord);
    const featured = [...mapped].sort((a, b) => b.submittedAt.localeCompare(a.submittedAt))[0];
    if (featured) { overviewMap.focusPoint(Number(featured.fields.latitude), Number(featured.fields.longitude)); showMapRecord(featured); }
  }
  function renderMonitor() {
    const search = $('#monitorSearch').value.trim().toLocaleLowerCase('pt-BR');
    const status = $('#statusFilter').value;
    const filtered = [...records].sort((a, b) => b.submittedAt.localeCompare(a.submittedAt)).filter(r => (!status || r.status === status) && (!search || [r.city, r.id, r.sourceNumber, r.component].some(value => String(value).toLocaleLowerCase('pt-BR').includes(search))));
    $('#resultCount').textContent = `${filtered.length} resultado${filtered.length === 1 ? '' : 's'}`;
    $('#protocolRows').innerHTML = filtered.map(r => `<tr><td><strong>${esc(r.sourceNumber || 'Sem SRV')}</strong></td><td>${esc(r.id)}</td><td><strong>${esc(r.city)}</strong>${r.demo ? '<small class="analysis-table-state">Demonstração</small>' : ''}</td><td>${esc(r.component)}</td><td>${niceDate(r.submittedAt)}</td><td>${statusTag(r.status)}<small class="analysis-table-state">${esc(window.PravidaAnalysis.summary(r))}</small></td><td><button class="table-action" type="button" data-detail="${esc(r.id)}">Abrir protocolo</button></td></tr>`).join('');
    $('#emptyTable').classList.toggle('hidden', filtered.length > 0);
    $('#emptyTable h3').textContent = records.length ? 'Nenhum protocolo encontrado' : 'Nenhum protocolo cadastrado';
    $('#emptyTable p').textContent = records.length ? 'Revise a busca ou os filtros.' : 'Os envios do município aparecerão aqui.';
  }

  function populateCities() {
    $('#city').insertAdjacentHTML('beforeend', reference.cities.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')).map(item => `<option value="${esc(item.ibge)}">${esc(item.name)}</option>`).join(''));
    $('#component').value = 'C1: Vias Seguras';
  }
  function setStep(index) {
    step = Math.max(0, Math.min(3, index));
    $$('.form-panel').forEach(el => el.classList.toggle('active', Number(el.dataset.panel) === step));
    $$('.progress-step').forEach(el => { const n = Number(el.dataset.step); el.classList.toggle('active', n === step); el.classList.toggle('done', n < step); });
    $('#previousStep').disabled = step === 0;
    $('#nextStep').classList.toggle('hidden', step === 3);
    $('#submitForm').classList.toggle('hidden', step !== 3);
    if (step === 2) setTimeout(initMap, 80);
    if (step === 3) renderReview();
    saveDraft();
  }
  function validateStep(index) {
    if (index === 0) {
      const number = $('#sourceSearch').value.trim().toUpperCase();
      if (number && !/^SRV[0-9]+$/.test(number)) { toast('Use SRV seguido de números ou deixe o campo em branco.'); $('#sourceSearch').focus(); return false; }
      if (number && records.some(record => record.id !== editingRecordId && record.sourceNumber?.toUpperCase() === number)) { toast('Este protocolo SRV já está vinculado a uma manifestação nesta prévia.'); $('#sourceSearch').focus(); return false; }
      return true;
    }
    const panel = $(`.form-panel[data-panel="${index}"]`);
    for (const input of panel.querySelectorAll('input, select, textarea')) if (input.value && !input.checkValidity()) { input.reportValidity(); input.focus(); return false; }
    if (index === 2) {
      for (const [id, min, max] of [['latitude', -25.5, -19.5], ['longitude', -53.5, -44]]) {
        const input = $(`#${id}`), value = input.value.trim();
        if (value && (Number(value) < min || Number(value) > max)) { toast('Informe um ponto no Estado de São Paulo.'); input.focus(); return false; }
      }
    }
    return true;
  }
  function collectFields() { return Object.fromEntries(fieldIds.map(id => [id, $(`#${id}`).value.trim()])); }
  function saveDraft() { try { localStorage.setItem(DRAFT_KEY, JSON.stringify({ sourceNumber: $('#sourceSearch').value.trim().toUpperCase(), fields: collectFields(), extraAnswers: window.FormEditor.collect(), reportAnswers: window.PreliminaryReport.collect(), documents: $$('[data-doc]:checked').map(el => el.dataset.doc), documentFiles, step })); } catch (_) { /* Continue without draft. */ } }
  function restoreDraft() { try { const draft = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null'); if (!draft) return; for (const [id, value] of Object.entries(draft.fields || {})) { const el = $(`#${id}`); if (el) el.value = value; } if (draft.sourceNumber) $('#sourceSearch').value = draft.sourceNumber; for (const doc of draft.documents || []) { const el = $$('[data-doc]').find(x => x.dataset.doc === doc); if (el) el.checked = true; } restoreDocumentFiles(draft.documentFiles); window.FormEditor.restore(draft.extraAnswers); window.PreliminaryReport.restore(draft.reportAnswers); setStep(draft.step || 0); } catch (_) { /* Ignore invalid draft. */ } }
  function clearForm() { $('#proposalForm').reset(); window.PreliminaryReport.restore(); restoreDocumentFiles(); $('#sourceSearch').value = ''; if (map) map.clearPoint(); $('#component').value = 'C1: Vias Seguras'; editingRecordId = null; updateEditNotice(); setStep(0); localStorage.removeItem(DRAFT_KEY); toast('Formulário limpo.'); }
  function updateEditNotice() {
    const record = records.find(item => item.id === editingRecordId);
    $('#editNotice').classList.toggle('hidden', !record);
    $('#editNotice').innerHTML = record ? `<strong>Atualizando ${esc(record.id)} · ${esc(record.city)}</strong><p>Revise os dados solicitados pela equipe e envie a versão atualizada.</p>` : '';
    $('#formView .page-intro h2').textContent = record ? 'Atualizar manifestação de interesse' : 'Enviar proposta ao PRaVida';
    $('#submitForm').textContent = record ? 'Enviar atualização' : 'Enviar proposta';
  }
  function renderReview() { $('#reviewBox').innerHTML = `<strong>Resumo do envio</strong><br>Protocolo SRV de origem: ${esc($('#sourceSearch').value.trim().toUpperCase() || '—')}<br>Município: ${esc(cityByIbge.get($('#city').value)?.name || '—')}<br>Etapa: Manifestação de interesse · C1: Vias Seguras<br>Local: ${esc($('#interventionAddress').value || '—')}<br>Coordenadas: ${esc($('#latitude').value || '—')}, ${esc($('#longitude').value || '—')}`; }
  function nextId() { const year = new Date().getFullYear(); const largest = records.reduce((max, r) => { const match = String(r.id).match(/^PRV-(\d{4})-(\d+)$/); return match && !publishedRecordIds.has(r.id) && Number(match[1]) === year ? Math.max(max, Number(match[2])) : max; }, 0); return `PRV-${year}-${String(largest + 1).padStart(4, '0')}`; }
  async function submit(event) {
    event.preventDefault();
    for (let i = 0; i < 3; i++) if (!validateStep(i)) { setStep(i); return; }
    const submittedAt = dateTime(), existing = records.find(item => item.id === editingRecordId), id = existing?.id || nextId();
    const fields = collectFields(), extraAnswers = window.FormEditor.collect(), reportAnswers = window.PreliminaryReport.collect();
    const municipality = cityByIbge.get(fields.city), sourceNumber = $('#sourceSearch').value.trim().toUpperCase();
    const selectedDocumentFiles = Object.fromEntries(Object.entries(documentFiles).filter(([, names]) => names.length));
    const additionalFiles = [...$('#attachments').files].map(file => file.name);
    const savedAdditionalFiles = additionalFiles.length ? additionalFiles : (existing?.additionalFiles || []);
    const files = [...Object.values(selectedDocumentFiles).flat(), ...savedAdditionalFiles];
    const inputGroups = $$('.doc-item').map(item => ({ name: item.querySelector('[data-doc]').dataset.doc, files: [...item.querySelector('input[type=file]').files] }));
    inputGroups.push({ name: 'Arquivos adicionais', files: [...$('#attachments').files] });
    $('#submitForm').disabled = true;
    try { await window.PravidaDocumentStore.save(id, inputGroups); }
    catch (_) { toast('Não foi possível guardar os arquivos neste navegador. Revise o espaço disponível e tente novamente.'); $('#submitForm').disabled = false; return; }
    $('#submitForm').disabled = false;
    const record = { ...existing, id, sourceNumber, ibge: fields.city, city: municipality?.name || 'Não informado', component: 'C1: Vias Seguras', stage: 'Manifestação de interesse', status: existing ? 'Em análise' : 'Recebido', submittedAt: existing?.submittedAt || submittedAt, updatedAt: existing ? submittedAt : undefined, review: null, fields, extraAnswers, reportAnswers, formSnapshot: [...window.FormEditor.snapshot(fields, extraAnswers), ...window.PreliminaryReport.snapshot(reportAnswers)], documents: $$('[data-doc]:checked').map(el => el.dataset.doc), documentFiles: selectedDocumentFiles, additionalFiles: savedAdditionalFiles, files: files.length ? files : (existing?.files || []), history: [...(existing?.history || []), { date: submittedAt, title: existing ? 'Cadastro e proposta atualizados pelo município' : 'Manifestação enviada pelo município', note: existing ? 'Versão atualizada após solicitação de ajustes.' : (sourceNumber ? 'Número SRV informado: ' + sourceNumber : 'Número SRV não informado'), public: Boolean(existing) }] };
    if (existing) Object.assign(existing, record); else records.unshift(record);
    municipalRecordId = id; saveRecords();
    $('#proposalForm').reset(); window.PreliminaryReport.restore(); restoreDocumentFiles(); if (map) map.clearPoint(); $('#component').value = 'C1: Vias Seguras'; editingRecordId = null; updateEditNotice(); setStep(0); localStorage.removeItem(DRAFT_KEY);
    $('#receiptNumbers').innerHTML = `<div><small>Protocolo de origem · SRV</small><strong>${esc(record.sourceNumber || 'Não informado')}</strong></div><div><small>Registro PRaVida</small><strong>${esc(id)}</strong></div><div><small>Município</small><strong>${esc(record.city)}</strong></div>`;
    $('#receiptView h2').textContent = existing ? 'Recebemos a atualização do município.' : 'Recebemos o formulário do município.';
    showView('receipt'); toast(existing ? `${id} atualizado com sucesso.` : `${id} enviado com sucesso.`);
  }

  function initMap() {
    if (!map) {
      map = new window.StreetMap($('#map'), {
        cityIbge: $('#city').value,
        onSelect: ({ lat, lng }) => setPoint(lat, lng),
      });
    }
    map.resize();
    if ($('#city').value) map.focusCity($('#city').value);
    const lat = Number($('#latitude').value), lng = Number($('#longitude').value);
    if ($('#latitude').value && $('#longitude').value) map.setPoint(lat, lng);
  }
  function setPoint(lat, lng, updateInputs = true) {
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -25.5 || lat > -19.5 || lng < -53.5 || lng > -44) { toast('Selecione um ponto no Estado de São Paulo.'); return; }
    if (updateInputs) { $('#latitude').value = lat.toFixed(6); $('#longitude').value = lng.toFixed(6); }
    map?.setPoint(lat, lng);
    saveDraft();
  }

  function info(label, value, full = false) { return `<div class="info-item${full ? ' full' : ''}"><small>${esc(label)}</small><strong>${esc(value || 'Não informado')}</strong></div>`; }
  function reviewableInfo(item, full = false, instruction = '') {
    return `<div class="info-item reviewable-info${full ? ' full' : ''}" data-review-field="${esc(item.id)}" data-review-label="${esc(item.label)}"><small>${esc(item.label)}</small><strong>${esc(item.value || 'Não informado')}</strong><button type="button" class="review-add" aria-expanded="${instruction ? 'true' : 'false'}">${instruction ? 'Editar ajuste' : 'Adicionar ajuste'}</button><label class="review-note${instruction ? '' : ' hidden'}">O que o município deve alterar?<textarea rows="2" placeholder="Descreva o ajuste solicitado neste campo">${esc(instruction)}</textarea></label></div>`;
  }
  function renderReportSections(record, renderItem = item => info(item.label, item.value, String(item.value).length > 80), openFields = new Set()) {
    const sections = new Map();
    for (const item of window.PreliminaryReport.display(record.reportAnswers || {}, record.formSnapshot || [])) {
      if (!sections.has(item.reportSection)) sections.set(item.reportSection, []);
      sections.get(item.reportSection).push(item);
    }
    return `<article class="card detail-section report-card"><h3>Relatório preliminar da proposta</h3>${[...sections].map(([title, items]) => {
      const content = `<div class="info-grid">${items.map(renderItem).join('')}</div>`;
      if (/^5\.[1-6]\b/.test(title)) {
        const filled = items.filter(item => item.value !== 'Não informado').length;
        const attention = items.some(item => openFields.has(item.id));
        return `<details class="municipal-report-group checklist-group"${attention ? ' open' : ''}><summary><span>${esc(window.PreliminaryReport.sectionTitle(title))}</span><small>${attention ? 'Ajuste solicitado · ' : ''}${filled} de ${items.length} preenchidos</small></summary>${content}</details>`;
      }
      return `<section class="municipal-report-group"><h4>${esc(window.PreliminaryReport.sectionTitle(title))}</h4>${content}</section>`;
    }).join('')}</article>`;
  }
  function municipalEditControl(item, record) {
    const id = item.id, label = esc(item.label), report = record.reportAnswers || {};
    const option = (value, selected) => `<option value="${esc(value)}"${String(value) === String(selected) ? ' selected' : ''}>${esc(value || 'Não informado')}</option>`;
    if (id === 'sourceNumber') return `<input data-correction-value type="text" value="${esc(record.sourceNumber || '')}" aria-label="${label}" pattern="SRV[0-9]+" required>`;
    if (id === 'city') return `<select data-correction-value aria-label="${label}" required>${reference.cities.map(city => `<option value="${esc(city.ibge)}"${city.ibge === record.ibge ? ' selected' : ''}>${esc(city.name)}</option>`).join('')}</select>`;
    if (id === 'latitude' || id === 'longitude') return `<input data-correction-value type="number" step="any" ${id === 'latitude' ? 'min="-25.5" max="-19.5"' : 'min="-53.5" max="-44"'} value="${esc(record.fields?.[id] || '')}" aria-label="${label}" required>`;
    if (id === 'documents') return `<div class="municipal-document-options" data-correction-value>${[DOCUMENT_FIELDS[1].label, DOCUMENT_FIELDS[2].label].map(name => `<label><input data-correction-doc type="checkbox" value="${esc(name)}"${(record.documents || []).includes(name) ? ' checked' : ''}> ${esc(name)}</label>`).join('')}</div>`;
    if (id.startsWith('document-') || id === 'additionalFiles' || item.kind === 'file') {
      const stored = id === 'document-office' ? record.documentFiles?.[DOCUMENT_FIELDS[1].label] : id === 'document-geo' ? record.documentFiles?.[DOCUMENT_FIELDS[2].label] : id === 'additionalFiles' ? record.additionalFiles : report[id];
      const names = Array.isArray(stored) ? stored : stored ? [String(stored)] : [];
      const accept = id === 'document-geo' ? '.kmz,.kml' : id === 'document-office' ? '.pdf' : '.pdf,.png,.jpg,.jpeg,.webp,.kmz,.kml,.docx,.xlsx';
      const photo = item.kind === 'file' && item.label.startsWith('Fotografias');
      return `<div class="municipal-edit-controls"><small>Arquivos atuais: ${esc(names.join(', ') || 'Nenhum')}</small><input data-correction-value type="file" multiple accept="${accept}" aria-label="Novo arquivo para ${label}">${photo ? `<input data-correction-date type="date" value="${esc(report[`${id}_date`] || '')}" aria-label="Nova data: ${label}"><input data-correction-caption type="text" value="${esc(report[`${id}_caption`] || '')}" aria-label="Nova legenda: ${label}">` : ''}</div>`;
    }
    if (item.kind === 'checklist') return `<div class="municipal-edit-controls"><select data-correction-value aria-label="Situação: ${label}">${['', 'Existe', 'Proposta'].map(value => option(value, report[id])).join('')}</select><input data-correction-quantity type="text" value="${esc(report[`${id}_quantity`] || '')}" placeholder="Qtd./extensão" aria-label="Quantidade ou extensão: ${label}"><input data-correction-note type="text" value="${esc(report[`${id}_note`] || '')}" placeholder="Observação" aria-label="Observação: ${label}"></div>`;
    if (item.kind === 'confirm') return `<label class="municipal-check-option"><input data-correction-value type="checkbox"${report[id] ? ' checked' : ''}> Confirmo esta informação</label>`;
    if (item.kind === 'choice') return `<select data-correction-value aria-label="${label}">${['', 'Sim', 'Não'].map(value => option(value, report[id])).join('')}</select>`;
    const original = document.getElementById(id);
    const current = id.startsWith('report_') ? report[id] || '' : fieldIds.includes(id) ? record.fields?.[id] || '' : record.extraAnswers?.[id] || '';
    if (original?.tagName === 'SELECT') return `<select data-correction-value aria-label="${label}">${[...original.options].map(entry => `<option value="${esc(entry.value)}"${entry.value === String(current) ? ' selected' : ''}>${esc(entry.textContent)}</option>`).join('')}</select>`;
    if (original?.tagName === 'TEXTAREA' || item.kind === 'textarea' || String(current).length > 160) return `<textarea data-correction-value rows="4" aria-label="${label}" required>${esc(current)}</textarea>`;
    return `<input data-correction-value type="${original?.type === 'email' || original?.type === 'number' || original?.type === 'tel' ? original.type : 'text'}" value="${esc(current)}" aria-label="${label}" required>`;
  }
  function municipalAnswer(item, correction, editing, change, record) {
    const full = String(item.value || '').length > 80 || item.id === 'justification';
    if (!correction && change) return `<div class="info-item municipal-updated${full ? ' full' : ''}"><small>${esc(item.label)} <span class="updated-tag">Atualizado nesta versão</span></small><strong>${esc(item.value || 'Não informado')}</strong><p>Valor anterior: ${esc(change.oldValue || 'Não informado')}</p></div>`;
    if (!correction) return info(item.label, item.value, full);
    const label = esc(item.label), instruction = esc(correction.instruction);
    const input = editing ? municipalEditControl(item, record) : `<strong>${esc(item.value || 'Não informado')}</strong>`;
    return `<div class="info-item municipal-correction${full ? ' full' : ''}"${editing ? ` data-correction-field="${esc(item.id)}" data-correction-label="${label}"` : ''}><small>${label} <span class="correction-tag">Ajuste solicitado</span></small>${input}<p>${instruction}</p></div>`;
  }
  function renderMunicipal() {
    const record = records.find(item => item.id === municipalRecordId);
    if (!record) { municipalMap?.destroy(); municipalMap = null; $('#municipalContent').innerHTML = '<div class="card detail-section">Informe o número SRV completo para consultar a manifestação nesta prévia.</div>'; return; }
    const fields = record.fields || {};
    const latestPending = [...(record.history || [])].reverse().find(item => item.title === 'Pendência');
    const request = record.status === 'Pendência' && latestPending?.public ? latestPending : null;
    const corrections = new Map((request?.corrections || []).map(item => [item.fieldId, item]));
    const recentChanges = new Map((request ? [] : record.lastMunicipalChanges || []).map(item => [item.fieldId, item]));
    const editing = Boolean(request && corrections.size && municipalEditRecordId === record.id);
    const sectionNames = { '1': 'Dados cadastrais', contacts: 'Contato dos responsáveis', '2': 'Informações da implantação e localização', '3': 'Observações' };
    const previousAnswers = new Map((record.formSnapshot || []).map(item => [item.id, item]));
    let answers = window.FormEditor.snapshot(fields, record.extraAnswers || {}).map(item => {
      const hasCurrentValue = Object.prototype.hasOwnProperty.call(fields, item.id) || Object.prototype.hasOwnProperty.call(record.extraAnswers || {}, item.id);
      return { ...item, value: hasCurrentValue ? item.value : previousAnswers.get(item.id)?.value || item.value };
    });
    for (const fieldId of corrections.keys()) {
      if (fieldId.startsWith('report_') || fieldId.startsWith('document') || ['additionalFiles', 'latitude', 'longitude', 'sourceNumber', 'city'].includes(fieldId) || answers.some(item => item.id === fieldId)) continue;
      const previous = previousAnswers.get(fieldId);
      const input = document.getElementById(fieldId);
      answers.push({ id: fieldId, section: previous?.section || (input?.closest('.supplementary-card') ? 'contacts' : input?.closest('.form-panel')?.dataset.panel || '1'), label: previous?.label || document.querySelector(`label[for="${fieldId}"]`)?.textContent.replace('*', '').trim() || fieldId, value: fields[fieldId] || record.extraAnswers?.[fieldId] || '' });
    }
    const cards = Object.entries(sectionNames).map(([section, title]) => {
      const items = answers.filter(item => item.section === section && !['city', 'latitude', 'longitude'].includes(item.id));
      return items.length ? `<article class="card detail-section"><h3>${title}</h3><div class="info-grid">${items.map(item => municipalAnswer(item, corrections.get(item.id), editing, recentChanges.get(item.id), record)).join('')}</div></article>` : '';
    }).join('');
    const reportCard = renderReportSections(record, item => municipalAnswer(item, corrections.get(item.id), editing, recentChanges.get(item.id), record), new Set(corrections.keys()));
    const allAnswers = [...answers, ...window.PreliminaryReport.display(record.reportAnswers || {}, record.formSnapshot || [])];
    const correctionList = corrections.size ? `<ul class="municipal-correction-list">${[...corrections.values()].map(item => `<li>${esc(item.label || document.querySelector(`label[for="${item.fieldId}"]`)?.textContent.replace('*', '').trim() || item.fieldId)}: ${esc(item.instruction)}</li>`).join('')}</ul>` : '';
    const correctionActions = editing
      ? '<button type="button" class="button primary" id="sendMunicipalCorrection">Enviar atualização</button><button type="button" class="button secondary" id="cancelMunicipalCorrection">Cancelar</button>'
      : corrections.size ? '<button type="button" class="button primary" id="correctMunicipal">Editar campos destacados na ficha</button>' : '';
    $('#municipalContent').innerHTML = `<div class="municipal-head"><div><span class="eyebrow blue-text">PROTOCOLO SRV · ${esc(record.sourceNumber || 'Não informado')}</span><h2>${esc(record.city)}</h2><p>Registro ${esc(record.id)} · Manifestação de interesse · enviada em ${niceDate(record.submittedAt)}${record.updatedAt ? ` · atualizada em ${niceDate(record.updatedAt)}` : ''}${record.demo ? ' · Protocolo fictício de demonstração' : ''}</p></div>${statusTag(record.status)}</div>${request ? `<div class="municipal-request"><h3>Alterações solicitadas pela equipe</h3><p>${esc(request.note)}</p>${correctionList}<small>Solicitado em ${niceDate(request.date)}</small><div class="municipal-correction-actions">${correctionActions}</div></div>` : ''}<div class="municipal-columns"><div><article class="card detail-section"><h3>Identificação</h3><div class="info-grid">${info('Protocolo PRaVida', record.id)}${municipalAnswer({ id: 'sourceNumber', label: 'Número SRV informado', value: record.sourceNumber }, corrections.get('sourceNumber'), editing, recentChanges.get('sourceNumber'), record)}${municipalAnswer({ id: 'city', label: 'Município', value: record.city }, corrections.get('city'), editing, recentChanges.get('city'), record)}${info('Código IBGE', record.ibge)}</div></article>${cards}${reportCard}</div><div><article class="card detail-section"><h3>Localização informada</h3><div id="municipalMap" class="municipal-map" role="application" aria-label="Local da intervenção informada"></div><div class="info-grid">${municipalAnswer({ id: 'latitude', label: 'Latitude', value: fields.latitude }, corrections.get('latitude'), editing, recentChanges.get('latitude'), record)}${municipalAnswer({ id: 'longitude', label: 'Longitude', value: fields.longitude }, corrections.get('longitude'), editing, recentChanges.get('longitude'), record)}</div></article><article class="card detail-section"><h3>Documentos informados</h3><div class="info-grid">${DOCUMENT_FIELDS.map(item => municipalAnswer({ id: item.id, label: item.label, value: item.value(record) }, corrections.get(item.id), editing, recentChanges.get(item.id), record)).join('')}</div></article></div></div>`;
    const municipalColumns = $('#municipalContent .municipal-columns');
    const municipalSide = municipalColumns.lastElementChild;
    const municipalTop = document.createElement('div');
    municipalTop.className = 'record-top-panels';
    municipalTop.append(...municipalSide.querySelectorAll(':scope > article'));
    const publicHistory = [...(record.history || [])].filter(item => item.public || item.title === 'Manifestação enviada pelo município').sort((a, b) => b.date.localeCompare(a.date));
    const municipalHistory = document.createElement('article');
    municipalHistory.className = 'card detail-section record-history';
    municipalHistory.innerHTML = `<h3>Histórico do protocolo</h3><div class="timeline-list">${publicHistory.map(item => `<div class="timeline-item"><strong>${esc(item.title)}</strong><small>${niceDate(item.date)}</small><p>${esc(item.note)}</p></div>`).join('') || '<p>Nenhuma atualização registrada.</p>'}</div>`;
    municipalTop.append(municipalHistory);
    municipalSide.remove();
    $('#municipalContent .municipal-head').after(municipalTop);
    const municipalAnswers = municipalColumns.firstElementChild;
    const identificationCard = municipalAnswers.firstElementChild;
    const municipalReport = municipalAnswers.querySelector(':scope > .report-card');
    municipalColumns.before(identificationCard);
    municipalColumns.after(municipalReport);
    $('#correctMunicipal')?.addEventListener('click', () => {
      if (!corrections.size) return;
      municipalEditRecordId = record.id;
      renderMunicipal();
      $('#municipalContent [data-correction-value]')?.focus();
    });
    $('#cancelMunicipalCorrection')?.addEventListener('click', () => { municipalEditRecordId = null; renderMunicipal(); });
    $('#sendMunicipalCorrection')?.addEventListener('click', async () => {
      const wrappers = $$('#municipalContent [data-correction-field]');
      const changed = [];
      const fileGroups = {};
      const updates = [];
      for (const wrapper of wrappers) {
        const fieldId = wrapper.dataset.correctionField;
        const label = wrapper.dataset.correctionLabel;
        const control = wrapper.querySelector('[data-correction-value]');
        const answer = allAnswers.find(item => item.id === fieldId);
        const oldValue = String(fieldId === 'sourceNumber' ? record.sourceNumber : fieldId === 'city' ? record.city : answer?.value ?? (DOCUMENT_FIELDS.find(item => item.id === fieldId)?.value(record) || ''));
        if (control?.checkValidity && control.type !== 'file' && !control.checkValidity()) { control.reportValidity(); control.focus(); return; }
        let value = control?.type === 'checkbox' ? control.checked : control?.type === 'file' ? [...control.files].map(file => file.name) : control?.value?.trim() ?? '';
        let nextValue = value;
        let display = Array.isArray(value) ? value.join(', ') : String(value ?? '');
        if (fieldId === 'documents') {
          nextValue = [...wrapper.querySelectorAll('[data-correction-doc]:checked')].map(input => input.value);
          display = nextValue.join(', ') || 'Nenhum';
        } else if (fieldId === 'city') {
          display = cityByIbge.get(value)?.name || '';
          if (!display) { toast('Selecione um município válido.'); control.focus(); return; }
        } else if (fieldId === 'sourceNumber') {
          nextValue = String(value || '').toUpperCase();
          display = nextValue;
          if (!/^SRV[0-9]+$/.test(nextValue) || records.some(item => item.id !== record.id && item.sourceNumber === nextValue)) { toast('Informe um SRV válido e ainda não vinculado.'); control.focus(); return; }
        } else if (fieldId === 'latitude' || fieldId === 'longitude') {
          const number = Number(value);
          if (value === '' || !Number.isFinite(number) || (fieldId === 'latitude' && (number < -25.5 || number > -19.5)) || (fieldId === 'longitude' && (number < -53.5 || number > -44))) { toast('Informe uma coordenada válida.'); control.focus(); return; }
        } else if (control?.type === 'file') {
          if (!value.length) { toast(`Selecione um novo arquivo para ${label}.`); control.focus(); return; }
          if (fieldId === 'document-office') fileGroups[DOCUMENT_FIELDS[1].label] = { name: DOCUMENT_FIELDS[1].label, files: [...control.files] };
          if (fieldId === 'document-geo') fileGroups[DOCUMENT_FIELDS[2].label] = { name: DOCUMENT_FIELDS[2].label, files: [...control.files] };
          if (fieldId === 'additionalFiles') fileGroups['Arquivos adicionais'] = { name: 'Arquivos adicionais', files: [...control.files] };
          if (fieldId.startsWith('report_')) {
            nextValue = { names: value, date: wrapper.querySelector('[data-correction-date]')?.value || '', caption: wrapper.querySelector('[data-correction-caption]')?.value.trim() || '' };
            display = [value.join(', '), nextValue.date && `Data: ${nextValue.date}`, nextValue.caption && `Legenda: ${nextValue.caption}`].filter(Boolean).join(' · ');
          }
        } else if (answer?.kind === 'checklist') {
          nextValue = { status: value, quantity: wrapper.querySelector('[data-correction-quantity]')?.value.trim() || '', note: wrapper.querySelector('[data-correction-note]')?.value.trim() || '' };
          display = [nextValue.status, nextValue.quantity && `Qtd./extensão: ${nextValue.quantity}`, nextValue.note && `Observação: ${nextValue.note}`].filter(Boolean).join(' · ');
        } else if (answer?.kind === 'confirm') display = value ? 'Confirmado' : 'Não confirmado';
        if ((control?.type !== 'file' && display === oldValue) || (fieldId === 'documents' && display === DOCUMENT_FIELDS[0].value(record))) { toast(`Atualize o campo “${label}” antes de enviar.`); control?.focus(); return; }
        updates.push({ fieldId, value: nextValue, answer });
        changed.push({ fieldId, label, oldValue, value: display });
      }
      if (!changed.length) { toast('Nenhum ajuste foi preenchido.'); return; }
      try { if (Object.keys(fileGroups).length) await window.PravidaDocumentStore.save(record.id, Object.values(fileGroups)); }
      catch (_) { toast('Não foi possível guardar os arquivos neste navegador. Tente novamente.'); return; }
      for (const update of updates) {
        const { fieldId, value, answer } = update;
        if (fieldId === 'sourceNumber') record.sourceNumber = value;
        else if (fieldId === 'city') { record.ibge = value; record.city = cityByIbge.get(value).name; record.fields.city = value; }
        else if (fieldId === 'documents') record.documents = value;
        else if (fieldId === 'document-office' || fieldId === 'document-geo') (record.documentFiles ||= {})[DOCUMENT_FIELDS[fieldId === 'document-office' ? 1 : 2].label] = value;
        else if (fieldId === 'additionalFiles') record.additionalFiles = value;
        else if (fieldId.startsWith('report_')) {
          const report = (record.reportAnswers ||= {});
          if (answer?.kind === 'checklist') { report[fieldId] = value.status; report[`${fieldId}_quantity`] = value.quantity; report[`${fieldId}_note`] = value.note; }
          else if (answer?.kind === 'file') { report[fieldId] = value.names; report[`${fieldId}_date`] = value.date; report[`${fieldId}_caption`] = value.caption; }
          else report[fieldId] = value;
        } else if (fieldIds.includes(fieldId)) record.fields[fieldId] = value;
        else (record.extraAnswers ||= {})[fieldId] = value;
      }
      record.files = [...Object.values(record.documentFiles || {}).flat(), ...(record.additionalFiles || [])];
      record.formSnapshot = [...window.FormEditor.snapshot(record.fields, record.extraAnswers || {}), ...window.PreliminaryReport.snapshot(record.reportAnswers || {})];
      record.lastMunicipalChanges = changed;
      record.updatedAt = dateTime();
      record.review = null;
      record.status = 'Em análise';
      record.history = record.history || [];
      record.history.push({ date: record.updatedAt, title: 'Informações atualizadas pelo município', note: `Campos atualizados: ${changed.map(item => item.label).join(', ')}.`, public: true });
      municipalEditRecordId = null;
      saveRecords();
      renderMunicipal();
      toast('Atualização enviada para análise no mesmo protocolo.');
    });
    municipalMap?.destroy(); municipalMap = null;
    setTimeout(() => {
      if (!$('#municipalView').classList.contains('active') || !$('#municipalMap')) return;
      municipalMap = new window.StreetMap($('#municipalMap'), { readOnly: true, cityIbge: record.ibge, lat: fields.latitude || '', lng: fields.longitude || '', focusPoint: true });
      if (fields.latitude && fields.longitude) municipalMap.setPoint(Number(fields.latitude), Number(fields.longitude));
    }, 80);
  }
  function showDetail(id) {
    const r = records.find(item => item.id === id); if (!r) return;
    $('#detailContent').classList.remove('detail-reviewing');
    if (detailMap) { detailMap.destroy(); detailMap = null; }
    const f = r.fields || {};
    const history = [...(r.history || [])].sort((a, b) => b.date.localeCompare(a.date));
    const reviewNotes = new Map((r.review?.corrections || []).map(item => [item.fieldId, item.instruction]));
    const hasSnapshot = Array.isArray(r.formSnapshot) && r.formSnapshot.length > 0;
    const sectionTitles = [['1', 'Dados cadastrais enviados'], ['contacts', 'Contato dos responsáveis'], ['2', 'Informações da implantação e localização'], ['3', 'Observações do envio']];
    const currentAnswers = window.FormEditor.snapshot(f, r.extraAnswers || {});
    const formAnswersCards = hasSnapshot ? sectionTitles.map(([section, title]) => {
      const answers = currentAnswers.filter(item => item.section === section);
      return answers.length ? `<article class="card detail-section"><h3>${title}</h3><div class="info-grid">${answers.map(item => reviewableInfo(item, ['textarea', 'justification', 'objectives', 'currentSituation', 'submissionNotes'].includes(item.id) || String(item.value).length > 80, reviewNotes.get(item.id))).join('')}</div></article>` : '';
    }).join('') : '';
    const reportCard = renderReportSections(r, item => reviewableInfo(item, String(item.value).length > 80, reviewNotes.get(item.id)), new Set(reviewNotes.keys()));
    const extraQuestions = (r.formSnapshot || []).filter(item => item.id.startsWith('custom_') && item.value);
    const extraCard = !hasSnapshot && extraQuestions.length ? `<article class="card detail-section"><h3>Perguntas adicionais do formulário</h3><div class="info-grid">${extraQuestions.map(item => info(item.label, item.value, true)).join('')}</div></article>` : '';
    $('#detailContent').innerHTML = `<div class="detail-head"><div><span class="eyebrow blue-text">PROTOCOLO SRV · ${esc(r.sourceNumber || 'Não informado')}</span><h2>${esc(r.city)}</h2><p>Registro ${esc(r.id)} · ${esc(r.component)} · enviado em ${niceDate(r.submittedAt)}${r.demo ? ' · Protocolo fictício de demonstração' : ''}</p></div><div class="detail-head-actions">${statusTag(r.status)}<button type="button" class="button primary" id="startAnalysis">Analisar</button><button type="button" class="button secondary" id="previewMunicipal"><span class="material-icons">visibility</span> Ver como município</button><button type="button" class="button secondary" id="printDetail"><span class="material-icons">picture_as_pdf</span> Gerar PDF da ficha</button></div></div><div class="detail-grid"><div><article class="card detail-section"><h3>Identificação da manifestação</h3><div class="info-grid">${info('Protocolo PRaVida', r.id)}${reviewableInfo({ id: 'sourceNumber', label: 'Número SRV informado', value: r.sourceNumber }, false, reviewNotes.get('sourceNumber'))}${reviewableInfo({ id: 'city', label: 'Município', value: r.city }, false, reviewNotes.get('city'))}${info('Código IBGE', r.ibge)}${info('Etapa', r.stage || 'Manifestação de interesse')}</div></article>${formAnswersCards}${reportCard}<article class="card detail-section${hasSnapshot ? ' hidden' : ''}"><h3>Dados cadastrais</h3><div class="info-grid">${info('Município', r.city)}${info('CNPJ', f.cnpj)}${info('E-mail institucional', f.institutionEmail)}${info('Telefone', f.phone)}${info('Endereço da prefeitura', f.address)}${info('Bairro / CEP', [f.district, f.zip].filter(Boolean).join(' / '))}${info('Prefeito(a)', f.mayor)}${info('Contato do(a) prefeito(a)', [f.mayorEmail, f.mayorPhone].filter(Boolean).join(' · '))}${info('Gestor(a) da proposta', f.manager)}${info('Telefone do(a) gestor(a)', f.managerPhone)}${info('Cargo do(a) gestor(a)', f.managerRole)}${info('E-mail do(a) gestor(a)', f.managerEmail)}${info('Suplente', f.alternate)}${info('Cargo e contato do(a) suplente', [f.alternateRole, f.alternateEmail, f.alternatePhone].filter(Boolean).join(' · '))}${info('Responsável técnico(a) / ponto focal', f.technicalLead)}${info('Cargo e contato técnico', [f.technicalRole, f.technicalEmail, f.technicalPhone].filter(Boolean).join(' · '))}${info('CAU/CREA', f.professionalRegistration)}${info('Responsável financeiro(a)', f.financialLead)}${info('Cargo e contato financeiro', [f.financialRole, f.financialEmail, f.financialPhone].filter(Boolean).join(' · '))}</div></article><article class="card detail-section${hasSnapshot ? ' hidden' : ''}"><h3>Proposta e intervenção</h3><div class="info-grid">${info('Tipo de intervenção', f.interventionType)}${info('Escala', f.scale)}${info('Endereço ou vias', f.interventionAddress, true)}${info('Ponto de referência', f.reference, true)}${info('Justificativa', f.justification, true)}${info('Objetivos', f.objectives, true)}${info('Situação atual', f.currentSituation, true)}${info('Observações do envio', f.submissionNotes, true)}</div></article>${extraCard}</div><div><article class="card detail-section"><h3>Localização da intervenção</h3><div id="detailMap" class="detail-map"></div><div class="info-grid">${reviewableInfo({ id: 'latitude', label: 'Latitude', value: f.latitude }, false, reviewNotes.get('latitude'))}${reviewableInfo({ id: 'longitude', label: 'Longitude', value: f.longitude }, false, reviewNotes.get('longitude'))}</div></article><article class="card detail-section"><h3>Documentos informados</h3><div class="info-grid">${DOCUMENT_FIELDS.map(item => reviewableInfo({ id: item.id, label: item.label, value: item.value(r) }, true, reviewNotes.get(item.id))).join('')}</div><p style="font-size:11px;color:#94a3b8;margin:17px 0 0">Arquivos novos desta etapa ficam somente neste navegador para análise.</p></article><article class="card detail-section detail-actions"><h3>Andamento interno</h3><div class="field"><label for="detailStatus">Situação atual</label><select id="detailStatus">${STATUSES.map(s => `<option${s === r.status ? ' selected' : ''}>${esc(s)}</option>`).join('')}</select></div><div class="field"><label for="detailNote">Nota da equipe</label><textarea id="detailNote" placeholder="Registre análise, pendência ou decisão"></textarea></div><label class="share-note"><input type="checkbox" id="shareNote" ${r.status === 'Pendência' ? 'checked' : ''}> Mostrar esta nota ao município</label><button type="button" class="button primary" id="saveStatus">Salvar andamento</button></article><article class="card detail-section"><h3>Histórico de acompanhamento</h3><div class="timeline-list">${history.map(item => `<div class="timeline-item"><strong>${esc(item.title)}</strong><small>${niceDate(item.date)}</small><p>${esc(item.note)}</p></div>`).join('')}</div></article></div></div>`;
    const detailGrid = $('#detailContent .detail-grid');
    const detailSide = detailGrid.lastElementChild;
    const detailTop = document.createElement('div');
    detailTop.className = 'record-top-panels';
    const sideCards = [...detailSide.querySelectorAll(':scope > article')];
    detailTop.append(sideCards[0], sideCards[1], sideCards[3]);
    $('#detailContent .detail-head').after(detailTop);
    const statusCard = $('#detailContent .detail-actions');
    statusCard.remove();
    detailSide.remove();
    $('#detailContent').append(statusCard);
    $('#detailContent').insertAdjacentHTML('beforeend', '<div id="analysisContent"></div>');
    const collectCorrections = () => $$('#detailContent [data-review-field]').flatMap(el => {
      const instruction = el.querySelector('textarea')?.value.trim();
      return instruction ? [{ fieldId: el.dataset.reviewField, label: el.dataset.reviewLabel, instruction }] : [];
    });
    window.PravidaAnalysis.render($('#analysisContent'), r, review => {
      review.corrections = collectCorrections();
      r.review = review;
      if (r.status === 'Recebido') r.status = 'Em análise';
      r.history = r.history || [];
      r.history.push({ date: review.updatedAt, title: 'Análise da manifestação registrada', note: window.PravidaAnalysis.summary(r), public: false });
      saveRecords();
      showDetail(r.id);
      $('#startAnalysis').click();
      toast('Análise salva neste navegador.');
    }, review => {
      const corrections = collectCorrections();
      if (!corrections.length) { toast('Escreva ao menos um ajuste em um campo da ficha.'); return; }
      review.corrections = corrections;
      r.review = review;
      r.status = 'Pendência';
      const notes = [review.formNote, review.officeNote, review.geoNote].filter(Boolean);
      const note = [`${corrections.length} ajuste(s) solicitado(s) na ficha.`, ...notes].join('\n');
      r.history = r.history || [];
      r.history.push({ date: dateTime(), title: 'Pendência', note, corrections, public: true });
      saveRecords();
      showDetail(r.id);
      toast('Ajustes solicitados ao município nesta prévia.');
    }, toast);
    $('#startAnalysis').addEventListener('click', () => {
      $('#detailContent').classList.add('detail-reviewing');
      $('#startAnalysis').textContent = 'Análise em andamento';
      if (r.status === 'Recebido') { r.status = 'Em análise'; saveRecords(); $('#detailContent .detail-head .status').outerHTML = statusTag(r.status); $('#detailStatus').value = r.status; }
      $('#detailContent .reviewable-info')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
    $$('#detailContent .review-add').forEach(button => button.addEventListener('click', () => {
      const note = button.nextElementSibling;
      note.classList.toggle('hidden');
      if (note.classList.contains('hidden')) note.querySelector('textarea').value = '';
      button.setAttribute('aria-expanded', String(!note.classList.contains('hidden')));
      button.textContent = note.classList.contains('hidden') ? 'Adicionar ajuste' : 'Editar ajuste';
      if (!note.classList.contains('hidden')) note.querySelector('textarea').focus();
    }));
    $('#printDetail').addEventListener('click', () => window.print());
    $('#previewMunicipal').addEventListener('click', () => { municipalRecordId = r.id; showView('municipal'); });
    $('#detailStatus').addEventListener('change', () => { if ($('#detailStatus').value === 'Pendência') $('#shareNote').checked = true; });
    $('#saveStatus').addEventListener('click', () => {
      const status = $('#detailStatus').value, note = $('#detailNote').value.trim();
      if (status === r.status && !note) { toast('Altere a situação ou registre uma nota.'); return; }
      if (status === 'Pendência') { toast('Adicione um ajuste a um campo e use Solicitar alterações ao município.'); return; }
      if (status === 'Aprovado' && window.PravidaAnalysis.summary(r) !== 'Análise concluída') { toast('Conclua a análise do formulário e dos documentos antes de aprovar.'); return; }
      if (status === 'Pendência' && !note && r.status !== 'Pendência') { toast('Descreva quais ajustes o município deve realizar.'); return; }
      r.status = status; r.history = r.history || []; r.history.push({ date: dateTime(), title: status, note: note || 'Situação atualizada pela equipe', public: Boolean(note && $('#shareNote').checked) }); saveRecords(); showDetail(r.id); toast('Andamento salvo.');
    });
    showView('detail');
    setTimeout(() => {
      const lat = Number(f.latitude), lng = Number(f.longitude);
      const el = $('#detailMap'); if (!el) return;
      detailMap = new window.StreetMap(el, { readOnly: true, cityIbge: r.ibge, focusPoint: true,
        lat: Number.isFinite(lat) && f.latitude !== '' ? lat : '',
        lng: Number.isFinite(lng) && f.longitude !== '' ? lng : '' });
    }, 70);
  }

  function exportCsv() {
    const columns = ['sourceNumber', 'id', 'city', 'ibge', 'component', 'status', 'submittedAt'];
    const quote = value => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const content = '\ufeff' + [columns.join(';'), ...records.map(r => columns.map(key => quote(r[key])).join(';'))].join('\r\n');
    const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a'); link.href = url; link.download = 'pravida_monitoramento.csv'; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  window.PreliminaryReport.init(); initDocumentUploads(); populateCities(); window.FormEditor.init(toast); restoreDraft(); renderOverview();
  $$('.nav-item').forEach(el => el.addEventListener('click', () => showView(el.dataset.view)));
  $$('[data-go]').forEach(el => el.addEventListener('click', () => showView(el.dataset.go)));
  $('#goHome').addEventListener('click', () => showView('home'));
  $('#headerNew').addEventListener('click', () => showView(mode === 'external' ? 'municipalHome' : 'form'));
  $('#headerFicha').addEventListener('click', () => showView('municipal'));
  $('#editorPreview').addEventListener('click', () => showView('form'));
  $('#receiptNew').addEventListener('click', () => showView('form'));
  $('#receiptFicha').addEventListener('click', () => showView('municipal'));
  $('#municipalLookupForm').addEventListener('submit', event => {
    event.preventDefault();
    municipalEditRecordId = null;
    const number = $('#municipalLookup').value.trim().toUpperCase();
    if (!/^SRV[0-9]+$/.test(number) && !/^PRV-\d{4}-\d+$/.test(number)) { toast('Informe o número SRV ou o registro PRV completo.'); return; }
    const record = records.find(item => item.sourceNumber?.toUpperCase() === number || (!item.sourceNumber && item.id === number));
    if (!record) { municipalRecordId = null; renderMunicipal(); toast('Nenhuma manifestação encontrada para este número neste navegador.'); return; }
    municipalRecordId = record.id;
    renderMunicipal();
  });
  $('#collapseButton').addEventListener('click', () => { const collapsed = $('#sidebar').classList.toggle('collapsed'); $('#collapseButton').setAttribute('aria-label', collapsed ? 'Expandir menu' : 'Recolher menu'); $('#collapseButton').title = collapsed ? 'Expandir menu' : 'Recolher menu'; $('#collapseButton .material-icons').textContent = collapsed ? 'menu' : 'menu_open'; });
  $('#city').addEventListener('change', () => { $('#ibge').value = $('#city').value; map?.focusCity($('#city').value); saveDraft(); });
  $$('.progress-step').forEach(el => el.addEventListener('click', () => { const target = Number(el.dataset.step); if (target <= step) setStep(target); else { for (let i = step; i < target; i++) if (!validateStep(i)) { setStep(i); return; } setStep(target); } }));
  $('#nextStep').addEventListener('click', () => { if (validateStep(step)) setStep(step + 1); });
  $('#previousStep').addEventListener('click', () => setStep(step - 1));
  $('#resetForm').addEventListener('click', clearForm);
  $('#proposalForm').addEventListener('input', saveDraft);
  $('#proposalForm').addEventListener('change', saveDraft);
  $('#proposalForm').addEventListener('submit', submit);
  $('#clearPoint').addEventListener('click', () => { $('#latitude').value = ''; $('#longitude').value = ''; if (map) map.clearPoint(); saveDraft(); });
  ['latitude', 'longitude'].forEach(id => $(`#${id}`).addEventListener('change', () => { const lat = Number($('#latitude').value), lng = Number($('#longitude').value); if ($('#latitude').value && $('#longitude').value) { setPoint(lat, lng, false); if (map) map.setPoint(lat, lng); } }));
  $('#monitorSearch').addEventListener('input', renderMonitor); $('#statusFilter').addEventListener('change', renderMonitor);
  $('#overviewMapReset').addEventListener('click', () => {
    overviewMap?.resetRecordsView();
    $('#overviewMapDetails').textContent = 'Selecione um marcador para aproximar a via e abrir o protocolo.';
  });
  $('#sourceLookupForm').addEventListener('submit', event => {
    event.preventDefault();
    const number = $('#sourceLookup').value.trim().toUpperCase();
    const record = records.find(item => item.sourceNumber?.toUpperCase() === number || item.id === number);
    if (!record) { toast('Nenhuma manifestação vinculada a este protocolo SRV neste navegador.'); return; }
    showDetail(record.id);
  });
  $('#exportButton').addEventListener('click', exportCsv);
  $('#backToMonitor').addEventListener('click', () => showView('monitor'));
  document.addEventListener('click', event => { const el = event.target.closest('[data-detail]'); if (el) showDetail(el.dataset.detail); });
})();
