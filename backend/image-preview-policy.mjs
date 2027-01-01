// Keep published images convenient to browse while limiting exposure of private review media.
export const PUBLISHED_IMAGE_SIGNED_URL_TTL_SECONDS = 3600;
export const PRIVATE_IMAGE_SIGNED_URL_TTL_SECONDS = 300;

// Unknown/non-published states fail toward the shorter lifetime.
export function getImagePreviewSignedUrlTtlSeconds(status) {
  return status === "published"
    ? PUBLISHED_IMAGE_SIGNED_URL_TTL_SECONDS
    : PRIVATE_IMAGE_SIGNED_URL_TTL_SECONDS;
}
