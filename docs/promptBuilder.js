// Pure functions that turn the form inputs into a ready-to-paste AI prompt.
// No DOM, no storage, no network: the page and the tests call these directly.

import {
  LEVELS,
  TRACKS,
  SUB_FUNCTIONS,
  STANDARD_SECTIONS,
  MONTHS,
  QUARTERS,
  REVIEW_PERIODS,
  OTHER_REVIEW_PERIOD_ID,
  INTERNAL_TRACK_ID,
  OTHER_SUB_FUNCTION_ID,
  MAX_CONTRIBUTIONS_PER_QUARTER,
  MIN_CONTRIBUTIONS_TOTAL,
  RECOMMENDED_CONTRIBUTIONS_TOTAL,
  NO_CONTRIBUTIONS_ERROR,
  FEW_CONTRIBUTIONS_NOTE,
} from './content.js';

// Word budget: base = 300 words × weight, kept between 40 and 150 words.
export const WORDS_AT_FULL_WEIGHT = 300;
export const MIN_SECTION_WORDS = 40;
export const MAX_SECTION_WORDS = 150;
export const ADD_EVIDENCE_TAG = '[add evidence]';
export const NO_INPUT = 'No input given';
export const NO_SKIP_REASON = 'no reason given';
export const ADD_DATE_TAG = '[add date]';
export const ADD_TARGET_TAG = '[add target]';
// A form section whose name mentions next year or goals takes the next-year goals,
// so the separate "Next year goals" output part is dropped.
const NEXT_YEAR_SECTION = /\bnext[\s-]*year\b|\bgoals?\b/i;
const WEIGHT_TOLERANCE = 0.5; // percentage points, so 33.3 × 3 still counts as 100%

// ---------- small helpers ----------

function text(value) {
  if (value === null || value === undefined) return '';
  return String(value).replace(/\s+/g, ' ').trim();
}

function list(value) {
  if (Array.isArray(value)) return value.map(text).filter(Boolean);
  const single = text(value);
  return single ? [single] : [];
}

function formatWeight(weight) {
  return `${Math.round(weight * 10) / 10}%`;
}

function isBlank(item, keys) {
  return !item || keys.every((key) => !text(item[key]));
}

function yesNo(value) {
  if (typeof value === 'boolean') return value;
  return ['yes', 'y', 'true'].includes(text(value).toLowerCase());
}

const CONTRIBUTION_KEYS = ['what', 'result', 'evidence', 'situation'];
const APPRECIATION_KEYS = ['from', 'forWhat', 'evidence'];
const PEOPLE_KEYS = ['who', 'how', 'result', 'evidence'];

// ---------- quarters ----------

function isMonth(value) {
  return Number.isInteger(value) && value >= 1 && value <= 12;
}

// Start month (1–12) for a profile's review period choice, or null if there is no valid choice.
// There is no default: the user must choose.
export function reviewPeriodStartMonth(profile) {
  const id = text(profile?.reviewPeriod).toLowerCase();
  const period = REVIEW_PERIODS.find((p) => p.id === id);
  if (!period) return null;
  if (period.id === OTHER_REVIEW_PERIOD_ID) {
    const raw = profile?.periodStartMonth;
    const month = raw === undefined || raw === null || raw === '' ? NaN : Number(raw);
    return isMonth(month) ? month : null;
  }
  return period.startMonth;
}

// Month ranges for Q1–Q4 when the review period starts in `startMonth` (1–12).
// Returns null for anything that is not a month, rather than guessing one.
export function quarterMonths(startMonth) {
  if (!isMonth(startMonth)) return null;
  const ranges = {};
  QUARTERS.forEach((quarter, index) => {
    const first = (startMonth - 1 + index * 3) % 12;
    const last = (first + 2) % 12;
    ranges[quarter] = `${MONTHS[first]}–${MONTHS[last]}`;
  });
  return ranges;
}

// ---------- form sections and word budgets ----------

// Reads "Delivery 40%, Quality 20%; People: 20%" into [{ name, weight }].
// A section without a number gets weight null.
export function parseSections(sectionsText) {
  if (sectionsText === null || sectionsText === undefined) return [];
  return String(sectionsText)
    .split(/[,;\n]+/)
    .map((part) => text(part))
    .filter(Boolean)
    .map((part) => {
      const match = part.match(/^(.*?)[\s:=(–-]*(\d+(?:\.\d+)?)\s*%?\s*\)?$/);
      if (match && text(match[1])) {
        return { name: text(match[1]), weight: Number(match[2]) };
      }
      return { name: part, weight: null };
    });
}

