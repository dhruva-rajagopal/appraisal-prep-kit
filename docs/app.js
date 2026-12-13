// UI logic only. Content lives in content.js; prompt rules live in promptBuilder.js.
// Privacy: no network calls, no cookies, no analytics. A draft is written to localStorage
// only while "Save draft on this device" is ticked, and "Clear all" removes it.

import {
  LEVELS,
  TRACKS,
  SUB_FUNCTIONS,
  REVIEW_PERIODS,
  QUARTERS,
  FIELDS,
  RECALL_GUIDE,
  STANDARD_SECTIONS,
  INTERNAL_TRACK_ID,
  OTHER_SUB_FUNCTION_ID,
  OTHER_REVIEW_PERIOD_ID,
  MAX_CONTRIBUTIONS_PER_QUARTER,
  exampleFor,
} from './content.js';
import {
  buildPrompt,
  evidenceGaps,
  evidenceMeterText,
  parseSections,
  wordBudgets,
  quarterMonths,
  reviewPeriodStartMonth,
} from './promptBuilder.js';
import { sampleFor, SAMPLE_TRACK_IDS } from './samples.js';

const DRAFT_KEY = 'appraisal-prep-kit:draft:v1';
const MAX_EXTRA_ROWS = 6; // appreciation, people, certifications, skills
const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

// ---------- DOM helpers ----------

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

let uid = 0;
const nextId = (prefix) => `${prefix}-${++uid}`;

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === null || value === undefined || value === false) continue;
    if (key === 'text') node.textContent = value;
    else if (key === 'className') node.className = value;
    else if (key === 'dataset') Object.assign(node.dataset, value);
    else if (value === true) node.setAttribute(key, '');
    else node.setAttribute(key, String(value));
  }
  for (const child of [].concat(children)) {
    if (child !== null && child !== undefined && child !== false) node.append(child);
  }
  return node;
}

const form = $('#appraisal-form');
const currentTrack = () => form.elements.track?.value ?? '';
const checkedValue = (name) => $(`input[name="${name}"]:checked`, form)?.value ?? '';

// ---------- field builders ----------

function requiredMark() {
  return [el('span', { className: 'req', 'aria-hidden': 'true', text: '*' }), el('span', { className: 'visually-hidden', text: ' (required)' })];
}

function hintParts(fieldKey, labelText) {
  const def = FIELDS[fieldKey];
  const hintId = nextId('hint');
  const toggle = el('button', {
    type: 'button',
    className: 'hint-toggle',
    'aria-expanded': 'false',
    'aria-controls': hintId,
    'aria-label': `Hint and example for ${labelText}`,
    text: 'ⓘ',
  });
  const hint = el('div', { id: hintId, className: 'hint', hidden: true }, [
    el('p', { text: def.hint }),
    el('p', { className: 'example', dataset: { exampleFor: fieldKey } }),
  ]);
  return { toggle, hint, hintId };
}

// A labelled text input, textarea or select with a hint (ⓘ) and a track-aware example.
function makeField({ field, name, type = 'text', options = [], rows = 2, wide = false, required, key }) {
  const def = FIELDS[field];
  const isRequired = required ?? def.required;
  const id = nextId(name ?? key ?? field);
  const { toggle, hint, hintId } = hintParts(field, def.label);

  const label = el('label', { for: id }, [def.label, ...(isRequired ? requiredMark() : [])]);
  const common = {
    id,
    name,
    'aria-describedby': hintId,
    'aria-required': isRequired ? 'true' : null,
    dataset: { field, ...(key ? { key } : {}) },
  };

  let control;
  if (type === 'textarea') {
    control = el('textarea', { ...common, rows });
  } else if (type === 'select') {
    control = el('select', common, options.map((o) => el('option', { value: o.value, selected: o.selected, text: o.label })));
  } else {
    control = el('input', { ...common, type: 'text', autocomplete: 'off' });
  }

  const wrap = el('div', { className: `field${wide ? ' field-wide' : ''}`, dataset: { fieldWrap: field } }, [
    el('div', { className: 'field-label' }, [label, toggle]),
    hint,
    control,
  ]);
  return { wrap, control };
}

