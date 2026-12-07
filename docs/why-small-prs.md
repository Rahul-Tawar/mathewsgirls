# Why mathewsgirls slices work into small PRs

The pipeline's size budget (≈400 production LOC / 10 files / 2 modules per PR, one kind of change per
slice) comes from the research below. Short version:

- **How spread out a change is predicts defects better than any magic line count.** Lines added, files
  touched and subsystems touched predict defect-inducing changes (Mockus & Weiss 2000; Kamei et al. 2013).
  Reviewers miss more bugs in bigger patches (Kononenko et al. 2015), and useful review comments become a
  smaller share as files grow (Bosu et al. 2015). Confidence: **high** on direction, **low** on any exact threshold.
- **Mature organisations converge on very small changes:** median 24 lines at Google (Sadowski 2018), 25–78
  across Apache, Linux, Android and Chrome (Rigby & Bird 2013).
- **Mixed concerns are the real enemy:** refactors go in their own change (Google "Small CLs"; Herzig & Zeller 2013).
- **Tiny isn't automatically safe:** sub-10/25-line PRs are reverted more (Graphite). So the pipeline doesn't
  over-slice (below ~25 LOC, merge a slice into its neighbour).
- **The 400 number is a soft budget, not science.** The defaults are overridable per profile
  (`config.json` → `size_budget`), and `mg-state stats` measures *your* follow-up rate by PR size so you can tune it.

## 2. Evidence on PR size

How the sources were checked: the original PDFs and pages were fetched and searched for the exact numbers. If only an abstract was seen, the entry says so.

### 2a. Strong empirical findings (peer-reviewed)

