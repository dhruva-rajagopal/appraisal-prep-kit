# Year in Proof · Appraisal Prep Kit

**A free page that turns your year into a crisp, evidence-based self-appraisal, by building a
ready-to-paste prompt for whichever AI assistant you already use.**

**▶ Live: https://dhruva-rajagopal.github.io/appraisal-prep-kit/**

[![The page: "Year in Proof" title, a track picker with "See an example", and four steps: Collect, Fill, Build, Paste](docs/images/screenshot-hero.png)](https://dhruva-rajagopal.github.io/appraisal-prep-kit/)

## The problem

I'm a delivery manager, and I review 140+ appraisals a year.

- **Managers don't read line by line.** We read the top 3 lines first, then look for proof.
- **Most people don't know what to write, or how.** Strong work gets lost in long paragraphs,
  vague claims and buzzwords, with no numbers and no pointer to where the proof is.
- **Asking an AI to "write my appraisal" can make it worse.** Without firm rules, it can invent
  numbers, dates and achievements that the employee then has to defend.

## What it does

| Step | What you do |
|---|---|
| **1. Collect** | Follow the recall guide: 30–45 minutes going through mail, chats, tickets and reports, quarter by quarter |
| **2. Fill** | Answer the guided form: what you did, the result and where the proof is |
| **3. Build** | Click "Build my prompt". The page adds the rules and your form's sections |
| **4. Paste** | Copy the prompt into your own AI (ChatGPT, Claude, Gemini, Copilot or any other) |

What you get back from the AI:

- **A 30-second manager view:** exactly 3 lines: who you are and your biggest result, a second
  result with proof, and what you'll do next year.
- **Section-by-section text** in your company's form order, each section sized to its weightage.
- **Your top 5 achievements** of the year, ranked.
- **Next-year goals**, specific and measurable.
- **A "Before you submit" checklist:** every claim still missing proof, and any quarter with no input.

## How it works

```mermaid
flowchart TD
    A["Recall guide"] --> B["Guided form"]
    B --> C["Rules added<br/>evidence-first · masking · word budgets"]
    C --> D["Prompt built in the browser"]
    D --> E["User copies it"]
    E --> F["User's own AI<br/>ChatGPT, Claude, Gemini…"]
    F --> G["Draft"]
    G --> H["Before you submit"]
    H --> I["User adds missing proof"]
    I --> J["Submits to manager"]
```

**Why a prompt and not a built-in AI?** If the page called an AI itself, your appraisal would
have to go to a server, someone would pay for every call, and you'd be tied to one provider.
Building a prompt in your browser keeps your data on your device until *you* choose to paste it.
It costs nothing to run, and it works with whichever AI your company already allows.

## Who it's for

Any employee, at any level, in any of 5 tracks. The prompt tells the AI what a manager looks
for at your level and which numbers count in your track.

| Level | Years | What managers look for |
|---|---|---|
| L1 Contributor | 0–5 | Reliable delivery, quality of work, learning speed, teamwork |
| L2 Senior / Owner | 5–10 | Owned outcomes end to end, fixed problems before being asked, helped juniors, raised quality |
| L3 Lead | 10–15 | Team results, client or stakeholder relationship, improvements that stuck, developing people |
| L4 Leader | 15+ | Business impact (revenue, cost, risk, growth), strategy, building leaders, organisation-wide change |

| Track | Typical metrics and proof |
|---|---|
| Development / Engineering | Features shipped, defects reduced, release frequency, performance gains, automation, code reviews |
| Architecture | Design decisions, standards adopted, cost or performance gains, risks avoided, reuse |
| Support & Run (Operations) | SLA %, incidents handled, MTTR, recurring problems removed, automation, on-call, uptime |
| Delivery & Management | On time and on budget, client satisfaction, escalations reduced, margin/P&L, team growth, retention |
| Internal Functions | Time-to-hire, payroll accuracy, query resolution time, internal satisfaction, audit findings closed, cost saved |

**Internal Functions sub-functions:** HR / HR Business Partner, Talent Acquisition, Global Mobility
& Immigration (Visa), Payroll & Compensation, Finance & Accounts, Legal & Compliance, Procurement &
Vendor Management, Facilities & Administration, Internal IT / Workplace Services, Learning &
Development, Internal Communications, Travel Desk, PMO / Quality, or Other.

**Your review period, your quarters.** Choose April–March, January–December or another start
month, and Q1–Q4 follow it. Joined mid-year or on leave? Turn on **"Skip this quarter"**. A skipped
quarter isn't counted as a gap.

## Features

| Feature | What it does |
|---|---|
| Recall guide with **Listen** | Where to look for evidence, quarter by quarter. Listen reads it aloud with an on-device voice only, never an online one |
| **"Where to find this"** tips | A small pop-up next to each section with places to look, such as the learning portal for certificates |
| Examples for every track | "See an example" fills the form with a made-up person, so you can see what good input looks like |
| Evidence meter | "9 of 12 items have evidence", updated as you type |
| Client-name masking | Choose No and the AI replaces client names with descriptions such as "a European retail client" |
| Save draft on this device | Off by default. When ticked, your answers stay in this browser only |
| Clear all | Removes everything, including the saved draft |
| Copy and Download .txt | Take the prompt to your AI, or keep it for later |

## Guardrails

**Evidence first.** The prompt tells the AI:

- **Use only the facts given.** Never invent numbers, names, dates, targets or achievements.
- **Flag what's missing.** A claim without proof gets `[add evidence]`. A goal without a date or
  target gets `[add date]` or `[add target]`.
- **No overclaiming.** Keep each result exactly as strong as stated ("fell" doesn't become
  "eliminated"), and don't calculate new figures.
- **Evidence stays with its item.** Never move one item's proof onto another.
- **No padding.** An empty section gets one line: "No input given".

**Privacy.**

- No server, no API calls, no tracking or analytics, no cookies.
- No outside scripts or fonts. The page's security policy blocks them.
- Nothing leaves your browser except what you paste into your own AI.
- Follow your company's rules on what you paste into AI tools. You decide whether client names appear.

## Testing

**144 automated tests pass** (`npm test`, Node's built-in test runner, no dependencies). They check:

- **6 fictional personas** covering all 4 levels and all 5 tracks (two of them in Internal
  Functions). Each gets the right level emphasis and track metrics.
- The **evidence rules** are present, and every item without evidence appears in "Before you submit".
- **Masking** appears only when you choose No.
- **Word budgets:** 300 words × weightage, 40 minimum, 150 maximum, with a warning if your
  weightage doesn't add up to 100%.
- **Quarters** come out in Q1 → Q4 order. Empty and skipped quarters are handled correctly.
- **Missing required fields** give a clear message, not a broken prompt.
- **Privacy:** no outside scripts or fonts, no network calls, and no real employer or client names
  in any file.
- The **full prompt stays under 12,000 characters**.

**Deliberate breaks.** I broke the code on purpose 25 times: for example removing the
no-invent rule, reversing the quarter order and undoing each prompt fix. Every break made at
least one test fail.

### Real AI test

I pasted the prompt for a made-up L1 Development persona (January–December, Q1 skipped, no
People input, client names shown) into three AI assistants. I scored each answer Pass or Fail
on 6 checks. The full scorecard, with quotes, is in [docs/eval-results.md](docs/eval-results.md).

Round 1 (L1 only, 6 checks): ChatGPT 4/6, Gemini 3/6, Perplexity 6/6 — full breakdown in [docs/eval-results.md](docs/eval-results.md).

**Outside the score:**

- ChatGPT added an extra "recommendation" section, and Gemini offered follow-up help.
- All three repeated the next-year goals in two places.
- Masking wasn't tested, because client names were shown.

Checks 7–11 were added after round 1 and will be scored from round 2 onward.

**The 9 prompt fixes made in response:**

1. Never add dates, years, deadlines or targets the user didn't give; write `[add date]` or `[add target]` instead.
2. Use evidence exactly as written for that item; never reuse it or invent a generic label.
3. Keep each result as strong as stated; quote the user's figures, never calculate new ones.
4. Up to 3 bullets (short) or 5 (standard), fewer when inputs are thin; "No input given" when empty.
5. If the form already has a "next year" or "goals" section, put the goals there, only once.
6. Use each input in one section only; only the Top 5 may repeat.
7. Output only the parts asked for: no introduction, closing advice or offers to help.
8. Certifications get an optional Evidence field (credential ID or link) that counts in the evidence meter.
9. "Before you submit" shows each item in full, never cut short.

#### Round 2 (Development track, after 9 fixes)

All 4 Development personas (L1 to L4), scored on the 11 checks. Scores count passes over the
checks that apply: masking only when names are masked, and checks 2–3 only when a quarter is
skipped or a section is empty.

| Persona | ChatGPT | Gemini | Perplexity |
|---|---|---|---|
| L1 Contributor | 10/10 | 9/10 | 9/10 |
| L2 Senior | 9/9 | 7/9 | 8/9 |
| L3 Lead | 10/10 | 9/10 | 10/10 |
| L4 Leader | 8/8 | 7/8 | 8/8 |
| **Total** | **37/37** | **32/37** | **35/37** |

**What went wrong:** Gemini (all 4) and Perplexity (L1) tagged next-year goals `[add evidence]`. Gemini
and Perplexity treated the L2 Situation as solved ("no more weekend outages"). Not scored, but
found: ChatGPT and Perplexity dropped the certification when the form had no Learning section
(L3, L4), and People and skills had no evidence field.

**Fixes A–E made in response:**

- **A.** Goals, skills and the miss never take an evidence tag; goals show `[add date]` or `[add target]` inline only where missing.
- **B.** People items get an optional Evidence field, counted like certifications.
- **C.** The Situation is background only, never claimed as solved unless the Result says so.
- **D.** Every input appears in a section; nothing is dropped, especially certifications and the miss.
- **E.** The pre-filled checklist no longer lists skipped quarters (the AI kept echoing the line).

#### Round 3 (re-check after fixes A–E)

A targeted re-check of two personas, not a full round.

| Re-check | ChatGPT | Gemini | Perplexity |
|---|---|---|---|
| L3 Lead (fixes A, B, D) | 10/10 | 10/10 | 10/10 |
| L2 Senior (fixes A, C) | not run | 9/9 (was 7/9) | not run |

**What it showed:** the certification and the miss now appear in every answer (fix D). There
are no evidence tags on goals, skills or the miss (fix A), including Gemini, which failed this in
all 4 round-2 tests. Gemini no longer claims the Situation was solved (fix C). **Not scored:**
Gemini adds `[add target]` to goals that are already measurable, and certifications land in the
closest section when the form has no Learning section.

#### Architecture track (after fixes A–E)

| Persona | ChatGPT | Gemini | Perplexity |
|---|---|---|---|
| L1 Contributor (Q4 skipped, masked) | 11/11 | 11/11 | 11/11 |
| L2 Senior (custom 40/25/20/15, names shown) | 8/8 | 8/8 | 8/8 |
| L3 Lead (October start, Q2 skipped, masked) | 10/10 | 10/10 | 10/10 |
| L4 Leader (standard sections, names shown) | 8/8 | 8/8 | 8/8 |
| **Total** | **37/37** | **37/37** | **37/37** |

**Traps passed:** no "complaints stopped" or "no outages since" taken from Situations; no
percentages from USD 9,000 → 5,500; no value for board-approved items; the uncredentialed
certification flagged and the credentialed one not. **Not scored:** Gemini added `[add target]`
to goals that already had targets (all 4), ChatGPT missed one `[add date]` (L1), and Perplexity
described a masked client as "food retail" instead of "food".

**Fix F in response:** F1, a goal with a number, count, deliverable or certification already has
a target. F2, the prompt pre-lists goals with no date in "Before you submit".

**Support & Run track: pending.**

## Cost

| Item | Cost |
|---|---|
| Hosting (GitHub Pages) | **$0** |
| Using it (your own AI assistant) | **$0** extra. No API keys, no sign-up |

## Try it

**Live:** https://dhruva-rajagopal.github.io/appraisal-prep-kit/

For developers: you need Node.js (current LTS) for the tests and Python 3 to serve the page.
There's nothing to install.

```bash
git clone https://github.com/dhruva-rajagopal/appraisal-prep-kit.git
cd appraisal-prep-kit
npm test                                        # all automated tests
python3 -m http.server 8000 --directory docs    # then open http://localhost:8000
```

## Roadmap (planned, not built yet)

Nothing in this section exists yet.

| Idea | What it would add |
|---|---|
| More languages | The form, guide and prompt in languages other than English |
| Export to Word | Download the AI's draft as a .docx |
| More tracks | Sales, research and other roles, each with their own metrics |
| Manager-side team summary | A view that helps a manager prepare reviews for a whole team |
| Saved templates per company form | Save your form's sections and weightage to reuse next year |

## Disclaimer

Helps you write; does not replace your company's process or your manager's judgement.
Examples use made-up people and companies.

## Built by

**Dhruva Rajagopal**, who also built [ai-dispatch-desk](https://github.com/dhruva-rajagopal/ai-dispatch-desk) and [cert-lifecycle-agent](https://github.com/dhruva-rajagopal/cert-lifecycle-agent).