// A radio group (fieldset + legend) with a hint.
function makeChoiceGroup({ field, name, options, inline = false, required, id }) {
  const def = FIELDS[field];
  const isRequired = required ?? def.required;
  const { toggle, hint, hintId } = hintParts(field, def.label);
  const legendId = nextId('legend');
  const choices = el('div', { className: `choices${inline ? ' inline' : ''}` },
    options.map((option) =>
      el('label', { className: 'check' }, [
        el('input', {
          type: 'radio',
          name,
          value: option.value,
          checked: option.checked,
          'aria-describedby': hintId,
        }),
        el('span', { text: option.label }),
      ]),
    ),
  );
  const fieldset = el('fieldset', {
    className: 'choice-group field field-wide',
    id,
    'aria-describedby': hintId,
    'aria-required': isRequired ? 'true' : null,
    dataset: { fieldWrap: field },
  }, [
    el('legend', { id: legendId }, [
      el('span', { className: 'field-label' }, [el('span', {}, [def.label, ...(isRequired ? requiredMark() : [])]), toggle]),
    ]),
    hint,
    choices,
  ]);
  return fieldset;
}

// ---------- static sections ----------

function buildProfile() {
  const box = $('#profile-fields');
  box.append(
    makeField({ field: 'name', name: 'name' }).wrap,
    makeField({ field: 'roleTitle', name: 'roleTitle' }).wrap,
    makeField({
      field: 'track',
      name: 'track',
      type: 'select',
      options: [{ value: '', label: 'Choose your track', selected: true }, ...TRACKS.map((t) => ({ value: t.id, label: t.name }))],
    }).wrap,
    makeField({
      field: 'subFunction',
      name: 'subFunction',
      type: 'select',
      options: [{ value: '', label: 'Choose your function', selected: true }, ...SUB_FUNCTIONS.map((s) => ({ value: s.id, label: s.name }))],
    }).wrap,
    makeField({ field: 'subFunctionOther', name: 'subFunctionOther' }).wrap,
    makeField({
      field: 'level',
      name: 'level',
      type: 'select',
      options: [
        { value: '', label: 'Choose your level', selected: true },
        ...LEVELS.map((l) => ({ value: l.id, label: `${l.id} ${l.name} (${l.years} years)` })),
      ],
    }).wrap,
    makeChoiceGroup({
      field: 'reviewPeriod',
      name: 'reviewPeriod',
      id: 'review-period',
      // No preselected value: the user must choose.
      options: REVIEW_PERIODS.map((p) => ({ value: p.id, label: p.label })),
    }),
    makeField({
      field: 'periodStartMonth',
      name: 'periodStartMonth',
      type: 'select',
      required: true,
      options: [{ value: '', label: 'Choose a month', selected: true }, ...MONTH_NAMES.map((m, i) => ({ value: String(i + 1), label: m }))],
    }).wrap,
  );
}

function buildFormSection() {
  const box = $('#form-fields');
  box.append(makeField({ field: 'formSections', name: 'sectionsText', type: 'textarea', rows: 3, wide: true }).wrap);

  const { toggle, hint, hintId } = hintParts('useStandardSections', FIELDS.useStandardSections.label);
  box.append(
    el('div', { className: 'field', dataset: { fieldWrap: 'useStandardSections' } }, [
      el('div', { className: 'field-label' }, [
        el('label', { className: 'check' }, [
          el('input', { type: 'checkbox', name: 'useStandardSections', 'aria-describedby': hintId }),
          el('span', { text: FIELDS.useStandardSections.label }),
        ]),
        toggle,
      ]),
      hint,
    ]),
  );
}

function buildPreferences() {
  $('#preference-fields').append(
    makeChoiceGroup({
      field: 'mentionClientNames',
      name: 'mentionClientNames',
      inline: true,
      options: [
        { value: 'yes', label: 'Yes' },
        { value: 'no', label: 'No: describe them instead', checked: true },
      ],
    }),
    makeChoiceGroup({
      field: 'tone',
      name: 'tone',
      inline: true,
      options: [
        { value: 'formal', label: 'Formal' },
        { value: 'plain', label: 'Plain', checked: true },
      ],
    }),
    makeChoiceGroup({
      field: 'length',
      name: 'length',
      inline: true,
      options: [
        { value: 'short', label: 'Short' },
        { value: 'standard', label: 'Standard', checked: true },
      ],
    }),
  );
  // Radio groups in this grid look better full width on small screens, half on large.
  $$('#preference-fields .choice-group').forEach((group) => group.classList.remove('field-wide'));
}