// sections: [{ name, weight }] where weight is a percentage (40 means 40%) or null.
// Returns { sections: [{ name, weight, words }], totalWeight, warnings }.
export function wordBudgets(sections) {
  const warnings = [];
  const clean = (Array.isArray(sections) ? sections : [])
    .map((section) => ({
      name: text(section?.name),
      weight:
        typeof section?.weight === 'number' && Number.isFinite(section.weight) && section.weight >= 0
          ? section.weight
          : null,
    }))
    .filter((section) => section.name);

  if (clean.length === 0) {
    return { sections: [], totalWeight: 0, warnings: ['No form sections were given.'] };
  }

  const given = clean.filter((section) => section.weight !== null);
  const missing = clean.filter((section) => section.weight === null);

  if (given.length === 0) {
    // No weights at all: split evenly.
    const share = 100 / clean.length;
    clean.forEach((section) => { section.weight = share; });
  } else if (missing.length > 0) {
    const givenTotal = given.reduce((sum, section) => sum + section.weight, 0);
    const share = Math.max(0, 100 - givenTotal) / missing.length;
    missing.forEach((section) => { section.weight = share; });
    warnings.push(
      `${missing.length} section(s) have no weightage (${missing.map((s) => s.name).join(', ')}). ` +
        `They share the remaining ${formatWeight(Math.max(0, 100 - givenTotal))} equally. Check your form.`,
    );
  }

  const totalWeight = clean.reduce((sum, section) => sum + section.weight, 0);
  if (Math.abs(totalWeight - 100) > WEIGHT_TOLERANCE) {
    warnings.push(
      `Your section weightage adds up to ${formatWeight(totalWeight)}, not 100%. ` +
        'Word budgets use the numbers as given. Check the weightage on your form.',
    );
  }

  return {
    sections: clean.map((section) => ({
      name: section.name,
      weight: section.weight,
      words: Math.min(
        MAX_SECTION_WORDS,
        Math.max(MIN_SECTION_WORDS, Math.round((WORDS_AT_FULL_WEIGHT * section.weight) / 100)),
      ),
    })),
    totalWeight,
    warnings,
  };
}

// ---------- input normalising ----------

// Skipped quarters: [{ quarter: 'Q2', reason: 'Joined mid-year' }] (a plain 'Q2' also works).
// Returns a Map of quarter → reason, in Q1 → Q4 order.
function skippedQuarterMap(value) {
  const given = new Map();
  for (const entry of Array.isArray(value) ? value : []) {
    const quarter = text(typeof entry === 'string' ? entry : entry?.quarter).toUpperCase();
    if (QUARTERS.includes(quarter) && !given.has(quarter)) {
      given.set(quarter, typeof entry === 'string' ? '' : text(entry?.reason));
    }
  }
  return new Map(QUARTERS.filter((q) => given.has(q)).map((q) => [q, given.get(q)]));
}

function normalise(input) {
  const source = input && typeof input === 'object' ? input : {};
  const profile = source.profile ?? {};
  const form = source.form ?? {};
  const preferences = source.preferences ?? {};
  const learning = source.learning ?? {};
  const miss = source.miss ?? {};
  const nextYear = source.nextYear ?? {};

  const skipped = skippedQuarterMap(source.skippedQuarters);
  const allContributions = (Array.isArray(source.contributions) ? source.contributions : [])
    .filter((item) => !isBlank(item, CONTRIBUTION_KEYS))
    .map((item) => ({
      quarter: text(item.quarter).toUpperCase(),
      what: text(item.what),
      result: text(item.result),
      evidence: text(item.evidence),
      situation: text(item.situation),
    }));

  return {
    profile: {
      name: text(profile.name),
      roleTitle: text(profile.roleTitle),
      track: text(profile.track),
      subFunction: text(profile.subFunction),
      subFunctionOther: text(profile.subFunctionOther),
      level: text(profile.level),
      reviewPeriod: text(profile.reviewPeriod).toLowerCase(),
      startMonth: reviewPeriodStartMonth(profile), // null when not chosen or invalid
    },
    form: {
      useStandardSections: Boolean(form.useStandardSections),
      // Keep line breaks: parseSections splits on them.
      sectionsText: typeof form.sectionsText === 'string' ? form.sectionsText.trim() : '',
    },
    preferences: {
      mentionClientNames: yesNo(preferences.mentionClientNames),
      tone: text(preferences.tone).toLowerCase() === 'formal' ? 'formal' : 'plain',
      length: text(preferences.length).toLowerCase() === 'short' ? 'short' : 'standard',
    },
    skipped,
    // A skipped quarter's contributions are left out (and reported as a warning).
    contributions: allContributions.filter((item) => !skipped.has(item.quarter)),
    leftOut: allContributions.filter((item) => skipped.has(item.quarter)),
    appreciation: (Array.isArray(source.appreciation) ? source.appreciation : [])
      .filter((item) => !isBlank(item, APPRECIATION_KEYS))
      .map((item) => ({
        quarter: text(item.quarter).toUpperCase(),
        from: text(item.from),
        forWhat: text(item.forWhat),
        evidence: text(item.evidence),
      })),
    people: (Array.isArray(source.people) ? source.people : [])
      .filter((item) => !isBlank(item, PEOPLE_KEYS))
      .map((item) => ({
        when: text(item.when).toUpperCase(),
        who: text(item.who),
        how: text(item.how),
        result: text(item.result),
        evidence: text(item.evidence),
      })),
    learning: {
      certifications: (Array.isArray(learning.certifications) ? learning.certifications : [])
        .map((cert) => ({ name: text(cert?.name), date: text(cert?.date), evidence: text(cert?.evidence) }))
        .filter((cert) => cert.name),
      skills: (Array.isArray(learning.skills) ? learning.skills : [])
        .map((skill) => ({ skill: text(skill?.skill), appliedWhere: text(skill?.appliedWhere) }))
        .filter((skill) => skill.skill),
    },
    miss: { what: text(miss.what), changed: text(miss.changed) },
    nextYear: {
      goals: list(nextYear.goals),
      certifications: list(nextYear.certifications),
      aspiration: text(nextYear.aspiration),
    },
  };
}

