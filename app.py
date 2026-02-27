import streamlit as st
import gspread
from google.oauth2.service_account import Credentials
import pandas as pd
import plotly.express as px
from datetime import datetime, date, timedelta
import json

# ─── ページ設定 ───
st.set_page_config(
    page_title="ミステリーショッパー管理",
    page_icon="🕵️",
    layout="wide",
)

# ─── カスタムCSS ───
st.markdown("""
<style>
    .warning-card {
        background: #FEF2F2;
        border-left: 4px solid #EF4444;
        padding: 12px 16px;
        border-radius: 8px;
        margin-bottom: 8px;
    }
    .active-card {
        background: #FFFFFF;
        border-left: 4px solid #4F46E5;
        padding: 12px 16px;
        border-radius: 8px;
        margin-bottom: 8px;
        box-shadow: 0 1px 3px rgba(0,0,0,0.1);
    }
    .stat-card {
        background: #FFFFFF;
        padding: 20px;
        border-radius: 12px;
        text-align: center;
        box-shadow: 0 1px 3px rgba(0,0,0,0.1);
    }
    .big-number {
        font-size: 2em;
        font-weight: bold;
        color: #4F46E5;
    }
    div[data-testid="stForm"] {
        background: #FFFFFF;
        padding: 24px;
        border-radius: 12px;
        box-shadow: 0 1px 3px rgba(0,0,0,0.1);
    }
</style>
""", unsafe_allow_html=True)


# ─── Google Sheets 接続 ───
@st.cache_resource
def get_gspread_client():
    """Google Sheets APIクライアントを取得"""
    scopes = [
        "https://www.googleapis.com/auth/spreadsheets",
        "https://www.googleapis.com/auth/drive",
    ]
    creds_dict = json.loads(st.secrets["gcp_service_account"])
    creds = Credentials.from_service_account_info(creds_dict, scopes=scopes)
    return gspread.authorize(creds)


def get_worksheet():
    """スプレッドシートのワークシートを取得"""
    client = get_gspread_client()
    sheet = client.open_by_key(st.secrets["spreadsheet_id"])
    try:
        ws = sheet.worksheet("projects")
    except gspread.exceptions.WorksheetNotFound:
        ws = sheet.add_worksheet(title="projects", rows=1000, cols=15)
        ws.append_row([
            "id", "user", "title", "startDate", "midReportDate",
            "endDate", "reward", "status", "cancellationDeadline",
            "cancellationTarget", "cancellationDone", "createdAt"
        ])
    return ws


def load_projects(username):
    """指定ユーザーの案件を読み込む"""
    ws = get_worksheet()
    records = ws.get_all_records()
    df = pd.DataFrame(records)
    if df.empty:
        return df
    df = df[df["user"] == username].copy()
    # 型変換
    if not df.empty:
        df["reward"] = pd.to_numeric(df["reward"], errors="coerce").fillna(0).astype(int)
        df["cancellationDone"] = df["cancellationDone"].astype(str).str.lower() == "true"
    return df


def add_project(username, project_data):
    """案件を追加"""
    ws = get_worksheet()
    row = [
        project_data["id"],
        username,
        project_data["title"],
        project_data["startDate"],
        project_data["midReportDate"],
        project_data["endDate"],
        project_data["reward"],
        "active",
        project_data.get("cancellationDeadline", ""),
        project_data.get("cancellationTarget", ""),
        "FALSE",
        datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
    ]
    ws.append_row(row, value_input_option="USER_ENTERED")


def update_project_status(project_id, new_status):
    """案件のステータスを更新"""
    ws = get_worksheet()
    records = ws.get_all_records()
    for i, rec in enumerate(records):
        if str(rec["id"]) == str(project_id):
            row_num = i + 2  # ヘッダー行 + 0-indexed
            ws.update_cell(row_num, 8, new_status)  # status列 = 8番目
            break


def update_cancellation_done(project_id):
    """解約完了フラグを更新"""
    ws = get_worksheet()
    records = ws.get_all_records()
    for i, rec in enumerate(records):
        if str(rec["id"]) == str(project_id):
            row_num = i + 2
            ws.update_cell(row_num, 11, "TRUE")  # cancellationDone列 = 11番目
            break


