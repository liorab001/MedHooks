const CONTACT_EMAIL = "abk6.yt@gmail.com";
const APP_URL = "https://medhooks.app/";

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

function statusText(status) {
  if (status === "published") return "approved and published";
  if (status === "hidden") return "temporarily hidden after moderator review";
  if (status === "removed") return "removed after moderator review";
  if (status === "dismissed") return "reviewed; no action was taken";
  if (status === "action_taken") return "reviewed and action was taken";
  if (status === "duplicate") return "marked as a duplicate";
  throw new Error("Unsupported moderation notification status");
}

export function buildModerationEmail(event) {
  const payload = event?.payload && typeof event.payload === "object" ? event.payload : {};
  const status = String(payload.status ?? "");
  const outcome = statusText(status);
  let subject;
  let heading;
  let detail;
  let reconsiderationNote = "";

  if (event.event_type === "report_resolution") {
    subject = "Update on your MedHooks report";
    heading = "Your report has been reviewed";
    detail = "The report you submitted for “" + String(payload.post_reference ?? "the referenced post") +
      "” was " + outcome + ".";
  } else if (event.event_type === "contributor_post_review") {
    const title = String(payload.title ?? "your mnemonic");
    const mnemonicRef = typeof payload.mnemonic_id === "string" && payload.mnemonic_id.trim()
      ? " (Post ID: " + payload.mnemonic_id.trim() + ")"
      : "";
    subject = status === "published"
      ? "Your MedHooks mnemonic is published"
      : "An update about your MedHooks mnemonic";
    heading = "Your mnemonic has been reviewed";
    detail = "“" + title + "”" + mnemonicRef + " was " + outcome + ".";
    if (status === "hidden" || status === "removed") {
      reconsiderationNote =
        "If this contribution is your own original work, public-domain material, or shared under a CC BY-SA 4.0-compatible permission, " +
        "you may reply or email " + CONTACT_EMAIL + " with the post ID and relevant authorship or licensing context to request human reconsideration. " +
        "Providing clarification does not guarantee automatic restoration; please do not include patient-identifiable information.";
    }
  } else {
    throw new Error("Unsupported moderation notification event type");
  }

  const safeHeading = escapeHtml(heading);
  const safeDetail = escapeHtml(detail);
  const safeReconsideration = reconsiderationNote ? escapeHtml(reconsiderationNote) : "";
  const safeContact = escapeHtml(CONTACT_EMAIL);
  const textLines = [
    heading,
    "",
    detail,
  ];
  if (reconsiderationNote) {
    textLines.push("", reconsiderationNote);
  }
  textLines.push(
    "",
    "For questions or to appeal a moderation decision, contact " + CONTACT_EMAIL + ".",
    "MedHooks: " + APP_URL,
    "",
    "This is a service email about a report or contribution you submitted to MedHooks.",
  );
  const text = textLines.join("\n");
  const html = [
    "<!doctype html>",
    '<html lang="en"><body style="font-family:Arial,sans-serif;color:#172033;line-height:1.55">',
    '<main style="max-width:560px;margin:32px auto;padding:24px">',
    '<p style="font-size:13px;font-weight:700;letter-spacing:.08em;color:#0f766e">MEDHOOKS</p>',
    "<h1 style=\"font-size:22px\">" + safeHeading + "</h1>",
    "<p>" + safeDetail + "</p>",
    safeReconsideration ? "<p>" + safeReconsideration + "</p>" : "",
    '<p>For questions or to appeal a moderation decision, contact <a href="mailto:' +
      safeContact + '">' + safeContact + "</a>.</p>",
    '<p><a href="' + APP_URL + '">Open MedHooks</a></p>',
    '<p style="font-size:12px;color:#64748b">This is a service email about a report or contribution you submitted to MedHooks.</p>',
    "</main></body></html>",
  ].filter(Boolean).join("");

  return { subject, text, html };
}
