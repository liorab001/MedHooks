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

  if (event.event_type === "report_resolution") {
    subject = "Update on your MedHooks report";
    heading = "Your report has been reviewed";
    detail = "The report you submitted for “" + String(payload.post_reference ?? "the referenced post") +
      "” was " + outcome + ".";
  } else if (event.event_type === "contributor_post_review") {
    const title = String(payload.title ?? "your mnemonic");
    subject = status === "published"
      ? "Your MedHooks mnemonic is published"
      : "An update about your MedHooks mnemonic";
    heading = "Your mnemonic has been reviewed";
    detail = "“" + title + "” was " + outcome + ".";
  } else {
    throw new Error("Unsupported moderation notification event type");
  }

  const safeHeading = escapeHtml(heading);
  const safeDetail = escapeHtml(detail);
  const safeContact = escapeHtml(CONTACT_EMAIL);
  const text = [
    heading,
    "",
    detail,
    "",
    "For questions or to appeal a moderation decision, contact " + CONTACT_EMAIL + ".",
    "MedHooks: " + APP_URL,
    "",
    "This is a service email about a report or contribution you submitted to MedHooks.",
  ].join("\n");
  const html = [
    "<!doctype html>",
    '<html lang="en"><body style="font-family:Arial,sans-serif;color:#172033;line-height:1.55">',
    '<main style="max-width:560px;margin:32px auto;padding:24px">',
    '<p style="font-size:13px;font-weight:700;letter-spacing:.08em;color:#0f766e">MEDHOOKS</p>',
    "<h1 style=\"font-size:22px\">" + safeHeading + "</h1>",
    "<p>" + safeDetail + "</p>",
    '<p>For questions or to appeal a moderation decision, contact <a href="mailto:' +
      safeContact + '">' + safeContact + "</a>.</p>",
    '<p><a href="' + APP_URL + '">Open MedHooks</a></p>',
    '<p style="font-size:12px;color:#64748b">This is a service email about a report or contribution you submitted to MedHooks.</p>',
    "</main></body></html>",
  ].join("");

  return { subject, text, html };
}