def show_confetti():
    """紙吹雪アニメーション"""
    st.components.v1.html("""
    <canvas id="confetti-canvas" style="position:fixed;top:0;left:0;width:100%;height:100%;pointer-events:none;z-index:9999;"></canvas>
    <script src="https://cdn.jsdelivr.net/npm/canvas-confetti@1.9.2/dist/confetti.browser.min.js"></script>
    <script>
    var duration = 3000;
    var end = Date.now() + duration;
    (function frame() {
        confetti({ particleCount: 5, angle: 60, spread: 55, origin: { x: 0 } });
        confetti({ particleCount: 5, angle: 120, spread: 55, origin: { x: 1 } });
        if (Date.now() < end) requestAnimationFrame(frame);
    })();
    </script>
    """, height=0)


# ─── サイドバー: ユーザーログイン ───
st.sidebar.title("🕵️ ミステリーショッパー")
st.sidebar.markdown("---")

if "username" not in st.session_state:
    st.session_state.username = ""

username = st.sidebar.text_input(
    "ユーザー名を入力",
    value=st.session_state.username,
    placeholder="例: tanaka",
    help="あなた専用のデータ領域になります",
)

if not username:
    st.title("🕵️ ミステリーショッパー案件管理")
    st.info("👈 サイドバーにユーザー名を入力してログインしてください。")
    st.markdown("""
    ### このアプリでできること
    - 📋 覆面調査案件の登録・管理
    - 🎉 案件完了時のお祝い演出
    - 📊 月別報酬の分析グラフ
    - ⚠️ 解約期限の警告表示
    """)
    st.stop()

st.session_state.username = username
st.sidebar.success(f"✅ {username} でログイン中")


# ─── メイン: タブ構成 ───
tab1, tab2, tab3 = st.tabs(["📋 案件一覧", "➕ 新規登録", "📊 報酬分析"])