function buildRecallGuide() {
  const g = RECALL_GUIDE;
  $('#recall-guide-body').append(
    el('p', { className: 'guide-title', text: g.title }),
    el('p', { text: g.whereToLookTitle }),
    el('ul', { className: 'guide-list' }, g.whereToLook.map((item) =>
      el('li', {}, [el('strong', { text: `${item.label}:` }), ` ${item.text}`]),
    )),
    el('p', { text: g.forEachItem }),
    el('p', { text: g.collectWidely }),
    el('p', { text: g.storyTip }),
    el('p', { text: g.privacy }),
  );
}

function buildMissAndNextYear() {
  $('#miss-fields').append(
    makeField({ field: 'miss', name: 'miss', type: 'textarea', wide: true }).wrap,
    makeField({ field: 'missChanged', name: 'missChanged', type: 'textarea', wide: true }).wrap,
  );
  $('#next-fields').append(
    makeField({ field: 'goals', name: 'goals', type: 'textarea', rows: 3, wide: true }).wrap,
    makeField({ field: 'certsPlanned', name: 'certsPlanned', type: 'textarea', rows: 2, wide: true }).wrap,
    makeField({ field: 'aspiration', name: 'aspiration', wide: true }).wrap,
  );
  for (const name of ['goals', 'certsPlanned']) {
    const label = $(`label[for="${form.elements[name].id}"]`);
    label.append(' ', el('span', { className: 'optional', text: '(one per line)' }));
  }
}

// ---------- repeating rows ----------

const quarterOptions = (emptyLabel) => [
  { value: '', label: emptyLabel },
  ...QUARTERS.map((q) => ({ value: q, label: q, quarter: q })),
];

const ROW_TYPES = {
  contribution: {
    title: 'Contribution',
    fields: [
      { field: 'what', key: 'what', type: 'textarea', wide: true },
      { field: 'result', key: 'result' },
      { field: 'evidence', key: 'evidence' },
      { field: 'situation', key: 'situation', wide: true },
    ],
  },
  appreciation: {
    title: 'Appreciation',
    container: '#appreciation-rows',
    addButton: '#add-appreciation',
    fields: [
      { field: 'appreciationQuarter', key: 'quarter', type: 'select', options: quarterOptions('Not sure') },
      { field: 'appreciationFrom', key: 'from' },
      { field: 'appreciationFor', key: 'forWhat' },
      { field: 'appreciationEvidence', key: 'evidence' },
    ],
  },
  people: {
    title: 'People item',
    container: '#people-rows',
    addButton: '#add-people',
    fields: [
      { field: 'peopleWhen', key: 'when', type: 'select', options: quarterOptions('Whole year') },
      { field: 'peopleWho', key: 'who' },
      { field: 'peopleHow', key: 'how', wide: true },
      { field: 'peopleResult', key: 'result', wide: true },
    ],
  },
  cert: {
    title: 'Certification',
    container: '#cert-rows',
    addButton: '#add-cert',
    fields: [{ field: 'certName', key: 'name' }, { field: 'certDate', key: 'date' }],
  },
  skill: {
    title: 'Skill',
    container: '#skill-rows',
    addButton: '#add-skill',
    fields: [{ field: 'skill', key: 'skill' }, { field: 'skillApplied', key: 'appliedWhere' }],
  },
};

function rowsContainer(type, quarter) {
  return type === 'contribution' ? $(`#rows-${quarter}`) : $(ROW_TYPES[type].container);
}

