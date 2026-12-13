// Fictional sample answers for the "See an example" button, one per track.
// Every person, company and client here is made up. Some items deliberately have no
// evidence, so the evidence meter and the "Before you submit" list have something to show.

const SAMPLES = {
  development: {
    profile: { name: 'Jonah Pereira', roleTitle: 'Software Engineer', track: 'development', level: 'L1', reviewPeriod: 'jan-dec' },
    form: { useStandardSections: true, sectionsText: '' },
    preferences: { mentionClientNames: 'no', tone: 'plain', length: 'standard' },
    contributions: [
      { quarter: 'Q1', what: 'Built the order history screen for the mobile app.', result: 'Shipped on time; 0 defects found in user testing.', evidence: 'Release notes v2.3, March', situation: '' },
      { quarter: 'Q2', what: 'Added unit tests to the payments module.', result: 'Coverage rose from 40% to 72%.', evidence: 'Coverage report, June', situation: '' },
      { quarter: 'Q3', what: 'Fixed the slow search on the product catalogue for Brindle Outdoor Co.', result: 'Search time fell from 3 s to 0.6 s.', evidence: '', situation: 'Users were leaving the app while searching.' },
      { quarter: 'Q4', what: 'Automated the nightly test data reset.', result: 'Saves the team about 2 hours a week.', evidence: 'Pipeline job TD-RESET', situation: '' },
    ],
    appreciation: [{ quarter: 'Q3', from: 'Product owner', forWhat: 'The search speed fix', evidence: 'Chat message, 12 Aug' }],
    people: [{ when: 'Q4', who: '1 intern', how: 'Paired on bug fixes for 6 weeks', result: 'Now picks up small bugs alone' }],
    learning: { certifications: [], skills: [{ skill: 'Unit testing', appliedWhere: 'Payments module' }] },
    miss: { what: 'My first estimate for the history screen was a week short.', changed: 'I now split work into tasks of 1 day or less before estimating.' },
    nextYear: { goals: ['Own one feature end to end by Q2'], certifications: [], aspiration: 'Senior software engineer' },
  },

  architecture: {
    profile: { name: 'Ines Valcourt', roleTitle: 'Solution Architect', track: 'architecture', level: 'L2', reviewPeriod: 'apr-mar' },
    form: { useStandardSections: false, sectionsText: 'Design quality 40%, Delivery support 30%, Innovation 20%, Learning 10%' },
    preferences: { mentionClientNames: 'no', tone: 'formal', length: 'standard' },
    contributions: [
      { quarter: 'Q1', what: 'Designed the integration layer for the Harrowgate Mutual claims system.', result: 'Reused by 2 later projects.', evidence: 'Design record ADR-031', situation: '' },
      { quarter: 'Q2', what: 'Wrote the caching standard for customer-facing APIs.', result: 'Average response time fell 45% on 3 APIs.', evidence: 'API performance dashboard, September', situation: '' },
      { quarter: 'Q3', what: 'Ran a cost review of the test environments.', result: 'Switched off unused environments; cost fell 22%.', evidence: '', situation: 'Test environments ran all weekend with no users.' },
      { quarter: 'Q4', what: 'Reviewed 9 designs from other teams.', result: '2 security risks fixed before build.', evidence: 'Design review log, Q4', situation: '' },
    ],
    appreciation: [{ quarter: 'Q2', from: 'Engineering lead', forWhat: 'The caching standard', evidence: 'Email, 2 Sep' }],
    people: [{ when: 'Whole year', who: '4 developers', how: 'Monthly design clinic', result: 'Fewer design rework requests' }],
    learning: { certifications: [{ name: 'TOGAF Enterprise Architecture Foundation', date: 'Jun 2026', evidence: 'Credential ID 4KQ7-TR20' }], skills: [] },
    miss: { what: '', changed: '' },
    nextYear: { goals: ['Publish 2 more reusable reference designs by Q3'], certifications: [], aspiration: 'Lead architect' },
  },

  'support-run': {
    profile: { name: 'Dev Hollis', roleTitle: 'Senior Operations Engineer', track: 'support-run', level: 'L2', reviewPeriod: 'apr-mar' },
    form: { useStandardSections: true, sectionsText: '' },
    preferences: { mentionClientNames: 'no', tone: 'plain', length: 'short' },
    contributions: [
      { quarter: 'Q1', what: 'Removed the top recurring incident on the billing platform.', result: 'Repeat incidents fell from 11 a month to 0.', evidence: 'Problem record PRB-1201', situation: '' },
      { quarter: 'Q2', what: 'Automated certificate renewal checks.', result: 'No certificate outages since June.', evidence: 'Change ticket CHG-5520', situation: 'Two outages last year were caused by expired certificates.' },
      { quarter: 'Q3', what: 'Kept SLA above target during the peak season for Pebblestone Foods.', result: 'SLA 99.2% against a 98% target.', evidence: '', situation: '' },
      { quarter: 'Q4', what: 'Wrote the major incident playbook.', result: 'MTTR for P1 incidents fell from 3.5 h to 2 h.', evidence: 'Incident report, Q4', situation: '' },
    ],
    appreciation: [{ quarter: 'Q3', from: 'Service delivery manager', forWhat: 'Peak season stability', evidence: '' }],
    people: [{ when: 'Q2', who: '2 new joiners', how: 'Weekly shadowing on incidents', result: 'Both now on the on-call rota' }],
    learning: { certifications: [{ name: 'ITIL 4 Foundation', date: 'Feb 2026' }], skills: [] },
    miss: { what: 'A change I approved caused a 20-minute outage in Q1.', changed: 'I now ask for a rollback plan on every change.' },
    nextYear: { goals: ['Cut P2 MTTR from 4 h to 2.5 h by Q3'], certifications: ['Certified Kubernetes Administrator, Q2'], aspiration: 'Operations lead' },
  },

  'delivery-management': {
    profile: { name: 'Priya Lindqvist', roleTitle: 'Delivery Manager', track: 'delivery-management', level: 'L3', reviewPeriod: 'apr-mar' },
    form: { useStandardSections: false, sectionsText: 'Delivery 40%, Client 25%, People 25%, Learning 10%' },
    preferences: { mentionClientNames: 'no', tone: 'formal', length: 'standard' },
    contributions: [
      { quarter: 'Q1', what: 'Delivered the stock system upgrade for Marlowe Home Stores on time and on budget.', result: 'Went live on the planned date; 2% under budget.', evidence: 'Go-live email, 20 Jun; budget report', situation: '' },
      { quarter: 'Q2', what: 'Reduced client escalations by holding a weekly risk call with the client.', result: 'Escalations fell from 5 to 1 per quarter.', evidence: 'Escalation log, Q1 vs Q2', situation: '' },
      { quarter: 'Q2', what: "Started fortnightly demos with the client's product team.", result: 'Change requests agreed in 3 days instead of 2 weeks.', evidence: 'Demo calendar; change log, September', situation: 'Change requests sat unapproved for weeks.' },
      { quarter: 'Q3', what: 'Improved project margin by rebalancing the team mix.', result: 'Margin rose from 18% to 23%.', evidence: '', situation: 'Margin had fallen below the target of 20%.' },
      { quarter: 'Q4', what: 'Grew 2 senior engineers into team leads.', result: 'Both now lead teams of 6.', evidence: 'Promotion records, January', situation: '' },
    ],
    appreciation: [{ quarter: 'Q1', from: 'Client IT director', forWhat: 'A smooth go-live', evidence: 'Email, 24 Jun' }],
    people: [{ when: 'Whole year', who: 'Team of 25', how: 'Monthly 1:1s and a skills plan', result: 'No regretted leavers this year' }],
    learning: { certifications: [], skills: [{ skill: 'Financial forecasting', appliedWhere: 'Project margin plan' }] },
    miss: { what: 'I flagged a staffing gap 3 weeks too late in Q3.', changed: 'I now review staffing 8 weeks ahead every month.' },
    nextYear: { goals: ['Keep margin above 22% all year', 'Raise client satisfaction from 7.8 to 8.5 by Q4'], certifications: ['PMP, Q3'], aspiration: 'Senior delivery manager' },
  },

  internal: {
    profile: { name: 'Hana Brightwell', roleTitle: 'Payroll Specialist', track: 'internal', subFunction: 'payroll', level: 'L1', reviewPeriod: 'jan-dec' },
    form: { useStandardSections: true, sectionsText: '' },
    preferences: { mentionClientNames: 'no', tone: 'plain', length: 'short' },
    contributions: [
      { quarter: 'Q1', what: 'Ran monthly payroll for 1,400 employees.', result: 'Payroll accuracy 99.8%; every run on time.', evidence: 'Payroll audit summary, Q1', situation: '' },
      { quarter: 'Q2', what: 'Built a checklist for new joiner payroll set-up.', result: 'First-month pay errors fell from 12 to 2.', evidence: '', situation: '' },
      { quarter: 'Q3', what: 'Answered payroll queries through the new HR portal.', result: 'Average query resolution time fell from 4 days to 1.5 days.', evidence: 'HR portal report, September', situation: '' },
      { quarter: 'Q4', what: 'Closed 3 findings from the payroll audit.', result: 'All 3 closed before the deadline.', evidence: 'Audit closure note, November', situation: '' },
    ],
    appreciation: [{ quarter: 'Q3', from: 'HR manager', forWhat: 'Fast answers on the new portal', evidence: 'Email, 30 Sep' }],
    people: [],
    learning: { certifications: [], skills: [{ skill: 'Spreadsheet automation', appliedWhere: 'Monthly payroll checks' }] },
    miss: { what: '', changed: '' },
    nextYear: { goals: ['Keep payroll accuracy above 99.8% every month'], certifications: [], aspiration: 'Senior payroll specialist' },
  },
};

export const SAMPLE_TRACK_IDS = Object.keys(SAMPLES);

// Returns a fresh copy of the sample for a track, so the page can edit it freely.
export function sampleFor(trackId) {
  const sample = SAMPLES[trackId];
  return sample ? structuredClone(sample) : null;
}