// The profile choices the page selects for an input: track and level tiles, review period,
// start month and sub-function. "See an example" and draft restore both use this.
// A value that is not recognised comes back as '', so no tile is left half-selected.
export function profileChoices(input) {
  const { profile } = normalise(input);
  const known = (items, id) => (items.some((item) => item.id === id) ? id : '');
  const track = known(TRACKS, profile.track);
  const reviewPeriod = known(REVIEW_PERIODS, profile.reviewPeriod);
  const subFunction = track === INTERNAL_TRACK_ID ? known(SUB_FUNCTIONS, profile.subFunction) : '';
  return {
    track,
    level: known(LEVELS, profile.level),
    reviewPeriod,
    periodStartMonth: reviewPeriod === OTHER_REVIEW_PERIOD_ID && profile.startMonth ? String(profile.startMonth) : '',
    subFunction,
    subFunctionOther: subFunction === OTHER_SUB_FUNCTION_ID ? profile.subFunctionOther : '',
  };
}

// Skipped quarters for an input, in Q1 → Q4 order: [{ quarter, reason }].
export function skippedQuarters(input) {
  return [...normalise(input).skipped].map(([quarter, reason]) => ({ quarter, reason }));
}

// Gives every item a stable ID: Q2-C1 (contribution), Q2-A1 (appreciation),
// Q2-P1 (people), Y-P1 (people, whole year), Y-CERT1 (certification). Items keep their input order within a quarter.
function withIds(data) {
  const byQuarter = {};
  QUARTERS.forEach((quarter) => {
    byQuarter[quarter] = {
      contributions: data.contributions
        .filter((item) => item.quarter === quarter)
        .map((item, index) => ({ ...item, id: `${quarter}-C${index + 1}` })),
      appreciation: data.appreciation
        .filter((item) => item.quarter === quarter)
        .map((item, index) => ({ ...item, id: `${quarter}-A${index + 1}` })),
      people: data.people
        .filter((item) => item.when === quarter)
        .map((item, index) => ({ ...item, id: `${quarter}-P${index + 1}` })),
    };
  });
  const appreciationNoQuarter = data.appreciation
    .filter((item) => !QUARTERS.includes(item.quarter))
    .map((item, index) => ({ ...item, id: `Y-A${index + 1}` }));
  const peopleWholeYear = data.people
    .filter((item) => !QUARTERS.includes(item.when))
    .map((item, index) => ({ ...item, id: `Y-P${index + 1}` }));
  const certifications = data.learning.certifications.map((cert, index) => ({ ...cert, id: `Y-CERT${index + 1}` }));
  return { byQuarter, appreciationNoQuarter, peopleWholeYear, certifications };
}

// ---------- validation ----------

