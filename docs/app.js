// UI logic only. Content lives in content.js; prompt rules live in promptBuilder.js.
// Privacy: no network calls, no cookies, no analytics. A draft is written to localStorage
// only while "Save draft on this device" is ticked, and "Clear all" removes it.
// No browser dialogs: confirmations are shown inline.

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
  WHERE_TO_FIND,
  exampleFor,
  recallGuideLines,
  onDeviceVoice,
  DEMO_VIDEO,
  TICKER_ITEMS,
  VOICE_TIP,
  BEFORE_YOU_SUBMIT,
} from './content.js';
import {
  buildPrompt,
  evidenceGaps,
  evidenceMeterText,
  parseSections,
  wordBudgets,
  quarterMonths,
  reviewPeriodStartMonth,
  profileChoices,
  skippedQuarters,
} from './promptBuilder.js';
import { sampleFor, SAMPLE_TRACK_IDS } from './samples.js';

const DRAFT_KEY = 'appraisal-prep-kit:draft:v1';
const MAX_EXTRA_ROWS = 6; // appreciation, people, certifications, skills
const COPIED_MS = 2000;
const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const SVG_NS = 'http://www.w3.org/2000/svg';
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const supportsFieldSizing = typeof CSS !== 'undefined' && CSS.supports?.('field-sizing', 'content');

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

// An icon from the inline sprite in index.html.
function icon(symbolId, className = 'icon') {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', className);
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const use = document.createElementNS(SVG_NS, 'use');
  use.setAttribute('href', `#${symbolId}`);
  svg.append(use);
  return svg;
}

const form = $('#appraisal-form');
const checkedValue = (name) => $(`input[name="${name}"]:checked`, form)?.value ?? '';
const currentTrack = () => checkedValue('track');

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
function makeField({ field, name, type = 'text', options = [], rows = 2, wide = false, required, key, autogrow = false, tall = false }) {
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
    const classes = [autogrow ? 'autogrow' : '', tall ? 'tall' : ''].filter(Boolean).join(' ') || null;
    control = el('textarea', { ...common, rows, className: classes });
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

function legendFor(field, isRequired, toggle) {
  return el('legend', {}, [
    el('span', { className: 'field-label' }, [el('span', {}, [FIELDS[field].label, ...(isRequired ? requiredMark() : [])]), toggle]),
  ]);
}

// A radio group (fieldset + legend) with a hint.
function makeChoiceGroup({ field, name, options, inline = false, required, id }) {
  const isRequired = required ?? FIELDS[field].required;
  const { toggle, hint, hintId } = hintParts(field, FIELDS[field].label);
  const choices = el('div', { className: `choices${inline ? ' inline' : ''}` },
    options.map((option) =>
      el('label', { className: 'check' }, [
        el('input', { type: 'radio', name, value: option.value, checked: option.checked, 'aria-describedby': hintId }),
        el('span', { text: option.label }),
      ]),
    ),
  );
  return el('fieldset', {
    className: 'choice-group field field-wide',
    id,
    'aria-describedby': hintId,
    'aria-required': isRequired ? 'true' : null,
    dataset: { fieldWrap: field },
  }, [legendFor(field, isRequired, toggle), hint, choices]);
}

// Clickable tiles: native radio buttons (arrow keys, screen readers) styled as cards.
function makeTileGroup({ field, name, id, variant, options }) {
  const isRequired = FIELDS[field].required;
  const { toggle, hint, hintId } = hintParts(field, FIELDS[field].label);
  const tiles = el('div', { className: `tiles tiles-${variant}` },
    options.map((option) => {
      const inputId = nextId(`${name}-${option.value}`);
      return el('label', { className: 'tile-option', for: inputId }, [
        el('input', { type: 'radio', id: inputId, name, value: option.value, 'aria-describedby': hintId }),
        el('span', { className: 'tile', dataset: option.accent ? { accent: option.accent } : {} }, [
          option.icon ? el('span', { className: 'tile-art' }, [icon(option.icon)]) : null,
          option.big ? el('span', { className: 'tile-big', text: option.big }) : null,
          el('span', { className: 'tile-text' }, [
            el('span', { className: 'tile-name', text: option.label }),
            option.sub ? el('span', { className: 'tile-sub', text: option.sub }) : null,
          ]),
          el('span', { className: 'tile-check' }, [icon('i-check')]),
        ]),
      ]);
    }),
  );
  return el('fieldset', {
    className: 'choice-group field field-wide',
    id,
    'aria-describedby': hintId,
    'aria-required': isRequired ? 'true' : null,
    dataset: { fieldWrap: field },
  }, [legendFor(field, isRequired, toggle), hint, tiles]);
}

// ---------- static sections ----------

function buildProfile() {
  const trackGroup = makeTileGroup({
    field: 'track',
    name: 'track',
    id: 'track-group',
    variant: 'track',
    // "Support & Run (Operations)" → name "Support & Run", second line "(Operations)".
    options: TRACKS.map((t) => {
      const [, main, sub] = t.name.match(/^(.*?)\s*(\(.*\))?$/);
      return { value: t.id, label: main, sub, icon: `t-${t.id}`, accent: t.id };
    }),
  });
  trackGroup.append(el('p', { className: 'track-look', id: 'track-look', 'aria-live': 'polite', hidden: true }));

  $('#profile-fields').append(
    makeField({ field: 'name', name: 'name' }).wrap,
    makeField({ field: 'roleTitle', name: 'roleTitle' }).wrap,
    trackGroup,
    makeField({
      field: 'subFunction',
      name: 'subFunction',
      type: 'select',
      options: [{ value: '', label: 'Choose your function', selected: true }, ...SUB_FUNCTIONS.map((s) => ({ value: s.id, label: s.name }))],
    }).wrap,
    makeField({ field: 'subFunctionOther', name: 'subFunctionOther' }).wrap,
    makeTileGroup({
      field: 'level',
      name: 'level',
      id: 'level-group',
      variant: 'level',
      options: LEVELS.map((l) => ({ value: l.id, big: `${l.years} yrs`, label: l.name, sub: l.id })),
    }),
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
      options: [{ value: 'formal', label: 'Formal' }, { value: 'plain', label: 'Plain', checked: true }],
    }),
    makeChoiceGroup({
      field: 'length',
      name: 'length',
      inline: true,
      options: [{ value: 'short', label: 'Short' }, { value: 'standard', label: 'Standard', checked: true }],
    }),
  );
  $$('#preference-fields .choice-group').forEach((group) => group.classList.remove('field-wide'));
}

