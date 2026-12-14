# Appraisal Prep Kit: project brief for Claude Code

## What this is
A free, browser-only web page that helps any employee prepare a crisp, evidence-based
self-appraisal. The user answers guided questions. The page then builds a ready-to-paste
prompt for whatever AI assistant they already use (ChatGPT, Claude, Gemini, Copilot).
The AI returns a "30-second manager view" plus section-by-section text that matches
their company's appraisal form.

Why it exists: the author is a delivery manager who reviews 140+ appraisals a year.
Managers do not read line by line. They read the top 3 lines first, then look for proof.
This kit helps people give managers exactly that.

## Non-negotiable rules
1. **Evidence first.** The generated prompt must tell the AI to use only the facts given.
   It must never invent numbers, names, dates or achievements. Any claim without
   evidence is tagged `[add evidence]`.
2. **Privacy.** No backend, no API calls, no analytics, no cookies, no external scripts
   or fonts. Everything runs in the browser. A draft is saved in localStorage only when
   the user ticks "Save draft on this device" (wrap storage in try/catch). A "Clear all"
   button removes everything.
3. **Generic only.** No real employer's form, branding or name anywhere (for example,
   none of the author's real employers and clients; list kept privately). Use only fictional companies, people and clients.
4. **Simple stack.** Plain HTML, CSS and JavaScript (ES modules). No frameworks, no build
   step, no npm dependencies. Tests use Node's built-in test runner (`node --test`).
5. **Accessible.** Every field has a label, the page is keyboard-usable and it works on mobile.
6. **Tests follow the rules, not the reverse.** If a test conflicts with a rule in this
   file, stop and ask. Never weaken a rule to make a test pass.

## Folder structure
```
package.json                 {"type":"module"}, no dependencies, "test": "node --test"
docs/index.html              the page (GitHub Pages serves /docs)
docs/style.css
docs/app.js                  UI logic only
docs/content.js              levels, tracks, sub-functions, hints, examples, recall guide
docs/promptBuilder.js        pure functions, no DOM: buildPrompt, wordBudgets, evidenceGaps
docs/samples.js              fictional sample personas for the "Load sample" button
tests/personas/*.json        6 fictional golden personas
tests/promptBuilder.test.js
docs/adr/001-prompt-not-api.md
docs/adr/002-evidence-first.md
docs/eval-results.md
.github/workflows/ci.yml
README.md
```

## Levels (4)
| Level | Years | What a manager wants to see |
|---|---|---|
| L1 Contributor | 0–5 | Reliable delivery, quality of work, learning speed, teamwork |
| L2 Senior / Owner | 5–10 | Owned outcomes end to end, fixed problems before being asked, helped juniors, raised quality |
| L3 Lead | 10–15 | Team results, client or stakeholder relationship, improvements that stuck, developing people |
| L4 Leader | 15+ | Business impact (revenue, cost, risk, growth), strategy, building leaders, organisation-wide change |

## Tracks (5)
| Track | Typical metrics and proof |
|---|---|
| Development / Engineering | Features shipped, defects reduced, release frequency, performance gains, automation, code reviews |
| Architecture | Design decisions, standards adopted, cost or performance gains, risks avoided, reuse |
| Support & Run (Operations) | SLA %, incidents handled, MTTR, recurring problems removed, automation, on-call, uptime |
| Delivery & Management | On time and on budget, client satisfaction, escalations reduced, margin/P&L, team growth, retention |
| Internal Functions (serving internal customers) | Time-to-hire, offer-to-join ratio, visa turnaround and approval rate, payroll accuracy, query resolution time, internal satisfaction score, audit findings closed, cost saved, policies or processes rolled out |

When the Internal Functions track is selected, show a sub-function dropdown:
HR / HR Business Partner, Talent Acquisition / Recruitment, Global Mobility & Immigration (Visa),
Payroll & Compensation, Finance & Accounts, Legal & Compliance, Procurement & Vendor Management,
Facilities & Administration, Internal IT / Workplace Services, Learning & Development,
Internal Communications, Travel Desk, PMO / Quality, Other (free text).

## Inputs (form order)
Mark required fields with `*`. Every field has a short hint (ⓘ) and one example.
The example changes with the selected track.