function addRow(type, values = {}, quarter = null) {
  const spec = ROW_TYPES[type];
  const container = rowsContainer(type, quarter);
  const titleId = nextId('row-title');
  const grid = el('div', { className: 'grid' });
  for (const f of spec.fields) {
    const { wrap, control } = makeField({
      field: f.field,
      key: f.key,
      type: f.type,
      wide: f.wide,
      options: f.options?.map((o) => ({ ...o })),
    });
    if (f.options) {
      $$('option', control).forEach((option, i) => { if (f.options[i].quarter) option.dataset.quarter = f.options[i].quarter; });
    }
    setControl(control, values[f.key]);
    grid.append(wrap);
  }
  const row = el('div', { className: 'row', role: 'group', dataset: { rowType: type, ...(quarter ? { quarter } : {}) } }, [
    el('div', { className: 'row-head' }, [
      el('p', { className: 'row-title', id: titleId }),
      el('button', { type: 'button', className: 'btn-link', dataset: { remove: type } , text: 'Remove' }),
    ]),
    grid,
  ]);
  container.append(row);
  renumber(type, quarter);
  return row;
}

function renumber(type, quarter) {
  const spec = ROW_TYPES[type];
  const rows = $$('.row', rowsContainer(type, quarter));
  rows.forEach((row, index) => {
    const title = `${spec.title} ${index + 1}`;
    const fullTitle = quarter ? `${quarter} ${title.toLowerCase()}` : title;
    $('.row-title', row).textContent = title;
    row.setAttribute('aria-label', fullTitle);
    $('[data-remove]', row).setAttribute('aria-label', `Remove ${fullTitle}`);
  });
  updateAddButtons();
}

function updateAddButtons() {
  for (const quarter of QUARTERS) {
    const button = $(`#add-${quarter}`);
    const count = $$('.row', $(`#rows-${quarter}`)).length;
    const full = count >= MAX_CONTRIBUTIONS_PER_QUARTER;
    button.disabled = full;
    button.textContent = full
      ? `${quarter} is full (${MAX_CONTRIBUTIONS_PER_QUARTER} of ${MAX_CONTRIBUTIONS_PER_QUARTER})`
      : `Add a ${quarter} contribution`;
  }
  for (const [type, spec] of Object.entries(ROW_TYPES)) {
    if (!spec.addButton) continue;
    const count = $$('.row', $(spec.container)).length;
    $(spec.addButton).disabled = count >= MAX_EXTRA_ROWS;
  }
}

function buildQuarters() {
  const box = $('#quarters');
  for (const quarter of QUARTERS) {
    const headingId = `h-${quarter}`;
    box.append(
      el('section', { className: 'quarter', 'aria-labelledby': headingId }, [
        el('h3', { id: headingId }, [quarter, ' ', el('span', { className: 'quarter-months', dataset: { monthsFor: quarter } })]),
        el('div', { className: 'rows', id: `rows-${quarter}` }),
        el('button', { type: 'button', className: 'btn btn-secondary btn-add', id: `add-${quarter}`, dataset: { add: 'contribution', quarter } }),
      ]),
    );
  }
  $('#add-appreciation').dataset.add = 'appreciation';
  $('#add-people').dataset.add = 'people';
  $('#add-cert').dataset.add = 'cert';
  $('#add-skill').dataset.add = 'skill';
}

function readRow(row) {
  const values = {};
  for (const control of $$('[data-key]', row)) values[control.dataset.key] = control.value;
  return values;
}

const readRows = (type) => $$(`.row[data-row-type="${type}"]`, form).map((row) => ({
  ...(row.dataset.quarter ? { quarter: row.dataset.quarter } : {}),
  ...readRow(row),
}));

// ---------- reading and writing the whole form ----------

const lines = (value) => value.split('\n').map((l) => l.trim()).filter(Boolean);

function collectInput() {
  const value = (name) => form.elements[name]?.value ?? '';
  const track = value('track');
  const reviewPeriod = checkedValue('reviewPeriod');
  return {
    profile: {
      name: value('name'),
      roleTitle: value('roleTitle'),
      track,
      subFunction: track === INTERNAL_TRACK_ID ? value('subFunction') : '',
      subFunctionOther: track === INTERNAL_TRACK_ID && value('subFunction') === OTHER_SUB_FUNCTION_ID ? value('subFunctionOther') : '',
      level: value('level'),
      reviewPeriod,
      periodStartMonth: reviewPeriod === OTHER_REVIEW_PERIOD_ID ? value('periodStartMonth') : '',
    },
    form: {
      useStandardSections: form.elements.useStandardSections.checked,
      sectionsText: value('sectionsText'),
    },
    preferences: {
      mentionClientNames: checkedValue('mentionClientNames') || 'no',
      tone: checkedValue('tone') || 'plain',
      length: checkedValue('length') || 'standard',
    },
    contributions: readRows('contribution'),
    appreciation: readRows('appreciation'),
    people: readRows('people'),
    learning: { certifications: readRows('cert'), skills: readRows('skill') },
    miss: { what: value('miss'), changed: value('missChanged') },
    nextYear: {
      goals: lines(value('goals')),
      certifications: lines(value('certsPlanned')),
      aspiration: value('aspiration'),
    },
  };
}

