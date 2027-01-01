/**
 * Read the role only after the Supabase Edge gateway verified the JWT
 * signature (the caller must keep verify_jwt=true).
 */
export function getJwtRoleFromVerifiedToken(token) {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return "";
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
    const claims = JSON.parse(new TextDecoder().decode(bytes));
    return typeof claims.role === "string" ? claims.role : "";
  } catch {
    return "";
  }
}
