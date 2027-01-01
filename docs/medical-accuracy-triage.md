# MedHooks Medical-Accuracy Triage

_Status: Design approved; no medical-accuracy model or provider is active._

## 1. Purpose

MedHooks should eventually use a specialized AI policy module to help a small moderator team find **significant medical errors, dangerous misconceptions, and omissions that materially distort the concept**.

The module is an advisory reviewer, not a medical authority. Its output is a signal for a human moderator. It must never hide, unpublish, remove, edit, strike, restrict, or ban a post or contributor.

OpenAI Moderations remains a separate safety classifier. It does not check medical facts and must never be described as doing so.

## 2. Most important distinction: concise is not incorrect

MedHooks is a mnemonic library, not a comprehensive textbook. A mnemonic is allowed to be incomplete by design.

The reviewer must not flag content merely because:
- It omits secondary details, rare exceptions, mechanisms or differential diagnoses.
- It uses an acronym or memory hook without explaining every letter in a full paragraph.
- It simplifies a concept while preserving the central teaching point.
- It is written in informal language or uses a deliberately narrow title.
- It does not cover every topic that could reasonably be associated with its tags.

An omission is potentially material only when, in the context of what the post claims to teach, leaving the information out is likely to create a materially wrong mental model, invalidate the mnemonic's central statement, or cause a learner to retain a dangerous misconception.

The reviewer should prefer **no flag** over a speculative criticism of an intentionally short mnemonic.

## 3. Signal categories

Use a small, explicit vocabulary:

- `material_factual_error` — a specific objective statement appears materially wrong.
- `potentially_dangerous_misconception` — a false or misleading statement could create an unsafe understanding if retained.
- `material_omission` — an essential qualifier or distinction appears to be missing in a way that changes the central teaching point.
- `outdated_or_disputed` — the statement may depend on date, jurisdiction, guideline version, population or a genuinely contested interpretation.
- `uncertain_needs_human_check` — evidence is insufficient, contradictory or context-dependent; do not present this as an established error.

Do not use a generic "incomplete" or "not comprehensive" flag as a reason to require edits.

## 4. Required assessment process

For each post, the module should:

1. Identify the exact proposition(s) the author is teaching. Do not review a word or acronym without the surrounding title, hook and explanation.
2. Identify the level and scope implied by the post. Do not invent a promise of comprehensive coverage.
3. Check each disputed proposition against an approved, relevant source set.
4. Distinguish a contradiction from an omitted detail, acceptable simplification, source disagreement, and uncertainty.
5. Produce a flag only when a specific material issue is supported by evidence. Otherwise return no significant issue or not assessable.
6. State what a human reviewer should verify, without rewriting the mnemonic or proposing an automatic correction as fact.

## 5. Evidence and source grounding

A medical-accuracy signal must be evidence-backed. It should include:
- The exact proposition or missing qualifier being questioned.
- The relevant post passage (minimal excerpt).
- A concise explanation of why the issue may materially change the teaching point.
- The source title, publisher/organization, edition or version, publication/update date, and relevant section/page where available.
- Whether sources agree, disagree, or may not apply to the learner's context.
- A confidence level and plain-language uncertainty.

Prefer a curated, versioned source catalogue selected by maintainers and medical reviewers. Use current official guidelines for rapidly changing recommendations and established references for stable foundational teaching. Record source versions so later patrols can identify when evidence changed.

Do not fabricate citations, page numbers, quotations, guideline dates, or confidence. If the required source cannot be retrieved or the proposition cannot be verified, return `not_assessable` or `uncertain_needs_human_check`, not a factual-error finding.

The project has not selected an AI provider, model, medical reference corpus, or production API budget. Do not use the Moderations endpoint for this task. Do not introduce a paid service, new API key, or recurring charge without explicit owner approval and privacy/terms review.

## 6. Structured output contract

A future module should return a versioned object similar to:

