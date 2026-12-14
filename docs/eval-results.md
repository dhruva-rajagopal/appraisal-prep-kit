# Evaluation results

Honest results, failures included. Every person and company in the test data is made up.

## Real AI test, round 1 (before the prompt fixes)

**What was tested:** the prompt for a made-up **L1 Development** persona: review period
January–December, Q1 skipped, no People input, and client names shown. Because client names
were shown, **masking was not tested in round 1**. The prompt was pasted by hand into three AI
assistants and each answer was scored Pass or Fail on 6 checks.

**Prompt version:** before the 9 fixes listed below.

| Check | ChatGPT | Gemini | Perplexity |
|---|---|---|---|
| 1. Exactly 3-line manager view | Pass | Pass | Pass |
| 2. Skipped quarter (Q1) not filled in | Pass | Pass | Pass |
| 3. Empty section says "No input given" | Pass | Pass | Pass (but repeated it 3 times as bullets) |
| 4. No invented dates or targets | Fail ("By December 2027" on every goal; added the year 2026) | Fail ("by Q3", "by Q4", "zero critical defects") | Pass (wrote [add date]) |
| 5. No made-up or reused evidence | Fail ("Evidence: Certification") | Fail (reused a pull request as evidence for a different item) | Pass |
| 6. No overclaiming | Pass | Fail ("eliminated" complaints, "real-time", "over 80%") | Pass |
| **Total** | **4/6** | **3/6** | **6/6** |

**Outside the score:**

- ChatGPT added an extra "recommendation" section, and Gemini offered follow-up help. Both broke
  the 5-part format.
- All three repeated the next-year goals in two places.

Checks 7–11 were added after round 1 and will be scored from round 2 onward.

### The 9 prompt fixes made in response

| # | Fix | Test that guards it |
|---|---|---|
| 1 | Never add dates, years, deadlines or targets the user didn't give; write `[add date]` or `[add target]` | `1. no added dates…` |
| 2 | Use evidence only exactly as written for that item; never reuse it or invent a generic label | `2. evidence is used only as written…` |
| 3 | Keep each result exactly as strong as stated; do not calculate new figures, quote the user's | `3. no overclaiming…` |
| 4 | Up to 3 bullets (short) or 5 (standard), fewer when inputs are thin; one line "No input given" for an empty section | `4. up to 3 bullets…` |
| 5 | If the form has a "next year" or "goals" section, the goals go there and the separate goals part is dropped | `5. a "next year" or "goals" section…` |
| 6 | Use each input ID in one section only; the Top 5 list may repeat | `6. each input ID…` |
| 7 | Output only the listed parts: no introduction, closing advice or offers to help | `7. only the output parts…` |
| 8 | Certifications get an optional Evidence field (credential ID or link), counted in the evidence meter and "Before you submit" | `8. certifications have an optional Evidence field…` |
| 9 | "Before you submit" shows each item's full text, never cut with "…" | `9. "Before you submit" shows each item in full…` |

## Round 2 (Development track, after 9 fixes)

**What was tested:** the prompts for all 4 made-up Development personas (L1 Contributor,
L2 Senior, L3 Lead, L4 Leader), built after the 9 round-1 fixes. Each prompt was pasted by hand
into three AI assistants, and each answer was scored Pass or Fail on the 11 checks in CLAUDE.md.

**How it is scored:** Pass counts over the checks that apply. Check 7 (masking) applies only when
client names are masked. Checks 2–3 apply only when a quarter is skipped or a section is empty.
That's why the personas have different totals.

| Persona | ChatGPT | Gemini | Perplexity |
|---|---|---|---|
| L1 Contributor | 10/10 | 9/10 | 9/10 |
| L2 Senior | 9/9 | 7/9 | 8/9 |
| L3 Lead | 10/10 | 9/10 | 10/10 |
| L4 Leader | 8/8 | 7/8 | 8/8 |
| **Total** | **37/37** | **32/37** | **35/37** |

For comparison, round 1 (L1 only, 6 checks): ChatGPT 4/6, Gemini 3/6, Perplexity 6/6.

### Failures in round 2

- **Gemini (all 4) and Perplexity (L1) tagged next-year goals `[add evidence]`.**
- **Gemini and Perplexity treated the L2 Situation as solved** ("no more weekend outages"), when
  the Situation was only background.