# ═══════════════════════════════════
# タブ1: 案件一覧
# ═══════════════════════════════════
with tab1:
    st.header("案件一覧")

    try:
        df = load_projects(username)
    except Exception as e:
        st.error(f"データ読み込みエラー: {e}")
        st.info("Google Sheetsの接続設定を確認してください。")
        st.stop()

    active = df[df["status"] == "active"] if not df.empty else pd.DataFrame()

    if active.empty:
        st.markdown("""
        <div style="text-align:center; padding: 60px 20px; color: #6B7280;">
            <p style="font-size: 3em;">📋</p>
            <p style="font-size: 1.2em; font-weight: bold;">案件がありません</p>
            <p>「新規登録」タブから案件を追加してください</p>
        </div>
        """, unsafe_allow_html=True)
    else:
        # 期限が近い順にソート
        today = date.today()
        active = active.copy()

        def sort_key(row):
            """解約期限 > 終了日の順で近い日付を優先"""
            dates = []
            for col in ["cancellationDeadline", "endDate"]:
                val = str(row[col]).strip()
                if val and val != "":
                    try:
                        d = datetime.strptime(val, "%Y-%m-%d").date()
                        dates.append(d)
                    except ValueError:
                        pass
            return min(dates) if dates else date(9999, 12, 31)

        active = active.iloc[active.apply(sort_key, axis=1).argsort()]

        for idx, row in active.iterrows():
            # 解約期限チェック
            is_cancel_warning = False
            cancel_days_left = None
            if row["cancellationDeadline"] and str(row["cancellationDeadline"]).strip():
                try:
                    cancel_date = datetime.strptime(str(row["cancellationDeadline"]), "%Y-%m-%d").date()
                    cancel_days_left = (cancel_date - today).days
                    if cancel_days_left <= 3 and not row["cancellationDone"]:
                        is_cancel_warning = True
                except ValueError:
                    pass

            # カードスタイル
            card_class = "warning-card" if is_cancel_warning else "active-card"

            with st.container():
                st.markdown(f'<div class="{card_class}">', unsafe_allow_html=True)

                col1, col2 = st.columns([3, 1])

                with col1:
                    st.subheader(row["title"])

                    # 警告バナー
                    if is_cancel_warning:
                        if cancel_days_left < 0:
                            st.error(f"⚠️ 解約期限を過ぎています！（{abs(cancel_days_left)}日超過）")
                        elif cancel_days_left == 0:
                            st.error("⚠️ 解約期限は今日です！")
                        else:
                            st.warning(f"⚠️ 解約期限まであと{cancel_days_left}日（{row['cancellationTarget']}）")

                    # 日程情報
                    dates_md = f"📅 開始: {row['startDate']}　|　中間報告: {row['midReportDate']}　|　終了: {row['endDate']}"
                    st.caption(dates_md)

                    # 報酬
                    st.markdown(f"💰 報酬: **¥{int(row['reward']):,}**")

                    # 解約情報
                    if row["cancellationDeadline"] and str(row["cancellationDeadline"]).strip():
                        cancel_status = "✅ 解約済み" if row["cancellationDone"] else "❌ 未解約"
                        st.caption(f"🔄 解約期限: {row['cancellationDeadline']}（{row['cancellationTarget']}）{cancel_status}")

                with col2:
                    st.write("")  # スペーサー
                    # 完了ボタン
                    if st.button("✅ 完了", key=f"complete_{row['id']}", use_container_width=True):
                        # 解約チェック
                        has_cancel = row["cancellationDeadline"] and str(row["cancellationDeadline"]).strip()
                        if has_cancel and not row["cancellationDone"]:
                            st.session_state[f"confirm_cancel_{row['id']}"] = True
                        else:
                            update_project_status(row["id"], "completed")
                            st.session_state["celebration"] = int(row["reward"])
                            st.rerun()

                    # 解約確認ダイアログ
                    if st.session_state.get(f"confirm_cancel_{row['id']}", False):
                        st.warning(f"⚠️ {row['cancellationTarget']}の解約はお済みですか？")
                        c1, c2 = st.columns(2)
                        with c1:
                            if st.button("解約済み", key=f"cancel_done_{row['id']}"):
                                update_cancellation_done(row["id"])
                                update_project_status(row["id"], "completed")
                                del st.session_state[f"confirm_cancel_{row['id']}"]
                                st.session_state["celebration"] = int(row["reward"])
                                st.rerun()
                        with c2:
                            if st.button("まだ", key=f"cancel_later_{row['id']}"):
                                update_project_status(row["id"], "completed")
                                del st.session_state[f"confirm_cancel_{row['id']}"]
                                st.session_state["celebration"] = int(row["reward"])
                                st.rerun()

                    # キャンセルボタン
                    if st.button("❌ キャンセル", key=f"cancel_{row['id']}", use_container_width=True):
                        st.session_state[f"confirm_project_cancel_{row['id']}"] = True

                    if st.session_state.get(f"confirm_project_cancel_{row['id']}", False):
                        st.warning("本当にキャンセルしますか？")
                        if st.button("はい、キャンセル", key=f"yes_cancel_{row['id']}"):
                            update_project_status(row["id"], "cancelled")
                            del st.session_state[f"confirm_project_cancel_{row['id']}"]
                            st.rerun()

                st.markdown('</div>', unsafe_allow_html=True)
                st.markdown("")  # スペース

    # 祝福演出
    if st.session_state.get("celebration"):
        reward = st.session_state.pop("celebration")
        show_confetti()
        st.balloons()
        st.success(f"🎉 {reward:,}円ゲット！おめでとうございます！")


# ═══════════════════════════════════
# タブ2: 新規登録
# ═══════════════════════════════════
with tab2:
    st.header("新規案件登録")

    with st.form("add_project_form", clear_on_submit=True):
        title = st.text_input("📋 案件名 *", placeholder="例: 〇〇カフェ覆面調査")

        col1, col2, col3 = st.columns(3)
        with col1:
            start_date = st.date_input("📅 開始日 *", value=date.today())
        with col2:
            mid_date = st.date_input("📅 中間報告日 *", value=date.today() + timedelta(days=14))
        with col3:
            end_date = st.date_input("📅 終了日 *", value=date.today() + timedelta(days=30))

        reward = st.number_input("💰 報酬（円）*", min_value=0, step=1000, value=5000)

        st.markdown("---")
        st.subheader("🔄 解約情報（任意）")
        has_cancel = st.checkbox("解約が必要な案件")

        cancel_deadline = None
        cancel_target = ""
        if has_cancel:
            cc1, cc2 = st.columns(2)
            with cc1:
                cancel_deadline = st.date_input("解約期限日", value=date.today() + timedelta(days=30))
            with cc2:
                cancel_target = st.text_input("解約対象サービス", placeholder="例: 〇〇サブスク")

        submitted = st.form_submit_button("📝 登録する", use_container_width=True, type="primary")

        if submitted:
            # バリデーション
            errors = []
            if not title.strip():
                errors.append("案件名を入力してください")
            if start_date > mid_date:
                errors.append("中間報告日は開始日以降にしてください")
            if mid_date > end_date:
                errors.append("終了日は中間報告日以降にしてください")
            if reward <= 0:
                errors.append("報酬を入力してください")
            if has_cancel and not cancel_target.strip():
                errors.append("解約対象サービスを入力してください")

            if errors:
                for err in errors:
                    st.error(f"❌ {err}")
            else:
                project_data = {
                    "id": f"{datetime.now().strftime('%Y%m%d%H%M%S')}_{hash(title) % 10000:04d}",
                    "title": title.strip(),
                    "startDate": start_date.strftime("%Y-%m-%d"),
                    "midReportDate": mid_date.strftime("%Y-%m-%d"),
                    "endDate": end_date.strftime("%Y-%m-%d"),
                    "reward": reward,
                    "cancellationDeadline": cancel_deadline.strftime("%Y-%m-%d") if cancel_deadline else "",
                    "cancellationTarget": cancel_target.strip(),
                }
                try:
                    add_project(username, project_data)
                    st.success("✅ 案件を登録しました！")
                    st.balloons()
                except Exception as e:
                    st.error(f"保存エラー: {e}")


