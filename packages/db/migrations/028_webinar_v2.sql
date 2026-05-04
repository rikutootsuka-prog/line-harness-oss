-- 028_webinar_v2.sql
-- エバーグリーンウェビナー機能 v2 の再実装
-- 関連: BAA事業サポートスキル/baa/initiatives/2026-05-04-evergreen-webinar-rebuild.md
-- 4テーブル: webinar_config(KV) / webinar_registrations / webinar_view_logs / webinar_surveys
--
-- 旧実装(2026-04-10)は /tmp/ ビルドのまま消失したため、本migrationでゼロから再構築する。

-- =============================================================================
-- webinar_config: KV形式の設定（タイトル・動画URL・CTA文言・OG画像等）
-- 管理画面で動的変更可能。ハードコード回避。
-- =============================================================================
CREATE TABLE IF NOT EXISTS webinar_config (
  key        TEXT PRIMARY KEY,
  value      TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%f', 'now', '+9 hours'))
);

-- 初期キー（管理画面で後から値を設定する前提・空文字でも動作する）
INSERT OR IGNORE INTO webinar_config (key, value) VALUES
  ('title',                  'エバーグリーンウェビナー'),
  ('description',            '工務店経営者向けClaude活用セミナー（無料・30分）'),
  ('video_url',              ''),
  ('video_duration_seconds', '1800'),
  ('main_cta_label',         '30分の無料AI活用相談を予約する'),
  ('main_cta_url',           ''),
  ('sub_cta_label',          'BAA詳細資料をダウンロード'),
  ('sub_cta_url',            ''),
  ('og_image_url',           ''),
  ('og_title',               ''),
  ('og_description',         ''),
  ('demo_mode',              'false');

-- =============================================================================
-- webinar_registrations: 登録者
-- friend_id は LINE 経由で登録した場合のみ紐付け（広告→LP→登録は friend_id NULL もあり得る）
-- =============================================================================
CREATE TABLE IF NOT EXISTS webinar_registrations (
  id            TEXT PRIMARY KEY,
  friend_id     TEXT,
  email         TEXT NOT NULL,
  name          TEXT NOT NULL,
  company       TEXT,
  scheduled_at  TEXT NOT NULL,
  status        TEXT NOT NULL DEFAULT 'registered'
                  CHECK (status IN ('registered','watched','no_show','cancelled')),
  ref           TEXT,
  user_agent    TEXT,
  ip_hash       TEXT,
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%f', 'now', '+9 hours')),
  updated_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%f', 'now', '+9 hours'))
);

CREATE INDEX IF NOT EXISTS idx_webinar_registrations_email        ON webinar_registrations(email);
CREATE INDEX IF NOT EXISTS idx_webinar_registrations_friend_id    ON webinar_registrations(friend_id);
CREATE INDEX IF NOT EXISTS idx_webinar_registrations_scheduled_at ON webinar_registrations(scheduled_at);
CREATE INDEX IF NOT EXISTS idx_webinar_registrations_status       ON webinar_registrations(status);
CREATE INDEX IF NOT EXISTS idx_webinar_registrations_ref          ON webinar_registrations(ref);

-- =============================================================================
-- webinar_view_logs: 視聴ログ（5分粒度の進捗記録）
-- 1 registration : 1 view_log（5分毎にUPDATEする方式）
-- =============================================================================
CREATE TABLE IF NOT EXISTS webinar_view_logs (
  id                    TEXT PRIMARY KEY,
  registration_id       TEXT NOT NULL UNIQUE,
  watched_seconds       INTEGER NOT NULL DEFAULT 0,
  last_position_seconds INTEGER NOT NULL DEFAULT 0,
  is_completed          INTEGER NOT NULL DEFAULT 0,
  started_at            TEXT,
  completed_at          TEXT,
  created_at            TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%f', 'now', '+9 hours')),
  updated_at            TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%f', 'now', '+9 hours')),
  FOREIGN KEY (registration_id) REFERENCES webinar_registrations(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_webinar_view_logs_registration_id ON webinar_view_logs(registration_id);
CREATE INDEX IF NOT EXISTS idx_webinar_view_logs_completed       ON webinar_view_logs(is_completed);

-- =============================================================================
-- webinar_surveys: アンケート回答
-- =============================================================================
CREATE TABLE IF NOT EXISTS webinar_surveys (
  id              TEXT PRIMARY KEY,
  registration_id TEXT NOT NULL UNIQUE,
  interest_level  INTEGER CHECK (interest_level IS NULL OR interest_level BETWEEN 1 AND 5),
  comment         TEXT,
  cta_clicked     TEXT CHECK (cta_clicked IS NULL OR cta_clicked IN ('main','sub','none')),
  created_at      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%f', 'now', '+9 hours')),
  FOREIGN KEY (registration_id) REFERENCES webinar_registrations(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_webinar_surveys_registration_id ON webinar_surveys(registration_id);
CREATE INDEX IF NOT EXISTS idx_webinar_surveys_interest_level  ON webinar_surveys(interest_level);