function setControl(control, raw) {
  if (!control) return;
  const value = raw === undefined || raw === null ? '' : String(raw);
  if (control.tagName === 'SELECT') {
    const match = [...control.options].find((o) => o.value === value);
    control.value = match ? value : '';
  } else {
    control.value = value;
  }
}

function setRadio(name, value) {
  for (const radio of $$(`input[name="${name}"]`, form)) radio.checked = radio.value === value;
}

const yesNo = (value) => (value === true || String(value).toLowerCase() === 'yes' ? 'yes' : 'no');
const asLines = (value) => (Array.isArray(value) ? value.join('\n') : value ?? '');

function applyInput(input = {}) {
  const profile = input.profile ?? {};
  const prefs = input.preferences ?? {};
  $$('.rows', form).forEach((container) => container.replaceChildren());
  form.reset();

  for (const name of ['name', 'roleTitle', 'track', 'subFunction', 'subFunctionOther', 'level']) {
    setControl(form.elements[name], profile[name]);
  }
  setRadio('reviewPeriod', profile.reviewPeriod ?? '');
  setControl(form.elements.periodStartMonth, profile.periodStartMonth);

  form.elements.useStandardSections.checked = Boolean(input.form?.useStandardSections);
  setControl(form.elements.sectionsText, input.form?.sectionsText);

  setRadio('mentionClientNames', prefs.mentionClientNames === undefined ? 'no' : yesNo(prefs.mentionClientNames));
  setRadio('tone', prefs.tone === 'formal' ? 'formal' : 'plain');
  setRadio('length', prefs.length === 'short' ? 'short' : 'standard');

  const contributions = input.contributions ?? [];
  for (const quarter of QUARTERS) {
    const items = contributions.filter((c) => c.quarter === quarter).slice(0, MAX_CONTRIBUTIONS_PER_QUARTER);
    if (items.length === 0) addRow('contribution', {}, quarter);
    items.forEach((item) => addRow('contribution', item, quarter));
  }
  const fill = (type, items) => {
    const list = (items ?? []).slice(0, MAX_EXTRA_ROWS);
    if (list.length === 0) addRow(type);
    list.forEach((item) => addRow(type, item));
  };
  fill('appreciation', input.appreciation);
  fill('people', (input.people ?? []).map((p) => ({ ...p, when: QUARTERS.includes(p.when) ? p.when : '' })));
  fill('cert', input.learning?.certifications);
  fill('skill', input.learning?.skills);

  setControl(form.elements.miss, input.miss?.what);
  setControl(form.elements.missChanged, input.miss?.changed);
  setControl(form.elements.goals, asLines(input.nextYear?.goals));
  setControl(form.elements.certsPlanned, asLines(input.nextYear?.certifications));
  setControl(form.elements.aspiration, input.nextYear?.aspiration);

  clearInvalid();
  updateTrackDependent();
  updatePeriodDependent();
  updateStandardSections();
  refreshLive();
}

function hasUserData() {
  return (
    $$('input[type="text"], textarea', form).some((c) => c.value.trim()) ||
    $$('select', form).some((s) => s.value) ||
    Boolean(checkedValue('reviewPeriod'))
  );
}

// ---------- dependent fields ----------

function showField(fieldKey, visible) {
  const wrap = $(`[data-field-wrap="${fieldKey}"]`, form);
  if (wrap) wrap.hidden = !visible;
}

