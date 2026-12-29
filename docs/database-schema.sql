-- MedHooks initial PostgreSQL schema.
-- This is a proposed migration. It has not been applied to a database.
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TYPE medhooks_role AS ENUM ('student', 'moderator', 'admin');
CREATE TYPE mnemonic_status AS ENUM ('published', 'removed', 'pending');
CREATE TYPE report_status AS ENUM ('pending', 'dismissed', 'action_taken', 'duplicate');
CREATE TYPE moderator_action_type AS ENUM (
  'report_dismissed',
  'post_removed',
  'post_removed_with_strike',
  'mnemonic_tags_updated',
  'author_warned',
  'author_blocked',
  'author_unblocked',
  'account_suspended',
  'account_reinstated',
  'reporter_notified'
);

CREATE TYPE moderator_notice_type AS ENUM (
  'tag_change',
  'tag_abuse_warning',
  'posting_block',
  'posting_restored'
);

CREATE TYPE notice_delivery_status AS ENUM (
  'not_sent',
  'queued',
  'sent',
  'failed'
);

CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  oidc_issuer text NOT NULL,
  oidc_subject text NOT NULL,
  email text,
  display_name text NOT NULL,
  role medhooks_role NOT NULL DEFAULT 'student',
  suspended_at timestamptz,
  posting_blocked_at timestamptz,
  posting_block_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (oidc_issuer, oidc_subject)
);

CREATE TABLE uploaded_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  storage_key text NOT NULL UNIQUE,
  media_type text NOT NULL CHECK (media_type IN ('image/png', 'image/jpeg', 'image/webp')),
  byte_size integer NOT NULL CHECK (byte_size > 0 AND byte_size <= 5242880),
  sha256_hex char(64) NOT NULL,
  alt_text varchar(240),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE mnemonics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  public_id text NOT NULL UNIQUE,
  author_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  is_anonymous boolean NOT NULL DEFAULT false,
  title varchar(180) NOT NULL,
  hook varchar(600) NOT NULL,
  explanation varchar(1600) NOT NULL,
  automated_language_flag boolean NOT NULL DEFAULT false,
  automated_language_terms text[] NOT NULL DEFAULT '{}',
  search_document tsvector GENERATED ALWAYS AS (
    to_tsvector('english', coalesce(title, '') || ' ' || coalesce(hook, '') || ' ' || coalesce(explanation, ''))
  ) STORED,
  status mnemonic_status NOT NULL DEFAULT 'pending',
  image_asset_id uuid REFERENCES uploaded_assets(id) ON DELETE SET NULL,
  content_license text NOT NULL DEFAULT 'CC-BY-SA-4.0'
    CHECK (content_license = 'CC-BY-SA-4.0'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  published_at timestamptz,
  removed_at timestamptz
);

CREATE INDEX mnemonics_published_created_idx
  ON mnemonics (published_at DESC)
  WHERE status = 'published';

CREATE INDEX mnemonics_search_document_idx
  ON mnemonics USING GIN (search_document);

CREATE TABLE tags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  canonical_key varchar(80) NOT NULL UNIQUE,
  display_label varchar(80) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (canonical_key = lower(canonical_key)),
  CHECK (canonical_key <> '')
);

CREATE TABLE mnemonic_tags (
  mnemonic_id uuid NOT NULL REFERENCES mnemonics(id) ON DELETE CASCADE,
  tag_id uuid NOT NULL REFERENCES tags(id) ON DELETE RESTRICT,
  PRIMARY KEY (mnemonic_id, tag_id)
);

CREATE INDEX mnemonic_tags_tag_idx ON mnemonic_tags (tag_id, mnemonic_id);

CREATE TABLE votes (
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  mnemonic_id uuid NOT NULL REFERENCES mnemonics(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, mnemonic_id)
);

-- Public profile aggregates count published, non-anonymous contributions and
-- their received upvotes. Pending, removed, and anonymous mnemonics do not
-- contribute to public statistics; moderators still retain author_id access.
CREATE VIEW public_user_profile_stats AS
WITH post_upvotes AS (
  SELECT mnemonic_id, count(*)::bigint AS upvote_count
  FROM votes
  GROUP BY mnemonic_id
)
SELECT
  u.id AS user_id,
  u.display_name,
  count(m.id) FILTER (WHERE m.status = 'published' AND NOT m.is_anonymous)::integer AS published_mnemonic_count,
  coalesce(
    sum(coalesce(pu.upvote_count, 0)) FILTER (WHERE m.status = 'published' AND NOT m.is_anonymous),
    0
  )::bigint AS total_upvotes
FROM users u
LEFT JOIN mnemonics m ON m.author_id = u.id
LEFT JOIN post_upvotes pu ON pu.mnemonic_id = m.id
GROUP BY u.id, u.display_name;

CREATE TABLE reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mnemonic_id uuid REFERENCES mnemonics(id) ON DELETE SET NULL,
  submitted_post_reference text NOT NULL,
  reason_code varchar(80) NOT NULL,
  explanation varchar(3000) NOT NULL,
  reporter_name varchar(120) NOT NULL,
  reporter_email varchar(254) NOT NULL,
  reporter_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  good_faith_confirmed boolean NOT NULL CHECK (good_faith_confirmed),
  status report_status NOT NULL DEFAULT 'pending',
  assigned_to uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz
);

CREATE INDEX reports_pending_created_idx
  ON reports (created_at ASC)
  WHERE status = 'pending';

CREATE TABLE strikes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  report_id uuid REFERENCES reports(id) ON DELETE SET NULL,
  issued_by uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  reason text NOT NULL,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX strikes_active_user_idx ON strikes (user_id, created_at)
  WHERE revoked_at IS NULL;

CREATE TABLE moderation_actions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id uuid REFERENCES reports(id) ON DELETE SET NULL,
  mnemonic_id uuid REFERENCES mnemonics(id) ON DELETE SET NULL,
  actor_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  action_type moderator_action_type NOT NULL,
  reason text,
  before_state jsonb,
  after_state jsonb,
  reporter_notification_status text NOT NULL DEFAULT 'not_required'
    CHECK (reporter_notification_status IN ('not_required', 'queued', 'sent', 'failed')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX moderation_actions_created_idx
  ON moderation_actions (created_at DESC);

-- Moderation messages are distinct from copyright strikes. Delivery status
-- must reflect the mail provider's actual result, not an in-app UI action.
CREATE TABLE moderator_notices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  report_id uuid REFERENCES reports(id) ON DELETE SET NULL,
  mnemonic_id uuid REFERENCES mnemonics(id) ON DELETE SET NULL,
  notice_type moderator_notice_type NOT NULL,
  message text NOT NULL,
  delivery_status notice_delivery_status NOT NULL DEFAULT 'not_sent',
  created_by uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  queued_at timestamptz,
  delivered_at timestamptz
);

CREATE INDEX moderator_notices_recipient_created_idx
  ON moderator_notices (recipient_user_id, created_at DESC);

-- Intentionally do not store reporter IP addresses or raw authentication
-- tokens in these tables. Apply retention and access controls at deployment.
-- Enforce audit immutability through database roles/permissions and application
-- design: application roles should INSERT/SELECT, not UPDATE/DELETE.
