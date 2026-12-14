// Static content for the Appraisal Prep Kit.
// Levels, tracks, sub-functions, field hints and examples, the recall guide, the
// "Where to find this" tips, the highlights ticker and demo video, and small pure helpers
// for "Listen".
// No DOM access here, so both the page and the tests can import it.
// Every company, person and client named in this file is fictional.

export const LEVELS = [
  {
    id: 'L1',
    name: 'Contributor',
    years: '0–5',
    emphasis: 'Reliable delivery, quality of work, learning speed, teamwork',
  },
  {
    id: 'L2',
    name: 'Senior / Owner',
    years: '5–10',
    emphasis:
      'Owned outcomes end to end, fixed problems before being asked, helped juniors, raised quality',
  },
  {
    id: 'L3',
    name: 'Lead',
    years: '10–15',
    emphasis:
      'Team results, client or stakeholder relationship, improvements that stuck, developing people',
  },
  {
    id: 'L4',
    name: 'Leader',
    years: '15+',
    emphasis:
      'Business impact (revenue, cost, risk, growth), strategy, building leaders, organisation-wide change',
  },
];

export const TRACKS = [
  {
    id: 'development',
    name: 'Development / Engineering',
    metrics:
      'Features shipped, defects reduced, release frequency, performance gains, automation, code reviews',
  },
  {
    id: 'architecture',
    name: 'Architecture',
    metrics:
      'Design decisions, standards adopted, cost or performance gains, risks avoided, reuse',
  },
  {
    id: 'support-run',
    name: 'Support & Run (Operations)',
    metrics:
      'SLA %, incidents handled, MTTR, recurring problems removed, automation, on-call, uptime',
  },
  {
    id: 'delivery-management',
    name: 'Delivery & Management',
    metrics:
      'On time and on budget, client satisfaction, escalations reduced, margin/P&L, team growth, retention',
  },
  {
    id: 'internal',
    name: 'Internal Functions (serving internal customers)',
    metrics:
      'Time-to-hire, offer-to-join ratio, visa turnaround and approval rate, payroll accuracy, query resolution time, internal satisfaction score, audit findings closed, cost saved, policies or processes rolled out',
  },
];

export const INTERNAL_TRACK_ID = 'internal';
export const OTHER_SUB_FUNCTION_ID = 'other';

// Shown only when the Internal Functions track is selected.
// `focus` narrows the track metrics to what this function is usually judged on.
export const SUB_FUNCTIONS = [
  { id: 'hr-bp', name: 'HR / HR Business Partner', focus: 'Attrition, engagement scores, employee query resolution time, policies rolled out' },
  { id: 'talent-acquisition', name: 'Talent Acquisition / Recruitment', focus: 'Time-to-hire, offer-to-join ratio, cost per hire, hiring manager satisfaction' },
  { id: 'global-mobility', name: 'Global Mobility & Immigration (Visa)', focus: 'Visa turnaround time, visa approval rate, compliance findings, employee experience' },
  { id: 'payroll', name: 'Payroll & Compensation', focus: 'Payroll accuracy, on-time pay runs, query resolution time, audit findings closed' },
  { id: 'finance', name: 'Finance & Accounts', focus: 'Close cycle time, invoice accuracy, collections, cost saved, audit findings closed' },
  { id: 'legal', name: 'Legal & Compliance', focus: 'Contract turnaround time, compliance findings closed, risks avoided, training completion' },
  { id: 'procurement', name: 'Procurement & Vendor Management', focus: 'Cost saved, purchase order cycle time, vendor performance, contract compliance' },
  { id: 'facilities', name: 'Facilities & Administration', focus: 'Request resolution time, workplace satisfaction, cost saved, safety findings closed' },
  { id: 'internal-it', name: 'Internal IT / Workplace Services', focus: 'Ticket resolution time, laptop and access turnaround, uptime, internal satisfaction score' },
  { id: 'l-and-d', name: 'Learning & Development', focus: 'Training hours, completion rates, certifications achieved, skill gaps closed' },
  { id: 'internal-comms', name: 'Internal Communications', focus: 'Reach and open rates, event attendance, employee feedback scores' },
  { id: 'travel-desk', name: 'Travel Desk', focus: 'Booking turnaround, travel cost saved, policy compliance, traveller satisfaction' },
  { id: 'pmo-quality', name: 'PMO / Quality', focus: 'Audit findings closed, process compliance, reporting accuracy, quality metrics improved' },
  { id: OTHER_SUB_FUNCTION_ID, name: 'Other (free text)', focus: '' },
];

export const STANDARD_SECTIONS = [
  'Key results',
  'Client / stakeholder impact',
  'Innovation & improvement',
  'People & collaboration',
  'Learning & growth',
  'Next year goals',
];

export const MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

