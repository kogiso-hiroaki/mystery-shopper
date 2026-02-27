# セットアップガイド（Supabase版）

## 手順1: Supabaseプロジェクト作成

1. https://supabase.com/ にアクセス
2. 「Start your project」→ GitHubアカウントでサインアップ（無料）
3. 「New project」をクリック
4. プロジェクト名: mystery-shopper
5. データベースパスワード: 任意（メモしておく）
6. Region: Northeast Asia (Tokyo)
7. 「Create new project」をクリック

## 手順2: テーブル作成

1. 左メニュー「SQL Editor」をクリック
2. 以下のSQLをコピー＆ペーストして「Run」:

```sql
CREATE TABLE projects (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_name TEXT NOT NULL,
    title TEXT NOT NULL,
    start_date DATE NOT NULL,
    mid_report_date DATE NOT NULL,
    end_date DATE NOT NULL,
    reward INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'active',
    cancellation_deadline DATE,
    cancellation_target TEXT,
    cancellation_done BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 誰でもアクセスできるようにする（個人ツールなので）
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow all" ON projects FOR ALL USING (true) WITH CHECK (true);
```

## 手順3: APIキーを取得

1. 左メニュー「Project Settings」→「API」
2. 以下の2つをメモ:
   - **Project URL**: `https://xxxxxx.supabase.co`
   - **anon public key**: `eyJhbG...` で始まる長い文字列

## 手順4: Streamlit Cloudにデプロイ

1. https://share.streamlit.io/ にアクセス
2. GitHubアカウントでログイン
3. 「New app」→ リポジトリ: mystery-shopper → ブランチ: master → ファイル: app.py
4. 「Advanced settings」→「Secrets」に以下を入力:

```toml
SUPABASE_URL = "https://xxxxxx.supabase.co"
SUPABASE_KEY = "eyJhbG..."
```

5. 「Deploy!」をクリック

## ローカルテスト（任意）

`.streamlit/secrets.toml` を作成:

```toml
SUPABASE_URL = "https://xxxxxx.supabase.co"
SUPABASE_KEY = "eyJhbG..."
```

```bash
pip install -r requirements.txt
streamlit run app.py
```