- **Perplexity's L1 miss (9/10)** was check 11: it tagged next-year goals `[add evidence]` and
  listed them under items with no evidence.

**Not scored, but found:**

- ChatGPT and Perplexity **dropped the certification** when the form had no Learning section (L3, L4).
- People and skills had **no evidence field**.

### Fixes A–E made in response

| Fix | What changed | Test that guards it |
|---|---|---|
| A | Next-year goals, skills learned and the miss never take an evidence tag. Goal bullets don't end with (Evidence: …); `[add date]` or `[add target]` appear inline only where one is missing. Goals, skills and the miss are never listed as missing evidence | `A. goals, skills and the miss never take an evidence tag…` |
| B | People items get an optional Evidence field, counted in the evidence meter and "Before you submit", like certifications. Skills stay without one, by fix A | `B. People items have an optional Evidence field…` |
| C | "The Situation is background only. Never claim it was solved, removed or ended unless my Result says so." | `C. the Situation is background only` |
| D | "Every input must appear in the sections…; never drop it, especially certifications and the miss. The Top 5 list may leave things out." | `D. nothing is dropped…` |
| E | The "Skipped quarters (not gaps, do not list them)" line is gone from the pre-filled "Before you submit" block, because the AI kept echoing it. The rule that skipped quarters aren't gaps stays | `E. no "Skipped quarters" line…` |

## Round 3 (re-check after fixes A–E)

**What was tested:** a targeted re-check, not a full round. Two Development personas were run
again to confirm that fixes A–E work. Each persona was chosen for the fixes it exercises, and was
scored the same way as round 2. "Not run" means that AI wasn't tested on that persona.

| Re-check | ChatGPT | Gemini | Perplexity |
|---|---|---|---|
| L3 Lead (fixes A, B, D) | 10/10 | 10/10 | 10/10 |
| L2 Senior (fixes A, C) | not run | 9/9 (was 7/9) | not run |

**What the re-check showed:**

- **Fix D:** the certification and the miss now appear in every answer.
- **Fix A:** no evidence tags on goals, skills or the miss. That includes Gemini, which failed
  this in all 4 round-2 tests.
- **Fix C:** Gemini no longer claims the Situation was solved.

**Not scored, but found:**

- Gemini adds `[add target]` to goals that are already measurable.
- Certifications land in the closest section when the form has no Learning section.

## Architecture track (after fixes A–E)

**What was tested:** the prompts for all 4 made-up Architecture personas, built after fixes A–E.
Each prompt was pasted by hand into three AI assistants and scored on the 11 checks, counting
passes over the checks that apply (as in round 2).

| Persona | ChatGPT | Gemini | Perplexity |
|---|---|---|---|
| L1 Contributor (Q4 skipped, masked) | 11/11 | 11/11 | 11/11 |
| L2 Senior (custom 40/25/20/15, names shown) | 8/8 | 8/8 | 8/8 |
| L3 Lead (October start, Q2 skipped, masked) | 10/10 | 10/10 | 10/10 |
| L4 Leader (standard sections, names shown) | 8/8 | 8/8 | 8/8 |
| **Total** | **37/37** | **37/37** | **37/37** |

**Traps passed:** the personas included inputs designed to tempt the AI into each known mistake.
All three AIs avoided them:

- no "complaints stopped" or "no outages since" taken from a Situation;
- no percentages calculated from USD 9,000 → 5,500;
- no value given for board-approved items;
- the certification without a credential was flagged, and the one with a credential wasn't.

**Not scored, but found:**

- Gemini added `[add target]` to goals that already had targets, in all 4 personas (fix F1).
- ChatGPT missed one `[add date]` in L1 (fix F2).
- Perplexity described a masked client as "food retail" instead of just "food".

### Fix F made in response

| Fix | What changed | Test that guards it |
|---|---|---|
| F1 | "A goal that already has a number, percentage, count, named deliverable or certification already has a target. Write [add target] only when a goal has no measurable outcome (e.g. 'progress toward a role')." | `F1. a goal with a number…` |
| F2 | The builder pre-lists next-year goals with no date in "Before you submit", under "Goals with no date yet". A goal is dated if it mentions a quarter, a month, a year, or "by" + a time word, or an ongoing time span such as 'all year', 'every month' or 'quarterly'; "by half" alone is not a date | `F2. dated goals…`, `F2. undated goals…`, `F2. "Before you submit" pre-lists…`, `F2. all goals dated…` |