export const QUARTERS = ['Q1', 'Q2', 'Q3', 'Q4'];

// Review period: a required choice with no preselected value.
// Companies run different appraisal years, so Q1–Q4 follow the chosen start month.
export const OTHER_REVIEW_PERIOD_ID = 'other';
export const REVIEW_PERIODS = [
  { id: 'apr-mar', label: 'April – March (common in India, UK, Japan)', startMonth: 4 },
  { id: 'jan-dec', label: 'January – December (calendar year)', startMonth: 1 },
  { id: OTHER_REVIEW_PERIOD_ID, label: 'Other start month', startMonth: null }, // shows a month dropdown
];

export const MAX_CONTRIBUTIONS_PER_QUARTER = 3;
// The minimum counts contributions, not quarters: all of them can be in one quarter.
// At least 1 is required. With fewer than 3 the prompt still builds, with a note above it.
export const MIN_CONTRIBUTIONS_TOTAL = 1;
export const RECOMMENDED_CONTRIBUTIONS_TOTAL = 3;
export const NO_CONTRIBUTIONS_ERROR = 'Add at least one contribution. You can put up to 3 in any quarter.';
export const FEW_CONTRIBUTIONS_NOTE =
  'Managers usually expect at least 3 contributions. You can add up to 3 in any one quarter. Add more if you can, or use this prompt as it is.';