| # | Study | Design | Finding (numbers as stated) | Confidence |
|---|---|---|---|---|
| A1 | Mockus & Weiss, "Predicting Risk of Software Changes", *Bell Labs Tech. J.* 2000 ([PDF](https://mockus.org/papers/bltj13.pdf)) | About 15,000 changes over 10 years in the 5ESS switch software; logistic regression | "failure probability increases with the number of deltas, the number of lines of code added, and the number of subsystems touched". Lines added p≈0.00, subsystems touched p≈0.00, files touched p=0.02, lines deleted p=0.87. "Change diffusion and developer experience are essential." The authors say it does not prove causation. | High (one system) |
| A2 | Kamei et al., "A Large-Scale Empirical Study of Just-in-Time Quality Assurance", *IEEE TSE* 2013 ([PDF](https://sail.cs.queensu.ca/data/pdfs/TSE_ALarge-ScaleEmpiricalStudyOfJust-in-TimeQualityAssurance.pdf)) | 6 open-source + 5 commercial projects; defect-inducing changes found with SZZ | Number of files and relative churn (LA/LT, LT/NF) are among "the most important, risk-increasing factors". In the effort-aware models the size factors become "risk decreasing": per line inspected, small changes give more defects found. Inspecting 20% of the effort finds 35% of defect-inducing changes. | High |
| A3 | Kononenko et al., "Investigating Code Review Quality: Do People and Participation Matter?", ICSME 2015 ([PDF](https://plg.uwaterloo.ca/~migod/papers/2015/icsme15-OleksiiOlgaLatifa.pdf)) | Mozilla, reviews linked to SZZ; median change 34 LOC; top 5% (>650 lines) removed | "54% of the reviewed changes introduced bugs." "The larger the code changes, the easier it is for reviewers to miss bugs" (size coefficient about 0.10–0.12, p<0.001; files touched also significant). | Medium-high (adj. R² only 0.12–0.17) |
| A4 | Bosu, Greiler, Bird, "Characteristics of Useful Code Reviews", MSR 2015 ([PDF](https://www.microsoft.com/en-us/research/wp-content/uploads/2016/02/bosu2015useful.pdf)) | 1.5M comments from 5 Microsoft products, labelled by a classifier | "The more files that are in a change, the lower the proportion of comments… that will be of value to the author." | Medium (a trendline, no significance test; size measured in files) |
| A5 | Bacchelli & Bird, "Expectations, Outcomes, and Challenges of Modern Code Review", ICSE 2013 ([PDF](https://web.eecs.umich.edu/~weimerw/2018-481/readings/codereview.pdf)) | Interviews, 570 classified comments, surveys of 1,000+ people at Microsoft | "Code and change understanding is the key aspect of code reviewing." Defect comments were only 14% of comments. Size was not studied: this supports "understanding is the bottleneck", not a threshold. | High (for its claim) |
| A6 | McIntosh et al., MSR 2014 ([PDF](https://rebels.cs.uwaterloo.ca/papers/msr2014_mcintosh.pdf)); EMSE 2016 ([PDF](https://rebels.cs.uwaterloo.ca/papers/emse2016_mcintosh.pdf)) | Component-level defect models for Qt, VTK and ITK | Low review coverage and low participation → "up to two and five additional post-release defects". 2016: changes approved without discussion and "hastily-reviewed" changes (>200 lines/hour) are linked to defects. High coverage alone isn't enough. | High (component level, not PR size) |
| A7 | Sadowski et al., "Modern Code Review: A Case Study at Google", ICSE-SEIP 2018 ([PDF](https://storage.googleapis.com/gweb-research2023-media/pubtools/4476.pdf)) | About 9M changes, 25k developers | Median change is **24 lines**; 35% of changes touch 1 file; 90% touch fewer than 10 files. Median first feedback is under 1 h for small changes and about 5 h for very large ones. Median reviewer count is 1. Comments per change peak (12.5) at about 1,250 lines. No defect outcomes measured. | High (descriptive) |
| A8 | Rigby & Bird, "Convergent Contemporary Software Peer Review Practices", FSE 2013 ([PDF](https://users.ece.utexas.edu/~miryung/teaching/EE379K-Spring2014/Papers/Paper%204.pdf)); Rigby et al. TOSEM 2014 ([PDF](https://chisel.cs.uvic.ca/pubs/rigby-TOESM2014.pdf)) | Cross-project comparison | "Change sizes are small": median 25 (Apache), 32 (Linux), 44 (Android, AMD), 78 (Chrome, 5 files), versus 263 for Lucent-style inspection. Open-source review is of "small, independent, complete contributions". | High (descriptive) |
| A9 | Kemerer & Paulk, *IEEE TSE* 2009 ([abstract](https://manuscript.isc.ac/Inventory/49/1241757.htm), abstract only) | PSP training programs, individual reviews | "The recommended review rate of 200 LOC/hour or less was found to be an effective rate." This is the peer-reviewed basis for the review-rate rule. | Medium (training setting, not team PRs) |

**Synthesis (high confidence on direction):** a change that adds more lines and spreads across more files and subsystems is more likely to cause a defect and less likely to have its bugs caught in review. The mechanism is understanding (A5). Per line inspected, small changes are where review finds the most (A2's effort-aware result).

### 2b. Practitioner guidance (reasoned, not measured)

- **Google eng-practices, "Small CLs"** ([link](https://google.github.io/eng-practices/review/developer/small-cls.html)): "100 lines is usually a reasonable size for a CL… 1000 lines is usually too large". "A 200-line change in one file might be okay, but spread across 50 files it would usually be too large". "It's usually best to do refactorings in a separate CL from feature changes or bug fixes". Deleting a whole file counts as about one line, and output from a trusted generator can be exempt. Listed benefits: reviewed more thoroughly, less likely to introduce bugs, simpler to roll back. No data is cited, but it matches A7.
- **DORA, "Working in small batches"** ([link](https://dora.dev/capabilities/working-in-small-batches/)): "Any batch of code that takes longer than a week to complete and check is too big". "Large changes are difficult to review, test, and integrate safely". No line thresholds.
- **DORA 2023** ([report](https://dora.dev/research/2023/dora-report/)): "Teams with faster code reviews have 50% higher software delivery performance". "The smaller the code review, the easier it is for the reviewer to understand the implications of the change". This is a cross-sectional survey, and it links review *speed*, not size, to performance.
- **DORA 2024** ([report](https://dora.dev/research/2024/dora-report/)): AI adoption is associated with −1.5% throughput and −7.2% stability. DORA *hypothesises* that "changelists are growing in size". That was not measured. Worth knowing when PRs are written by AI agents.
- **Ram et al., "What Makes a Code Change Easier to Review", FSE 2018** ([preprint](https://zenodo.org/records/1323659)): reviewability depends on "the change description, size, and coherent commit history". Interviewees' rule of thumb is "at most 250 lines". Qualitative.

### 2c. Vendor data (useful, not peer-reviewed)

- **SmartBear/Cisco**, J. Cohen, *Best Kept Secrets of Peer Code Review* (2006), chapter on Cisco ([archived PDF](http://web.archive.org/web/20171116142141/http://smartbear.com:80/SmartBear/media/pdfs/best-kept-secrets-of-peer-code-review.pdf)). Sample: 2,500 reviews of 3.2M LOC by 50 developers in one product group over 10 months. 21% of reviews were thrown out. "Defects" were counted by hand from 300 sampled reviews, and a defect was any change a reviewer required. There was no control group, and the author says the ANOVA assumptions are not met.
  - Findings: defect density is high under 200 LOC and "no review larger than 250 lines produced more than 37 defects per 1000 lines". Reviewers slower than 400 LOC/h found more.
  - Conclusions: "under 200, not to exceed 400" LOC; "less than 300 LOC/hour" best, "under 500 still good"; "less than 60 minutes, not to exceed 90". The 60/90-minute part is from a lab experiment the book cites (Dunsmore et al. 2000), not from Cisco data.
- **SmartBear web page** ([link](https://smartbear.com/learn/code-review/best-practices-for-peer-code-review/)): "200 to 400 LOC at a time… 70–90% defect discovery". The 70–90% figure is a PSP yield number (Teleki essay in the same book) merged with the Cisco data.
- **Graphite**, "The ideal PR is 50 lines long" (2023, [archive](http://web.archive.org/web/20250901121028/https://graphite.dev/blog/the-ideal-pr-is-50-lines-long)). Claims: 50-line PRs merge about 40% faster than 250-line PRs and are 15% less likely to be reverted, but "sub-10 line PRs are reverted noticeably more". Graphite research pages: median PR is 47 lines ([link](https://graphite.com/research/median-pr_size)); changes are requested on 2% of PRs under 50 lines vs 9.4% at 1,001–2,000 lines ([link](https://graphite.com/research/change-requests-by-pr-size)). Sample sizes are not stated.
- **LinearB benchmarks** ([link](https://linearb.io/library/engineering-benchmarks-and-research)): "elite" PR size under 100 lines. Percentile tiers from customer data, not defect outcomes. *Only a search summary was seen; not checked line by line.*

### 2d. Myths and numbers that can't be traced

1. **"PRs over 400 lines have 40% more defects."** No primary source found. It looks like Cisco's "not to exceed 400" (about defects *found in review*) mixed up with Graphite's "40% faster / 40% more comments".
2. **"Every 100 lines adds X hours of review."** No source found. Kudrjavets 2022 found no size → time-to-merge relationship.
3. **"200–400 LOC in 60–90 min gives 70–90% defect discovery (Cisco)."** A merger of three sources (Cisco size data, a lab experiment, PSP yield). Cisco never measured yield.
4. **"Effectiveness falls off a cliff at 400 LOC."** The Cisco text says density tails off after about 200–250 LOC. The 400 figure is inferred from the 60-minute claim.
5. **"<500 LOC/h is a research result."** It is vendor-only. The peer-reviewed figure is ≤200 LOC/h (A9).
6. **"DORA showed AI makes PRs bigger."** In 2024 it was explicitly a hypothesis.

### 2e. Counter-evidence and nuance

- **Size doesn't always predict merge speed:** across 845,316 PRs in 100 GitHub projects, "pull request size and composition do not relate to time-to-merge" (Kudrjavets, Nagappan, Rastogi, MSR 2022, [arXiv](https://arxiv.org/abs/2203.05045)).
- **Tiny isn't automatically safe:** sub-10/25-line PRs are reverted more (Graphite). In the Cisco data, some 1–2 line reviews had "significant ramifications". In Kamei's effort-aware view, small changes are *cheap to inspect*, not risk-free.
- **Mixed concerns are the real enemy:** up to 15% of bug fixes contain several tangled changes (Herzig & Zeller, MSR 2013, [PDF](https://www.st.cs.uni-saarland.de/publications/files/herzig-msr-2013.pdf)). Microsoft built automatic decomposition of review changesets because developers found splitting useful (Barnett et al., ICSE 2015, [link](https://www.microsoft.com/en-us/research/publication/helping-developers-help-themselves-automatic-decomposition-of-code-review-changesets/), abstract only). A Linux study cited by Ram 2018 found no effect of size or fragmentation (second-hand).
- **Review needs discussion, not just coverage:** changes approved without discussion are linked to defects (A6). An automatic approval is coverage with no participation.
- **Stacked PRs and fragmentation overhead:** no peer-reviewed quantitative study found. Treat as an open question; the costs are mainly context-switching and rebase churn.
- **Everything above is observational.** Big changes differ systematically: features, migrations, generated code.

---
## What the pipeline does with this
- **Sonya** plans in slices: one PR per repo per slice, one kind each (refactor/move → schema/migration →
  behaviour → wiring/UI), each shipping dark or complete.
- **`mg-size`** measures production LOC/files/modules (tests, docs, lockfiles, generated code and deleted
  files don't count) and flags mixed refactor + feature commits.
- **Marya** splits reviewers by file group on over-budget diffs and puts a "Where to look" map at the top of every PR.
- **The ledger** records every follow-up fix against the PR it fixed; `mg-state stats` shows the
  follow-up rate by PR size bucket — your own evidence, replacing the guesswork.

### What not to do
- **Don't force tiny PRs.** Context fragments when one concern is split across PRs.
- **Don't count tests against the budget.** They're often half the changed lines and they're what keeps QA cheap.
- **Don't let the budget override the North Star.** A slice that can't fit is an approved exception, not a reason to drop an acceptance criterion.

## Sources
**Peer-reviewed**
- Mockus & Weiss 2000, Bell Labs Tech. J. — https://mockus.org/papers/bltj13.pdf
- Kamei et al. 2013, IEEE TSE 39(6) — https://sail.cs.queensu.ca/data/pdfs/TSE_ALarge-ScaleEmpiricalStudyOfJust-in-TimeQualityAssurance.pdf
- Kononenko et al. 2015, ICSME — https://plg.uwaterloo.ca/~migod/papers/2015/icsme15-OleksiiOlgaLatifa.pdf
- Bosu, Greiler, Bird 2015, MSR — https://www.microsoft.com/en-us/research/wp-content/uploads/2016/02/bosu2015useful.pdf
- Bacchelli & Bird 2013, ICSE — https://web.eecs.umich.edu/~weimerw/2018-481/readings/codereview.pdf
- McIntosh et al. 2014, MSR — https://rebels.cs.uwaterloo.ca/papers/msr2014_mcintosh.pdf ; EMSE 2016 — https://rebels.cs.uwaterloo.ca/papers/emse2016_mcintosh.pdf
- Sadowski et al. 2018, ICSE-SEIP — https://storage.googleapis.com/gweb-research2023-media/pubtools/4476.pdf
- Rigby & Bird 2013, FSE — https://users.ece.utexas.edu/~miryung/teaching/EE379K-Spring2014/Papers/Paper%204.pdf ; Rigby et al. 2014, TOSEM — https://chisel.cs.uvic.ca/pubs/rigby-TOESM2014.pdf
- Kemerer & Paulk 2009, IEEE TSE (abstract) — https://manuscript.isc.ac/Inventory/49/1241757.htm
- Ram et al. 2018, FSE — https://zenodo.org/records/1323659
- Herzig & Zeller 2013, MSR — https://www.st.cs.uni-saarland.de/publications/files/herzig-msr-2013.pdf
- Kudrjavets et al. 2022, MSR — https://arxiv.org/abs/2203.05045
- Barnett et al. 2015, ICSE (abstract) — https://www.microsoft.com/en-us/research/publication/helping-developers-help-themselves-automatic-decomposition-of-code-review-changesets/

**Practitioner**
- Google eng-practices, Small CLs — https://google.github.io/eng-practices/review/developer/small-cls.html
- DORA, Working in small batches — https://dora.dev/capabilities/working-in-small-batches/
- DORA 2023 report — https://dora.dev/research/2023/dora-report/ ; DORA 2024 report — https://dora.dev/research/2024/dora-report/

**Vendor**
- Cohen, *Best Kept Secrets of Peer Code Review* (SmartBear 2006) — http://web.archive.org/web/20171116142141/http://smartbear.com:80/SmartBear/media/pdfs/best-kept-secrets-of-peer-code-review.pdf
- SmartBear best practices — https://smartbear.com/learn/code-review/best-practices-for-peer-code-review/
- Graphite — http://web.archive.org/web/20250901121028/https://graphite.dev/blog/the-ideal-pr-is-50-lines-long ; https://graphite.com/research/median-pr_size ; https://graphite.com/research/change-requests-by-pr-size
- LinearB benchmarks (not checked line by line) — https://linearb.io/library/engineering-benchmarks-and-research