// Returns a list of { field, message }. An empty list means the input can be built.
export function validateInput(input) {
  if (!input || typeof input !== 'object') {
    return [{ field: 'form', message: 'No answers were given. Fill in the form first.' }];
  }
  const data = normalise(input);
  const errors = [];
  const add = (field, message) => errors.push({ field, message });

  if (!data.profile.roleTitle) add('roleTitle', 'Role title is required.');

  if (!data.profile.track) {
    add('track', `Track is required. Choose one of: ${TRACKS.map((t) => t.name).join('; ')}.`);
  } else if (!TRACKS.some((t) => t.id === data.profile.track)) {
    add('track', `Track "${data.profile.track}" is not recognised.`);
  }

  if (!data.profile.level) {
    add('level', `Level is required. Choose one of: ${LEVELS.map((l) => `${l.id} ${l.name}`).join('; ')}.`);
  } else if (!LEVELS.some((l) => l.id === data.profile.level)) {
    add('level', `Level "${data.profile.level}" is not recognised.`);
  }

  if (data.profile.track === INTERNAL_TRACK_ID && data.profile.subFunction) {
    if (!SUB_FUNCTIONS.some((s) => s.id === data.profile.subFunction)) {
      add('subFunction', `Sub-function "${data.profile.subFunction}" is not recognised.`);
    } else if (data.profile.subFunction === OTHER_SUB_FUNCTION_ID && !data.profile.subFunctionOther) {
      add('subFunctionOther', 'You chose "Other" as your sub-function. Type its name.');
    }
  }

  const periodNames = REVIEW_PERIODS.map((p) => `"${p.label}"`).join(', ');
  if (!data.profile.reviewPeriod) {
    add('reviewPeriod', `Review period is required. Choose one of: ${periodNames}.`);
  } else if (!REVIEW_PERIODS.some((p) => p.id === data.profile.reviewPeriod)) {
    add('reviewPeriod', `Review period "${data.profile.reviewPeriod}" is not recognised. Choose one of: ${periodNames}.`);
  } else if (data.profile.startMonth === null) {
    add('periodStartMonth', 'You chose "Other start month". Choose the month your review period starts in (January to December).');
  }

  if (!data.form.useStandardSections && data.form.sectionsText && parseSections(data.form.sectionsText).length === 0) {
    add('formSections', 'Could not read any sections from your form text. Use a format like "Delivery 40%, Quality 20%".');
  }

  data.contributions.forEach((item, index) => {
    const label = `Contribution ${index + 1}${QUARTERS.includes(item.quarter) ? ` (${item.quarter})` : ''}`;
    if (!QUARTERS.includes(item.quarter)) add('contributions', `${label}: choose a quarter (Q1, Q2, Q3 or Q4).`);
    if (!item.what) add('contributions', `${label}: "What I did" is required.`);
  });

  QUARTERS.forEach((quarter) => {
    const count = data.contributions.filter((item) => item.quarter === quarter).length;
    if (count > MAX_CONTRIBUTIONS_PER_QUARTER) {
      add('contributions', `${quarter} has ${count} contributions. The limit is ${MAX_CONTRIBUTIONS_PER_QUARTER} per quarter; keep your strongest ${MAX_CONTRIBUTIONS_PER_QUARTER}.`);
    }
  });

  if (data.contributions.length < MIN_CONTRIBUTIONS_TOTAL) {
    const leftOut = data.leftOut.length > 0
      ? ` Contributions in skipped quarters do not count; ${data.leftOut.length} ${data.leftOut.length === 1 ? 'is' : 'are'} left out.`
      : '';
    add('contributions', `${NO_CONTRIBUTIONS_ERROR}${leftOut}`);
  }

  return errors;
}

// ---------- goal dates ----------

// A goal counts as dated when it mentions a quarter (Q1–Q4), a month, a year (2027, FY27),
// or "by" followed by a time word ("by year-end", "by the end of the quarter", "by mid-year").
// "by half" is not a date: "half" alone is an amount, not a time. An ongoing time span
// ("all year", "every month", "quarterly", "year-round") also counts as dated.
const QUARTER_WORD = /\bQ[1-4]\b/i;
const MONTH_WORD = /\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b\.?/i;
const MAY_MONTH = /\bMay\b/; // capital M only, so the verb "may" does not count
const YEAR_WORD = /\b(?:19|20)\d{2}\b|\bFY\s?\d{2,4}\b/i;
const BY_TIME_WORD = /\bby\s+(?:the\s+)?(?:end\s+of\s+(?:the\s+)?|start\s+of\s+(?:the\s+)?|mid[-\s]?|next\s+|this\s+)?(?:year(?:[-\s]end)?|year-end|quarter(?:[-\s]end)?|month(?:[-\s]end)?|week|h[12]|half[-\s]year|spring|summer|autumn|fall|winter)\b/i;
const ONGOING_SPAN = /\b(?:all|full|whole)\s+year\b|\bthroughout\s+the\s+year\b|\b(?:every|each)\s+(?:month|quarter|week)\b|\b(?:monthly|quarterly)\b|\byear[-\s]round\b/i;