// Field labels, short hints (ⓘ) and one example each.
// `examples` (instead of `example`) means the example changes with the selected track.
export const FIELDS = {
  // 1. Profile
  name: { label: 'Your name', required: false, hint: 'Optional. Leave it blank if you prefer.', example: 'Priya' },
  roleTitle: { label: 'Role title', required: true, hint: 'Your current job title, as it appears on your form.', example: 'Senior Support Engineer' },
  track: { label: 'Track', required: true, hint: 'The kind of work you mostly do. It decides which metrics the AI looks for.', example: 'Support & Run (Operations)' },
  subFunction: { label: 'Sub-function', required: false, hint: 'Only for Internal Functions. Pick the team you work in.', example: 'Talent Acquisition / Recruitment' },
  subFunctionOther: { label: 'Your function', required: false, hint: 'Name your function if it is not in the list.', example: 'Employee Wellbeing' },
  level: { label: 'Level', required: true, hint: 'Pick by responsibility, not only by years.', example: 'L2 Senior / Owner' },
  reviewPeriod: { label: 'Review period', required: true, hint: 'Companies run different appraisal years. Pick yours; Q1 to Q4 follow it.', example: 'April – March (common in India, UK, Japan)' },
  periodStartMonth: { label: 'Start month', required: false, hint: 'Only for "Other start month": the month your review period starts.', example: 'July' },

  // 2. Your company's form
  formSections: {
    label: "Your form's sections and weightage",
    required: false,
    hint: 'Copy the section names and weights from your appraisal form. Weights should add up to 100%.',
    example: 'Delivery 40%, Quality 20%, People 20%, Learning 20%',
  },
  useStandardSections: { label: 'Use standard sections', required: false, hint: 'Tick this if your form has no fixed sections.', example: STANDARD_SECTIONS.join('; ') },

  // 3. Preferences
  mentionClientNames: { label: 'Mention client names?', required: false, hint: 'No means the AI replaces names with descriptions.', example: 'No: "a European retail client"' },
  tone: { label: 'Tone', required: false, hint: 'Formal = polished wording, as most forms expect. Plain = how you would say it to your manager.', example: 'Plain, if your manager prefers short, direct writing.' },
  length: { label: 'Length', required: false, hint: 'Short = lean bullets. Standard = a little more detail.', example: 'Short, if your form allows only a few lines per section.' },

  // 5. Contributions by quarter
  skipQuarter: {
    label: 'Skip this quarter',
    required: false,
    hint: 'Turn on if you have nothing to report for this quarter. A skipped quarter is not counted as a gap.',
    example: 'You joined in August, so Q1 is skipped.',
  },
  skipReason: {
    label: 'Reason',
    required: false,
    hint: 'Optional, a few words. The AI sees it, so share only what you are happy to.',
    example: 'Joined mid-year',
  },
  what: {
    label: 'What I did',
    required: true,
    hint: '1–2 lines. Start with a verb.',
    examples: {
      development: 'Rebuilt the checkout page so it loads in under 2 seconds.',
      architecture: 'Designed the shared event platform that three product teams now use.',
      'support-run': 'Automated the nightly batch restart that used to page on-call.',
      'delivery-management': 'Recovered a delayed release for a logistics client and reset the plan.',
      internal: 'Cut the hiring process for graduate roles from five steps to three.',
    },
  },
  result: {
    label: 'Result',
    required: false,
    hint: 'What changed because of it. Use a number if you can.',
    examples: {
      development: 'Page load fell from 5.1 s to 1.8 s; cart drop-offs fell 12%.',
      architecture: 'New services launch in 2 days instead of 3 weeks.',
      'support-run': 'Night pages fell from 14 a month to 2.',
      'delivery-management': 'Shipped 3 weeks late instead of 8; client renewed for 2 years.',
      internal: 'Time-to-hire fell from 41 to 27 days.',
    },
  },
  evidence: {
    label: 'Evidence',
    required: false,
    hint: 'Where it is proven: email date, ticket ID, document or dashboard.',
    examples: {
      development: 'Release notes v4.2; performance dashboard, March.',
      architecture: 'Design review record ADR-014; platform adoption report.',
      'support-run': 'Change ticket CHG-20417; on-call report for Q2.',
      'delivery-management': 'Steering committee minutes, 12 Sep; renewal email.',
      internal: 'Hiring dashboard, Q3; HR leadership update, 4 Oct.',
    },
  },
  situation: {
    label: 'Situation / challenge',
    required: false,
    hint: 'Optional. One line on why it was hard or mattered.',
    examples: {
      development: 'Mobile users were abandoning carts during the sale season.',
      architecture: 'Every team was building its own messaging, with no shared standard.',
      'support-run': 'The restart failed twice a week and woke the on-call engineer.',
      'delivery-management': 'The release was 8 weeks late and the client had escalated.',
      internal: 'Graduates were accepting other offers while waiting for our decision.',
    },
  },

  // 6. Appreciation
  appreciationQuarter: { label: 'Quarter', required: false, hint: 'When you received it.', example: 'Q2' },
  appreciationFrom: { label: 'From', required: false, hint: 'Their role. The name is optional.', example: 'Client programme director' },
  appreciationFor: { label: 'For what', required: false, hint: 'What they thanked you for, in a few words.', example: 'Calm handling of the go-live weekend' },
  appreciationEvidence: { label: 'Evidence', required: false, hint: 'Where the message is: email date, chat or award record.', example: 'Email, 18 Jun' },

  // 7. People
  peopleWhen: { label: 'When', required: false, hint: 'The quarter, or "Whole year" if it ran all year.', example: 'Q3' },
  peopleWho: { label: 'Who', required: false, hint: 'Their role or how many people.', example: '2 new joiners' },
  peopleHow: { label: 'How', required: false, hint: 'Mentoring, hiring, interviews or knowledge sharing.', example: 'Weekly pairing sessions for 8 weeks' },
  peopleResult: { label: 'Result', required: false, hint: 'What they can now do, or what changed.', example: 'Both now handle P3 tickets on their own' },
  peopleEvidence: { label: 'Evidence', required: false, hint: 'Where it is proven: feedback email, session invite, training record.', example: 'Onboarding tracker, Sep' },

  // 8. Learning
  certName: { label: 'Certification', required: false, hint: 'Full certification name.', example: 'ITIL 4 Foundation' },
  certDate: { label: 'Date', required: false, hint: 'Month and year earned.', example: 'Aug 2026' },
  certEvidence: { label: 'Evidence', required: false, hint: 'Credential ID or a link to the certificate.', example: 'Credential ID 7F3K-29QX' },
  skill: { label: 'Skill learned', required: false, hint: 'One skill per line.', example: 'Python scripting' },
  skillApplied: { label: 'Where you applied it', required: false, hint: 'The work where you used it.', example: 'Automated the weekly capacity report' },

  // 9. One miss
  miss: { label: 'One miss', required: false, hint: 'Something that did not go well. Managers trust honest reviews more.', example: 'Missed the Q2 deadline for the runbook refresh.' },
  missChanged: { label: 'What changed', required: false, hint: 'What you now do differently.', example: 'I now break large tasks into weekly checkpoints.' },

  // 10. Next year
  goals: { label: 'Goals', required: false, hint: 'Specific and measurable: what, by when, how measured.', example: 'Cut MTTR for P2 incidents from 4 h to 2 h by Q3.' },
  certsPlanned: { label: 'Certifications planned', required: false, hint: 'Name and target quarter.', example: 'Certified Kubernetes Administrator, Q2' },
  aspiration: { label: 'Role aspiration', required: false, hint: 'The role you are working towards.', example: 'Team lead for the run team' },
};

// Returns the example for a field, using the track-specific one when there is one.
export function exampleFor(fieldId, trackId) {
  const field = FIELDS[fieldId];
  if (!field) return '';
  if (field.examples) return field.examples[trackId] ?? Object.values(field.examples)[0];
  return field.example ?? '';
}

