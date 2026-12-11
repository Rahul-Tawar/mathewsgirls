---
name: product-story
description: The product-story salon of mathewsgirls — invents, develops, challenges and designs product stories with you. "/mathewsgirls:product-story <idea or product>" works out where you are and runs Lise (discovery — opportunity map, problem statements) → Julie (invention — insights, several product concepts, evidence-based evaluation) → Hélène (story design — the product story, stakeholder narratives, artifacts) → Vera (adversarial review), keeping a story ledger of decisions, open questions, assumptions, rejected hypotheses and next experiments so the story is refined across sessions. Use for product opportunities, customer problems, product concepts, value propositions, product narratives, product-market fit, or turning a vague idea into a coherent product strategy.
---

# The product-story salon — Lise discovers, Julie invents, Hélène tells, Vera doubts

**Invocation:** `/mathewsgirls:product-story <idea, product or story-slug>`. Each mode is its own skill:

| | Skill | Mode | Use when the user… | Ends with |
|---|---|---|---|---|
| 🕯 | **Lise** — `lise` | A. Discovery | has a vague idea, a hunch, an industry, a frustration | opportunity map + problem statements (`discovery.md`) |
| 💍 | **Julie** — `julie` | B. Invention | wants to create a product for a problem or space | insights, several concepts, an evaluated recommendation (`concepts.md`) |
| 💎 | **Hélène** — `helene` | C. Story design | already has a product (or Julie's pick) and needs its story | the product story + stakeholder narratives (`story.md`) |
| 🗡 | **Vera** — `vera` | D. Adversarial review | presents a story, deck, pitch or thesis | a review with the claims most likely to kill it (`review-<n>.md`) |

Mode **E, iterative refinement**, is this skill's job: it owns the story ledger and decides what's next.

## Before anything
Read once per conversation:
- `${CLAUDE_PLUGIN_ROOT}/skills/product-story/references/principles.md` — the rules every mode follows (evidence tags, never invent numbers, experiment cards, quality bar);
- `${CLAUDE_PLUGIN_ROOT}/skills/product-story/references/story-ledger.md` — where the story lives and how it's updated;
- `${CLAUDE_PLUGIN_ROOT}/skills/product-story/references/story-template.md` — the output shapes.

No ticket, repo or profile is needed. If a mathewsgirls profile exists (`mg-config path`), its `domain.md`
is useful background for stories in that domain; never copy confidential profile content into anything
the user will share unless they ask.

## Routing (what `/mathewsgirls:product-story` does)
1. **Find the story.** Argument is an existing slug, or a ledger matches → read `ledger.md` and say in two
   lines where it stands. Otherwise agree a working name and create the folder and ledger.
2. **Pick the mode** from what the user has, not from what they asked for:
   - Only a solution and no evidenced problem → **Lise** first, even if they asked for a pitch. Say why in one line.
   - A clear problem but no product → **Julie**.
   - A chosen product → **Hélène**.
   - A finished story, or "tear this apart", "would an investor buy this" → **Vera**.
   - Unsure → ask one question (AskUserQuestion) with these four as options, the recommended one first.
3. **Run that skill**, then come back here. Offer the natural next step (Lise → Julie → Hélène → Vera →
   back to whichever mode Vera's findings point at). The user can jump anywhere at any time.
4. **Close each session** by updating `ledger.md` (decisions, open questions, assumption statuses,
   rejected hypotheses, next experiments, history line) and showing the user the diff in a few lines.

## Iterative refinement (mode E)
- Keep **confirmed decisions, open questions, validated assumptions, rejected hypotheses and next
  experiments** separate in the ledger. Never blur a hypothesis into a decision.
- When the user brings new evidence (an interview, a number, a competitor, a lost deal): tag it, update
  the affected assumptions, and say plainly which parts of the story it strengthens, weakens or breaks.
  Then route: a broken problem → Lise; a broken insight or concept → Julie; a broken narrative → Hélène.
- Re-run Vera after any change to the thesis, the core insight or the business model.
- Update the story instead of defending the original narrative.

## Deliverables
Default to chat plus the ledger files. If the user wants something to share (a one-pager, a memo, a
deck), produce it from `story.md` in the format they ask for, with every [H]/[S] claim still visible
as an assumption, never laundered into a fact.

**Discover the problem. Find the insight. Invent the intervention. Prove the value. Design the story.**
