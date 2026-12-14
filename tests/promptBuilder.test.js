// Tests for the prompt builder, run with `node --test`.
// Each describe() block maps to one check in the Tests section of CLAUDE.md.
// Expected phrases are written out here on purpose (not imported from the code),
// so that deleting a rule from the code makes a test fail.

import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  buildPrompt,
  wordBudgets,
  evidenceGaps,
  evidenceMeterText,
  parseSections,
  quarterMonths,
  reviewPeriodStartMonth,
  validateInput,
  profileChoices,
  skippedQuarters,
  goalHasDate,
  goalNeedsTarget,
} from '../docs/promptBuilder.js';
import {
  LEVELS, TRACKS, SUB_FUNCTIONS, STANDARD_SECTIONS, RECALL_GUIDE, FIELDS, WHERE_TO_FIND,
  exampleFor, recallGuideLines, onDeviceVoice, TICKER_ITEMS, DEMO_VIDEO, VOICE_TIP,
  NO_CONTRIBUTIONS_ERROR, FEW_CONTRIBUTIONS_NOTE, BEFORE_YOU_SUBMIT,
} from '../docs/content.js';
import { sampleFor, SAMPLE_TRACK_IDS } from '../docs/samples.js';

const THIS_FILE = fileURLToPath(import.meta.url);
const ROOT = path.resolve(path.dirname(THIS_FILE), '..');
const PERSONA_DIR = path.join(ROOT, 'tests', 'personas');

const personas = readdirSync(PERSONA_DIR)
  .filter((file) => file.endsWith('.json'))
  .sort()
  .map((file) => JSON.parse(readFileSync(path.join(PERSONA_DIR, file), 'utf8')));

const clone = (value) => structuredClone(value);
const persona = (id) => personas.find((p) => p.id.startsWith(id));

// Text between two markers in the prompt.
function between(prompt, start, end) {
  const from = prompt.indexOf(start);
  assert.notEqual(from, -1, `marker not found: ${start}`);
  const to = end ? prompt.indexOf(end, from + start.length) : prompt.length;
  assert.notEqual(to, -1, `marker not found: ${end}`);
  return prompt.slice(from, to);
}

function build(input) {
  const result = buildPrompt(input);
  assert.equal(result.ok, true, `expected a prompt, got errors: ${JSON.stringify(result.errors)}`);
  return result;
}

// ---------------------------------------------------------------------------

describe('Golden personas', () => {
  test('there are exactly the 6 personas CLAUDE.md asks for, all fictional', () => {
    const found = personas.map((p) => `${p.input.profile.level} ${p.input.profile.track} ${p.input.profile.subFunction ?? ''}`.trim());
    assert.deepEqual(found.sort(), [
      'L1 support-run',
      'L2 development',
      'L2 internal talent-acquisition',
      'L3 architecture',
      'L3 internal global-mobility',
      'L4 delivery-management',
    ]);
    for (const p of personas) assert.equal(p.fictional, true, `${p.id} must be marked fictional`);
  });

  test('every persona builds a prompt without errors', () => {
    for (const p of personas) build(p.input);
  });

  test('every persona sets a review period, with a mix of April and January', () => {
    const periods = personas.map((p) => p.input.profile.reviewPeriod);
    for (const [i, period] of periods.entries()) {
      assert.ok(['apr-mar', 'jan-dec'].includes(period), `${personas[i].id} has review period "${period}"`);
    }
    assert.ok(periods.includes('apr-mar') && periods.includes('jan-dec'), 'need both April and January personas');
  });
});

describe('Check 1: correct level emphasis and track metrics', () => {
  for (const p of personas) {
    test(p.persona, () => {
      const { prompt } = build(p.input);
      const level = LEVELS.find((l) => l.id === p.input.profile.level);
      const track = TRACKS.find((t) => t.id === p.input.profile.track);

      assert.ok(prompt.includes(p.expect.levelEmphasis), `missing level emphasis "${p.expect.levelEmphasis}"`);
      assert.ok(prompt.includes(p.expect.trackMetric), `missing track metric "${p.expect.trackMetric}"`);
      assert.ok(prompt.includes(level.emphasis), 'missing the full level emphasis');
      assert.ok(prompt.includes(track.metrics), 'missing the full track metrics');
      assert.ok(prompt.includes(`${level.id} ${level.name}`), 'missing the level name');

      for (const other of LEVELS.filter((l) => l.id !== level.id)) {
        assert.ok(!prompt.includes(other.emphasis), `wrong level emphasis included: ${other.id}`);
      }
      for (const other of TRACKS.filter((t) => t.id !== track.id)) {
        assert.ok(!prompt.includes(other.metrics), `wrong track metrics included: ${other.id}`);
      }

      if (p.expect.subFunctionName) {
        assert.ok(prompt.includes(`Sub-function: ${p.expect.subFunctionName}`), 'missing sub-function name');
        assert.ok(prompt.includes(p.expect.subFunctionFocus), 'missing sub-function focus metrics');
      } else {
        assert.ok(!prompt.includes('Sub-function:'), 'sub-function shown for a non-internal track');
      }
    });
  }
});

describe('Check 2: the no-invent rule and the [add evidence] rule are present', () => {
  for (const p of personas) {
    test(p.persona, () => {
      const { prompt } = build(p.input);
      assert.ok(prompt.includes('Use only the facts I give below.'), 'missing "use only the facts"');
      assert.ok(prompt.includes('Never invent numbers, names, dates or achievements.'), 'missing the no-invent rule');
      assert.ok(prompt.includes('Tag any claim without evidence [add evidence].'), 'missing the [add evidence] rule');
      assert.ok(prompt.includes('(Evidence: [add evidence])'), 'output format does not use the [add evidence] tag');
    });
  }
});

describe('Check 3: items without evidence appear in the "Before you submit" list', () => {
  for (const p of personas) {
    test(p.persona, () => {
      const { prompt } = build(p.input);
      const gaps = evidenceGaps(p.input);
      assert.deepEqual(gaps.missing.map((item) => item.id), p.expect.missingEvidence);
      assert.deepEqual(gaps.emptyQuarters, p.expect.emptyQuarters);
      assert.equal(gaps.withEvidence, p.expect.evidenceCount.withEvidence);
      assert.equal(gaps.total, p.expect.evidenceCount.total);
      assert.equal(
        evidenceMeterText(gaps),
        `${p.expect.evidenceCount.withEvidence} of ${p.expect.evidenceCount.total} items have evidence`,
      );

      const checklist = between(prompt, '**Before you submit:**', '## My inputs');
      assert.ok(checklist.includes('[add evidence]'), 'checklist does not ask for [add evidence] items');
      for (const id of p.expect.missingEvidence) {
        assert.ok(checklist.includes(`[${id}]`), `item ${id} has no evidence but is not in "Before you submit"`);
      }

      // Items that do have evidence must not be listed.
      const listedIds = [...checklist.matchAll(/\[((?:Q[1-4]|Y)-(?:[CAP]|CERT)\d+)\]/g)].map((m) => m[1]);
      assert.deepEqual(listedIds, p.expect.missingEvidence);

      const quarters = p.expect.emptyQuarters.length > 0 ? p.expect.emptyQuarters.join(', ') : 'none';
      assert.ok(checklist.includes(`Quarters with no input: ${quarters}.`), 'empty quarters not listed correctly');
    });
  }
});

describe('Check 4: client masking instruction present for names = No, absent for names = Yes', () => {
  const hasMasking = (prompt) =>
    prompt.includes('Mask client names') && prompt.includes('a European retail client');
  const hasAnyMasking = (prompt) => /mask/i.test(prompt) || prompt.includes('a European retail client');

  for (const p of personas) {
    test(`${p.persona} (names = ${p.input.preferences.mentionClientNames})`, () => {
      const { prompt } = build(p.input);
      if (p.expect.masking) assert.ok(hasMasking(prompt), 'masking instruction missing');
      else assert.ok(!hasAnyMasking(prompt), 'masking instruction present although names = Yes');
    });
  }

  test('flipping the choice flips the instruction, for every persona', () => {
    for (const p of personas) {
      for (const [value, expected] of [['no', true], ['yes', false], [false, true], [true, false]]) {
        const input = clone(p.input);
        input.preferences.mentionClientNames = value;
        const { prompt } = build(input);
        assert.equal(hasMasking(prompt), expected, `${p.id}, names = ${value}`);
        if (!expected) assert.ok(!hasAnyMasking(prompt), `${p.id}: leftover masking text`);
      }
    }
  });

  test('a missing choice defaults to masking (the safer option)', () => {
    const input = clone(persona('2').input);
    delete input.preferences.mentionClientNames;
    assert.ok(hasMasking(build(input).prompt));
  });
});

describe('Check 5: wordBudgets follows 300 × weight with 40/150 limits, and warns when weightage is not 100%', () => {
  const words = (sections) => wordBudgets(sections).sections.map((s) => s.words);

  test('base = 300 words × weight', () => {
    assert.deepEqual(
      words([{ name: 'A', weight: 40 }, { name: 'B', weight: 20 }, { name: 'C', weight: 20 }, { name: 'D', weight: 20 }]),
      [120, 60, 60, 60],
    );
    assert.deepEqual(words([{ name: 'A', weight: 35 }, { name: 'B', weight: 25 }, { name: 'C', weight: 40 }]), [105, 75, 120]);
  });

  test('minimum 40 words', () => {
    assert.deepEqual(
      words([{ name: 'A', weight: 70 }, { name: 'B', weight: 10 }, { name: 'C', weight: 5 }, { name: 'D', weight: 13 }, { name: 'E', weight: 2 }]),
      [150, 40, 40, 40, 40],
    );
    assert.deepEqual(words([{ name: 'A', weight: 86 }, { name: 'B', weight: 14 }]), [150, 42]);
  });

  test('maximum 150 words', () => {
    assert.deepEqual(words([{ name: 'A', weight: 50 }, { name: 'B', weight: 50 }]), [150, 150]);
    assert.deepEqual(words([{ name: 'A', weight: 60 }, { name: 'B', weight: 40 }]), [150, 120]);
    assert.deepEqual(words([{ name: 'A', weight: 100 }]), [150]);
  });

  test('weightage that adds up to 100% gives no warning', () => {
    assert.deepEqual(wordBudgets([{ name: 'A', weight: 60 }, { name: 'B', weight: 40 }]).warnings, []);
    assert.deepEqual(wordBudgets([{ name: 'A', weight: 33.3 }, { name: 'B', weight: 33.3 }, { name: 'C', weight: 33.4 }]).warnings, []);
  });

  test('weightage that does not add up to 100% gives a clear warning', () => {
    for (const [sections, total] of [
      [[{ name: 'A', weight: 50 }, { name: 'B', weight: 40 }], '90%'],
      [[{ name: 'A', weight: 70 }, { name: 'B', weight: 40 }], '110%'],
    ]) {
      const result = wordBudgets(sections);
      assert.equal(result.warnings.length, 1);
      assert.match(result.warnings[0], new RegExp(`adds up to ${total}, not 100%`));
    }
  });

  test('sections without weights share evenly; standard sections get 50 words each', () => {
    const result = wordBudgets(STANDARD_SECTIONS.map((name) => ({ name, weight: null })));
    assert.deepEqual(result.sections.map((s) => s.words), [50, 50, 50, 50, 50, 50]);
    assert.deepEqual(result.warnings, []);
  });

  test('a mix of weighted and unweighted sections is warned about', () => {
    const result = wordBudgets([{ name: 'A', weight: 60 }, { name: 'B', weight: null }]);
    assert.deepEqual(result.sections.map((s) => s.words), [150, 120]);
    assert.match(result.warnings.join(' '), /no weightage/);
  });

  test('parseSections reads commas, semicolons, new lines and brackets', () => {
    assert.deepEqual(parseSections('Delivery 40%, Quality: 20%; People (20%)\nLearning - 20'), [
      { name: 'Delivery', weight: 40 },
      { name: 'Quality', weight: 20 },
      { name: 'People', weight: 20 },
      { name: 'Learning', weight: 20 },
    ]);
    assert.deepEqual(parseSections('Client / stakeholder impact'), [{ name: 'Client / stakeholder impact', weight: null }]);
  });

  for (const p of personas) {
    test(`${p.persona}: budgets, warning and prompt`, () => {
      const result = build(p.input);
      assert.deepEqual(result.budgets.sections.map(({ name, words: w }) => ({ name, words: w })), p.expect.budgets);
      const hasWeightWarning = result.warnings.some((w) => w.includes('not 100%'));
      assert.equal(hasWeightWarning, p.expect.weightWarning);
      for (const section of p.expect.budgets) {
        assert.ok(result.prompt.includes(`- ${section.name} (`), `section ${section.name} not in prompt`);
        assert.ok(result.prompt.includes(`up to ${section.words} words`), `budget for ${section.name} not in prompt`);
      }
      // Sections keep the form's order.
      const positions = p.expect.budgets.map((s) => result.prompt.indexOf(`   - ${s.name} (`));
      assert.deepEqual([...positions].sort((a, b) => a - b), positions, 'sections are not in form order');
    });
  }
});

