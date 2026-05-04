# SPRINT-LOG

LINE Harness の開発スプリント記録。新機能・大規模変更ごとに節を作って記録する。

---

## エバーグリーンウェビナー v2 再実装（2026-05-04 起動）

### 背景
2026-04-10に旧実装をリリースしたが、`/tmp/line-harness-oss` でビルドしてリポジトリにpushしないまま消失。本リポジトリにゼロから再構築する。

要件定義: `BAA事業サポートスキル（共有）/baa/initiatives/2026-05-04-evergreen-webinar-rebuild.md`

### Sprint W1（2026-05-04 〜 5/11）— 完了基準: 箱（スキーマ・API・UI骨格）

#### 完了済み（2026-05-04）

- [x] `feat/webinar-v2` ブランチを `main` から作成
- [x] mainの未コミット変更（reports刷新作業中）を `git stash` で退避
- [x] migration `028_webinar_v2.sql` 作成（4テーブル: webinar_config / webinar_registrations / webinar_view_logs / webinar_surveys）
- [x] 共有型定義 `packages/shared/src/types.ts` に webinar 型を追加
  - `WebinarRegistrationStatus`, `WebinarCtaClicked`
  - `WebinarConfigEntry`, `WebinarPublicConfig`
  - `WebinarRegistration`, `WebinarViewLog`, `WebinarSurvey`
  - `WebinarRegisterInput`, `WebinarStats`
- [x] APIルート `apps/worker/src/routes/webinar.ts` 実装
  - 公開: `POST /api/webinar/public/register`, `GET /api/webinar/public/registrations/:id`, `GET /api/webinar/public/config`, `POST /api/webinar/public/view-progress`, `POST /api/webinar/public/survey`
  - 管理: `GET /api/webinar/registrations`, `GET /api/webinar/registrations/:id`, `PATCH/DELETE /api/webinar/registrations/:id`, `GET /api/webinar/config`, `PATCH /api/webinar/config`, `GET /api/webinar/stats`
- [x] `apps/worker/src/index.ts` に webinar ルートを登録
- [x] `apps/worker/src/middleware/auth.ts` に `/api/webinar/public/` の認証スキップを追加
- [x] 公開UI 4ページ作成（`/w/...` プレフィックス・サイドバーなし）
  - `/w/register/page.tsx` 登録フォーム
  - `/w/[id]/countdown/page.tsx` カウントダウン（自動視聴遷移）
  - `/w/[id]/watch/page.tsx` 視聴ページ（YouTube埋込・30秒毎進捗送信・demo_mode 60倍速）
  - `/w/[id]/survey/page.tsx` アンケCTA（興味度1-5・コメント・メイン/サブCTA）
- [x] `apps/web/src/components/app-shell.tsx` に `/w/*` のサイドバースキップ追加
- [x] 管理画面 `apps/web/src/app/webinar/page.tsx` 作成（タブ3つ: 概要KPI / 設定KV / 登録者一覧）
- [x] `apps/web/src/components/layout/sidebar.tsx` 「配信」セクションに「ウェビナー」追加
- [x] `apps/web/src/lib/api.ts` に `api.webinar.*` クライアント追加

#### 残（W1内・近日中）

- [ ] ローカルビルド確認（worker型チェック・webビルド）
- [ ] 初回コミット & `feat/webinar-v2` を `origin` に push
- [ ] D1 ローカルへの migration 028 適用テスト
- [ ] 本番D1への migration 028 適用（dry-run確認後）

### Sprint W2（5/12 〜 5/18）— 動作確認・統合

- [ ] `wrangler deploy` で本番デプロイ・動作確認（curl & ブラウザ）
- [ ] 動画選定済み → 管理画面から `video_url` 等の config を投入（ユーザー実施）
- [ ] LINE Harness のステップ配信シナリオに「視聴URL案内」ステップを追加（任意）
- [ ] OGP対応（meta タグの埋込）
- [ ] レート制限（IP単位の連続登録ブロック）

### Sprint W3（5/19 〜 5/25）— 視聴体験のリッチ化

- [ ] YouTube 以外の埋込対応（Vimeo・直リンクmp4等）
- [ ] 視聴中の離脱防止モーダル
- [ ] LINE 共有ボタン
- [ ] スマホ全画面再生時のUX改善

### Sprint W4（5/26 〜 6/1）— 自動化・運用

- [ ] no_show 自動検知 cron（開始時刻+30分視聴ログなしで状態更新）
- [ ] 視聴完了時にLINE Harness のタグ「ウェビナー視聴完了」を自動付与（friend_id 紐付け時のみ）
- [ ] 興味度4以上のリードを Slack DM へ即時通知
- [ ] アンケCTA 集計の管理画面ダッシュボード強化

### Sprint W5（6/2 〜 6/8）— LP・広告連携

- [ ] LP最終化（広告から `/w/register?ref=meta_xxx` で着地）
- [ ] META広告クリエイティブ準備
- [ ] tracked_links との統合
- [ ] E2E動作確認・本番リリース判定

### Phase 2（6月中旬以降）

- 視聴ログ詳細（5分粒度のドロップオフ可視化）
- カレンダー連携（登録時 Google カレンダー招待）
- 自動セグメント（興味度→タグ自動付与）→ BAA営業ナーチャ統合

---

## 運用ルール（再消失防止）

1. `/tmp/` での開発禁止。必ず `~/dev/line-harness-oss/` 内で作業し、1日の終わりに最低1回commit
2. 大物機能は `feat/xxx` ブランチを切り、機能完成時に main へ fast-forward マージ（PRなしでOK・1人運用）
3. デプロイ前に必ず `git status` で未コミット差分なしを確認
4. SPRINT-LOG.md は機能ごとに節を作って記録する
