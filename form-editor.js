/* Local form configuration for the internal prototype editor. */
(() => {
  'use strict';
  const KEY = 'pravida-prototype-form-config-v1';
  const fixed = new Set(['sourceSearch', 'city', 'ibge', 'component', 'latitude', 'longitude', 'attachments']);
  const $ = selector => document.querySelector(selector);
  const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  let defaults = [];
  let questions = [];
  let notify = () => {};

  function sectionFor(element) {
    if (element.closest('.supplementary-card')) return 'contacts';
    return element.closest('.form-panel')?.dataset.panel || '1';
  }
  function getGroup(section) {
    if (section === 'contacts') return $('.supplementary-card .form-grid');
    if (section === '1') return $('.form-panel[data-panel="1"] .form-card:not(.supplementary-card) .form-grid');
    if (section === '2') return $('.form-panel[data-panel="2"] .form-grid');
    return $('.form-panel[data-panel="3"] .form-card');
  }
  function getCustomGroup(section) {
    let group = $(`#customFields${section}`);
    if (group) return group;
    group = document.createElement('div'); group.id = `customFields${section}`; group.className = 'form-grid custom-grid';
    const parent = section === '3' ? $('.form-panel[data-panel="3"] .form-card') : getGroup(section).parentElement;
    if (section === '2') parent.insertBefore(group, parent.querySelector('.map-heading'));
    else if (section === '3') parent.insertBefore(group, $('#reviewBox'));
    else getGroup(section).after(group);
    return group;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(questions)); } catch (_) { notify('Não foi possível salvar o formulário neste navegador.'); } }
  function load() {
    try { const stored = JSON.parse(localStorage.getItem(KEY) || 'null'); if (Array.isArray(stored)) return stored; } catch (_) { /* Use defaults. */ }
    return defaults.map(item => ({ ...item }));
  }
  function init(onMessage) {
    notify = onMessage || notify;
    defaults = [...document.querySelectorAll('.form-panel .field')].map((wrapper, index) => {
      if (wrapper.closest('#reportSections')) return null;
      const input = wrapper.querySelector('input[id], select[id], textarea[id]');
      if (!input || fixed.has(input.id)) return null;
      const label = wrapper.querySelector('label');
      wrapper.dataset.fieldId = input.id;
      return { id: input.id, section: sectionFor(wrapper), label: label?.textContent.replace('*', '').trim() || input.id, required: input.required, visible: true, order: index, builtin: true };
    }).filter(Boolean);
    const stored = load();
    questions = [...defaults.map(defaultItem => ({ ...defaultItem, ...(stored.find(item => item.id === defaultItem.id) || {}) })), ...stored.filter(item => !item.builtin && !defaults.some(def => def.id === item.id))]
      .map(item => ({ ...item, required: false, label: item.builtin && item.section === '2' ? item.label.replace(/^\s*\d+(?:\.\d+)*\.?\s*/, '') : item.label }));
    apply();
    bindEditor();
  }
  function collect() { const answers = {}; for (const question of questions.filter(item => !item.builtin)) answers[question.id] = document.getElementById(question.id)?.value || ''; return answers; }
  function restore(answers) { for (const [id, value] of Object.entries(answers || {})) { const input = document.getElementById(id); if (input) input.value = value; } }
  function snapshot(fields, answers) {
    return questions.filter(item => item.visible).sort((a, b) => a.order - b.order).map(item => ({ id: item.id, label: item.label, section: item.section, value: item.builtin ? fields[item.id] || '' : answers[item.id] || '' }));
  }
  function apply() {
    const answers = collect();
    document.querySelectorAll('.custom-question').forEach(wrapper => wrapper.remove());
    for (const question of questions.filter(item => item.builtin)) {
      const wrapper = document.querySelector(`[data-field-id="${question.id}"]`);
      if (!wrapper) continue;
      const input = wrapper.querySelector('input,select,textarea');
      const label = wrapper.querySelector('label');
      label.textContent = question.label;
      if (question.required) { const mark = document.createElement('em'); mark.textContent = ' *'; label.append(mark); }
      input.required = question.required && question.visible;
      wrapper.classList.toggle('question-hidden', !question.visible);
    }
    for (const section of ['1', 'contacts', '2', '3']) {
      const group = getGroup(section);
      const customGroup = getCustomGroup(section);
      customGroup.innerHTML = questions.filter(item => !item.builtin && item.section === section && item.visible).sort((a, b) => a.order - b.order).map(item => {
        let control;
        if (item.type === 'textarea') control = `<textarea id="${escape(item.id)}" rows="3" ${item.required ? 'required' : ''}></textarea>`;
        else if (item.type === 'select') control = `<select id="${escape(item.id)}" ${item.required ? 'required' : ''}><option value="">Selecione</option>${(item.options || []).map(option => `<option>${escape(option)}</option>`).join('')}</select>`;
        else control = `<input id="${escape(item.id)}" type="${item.type === 'number' ? 'number' : 'text'}" ${item.required ? 'required' : ''}>`;
        return `<div class="field custom-question" data-custom-id="${escape(item.id)}"><label for="${escape(item.id)}">${escape(item.label)}${item.required ? ' <em>*</em>' : ''}</label>${control}</div>`;
      }).join('');
      questions.filter(item => item.section === section).sort((a, b) => a.order - b.order).forEach(item => {
        const wrapper = item.builtin ? document.querySelector(`[data-field-id="${item.id}"]`) : customGroup.querySelector(`[data-custom-id="${item.id}"]`);
        if (!wrapper) return;
        if (section === '3') group.insertBefore(wrapper, $('#reviewBox'));
        else group.append(wrapper);
      });
    }
    restore(answers);
    save();
  }
  function render() {
    const section = $('#editorSection').value;
    $('#editorList').innerHTML = questions.filter(item => item.section === section).sort((a, b) => a.order - b.order).map(item => `<div class="editor-row" data-question="${escape(item.id)}"><div class="editor-order"><button type="button" data-editor-action="up" aria-label="Subir pergunta">↑</button><button type="button" data-editor-action="down" aria-label="Descer pergunta">↓</button></div><div class="editor-fields"><label>Texto da pergunta<input class="editor-label" value="${escape(item.label)}"></label>${!item.builtin ? `<label>Tipo<select class="editor-type"><option value="text"${item.type === 'text' ? ' selected' : ''}>Texto curto</option><option value="textarea"${item.type === 'textarea' ? ' selected' : ''}>Texto longo</option><option value="number"${item.type === 'number' ? ' selected' : ''}>Número</option><option value="select"${item.type === 'select' ? ' selected' : ''}>Lista</option></select></label>${item.type === 'select' ? `<label>Opções<input class="editor-options" value="${escape((item.options || []).join(', '))}"></label>` : ''}` : ''}</div><div class="editor-checks"><label><input type="checkbox" class="editor-required" ${item.required ? 'checked' : ''}> Obrigatória</label><label><input type="checkbox" class="editor-visible" ${item.visible ? 'checked' : ''}> Visível</label>${!item.builtin ? '<button type="button" class="text-button" data-editor-action="delete">Excluir</button>' : ''}</div></div>`).join('') || '<p class="editor-empty">Nenhuma pergunta nesta seção.</p>';
  }
  function mutate(row) {
    const item = questions.find(question => question.id === row.dataset.question); if (!item) return;
    item.label = row.querySelector('.editor-label').value.trim() || item.label;
    item.required = false;
    item.visible = row.querySelector('.editor-visible').checked;
    if (!item.builtin) { item.type = row.querySelector('.editor-type').value; if (item.type === 'select') item.options = (row.querySelector('.editor-options')?.value || (item.options || []).join(', ')).split(',').map(value => value.trim()).filter(Boolean); }
    apply();
  }
  function bindEditor() {
    $('#editorSection').addEventListener('change', render);
    $('#editorList').addEventListener('change', event => { const row = event.target.closest('.editor-row'); if (row) { mutate(row); render(); notify('Formulário atualizado.'); } });
    $('#editorList').addEventListener('click', event => {
      const action = event.target.closest('[data-editor-action]')?.dataset.editorAction;
      const row = event.target.closest('.editor-row'); if (!action || !row) return;
      const section = $('#editorSection').value, list = questions.filter(item => item.section === section).sort((a, b) => a.order - b.order);
      const index = list.findIndex(item => item.id === row.dataset.question);
      if (action === 'delete') questions = questions.filter(item => item.id !== row.dataset.question);
      else { const other = list[index + (action === 'up' ? -1 : 1)]; if (other) { const current = list[index]; [current.order, other.order] = [other.order, current.order]; } }
      apply(); render();
    });
    $('#newQuestionType').addEventListener('change', () => $('#newQuestionOptionsWrap').classList.toggle('hidden', $('#newQuestionType').value !== 'select'));
    $('#addQuestion').addEventListener('click', () => {
      const label = $('#newQuestionLabel').value.trim(), section = $('#editorSection').value, type = $('#newQuestionType').value;
      if (!label) { notify('Informe o texto da pergunta.'); $('#newQuestionLabel').focus(); return; }
      const options = $('#newQuestionOptions').value.split(',').map(value => value.trim()).filter(Boolean);
      if (type === 'select' && !options.length) { notify('Informe as opções da lista.'); $('#newQuestionOptions').focus(); return; }
      questions.push({ id: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, section, label, type, options, required: false, visible: true, order: Math.max(0, ...questions.filter(item => item.section === section).map(item => item.order)) + 1, builtin: false });
      $('#newQuestionLabel').value = ''; $('#newQuestionOptions').value = '';
      apply(); render(); notify('Pergunta adicionada à prévia do município.');
    });
    $('#restoreQuestions').addEventListener('click', () => { questions = defaults.map(item => ({ ...item })); apply(); render(); notify('Perguntas padrão restauradas.'); });
    render();
  }
  window.FormEditor = { init, collect, restore, snapshot, render };
})();