1. **Profile:** name (optional), role title*, track*, sub-function (Internal track only),
   level*, review period* (fiscal years differ, so Q1–Q4 labels follow it): a required choice
   with no preselected value: "April – March (common in India, UK, Japan)" (start month April),
   "January – December (calendar year)" (start month January) or "Other start month" (shows a
   month dropdown).
2. **Your company's form:** paste the section names and weightage (for example
   "Delivery 40%, Quality 20%, People 20%, Learning 20%"), or tick "Use standard sections".
   Standard sections: Key results; Client / stakeholder impact; Innovation & improvement;
   People & collaboration; Learning & growth; Next year goals.
3. **Preferences:** mention client names, Yes or No (No = the AI replaces names with
   descriptions such as "a European retail client"); tone (formal or plain); length
   (short or standard).
4. **Recall guide:** a collapsible panel shown before the quarterly section (text below).
5. **Contributions by quarter (Q1–Q4):** up to 3 per quarter. The minimum counts contributions,
   not quarters: they can all be in one quarter. At least 1 in total is required (0 gives the
   error "Add at least one contribution. You can put up to 3 in any quarter."). With 1 or 2 the
   prompt still builds, with a non-blocking note above the output: "Managers usually expect at
   least 3 contributions. You can add up to 3 in any one quarter. Add more if you can, or use
   this prompt as it is." The hint under the section title says "Up to 3 per quarter. Aim for
   at least 3 in total; they can all be in one quarter."
   Fields: What I did* (1–2 lines); Result (with a number if possible); Evidence (where it
   is proven: email date, ticket ID, document, dashboard); optional Situation / challenge.
   Each quarter has a "Skip this quarter" switch with an optional reason (for example joined
   mid-year, leave). A skipped quarter collapses and its contributions are left out. It is not
   counted as a gap in "Before you submit", and the prompt says "Q2: skipped (reason)".
   Contributions in skipped quarters do not count towards the minimum or the note.
6. **Appreciation:** quarter, from (role, name optional), for what, evidence.
7. **People:** mentoring, hiring or knowledge sharing: when, who (role or count), how, result, evidence (optional).
8. **Learning:** certifications (name, date, evidence: credential ID or link), skills learned and where they were applied.
9. **One miss and what changed.**
10. **Next year:** goals, certifications planned, role aspiration.

## Recall guide text (show as written; small wording edits are fine)
**Before you type, spend 30–45 minutes collecting. Go quarter by quarter.**

Where to look:
- **Sent mail:** filter by month. Search "completed", "delivered", "resolved", "go-live".
- **Appreciation:** search your inbox and chats for "thank", "appreciate", "great job",
  "kudos" and "well done".
- **Calendar:** meetings you led or presented: reviews, demos, workshops, interviews you took.
- **Work tools:** Jira, ServiceNow or Azure DevOps filtered to "assigned to me, resolved"
  for each quarter; your commits and pull requests.
- **Reports:** monthly or quarterly review decks, status reports, dashboards showing your numbers.
- **Learning portals:** certificates and course completions.
- **Your own notes:** 1:1 notes and last year's goals.

For each item, write three things: **what** you did, the **result** (a number if you can)
and **where the proof is**.
Collect widely (up to 12 items). The AI will pick the strongest.
Story tip: situation, then what you did, then the result, then the proof. One line each.

Privacy: you decide whether client names appear. Follow your company's rules on what
you paste into AI tools.

## The generated prompt must contain
- Role: "Act as an experienced people manager and writing coach who helps employees write
  crisp, honest appraisals."
