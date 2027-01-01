import test from "node:test";
import assert from "node:assert/strict";
import { buildComputedScreening, detectTextPii, detectSpamSignals } from "../supabase/functions/_shared/computed-screening.mjs";

test("PII detector redacts values and identifies email patterns", () => {
  const signals = detectTextPii("Contact student@example.org");
  assert.equal(signals.length, 1);
  assert.match(signals[0].evidence, /redacted/i);
  assert.doesNotMatch(JSON.stringify(signals), /student@example.org/);
});

test("PII detector identifies credential-like text without retaining the secret", () => {
  const signals = detectTextPii("api_key=sk-example-secret-12345");
  assert.equal(signals.length, 1);
  assert.doesNotMatch(JSON.stringify(signals), /sk-example-secret-12345/);
});

test("spam detector flags common promotion and excessive links", () => {
  const signals = detectSpamSignals({ explanation: "Use my referral link https://a.test https://b.test https://c.test" });
  assert.equal(signals.length, 2);
});

test("ordinary medical mnemonic text is not flagged", () => {
  const result = buildComputedScreening({ title: "ACE inhibitors", hook: "Cough and hyperkalemia", explanation: "Remember the adverse effects.", tags: ["pharmacology"] });
  assert.deepEqual(result.privacy_pii.signals, []);
  assert.deepEqual(result.spam_abuse.signals, []);
});


test("PII detector catches explicitly labelled patient identifiers, DOB and patient names without retaining values", () => {
  const sensitiveValues = ["MRN: HOSP-839201", "DOB: 1985-04-12", "Patient name: Jane Example"];
  const signals = detectTextPii(sensitiveValues.join("\\n"));
  assert.deepEqual(
    signals.map(signal => signal.category).sort(),
    ["possible_patient_date_of_birth", "possible_patient_identifier", "possible_patient_name"],
  );
  const serialized = JSON.stringify(signals);
  for (const value of sensitiveValues) assert.equal(serialized.includes(value), false);
  assert.ok(signals.every(signal => /redact/i.test(signal.evidence)));
});

test("clinical PII detector does not infer identity from ordinary case-vignette wording", () => {
  const signals = detectTextPii("A 54-year-old patient presents with chest pain. The differential includes PE and MI.");
  assert.deepEqual(signals, []);
});
