/**
 * Supabase Storage list responses may omit the optional id field for object rows
 * depending on response shape/version. Folder entries contain only a name;
 * real objects expose an ID, metadata, or object timestamps.
 */
export function isStorageDirectoryEntry(item) {
  if (!item || typeof item !== "object" || typeof item.name !== "string") {
    return false;
  }
  const hasId = typeof item.id === "string" && item.id.length > 0;
  const hasMetadata = item.metadata !== null &&
    typeof item.metadata === "object" &&
    !Array.isArray(item.metadata) &&
    Object.keys(item.metadata).length > 0;
  const hasObjectTimestamp = typeof item.created_at === "string" ||
    typeof item.updated_at === "string" ||
    typeof item.last_accessed_at === "string";
  return !hasId && !hasMetadata && !hasObjectTimestamp;
}
