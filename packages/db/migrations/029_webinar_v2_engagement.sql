-- 029_webinar_v2_engagement.sql
-- ★1 チャット風演出 + ★2 タイミング連動CTA + ★3 48時間限定カウンター
-- + ★4 信頼性ブロック + ★5 事前資料DL/LINE登録 のための拡張
-- 関連: BAA事業サポートスキル/baa/initiatives/2026-05-04-evergreen-webinar-rebuild.md
--
-- 既存 webinar_config の updated_at は NOT NULL かつ DEFAULT 値が引き継がれていないため、
-- INSERT 時に updated_at を明示する。

-- =============================================================================
-- webinar_chat_messages: 視聴ページのチャット風演出のための事前仕込みコメント
-- 動画開始からの timestamp_sec 秒で表示する。
-- =============================================================================
CREATE TABLE IF NOT EXISTS webinar_chat_messages (
  id            TEXT PRIMARY KEY,
  timestamp_sec INTEGER NOT NULL,
  name          TEXT NOT NULL,
  comment       TEXT NOT NULL,
  is_active     INTEGER NOT NULL DEFAULT 1,
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%f', 'now', '+9 hours')),
  updated_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%f', 'now', '+9 hours'))
);

CREATE INDEX IF NOT EXISTS idx_webinar_chat_timestamp ON webinar_chat_messages(timestamp_sec);
CREATE INDEX IF NOT EXISTS idx_webinar_chat_active    ON webinar_chat_messages(is_active);

-- =============================================================================
-- 新 webinar_config キー（INSERT OR IGNORE で既存値を保護）
--
-- 注意: 既存テーブルは updated_at に DEFAULT が無いため、INSERT 時に明示。
-- =============================================================================
INSERT OR IGNORE INTO webinar_config (key, value, updated_at) VALUES
  -- ★2 タイミング連動 inline CTA
  ('inline_cta_at_seconds',     '1500', strftime('%Y-%m-%dT%H:%M:%f', 'now', '+9 hours')),
  ('inline_cta_label',          '個別相談を予約する', strftime('%Y-%m-%dT%H:%M:%f', 'now', '+9 hours')),
  ('inline_cta_url',            '', strftime('%Y-%m-%dT%H:%M:%f', 'now', '+9 hours')),

  -- ★3 視聴後X時間限定オファー
  ('cta_window_hours',          '48', strftime('%Y-%m-%dT%H:%M:%f', 'now', '+9 hours')),
  ('cta_window_offer',          '視聴後48時間以内のご予約で初回コンサル無料', strftime('%Y-%m-%dT%H:%M:%f', 'now', '+9 hours')),

  -- ★4 信頼性ブロック（社会的証明統計）
  ('social_proof_stat_1_label', '導入工務店',  strftime('%Y-%m-%dT%H:%M:%f', 'now', '+9 hours')),
  ('social_proof_stat_1_value', '60社+',       strftime('%Y-%m-%dT%H:%M:%f', 'now', '+9 hours')),
  ('social_proof_stat_2_label', '満足度',      strftime('%Y-%m-%dT%H:%M:%f', 'now', '+9 hours')),
  ('social_proof_stat_2_value', '93%',         strftime('%Y-%m-%dT%H:%M:%f', 'now', '+9 hours')),
  ('social_proof_stat_3_label', '受講者数',    strftime('%Y-%m-%dT%H:%M:%f', 'now', '+9 hours')),
  ('social_proof_stat_3_value', '500+',        strftime('%Y-%m-%dT%H:%M:%f', 'now', '+9 hours')),

  -- ★4 顧客の声（最大2件・空文字なら非表示）
  ('testimonial_1_quote',       '', strftime('%Y-%m-%dT%H:%M:%f', 'now', '+9 hours')),
  ('testimonial_1_author',      '', strftime('%Y-%m-%dT%H:%M:%f', 'now', '+9 hours')),
  ('testimonial_2_quote',       '', strftime('%Y-%m-%dT%H:%M:%f', 'now', '+9 hours')),
  ('testimonial_2_author',      '', strftime('%Y-%m-%dT%H:%M:%f', 'now', '+9 hours')),

  -- ★5 カウントダウン中の事前資料
  ('prep_resource_label',       '事前資料：AI活用の3ステップ', strftime('%Y-%m-%dT%H:%M:%f', 'now', '+9 hours')),
  ('prep_resource_url',         '', strftime('%Y-%m-%dT%H:%M:%f', 'now', '+9 hours')),

  -- ★5 LINE 友だち追加
  ('line_friend_label',         '公式LINEで最新情報を受け取る', strftime('%Y-%m-%dT%H:%M:%f', 'now', '+9 hours')),
  ('line_friend_url',           '', strftime('%Y-%m-%dT%H:%M:%f', 'now', '+9 hours'));
