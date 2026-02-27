# ミステリーショッパー案件管理アプリ 設計書

## 概要
ミステリーショッパー（覆面調査）の案件を管理するモバイルアプリ。
案件の登録・進捗管理・報酬分析・期限通知を一元管理する。

## 技術スタック

| カテゴリ | 選定 |
|----------|------|
| フレームワーク | Expo (React Native) |
| ナビゲーション | @react-navigation/bottom-tabs |
| データ保存 | @react-native-async-storage/async-storage |
| 日付操作 | date-fns |
| グラフ | react-native-chart-kit |
| 紙吹雪演出 | react-native-confetti-cannon |
| アイコン | lucide-react-native |
| 通知 | expo-notifications |

## データ構造

```javascript
{
  id: string,                        // UUID
  title: string,                     // 案件名
  startDate: string,                 // 開始日 (ISO)
  midReportDate: string,             // 中間報告日 (ISO)
  endDate: string,                   // 終了日 (ISO)
  reward: number,                    // 報酬（円）
  status: 'active' | 'completed' | 'cancelled',
  cancellationDeadline: string|null, // 解約期限日 (ISO, 任意)
  cancellationTarget: string|null,   // 解約対象サービス名 (任意)
  cancellationDone: boolean,         // 解約済みフラグ
  createdAt: string,                 // 作成日時 (ISO)
}
```

## 画面構成（4タブ）

### タブ1: 一覧画面 (HomeScreen)
- 進行中(active)案件をリスト表示
- 期限が近い順にソート
- 解約期限3日以内の案件は赤背景で警告
- 各案件に「完了」「キャンセル」ボタン
- 完了ボタン押下時:
  - 解約未完了なら「解約はお済みですか？」確認ダイアログ
  - confetti演出 + 「〇〇円ゲット！」ダイアログ

### タブ2: 新規登録画面 (AddScreen)
- フォーム: 案件名、開始日、中間報告日、終了日、報酬
- 任意フィールド: 解約期限日、解約対象サービス名
- 登録時にローカル通知を自動スケジュール

### タブ3: 分析画面 (AnalyticsScreen)
- react-native-chart-kit で月別報酬合計の棒グラフ
- 完了案件のみ集計

### タブ4: 設定画面 (SettingsScreen)
- 通知時刻の設定（開始日・中間報告日・終了日の通知時刻）
- デフォルト: 前日20:00、当日09:00

## 通知仕様

| 対象 | タイミング | 時刻 |
|------|-----------|------|
| 開始日 | 前日 + 当日 | ユーザー設定（設定画面で変更可能） |
| 中間報告日 | 前日 + 当日 | ユーザー設定（設定画面で変更可能） |
| 終了日 | 前日 + 当日 | ユーザー設定（設定画面で変更可能） |
| 解約期限 | 前日22:00（固定） | 固定 |

## ファイル構成

```
mystery-shopper/
├── App.js
├── src/
│   ├── screens/
│   │   ├── HomeScreen.js
│   │   ├── AddScreen.js
│   │   ├── AnalyticsScreen.js
│   │   └── SettingsScreen.js
│   ├── utils/
│   │   ├── storage.js
│   │   └── notifications.js
│   └── constants.js
├── app.json
└── package.json
```

## 開発環境
- Windows (WSL2) で開発
- iPhone の Expo Go アプリで動作確認