- Reader context: the manager reviews many appraisals and reads the top 3 lines first.
- The user's profile, the level emphasis and the track metrics.
- All inputs grouped by quarter, in order Q1 → Q4.
- Rules for the AI:
  - Use only the facts provided. Never invent numbers, names, dates or achievements.
  - Never add dates, years, deadlines or targets the user didn't give. If a next-year goal
    has no date or target, write `[add date]` or `[add target]`.
  - A goal that already has a number, percentage, count, named deliverable or certification
    already has a target. Write `[add target]` only when a goal has no measurable outcome
    (e.g. 'progress toward a role').
  - Tag any claim without evidence `[add evidence]`.
  - Next-year goals, skills learned and the miss never take an evidence tag. Goal bullets do
    not end with (Evidence: …); show `[add date]` or `[add target]` inline only where one is
    missing. Never list goals, skills or the miss under items with no evidence.
  - Use evidence only exactly as the user wrote it for that item. Never reuse one item's
    evidence for another, and never invent a generic label such as 'Certification'.
  - Keep each result exactly as strong as the user stated it (e.g. 'fell' must not become
    'eliminated'). Do not calculate new figures such as percentages; quote the user's.
  - The Situation is background only. Never claim it was solved, removed or ended unless the
    user's Result says so.
  - State the miss exactly as the user wrote it. Do not soften it, excuse it, or reframe it as
    a strength.
  - Don't add words that judge the outcome (smooth, seamless, successful, successfully,
    significant, major) unless the user used them.
  - Mask client names when the user chose No.
  - Impact first, active voice, no buzzwords (for example "synergy", "passionate", "rockstar").
  - Do not repeat the same achievement across sections. Use each input ID in one section
    only. The Top 5 list may repeat.
  - Every input must appear in the sections. If one does not fit any section, put it in the
    closest section; never drop it, especially certifications and the miss. The Top 5 list
    may leave things out.
  - Bullets: up to 3 per section (short) or up to 5 (standard); use fewer when inputs are thin.
  - If a section has no input, write one line: "No input given". Never pad it.
  - A skipped quarter is not a gap. The pre-filled "Before you submit" block does not list
    skipped quarters.
- Output format:
  1. **30-second manager view:** exactly 3 lines: who I am and my biggest result; one second
     key result only (not two joined together), followed by only that result's evidence in
     brackets; what I will do next year.
  2. **Section by section** in the user's form order, with the bullet limit above. Each bullet
     ends with `(Evidence: …)`, except goal, skill and miss bullets. Word budget per section is proportional to its weightage:
     base = 300 words × weight; minimum 40 words, maximum 150 words.
  3. **Top 5 achievements of the year**, ranked.
  4. **Next year goals:** specific and measurable, using only the dates and targets given.
     If the user's form has a section whose name contains "next year" or "goals", drop this
     part and put the measurable goals in that section instead.
  5. **Before you submit:** every `[add evidence]`, `[add date]` and `[add target]` item
     (certifications and People items without evidence included), plus any quarter with no input. Show each
     item's full text; never cut it with "…". The builder pre-lists next-year goals with no date
     under "Goals with no date yet". A goal is dated if it mentions a quarter (Q1–Q4), a month,
     a year, or "by" followed by a time word ("by year-end"), or an ongoing time span such as 'all year', 'every month' or 'quarterly';
     "by half" alone is not a date. It also pre-lists "Goals with no measurable target (write
     [add target] for each)": a goal needs a target if it uses a change verb (reduce, increase,
     improve, grow, cut, raise, lower, learn, strengthen, enhance, better) without a number
     or %.
- After the parts: "Output only the 5 parts above. No introduction, closing advice or offers
  to help." (the count matches the parts actually asked for).

## Page features
- "Build my prompt" → shows the prompt with **Copy** and **Download .txt** buttons.
- "Before you submit" list under the prompt output (below the AI links): checks to do on the AI's
  draft, such as "Check that every contribution you entered appears in the draft." The text lives
  in content.js (BEFORE_YOU_SUBMIT).
- Links that open ChatGPT, Claude, Gemini and Copilot in a new tab (the user pastes the prompt).
- Evidence meter: "9 of 12 items have evidence".
- "See an example" for each track; its footnote "* Examples use made-up people and companies."
  is in the footer.
- "Save draft on this device" checkbox and a "Clear all" button.
- "🔊 Listen" next to the Recall guide heading: reads the guide aloud, in order, with the browser's
  own speechSynthesis and an on-device voice only (never an online voice). Play/Pause, Stop and a
  speed choice (0.9x / 1x / 1.2x). Hidden when speech or an on-device voice is not available.
- "💡 Where to find this" chip next to the titles of Contributions, Appreciation, People, Learning,
  One miss and Next year. It opens a small popover on hover, focus or tap; Esc closes it.
  The tip texts live in content.js.
- News ticker: a slim dark band above the hero with neon accents (AA contrast). Its items live in
  content.js (TICKER_ITEMS). It pauses on hover and on keyboard focus, has a visible ⏸/▶ toggle,
  and is static under prefers-reduced-motion. Screen readers get the items once (the scrolling
  copy is aria-hidden).