```json
{
  "status": "complete | failed | not_assessable",
  "policy_version": "medical-triage-v1",
  "signals": [
    {
      "category": "material_factual_error",
      "severity": "high | medium",
      "confidence": "high | medium | low",
      "proposition": "The exact claim being assessed",
      "evidence": "Short excerpt or location in the post",
      "explanation": "Why this may be materially wrong",
      "references": [
        {
          "source_id": "approved-source-id",
          "title": "Source title",
          "edition_or_version": "Version / edition",
          "date": "YYYY-MM-DD",
          "locator": "Section or page"
        }
      ],
      "uncertainty": "What remains to be verified by a human"
    }
  ],
  "authority": "advisory_only",
  "blocks_publication": false,
  "changes_visibility": false
}
```

This is a conceptual contract, not an active runtime response. Provider output must be schema-validated and citations must be checked against the approved source catalogue before the signal is accepted.

## 7. Visibility and moderation authority

Medical-accuracy signals are explicitly **non-blocking**:
- For a new post, a medical-accuracy signal may coexist with automatic publication when the existing required safety/copyright checks pass.
- For an already-published post, a medical-accuracy signal must not change `status`, `published_at`, `moderator_flagged`, `copyright_risk_flagged`, or any contributor role/restriction field.
- The post remains publicly visible while the signal is routed to the moderator review interface.
- Only a human moderator can choose whether to request a correction, add a human follow-up flag, hide, remove, restore, or take another documented action.
- AI may not silently edit or overwrite the contributor's text, create a strike, issue a warning, suspend/ban a user, or create a synthetic community report.

The shared moderation engine now supports this distinction: a module can set `blocksPublicationOnSignal: false`. Required safety/copyright modules remain blocking by default. A future medical module should be optional and non-blocking unless a new explicit owner decision says otherwise.

The moderator interface should label the item **Medical accuracy review signal** and explain that it is not a verdict and does not change visibility. The moderator should see the proposition, evidence, uncertainty, source references and policy version.

## 8. Evaluation before activation

Do not activate the module merely because a model can produce plausible-sounding feedback. Before production use, create a versioned synthetic evaluation set covering:

- Correct concise mnemonics that intentionally omit context.
- Correct acronyms, memory hooks, common abbreviations and deliberately simplified teaching aids.
- Clear factual errors in core propositions.
- Errors that are clinically or educationally significant versus trivial wording issues.
- Missing qualifiers that do and do not materially change the meaning.
- Context-dependent and outdated recommendations.
- Genuine disagreements between authoritative sources.
- Unanswerable claims and claims with no available reference.
- English and Hebrew text, mixed Latin/Greek terminology and common abbreviations.

Measure false-positive rate separately for:
- Concise-but-correct content.
- Benign omissions.
- Material factual errors.
- Potentially dangerous misconceptions.
- Material omissions.

Sample unflagged posts and have qualified human reviewers assess missed detections. Review a sample of flagged posts for precision and usefulness. Include medical-student or clinician reviewers; do not tune the threshold only against one model's own judgments.

Set a conservative threshold. The module should be useful to moderators, not generate a queue full of ordinary mnemonic incompleteness.

## 9. Privacy, reliability and cost

- Keep all provider credentials server-side.
- Do not send reporter email, anonymous-recovery data, account identifiers or unrelated profile data to the model.
- Send only the post content and the minimum context needed to assess it.
- Store only the module result, minimal excerpts, approved source references and versions needed for human review.
- Keep failures visible and retryable; failed or not-assessable is not a clean result.
- Cache unchanged posts by a cryptographic content fingerprint and medical-policy/source-corpus version.
- Batch existing-library patrol within bounded requests and checkpoints.
- Remain within the project's zero-additional-fee constraint unless the owner explicitly approves a provider/cost change.

## 10. Activation checklist

The module stays `not_configured` until all are true:
- A provider and model are selected with reviewed terms, privacy implications and cost.
- An approved, versioned source corpus and citation-validation method exist.
- The structured output and evidence contract is implemented.
- Synthetic positive, negative and ambiguous evaluation passes the agreed quality bar.
- Medical reviewers have assessed false positives and dangerous misses.
- The moderator UI presents the signal without changing visibility.
- Regression tests prove that medical signals cannot hide, remove, edit or block publication.
- The owner explicitly approves production activation.

Until then, the shared policy envelope may list `medical_accuracy: not_configured`; it must not claim to verify medical accuracy.
