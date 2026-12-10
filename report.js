/* The municipal report follows the questions in report-data.js. File contents stay in the browser. */
(() => {
  'use strict';
  const items = window.PRAVIDA_REPORT || [];
  const $ = selector => document.querySelector(selector);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  const sectionTitle = value => String(value).replace(/^\s*\d+(?:\.\d+)*\.?\s*/, '').trim();
  let saved = {};

  function kind(item) {
    if (/^5\.[1-6]\b/.test(item.section)) return 'checklist';
    if (item.section.startsWith('6.')) return 'confirm';
    if (item.section.startsWith('5.7')) return 'textarea';
    if (item.section.startsWith('5. ')) return 'choice';
    if (item.hint.includes('*Imagens') || item.hint.includes('*Croqui') || item.label.startsWith('Fotografias')) return 'file';
    if (item.hint.includes('*Selecionar no mapa')) return 'map';
    return 'text';
  }
  function renderItem(item) {
    const id = item.id, label = esc(item.label), type = kind(item);
    if (type === 'map') return '<p class="report-hint">Marque a localização no mapa acima ou informe as coordenadas.</p>';
    if (type === 'checklist') return `<div class="report-checklist-row" data-report-id="${id}"><strong>${label}</strong><select id="${id}" aria-label="Situação: ${label}"><option value="">Não informado</option><option>Existe</option><option>Proposta</option></select><input id="${id}_quantity" type="text" aria-label="Quantidade ou extensão: ${label}" placeholder="Qtd./extensão"><input id="${id}_note" type="text" aria-label="Observação: ${label}" placeholder="Observação"></div>`;
    if (type === 'confirm') return `<label class="report-confirm"><input id="${id}" type="checkbox"><span>Confirmo: ${label}</span></label>`;
    if (type === 'choice') return `<div class="field full"><label for="${id}">${label}</label><select id="${id}"><option value="">Selecione</option><option>Sim</option><option>Não</option></select>${item.note ? `<small>${esc(item.note)}</small>` : ''}</div>`;
    if (type === 'textarea') return `<div class="field full"><label for="${id}">${label}</label><textarea id="${id}" rows="3"></textarea><small>${esc(item.hint)}</small></div>`;
    if (type === 'file') return `<div class="field report-file"><label for="${id}">${label}</label><input id="${id}" type="file" accept=".pdf,.png,.jpg,.jpeg,.webp" multiple><small id="${id}_saved">Apenas os nomes dos arquivos são registrados nesta prévia.</small>${item.label.startsWith('Fotografias') ? `<div class="report-photo-meta"><input id="${id}_date" type="date" aria-label="Data: ${label}"><input id="${id}_caption" type="text" aria-label="Legenda e localização: ${label}" placeholder="Legenda e localização"></div>` : ''}</div>`;
    return `<div class="field full"><label for="${id}">${label}</label><input id="${id}" type="text"></div>`;
  }
  function init() {
    const groups = new Map();
    for (const item of items) {
      if (!groups.has(item.section)) groups.set(item.section, []);
      groups.get(item.section).push(item);
    }
    $('#reportSections').innerHTML = [...groups].map(([section, group]) => {
      const content = `<div class="report-section-content">${group.map(renderItem).join('')}</div>`;
      if (/^5\.[1-6]\b/.test(section)) return `<details class="report-section report-checklist-group"><summary><span>${esc(sectionTitle(section))}</span><small class="checklist-progress">0 de ${group.length} preenchidos</small></summary><div class="report-checklist-head"><span>Ferramenta ou intervenção</span><span>Situação</span><span>Qtd./extensão</span><span>Observação</span></div>${content}</details>`;
      return `<div class="report-section"><h4>${esc(sectionTitle(section))}</h4>${content}</div>`;
    }).join('');
    $('#reportSections').addEventListener('input', updateChecklistProgress);
    $('#reportSections').addEventListener('change', event => {
      updateChecklistProgress();
      const item = items.find(entry => entry.id === event.target.id && kind(entry) === 'file');
      if (!item) return;
      saved[item.id] = [...event.target.files].map(file => file.name);
      $(`#${item.id}_saved`).textContent = saved[item.id].length ? `Selecionados: ${saved[item.id].join(', ')}` : 'Apenas os nomes dos arquivos são registrados nesta prévia.';
    });
  }
  function updateChecklistProgress() {
    document.querySelectorAll('#reportSections .report-checklist-group').forEach(group => {
      const rows = [...group.querySelectorAll('.report-checklist-row')];
      const filled = rows.filter(row => [...row.querySelectorAll('select, input')].some(input => input.value.trim())).length;
      group.querySelector('.checklist-progress').textContent = `${filled} de ${rows.length} preenchidos`;
    });
  }
  function collect() {
    const values = {};
    for (const item of items) {
      const type = kind(item);
      if (type === 'map') continue;
      const el = $(`#${item.id}`);
      values[item.id] = type === 'file' ? (saved[item.id] || []) : type === 'confirm' ? el.checked : el.value;
      if (type === 'checklist') { values[`${item.id}_quantity`] = $(`#${item.id}_quantity`).value.trim(); values[`${item.id}_note`] = $(`#${item.id}_note`).value.trim(); }
      if (type === 'file' && item.label.startsWith('Fotografias')) { values[`${item.id}_date`] = $(`#${item.id}_date`).value; values[`${item.id}_caption`] = $(`#${item.id}_caption`).value.trim(); }
    }
    return values;
  }
  function restore(values = {}) {
    saved = {};
    for (const item of items) {
      const type = kind(item);
      if (type === 'map') continue;
      const el = $(`#${item.id}`);
      if (type === 'file') { saved[item.id] = Array.isArray(values[item.id]) ? values[item.id] : []; el.value = ''; $(`#${item.id}_saved`).textContent = saved[item.id].length ? `Registrados: ${saved[item.id].join(', ')}` : 'Apenas os nomes dos arquivos são registrados nesta prévia.'; }
      else if (type === 'confirm') el.checked = Boolean(values[item.id]);
      else el.value = values[item.id] || '';
      if (type === 'checklist') { $(`#${item.id}_quantity`).value = values[`${item.id}_quantity`] || ''; $(`#${item.id}_note`).value = values[`${item.id}_note`] || ''; }
      if (type === 'file' && item.label.startsWith('Fotografias')) { $(`#${item.id}_date`).value = values[`${item.id}_date`] || ''; $(`#${item.id}_caption`).value = values[`${item.id}_caption`] || ''; }
    }
    updateChecklistProgress();
  }
  function snapshot(values) {
    return items.flatMap(item => {
      const type = kind(item), value = values[item.id];
      if (type === 'map') return [];
      if (type === 'checklist') {
        const parts = [value, values[`${item.id}_quantity`] && `Qtd./extensão: ${values[`${item.id}_quantity`]}`, values[`${item.id}_note`] && `Observação: ${values[`${item.id}_note`]}`].filter(Boolean);
        return parts.length ? [{ id: item.id, section: 'report', label: `${item.section} · ${item.label}`, value: parts.join(' · ') }] : [];
      }
      if (type === 'file') {
        const parts = [Array.isArray(value) ? value.join(', ') : '', values[`${item.id}_date`] && `Data: ${values[`${item.id}_date`]}`, values[`${item.id}_caption`] && `Legenda: ${values[`${item.id}_caption`]}`].filter(Boolean);
        return parts.length ? [{ id: item.id, section: 'report', label: `${item.section} · ${item.label}`, value: parts.join(' · ') }] : [];
      }
      if (!value) return [];
      return [{ id: item.id, section: 'report', label: `${item.section} · ${item.label}`, value: type === 'confirm' ? 'Confirmado' : value }];
    });
  }
  function display(values = {}, previousSnapshot = []) {
    const previous = new Map(previousSnapshot.filter(item => item.id?.startsWith('report_')).map(item => [item.id, item.value]));
    return items.filter(item => kind(item) !== 'map').map(item => {
      const type = kind(item);
      const value = values[item.id];
      const hasStoredValue = Object.prototype.hasOwnProperty.call(values, item.id);
      let answer = '';
      if (type === 'checklist') {
        answer = [value, values[`${item.id}_quantity`] && `Qtd./extensão: ${values[`${item.id}_quantity`]}`, values[`${item.id}_note`] && `Observação: ${values[`${item.id}_note`]}`].filter(Boolean).join(' · ');
      } else if (type === 'file') {
        answer = [Array.isArray(value) ? value.join(', ') : '', values[`${item.id}_date`] && `Data: ${values[`${item.id}_date`]}`, values[`${item.id}_caption`] && `Legenda: ${values[`${item.id}_caption`]}`].filter(Boolean).join(' · ');
      } else if (type === 'confirm') {
        answer = value ? 'Confirmado' : '';
      } else answer = String(value ?? '').trim();
      return { id: item.id, section: 'report', reportSection: item.section, label: item.label, value: answer || (!hasStoredValue && previous.get(item.id)) || 'Não informado', kind: type };
    });
  }
  window.PreliminaryReport = { init, collect, restore, snapshot, display, sectionTitle };
})();