export function goalHasDate(goal) {
  const value = text(goal);
  return [QUARTER_WORD, MONTH_WORD, MAY_MONTH, YEAR_WORD, BY_TIME_WORD, ONGOING_SPAN].some((pattern) => pattern.test(value));
}

// ---------- goal targets ----------

// A goal needs a target when it uses a change verb (reduce, increase, improve, grow, cut, raise,
// lower, learn, strengthen, enhance, better) without a number or a percentage.
// Counts as a number: a digit that is not part of a code or a date (P1, Q3, FY27 and 2027 do
// not count), or a number word such as "half", "double" or "zero".
// Goals without a change verb ("Publish the design standards", "Earn TOGAF Foundation") are
// named deliverables, which already have a target.
const CHANGE_VERB = /\b(?:reduc\w*|increas\w*|improv\w*|grow\w*|grew|cut|cuts|cutting|rais\w*|lower\w*|learn\w*|strengthen\w*|enhanc\w*|better\w*)\b/i;
const NUMBER_DIGIT = /(?<![A-Za-z\d])(?!(?:19|20)\d{2}(?!\d))\d/;
const NUMBER_WORD = /\b(?:zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty|thirty|forty|fifty|hundred|half|double|triple|third|tenfold|twofold)\b/i;

export function goalNeedsTarget(goal) {
  const value = text(goal);
  return CHANGE_VERB.test(value) && !NUMBER_DIGIT.test(value) && !NUMBER_WORD.test(value);
}

// ---------- evidence gaps ----------

// Lists items (contributions, appreciation, people and certifications) with no evidence, and
// quarters with no input. Labels are the item's full text, never shortened. Next-year goals,
// skills and the miss never take evidence, so they are never listed here. Next-year goals with
// no date are listed separately, in undatedGoals, and goals with no measurable target in
// untargetedGoals.
// A skipped quarter is not a gap: it is listed in skippedQuarters, never in emptyQuarters.
// Returns { total, withEvidence, missing: [{ id, quarter, kind, label }], emptyQuarters, skippedQuarters, undatedGoals, untargetedGoals }.
export function evidenceGaps(input) {
  const data = normalise(input);
  const { byQuarter, appreciationNoQuarter, peopleWholeYear, certifications } = withIds(data);
  const items = [];
  const appreciationLabel = (item) => `Appreciation from ${item.from || 'someone'}${item.forWhat ? ` for ${item.forWhat}` : ''}`;
  const peopleLabel = (item) => `People: ${[item.who, item.how].filter(Boolean).join(', ') || item.result}`;
  const addPeople = (item, quarter) =>
    items.push({ id: item.id, quarter, kind: 'people', label: peopleLabel(item), evidence: item.evidence });

  QUARTERS.forEach((quarter) => {
    byQuarter[quarter].contributions.forEach((item) =>
      items.push({ id: item.id, quarter, kind: 'contribution', label: item.what || 'Contribution', evidence: item.evidence }),
    );
    byQuarter[quarter].appreciation.forEach((item) =>
      items.push({ id: item.id, quarter, kind: 'appreciation', label: appreciationLabel(item), evidence: item.evidence }),
    );
    byQuarter[quarter].people.forEach((item) => addPeople(item, quarter));
  });
  appreciationNoQuarter.forEach((item) =>
    items.push({ id: item.id, quarter: null, kind: 'appreciation', label: appreciationLabel(item), evidence: item.evidence }),
  );
  peopleWholeYear.forEach((item) => addPeople(item, null));
  certifications.forEach((cert) =>
    items.push({ id: cert.id, quarter: null, kind: 'certification', label: `Certification: ${cert.name}${cert.date ? ` (${cert.date})` : ''}`, evidence: cert.evidence }),
  );

  const missing = items
    .filter((item) => !item.evidence)
    .map(({ id, quarter, kind, label }) => ({ id, quarter, kind, label }));

  const emptyQuarters = QUARTERS.filter((quarter) => {
    if (data.skipped.has(quarter)) return false;
    const q = byQuarter[quarter];
    return q.contributions.length + q.appreciation.length + q.people.length === 0;
  });
  const skipped = [...data.skipped].map(([quarter, reason]) => ({ quarter, reason }));

  const undatedGoals = data.nextYear.goals.filter((goal) => !goalHasDate(goal));
  const untargetedGoals = data.nextYear.goals.filter(goalNeedsTarget);

  return { total: items.length, withEvidence: items.length - missing.length, missing, emptyQuarters, skippedQuarters: skipped, undatedGoals, untargetedGoals };
}