// The guide's paragraphs and list items, in the order "Listen" reads them (recallGuideLines).
let guideNodes = [];

function buildRecallGuide() {
  const g = RECALL_GUIDE;
  const items = g.whereToLook.map((item) => el('li', {}, [el('strong', { text: `${item.label}:` }), ` ${item.text}`]));
  const before = [el('p', { className: 'guide-title', text: g.title }), el('p', { text: g.whereToLookTitle })];
  const after = [g.forEachItem, g.collectWidely, g.storyTip, g.privacy].map((t) => el('p', { text: t }));
  $('#recall-guide-body').append(...before, el('ul', { className: 'guide-list' }, items), ...after);
  guideNodes = [...before, ...items, ...after];
}

function buildMissAndNextYear() {
  $('#miss-fields').append(
    makeField({ field: 'miss', name: 'miss', type: 'textarea', wide: true, autogrow: true, tall: true }).wrap,
    makeField({ field: 'missChanged', name: 'missChanged', type: 'textarea', wide: true, autogrow: true, tall: true }).wrap,
  );
  $('#next-fields').append(
    makeField({ field: 'goals', name: 'goals', type: 'textarea', rows: 3, wide: true, autogrow: true, tall: true }).wrap,
    makeField({ field: 'certsPlanned', name: 'certsPlanned', type: 'textarea', rows: 2, wide: true, autogrow: true }).wrap,
    makeField({ field: 'aspiration', name: 'aspiration', wide: true }).wrap,
  );
  for (const name of ['goals', 'certsPlanned']) {
    $(`label[for="${form.elements[name].id}"]`).append(' ', el('span', { className: 'optional', text: '(one per line)' }));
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
      { field: 'what', key: 'what', type: 'textarea', rows: 2, wide: true, autogrow: true, tall: true },
      { field: 'result', key: 'result', type: 'textarea', rows: 1, autogrow: true },
      { field: 'evidence', key: 'evidence', type: 'textarea', rows: 1, autogrow: true },
      { field: 'situation', key: 'situation', type: 'textarea', rows: 1, wide: true, autogrow: true },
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
      { field: 'peopleEvidence', key: 'evidence', wide: true },
    ],
  },
  cert: {
    title: 'Certification',
    container: '#cert-rows',
    addButton: '#add-cert',
    fields: [{ field: 'certName', key: 'name' }, { field: 'certDate', key: 'date' }, { field: 'certEvidence', key: 'evidence' }],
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
  const grid = el('div', { className: 'grid' });
  for (const f of spec.fields) {
    const { wrap, control } = makeField({ ...f, options: f.options?.map((o) => ({ ...o })) });
    if (f.options) {
      $$('option', control).forEach((option, i) => { if (f.options[i].quarter) option.dataset.quarter = f.options[i].quarter; });
    }
    setControl(control, values[f.key]);
    grid.append(wrap);
  }
  const row = el('div', { className: 'row', role: 'group', dataset: { rowType: type, ...(quarter ? { quarter } : {}) } }, [
    el('div', { className: 'row-head' }, [
      el('p', { className: 'row-title' }),
      el('button', { type: 'button', className: 'btn-link', dataset: { remove: type }, text: 'Remove' }),
    ]),
    grid,
  ]);
  rowsContainer(type, quarter).append(row);
  renumber(type, quarter);
  return row;
}