describe('Check 6: quarters appear in order Q1 → Q4, and an empty section produces "No input given"', () => {
  for (const p of personas) {
    test(`${p.persona}: quarter order`, () => {
      const { prompt } = build(p.input);
      const inputs = between(prompt, '## My inputs', null);
      const positions = ['Q1', 'Q2', 'Q3', 'Q4'].map((q) => inputs.indexOf(`### ${q} (`));
      positions.forEach((pos, i) => assert.notEqual(pos, -1, `heading for Q${i + 1} missing`));
      assert.deepEqual([...positions].sort((a, b) => a - b), positions, 'quarters are out of order');

      for (const [quarter, months] of Object.entries(p.expect.quarterMonths)) {
        assert.ok(inputs.includes(`### ${quarter} (${months})`), `${quarter} should cover ${months}`);
      }

      // Every contribution sits under its own quarter heading.
      for (const quarter of ['Q1', 'Q2', 'Q3', 'Q4']) {
        const next = { Q1: '### Q2 (', Q2: '### Q3 (', Q3: '### Q4 (', Q4: '## Across the year' }[quarter];
        const block = between(inputs, `### ${quarter} (`, next);
        const expected = p.input.contributions.filter((c) => c.quarter === quarter).map((c) => c.what);
        for (const what of expected) assert.ok(block.includes(what), `"${what}" not under ${quarter}`);
      }
    });
  }

  test('contributions entered out of order are still listed Q1 → Q4', () => {
    const p = persona('3');
    assert.equal(p.input.contributions[0].quarter, 'Q4', 'persona 3 should start with a Q4 item');
    const { prompt } = build(p.input);
    assert.ok(prompt.indexOf('[Q1-C1]', prompt.indexOf('## My inputs')) < prompt.indexOf('[Q4-C1]', prompt.indexOf('## My inputs')));
  });

  test('the "No input given" rule is in every prompt', () => {
    for (const p of personas) {
      assert.ok(build(p.input).prompt.includes('If a section has no input, write one line: "No input given". Never pad it.'), p.id);
    }
  });

  test('an empty quarter produces "No input given"', () => {
    const { prompt } = build(persona('1').input);
    assert.ok(prompt.includes('### Q4 (Jan–Mar)\nNo input given.'));
  });

  test('empty learning, miss and next-year sections produce "No input given"', () => {
    for (const p of personas) {
      const { prompt } = build(p.input);
      for (const block of p.expect.noInputBlocks) {
        assert.ok(prompt.includes(`${block}:\n- No input given.`), `${p.id}: ${block} should say "No input given"`);
      }
    }
    const input = clone(persona('2').input);
    input.learning = { certifications: [], skills: [] };
    input.miss = { what: '', changed: '' };
    input.nextYear = { goals: [], certifications: [], aspiration: '' };
    input.people = [];
    const { prompt } = build(input);
    for (const block of ['People (whole year)', 'Learning', 'One miss and what changed', 'Next year']) {
      assert.ok(prompt.includes(`${block}:\n- No input given.`), `${block} should say "No input given"`);
    }
  });

});

describe('Review period: a required choice, and Q1–Q4 labels follow it', () => {
  // Builds persona 2 with a given review period and returns the "About me" line and quarter headings.
  function labelsFor(profileChanges) {
    const input = clone(persona('2').input);
    delete input.profile.periodStartMonth;
    Object.assign(input.profile, profileChanges);
    const { prompt } = build(input);
    const periodLine = prompt.split('\n').find((l) => l.startsWith('- Review period:'));
    const headings = prompt.split('\n').filter((l) => /^### Q[1-4] \(/.test(l));
    return { periodLine, headings };
  }

  test('"April – March" gives Q1 = Apr–Jun … Q4 = Jan–Mar', () => {
    assert.equal(reviewPeriodStartMonth({ reviewPeriod: 'apr-mar' }), 4);
    const { periodLine, headings } = labelsFor({ reviewPeriod: 'apr-mar' });
    assert.equal(periodLine, '- Review period: April – March. Q1 = Apr–Jun, Q2 = Jul–Sep, Q3 = Oct–Dec, Q4 = Jan–Mar');
    assert.deepEqual(headings, ['### Q1 (Apr–Jun)', '### Q2 (Jul–Sep)', '### Q3 (Oct–Dec)', '### Q4 (Jan–Mar)']);
  });

  test('"January – December" gives Q1 = Jan–Mar … Q4 = Oct–Dec', () => {
    assert.equal(reviewPeriodStartMonth({ reviewPeriod: 'jan-dec' }), 1);
    const { periodLine, headings } = labelsFor({ reviewPeriod: 'jan-dec' });
    assert.equal(periodLine, '- Review period: January – December. Q1 = Jan–Mar, Q2 = Apr–Jun, Q3 = Jul–Sep, Q4 = Oct–Dec');
    assert.deepEqual(headings, ['### Q1 (Jan–Mar)', '### Q2 (Apr–Jun)', '### Q3 (Jul–Sep)', '### Q4 (Oct–Dec)']);
  });

  test('"Other start month" with July gives Q1 = Jul–Sep … Q4 = Apr–Jun', () => {
    assert.equal(reviewPeriodStartMonth({ reviewPeriod: 'other', periodStartMonth: 7 }), 7);
    const { periodLine, headings } = labelsFor({ reviewPeriod: 'other', periodStartMonth: 7 });
    assert.equal(periodLine, '- Review period: Jul – Jun. Q1 = Jul–Sep, Q2 = Oct–Dec, Q3 = Jan–Mar, Q4 = Apr–Jun');
    assert.deepEqual(headings, ['### Q1 (Jul–Sep)', '### Q2 (Oct–Dec)', '### Q3 (Jan–Mar)', '### Q4 (Apr–Jun)']);
    // A month from a dropdown may arrive as a string.
    assert.equal(reviewPeriodStartMonth({ reviewPeriod: 'other', periodStartMonth: '11' }), 11);
    assert.deepEqual(quarterMonths(11), { Q1: 'Nov–Jan', Q2: 'Feb–Apr', Q3: 'May–Jul', Q4: 'Aug–Oct' });
  });

  test('a fixed choice ignores any leftover month from the "Other" dropdown', () => {
    assert.equal(reviewPeriodStartMonth({ reviewPeriod: 'apr-mar', periodStartMonth: 7 }), 4);
  });

  test('missing choice gives a clear error and no prompt (there is no default)', () => {
    for (const value of [undefined, '', '   ']) {
      const input = clone(persona('2').input);
      input.profile.reviewPeriod = value;
      const result = buildPrompt(input);
      assert.equal(result.ok, false);
      assert.equal(result.prompt, null);
      const error = result.errors.find((e) => e.field === 'reviewPeriod');
      assert.ok(error, `no reviewPeriod error for ${JSON.stringify(value)}`);
      assert.match(error.message, /Review period is required/);
      assert.ok(error.message.includes('"April – March (common in India, UK, Japan)"'));
      assert.ok(error.message.includes('"January – December (calendar year)"'));
      assert.ok(error.message.includes('"Other start month"'));
    }
    assert.equal(reviewPeriodStartMonth({}), null);
    assert.equal(quarterMonths(undefined), null, 'quarterMonths must not fall back to a default month');
  });

  test('"Other start month" without a valid month gives a clear error', () => {
    for (const month of [undefined, '', 0, 13, 4.5, 'July']) {
      const input = clone(persona('2').input);
      input.profile.reviewPeriod = 'other';
      input.profile.periodStartMonth = month;
      const result = buildPrompt(input);
      assert.equal(result.ok, false, `month ${JSON.stringify(month)} should be rejected`);
      assert.equal(result.prompt, null);
      const error = result.errors.find((e) => e.field === 'periodStartMonth');
      assert.ok(error, `no periodStartMonth error for ${JSON.stringify(month)}`);
      assert.match(error.message, /You chose "Other start month"\. Choose the month/);
    }
  });

  test('an unknown review period is rejected', () => {
    const input = clone(persona('2').input);
    input.profile.reviewPeriod = 'jul-jun';
    assert.match(buildPrompt(input).errors.find((e) => e.field === 'reviewPeriod').message, /not recognised/);
  });
});

describe('Check 7: missing required fields give a clear error, not a broken prompt', () => {
  const base = () => clone(persona('2').input);

  function expectError(input, field, pattern) {
    let result;
    assert.doesNotThrow(() => { result = buildPrompt(input); });
    assert.equal(result.ok, false, 'should not build a prompt');
    assert.equal(result.prompt, null, 'prompt should be null, not a partial prompt');
    const match = result.errors.find((e) => e.field === field && pattern.test(e.message));
    assert.ok(match, `expected a ${field} error matching ${pattern}, got ${JSON.stringify(result.errors)}`);
    for (const error of result.errors) assert.ok(error.message.length > 10, 'error messages must be readable');
    assert.deepEqual(validateInput(input), result.errors);
  }

  test('role title', () => {
    const input = base();
    input.profile.roleTitle = '   ';
    expectError(input, 'roleTitle', /Role title is required/);
  });

  test('track (missing or unknown)', () => {
    const input = base();
    delete input.profile.track;
    expectError(input, 'track', /Track is required/);
    input.profile.track = 'sales';
    expectError(input, 'track', /not recognised/);
  });

  test('level (missing or unknown)', () => {
    const input = base();
    input.profile.level = '';
    expectError(input, 'level', /Level is required/);
    input.profile.level = 'L9';
    expectError(input, 'level', /not recognised/);
  });

  test('at least 1 contribution in total', () => {
    const input = base();
    input.contributions = [];
    expectError(input, 'contributions', /^Add at least one contribution\. You can put up to 3 in any quarter\.$/);
  });

  test('blank contribution rows are ignored, so they do not count towards the minimum', () => {
    const input = base();
    input.contributions = [{ quarter: 'Q1', what: ' ', result: '', evidence: '' }, { quarter: 'Q3', what: '', result: '  ', evidence: '' }];
    const result = buildPrompt(input);
    assert.equal(result.ok, false);
    assert.ok(result.errors.some((e) => e.field === 'contributions' && e.message === NO_CONTRIBUTIONS_ERROR), JSON.stringify(result.errors));
  });

  test('"What I did" is required for each contribution', () => {
    const input = base();
    input.contributions[4].what = '';
    expectError(input, 'contributions', /Contribution 5 \(Q2\): "What I did" is required/);
  });

  test('each contribution needs a quarter, and at most 3 per quarter', () => {
    const input = base();
    input.contributions[0].quarter = 'Q7';
    expectError(input, 'contributions', /choose a quarter/);
    const crowded = base();
    crowded.contributions[3].quarter = 'Q1';
    expectError(crowded, 'contributions', /Q1 has 4 contributions\. The limit is 3 per quarter/);
  });

  test('"Other" sub-function needs a name', () => {
    const input = clone(persona('5').input);
    input.profile.subFunction = 'other';
    expectError(input, 'subFunctionOther', /Type its name/);
    input.profile.subFunctionOther = 'Employee wellbeing';
    assert.ok(build(input).prompt.includes('Sub-function: Employee wellbeing'));
  });

  test('review period (missing, or "Other" without a month)', () => {
    const input = base();
    delete input.profile.reviewPeriod;
    expectError(input, 'reviewPeriod', /Review period is required/);
    input.profile.reviewPeriod = 'other';
    expectError(input, 'periodStartMonth', /Choose the month your review period starts in/);
  });

  test('no input at all', () => {
    for (const input of [undefined, null, {}, 'text']) {
      let result;
      assert.doesNotThrow(() => { result = buildPrompt(input); });
      assert.equal(result.ok, false);
      assert.equal(result.prompt, null);
      assert.ok(result.errors.length > 0);
    }
  });

  test('several missing fields are all reported at once', () => {
    const fields = new Set(buildPrompt({}).errors.map((e) => e.field));
    for (const field of ['roleTitle', 'track', 'level', 'reviewPeriod', 'contributions']) assert.ok(fields.has(field), field);
  });
});

// ---------------------------------------------------------------------------
// Check 8: no real employer or client names in any committed file.
// The banned terms are never written in this repo. They come from the gitignored
// file .private/banned-terms.txt (one per line) and/or the BANNED_TERMS environment
// variable (comma-separated, set from a CI secret). Failures report file and line
// only, never the term, so CI logs do not leak it.

function loadBannedTerms() {
  const terms = [];
  const listFile = path.join(ROOT, '.private', 'banned-terms.txt');
  if (existsSync(listFile)) {
    for (const line of readFileSync(listFile, 'utf8').split(/\r?\n/)) {
      const term = line.trim();
      if (term && !term.startsWith('#')) terms.push(term);
    }
  }
  for (const term of (process.env.BANNED_TERMS ?? '').split(',')) {
    if (term.trim()) terms.push(term.trim());
  }
  return [...new Set(terms)];
}

// Whole words only, case-insensitive: "Acme" matches "ACME." but not "Acmeville".
function wholeWordPattern(terms) {
  const escaped = terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+'));
  return new RegExp(`(?<![\\p{L}\\p{N}_])(?:${escaped.join('|')})(?![\\p{L}\\p{N}_])`, 'giu');
}

// Every file that is, or could be, committed: tracked plus untracked-but-not-ignored.
function committableFiles() {
  try {
    const out = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '-z'], {
      cwd: ROOT,
      encoding: 'utf8',
    });
    return [...new Set(out.split('\0').filter(Boolean))]
      .map((rel) => path.join(ROOT, rel))
      .filter((file) => existsSync(file) && statSync(file).isFile());
  } catch {
    // No git available: fall back to the folders CLAUDE.md names.
    const walk = (dir) =>
      readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const full = path.join(dir, entry.name);
        return entry.isDirectory() ? walk(full) : [full];
      });
    return ['docs', 'tests'].flatMap((dir) => (existsSync(path.join(ROOT, dir)) ? walk(path.join(ROOT, dir)) : []));
  }
}