// Text for the page's evidence meter, e.g. "9 of 12 items have evidence".
export function evidenceMeterText(gaps) {
  return `${gaps.withEvidence} of ${gaps.total} ${gaps.total === 1 ? 'item has' : 'items have'} evidence`;
}

// ---------- prompt ----------

function formSections(data) {
  const warnings = [];
  let sections;
  if (data.form.useStandardSections) {
    sections = STANDARD_SECTIONS.map((name) => ({ name, weight: null }));
  } else if (data.form.sectionsText) {
    sections = parseSections(data.form.sectionsText);
  } else {
    sections = STANDARD_SECTIONS.map((name) => ({ name, weight: null }));
    warnings.push('No form sections were given, so the standard sections are used.');
  }
  const budgets = wordBudgets(sections);
  return { budgets, warnings: [...warnings, ...budgets.warnings] };
}

function contributionLine(item) {
  const parts = [`[${item.id}] Did: ${item.what}`];
  if (item.situation) parts.push(`Situation: ${item.situation}`);
  parts.push(`Result: ${item.result || 'none given'}`);
  parts.push(`Evidence: ${item.evidence || 'none given'}`);
  return `- ${parts.join(' | ')}`;
}

function appreciationLine(item) {
  return `- [${item.id}] From: ${item.from || 'not given'} | For: ${item.forWhat || 'not given'} | Evidence: ${item.evidence || 'none given'}`;
}

function peopleLine(item) {
  return `- [${item.id}] Who: ${item.who || 'not given'} | How: ${item.how || 'not given'} | Result: ${item.result || 'none given'} | Evidence: ${item.evidence || 'none given'}`;
}