function updateTrackDependent() {
  const track = currentTrack();
  const internal = track === INTERNAL_TRACK_ID;
  showField('subFunction', internal);
  showField('subFunctionOther', internal && form.elements.subFunction.value === OTHER_SUB_FUNCTION_ID);

  // Examples follow the selected track.
  for (const node of $$('[data-example-for]')) {
    node.textContent = `Example: ${exampleFor(node.dataset.exampleFor, track)}`;
  }
  for (const control of $$('input[type="text"][data-field], textarea[data-field]', form)) {
    control.placeholder = `e.g. ${exampleFor(control.dataset.field, track)}`;
  }
  if (track && SAMPLE_TRACK_IDS.includes(track)) $('#sample-track').value = track;
}

function updatePeriodDependent() {
  const period = checkedValue('reviewPeriod');
  showField('periodStartMonth', period === OTHER_REVIEW_PERIOD_ID);
  const months = quarterMonths(reviewPeriodStartMonth({
    reviewPeriod: period,
    periodStartMonth: form.elements.periodStartMonth.value,
  }));

  for (const node of $$('[data-months-for]')) {
    node.textContent = months ? `(${months[node.dataset.monthsFor]})` : '';
  }
  for (const option of $$('option[data-quarter]', form)) {
    const q = option.dataset.quarter;
    option.textContent = months ? `${q} (${months[q]})` : q;
  }
  $('#period-reminder').textContent = months
    ? ''
    : 'Choose your review period in Profile to see the months for each quarter.';
}

function updateStandardSections() {
  const standard = form.elements.useStandardSections.checked;
  form.elements.sectionsText.disabled = standard;
}

// ---------- live panels: word budgets, evidence meter, stale prompt, draft ----------

function renderBudgets() {
  const box = $('#budget-preview');
  const standard = form.elements.useStandardSections.checked;
  const text = form.elements.sectionsText.value;
  let sections;
  let note = '';
  if (standard) {
    sections = STANDARD_SECTIONS.map((name) => ({ name, weight: null }));
    note = 'Standard sections, equal weight.';
  } else if (text.trim()) {
    sections = parseSections(text);
  } else {
    box.replaceChildren(el('p', { className: 'status', text: 'Nothing pasted yet. If you leave this empty, the standard sections are used.' }));
    return;
  }
  const budgets = wordBudgets(sections);
  const children = [
    el('p', { className: 'budget-title', text: 'Word budget per section' }),
    el('ul', {}, budgets.sections.map((s) =>
      el('li', { text: `${s.name}: ${Math.round(s.weight * 10) / 10}% → up to ${s.words} words` }),
    )),
  ];
  if (note) children.push(el('p', { className: 'status', text: note }));
  if (budgets.warnings.length > 0) {
    children.push(el('div', { className: 'notice notice-warning' }, budgets.warnings.map((w) => el('p', { text: w }))));
  }
  box.replaceChildren(...children);
}

function renderMeter(input) {
  const gaps = evidenceGaps(input);
  const meter = $('#evidence-meter');
  if (gaps.total === 0) {
    meter.max = 1; meter.value = 0; meter.low = 0.5; meter.high = 0.8;
    $('#evidence-meter-text').textContent = 'No items yet';
    return;
  }
  meter.max = gaps.total;
  meter.value = gaps.withEvidence;
  meter.low = gaps.total * 0.5;
  meter.high = gaps.total * 0.8;
  meter.optimum = gaps.total;
  $('#evidence-meter-text').textContent = evidenceMeterText(gaps);
}

let lastBuilt = null;

function refreshLive() {
  const input = collectInput();
  renderBudgets();
  renderMeter(input);
  if (!$('#output').hidden) {
    $('#stale-note').hidden = JSON.stringify(input) === lastBuilt;
  }
  saveDraft(input);
}

let refreshTimer = null;
function scheduleRefresh() {
  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(refreshLive, 150);
}

// ---------- draft storage (only when ticked) ----------

function setToolbarStatus(message) {
  $('#toolbar-status').textContent = message;
}

function saveDraft(input = collectInput()) {
  if (!$('#save-draft').checked) return;
  try {
    window.localStorage.setItem(DRAFT_KEY, JSON.stringify({ savedAt: new Date().toISOString(), input }));
  } catch {
    setToolbarStatus('Could not save a draft on this device. Storage may be blocked or full.');
  }
}

function removeDraft() {
  try {
    window.localStorage.removeItem(DRAFT_KEY);
  } catch {
    // Storage blocked: nothing was saved, so there is nothing to remove.
  }
}