// "Where to find this" tips, shown in a small popover next to these section titles.
export const WHERE_TO_FIND = {
  contributions: {
    items: ['Sent mail, quarter by quarter', 'Tickets you resolved', 'Releases or go-lives', 'Status reports', 'Dashboards'],
  },
  appreciation: {
    items: ['Search your mail for "thank", "appreciate", "kudos", "great job"', 'Praise in chats', 'Client feedback surveys', 'Awards or the recognition portal'],
  },
  people: {
    items: ['Your calendar: 1:1s', 'Interviews you took', 'Knowledge-sharing sessions', 'People you onboarded or trained'],
  },
  learning: {
    items: ['Your learning-portal history', 'Certificate emails', 'Digital badges', 'Courses completed'],
  },
  miss: {
    items: ['Retrospectives', 'Incident reviews', 'Escalations'],
    tip: 'Pick one you fixed, and say what changed.',
  },
  nextYear: {
    items: ["Last year's goals", "Your manager's priorities", 'The job description of the role above yours'],
  },
};

// Recall guide, shown as written in CLAUDE.md.
export const RECALL_GUIDE = {
  title: 'Before you type, spend 30–45 minutes collecting. Go quarter by quarter.',
  whereToLookTitle: 'Where to look:',
  whereToLook: [
    { label: 'Sent mail', text: 'filter by month. Search "completed", "delivered", "resolved", "go-live".' },
    { label: 'Appreciation', text: 'search your inbox and chats for "thank", "appreciate", "great job", "kudos" and "well done".' },
    { label: 'Calendar', text: 'meetings you led or presented: reviews, demos, workshops, interviews you took.' },
    { label: 'Work tools', text: 'Jira, ServiceNow or Azure DevOps filtered to "assigned to me, resolved" for each quarter; your commits and pull requests.' },
    { label: 'Reports', text: 'monthly or quarterly review decks, status reports, dashboards showing your numbers.' },
    { label: 'Learning portals', text: 'certificates and course completions.' },
    { label: 'Your own notes', text: "1:1 notes and last year's goals." },
  ],
  forEachItem: 'For each item, write three things: what you did, the result (a number if you can) and where the proof is.',
  collectWidely: 'Collect widely (up to 12 items). The AI will pick the strongest.',
  storyTip: 'Story tip: situation, then what you did, then the result, then the proof. One line each.',
  privacy: "Privacy: you decide whether client names appear. Follow your company's rules on what you paste into AI tools.",
};

// The recall guide as lines to read aloud ("Listen"), in the order it is shown.
export function recallGuideLines(guide = RECALL_GUIDE) {
  return [
    guide.title,
    guide.whereToLookTitle,
    ...guide.whereToLook.map((item) => `${item.label}: ${item.text}`),
    guide.forEachItem,
    guide.collectWidely,
    guide.storyTip,
    guide.privacy,
  ];
}

// The voice "Listen" uses: an on-device voice (localService) in the page's language,
// preferring the device default. Online voices are never used, so the text is not sent anywhere.
// Returns null when there is none; the page then hides "Listen".
export function onDeviceVoice(voices, lang = 'en') {
  const want = String(lang || 'en').toLowerCase();
  const local = (Array.isArray(voices) ? voices : [])
    .filter((v) => v && v.localService === true && String(v.lang || '').toLowerCase().startsWith(want));
  return local.find((v) => v.default) ?? local[0] ?? null;
}

// ---------- Highlights ticker (the band above the hero) ----------

// The demo video, opened by the "▶ Watch the 30-second demo" button under the hero's example
// picker. The page cannot check whether a file exists without a network call, which the
// security policy blocks, so this flag says whether it does: the button shows only when it is
// true. A test checks the flag agrees with docs/media/demo.mp4.
export const DEMO_VIDEO = {
  src: 'media/demo.mp4',
  poster: 'media/demo-poster.jpg', // a frame at 4.6 s, so the player is not black before play
  available: true,
};

// Ticker items, in order.
export const TICKER_ITEMS = [
  { text: 'Free' },
  { text: 'Nothing stored: runs in your browser' },
  { text: 'Works with ChatGPT, Gemini, Claude and Copilot' },
  { text: 'Tested on 20 roles across 3 AIs' },
  { text: 'Flags missing proof instead of inventing it' },
  { text: "Paste into your company's appraisal system or send it to your manager" },
];

// ---------- Before you submit (shown under the prompt output) ----------

// Checks for the person to do on the AI's draft before submitting it.
export const BEFORE_YOU_SUBMIT = [
  'Check that every contribution you entered appears in the draft.',
];

// ---------- Voice tip (touch screens only) ----------

// Shown under the first text box of each form section, on touch screens only (the CSS shows it
// under "(hover: none) and (pointer: coarse)"). It points to the phone keyboard's own mic:
// the page itself never uses the microphone or any speech-recognition API.
export const VOICE_TIP = '🎤 Tip: tap the mic on your phone keyboard to speak instead of typing.';