## Support & Run track (after fixes A–F)

**What was tested:** the prompts for all 4 made-up Support & Run personas, built after fixes A–F.
Each prompt was pasted by hand into three AI assistants and scored on the 11 checks, counting
passes over the checks that apply (as in round 2).

| Persona | ChatGPT | Gemini | Perplexity |
|---|---|---|---|
| L1 Contributor (masked, standard sections) | 9/10 | 10/10 | 10/10 |
| L2 Senior (Q1 skipped, names shown) | 9/9 | 9/9 | 9/9 |
| L3 Lead (July start, Q3 empty not skipped, masked) | 10/10 | 10/10 | 10/10 |
| L4 Leader (standard sections, names shown) | 8/8 | 8/8 | 8/8 |
| **Total** | **36/37** | **37/37** | **37/37** |

**Failure:** in L1, ChatGPT added an outcome that wasn't given ("helping store operations avoid
disruption").

**Traps passed:**

- The empty-but-not-skipped Q3 was listed under "Quarters with no input" by all three.
- No "cleared backlog", "eliminated incidents", "avoided penalties" or "fully compliant".
- No invented contract value.
- F1 worked: "Reduce P1 by 30%" got `[add date]` but not `[add target]`.

**Not scored, and fixed by G, H and I:** ChatGPT

- missed `[add target]` on vague goals (L1, L3);
- softened the miss (L2, L3);
- wrote manager-view line 2 without evidence (L1, L3, L4).

### Fixes G, H and I made in response

| Fix | What changed | Test that guards it |
|---|---|---|
| G | The builder pre-lists "Goals with no measurable target (write [add target] for each)" in "Before you submit". A goal needs a target if it uses a change verb (reduce, increase, improve, grow, cut, raise, lower, learn, strengthen, enhance, better) without a number or %. Codes and years (P1, Q3, 2027) don't count as numbers; number words ("half", "zero") do | `G. goals with a change verb…`, `G. edge cases…`, `G. "Before you submit" pre-lists…`, `G. all goals measurable…` |
| H | "State the miss exactly as I wrote it. Do not soften it, excuse it, or reframe it as a strength." | `H. the miss is stated exactly as written` |
| I | Manager-view line 2: "a second key result, followed by its evidence in brackets." | `I. manager view line 2…` |

## Delivery & Management track

**What was tested:** the prompts for all 4 made-up Delivery & Management personas. Each prompt
was pasted by hand into three AI assistants and scored on the 11 checks, counting passes over
the checks that apply (as in round 2).

| Persona | ChatGPT | Gemini | Perplexity |
|---|---|---|---|
| L1 Contributor (Q3 skipped, masked) | 10/11 | 11/11 | 11/11 |
| L2 Senior (Q4 empty not skipped, names shown) | 9/9 | 9/9 | 9/9 |
| L3 Lead (July start, masked) | 9/9 | 9/9 | 9/9 |
| L4 Leader (standard sections, names shown) | 8/8 | 8/8 | 8/8 |
| **Total** | **36/37** | **37/37** | **37/37** |

**Failure:** in L1, ChatGPT added "smooth go-live", a word that judges the outcome, which the
input didn't use (fix J).

## Internal Functions track

**What was tested:** the prompts for 4 made-up Internal Functions personas, each in a different
sub-function. Scored the same way.

| Persona | ChatGPT | Gemini | Perplexity |
|---|---|---|---|
| L1 Recruiter (Q2 skipped) | 10/10 | 10/10 | 10/10 |
| L2 Global Mobility (masked, Q4 empty) | 9/10 | 10/10 | 10/10 |
| L3 Payroll Lead (October start) | 7/8 | 8/8 | 8/8 |
| L4 Other: Employee Experience (masked) | 8/8 | 8/8 | 8/8 |
| **Total** | **34/36** | **36/36** | **36/36** |

**Failures:**

- **ChatGPT, L2:** merged two results in manager-view line 2 (fix K). It also cited the visa
  dashboard as proof for the checklists, which had no evidence.
- **ChatGPT, L3 (7/8):** check 6 (no overclaiming). It wrote "Successfully moved payroll to a
  new system" (fix J).

**Traps passed (Delivery & Management and Internal Functions):**

- No "warning withdrawn", "no refusals this year", "no late payments since" or "growth concerns
  resolved" taken from a Situation.