function readDraft() {
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    const draft = raw ? JSON.parse(raw) : null;
    return draft && typeof draft === 'object' && draft.input ? draft : null;
  } catch {
    return null;
  }
}

// ---------- errors ----------

function clearInvalid() {
  $$('[aria-invalid="true"]', form).forEach((node) => node.removeAttribute('aria-invalid'));
}

function contributionTarget(message) {
  const rows = $$('.row[data-row-type="contribution"]', form);
  const nonBlank = rows.filter((row) => Object.values(readRow(row)).some((v) => v.trim()));
  const match = message.match(/^Contribution (\d+)/);
  if (match) {
    const row = nonBlank[Number(match[1]) - 1];
    if (row) return $('[data-key="what"]', row);
  }
  const emptyWhat = rows.map((row) => $('[data-key="what"]', row)).find((c) => !c.value.trim());
  return emptyWhat ?? $('#add-Q1');
}

function errorTarget(error) {
  switch (error.field) {
    case 'reviewPeriod':
      return { mark: $('#review-period'), focus: $('#review-period input[type="radio"]') };
    case 'formSections':
      return { mark: form.elements.sectionsText, focus: form.elements.sectionsText };
    case 'contributions': {
      const target = contributionTarget(error.message);
      return { mark: target.tagName === 'TEXTAREA' ? target : null, focus: target };
    }
    default: {
      const control = form.elements[error.field];
      return control ? { mark: control, focus: control } : { mark: null, focus: null };
    }
  }
}

function showErrors(errors) {
  clearInvalid();
  const box = $('#errors');
  const items = errors.map((error) => {
    const { mark, focus } = errorTarget(error);
    if (mark) mark.setAttribute('aria-invalid', 'true');
    // A link to the field: wraps like text, and works with the keyboard.
    const anchorId = (error.field === 'reviewPeriod' ? $('#review-period') : focus)?.id ?? 'appraisal-form';
    const link = el('a', { href: `#${anchorId}`, className: 'error-link', text: error.message });
    link.addEventListener('click', (event) => {
      event.preventDefault();
      focus?.focus();
      focus?.scrollIntoView({ block: 'center' });
    });
    return el('li', {}, [link]);
  });
  box.replaceChildren(
    el('p', {}, [el('strong', { text: `Please fix ${errors.length === 1 ? 'this' : `these ${errors.length} things`} before building your prompt:` })]),
    el('ul', {}, items),
  );
  box.hidden = false;
  box.focus();
}

// ---------- build, copy, download ----------

function onBuild(event) {
  event.preventDefault();
  const input = collectInput();
  const result = buildPrompt(input);
  const output = $('#output');

  if (!result.ok) {
    output.hidden = true;
    showErrors(result.errors);
    return;
  }

  clearInvalid();
  $('#errors').hidden = true;
  $('#prompt-text').value = result.prompt;
  $('#output-evidence').textContent = evidenceMeterText(result.gaps);
  $('#output-chars').textContent = `${result.prompt.length.toLocaleString('en')} characters`;
  const warnings = $('#warnings');
  warnings.replaceChildren(...result.warnings.map((w) => el('p', { text: w })));
  warnings.hidden = result.warnings.length === 0;
  $('#copy-status').textContent = '';
  $('#stale-note').hidden = true;
  lastBuilt = JSON.stringify(input);
  output.hidden = false;
  $('#h-output').focus();
  output.scrollIntoView({ block: 'start' });
}

async function copyPrompt() {
  const textarea = $('#prompt-text');
  const status = $('#copy-status');
  try {
    await navigator.clipboard.writeText(textarea.value);
    status.textContent = 'Copied. Now paste it into your AI assistant.';
  } catch {
    textarea.focus();
    textarea.select();
    let copied = false;
    try { copied = document.execCommand('copy'); } catch { copied = false; }
    status.textContent = copied
      ? 'Copied. Now paste it into your AI assistant.'
      : 'The prompt is selected. Press Ctrl+C (or Cmd+C on a Mac) to copy it.';
  }
}