describe('Check 8: no real employer or client names in any committed file', () => {
  test('whole-word, case-insensitive matching', () => {
    const pattern = wholeWordPattern(['Zyxcorp', 'Q.R Group']);
    const hits = (s) => (s.match(pattern) ?? []).length;
    assert.equal(hits('Worked at ZYXCORP. Then zyxcorp again'), 2);
    assert.equal(hits('Zyxcorporation and NewZyxcorp are fine'), 0);
    assert.equal(hits('q.r group helped'), 1);
    assert.equal(hits('QxR Group is a different name'), 0);
  });

  test('no banned term appears in any committed file', (t) => {
    const terms = loadBannedTerms();
    if (terms.length === 0) {
      const message = 'skipped: no banned-terms list (add .private/banned-terms.txt or set BANNED_TERMS)';
      console.log(message);
      t.skip(message);
      return;
    }

    // No file is skipped, this one included: the terms are never written in the repo.
    const files = committableFiles();
    assert.ok(files.length > 0, 'no files found to check');
    assert.ok(files.includes(THIS_FILE), 'the name check must also scan this test file');
    const pattern = wholeWordPattern(terms);
    const findings = [];
    for (const file of files) {
      const content = readFileSync(file, 'utf8');
      if (content.includes('\0')) continue; // binary
      content.split(/\r?\n/).forEach((line, index) => {
        pattern.lastIndex = 0;
        if (pattern.test(line)) findings.push(`${path.relative(ROOT, file)}:${index + 1}`);
      });
    }
    assert.deepEqual(findings, [], `Banned employer or client name found at: ${findings.join(', ')}`);
  });

  test('the private list itself is gitignored', () => {
    const ignored = readFileSync(path.join(ROOT, '.gitignore'), 'utf8').split(/\r?\n/).map((l) => l.trim());
    assert.ok(ignored.includes('.private/'), '.private/ must be in .gitignore');
  });
});

// ---------------------------------------------------------------------------
// Check 9: docs/ contains no external script or font URLs.