// Builds the prompt. Never throws on bad input: returns { ok: false, errors } instead.
// On success returns { ok: true, prompt, warnings, notes, budgets, gaps, errors: [] }.
// `notes` are friendly, non-blocking advice (fewer than 3 contributions); `warnings` flag input problems.
export function buildPrompt(input) {
  const errors = validateInput(input);
  if (errors.length > 0) {
    return { ok: false, errors, warnings: [], notes: [], prompt: null, budgets: null, gaps: null };
  }

  const data = normalise(input);
  const level = LEVELS.find((l) => l.id === data.profile.level);
  const track = TRACKS.find((t) => t.id === data.profile.track);
  const subFunction =
    track.id === INTERNAL_TRACK_ID ? SUB_FUNCTIONS.find((s) => s.id === data.profile.subFunction) : null;
  const months = quarterMonths(data.profile.startMonth);
  const period = REVIEW_PERIODS.find((p) => p.id === data.profile.reviewPeriod);
  const periodName =
    period.id === OTHER_REVIEW_PERIOD_ID
      ? `${MONTHS[data.profile.startMonth - 1]} – ${MONTHS[(data.profile.startMonth + 10) % 12]}`
      : period.label.replace(/\s*\(.*\)$/, '');
  const { budgets, warnings } = formSections(data);
  for (const [quarter] of data.skipped) {
    const count = data.leftOut.filter((item) => item.quarter === quarter).length;
    if (count > 0) {
      warnings.push(`${quarter} is skipped, so its ${count} contribution${count === 1 ? ' was' : 's were'} left out of the prompt. Turn off "Skip this quarter" to include ${count === 1 ? 'it' : 'them'}.`);
    }
  }
  const skipLine = (quarter) => `${quarter}: skipped (${data.skipped.get(quarter) || NO_SKIP_REASON}).`;
  const gaps = evidenceGaps(input);
  const { byQuarter, appreciationNoQuarter, peopleWholeYear, certifications } = withIds(data);
  const goalsSection = budgets.sections.find((section) => NEXT_YEAR_SECTION.test(section.name)) ?? null;
  const maxBullets = data.preferences.length === 'short' ? 3 : 5;

  const out = [];
  const line = (value = '') => out.push(value);

  line('# Help me write my self-appraisal');
  line();
  line('## Your role');
  line('Act as an experienced people manager and writing coach who helps employees write crisp, honest appraisals.');
  line();
  line('## Who will read it');
  line('My manager reviews many appraisals. They read the top 3 lines first, then look for proof. Make those 3 lines count and make every claim easy to check.');
  line();

  line('## About me');
  line(`- Name: ${data.profile.name || 'not given'}`);
  line(`- Role: ${data.profile.roleTitle}`);
  line(`- Track: ${track.name}`);
  if (subFunction) {
    const subName = subFunction.id === OTHER_SUB_FUNCTION_ID ? data.profile.subFunctionOther : subFunction.name;
    line(`- Sub-function: ${subName}`);
  }
  line(`- Level: ${level.id} ${level.name} (${level.years} years)`);
  line(`- Review period: ${periodName}. ${QUARTERS.map((q) => `${q} = ${months[q]}`).join(', ')}`);
  line(`- What a manager wants to see at my level: ${level.emphasis}.`);
  line(`- Typical metrics and proof for my track: ${track.metrics}.`);
  if (subFunction && subFunction.focus) line(`- Focus for my function: ${subFunction.focus}.`);
  line();

  const rules = [
    'Use only the facts I give below. Never invent numbers, names, dates or achievements. If something is missing, leave it out or flag it; do not guess.',
    `Never add dates, years, deadlines or targets I didn't give. If a next-year goal has no date or target, write ${ADD_DATE_TAG} or ${ADD_TARGET_TAG}.`,
    `A goal that already has a number, percentage, count, named deliverable or certification already has a target. Write ${ADD_TARGET_TAG} only when a goal has no measurable outcome (e.g. 'progress toward a role').`,
    `Tag any claim without evidence ${ADD_EVIDENCE_TAG}. Keep the claim, but never make up proof for it.`,
    `Next-year goals, skills learned and the miss never take an evidence tag. Goal bullets do not end with (Evidence: …); show ${ADD_DATE_TAG} or ${ADD_TARGET_TAG} inline only where one is missing. Never list goals, skills or the miss under items with no evidence.`,
    "Use evidence only exactly as I wrote it for that item. Never reuse one item's evidence for another, and never invent a generic label such as 'Certification'.",
    "Keep each result exactly as strong as I stated it (e.g. 'fell' must not become 'eliminated'). Do not calculate new figures such as percentages; quote mine.",
    'The Situation is background only. Never claim it was solved, removed or ended unless my Result says so.',
    'State the miss exactly as I wrote it. Do not soften it, excuse it, or reframe it as a strength.',
    "Don't add words that judge the outcome (smooth, seamless, successful, successfully, significant, major) unless I used them.",
  ];
  if (!data.preferences.mentionClientNames) {
    rules.push('Mask client names: do not name any client. Replace every client name with a neutral description, such as "a European retail client".');
  }
  rules.push(
    'Impact first, active voice, no buzzwords (for example "synergy", "passionate", "rockstar").',
    'Do not repeat the same achievement across sections. Put each one where it fits best. Use each input ID in one section only. The Top 5 list may repeat.',
    'Every input must appear in the sections. If one does not fit any section, put it in the closest section; never drop it, especially certifications and the miss. The Top 5 list may leave things out.',
    `If a section has no input, write one line: "${NO_INPUT}". Never pad it.`,
    ...(data.skipped.size > 0
      ? ['A quarter marked "skipped" is not a gap: I had nothing to report for it. Do not list it in "Before you submit" and do not fill it with anything.']
      : []),
    data.preferences.tone === 'formal'
      ? 'Tone: formal and professional, in plain English.'
      : 'Tone: plain and direct, as if I were telling my manager in person.',
    data.preferences.length === 'short'
      ? `Length: short. Up to ${maxBullets} bullets per section; use fewer when inputs are thin. Stay well inside each word budget.`
      : `Length: standard. Up to ${maxBullets} bullets per section; use fewer when inputs are thin. Stay within each word budget.`,
  );
  line('## Rules (follow all of them)');
  rules.forEach((rule, index) => line(`${index + 1}. ${rule}`));
  line();

  const goalsRule = `use only the dates and targets I gave, and write ${ADD_DATE_TAG} or ${ADD_TARGET_TAG} where one is missing, inline; no evidence tag`;
  let part = 0;
  const partLine = (value) => line(`${++part}. ${value}`);
  line('## Output format');
  partLine('**30-second manager view:** exactly 3 lines.');
  line('   Line 1: who I am and my biggest result.');
  line("   Line 2: one second key result only (not two joined together), followed by only that result's evidence in brackets.");
  line('   Line 3: what I will do next year.');
  partLine(`**Section by section**, in my form's order below, up to ${maxBullets} bullets each (fewer when inputs are thin). Each bullet ends with (Evidence: …), or (Evidence: ${ADD_EVIDENCE_TAG}) if I gave none; goal, skill and miss bullets take no evidence tag. Word budget per section:`);
  budgets.sections.forEach((section) =>
    line(`   - ${section.name} (${formatWeight(section.weight)}): up to ${section.words} words`),
  );
  if (goalsSection) {
    line(`   Put my next-year goals in "${goalsSection.name}": specific and measurable; ${goalsRule}. Do not write a separate next-year goals part.`);
  }
  partLine('**Top 5 achievements of the year**, ranked, strongest first.');
  if (!goalsSection) {
    partLine(`**Next year goals:** specific and measurable; ${goalsRule}.`);
  }
  partLine(`**Before you submit:** list every ${ADD_EVIDENCE_TAG}, ${ADD_DATE_TAG} and ${ADD_TARGET_TAG} item, plus any quarter with no input. Show each item's full text; never shorten it with "…". From my inputs, these already need attention:`);
  if (gaps.missing.length > 0) {
    line('   Items with no evidence yet:');
    gaps.missing.forEach((item) => line(`   - [${item.id}] ${item.label}`));
  } else {
    line('   Items with no evidence yet: none in my inputs.');
  }
  if (gaps.undatedGoals.length > 0) {
    line(`   Goals with no date yet (write ${ADD_DATE_TAG} for each):`);
    gaps.undatedGoals.forEach((goal) => line(`   - ${goal}`));
  } else if (data.nextYear.goals.length > 0) {
    line('   Goals with no date yet: none in my inputs.');
  }
  if (gaps.untargetedGoals.length > 0) {
    line(`   Goals with no measurable target (write ${ADD_TARGET_TAG} for each):`);
    gaps.untargetedGoals.forEach((goal) => line(`   - ${goal}`));
  } else if (data.nextYear.goals.length > 0) {
    line('   Goals with no measurable target: none in my inputs.');
  }
  line(`   Quarters with no input: ${gaps.emptyQuarters.length > 0 ? gaps.emptyQuarters.join(', ') : 'none'}.`);
  line();
  line(`Output only the ${part} parts above. No introduction, closing advice or offers to help.`);
  line();

  line('## My inputs, by quarter (Q1 → Q4)');
  line('IDs in [brackets] are for reference. Use them only in "Before you submit".');
  QUARTERS.forEach((quarter) => {
    const q = byQuarter[quarter];
    line();
    line(`### ${quarter} (${months[quarter]})`);
    if (data.skipped.has(quarter)) line(skipLine(quarter));
    else if (q.contributions.length + q.appreciation.length + q.people.length === 0) {
      line(`${NO_INPUT}.`);
      return;
    }
    if (q.contributions.length > 0) {
      line('Contributions:');
      q.contributions.forEach((item) => line(contributionLine(item)));
    }
    if (q.appreciation.length > 0) {
      line('Appreciation:');
      q.appreciation.forEach((item) => line(appreciationLine(item)));
    }
    if (q.people.length > 0) {
      line('People:');
      q.people.forEach((item) => line(peopleLine(item)));
    }
  });
  line();

  line('## Across the year');
  if (appreciationNoQuarter.length > 0) {
    line('Appreciation (quarter not given):');
    appreciationNoQuarter.forEach((item) => line(appreciationLine(item)));
  }
  line('People (whole year):');
  if (peopleWholeYear.length > 0) peopleWholeYear.forEach((item) => line(peopleLine(item)));
  else line(`- ${NO_INPUT}.`);

  line('Learning:');
  const { skills } = data.learning;
  if (certifications.length + skills.length === 0) line(`- ${NO_INPUT}.`);
  certifications.forEach((cert) =>
    line(`- [${cert.id}] Certification: ${cert.name}${cert.date ? ` (${cert.date})` : ''} | Evidence: ${cert.evidence || 'none given'}`),
  );
  skills.forEach((skill) => line(`- Skill: ${skill.skill} | Applied in: ${skill.appliedWhere || 'not given'}`));

  line('One miss and what changed:');
  if (!data.miss.what && !data.miss.changed) line(`- ${NO_INPUT}.`);
  else {
    line(`- Miss: ${data.miss.what || 'not given'}`);
    line(`- What changed: ${data.miss.changed || 'not given'}`);
  }

  line('Next year:');
  const { goals, certifications: certsPlanned, aspiration } = data.nextYear;
  if (goals.length + certsPlanned.length === 0 && !aspiration) line(`- ${NO_INPUT}.`);
  else {
    line(`- Goals: ${goals.length > 0 ? goals.join('; ') : NO_INPUT}`);
    line(`- Certifications planned: ${certsPlanned.length > 0 ? certsPlanned.join('; ') : NO_INPUT}`);
    line(`- Role aspiration: ${aspiration || NO_INPUT}`);
  }

  return {
    ok: true,
    errors: [],
    warnings,
    notes: data.contributions.length < RECOMMENDED_CONTRIBUTIONS_TOTAL ? [FEW_CONTRIBUTIONS_NOTE] : [],
    prompt: out.join('\n'),
    budgets,
    gaps,
  };
}
