# ミステリーショッパー案件管理アプリ Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Expo (React Native) でミステリーショッパーの案件管理アプリを構築する（案件CRUD、通知、報酬分析、紙吹雪演出）

**Architecture:** 4タブ構成のモバイルアプリ。AsyncStorageでローカルデータ永続化。expo-notificationsでローカルプッシュ通知をスケジュール。react-native-chart-kitで報酬分析グラフ表示。

**Tech Stack:** Expo, React Native, @react-navigation/bottom-tabs, AsyncStorage, date-fns, react-native-chart-kit, react-native-confetti-cannon, lucide-react-native, expo-notifications

---

### Task 1: Expoプロジェクト初期化

**Files:**
- Create: `/home/kogis/mystery-shopper/` (Expo project root)

**Step 1: Expoプロジェクトを作成**

Run:
```bash
cd /home/kogis
npx create-expo-app@latest mystery-shopper --template blank
```

**Step 2: 依存パッケージをインストール**

Run:
```bash
cd /home/kogis/mystery-shopper
npx expo install @react-navigation/native @react-navigation/bottom-tabs react-native-screens react-native-safe-area-context @react-native-async-storage/async-storage expo-notifications react-native-svg
npm install date-fns react-native-chart-kit react-native-confetti-cannon lucide-react-native uuid
```

**Step 3: srcディレクトリ構造を作成**

```bash
mkdir -p src/screens src/utils
```

**Step 4: 動作確認**

Run: `npx expo start`
Expected: Expo開発サーバーが起動し、QRコードが表示される

**Step 5: Commit**

```bash
git init
git add .
git commit -m "chore: init Expo project with dependencies"
```

---

### Task 2: 定数・ユーティリティファイル作成

**Files:**
- Create: `src/constants.js`
- Create: `src/utils/storage.js`

**Step 1: constants.js を作成**

```javascript
// src/constants.js
export const COLORS = {
  primary: '#4F46E5',      // インディゴ
  primaryLight: '#818CF8',
  success: '#10B981',      // グリーン
  danger: '#EF4444',       // レッド
  warning: '#F59E0B',      // アンバー
  background: '#F9FAFB',
  card: '#FFFFFF',
  text: '#111827',
  textSecondary: '#6B7280',
  border: '#E5E7EB',
};

export const STORAGE_KEYS = {
  PROJECTS: 'mystery_shopper_projects',
  SETTINGS: 'mystery_shopper_settings',
};

export const DEFAULT_SETTINGS = {
  notifyTimePrevDay: '20:00',  // 前日通知のデフォルト時刻
  notifyTimeSameDay: '09:00',  // 当日通知のデフォルト時刻
};

export const STATUS_LABELS = {
  active: '進行中',
  completed: '完了',
  cancelled: 'キャンセル',
};
```

**Step 2: storage.js を作成**

```javascript
// src/utils/storage.js
import AsyncStorage from '@react-native-async-storage/async-storage';
import { STORAGE_KEYS, DEFAULT_SETTINGS } from '../constants';

// --- 案件データ ---
export const loadProjects = async () => {
  try {
    const json = await AsyncStorage.getItem(STORAGE_KEYS.PROJECTS);
    return json ? JSON.parse(json) : [];
  } catch (e) {
    console.error('Failed to load projects:', e);
    return [];
  }
};

export const saveProjects = async (projects) => {
  try {
    await AsyncStorage.setItem(STORAGE_KEYS.PROJECTS, JSON.stringify(projects));
  } catch (e) {
    console.error('Failed to save projects:', e);
  }
};

// --- 設定データ ---
export const loadSettings = async () => {
  try {
    const json = await AsyncStorage.getItem(STORAGE_KEYS.SETTINGS);
    return json ? JSON.parse(json) : DEFAULT_SETTINGS;
  } catch (e) {
    console.error('Failed to load settings:', e);
    return DEFAULT_SETTINGS;
  }
};

export const saveSettings = async (settings) => {
  try {
    await AsyncStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
  } catch (e) {
    console.error('Failed to save settings:', e);
  }
};
```

**Step 3: Commit**

```bash
git add src/
git commit -m "feat: add constants and storage utilities"
```

---

### Task 3: 通知ユーティリティ作成

**Files:**
- Create: `src/utils/notifications.js`

**Step 1: notifications.js を作成**