const EXTERNAL_RESOURCE_PATTERNS = [
  { name: 'external <script src>', re: /<script\b[^>]*\bsrc\s*=\s*["']?\s*(?:https?:)?\/\//i },
  { name: 'external <link href> (stylesheet, font or preconnect)', re: /<link\b[^>]*\bhref\s*=\s*["']?\s*(?:https?:)?\/\//i },
  { name: 'external CSS @import', re: /@import\s+(?:url\(\s*)?["']?\s*(?:https?:)?\/\//i },
  { name: 'external CSS url() (fonts or images)', re: /url\(\s*["']?\s*(?:https?:)?\/\//i },
  { name: 'external JS import', re: /\bimport\b[^;'"]*?\(?\s*["']\s*(?:https?:)?\/\//i },
  { name: 'web font service', re: /fonts\.(?:googleapis|gstatic)\.com|use\.typekit\.net|fonts\.bunny\.net/i },
];

function externalResources(content) {
  return EXTERNAL_RESOURCE_PATTERNS.filter(({ re }) => re.test(content)).map(({ name }) => name);
}

describe('Check 9: docs/ contains no external script or font URLs', () => {
  test('the detector catches external scripts and fonts but allows normal links', () => {
    for (const bad of [
      '<script src="https://cdn.example.com/x.js"></script>',
      "<script defer src='//cdn.example.com/x.js'></script>",
      '<link rel="stylesheet" href="https://fonts.example.com/css?family=X">',
      '<link rel="preconnect" href="https://fonts.gstatic.com">',
      '@import url("https://example.com/font.css");',
      "@font-face { src: url('https://example.com/f.woff2'); }",
      "import { x } from 'https://esm.example.com/lib.js';",
      "const lib = await import('https://esm.example.com/lib.js');",
    ]) {
      assert.ok(externalResources(bad).length > 0, `not caught: ${bad}`);
    }
    for (const ok of [
      '<script type="module" src="./app.js"></script>',
      '<link rel="stylesheet" href="style.css">',
      '<a href="https://chat.example.com" target="_blank" rel="noopener">Open</a>',
      "import { buildPrompt } from './promptBuilder.js';",
    ]) {
      assert.deepEqual(externalResources(ok), [], `false alarm: ${ok}`);
    }
  });

  test('no file in docs/ loads an external script or font', () => {
    const walk = (dir) =>
      readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const full = path.join(dir, entry.name);
        return entry.isDirectory() ? walk(full) : [full];
      });
    const files = walk(path.join(ROOT, 'docs')).filter((f) => /\.(html?|css|m?js|svg)$/i.test(f));
    assert.ok(files.length > 0, 'no files found in docs/');
    const findings = files.flatMap((file) =>
      externalResources(readFileSync(file, 'utf8')).map((what) => `${path.relative(ROOT, file)}: ${what}`),
    );
    assert.deepEqual(findings, []);
  });
});

describe('Rule 2 (privacy) and Page features: static checks on the page files', () => {
  const read = (file) => readFileSync(path.join(ROOT, 'docs', file), 'utf8');

  test('no network calls, cookies, analytics or service workers in docs/ scripts', () => {
    const banned = [
      ['fetch()', /\bfetch\s*\(/],
      ['XMLHttpRequest', /XMLHttpRequest/],
      ['sendBeacon', /sendBeacon/],
      ['WebSocket', /\bWebSocket\b/],
      ['EventSource', /\bEventSource\b/],
      ['document.cookie', /document\.cookie/],
      ['service worker', /serviceWorker/],
      ['sessionStorage', /sessionStorage/],
    ];
    const scripts = readdirSync(path.join(ROOT, 'docs')).filter((f) => f.endsWith('.js'));
    const findings = scripts.flatMap((file) => banned.filter(([, re]) => re.test(read(file))).map(([name]) => `${file}: ${name}`));
    assert.deepEqual(findings, []);
  });

  test('localStorage is only used inside try/catch, by the draft functions in app.js', () => {
    for (const file of readdirSync(path.join(ROOT, 'docs')).filter((f) => f.endsWith('.js') && f !== 'app.js')) {
      assert.ok(!read(file).includes('localStorage'), `${file} must not use storage`);
    }
    const app = read('app.js');
    const calls = [...app.matchAll(/localStorage\.(\w+)\(/g)].map((m) => m[1]).sort();
    assert.deepEqual(calls, ['getItem', 'removeItem', 'setItem'], 'expected exactly one setItem, removeItem and getItem');
    for (const fn of ['saveDraft', 'removeDraft', 'readDraft']) {
      const body = app.slice(app.indexOf(`function ${fn}(`), app.indexOf('\n}\n', app.indexOf(`function ${fn}(`)));
      assert.match(body, /try \{[\s\S]*localStorage[\s\S]*\} catch/, `${fn} must wrap storage in try/catch`);
    }
    assert.match(app, /function saveDraft[\s\S]*?if \(!\$\('#save-draft'\)\.checked\) return;/, 'drafts are saved only when ticked');
  });

  test('index.html locks the page to its own files and has the required footer', () => {
    const html = read('index.html');
    const csp = html.match(/http-equiv="Content-Security-Policy"\s+content="([^"]+)"/)?.[1] ?? '';
    for (const directive of ["default-src 'none'", "script-src 'self'", "style-src 'self'", "font-src 'none'", "connect-src 'none'"]) {
      assert.ok(csp.includes(directive), `CSP is missing ${directive}`);
    }
    assert.ok(!/<script(?![^>]*\bsrc=)[^>]*>/.test(html), 'no inline scripts');
    assert.ok(!/\son[a-z]+\s*=/.test(html), 'no inline event handlers');
    assert.ok(html.includes('<p>Runs entirely in your browser. Nothing is sent or stored by this site.</p>'));
  });

  test('index.html has the page features from CLAUDE.md', () => {
    const html = read('index.html');
    for (const text of ['Build my prompt', '>Copy<', 'Download .txt', 'See an example', 'Save draft on this device', 'Clear all']) {
      assert.ok(html.includes(text), `missing: ${text}`);
    }
    // Examples must always be marked as made up (rule 3: fictional only).
    assert.ok(html.includes('* Examples use made-up people and companies.'), 'missing the made-up examples footnote');
    for (const name of ['ChatGPT', 'Claude', 'Gemini', 'Copilot']) {
      assert.match(html, new RegExp(`<a href="https://[^"]+" target="_blank" rel="noopener noreferrer">${name}<`), `${name} link`);
    }
    assert.ok(html.indexOf('id="recall-guide"') < html.indexOf('id="quarters"'), 'recall guide comes before the quarters');
  });
});

// ---------------------------------------------------------------------------

describe('Check 10: the prompt for a full persona stays under 12,000 characters', () => {
  test('the full personas really are full (12 contributions)', () => {
    for (const id of ['2', '4']) assert.equal(persona(id).input.contributions.length, 12, `persona ${id}`);
  });

  for (const p of personas) {
    test(`${p.persona}`, () => {
      const { prompt } = build(p.input);
      assert.ok(prompt.length < 12000, `prompt is ${prompt.length} characters`);
    });
  }
});

// ---------------------------------------------------------------------------
// Supporting checks: the parts CLAUDE.md says the prompt must contain, and the content files.

describe('Prompt structure (from "The generated prompt must contain")', () => {
  for (const p of personas) {
    test(p.persona, () => {
      const { prompt } = build(p.input);
      for (const phrase of [
        'Act as an experienced people manager and writing coach who helps employees write crisp, honest appraisals.',
        'They read the top 3 lines first',
        'Impact first, active voice, no buzzwords (for example "synergy", "passionate", "rockstar").',
        'Do not repeat the same achievement across sections.',
        '**30-second manager view:** exactly 3 lines.',
        '**Section by section**',
        '(Evidence: …)',
        '**Top 5 achievements of the year**, ranked',
        '**Before you submit:**',
        `- Role: ${p.input.profile.roleTitle}`,
      ]) {
        assert.ok(prompt.includes(phrase), `missing: ${phrase}`);
      }
      // Next-year goals: a separate part, unless the form has its own next-year or goals section.
      const goalsInForm = p.input.form.useStandardSections || /next[\s-]*year|goals?\b/i.test(p.input.form.sectionsText ?? '');
      assert.equal(prompt.includes('**Next year goals:** specific and measurable'), !goalsInForm, 'next-year goals part');
      const order = ['## Your role', '## Who will read it', '## About me', '## Rules', '## Output format', '## My inputs', '## Across the year'];
      const positions = order.map((h) => prompt.indexOf(h));
      positions.forEach((pos, i) => assert.notEqual(pos, -1, `missing heading ${order[i]}`));
      assert.deepEqual([...positions].sort((a, b) => a - b), positions);
    });
  }

  test('tone and length preferences change the instructions', () => {
    const input = clone(persona('1').input);
    input.preferences.tone = 'formal';
    input.preferences.length = 'standard';
    const formal = build(input).prompt;
    input.preferences.tone = 'plain';
    input.preferences.length = 'short';
    const plain = build(input).prompt;
    assert.ok(formal.includes('Tone: formal') && plain.includes('Tone: plain'));
    assert.ok(formal.includes('Length: standard') && plain.includes('Length: short'));
  });
});

describe('Content and samples', () => {
  test('4 levels, 5 tracks and 14 internal sub-functions', () => {
    assert.deepEqual(LEVELS.map((l) => l.id), ['L1', 'L2', 'L3', 'L4']);
    assert.equal(TRACKS.length, 5);
    assert.equal(SUB_FUNCTIONS.length, 14);
    assert.equal(SUB_FUNCTIONS.at(-1).id, 'other');
  });

  test('field examples change with the selected track', () => {
    const examples = new Set(TRACKS.map((t) => exampleFor('what', t.id)));
    assert.equal(examples.size, TRACKS.length);
  });

  test('the recall guide keeps its key lines', () => {
    assert.match(RECALL_GUIDE.title, /30–45 minutes/);
    assert.equal(RECALL_GUIDE.whereToLook.length, 7);
    assert.match(RECALL_GUIDE.collectWidely, /up to 12 items/);
  });

  test('there is one fictional sample per track, and each builds a prompt', () => {
    assert.deepEqual([...SAMPLE_TRACK_IDS].sort(), TRACKS.map((t) => t.id).sort());
    for (const trackId of SAMPLE_TRACK_IDS) {
      const sample = sampleFor(trackId);
      assert.equal(sample.profile.track, trackId);
      const result = build(sample);
      assert.ok(result.prompt.length < 12000);
      assert.ok(result.gaps.missing.length > 0, `${trackId} sample should show at least one evidence gap`);
    }
  });

  test('sampleFor returns a fresh copy each time', () => {
    const first = sampleFor('development');
    first.profile.roleTitle = 'changed';
    assert.notEqual(sampleFor('development').profile.roleTitle, 'changed');
    assert.equal(sampleFor('no-such-track'), null);
  });
});

// ---------------------------------------------------------------------------
// Phase 2c

describe('"See an example" sets every profile choice from the sample', () => {
  // The page selects the track and level tiles, review period and sub-function from
  // profileChoices(sample). These tests check that mapping for every sample; the browser
  // checks cover the clicks themselves.
  for (const trackId of SAMPLE_TRACK_IDS) {
    test(`${trackId} sample: track and level tiles are the sample's values`, () => {
      const sample = sampleFor(trackId);
      const choices = profileChoices(sample);
      assert.equal(choices.track, trackId);
      assert.equal(choices.track, sample.profile.track);
      assert.equal(choices.level, sample.profile.level);
      assert.ok(TRACKS.some((t) => t.id === choices.track), 'a track tile exists for it');
      assert.ok(LEVELS.some((l) => l.id === choices.level), 'a level tile exists for it');
      assert.equal(choices.reviewPeriod, sample.profile.reviewPeriod);
      assert.equal(choices.subFunction, sample.profile.subFunction ?? '');
      if (trackId === 'internal') assert.ok(choices.subFunction, 'the Internal sample sets a sub-function');
    });
  }

  test('an unknown track or level selects no tile, rather than a wrong one', () => {
    const choices = profileChoices({ profile: { track: 'astronaut', level: 'L9', reviewPeriod: 'someday' } });
    assert.deepEqual([choices.track, choices.level, choices.reviewPeriod], ['', '', '']);
  });

  test('the page applies profileChoices to the tiles and refreshes "What managers look for"', () => {
    const app = readFileSync(path.join(ROOT, 'docs', 'app.js'), 'utf8');
    const apply = app.slice(app.indexOf('function applyInput('), app.indexOf('\n}\n', app.indexOf('function applyInput(')));
    for (const call of [
      'const choices = profileChoices(input);',
      "setRadio('track', choices.track);",
      "setRadio('level', choices.level);",
      "setRadio('reviewPeriod', choices.reviewPeriod);",
      'setControl(form.elements.subFunction, choices.subFunction);',
      'updateTrackDependent();',
    ]) {
      assert.ok(apply.includes(call), `applyInput is missing: ${call}`);
    }
    const load = app.slice(app.indexOf('function loadExample('), app.indexOf('\n}\n', app.indexOf('function loadExample(')));
    assert.ok(load.includes('applyInput(sample);'), 'loadExample applies the whole sample');
    const look = app.slice(app.indexOf('function updateTrackDependent('), app.indexOf('\n}\n', app.indexOf('function updateTrackDependent(')));
    assert.ok(look.includes('What managers look for in this track:'), 'updateTrackDependent writes the track line');
  });
});

describe('Skipped quarters', () => {
  // Persona 1 (April – March) has no Q4 input at all.
  const skipQ4 = (reason = 'Parental leave') => {
    const input = clone(persona('1').input);
    input.skippedQuarters = [{ quarter: 'Q4', reason }];
    return input;
  };

  test('the prompt says "Q4: skipped (reason)" instead of "No input given"', () => {
    const { prompt } = build(skipQ4());
    const q4 = between(prompt, '### Q4 (Jan–Mar)', '## Across the year');
    assert.ok(q4.includes('Q4: skipped (Parental leave).'), q4);
    assert.ok(!q4.includes('No input given'), 'a skipped quarter is not "No input given"');
  });

  test('without a reason it still says skipped', () => {
    const { prompt } = build(skipQ4(''));
    assert.ok(prompt.includes('Q4: skipped (no reason given).'));
  });

  test('a skipped quarter is not a gap in "Before you submit"', () => {
    const input = skipQ4();
    assert.deepEqual(evidenceGaps(persona('1').input).emptyQuarters, ['Q4'], 'without skipping, Q4 is a gap');
    const gaps = evidenceGaps(input);
    assert.deepEqual(gaps.emptyQuarters, []);
    assert.deepEqual(gaps.skippedQuarters, [{ quarter: 'Q4', reason: 'Parental leave' }]);
    const { prompt } = build(input);
    const checklist = between(prompt, '**Before you submit:**', '## My inputs');
    assert.ok(checklist.includes('Quarters with no input: none.'), checklist);
    assert.ok(!checklist.includes('Skipped quarters'), 'no skipped-quarters line in the pre-filled checklist');
    assert.match(prompt, /A quarter marked "skipped" is not a gap/);
  });

  test('evidence gaps in other quarters are still listed', () => {
    const checklist = between(build(skipQ4()).prompt, '**Before you submit:**', '## My inputs');
    for (const id of persona('1').expect.missingEvidence) assert.ok(checklist.includes(`[${id}]`), id);
  });

  test('quarters stay in order Q1 → Q4 with a skipped quarter', () => {
    const input = clone(persona('2').input);
    input.skippedQuarters = [{ quarter: 'Q2', reason: 'Joined mid-year' }];
    input.contributions = input.contributions.filter((c) => c.quarter !== 'Q2');
    const { prompt } = build(input);
    const positions = ['### Q1', '### Q2', '### Q3', '### Q4'].map((h) => prompt.indexOf(h));
    assert.deepEqual([...positions].sort((a, b) => a - b), positions);
    assert.ok(between(prompt, '### Q2', '### Q3').includes('Q2: skipped (Joined mid-year).'));
  });

  test("a skipped quarter's contributions are left out, with a warning", () => {
    const input = clone(persona('2').input);
    const q2 = input.contributions.filter((c) => c.quarter === 'Q2');
    assert.ok(q2.length > 0);
    input.skippedQuarters = [{ quarter: 'Q2', reason: '' }];
    const result = build(input);
    for (const item of q2) assert.ok(!result.prompt.includes(item.what), `left out: ${item.what}`);
    assert.ok(result.warnings.some((w) => w.startsWith(`Q2 is skipped, so its ${q2.length} contributions were left out`)), result.warnings.join(' | '));
  });

  test('skipped contributions do not count: 1 left builds with the note', () => {
    const input = clone(persona('1').input);
    const keep = input.contributions.find((c) => c.quarter === 'Q4') ?? input.contributions[0];
    const others = ['Q1', 'Q2', 'Q3', 'Q4'].filter((q) => q !== keep.quarter);
    input.contributions = [keep, ...input.contributions.filter((c) => c.quarter !== keep.quarter)];
    input.skippedQuarters = others.map((quarter) => ({ quarter, reason: '' }));
    const result = buildPrompt(input);
    assert.equal(result.ok, true, JSON.stringify(result.errors));
    assert.deepEqual(result.notes, [FEW_CONTRIBUTIONS_NOTE]);
    assert.ok(result.prompt.includes(keep.what));
  });

  test('skipping every quarter gives the at-least-one error, not a broken prompt', () => {
    const input = clone(persona('1').input);
    input.skippedQuarters = ['Q1', 'Q2', 'Q3', 'Q4'].map((quarter) => ({ quarter, reason: '' }));
    const result = buildPrompt(input);
    assert.equal(result.ok, false);
    assert.equal(result.prompt, null);
    const error = result.errors.find((e) => e.field === 'contributions');
    assert.match(error.message, /^Add at least one contribution\. You can put up to 3 in any quarter\. Contributions in skipped quarters do not count; \d+ (is|are) left out\.$/);
  });

  test('skipped quarters are read leniently: case, plain strings, repeats and unknown quarters', () => {
    assert.deepEqual(
      skippedQuarters({ skippedQuarters: [{ quarter: 'q3', reason: '  On leave ' }, 'Q1', { quarter: 'Q3', reason: 'again' }, { quarter: 'Q5' }, null] }),
      [{ quarter: 'Q1', reason: '' }, { quarter: 'Q3', reason: 'On leave' }],
    );
    assert.deepEqual(skippedQuarters({}), []);
  });

  test('no skipped quarter, no skip wording in the prompt', () => {
    for (const p of personas) assert.ok(!/skipped/i.test(build(p.input).prompt), p.id);
  });

  test('the page has a "Skip this quarter" switch and sends skipped quarters to the builder', () => {
    const app = readFileSync(path.join(ROOT, 'docs', 'app.js'), 'utf8');
    assert.ok(app.includes("role: 'switch'"), 'the switch has the switch role');
    assert.ok(app.includes('skippedQuarters: skippedNow(),'), 'collectInput sends skipped quarters');
    assert.ok(app.includes('skippedQuarters(input)'), 'applyInput restores skipped quarters (drafts)');
  });
});

describe('Page features: "Where to find this" tips', () => {
  const SECTIONS = { contributions: 'h-contrib', appreciation: 'h-appreciation', people: 'h-people', learning: 'h-learning', miss: 'h-miss', nextYear: 'h-next' };

  test('tip texts exist for all 6 sections, and only those', () => {
    assert.deepEqual(Object.keys(WHERE_TO_FIND).sort(), Object.keys(SECTIONS).sort());
    for (const [key, tip] of Object.entries(WHERE_TO_FIND)) {
      assert.ok(Array.isArray(tip.items) && tip.items.length >= 3, `${key}: at least 3 tips`);
      for (const item of tip.items) assert.ok(typeof item === 'string' && item.trim(), `${key}: empty tip`);
    }
  });

  test('the tips cover what CLAUDE.md asked for', () => {
    const all = (key) => [...WHERE_TO_FIND[key].items, WHERE_TO_FIND[key].tip ?? ''].join(' | ').toLowerCase();
    const want = {
      contributions: ['sent mail', 'tickets', 'go-lives', 'status reports', 'dashboards'],
      appreciation: ['thank', 'appreciate', 'kudos', 'great job', 'chats', 'feedback surveys', 'recognition'],
      people: ['1:1s', 'interviews', 'knowledge-sharing', 'onboarded or trained'],
      learning: ['learning-portal', 'certificate', 'badges', 'courses'],
      miss: ['retrospectives', 'incident reviews', 'escalations', 'what changed'],
      nextYear: ["last year's goals", "manager's priorities", 'role above yours'],
    };
    for (const [key, phrases] of Object.entries(want)) {
      for (const phrase of phrases) assert.ok(all(key).includes(phrase), `${key}: missing "${phrase}"`);
    }
  });

  test('each of the 6 section titles has a chip slot, and the page builds chips from these texts', () => {
    const html = readFileSync(path.join(ROOT, 'docs', 'index.html'), 'utf8');
    for (const [key, headingId] of Object.entries(SECTIONS)) {
      assert.match(html, new RegExp(`<div class="section-head" data-where="${key}">\\s*<h2 id="${headingId}">`), `${key} chip slot beside #${headingId}`);
    }
    const app = readFileSync(path.join(ROOT, 'docs', 'app.js'), 'utf8');
    assert.ok(app.includes('const tip = WHERE_TO_FIND[head.dataset.where];'), 'chips read their text from content.js');
    assert.ok(app.includes("event.key === 'Escape' && where.open"), 'Esc closes the popover');
  });
});

describe('Page features: "Listen" (recall guide read aloud)', () => {
  test('the lines are the guide, in the order it is shown', () => {
    const g = RECALL_GUIDE;
    assert.deepEqual(recallGuideLines(), [
      g.title,
      g.whereToLookTitle,
      ...g.whereToLook.map((item) => `${item.label}: ${item.text}`),
      g.forEachItem,
      g.collectWidely,
      g.storyTip,
      g.privacy,
    ]);
    assert.equal(recallGuideLines().length, 13);
    assert.match(recallGuideLines()[0], /^Before you type, spend 30–45 minutes collecting/);
    assert.match(recallGuideLines().at(-1), /^Privacy:/);
  });

  test('the page reads those lines one after another, from the first', () => {
    const app = readFileSync(path.join(ROOT, 'docs', 'app.js'), 'utf8');
    assert.ok(app.includes('speech.lines = recallGuideLines();'), 'reads recallGuideLines');
    assert.ok(app.includes('new SpeechSynthesisUtterance(speech.lines[speech.index])'), 'speaks the current line');
    assert.ok(app.includes('speech.index += 1;'), 'moves on to the next line when one ends');
    assert.ok(app.includes('utterance.voice = speech.voice;'), 'always sets the chosen voice');
    assert.ok(app.includes('onDeviceVoice(synth().getVoices()'), 'the voice comes from onDeviceVoice');
  });

  const online = { name: 'Online voice', lang: 'en-US', localService: false, default: true };
  const local = { name: 'Device voice', lang: 'en-GB', localService: true, default: false };
  const localDefault = { name: 'Device default', lang: 'en-US', localService: true, default: true };

  test('online voices are excluded, even when one is the default', () => {
    assert.equal(onDeviceVoice([online, local], 'en'), local);
    assert.equal(onDeviceVoice([online], 'en'), null);
    assert.equal(onDeviceVoice([{ ...local, localService: undefined }], 'en'), null, 'unknown means not on-device');
  });

  test('prefers the device default; matches the page language; handles no voices', () => {
    assert.equal(onDeviceVoice([local, localDefault, online], 'en'), localDefault);
    assert.equal(onDeviceVoice([{ ...local, lang: 'fr-FR' }], 'en'), null);
    assert.equal(onDeviceVoice([{ ...local, lang: 'EN-gb' }], 'en').name, 'Device voice');
    assert.equal(onDeviceVoice([], 'en'), null);
    assert.equal(onDeviceVoice(undefined), null);
  });
});

describe('Field hints read naturally', () => {
  test('Length and Tone explain both choices, with an example that reads as a sentence', () => {
    assert.equal(FIELDS.length.hint, 'Short = lean bullets. Standard = a little more detail.');
    assert.match(FIELDS.tone.hint, /^Formal = .+\. Plain = .+\.$/);
    for (const key of ['length', 'tone']) {
      assert.match(FIELDS[key].example, /^\w+, if .+\.$/, `${key} example`);
    }
  });
});


// ---------------------------------------------------------------------------
// Prompt fixes from real AI testing. Each test maps to one numbered fix.

describe('Prompt fixes from real AI testing', () => {
  const outputFormat = (prompt) => between(prompt, '## Output format', '## My inputs');
  const partTitles = (prompt) =>
    [...outputFormat(prompt).matchAll(/^(\d+)\. \*\*(.+?):?\*\*/gm)].map((m) => `${m[1]}. ${m[2].replace(/:$/, '')}`);
  const withForm = (sectionsText) => {
    const input = clone(persona('2').input);
    input.form = { useStandardSections: false, sectionsText };
    return input;
  };

  test('1. no added dates, years, deadlines or targets; missing ones are tagged', () => {
    for (const p of personas) {
      const { prompt } = build(p.input);
      assert.ok(prompt.includes("Never add dates, years, deadlines or targets I didn't give. If a next-year goal has no date or target, write [add date] or [add target]."), p.id);
      assert.ok(outputFormat(prompt).includes('write [add date] or [add target] where one is missing'), `${p.id}: goals output`);
      assert.ok(!prompt.includes('by when'), `${p.id}: the prompt must not ask for a "by when" it was not given`);
    }
  });

  test('2. evidence is used only as written for that item', () => {
    for (const p of personas) {
      assert.ok(build(p.input).prompt.includes("Use evidence only exactly as I wrote it for that item. Never reuse one item's evidence for another, and never invent a generic label such as 'Certification'."), p.id);
    }
  });

  test('3. no overclaiming and no new figures', () => {
    for (const p of personas) {
      assert.ok(build(p.input).prompt.includes("Keep each result exactly as strong as I stated it (e.g. 'fell' must not become 'eliminated'). Do not calculate new figures such as percentages; quote mine."), p.id);
    }
  });

  test('4. up to 3 bullets (short) or up to 5 (standard), fewer when thin, one line for no input', () => {
    const input = clone(persona('2').input);
    input.preferences.length = 'short';
    const short = build(input).prompt;
    input.preferences.length = 'standard';
    const standard = build(input).prompt;
    assert.ok(short.includes('Up to 3 bullets per section; use fewer when inputs are thin.'));
    assert.ok(short.includes('up to 3 bullets each (fewer when inputs are thin)'));
    assert.ok(standard.includes('Up to 5 bullets per section; use fewer when inputs are thin.'));
    assert.ok(standard.includes('up to 5 bullets each (fewer when inputs are thin)'));
    for (const prompt of [short, standard]) {
      assert.ok(!/3–5 bullets|Use 3 bullets/.test(prompt), 'no fixed bullet count');
      assert.ok(prompt.includes('If a section has no input, write one line: "No input given".'));
    }
  });

  test('5. a "next year" or "goals" section in the form replaces the separate goals part', () => {
    const cases = [
      { sections: null, goalsSection: 'Next year goals' }, // standard sections
      { sections: 'Delivery 60%, Goals for 2027 40%', goalsSection: 'Goals for 2027' },
      { sections: 'Delivery 60%, Next-year plan 40%', goalsSection: 'Next-year plan' },
      { sections: 'Delivery 40%, Quality 20%, People 20%, Learning 20%', goalsSection: null },
    ];
    for (const { sections, goalsSection } of cases) {
      const input = sections ? withForm(sections) : { ...clone(persona('2').input), form: { useStandardSections: true } };
      const { prompt } = build(input);
      if (goalsSection) {
        assert.deepEqual(partTitles(prompt), ['1. 30-second manager view', '2. Section by section', '3. Top 5 achievements of the year', '4. Before you submit'], goalsSection);
        assert.ok(outputFormat(prompt).includes(`Put my next-year goals in "${goalsSection}": specific and measurable;`), goalsSection);
      } else {
        assert.deepEqual(partTitles(prompt), ['1. 30-second manager view', '2. Section by section', '3. Top 5 achievements of the year', '4. Next year goals', '5. Before you submit']);
        assert.ok(!prompt.includes('Put my next-year goals in'));
      }
    }
  });

  test('6. each input ID is used in one section only; the Top 5 may repeat', () => {
    for (const p of personas) {
      assert.ok(build(p.input).prompt.includes('Use each input ID in one section only. The Top 5 list may repeat.'), p.id);
    }
  });

  test('7. only the output parts, with no extras, and the count matches the parts', () => {
    for (const p of personas) {
      const { prompt } = build(p.input);
      const count = partTitles(prompt).length;
      assert.ok(prompt.includes(`Output only the ${count} parts above. No introduction, closing advice or offers to help.`), `${p.id}: ${count} parts`);
    }
  });

  test('8. certifications have an optional Evidence field that counts in the meter and the checklist', () => {
    // Form and page wiring.
    assert.equal(FIELDS.certEvidence.label, 'Evidence');
    assert.equal(FIELDS.certEvidence.required, false);
    assert.match(FIELDS.certEvidence.hint, /credential ID/i);
    const app = readFileSync(path.join(ROOT, 'docs', 'app.js'), 'utf8');
    assert.match(app, /\{ field: 'certEvidence', key: 'evidence' \}/, 'certification rows have the Evidence field');

    const input = clone(persona('2').input);
    const before = evidenceGaps(input);
    input.learning.certifications = [
      { name: 'Cloud developer associate', date: 'Apr 2026', evidence: 'Credential ID 9QX2-77LM' },
      { name: 'Secure coding fundamentals', date: '' },
    ];
    const gaps = evidenceGaps(input);
    assert.equal(gaps.total, before.total + 2, 'both certifications count in the meter');
    assert.equal(gaps.withEvidence, before.withEvidence + 1, 'the one with evidence counts as having evidence');
    assert.equal(evidenceMeterText(gaps), `${before.withEvidence + 1} of ${before.total + 2} items have evidence`);
    assert.deepEqual(gaps.missing.at(-1), { id: 'Y-CERT2', quarter: null, kind: 'certification', label: 'Certification: Secure coding fundamentals' });

    const { prompt } = build(input);
    assert.ok(prompt.includes('- [Y-CERT1] Certification: Cloud developer associate (Apr 2026) | Evidence: Credential ID 9QX2-77LM'));
    assert.ok(prompt.includes('- [Y-CERT2] Certification: Secure coding fundamentals | Evidence: none given'));
    const checklist = between(prompt, '**Before you submit:**', '## My inputs');
    assert.ok(checklist.includes('[Y-CERT2] Certification: Secure coding fundamentals'), 'missing certificate evidence is in the checklist');
    assert.ok(!checklist.includes('Y-CERT1'), 'a certificate with evidence is not in the checklist');
  });

  test('9. "Before you submit" shows each item in full, never cut with "…"', () => {
    const input = clone(persona('2').input);
    const long = 'Rewrote the nightly reconciliation job so that it streams records instead of loading the whole ledger into memory, which stopped the out-of-memory failures on month-end runs';
    input.contributions.find((item) => item.quarter === 'Q2' && !item.evidence).what = long;
    input.appreciation.push({ quarter: 'Q3', from: 'Head of finance operations at the regional shared-services centre', forWhat: 'staying late through three month-end closes to keep the reconciliation running', evidence: '' });
    const gaps = evidenceGaps(input);
    assert.ok(gaps.missing.some((item) => item.label === long), 'the label is the full text');
    const { prompt } = build(input);
    const checklist = between(prompt, '**Before you submit:**', '## My inputs');
    assert.ok(checklist.includes(long), 'the long contribution is shown in full');
    assert.ok(checklist.includes('Appreciation from Head of finance operations at the regional shared-services centre for staying late through three month-end closes to keep the reconciliation running'));
    const itemLines = checklist.split('\n').filter((l) => /^\s+- \[/.test(l));
    assert.ok(itemLines.length > 0);
    for (const l of itemLines) assert.ok(!l.includes('…'), `cut item: ${l}`);
    assert.ok(checklist.includes('Show each item\'s full text; never shorten it with "…".'), 'the AI is told not to cut items');
  });
});

// ---------------------------------------------------------------------------
// Round 2 fixes from real AI testing (all 4 Development personas). One test per fix.

describe('Round 2 fixes from real AI testing', () => {
  const checklistOf = (prompt) => between(prompt, '**Before you submit:**', '## My inputs');

  test('A. goals, skills and the miss never take an evidence tag or appear as missing evidence', () => {
    const input = clone(persona('2').input);
    input.learning.skills = [{ skill: 'Terraform modules', appliedWhere: '' }];
    input.miss = { what: 'Shipped the export feature a sprint late.', changed: 'I now flag scope changes on day one.' };
    input.nextYear.goals = ['Lead the payments re-platform'];
    const { prompt } = build(input);
    assert.ok(prompt.includes('Next-year goals, skills learned and the miss never take an evidence tag. Goal bullets do not end with (Evidence: …); show [add date] or [add target] inline only where one is missing. Never list goals, skills or the miss under items with no evidence.'));
    assert.ok(prompt.includes('goal, skill and miss bullets take no evidence tag'), 'the output format repeats the exception');
    assert.ok(between(prompt, '## Output format', '## My inputs').includes('where one is missing, inline; no evidence tag'), 'goal instructions say no evidence tag');
    const gaps = evidenceGaps(input);
    for (const item of gaps.missing) assert.ok(['contribution', 'appreciation', 'people', 'certification'].includes(item.kind), item.kind);
    // Undated goals have their own list (fix F2), so look only at the no-evidence list.
    const noEvidence = between(checklistOf(prompt), 'Items with no evidence yet', 'Goals with no date yet');
    for (const text of ['Lead the payments re-platform', 'Terraform modules', 'Shipped the export feature a sprint late.']) {
      assert.ok(!noEvidence.includes(text), `"${text}" must not be listed as missing evidence`);
    }
  });

  test('B. People items have an optional Evidence field, counted in the meter and "Before you submit"', () => {
    assert.equal(FIELDS.peopleEvidence.label, 'Evidence');
    assert.equal(FIELDS.peopleEvidence.required, false);
    const app = readFileSync(path.join(ROOT, 'docs', 'app.js'), 'utf8');
    assert.match(app, /\{ field: 'peopleEvidence', key: 'evidence'/, 'People rows have the Evidence field');

    const input = clone(persona('3').input);
    const before = evidenceGaps({ ...input, people: [] });
    input.people = [
      { when: 'Q2', who: '2 architects', how: 'Design review coaching', result: 'Both lead reviews', evidence: 'Review calendar, May' },
      { when: 'Whole year', who: 'Engineering guild', how: 'Monthly architecture forum', result: '' },
    ];
    const gaps = evidenceGaps(input);
    assert.equal(gaps.total, before.total + 2, 'both People items count in the meter');
    assert.equal(gaps.withEvidence, before.withEvidence + 1);
    assert.deepEqual(gaps.missing.find((item) => item.id === 'Y-P1'), { id: 'Y-P1', quarter: null, kind: 'people', label: 'People: Engineering guild, Monthly architecture forum' });
    assert.ok(!gaps.missing.some((item) => item.id === 'Q2-P1'), 'a People item with evidence is not missing');

    const { prompt } = build(input);
    assert.ok(prompt.includes('- [Q2-P1] Who: 2 architects | How: Design review coaching | Result: Both lead reviews | Evidence: Review calendar, May'));
    assert.ok(prompt.includes('- [Y-P1] Who: Engineering guild | How: Monthly architecture forum | Result: none given | Evidence: none given'));
    const checklist = checklistOf(prompt);
    assert.ok(checklist.includes('[Y-P1] People: Engineering guild, Monthly architecture forum'));
    assert.ok(!checklist.includes('Q2-P1'));
  });

  test('C. the Situation is background only', () => {
    for (const p of personas) {
      assert.ok(build(p.input).prompt.includes('The Situation is background only. Never claim it was solved, removed or ended unless my Result says so.'), p.id);
    }
  });

  test('D. nothing is dropped: every input appears in a section', () => {
    for (const p of personas) {
      assert.ok(build(p.input).prompt.includes('Every input must appear in the sections. If one does not fit any section, put it in the closest section; never drop it, especially certifications and the miss. The Top 5 list may leave things out.'), p.id);
    }
  });

  test('E. no "Skipped quarters" line in the pre-filled checklist, but the not-a-gap rule stays', () => {
    const input = clone(persona('1').input);
    input.skippedQuarters = [{ quarter: 'Q4', reason: 'Parental leave' }];
    const { prompt } = build(input);
    const checklist = checklistOf(prompt);
    assert.ok(!/skipped/i.test(checklist), checklist);
    assert.ok(!prompt.includes('not gaps, do not list them'));
    assert.ok(prompt.includes('A quarter marked "skipped" is not a gap: I had nothing to report for it. Do not list it in "Before you submit" and do not fill it with anything.'));
    assert.ok(prompt.includes('Q4: skipped (Parental leave).'), 'the quarter itself still says it was skipped');
    assert.deepEqual(evidenceGaps(input).emptyQuarters, []);
  });
});

// ---------------------------------------------------------------------------
// Fix F, from Architecture-track testing.

describe('Fix F: goal targets and goal dates', () => {
  test('F1. a goal with a number, count, deliverable or certification already has a target', () => {
    for (const p of personas) {
      assert.ok(build(p.input).prompt.includes("A goal that already has a number, percentage, count, named deliverable or certification already has a target. Write [add target] only when a goal has no measurable outcome (e.g. 'progress toward a role')."), p.id);
    }
  });

  test('F2. dated goals: a quarter, a month, a year, or "by" + a time word', () => {
    for (const goal of [
      'Cut P2 MTTR from 4 h to 2 h by Q3',
      'Publish 2 more reference designs in q4',
      'Pass the cloud architect exam in March',
      'Launch the design forum by Sep.',
      'Hand over the runbook in May',
      'Reach 95% SLA in 2027',
      'Close all audit findings in FY27',
      'Retire the legacy queue by year-end',
      'Retire the legacy queue by end of year',
      'Mentor 2 engineers by the end of the quarter',
      'Ship the API gateway by mid-year',
      'Move reporting to the new platform by H2',
      'Cut cloud spend by half by Q4', // edge: "by half" is an amount, but Q4 is a date
    ]) {
      assert.equal(goalHasDate(goal), true, goal);
    }
  });

  test('F2. undated goals: no quarter, month, year or "by" + time word', () => {
    for (const goal of [
      'Cut cloud spend by half', // edge: "by half" alone is not a date
      'Reduce review time by 2 days',
      'Cut defects by 20%',
      'Own one feature end to end',
      'Decrease escalations by a third', // "Dec" inside a word is not December
      'Make progress toward a lead architect role',
      'Run a marketing-style demo day', // "mar" inside a word is not March
      'I may take on the platform guild', // lower-case "may" is a verb, not May
      'Qualify 3 vendors for the new stack', // "Q" inside a word is not a quarter
      '',
    ]) {
      assert.equal(goalHasDate(goal), false, goal);
    }
  });

  test('F2. "Before you submit" pre-lists goals with no date, in full, and not dated ones', () => {
    const input = clone(persona('3').input);
    input.nextYear.goals = [
      'Publish 2 more reusable reference designs by Q3',
      'Cut cloud spend by half',
      'Make progress toward a lead architect role',
    ];
    const gaps = evidenceGaps(input);
    assert.deepEqual(gaps.undatedGoals, ['Cut cloud spend by half', 'Make progress toward a lead architect role']);
    const { prompt } = build(input);
    const checklist = between(prompt, '**Before you submit:**', '## My inputs');
    const goalsBlock = between(checklist, 'Goals with no date yet', 'Quarters with no input');
    assert.ok(goalsBlock.includes('Goals with no date yet (write [add date] for each):'));
    assert.ok(goalsBlock.includes('   - Cut cloud spend by half\n'));
    assert.ok(goalsBlock.includes('   - Make progress toward a lead architect role\n'));
    assert.ok(!goalsBlock.includes('reference designs by Q3'), 'a dated goal is not listed');
    // Goals never count as evidence items (fix A): the meter is unchanged.
    const noGoals = evidenceGaps({ ...input, nextYear: { ...input.nextYear, goals: [] } });
    assert.equal(gaps.total, noGoals.total);
  });

  test('F2. all goals dated says "none"; no goals at all adds no goals line', () => {
    const input = clone(persona('3').input);
    input.nextYear.goals = ['Publish 2 more reusable reference designs by Q3'];
    assert.ok(build(input).prompt.includes('   Goals with no date yet: none in my inputs.'));
    input.nextYear.goals = [];
    assert.ok(!build(input).prompt.includes('Goals with no date yet'));
  });
});

describe('Fix F2: ongoing time spans count as dated', () => {
  test('goals with an ongoing time span are dated; a goal with none stays undated', () => {
    for (const goal of [
      'Keep graduate time-to-hire under 25 days all year',
      'Keep audit findings at zero for the full year',
      'Keep payroll accuracy above 99.8% every month',
      'Hold visa approval rate above 95% for the whole year',
      'Run the knowledge forum throughout the year',
      'Publish the cost report each month',
      'Review every vendor contract every quarter',
      'Close each quarter with zero overdue tickets', // "each quarter"
      'Send the hiring update each week',
      'Run a monthly design review',
      'Hold quarterly town halls',
      'Keep the help desk staffed year-round',
    ]) {
      assert.equal(goalHasDate(goal), true, goal);
    }
    assert.equal(goalHasDate('Improve payroll accuracy'), false);
  });

  test('the three ongoing goals are not pre-listed; "Improve payroll accuracy" is', () => {
    const input = clone(persona('5').input);
    input.nextYear.goals = [
      'Keep graduate time-to-hire under 25 days all year',
      'Keep audit findings at zero for the full year',
      'Keep payroll accuracy above 99.8% every month',
      'Improve payroll accuracy',
    ];
    assert.deepEqual(evidenceGaps(input).undatedGoals, ['Improve payroll accuracy']);
    const goalsBlock = between(build(input).prompt, 'Goals with no date yet', 'Quarters with no input');
    assert.ok(goalsBlock.includes('   - Improve payroll accuracy\n'));
    assert.ok(!goalsBlock.includes('Keep '), goalsBlock);
  });
});

// ---------------------------------------------------------------------------
// Fixes G, H and I, from Support & Run testing.

describe('Fixes G, H, I from Support & Run testing', () => {
  const MUST_FLAG = ['Reduce escalations further', 'Learn Kubernetes basics', 'Improve payroll accuracy'];
  const MUST_NOT_FLAG = [
    'Reduce P1 incidents by 30%',
    'Grow the team from 9 to 14',
    'Keep SLA above 97% every month',
    'Publish event-driven design standards',
    'Earn TOGAF Foundation',
    'Present at one architecture review board',
    'Roll out AI code review to all repositories',
  ];

  test('G. goals with a change verb and no number need a target', () => {
    for (const goal of MUST_FLAG) assert.equal(goalNeedsTarget(goal), true, goal);
    for (const goal of MUST_NOT_FLAG) assert.equal(goalNeedsTarget(goal), false, goal);
  });

  test('G. edge cases: codes and years are not numbers; number words are', () => {
    for (const goal of [
      'Reduce P1 incidents further', // "1" in P1 is a code, not a target
      'Improve release quality by Q3', // a date, not a target
      'Cut costs in 2027', // a year, not a target
      'Strengthen the on-call rota',
      'Enhance the onboarding guide',
      'Better our handover notes',
      'Lower the noise from alerts',
      'Increasing automation across the team', // other verb forms count
    ]) {
      assert.equal(goalNeedsTarget(goal), true, goal);
    }
    for (const goal of [
      'Cut cloud spend by half',
      'Reduce open audit findings to zero',
      'Double the number of self-service fixes',
      'Raise CSAT from 7.8 to 8.5',
      'Cutover to the new platform', // "cutover" is not the verb "cut"
      '',
    ]) {
      assert.equal(goalNeedsTarget(goal), false, goal);
    }
  });

  test('G. "Before you submit" pre-lists goals with no measurable target, in full', () => {
    const input = clone(persona('1').input);
    input.nextYear.goals = [...MUST_FLAG, ...MUST_NOT_FLAG];
    assert.deepEqual(evidenceGaps(input).untargetedGoals, MUST_FLAG);
    const { prompt } = build(input);
    const block = between(prompt, 'Goals with no measurable target', 'Quarters with no input');
    assert.ok(block.startsWith('Goals with no measurable target (write [add target] for each):'));
    for (const goal of MUST_FLAG) assert.ok(block.includes(`   - ${goal}\n`), goal);
    for (const goal of MUST_NOT_FLAG) assert.ok(!block.includes(goal), goal);
    // Goals still never count as evidence items (fix A).
    assert.equal(evidenceGaps(input).total, evidenceGaps(persona('1').input).total);
  });

  test('G. all goals measurable says "none"; no goals at all adds no target line', () => {
    const input = clone(persona('1').input);
    input.nextYear.goals = ['Reduce P1 incidents by 30%'];
    assert.ok(build(input).prompt.includes('   Goals with no measurable target: none in my inputs.'));
    input.nextYear.goals = [];
    assert.ok(!build(input).prompt.includes('Goals with no measurable target'));
  });

  test('H. the miss is stated exactly as written', () => {
    for (const p of personas) {
      assert.ok(build(p.input).prompt.includes('State the miss exactly as I wrote it. Do not soften it, excuse it, or reframe it as a strength.'), p.id);
    }
  });

  test('I. manager view line 2 is a second key result followed by its evidence in brackets (wording from fix K)', () => {
    for (const p of personas) {
      const view = between(build(p.input).prompt, '**30-second manager view:**', '2. **Section by section**');
      assert.ok(view.includes("Line 2: one second key result only (not two joined together), followed by only that result's evidence in brackets."), p.id);
      assert.ok(!view.includes('with its proof'), p.id);
    }
  });
});

// ---------------------------------------------------------------------------
// Hero and credibility: highlights ticker, demo button, disclaimer, creator card.

describe('Hero: highlights ticker, demo button, disclaimer and creator card', () => {
  const read = (file) => readFileSync(path.join(ROOT, file), 'utf8');
  const CREATOR_LINES = [
    'Built by Dhruva Rajagopal',
    "Engineering and Service Delivery Leader · 16 years' experience",
    'Leading a global team of 140+ across engineering and operations, and reviewing their appraisals every year. Designed and built with AI pair-programming.',
  ];
  const DISCLAIMER = "Year in Proof is a free writing aid. It doesn't submit anything for you and doesn't guarantee any appraisal outcome. Always review and edit the AI's draft before you submit it. You are responsible for everything you submit, and for following your company's rules on appraisals and on sharing information with AI tools. The creator accepts no responsibility for how the text is used or for any outcome.";
  const LINKS = { LinkedIn: 'https://www.linkedin.com/in/dhruva900/', GitHub: 'https://github.com/dhruva-rajagopal' };

  test('the tagline is the new 3-line-summary headline, with the title and pill kept', () => {
    const html = read('docs/index.html');
    assert.ok(html.includes('<p class="hero-tagline">Turn a whole year of work into a 3-line summary your manager will actually read, with proof behind every claim.</p>'));
    assert.ok(html.includes('<h1 class="hero-title">Year in Proof</h1>'));
    assert.ok(html.includes('<p class="hero-subtitle">Appraisal Prep Kit</p>'));
  });

  test('ticker items come from content.js, in order, and are not hard-coded in the page', () => {
    assert.deepEqual(TICKER_ITEMS.map((item) => item.text), [
      'Free',
      'Nothing stored: runs in your browser',
      'Works with ChatGPT, Gemini, Claude and Copilot',
      'Tested on 20 roles across 3 AIs',
      'Flags missing proof instead of inventing it',
      "Paste into your company's appraisal system or send it to your manager",
    ]);
    assert.ok(!TICKER_ITEMS.some((item) => /demo/i.test(item.text) || item.action), 'the demo is no longer in the ticker');
    const html = read('docs/index.html');
    for (const item of TICKER_ITEMS) assert.ok(!html.includes(item.text), `"${item.text}" is hard-coded in index.html`);
    const app = read('docs/app.js');
    assert.match(app, /TICKER_ITEMS\.map\(/, 'the page builds the ticker from content.js');
  });

  test('screen readers get the items once: the scrolling copy is aria-hidden and inert', () => {
    const html = read('docs/index.html');
    assert.match(html, /<ul class="ticker-list" id="ticker-list"><\/ul>/);
    assert.match(html, /<ul class="ticker-list ticker-copy" id="ticker-copy" aria-hidden="true" inert><\/ul>/);
    assert.match(html, /<button type="button" class="ticker-toggle" id="ticker-toggle">[\s\S]*?Pause highlights/, 'a visible pause/play toggle');
  });

  test('the ticker moves only without reduced motion, and pauses on hover, focus and the toggle', () => {
    const css = read('docs/style.css');
    // Remove every "prefers-reduced-motion: no-preference" block; no ticker motion may remain.
    let outside = css;
    for (let at = outside.indexOf('@media (prefers-reduced-motion: no-preference)'); at !== -1; at = outside.indexOf('@media (prefers-reduced-motion: no-preference)')) {
      let depth = 0; let end = outside.indexOf('{', at);
      for (; end < outside.length; end++) {
        if (outside[end] === '{') depth++;
        else if (outside[end] === '}' && --depth === 0) break;
      }
      outside = outside.slice(0, at) + outside.slice(end + 1);
    }
    assert.ok(!/animation\s*:/.test(outside), 'an animation runs outside "prefers-reduced-motion: no-preference"');
    assert.match(css, /\.ticker-track \{ width: max-content; animation: ticker-scroll/);
    for (const pause of ['.ticker-viewport:hover .ticker-track', '.ticker-viewport:focus-within .ticker-track', '.ticker.is-paused .ticker-track']) {
      assert.ok(css.includes(pause), `missing pause rule: ${pause}`);
    }
    assert.match(css, /\.ticker-toggle \{\n  display: none;/, 'the toggle is hidden when nothing moves');
  });

  test('one demo button, under the example picker where the footnote was; hidden when there is no video', () => {
    const hasVideo = existsSync(path.join(ROOT, 'docs', 'media', 'demo.mp4'));
    assert.equal(DEMO_VIDEO.available, hasVideo, 'DEMO_VIDEO.available must match whether docs/media/demo.mp4 exists');
    assert.equal(DEMO_VIDEO.src, 'media/demo.mp4');
    const html = read('docs/index.html');
    assert.equal((html.match(/<button[^>]*>[^<]*Watch the 30-second demo/g) ?? []).length, 1, 'exactly one demo button');
    assert.ok(!read('docs/app.js').includes("className: 'ticker-demo'"), 'no demo button is built in the ticker');
    const loader = html.slice(html.indexOf('<div class="example-loader">'), html.indexOf('<ol class="flow"'));
    assert.ok(loader.includes('<button type="button" class="demo-open" id="demo-open" hidden>▶ Watch the 30-second demo</button>'), 'the demo button sits in the example loader, hidden by default');
    assert.ok(!loader.includes('Examples use made-up people and companies'), 'the footnote is gone from the hero');
    const controls = loader.slice(loader.indexOf('<div class="example-controls">'), loader.indexOf('</div>'));
    assert.ok(!/demo/i.test(controls), 'no demo button next to "See an example"');
    const app = read('docs/app.js');
    assert.match(app, /button\.hidden = !DEMO_VIDEO\.available;/, 'shown only when the video exists');
    assert.match(app, /function openDemo\(\) \{\n  if \(!DEMO_VIDEO\.available\) return;/, 'the dialog never opens without the video');
    assert.match(read('docs/style.css'), /\.demo-open\[hidden\] \{ display: none; \}/);
    assert.match(html, /media-src 'self'/, 'the video may load only from this site');
  });

  test('"Examples use made-up people and companies." stays in the footer, linked to "See an example"', () => {
    const html = read('docs/index.html');
    const footer = html.slice(html.indexOf('<footer'), html.indexOf('</footer>'));
    assert.ok(footer.includes('<p class="small" id="example-footnote">* Examples use made-up people and companies.</p>'));
    assert.match(html, /id="load-sample"[^>]*aria-describedby="example-footnote"/);
  });

  test('the footer disclaimer is its own paragraph, in the page and the README', () => {
    const html = read('docs/index.html');
    const footer = html.slice(html.indexOf('<footer'), html.indexOf('</footer>'));
    assert.ok(footer.includes(`<p class="disclaimer"><strong>Disclaimer:</strong> ${DISCLAIMER}</p>`));
    assert.ok(read('README.md').includes(`**Disclaimer:** ${DISCLAIMER}`));
    assert.ok(read('README.md').includes("Helps you write; does not replace your company's process or your manager's judgement."), 'the CLAUDE.md disclaimer stays in the README');
  });

  test('the creator card: three centred lines and two pill links, in the footer and the README', () => {
    const html = read('docs/index.html');
    const card = html.slice(html.indexOf('<div class="creator-card" id="creator-card">'), html.indexOf('</ul>', html.indexOf('creator-card')));
    assert.ok(card.includes(`<p class="creator-name">${CREATOR_LINES[0]}</p>`));
    assert.ok(card.includes(`<p class="creator-role">${CREATOR_LINES[1]}</p>`));
    assert.ok(card.includes(`<p class="creator-about">${CREATOR_LINES[2]}</p>`));
    for (const [name, url] of Object.entries(LINKS)) {
      assert.match(card, new RegExp(`<a class="pill-link" href="${url}" target="_blank" rel="noopener noreferrer">${name}<span class="visually-hidden"> \\(opens in a new tab\\)</span></a>`), `${name} pill link`);
    }
    const css = read('docs/style.css');
    assert.match(css, /\.creator-card \{[^}]*text-align: center;/, 'everything centred');
    assert.match(css, /\.creator-links \{[^}]*justify-content: center;/, 'pills centred');
    const readme = read('README.md');
    assert.ok(readme.includes(`**${CREATOR_LINES[0]}**`), 'README line 1');
    for (const line of CREATOR_LINES.slice(1)) assert.ok(readme.includes(line), `README: ${line}`);
    for (const [name, url] of Object.entries(LINKS)) assert.ok(readme.includes(`[${name}](${url})`), `README ${name} link`);
    assert.ok(html.includes('<p>Runs entirely in your browser. Nothing is sent or stored by this site.</p>'), 'the privacy footer stays');
  });

  test('the creator card glows once in view (IntersectionObserver), with no animation under reduced motion', () => {
    const app = read('docs/app.js');
    assert.match(app, /new IntersectionObserver\(/);
    assert.match(app, /card\.classList\.add\('is-lit'\);\n      observer\.disconnect\(\);/, 'lit once, then stays lit');
    const css = read('docs/style.css');
    const motion = css.slice(css.indexOf('@media (prefers-reduced-motion: no-preference)'));
    assert.match(motion, /\.creator-card\.is-lit \{ animation: creator-glow 1\.6s ease-out 1; \}/, 'the glow animates once, only without reduced motion');
    assert.match(css, /\.creator-card\.is-lit \{ box-shadow:/, 'it stays lit afterwards (and is simply lit under reduced motion)');
  });
});

describe('Demo video', () => {
  const read = (file) => readFileSync(path.join(ROOT, file), 'utf8');

  test('the video and its poster exist, and the hero button opens the demo', () => {
    assert.equal(DEMO_VIDEO.available, true);
    for (const file of [DEMO_VIDEO.src, DEMO_VIDEO.poster]) {
      assert.ok(existsSync(path.join(ROOT, 'docs', file)), `docs/${file} is missing`);
    }
    assert.equal(DEMO_VIDEO.poster, 'media/demo-poster.jpg');
    assert.match(read('docs/app.js'), /button\.addEventListener\('click', openDemo\);/);
  });

  test('the player: normal controls, plays inline, no autoplay, described for screen readers', () => {
    const html = read('docs/index.html');
    const video = html.match(/<video [^>]*>/)?.[0] ?? '';
    for (const attr of ['controls', 'playsinline', 'preload="none"', 'aria-describedby="demo-desc"']) {
      assert.ok(video.includes(attr), `video is missing ${attr}`);
    }
    assert.ok(!/autoplay/i.test(video), 'the video must not autoplay');
    assert.ok(!/\bsrc=|poster=/.test(video), 'the video and poster load only when the dialog opens');
    assert.ok(html.includes('<p class="visually-hidden" id="demo-desc">A 27-second walkthrough: pick your track and level, add your work quarter by quarter with proof, copy the prompt into any AI, and get a 3-line manager view where missing proof is flagged.</p>'));
    assert.match(html, /<dialog [^>]*aria-describedby="demo-desc"/);
    assert.match(html, /<button type="button" class="demo-close" id="demo-close" aria-label="Close demo">/, 'a labelled ✕ button');
    const code = read('docs/app.js').replace(/^\s*\/\/.*$/gm, ''); // ignore comments
    assert.ok(!/\.autoplay\b|autoplay:|\.play\(\)/.test(code), 'nothing in app.js starts playback');
    assert.match(html, /media-src 'self'/);
  });

  test('closing the dialog (✕, Esc or outside) pauses and resets the video', () => {
    const app = read('docs/app.js');
    assert.match(app, /dialog\.addEventListener\('close', resetDemo\)/, 'every way of closing fires "close"');
    const reset = app.slice(app.indexOf('function resetDemo()'), app.indexOf('\n}\n', app.indexOf('function resetDemo()')));
    for (const step of ['video.pause();', 'video.currentTime = 0;', 'video.load();']) assert.ok(reset.includes(step), `resetDemo: ${step}`);
    assert.match(app, /if \(!inside\) dialog\.close\(\);/, 'a click outside the dialog box closes it');
    assert.match(app, /video\.poster = DEMO_VIDEO\.poster;/, 'the poster is set when the dialog opens');
  });

  test('CLAUDE.md and the README mention the demo', () => {
    assert.match(read('CLAUDE.md'), /- Demo video \(docs\/media\/demo\.mp4/);
    assert.ok(read('README.md').includes('**[▶ 30-second demo](https://dhruva-rajagopal.github.io/appraisal-prep-kit/)**'));
  });
});

// ---------------------------------------------------------------------------
// Fixes J and K, from Delivery & Management and Internal Functions testing.

describe('Fixes J and K', () => {
  test('J. no outcome-judging words unless the user used them', () => {
    for (const p of personas) {
      assert.ok(build(p.input).prompt.includes("Don't add words that judge the outcome (smooth, seamless, successful, successfully, significant, major) unless I used them."), p.id);
    }
  });

  test('K. manager view line 2 is one result only, with only that result\'s evidence', () => {
    for (const p of personas) {
      const view = between(build(p.input).prompt, '**30-second manager view:**', '2. **Section by section**');
      assert.ok(view.includes("Line 2: one second key result only (not two joined together), followed by only that result's evidence in brackets."), p.id);
      assert.ok(!view.includes('Line 2: a second key result, followed by its evidence'), `${p.id}: old wording`);
      assert.equal((view.match(/^\s+Line \d:/gm) ?? []).length, 3, `${p.id}: still exactly 3 lines`);
    }
  });
});

// ---------------------------------------------------------------------------
// Mobile polish, from a 375px test of the live page.

describe('Mobile polish', () => {
  const read = (file) => readFileSync(path.join(ROOT, file), 'utf8');
  const css = () => read('docs/style.css');
  const code = (file) => read(file).replace(/^\s*\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
  // The body of the first @media block whose query matches, or '' when there is none.
  const mediaBlock = (sheet, query) => {
    const start = sheet.search(query);
    if (start < 0) return '';
    let depth = 0;
    for (let i = sheet.indexOf('{', start); i < sheet.length; i++) {
      if (sheet[i] === '{') depth++;
      else if (sheet[i] === '}' && --depth === 0) return sheet.slice(start, i + 1);
    }
    return '';
  };

  test('1. fields use at least 16px text on screens under 768px', () => {
    const block = mediaBlock(css(), /@media \(max-width: 767\.98px\)/);
    assert.ok(block, 'a max-width: 767.98px media block');
    assert.match(block, /input, textarea, select \{ font-size: max\(16px, 1rem\) !important; \}/);
  });

  test('2. each ⓘ hint keeps its 28px look with a 44 × 44px tap area on touch screens', () => {
    const sheet = css();
    assert.match(sheet, /\.hint-toggle \{[^}]*width: 1\.75rem; height: 1\.75rem;/, '28px button');
    const block = mediaBlock(sheet, /@media \(pointer: coarse\) \{\s*\.hint-toggle/);
    assert.match(block, /\.hint-toggle \{ position: relative; \}/);
    assert.match(block, /\.hint-toggle::after \{[^}]*content: "";[^}]*position: absolute;[^}]*width: 44px; height: 44px; transform: translate\(-50%, -50%\);/);
  });

  test('3. the demo video is full width on phones, with a full-screen tip under it on touch screens', () => {
    const html = read('docs/index.html');
    const dialog = html.slice(html.indexOf('<dialog class="demo-dialog"'), html.indexOf('</dialog>'));
    assert.match(dialog, /<\/video>\s*<p class="demo-tip">Tip: tap ⛶ for full screen or rotate your phone\.<\/p>\s*$/, 'one line right under the video');
    const sheet = css();
    assert.match(sheet, /\.demo-tip \{ display: none;/, 'hidden by default');
    const phone = mediaBlock(sheet, /@media \(max-width: 640px\) \{\s*\.demo-dialog/);
    assert.match(phone, /\.demo-dialog \{ width: calc\(100vw - 0\.5rem\); max-width: calc\(100vw - 0\.5rem\); padding: 0\.75rem 0; \}/);
    assert.match(mediaBlock(sheet, /@media \(hover: none\) and \(pointer: coarse\)/), /\.voice-tip, \.demo-tip \{ display: block; \}/, 'shown only on touch screens');
  });

  test('4a. the voice tip text lives in content.js, and app.js uses it (not hard-coded in the page)', () => {
    assert.equal(VOICE_TIP, '🎤 Tip: tap the mic on your phone keyboard to speak instead of typing.');
    const app = read('docs/app.js');
    assert.match(app, /^\s+VOICE_TIP,$/m, 'imported from content.js');
    assert.match(app, /el\('p', \{ className: 'voice-tip', text: VOICE_TIP \}\)/);
    assert.ok(!app.includes('tap the mic'), 'not hard-coded in app.js');
    assert.ok(!read('docs/index.html').includes('tap the mic'), 'not hard-coded in index.html');
    assert.match(app, /^  initVoiceTips\(\); \/\/ after the first rows exist\n\}\n\ninit\(\);/m, 'started at the end of init(), once the rows exist');
  });

  test('4b. one voice tip per section, right under its first visible text box', () => {
    const app = read('docs/app.js');
    const place = app.slice(app.indexOf('function placeVoiceTips()'), app.indexOf('\n}\n', app.indexOf('function placeVoiceTips()')));
    assert.match(app, /const TEXT_BOX = 'input\[type="text"\], textarea';/);
    assert.match(place, /for \(const section of \$\$\('section\.card', form\)\)/, 'each form section');
    assert.match(place, /\.find\(\(control\) => !control\.closest\('\[hidden\]'\)\)/, 'first visible text box (a skipped quarter hides its rows)');
    assert.match(place, /let tip = \$\('\.voice-tip', section\);/, 'reuses the one tip of the section');
    assert.match(place, /box\.after\(tip\);/, 'placed right under the box');
  });

  test('4c. the voice tip shows only on touch screens', () => {
    const sheet = css();
    assert.match(sheet, /\.voice-tip \{ display: none;/, 'hidden by default (mouse and keyboard)');
    const touch = mediaBlock(sheet, /@media \(hover: none\) and \(pointer: coarse\)/);
    assert.match(touch, /\.voice-tip, \.demo-tip \{ display: block; \}/, 'shown only in the touch media query');
    const shown = [...sheet.matchAll(/\.voice-tip[^{]*\{[^}]*display: (?!none)/g)].map((m) => m.index);
    for (const at of shown) assert.ok(touch.includes(sheet.slice(at, at + 40)), 'every rule that shows the tip is inside the touch query');
  });

  test('4d. no microphone or speech-recognition API anywhere in docs/', () => {
    for (const file of ['docs/app.js', 'docs/content.js', 'docs/promptBuilder.js', 'docs/samples.js', 'docs/index.html']) {
      assert.ok(!/getUserMedia|SpeechRecognition|webkitSpeechRecognition|mediaDevices|MediaRecorder/.test(code(file)), file);
    }
    assert.match(read('docs/index.html'), /default-src 'none'/, 'the CSP still allows nothing by default');
  });

  test('CLAUDE.md Page features mention the mobile polish and the voice tip', () => {
    const claude = read('CLAUDE.md');
    assert.ok(claude.includes('"🎤 Tip: tap the mic on your phone keyboard to speak instead of typing."'));
    assert.ok(claude.includes('content.js (VOICE_TIP)'));
    assert.ok(claude.includes('at least 16px text'));
    assert.ok(claude.includes('44 × 44px tap area'));
    assert.ok(claude.includes('"Tip: tap ⛶ for full screen or rotate\n  your phone."'));
  });
});

// ---------------------------------------------------------------------------
// The minimum-contributions rule is a warning, not a block (counts contributions, not quarters).

describe('Minimum contributions: at least 1 required, a note under 3', () => {
  const read = (file) => readFileSync(path.join(ROOT, file), 'utf8');
  const withContributions = (items) => {
    const input = clone(persona('2').input);
    input.contributions = items;
    input.skippedQuarters = [];
    return input;
  };
  const item = (quarter, n) => ({ quarter, what: `Shipped change ${quarter}-${n}.`, result: 'Fewer errors.', evidence: `Ticket ${quarter}-${n}` });

  test('the texts are exactly as specified', () => {
    assert.equal(NO_CONTRIBUTIONS_ERROR, 'Add at least one contribution. You can put up to 3 in any quarter.');
    assert.equal(FEW_CONTRIBUTIONS_NOTE, 'Managers usually expect at least 3 contributions. You can add up to 3 in any one quarter. Add more if you can, or use this prompt as it is.');
  });

  test('0 contributions is an error, with no prompt', () => {
    const result = buildPrompt(withContributions([]));
    assert.equal(result.ok, false);
    assert.equal(result.prompt, null);
    assert.deepEqual(result.notes, []);
    assert.ok(result.errors.some((e) => e.field === 'contributions' && e.message === NO_CONTRIBUTIONS_ERROR));
  });

  test('1 contribution builds the prompt, with the note', () => {
    const result = buildPrompt(withContributions([item('Q2', 1)]));
    assert.equal(result.ok, true, JSON.stringify(result.errors));
    assert.ok(result.prompt.includes('Shipped change Q2-1.'));
    assert.deepEqual(result.notes, [FEW_CONTRIBUTIONS_NOTE]);
    assert.ok(!result.warnings.includes(FEW_CONTRIBUTIONS_NOTE), 'a note, not a warning');
    assert.ok(!result.prompt.includes('Managers usually expect'), 'the note is for the person, not part of the prompt');
  });

  test('2 contributions build the prompt, with the note', () => {
    const result = buildPrompt(withContributions([item('Q1', 1), item('Q3', 1)]));
    assert.equal(result.ok, true);
    assert.deepEqual(result.notes, [FEW_CONTRIBUTIONS_NOTE]);
  });

  test('3 contributions in one quarter build the prompt, with no note', () => {
    const result = buildPrompt(withContributions([item('Q4', 1), item('Q4', 2), item('Q4', 3)]));
    assert.equal(result.ok, true, JSON.stringify(result.errors));
    assert.deepEqual(result.notes, []);
    for (const n of [1, 2, 3]) assert.ok(result.prompt.includes(`Shipped change Q4-${n}.`));
  });

  test('every golden persona (3 or more contributions) builds with no note', () => {
    for (const p of personas) assert.deepEqual(build(p.input).notes, [], p.id);
  });

  test('the page shows notes above the output, separate from warnings', () => {
    const html = read('docs/index.html');
    const output = html.slice(html.indexOf('<section id="output"'), html.indexOf('</section>', html.indexOf('<section id="output"')));
    assert.match(output, /<div id="notes" class="notice notice-info" hidden><\/div>/);
    assert.ok(output.indexOf('id="notes"') < output.indexOf('id="prompt-text"'), 'the note sits above the prompt');
    const app = read('docs/app.js');
    assert.match(app, /notes\.replaceChildren\(\.\.\.result\.notes\.map\(\(n\) => el\('p', \{ text: n \}\)\)\);/);
    assert.match(app, /notes\.hidden = result\.notes\.length === 0;/);
    assert.ok(!app.includes('Managers usually expect'), 'the note text lives in content.js');
  });

  test('the hint says it counts contributions, not quarters', () => {
    const html = read('docs/index.html');
    assert.ok(html.includes('Up to 3 per quarter. Aim for at least 3 in total; they can all be in one quarter.'));
    for (const file of ['docs/index.html', 'docs/app.js', 'docs/content.js', 'docs/promptBuilder.js', 'README.md', 'CLAUDE.md']) {
      assert.ok(!/At least 3 in total are required|at-least-3 rule/.test(read(file)), `${file}: old wording`);
    }
  });

  test('CLAUDE.md Inputs describe the new rule', () => {
    const claude = read('CLAUDE.md').replace(/\s+/g, ' ');
    assert.ok(claude.includes('At least 1 in total is required'));
    assert.ok(claude.includes('"Add at least one contribution. You can put up to 3 in any quarter."'));
    assert.ok(claude.includes(`"${FEW_CONTRIBUTIONS_NOTE}"`));
    assert.ok(claude.includes('"Up to 3 per quarter. Aim for at least 3 in total; they can all be in one quarter."'));
  });
});

// ---------------------------------------------------------------------------
// Final re-check and the known limitation.

describe('Final re-check and known limitation', () => {
  const read = (file) => readFileSync(path.join(ROOT, file), 'utf8');
  const LIMIT = 'Occasionally an AI leaves one contribution out of the sections (it still appears in the 3-line view or top 5). Seen 3 times in about 75 answers. Before you submit, check every contribution appears in your draft.';

  test('the page lists "Before you submit" checks from content.js under the prompt output', () => {
    assert.ok(BEFORE_YOU_SUBMIT.includes('Check that every contribution you entered appears in the draft.'));
    const html = read('docs/index.html');
    const output = html.slice(html.indexOf('<section id="output"'), html.indexOf('</section>', html.indexOf('<section id="output"')));
    assert.match(output, /<h3 id="h-before-submit">Before you submit<\/h3>\s*<ul class="before-submit" id="before-submit-list" aria-labelledby="h-before-submit"><\/ul>/);
    assert.ok(output.indexOf('id="before-submit-list"') > output.indexOf('id="prompt-text"'), 'under the prompt');
    const app = read('docs/app.js');
    assert.match(app, /\$\('#before-submit-list'\)\.replaceChildren\(\.\.\.BEFORE_YOU_SUBMIT\.map\(\(text\) => el\('li', \{ text \}\)\)\);/);
    assert.match(app, /^  buildBeforeSubmit\(\);$/m, 'built by init()');
    assert.ok(!html.includes('every contribution you entered') && !app.includes('every contribution you entered'), 'text lives in content.js');
  });

  test('eval-results.md records the final re-check and the known limitation', () => {
    const evals = read('docs/eval-results.md');
    assert.ok(evals.includes('### Final re-check (after fixes J and K), ChatGPT'));
    assert.ok(evals.includes('| **Total** | **26/29** | **29/29** |'));
    const flat = evals.replace(/\s+/g, ' ');
    assert.ok(flat.includes("Gemini and Perplexity passed all three again. Every failure that was re-checked is now fixed. The Support & Run L1 miss ('avoid disruption') is the same kind of slip fix J addresses, but it was not re-run."));
    assert.ok(!flat.includes('Every failure found in testing is fixed'), 'no claim beyond what was re-run');
    assert.ok(evals.includes('## Known limitation'));
    assert.ok(evals.replace(/\s+/g, ' ').includes(LIMIT));
  });

  test('CLAUDE.md Page features describe the "Before you submit" list', () => {
    const claude = read('CLAUDE.md').replace(/\s+/g, ' ');
    assert.ok(claude.includes('- "Before you submit" list under the prompt output'));
    assert.ok(claude.includes('content.js (BEFORE_YOU_SUBMIT)'));
  });

  test('the README has the re-check result and the known limitation', () => {
    const readme = read('README.md');
    assert.ok(readme.includes('Final re-check after fixes J–K: ChatGPT 29/29.'));
    assert.ok(readme.includes(`**Known limitation:** ${LIMIT}`));
  });
});