- One centred "▶ Watch the 30-second demo" button under the hero's example picker, with a
  cyan/magenta neon glow (AA contrast). It stays hidden until DEMO_VIDEO.available is true in
  content.js (set it when docs/media/demo.mp4 exists).
- Demo video (docs/media/demo.mp4, 27 s, captions burnt in, voice-over): opens in a dialog from
  that button. No autoplay; normal video controls; playsinline; a poster frame
  (docs/media/demo-poster.jpg). A short text description for screen readers. Closing the
  dialog (✕, Esc or clicking outside) pauses and resets the video. Loads only from this site
  (CSP media-src 'self'). On phones the video uses the full screen width (small side margins
  only), and on touch screens one line under it says "Tip: tap ⛶ for full screen or rotate
  your phone."
- Mobile: on screens under 768px, inputs, textareas and selects use at least 16px text, so
  iPhone Safari does not zoom in on tap. On touch screens each ⓘ hint button keeps its 28px look
  but has an invisible 44 × 44px tap area.
- Voice tip: on touch screens only, a small line under the first text box of each section:
  "🎤 Tip: tap the mic on your phone keyboard to speak instead of typing." The text lives in
  content.js (VOICE_TIP). The page itself uses no microphone or speech-recognition API.
- Footer disclaimer, as its own paragraph: "Disclaimer: Year in Proof is a free writing aid. …
  The creator accepts no responsibility for how the text is used or for any outcome."
- Footer creator card: centred, soft gold highlight. "Built by Dhruva Rajagopal" (bold, larger);
  "Engineering and Service Delivery Leader · 16 years' experience"; "Leading a global team of
  140+ …"; LinkedIn and GitHub as centred pill buttons that open in a new tab (rel="noopener noreferrer").
  The highlight glows once when the card scrolls into view (IntersectionObserver), then stays
  lit; no animation under prefers-reduced-motion.
- Footer: "Runs entirely in your browser. Nothing is sent or stored by this site."

## Tests (`node --test`)
Use 6 fictional golden personas:
1. L1 Support & Run
2. L2 Development
3. L3 Architecture
4. L4 Delivery & Management
5. L2 Internal: Talent Acquisition
6. L3 Internal: Global Mobility & Immigration

Checks:
- The prompt includes the correct level emphasis and track metrics.
- The no-invent rule and the `[add evidence]` rule are present.
- Items without evidence appear in the "Before you submit" list.
- The client-masking instruction is present when names = No and absent when names = Yes.
- `wordBudgets` follows the formula with the 40/150 limits. Weightage that does not add
  up to 100% gives a clear warning.
- Quarters appear in order Q1 → Q4. An empty section produces "No input given".
- Missing required fields give a clear error, not a broken prompt.
- No real employer names (for example, the author's real employers and clients; list kept privately) appear in any committed file.
- docs/ contains no external script or font URLs.
- The prompt for a full persona stays under 12,000 characters.

Deliberate breaks (record each in docs/eval-results.md): remove the no-invent rule;
break the word-budget formula; drop the masking instruction; reverse the quarter order;
remove the `[add evidence]` tag. Each break must make at least one test fail. Revert
after each one.

## Manual AI quality check (the author does this by hand)
Run 3 personas' prompts in 2 AI assistants. Score each output Pass or Fail on these 11 checks:
1. Exactly 3-line manager view.
2. Skipped quarter not filled in.
3. Empty section says "No input given".
4. No invented dates or targets.
5. No made-up or reused evidence.
6. No overclaiming.
7. Client names masked when chosen.
8. Stays within the requested parts.
9. Sections match the form.
10. Word budgets roughly kept.
11. `[add evidence]` shown where needed.
Record the results honestly in docs/eval-results.md, failures included.

## CI
`.github/workflows/ci.yml`: on push and pull request, run actions/setup-node (current LTS),
then `node --test`, the employer-name check and the external-URL check. Write test counts to
`$GITHUB_STEP_SUMMARY`. Use current action versions so there are no deprecation warnings.
GitHub Pages serves from `main` /docs.

## Definition of done
All tests pass, CI is green with no warnings and the live page works on desktop and mobile.
The README has a Mermaid `flowchart TD`, a levels × tracks table, a privacy section, the
evidence rule, honest test results, a roadmap marked "(planned, not built yet)" and a
disclaimer: "Helps you write; does not replace your company's process or your manager's judgement."
