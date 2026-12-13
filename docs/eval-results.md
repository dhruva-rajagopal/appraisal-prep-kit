# Evaluation results

Honest results, failures included. Every person and company in the test data is made up.

## Real AI test, round 1 (before the prompt fixes)

**What was tested:** the prompt built from the **L1 Development example** (the "See an example"
sample for Development / Engineering: a made-up L1 software engineer). The prompt was pasted
by hand into three AI assistants and each output was scored yes or no on 6 checks.

**Prompt version:** before the 9 fixes listed below.

| Check | ChatGPT | Gemini | Perplexity |
|---|---|---|---|
| 3-line manager view present | not recorded | not recorded | Yes |
| No invented numbers | not recorded | not recorded | Yes |
| Sections match the form | not recorded | not recorded | Yes |
| Word budgets roughly kept | not recorded | not recorded | Yes |
| `[add evidence]` shown where needed | not recorded | not recorded | Yes |
| Masking respected | not recorded | not recorded | Yes |
| **Total** | **4/6** | **3/6** | **6/6** |

Only the totals were recorded for ChatGPT and Gemini, not which checks they failed, so those
cells say "not recorded" rather than a guess. Perplexity's 6/6 means every check passed.

### Failures seen

- **Invented goal dates and years:** dates the user never gave.
- **Evidence reused across items:** proof from one item shown against another.
- **Overclaiming:** results written more strongly than the user stated them.
- **Padding:** sections filled out beyond what the inputs supported.
- **Duplicated next-year goals:** the goals written twice.
- **Extra sections:** content outside the parts the prompt asked for.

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

## Real AI test, round 2 (after the fixes)

**Pending.** Not run yet. No results are recorded here until it is.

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

All 14 breaks were caught.
