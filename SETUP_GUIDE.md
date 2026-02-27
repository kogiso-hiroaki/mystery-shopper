# セットアップガイド

## 手順1: Google Cloud サービスアカウント作成

1. https://console.cloud.google.com/ にアクセス
2. 新しいプロジェクトを作成（名前: mystery-shopper）
3. 「APIとサービス」→「ライブラリ」で以下を有効化:
   - Google Sheets API
   - Google Drive API
4. 「APIとサービス」→「認証情報」→「認証情報を作成」→「サービスアカウント」
5. サービスアカウント名: mystery-shopper
6. 作成したサービスアカウントをクリック →「鍵」タブ →「鍵を追加」→「JSON」
7. JSONファイルがダウンロードされる → この中身を後で使います

## 手順2: Google スプレッドシート作成

1. https://docs.google.com/spreadsheets/ で新規スプレッドシートを作成
2. スプレッドシートのURLからIDをコピー:
   - URL例: `https://docs.google.com/spreadsheets/d/xxxxxx/edit`
   - `xxxxxx` の部分がスプレッドシートID
3. スプレッドシートを、手順1で作成したサービスアカウントのメールアドレスと共有
   - メールアドレスは: `mystery-shopper@プロジェクトID.iam.gserviceaccount.com`
   - 権限: 編集者

## 手順3: ローカルで動作確認（任意）

`.streamlit/secrets.toml` を作成:

```toml
spreadsheet_id = "あなたのスプレッドシートID"
gcp_service_account = '{"type":"service_account","project_id":"...","private_key_id":"...","private_key":"-----BEGIN PRIVATE KEY-----\\n...\\n-----END PRIVATE KEY-----\\n","client_email":"...","client_id":"...","auth_uri":"...","token_uri":"...","auth_provider_x509_cert_url":"...","client_x509_cert_url":"..."}'
```

※ JSONの中身を1行にして、シングルクォートで囲む

```bash
pip install -r requirements.txt
streamlit run app.py
```

## 手順4: GitHubにプッシュ

```bash
gh auth login
gh repo create mystery-shopper --public --source=. --remote=origin --push
```

## 手順5: Streamlit Community Cloud にデプロイ

1. https://share.streamlit.io/ にアクセス
2. GitHubアカウントでログイン
3. 「New app」をクリック
4. リポジトリ: あなたのGitHubユーザー名/mystery-shopper
5. ブランチ: master
6. メインファイル: app.py
7. 「Advanced settings」→「Secrets」に以下を入力:

```toml
spreadsheet_id = "あなたのスプレッドシートID"
gcp_service_account = '手順1でダウンロードしたJSONの中身を1行にしたもの'
```

8. 「Deploy!」をクリック