function renumber(type, quarter) {
  const spec = ROW_TYPES[type];
  $$('.row', rowsContainer(type, quarter)).forEach((row, index) => {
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
    const full = $$('.row', $(`#rows-${quarter}`)).length >= MAX_CONTRIBUTIONS_PER_QUARTER;
    button.disabled = full;
    button.textContent = full
      ? `${quarter} is full (${MAX_CONTRIBUTIONS_PER_QUARTER} of ${MAX_CONTRIBUTIONS_PER_QUARTER})`
      : `Add a ${quarter} contribution`;
  }
  for (const spec of Object.values(ROW_TYPES)) {
    if (spec.addButton) $(spec.addButton).disabled = $$('.row', $(spec.container)).length >= MAX_EXTRA_ROWS;
  }
}

// "Skip this quarter": a switch (a native checkbox with role="switch") and an optional reason.
function skipSwitch(quarter) {
  const { toggle, hint, hintId } = hintParts('skipQuarter', `${FIELDS.skipQuarter.label} (${quarter})`);
  const control = el('label', { className: 'switch' }, [
    el('input', { type: 'checkbox', role: 'switch', id: `skip-${quarter}`, name: `skip-${quarter}`, dataset: { skip: quarter }, 'aria-describedby': hintId, 'aria-controls': `quarter-body-${quarter} skip-box-${quarter}` }),
    el('span', { className: 'switch-track', 'aria-hidden': 'true' }),
    el('span', {}, [FIELDS.skipQuarter.label, el('span', { className: 'visually-hidden', text: ` (${quarter})` })]),
  ]);
  return { head: el('div', { className: 'skip-control' }, [control, toggle]), hint };
}

function buildQuarters() {
  const box = $('#quarters');
  for (const quarter of QUARTERS) {
    const headingId = `h-${quarter}`;
    const skip = skipSwitch(quarter);
    const reason = makeField({ field: 'skipReason', name: `skipReason-${quarter}` });
    $('label', reason.wrap).append(el('span', { className: 'visually-hidden', text: ` for skipping ${quarter}` }), ' ', el('span', { className: 'optional', text: '(optional)' }));
    box.append(
      el('section', { className: 'quarter', 'aria-labelledby': headingId, dataset: { quarterBox: quarter } }, [
        el('div', { className: 'quarter-head' }, [
          el('h3', { id: headingId }, [
            el('span', { className: 'quarter-tag', text: quarter }),
            el('span', { className: 'quarter-months', dataset: { monthsFor: quarter } }),
            el('span', { className: 'skipped-tag', id: `skipped-tag-${quarter}`, text: 'Skipped', hidden: true }),
          ]),
          skip.head,
        ]),
        skip.hint,
        el('div', { className: 'skip-box', id: `skip-box-${quarter}`, hidden: true }, [
          reason.wrap,
          el('p', { className: 'skip-note', id: `skip-note-${quarter}`, 'aria-live': 'polite' }),
        ]),
        el('div', { className: 'quarter-body', id: `quarter-body-${quarter}` }, [
          el('div', { className: 'rows', id: `rows-${quarter}` }),
          el('button', { type: 'button', className: 'btn btn-secondary btn-add', id: `add-${quarter}`, dataset: { add: 'contribution', quarter } }),
        ]),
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

// ---------- auto-growing text areas ----------

function autogrow(textarea) {
  if (supportsFieldSizing || !textarea.classList.contains('autogrow')) return;
  textarea.style.height = 'auto';
  textarea.style.height = `${textarea.scrollHeight + 2}px`;
}
const autogrowAll = () => $$('textarea.autogrow', form).forEach(autogrow);

// ---------- reading and writing the whole form ----------

const isSkipped = (quarter) => Boolean(form.elements[`skip-${quarter}`]?.checked);
const skippedNow = () => QUARTERS.filter(isSkipped).map((quarter) => ({
  quarter,
  reason: form.elements[`skipReason-${quarter}`].value,
}));

const lines = (value) => value.split('\n').map((l) => l.trim()).filter(Boolean);

function collectInput() {
  const value = (name) => form.elements[name]?.value ?? '';
  const track = checkedValue('track');
  const reviewPeriod = checkedValue('reviewPeriod');
  return {
    profile: {
      name: value('name'),
      roleTitle: value('roleTitle'),
      track,
      subFunction: track === INTERNAL_TRACK_ID ? value('subFunction') : '',
      subFunctionOther: track === INTERNAL_TRACK_ID && value('subFunction') === OTHER_SUB_FUNCTION_ID ? value('subFunctionOther') : '',
      level: checkedValue('level'),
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
    // Rows in a skipped quarter are sent too: the prompt builder leaves them out and says so.
    contributions: readRows('contribution'),
    skippedQuarters: skippedNow(),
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
  const rate = $('#listen-rate').value;
  $$('.rows', form).forEach((container) => container.replaceChildren());
  form.reset();
  $('#listen-rate').value = rate; // a page setting, not an answer

  // Track and level tiles, review period and sub-function: every profile choice is set
  // from profileChoices (unit-tested against every sample), then the dependent parts refresh below.
  const choices = profileChoices(input);
  for (const name of ['name', 'roleTitle']) setControl(form.elements[name], profile[name]);
  setRadio('track', choices.track);
  setRadio('level', choices.level);
  setRadio('reviewPeriod', choices.reviewPeriod);
  setControl(form.elements.periodStartMonth, choices.periodStartMonth);
  setControl(form.elements.subFunction, choices.subFunction);
  setControl(form.elements.subFunctionOther, choices.subFunctionOther);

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

  for (const { quarter, reason } of skippedQuarters(input)) {
    form.elements[`skip-${quarter}`].checked = true;
    setControl(form.elements[`skipReason-${quarter}`], reason);
  }

  clearInvalid();
  updateTrackDependent();
  updatePeriodDependent();
  updateStandardSections();
  QUARTERS.forEach(updateSkip);
  autogrowAll();
  refreshLive();
}

function hasData() {
  return (
    $$('input[type="text"], textarea', form).some((c) => c.value.trim()) ||
    $$('select', form).some((s) => s.value && !s.closest('[data-ui]')) ||
    ['track', 'level', 'reviewPeriod'].some((name) => Boolean(checkedValue(name)))
  );
}

// True once the person has typed or clicked in the form (not just loaded an example).
let userEdited = false;

// ---------- dependent fields ----------

function showField(fieldKey, visible) {
  const wrap = $(`[data-field-wrap="${fieldKey}"]`, form);
  if (wrap) wrap.hidden = !visible;
}

function updateTrackDependent() {
  const trackId = currentTrack();
  const track = TRACKS.find((t) => t.id === trackId);
  const internal = trackId === INTERNAL_TRACK_ID;
  showField('subFunction', internal);
  showField('subFunctionOther', internal && form.elements.subFunction.value === OTHER_SUB_FUNCTION_ID);

  // Hero accent, hero illustration and "what managers look for".
  if (track) document.documentElement.dataset.track = track.id;
  else delete document.documentElement.dataset.track;
  $('#hero-art-svg use').setAttribute('href', `#t-${track ? track.id : 'default'}`);
  const look = track ? `What managers look for in this track: ${track.metrics}.` : '';
  for (const node of [$('#hero-track'), $('#track-look')]) {
    node.textContent = look;
    node.hidden = !track;
  }

  // Examples follow the selected track.
  for (const node of $$('[data-example-for]')) {
    node.textContent = `Example: ${exampleFor(node.dataset.exampleFor, trackId)}`;
  }
  for (const control of $$('input[type="text"][data-field], textarea[data-field]', form)) {
    control.placeholder = `e.g. ${exampleFor(control.dataset.field, trackId)}`;
  }
  if (track && SAMPLE_TRACK_IDS.includes(track.id)) $('#sample-track').value = track.id;
}

function updatePeriodDependent() {
  const period = checkedValue('reviewPeriod');
  showField('periodStartMonth', period === OTHER_REVIEW_PERIOD_ID);
  const months = quarterMonths(reviewPeriodStartMonth({
    reviewPeriod: period,
    periodStartMonth: form.elements.periodStartMonth.value,
  }));
  for (const node of $$('[data-months-for]')) {
    node.textContent = months ? months[node.dataset.monthsFor] : '';
  }
  for (const option of $$('option[data-quarter]', form)) {
    const q = option.dataset.quarter;
    option.textContent = months ? `${q} (${months[q]})` : q;
  }
  $('#period-reminder').textContent = months
    ? ''
    : 'Choose your review period in Profile to see the months for each quarter.';
}

// A skipped quarter collapses: its rows hide, and the reason field shows.
function updateSkip(quarter) {
  const skipped = isSkipped(quarter);
  $(`#quarter-body-${quarter}`).hidden = skipped;
  $(`#skip-box-${quarter}`).hidden = !skipped;
  $(`#skipped-tag-${quarter}`).hidden = !skipped;
  const kept = $$('.row', $(`#rows-${quarter}`)).filter((row) => Object.values(readRow(row)).some((v) => v.trim())).length;
  $(`#skip-note-${quarter}`).textContent = !skipped ? '' : kept > 0
    ? `Not counted as a gap. Your ${kept} ${quarter} contribution${kept === 1 ? ' is' : 's are'} kept here but left out of the prompt while this quarter is skipped.`
    : 'Not counted as a gap. The prompt will say this quarter was skipped.';
}

function updateStandardSections() {
  form.elements.sectionsText.disabled = form.elements.useStandardSections.checked;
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
  if (!$('#output').hidden) $('#stale-note').hidden = JSON.stringify(input) === lastBuilt;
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

// ---------- inline confirm (no browser dialogs) ----------

function showInlineConfirm(box, { message, confirmLabel, onConfirm, returnFocus }) {
  const messageId = nextId('confirm-msg');
  const close = () => {
    box.hidden = true;
    box.replaceChildren();
    returnFocus?.focus();
  };
  const yes = el('button', { type: 'button', className: 'btn btn-primary btn-small', text: confirmLabel });
  const no = el('button', { type: 'button', className: 'btn btn-secondary btn-small', text: 'Cancel' });
  yes.addEventListener('click', () => { box.hidden = true; box.replaceChildren(); onConfirm(); });
  no.addEventListener('click', close);
  box.onkeydown = (event) => { if (event.key === 'Escape') close(); };
  box.setAttribute('role', 'group');
  box.setAttribute('aria-labelledby', messageId);
  box.replaceChildren(el('p', { id: messageId, text: message }), yes, no);
  box.hidden = false;
  yes.focus();
}

// ---------- errors ----------

function clearInvalid() {
  $$('[aria-invalid="true"]', form).forEach((node) => node.removeAttribute('aria-invalid'));
}

// The prompt builder numbers contributions without the skipped quarters, so skip them here too.
function contributionTarget(message) {
  const rows = $$('.row[data-row-type="contribution"]', form).filter((row) => !isSkipped(row.dataset.quarter));
  const nonBlank = rows.filter((row) => Object.values(readRow(row)).some((v) => v.trim()));
  const match = message.match(/^Contribution (\d+)/);
  if (match) {
    const row = nonBlank[Number(match[1]) - 1];
    if (row) return $('[data-key="what"]', row);
  }
  const emptyWhat = rows.map((row) => $('[data-key="what"]', row)).find((c) => !c.value.trim());
  const open = QUARTERS.find((q) => !isSkipped(q));
  return emptyWhat ?? (open ? $(`#add-${open}`) : $('#skip-Q1'));
}

function groupTarget(groupId) {
  const group = $(`#${groupId}`);
  return { mark: group, focus: $('input:checked', group) ?? $('input[type="radio"]', group), anchor: group };
}

function errorTarget(error) {
  switch (error.field) {
    case 'track': return groupTarget('track-group');
    case 'level': return groupTarget('level-group');
    case 'reviewPeriod': return groupTarget('review-period');
    case 'formSections':
      return { mark: form.elements.sectionsText, focus: form.elements.sectionsText };
    case 'contributions': {
      const target = contributionTarget(error.message);
      return { mark: target.tagName === 'TEXTAREA' ? target : null, focus: target };
    }
    default: {
      const control = form.elements[error.field];
      return control?.tagName ? { mark: control, focus: control } : { mark: null, focus: null };
    }
  }
}

function showErrors(errors) {
  clearInvalid();
  const box = $('#errors');
  const items = errors.map((error) => {
    const { mark, focus, anchor } = errorTarget(error);
    if (mark) mark.setAttribute('aria-invalid', 'true');
    const anchorId = (anchor ?? focus)?.id ?? 'appraisal-form';
    const link = el('a', { href: `#${anchorId}`, className: 'error-link', text: error.message });
    link.addEventListener('click', (event) => {
      event.preventDefault();
      focus?.focus({ preventScroll: true });
      (anchor ?? focus)?.scrollIntoView({ block: 'center', behavior: reducedMotion() ? 'auto' : 'smooth' });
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
  const notes = $('#notes'); // non-blocking advice, such as fewer than 3 contributions
  notes.replaceChildren(...result.notes.map((n) => el('p', { text: n })));
  notes.hidden = result.notes.length === 0;
  const warnings = $('#warnings');
  warnings.replaceChildren(...result.warnings.map((w) => el('p', { text: w })));
  warnings.hidden = result.warnings.length === 0;
  $('#copy-status').textContent = '';
  $('#stale-note').hidden = true;
  lastBuilt = JSON.stringify(input);
  output.hidden = false;
  $('#h-output').focus({ preventScroll: true });
  output.scrollIntoView({ block: 'start', behavior: reducedMotion() ? 'auto' : 'smooth' });
}

let copiedTimer = null;
function showCopied() {
  const button = $('#copy-prompt');
  button.textContent = 'Copied ✓';
  $('#copy-status').textContent = 'Copied. Now paste it into your AI assistant.';
  clearTimeout(copiedTimer);
  copiedTimer = setTimeout(() => {
    button.textContent = 'Copy';
    $('#copy-status').textContent = '';
  }, COPIED_MS);
}

async function copyPrompt() {
  const textarea = $('#prompt-text');
  try {
    await navigator.clipboard.writeText(textarea.value);
    showCopied();
  } catch {
    textarea.focus();
    textarea.select();
    let copied = false;
    try { copied = document.execCommand('copy'); } catch { copied = false; }
    if (copied) showCopied();
    else $('#copy-status').textContent = 'The prompt is selected. Press Ctrl+C (or Cmd+C on a Mac) to copy it.';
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

// ---------- examples, draft, clear ----------

function loadExample(trackId) {
  const sample = sampleFor(trackId);
  if (!sample) return;
  applyInput(sample);
  userEdited = false;
  $('#output').hidden = true;
  $('#errors').hidden = true;
  const track = TRACKS.find((t) => t.id === trackId);
  setToolbarStatus(`Showing the ${track.name} example. Replace it with your own facts.`);
}

function onSeeExample() {
  const trackId = $('#sample-track').value;
  if (userEdited && hasData()) {
    showInlineConfirm($('#sample-confirm'), {
      message: 'This will replace your answers.',
      confirmLabel: 'Replace',
      onConfirm: () => { loadExample(trackId); $('#load-sample').focus(); },
      returnFocus: $('#load-sample'),
    });
    return;
  }
  loadExample(trackId);
}

function clearEverything() {
  removeDraft();
  $('#save-draft').checked = false;
  applyInput({});
  userEdited = false;
  $('#prompt-text').value = '';
  $('#output').hidden = true;
  $('#errors').hidden = true;
  lastBuilt = null;
  setToolbarStatus('Everything is cleared, including any saved draft.');
  form.elements.name.focus();
}

function onClearAll() {
  if (!hasData() && !readDraft()) {
    setToolbarStatus('There is nothing to clear.');
    return;
  }
  showInlineConfirm($('#clear-confirm'), {
    message: 'This clears every answer and any draft saved on this device.',
    confirmLabel: 'Clear everything',
    onConfirm: clearEverything,
    returnFocus: $('#clear-all'),
  });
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
  if (target.closest?.('[data-ui]')) return; // page settings such as the reading speed, not answers
  if (event.isTrusted) userEdited = true;
  if (target.getAttribute?.('aria-invalid') === 'true') target.removeAttribute('aria-invalid');
  const group = target.closest?.('fieldset[aria-invalid="true"]');
  if (group) group.removeAttribute('aria-invalid');
  if (target.tagName === 'TEXTAREA') autogrow(target);

  const name = target.name;
  if (name === 'track' || name === 'subFunction') updateTrackDependent();
  if (name === 'reviewPeriod' || name === 'periodStartMonth') updatePeriodDependent();
  if (name === 'useStandardSections') updateStandardSections();
  if (target.dataset?.skip) updateSkip(target.dataset.skip);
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
    if (quarter) updateSkip(quarter);
    (type === 'contribution' ? $(`#add-${quarter}`) : $(ROW_TYPES[type].addButton)).focus();
    scheduleRefresh();
  }
}

// ---------- "Listen": read the recall guide aloud ----------
// Uses the browser's own speechSynthesis with an on-device voice only (localService), so the
// text is never sent to an online voice. Only the guide is read, never the person's answers.
// Pause cancels and remembers the line; Resume starts that line again (pause() is unreliable
// on some browsers). If there is no speech or no on-device voice, the controls stay hidden.

const speech = { voice: null, lines: [], index: 0, state: 'idle', run: 0 };
const synth = () => window.speechSynthesis;

const pickVoice = () => onDeviceVoice(synth().getVoices(), document.documentElement.lang || 'en');

function markReading(index) {
  guideNodes.forEach((node, i) => node.classList.toggle('reading', i === index));
}

const LISTEN_LABELS = {
  idle: ['🔊', 'Listen', 'Listen to the recall guide'],
  playing: ['⏸', 'Pause', 'Pause reading'],
  paused: ['▶', 'Resume', 'Resume reading'],
};

function setListenState(state, status) {
  speech.state = state;
  const [symbol, text, label] = LISTEN_LABELS[state];
  const play = $('#listen-play');
  play.replaceChildren(el('span', { 'aria-hidden': 'true', text: symbol }), ` ${text}`);
  play.setAttribute('aria-label', label);
  const stop = $('#listen-stop');
  if (state === 'idle' && document.activeElement === stop) play.focus();
  stop.hidden = state === 'idle';
  if (status !== undefined) $('#listen-status').textContent = status;
}

function speakFrom(index) {
  const run = ++speech.run;
  synth().cancel();
  speech.index = index;
  const next = () => {
    if (run !== speech.run) return;
    if (speech.index >= speech.lines.length) {
      stopListening('Finished reading the recall guide.');
      return;
    }
    const utterance = new SpeechSynthesisUtterance(speech.lines[speech.index]);
    utterance.voice = speech.voice;
    utterance.lang = speech.voice.lang;
    utterance.rate = Number($('#listen-rate').value) || 1;
    utterance.onend = () => {
      if (run !== speech.run) return;
      speech.index += 1;
      next();
    };
    utterance.onerror = (event) => {
      if (run !== speech.run || event.error === 'interrupted' || event.error === 'canceled') return;
      stopListening('Sorry, your browser could not read the guide aloud.');
    };
    markReading(speech.index);
    synth().speak(utterance);
  };
  next();
}

function stopListening(status = 'Stopped.') {
  speech.run += 1;
  synth().cancel();
  speech.index = 0;
  markReading(-1);
  setListenState('idle', status);
}

function onListenPlay() {
  if (speech.state === 'playing') {
    speech.run += 1; // the cancelled line must not move us on
    synth().cancel();
    setListenState('paused', 'Paused.');
    return;
  }
  const from = speech.state === 'paused' ? speech.index : 0;
  $('#recall-guide').open = true;
  speech.lines = recallGuideLines();
  setListenState('playing', from === 0 ? 'Reading the recall guide aloud.' : 'Reading resumed.');
  speakFrom(from);
}

function onListenRate() {
  if (speech.state === 'playing') speakFrom(speech.index); // restart this line at the new speed
}

function initListen() {
  const box = $('#listen');
  if (!('speechSynthesis' in window) || typeof window.SpeechSynthesisUtterance !== 'function') return;
  const update = () => {
    if (speech.state !== 'idle') return;
    speech.voice = pickVoice();
    box.hidden = !speech.voice;
  };
  setListenState('idle');
  update();
  if (typeof synth().addEventListener === 'function') synth().addEventListener('voiceschanged', update);
  else synth().onvoiceschanged = update;
  $('#listen-play').addEventListener('click', onListenPlay);
  $('#listen-stop').addEventListener('click', () => stopListening());
  $('#listen-rate').addEventListener('change', onListenRate);
  window.addEventListener('pagehide', () => { if (speech.state !== 'idle') stopListening(); });
}

// ---------- "Where to find this" chips ----------
// A small popover that opens on hover, focus or tap. Esc closes it. Hover can move onto the
// popover without closing it, and a click or tap pins it open until clicked again.

const where = { open: null, pinned: false, timer: null };
const whereParts = (chip) => ({ wrap: chip.closest('.where'), pop: document.getElementById(chip.getAttribute('aria-controls')) });

function openWhere(chip, { pin = false } = {}) {
  clearTimeout(where.timer);
  if (where.open && where.open !== chip) closeWhere();
  if (where.open !== chip) {
    chip.setAttribute('aria-expanded', 'true');
    whereParts(chip).pop.hidden = false;
    where.open = chip;
    where.pinned = false;
  }
  if (pin) where.pinned = true;
}

function closeWhere() {
  clearTimeout(where.timer);
  if (!where.open) return;
  where.open.setAttribute('aria-expanded', 'false');
  whereParts(where.open).pop.hidden = true;
  where.open = null;
  where.pinned = false;
}

function buildWhereChips() {
  for (const head of $$('[data-where]')) {
    const tip = WHERE_TO_FIND[head.dataset.where];
    const title = [...$('h2', head).childNodes].filter((n) => !n.classList?.contains('num')).map((n) => n.textContent).join('').trim();
    const popId = `where-${head.dataset.where}`;
    const chip = el('button', {
      type: 'button',
      className: 'where-chip',
      'aria-expanded': 'false',
      'aria-controls': popId,
      'aria-label': `Where to find this: ${title}`,
    }, [el('span', { 'aria-hidden': 'true', text: '💡' }), ' Where to find this']);
    const pop = el('div', { id: popId, className: 'where-pop', hidden: true }, [
      el('p', { className: 'where-title', text: `Where to find this: ${title}` }),
      el('ul', {}, tip.items.map((item) => el('li', { text: item }))),
      tip.tip ? el('p', { className: 'where-tip', text: tip.tip }) : null,
    ]);
    const wrap = el('div', { className: 'where' }, [chip, pop]);
    head.append(wrap);

    chip.addEventListener('click', () => {
      if (where.open === chip && where.pinned) closeWhere();
      else openWhere(chip, { pin: true });
    });
    wrap.addEventListener('pointerenter', (event) => { if (event.pointerType === 'mouse') openWhere(chip); });
    wrap.addEventListener('pointerleave', (event) => {
      if (event.pointerType !== 'mouse' || where.open !== chip) return;
      clearTimeout(where.timer);
      where.timer = setTimeout(() => { if (!where.pinned && where.open === chip) closeWhere(); }, 250);
    });
    wrap.addEventListener('focusin', () => openWhere(chip));
    wrap.addEventListener('focusout', (event) => {
      if (where.open === chip && !wrap.contains(event.relatedTarget)) closeWhere();
    });
  }
  document.addEventListener('keydown', (event) => {
    // Focus stays where it is (the popover has nothing focusable), so it does not reopen.
    if (event.key === 'Escape' && where.open) closeWhere();
  });
  // A tap or click anywhere else closes it.
  document.addEventListener('pointerdown', (event) => {
    if (where.open && !whereParts(where.open).wrap.contains(event.target)) closeWhere();
  });
}

// ---------- highlights ticker ----------

// Builds the ticker from content.js. The first list is what screen readers get; the second is
// an aria-hidden, inert copy so the scroll can loop without a gap.
function buildTicker() {
  const fill = (list) => list.replaceChildren(...TICKER_ITEMS.map((item) => el('li', {}, [el('span', { text: item.text })])));
  fill($('#ticker-list'));
  fill($('#ticker-copy'));
  $('#ticker-toggle').addEventListener('click', toggleTicker);
}

// ---------- demo video ----------

// The one "▶ Watch the 30-second demo" button, under the hero's example picker. It shows only
// when DEMO_VIDEO.available is true (that is, docs/media/demo.mp4 exists).
function initDemo() {
  const button = $('#demo-open');
  button.hidden = !DEMO_VIDEO.available;
  button.addEventListener('click', openDemo);
  const dialog = $('#demo-dialog');
  $('#demo-close').addEventListener('click', () => dialog.close());
  // Clicking the backdrop (outside the dialog box) closes it. Esc closes it natively.
  dialog.addEventListener('click', (event) => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    const inside = event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;
    if (!inside) dialog.close();
  });
  dialog.addEventListener('close', resetDemo);
}

// Pause and rewind, and show the poster again, however the dialog was closed (✕, Esc, outside).
function resetDemo() {
  const video = $('#demo-video');
  video.pause();
  if (!video.getAttribute('src')) return;
  video.currentTime = 0;
  video.load();
}

// Checks to do on the AI's draft, listed under the prompt output.
function buildBeforeSubmit() {
  $('#before-submit-list').replaceChildren(...BEFORE_YOU_SUBMIT.map((text) => el('li', { text })));
}

// ---------- voice tip (touch screens only) ----------

// Keeps one VOICE_TIP line under the first visible text box of each form section. Rows can be
// added or removed and a skipped quarter hides its rows, so the tip follows the first box.
// The CSS shows the tips only on touch screens. The page never uses the microphone or any
// speech-recognition API: the tip points to the phone keyboard's own mic.
const TEXT_BOX = 'input[type="text"], textarea';

function placeVoiceTips() {
  for (const section of $$('section.card', form)) {
    const box = $$(TEXT_BOX, section).find((control) => !control.closest('[hidden]'));
    let tip = $('.voice-tip', section);
    if (!box) {
      if (tip) tip.remove();
      continue;
    }
    if (tip && tip.previousElementSibling === box) continue;
    if (!tip) tip = el('p', { className: 'voice-tip', text: VOICE_TIP });
    box.after(tip);
  }
}

function initVoiceTips() {
  placeVoiceTips();
  let queued = false;
  new MutationObserver(() => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      placeVoiceTips();
    });
  }).observe(form, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
}

// The creator card's gold highlight glows once when it scrolls into view, then stays lit.
// The glow is a CSS animation that runs only without reduced motion; with reduced motion
// (or no IntersectionObserver) the card is simply lit.
function initCreatorCard() {
  const card = $('#creator-card');
  if (!('IntersectionObserver' in window)) { card.classList.add('is-lit'); return; }
  const observer = new IntersectionObserver((entries) => {
    if (entries.some((entry) => entry.isIntersecting)) {
      card.classList.add('is-lit');
      observer.disconnect();
    }
  }, { threshold: 0.5 });
  observer.observe(card);
}

function toggleTicker() {
  const paused = $('#ticker').classList.toggle('is-paused');
  $('.ticker-toggle-icon').textContent = paused ? '▶' : '⏸';
  $('#ticker-toggle-label').textContent = paused ? 'Play highlights' : 'Pause highlights';
}

// Opens the demo in a dialog. The video loads only now, from this site, and never autoplays.
function openDemo() {
  if (!DEMO_VIDEO.available) return;
  const video = $('#demo-video');
  if (!video.getAttribute('src')) {
    if (DEMO_VIDEO.poster) video.poster = DEMO_VIDEO.poster;
    video.src = DEMO_VIDEO.src;
  }
  $('#demo-dialog').showModal();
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
  buildWhereChips();
  initListen();
  buildTicker();
  initDemo();
  initCreatorCard();
  buildBeforeSubmit();

  form.addEventListener('input', onFormChange);
  form.addEventListener('change', onFormChange);
  form.addEventListener('submit', onBuild);
  document.addEventListener('click', onClick);
  $('#load-sample').addEventListener('click', onSeeExample);
  $('#clear-all').addEventListener('click', onClearAll);
  $('#save-draft').addEventListener('change', onSaveDraftToggle);
  $('#copy-prompt').addEventListener('click', copyPrompt);
  $('#download-prompt').addEventListener('click', downloadPrompt);

  const draft = readDraft();
  if (draft) {
    $('#save-draft').checked = true;
    applyInput(draft.input);
    userEdited = true; // a saved draft is the person's own work
    const when = draft.savedAt ? new Date(draft.savedAt).toLocaleString() : 'earlier';
    setToolbarStatus(`Draft restored from this device (saved ${when}).`);
  } else {
    applyInput({});
  }
  initVoiceTips(); // after the first rows exist
}

init();