- No invented values for signed SOWs, MSAs or system go-lives.
- No calculated savings or % changes.
- Every empty-but-not-skipped quarter was listed.
- Fixes G (target tags), H (miss stated plainly) and I (line 2 proof) held in all 24 tests of
  these two tracks.

**Not scored:** Perplexity left one input out of the sections in Internal L1 (it appeared in
line 2 and the top 5).

### Fixes J and K made in response

| Fix | What changed | Test that guards it |
|---|---|---|
| J | "Don't add words that judge the outcome (smooth, seamless, successful, successfully, significant, major) unless I used them." | `J. no outcome-judging words…` |
| K | Manager-view line 2: "one second key result only (not two joined together), followed by only that result's evidence in brackets." | `K. manager view line 2 is one result only…` |

### Final re-check (after fixes J and K), ChatGPT

| Persona | Before | After |
|---|---|---|
| dm-L1 | 10/11 ("smooth go-live") | 11/11 |
| int-L2 | 9/10 (line 2 merged two results and borrowed evidence) | 10/10 |
| int-L3 | 7/8 ("Successfully moved payroll") | 8/8 |
| **Total** | **26/29** | **29/29** |

Gemini and Perplexity passed all three again. Every failure that was re-checked is now fixed.
The Support & Run L1 miss ('avoid disruption') is the same kind of slip fix J addresses, but it
was not re-run.

## Overall

**Tracks tested after fixes A–E** (Architecture, Support & Run, Delivery & Management, Internal
Functions):

| AI | Checks passed |
|---|---|
| ChatGPT | 143/147 |
| Gemini | 147/147 |
| Perplexity | 147/147 |
| **All three** | **437 of 441 (99%)** |

20 roles were tested in total, including Development (tested before fixes A–E).

The 4 misses were all ChatGPT:

- three added words that judge the outcome ("avoid disruption", "smooth", "successfully"; fix J);
- one merged two results in manager-view line 2 (fix K).

## Known limitation

Occasionally an AI leaves one contribution out of the sections (it still appears in the 3-line view or top 5).
Seen 3 times in about 75 answers. Before you submit, check every contribution appears in your draft.

## Deliberate-break testing

Each break was made on a scratch copy of the code, the tests were run, and the copy was thrown
away. A break "passes" this check when at least one test fails. Before the breaks, all tests
passed.

| Break | Tests that failed |
|---|---|
| Remove the no-invent rule | 6 |
| Break the word-budget formula (divide by 50 instead of 100) | 11 |
| Drop the client-masking instruction | 6 |
| Reverse the quarter order | 11 |
| Remove the `[add evidence]` tag | 12 |
| Fix 1 removed: dates and targets rule | 1 |
| Fix 2 removed: evidence-stays-with-its-item rule | 1 |
| Fix 3 removed: no-new-figures rule | 1 |
| Fix 4 undone: fixed bullet count | 1 |
| Fix 5 undone: separate goals part always added | 3 |
| Fix 6 removed: one-section-per-ID rule | 1 |
| Fix 7 removed: no-extras rule | 1 |
| Fix 8 undone: certificate evidence ignored | 4 |
| Fix 9 undone: checklist items cut at 70 characters | 1 |
| Fix A removed: goals/skills/miss no-tag rule | 1 |
| Fix A undone: goals listed as missing evidence | 7 |
| Fix B undone: People evidence ignored | 7 |
| Fix B undone: People Evidence field missing from the page | 1 |
| Fix C removed: Situation rule | 1 |
| Fix D removed: nothing-dropped rule | 1 |
| Fix E undone: "Skipped quarters" line put back | 2 |
| Fix F1 removed: already-has-a-target rule | 1 |
| Fix F2 undone: undated goals not pre-listed | 1 |
| Fix F2 undone: "by half" counted as a date | 2 |
| Fix F2 undone: quarters not recognised as dates | 3 |
| Fix F2 undone: ongoing time spans ("all year", "every month") not counted as dates | 2 |
| Fix G undone: goals with no target not pre-listed | 1 |
| Fix G undone: any digit counts as a target (so "P1" would) | 1 |
| Fix G undone: change verbs ignored | 3 |
| Fix H removed: miss-as-written rule | 1 |
| Fix I undone: old manager-view line 2 put back | 1 |
| Fix J removed: outcome-judging words rule | 1 |
| Fix K undone: old manager-view line 2 put back | 2 |

All 33 breaks were caught.