```javascript
// src/utils/notifications.js
import * as Notifications from 'expo-notifications';
import { parseISO, subDays, setHours, setMinutes } from 'date-fns';

// 通知ハンドラー設定
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

// 通知の権限をリクエスト
export const requestPermissions = async () => {
  const { status } = await Notifications.requestPermissionsAsync();
  return status === 'granted';
};

// 時刻文字列 "HH:mm" をパースして Date にセット
const applyTime = (date, timeStr) => {
  const [h, m] = timeStr.split(':').map(Number);
  return setMinutes(setHours(date, h), m);
};

// 1件の通知をスケジュール
const scheduleOne = async (title, body, triggerDate) => {
  const now = new Date();
  if (triggerDate <= now) return null;

  return await Notifications.scheduleNotificationAsync({
    content: { title, body, sound: true },
    trigger: { date: triggerDate },
  });
};

// 案件に関連する全通知をスケジュール
export const scheduleProjectNotifications = async (project, settings) => {
  const ids = [];
  const { notifyTimePrevDay, notifyTimeSameDay } = settings;

  const dateFields = [
    { key: 'startDate', label: '開始日' },
    { key: 'midReportDate', label: '中間報告日' },
    { key: 'endDate', label: '終了日' },
  ];

  for (const { key, label } of dateFields) {
    if (!project[key]) continue;
    const date = parseISO(project[key]);

    // 前日通知
    const prevDay = applyTime(subDays(date, 1), notifyTimePrevDay);
    const id1 = await scheduleOne(
      `明日は${label}です`,
      `「${project.title}」の${label}が明日です`,
      prevDay
    );
    if (id1) ids.push(id1);

    // 当日通知
    const sameDay = applyTime(date, notifyTimeSameDay);
    const id2 = await scheduleOne(
      `本日は${label}です`,
      `「${project.title}」の${label}が本日です`,
      sameDay
    );
    if (id2) ids.push(id2);
  }

  // 解約期限通知（前日22:00固定）
  if (project.cancellationDeadline) {
    const cancelDate = parseISO(project.cancellationDeadline);
    const cancelNotify = setMinutes(setHours(subDays(cancelDate, 1), 22), 0);
    const id3 = await scheduleOne(
      '解約期限が迫っています！',
      `「${project.title}」の${project.cancellationTarget || 'サービス'}の解約期限が明日です！`,
      cancelNotify
    );
    if (id3) ids.push(id3);
  }

  return ids;
};

// 全通知をキャンセル（案件削除/変更時用）
export const cancelAllNotifications = async () => {
  await Notifications.cancelAllScheduledNotificationsAsync();
};

// 全案件の通知を再スケジュール（設定変更時用）
export const rescheduleAllNotifications = async (projects, settings) => {
  await cancelAllNotifications();
  for (const project of projects) {
    if (project.status === 'active') {
      await scheduleProjectNotifications(project, settings);
    }
  }
};
```

**Step 2: Commit**

```bash
git add src/utils/notifications.js
git commit -m "feat: add notification scheduling utilities"
```

---

### Task 4: 一覧画面 (HomeScreen)

**Files:**
- Create: `src/screens/HomeScreen.js`

**Step 1: HomeScreen.js を作成**

完了ボタン → confetti + 報酬ダイアログ、キャンセルボタン、解約警告表示を含む。

**Step 2: Commit**

```bash
git add src/screens/HomeScreen.js
git commit -m "feat: add HomeScreen with project list, completion confetti, and cancellation warnings"
```

---

### Task 5: 新規登録画面 (AddScreen)

**Files:**
- Create: `src/screens/AddScreen.js`

**Step 1: AddScreen.js を作成**

フォーム: 案件名、開始日、中間報告日、終了日、報酬、解約期限日（任意）、解約対象サービス名（任意）。
日付入力は DateTimePicker を使用。登録時に通知を自動スケジュール。

**Step 2: Commit**

```bash
git add src/screens/AddScreen.js
git commit -m "feat: add AddScreen with project registration form"
```

---

### Task 6: 分析画面 (AnalyticsScreen)

**Files:**
- Create: `src/screens/AnalyticsScreen.js`

**Step 1: AnalyticsScreen.js を作成**

完了案件の月別報酬合計を棒グラフで表示。react-native-chart-kit の BarChart を使用。

**Step 2: Commit**

```bash
git add src/screens/AnalyticsScreen.js
git commit -m "feat: add AnalyticsScreen with monthly reward bar chart"
```

---

### Task 7: 設定画面 (SettingsScreen)

**Files:**
- Create: `src/screens/SettingsScreen.js`

**Step 1: SettingsScreen.js を作成**

通知時刻（前日・当日）の設定。変更時に全通知を再スケジュール。

**Step 2: Commit**

```bash
git add src/screens/SettingsScreen.js
git commit -m "feat: add SettingsScreen with notification time configuration"
```

---

### Task 8: App.js（エントリポイント + ナビゲーション）

**Files:**
- Modify: `App.js`

**Step 1: App.js を書き換え**

@react-navigation/bottom-tabs で4タブナビゲーション。
lucide-react-native のアイコンをタブに設定。
起動時に通知権限をリクエスト。

**Step 2: Expo Goで全画面の動作確認**

Run: `npx expo start`
iPhoneのExpo Goで接続して各タブの遷移を確認。

**Step 3: Commit**

```bash
git add App.js
git commit -m "feat: setup bottom tab navigation with all screens"
```

---

### Task 9: 統合テスト・仕上げ

**Step 1: 全機能の手動テスト**

- 案件登録 → 一覧に表示される
- 完了ボタン → confetti + 報酬ダイアログ
- 解約未完了で完了 → 解約確認ダイアログ
- キャンセルボタン → ステータス変更
- 分析画面 → 棒グラフに完了案件が反映
- 設定画面 → 通知時刻の変更が保存される
- アプリ再起動 → データが永続化されている

**Step 2: Final commit**

```bash
git add .
git commit -m "chore: finalize mystery shopper app"
```