function downloadPrompt() {
  const blob = new Blob([$('#prompt-text').value], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const date = new Date().toISOString().slice(0, 10);
  const link = el('a', { href: url, download: `appraisal-prompt-${date}.txt` });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  $('#copy-status').textContent = 'Downloaded as a .txt file.';
}

// ---------- toolbar: samples, draft, clear ----------

function loadSample() {
  const trackId = $('#sample-track').value;
  const sample = sampleFor(trackId);
  if (!sample) return;
  if (hasUserData() && !window.confirm('Replace your answers with a fictional sample?')) return;
  applyInput(sample);
  $('#output').hidden = true;
  $('#errors').hidden = true;
  const track = TRACKS.find((t) => t.id === trackId);
  setToolbarStatus(`Loaded the fictional ${track.name} sample. Replace it with your own facts.`);
}

function clearAll() {
  if (!window.confirm('Clear all answers and remove any draft saved on this device?')) return;
  removeDraft();
  $('#save-draft').checked = false;
  applyInput({});
  $('#prompt-text').value = '';
  $('#output').hidden = true;
  $('#errors').hidden = true;
  lastBuilt = null;
  setToolbarStatus('Everything is cleared, including any saved draft.');
  form.elements.name.focus();
}

function onSaveDraftToggle(event) {
  if (event.target.checked) {
    saveDraft();
    setToolbarStatus('Draft saved on this device. It updates as you type. Untick to delete it.');
  } else {
    removeDraft();
    setToolbarStatus('Draft deleted from this device.');
  }
}

// ---------- events ----------

function onFormChange(event) {
  const target = event.target;
  if (target.getAttribute?.('aria-invalid') === 'true') target.removeAttribute('aria-invalid');
  const group = target.closest?.('fieldset[aria-invalid="true"]');
  if (group) group.removeAttribute('aria-invalid');

  const name = target.name;
  if (name === 'track' || name === 'subFunction') updateTrackDependent();
  if (name === 'reviewPeriod' || name === 'periodStartMonth') updatePeriodDependent();
  if (name === 'useStandardSections') updateStandardSections();
  scheduleRefresh();
}

function onClick(event) {
  const toggle = event.target.closest('.hint-toggle');
  if (toggle) {
    const hint = document.getElementById(toggle.getAttribute('aria-controls'));
    const open = toggle.getAttribute('aria-expanded') === 'true';
    toggle.setAttribute('aria-expanded', String(!open));
    hint.hidden = open;
    return;
  }

  const add = event.target.closest('[data-add]');
  if (add && !add.disabled) {
    const row = addRow(add.dataset.add, {}, add.dataset.quarter ?? null);
    updateTrackDependent();
    updatePeriodDependent();
    $('textarea, input, select', row)?.focus();
    scheduleRefresh();
    return;
  }

  const remove = event.target.closest('[data-remove]');
  if (remove) {
    const row = remove.closest('.row');
    const type = row.dataset.rowType;
    const quarter = row.dataset.quarter ?? null;
    row.remove();
    renumber(type, quarter);
    const addButton = type === 'contribution' ? $(`#add-${quarter}`) : $(ROW_TYPES[type].addButton);
    addButton.focus();
    scheduleRefresh();
  }
}

// ---------- start ----------

function init() {
  $('#sample-track').append(
    ...SAMPLE_TRACK_IDS.map((id) => el('option', { value: id, text: TRACKS.find((t) => t.id === id).name })),
  );
  buildProfile();
  buildFormSection();
  buildPreferences();
  buildRecallGuide();
  buildQuarters();
  buildMissAndNextYear();

  form.addEventListener('input', onFormChange);
  form.addEventListener('change', onFormChange);
  form.addEventListener('submit', onBuild);
  document.addEventListener('click', onClick);
  $('#load-sample').addEventListener('click', loadSample);
  $('#clear-all').addEventListener('click', clearAll);
  $('#save-draft').addEventListener('change', onSaveDraftToggle);
  $('#copy-prompt').addEventListener('click', copyPrompt);
  $('#download-prompt').addEventListener('click', downloadPrompt);

  const draft = readDraft();
  if (draft) {
    $('#save-draft').checked = true;
    applyInput(draft.input);
    const when = draft.savedAt ? new Date(draft.savedAt).toLocaleString() : 'earlier';
    setToolbarStatus(`Draft restored from this device (saved ${when}).`);
  } else {
    applyInput({});
  }
}

init();