# ═══════════════════════════════════
# タブ3: 報酬分析
# ═══════════════════════════════════
with tab3:
    st.header("報酬分析")

    try:
        df = load_projects(username)
    except Exception as e:
        st.error(f"データ読み込みエラー: {e}")
        st.stop()

    completed = df[df["status"] == "completed"] if not df.empty else pd.DataFrame()

    if completed.empty:
        st.markdown("""
        <div style="text-align:center; padding: 60px 20px; color: #6B7280;">
            <p style="font-size: 3em;">📊</p>
            <p style="font-size: 1.2em; font-weight: bold;">完了した案件がありません</p>
            <p>案件を完了すると、ここに報酬分析が表示されます</p>
        </div>
        """, unsafe_allow_html=True)
    else:
        # 月別報酬集計（過去6ヶ月）
        completed = completed.copy()
        completed["endDateParsed"] = pd.to_datetime(completed["endDate"], errors="coerce")
        completed = completed.dropna(subset=["endDateParsed"])

        today_dt = datetime.now()
        months = []
        for i in range(5, -1, -1):
            m = today_dt - timedelta(days=30 * i)
            months.append(m.strftime("%Y-%m"))

        monthly_data = []
        for m in months:
            year, month_num = m.split("-")
            mask = (completed["endDateParsed"].dt.year == int(year)) & \
                   (completed["endDateParsed"].dt.month == int(month_num))
            total = completed.loc[mask, "reward"].sum()
            monthly_data.append({
                "月": f"{int(month_num)}月",
                "報酬合計": int(total),
            })

        chart_df = pd.DataFrame(monthly_data)

        # 棒グラフ
        fig = px.bar(
            chart_df,
            x="月",
            y="報酬合計",
            text="報酬合計",
            color_discrete_sequence=["#4F46E5"],
        )
        fig.update_traces(
            texttemplate="¥%{text:,.0f}",
            textposition="outside",
        )
        fig.update_layout(
            yaxis_title="報酬（円）",
            xaxis_title="",
            plot_bgcolor="white",
            height=400,
            margin=dict(t=20),
        )
        st.plotly_chart(fig, use_container_width=True)

        # サマリーカード
        st.markdown("---")
        c1, c2, c3 = st.columns(3)

        total_count = len(completed)
        total_reward = int(completed["reward"].sum())
        avg_reward = int(total_reward / total_count) if total_count > 0 else 0

        with c1:
            st.markdown(f"""
            <div class="stat-card">
                <div>📋 完了案件数</div>
                <div class="big-number">{total_count}</div>
                <div>件</div>
            </div>
            """, unsafe_allow_html=True)

        with c2:
            st.markdown(f"""
            <div class="stat-card">
                <div>💰 合計報酬</div>
                <div class="big-number">¥{total_reward:,}</div>
                <div>円</div>
            </div>
            """, unsafe_allow_html=True)

        with c3:
            st.markdown(f"""
            <div class="stat-card">
                <div>📈 平均報酬</div>
                <div class="big-number">¥{avg_reward:,}</div>
                <div>円/件</div>
            </div>
            """, unsafe_allow_html=True)


# ─── フッター ───
st.sidebar.markdown("---")
st.sidebar.caption("🕵️ Mystery Shopper Manager v1.0")
st.sidebar.caption(f"📅 {date.today().strftime('%Y年%m月%d日')}")
