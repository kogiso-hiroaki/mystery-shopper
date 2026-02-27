import streamlit as st
from supabase import create_client
import pandas as pd
import plotly.express as px
from datetime import datetime, date, timedelta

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


# ─── Supabase 接続 ───
@st.cache_resource
def get_supabase():
    """Supabaseクライアントを取得"""
    url = st.secrets["SUPABASE_URL"]
    key = st.secrets["SUPABASE_KEY"]
    return create_client(url, key)


def load_projects(username):
    """指定ユーザーの案件を読み込む"""
    sb = get_supabase()
    res = sb.table("projects").select("*").eq("user_name", username).execute()
    df = pd.DataFrame(res.data) if res.data else pd.DataFrame()
    if not df.empty:
        df["reward"] = pd.to_numeric(df["reward"], errors="coerce").fillna(0).astype(int)
        df["cancellation_done"] = df["cancellation_done"].fillna(False).astype(bool)
    return df


def add_project(username, project_data):
    """案件を追加"""
    sb = get_supabase()
    row = {
        "user_name": username,
        "title": project_data["title"],
        "start_date": project_data["startDate"],
        "mid_report_date": project_data["midReportDate"],
        "end_date": project_data["endDate"],
        "reward": project_data["reward"],
        "status": "active",
        "cancellation_deadline": project_data.get("cancellationDeadline") or None,
        "cancellation_target": project_data.get("cancellationTarget") or None,
        "cancellation_done": False,
    }
    sb.table("projects").insert(row).execute()


def update_project_status(project_id, new_status):
    """案件のステータスを更新"""
    sb = get_supabase()
    sb.table("projects").update({"status": new_status}).eq("id", project_id).execute()


def update_cancellation_done(project_id):
    """解約完了フラグを更新"""
    sb = get_supabase()
    sb.table("projects").update({"cancellation_done": True}).eq("id", project_id).execute()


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
        st.info("Supabaseの接続設定を確認してください。")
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
        today = date.today()
        active = active.copy()

        def sort_key(row):
            """解約期限 > 終了日の順で近い日付を優先"""
            dates = []
            for col in ["cancellation_deadline", "end_date"]:
                val = str(row.get(col, "")).strip()
                if val and val not in ("", "None", "NaT"):
                    try:
                        d = datetime.strptime(val[:10], "%Y-%m-%d").date()
                        dates.append(d)
                    except ValueError:
                        pass
            return min(dates) if dates else date(9999, 12, 31)

        active = active.iloc[active.apply(sort_key, axis=1).argsort()]

        for _, row in active.iterrows():
            pid = row["id"]

            # 解約期限チェック
            is_cancel_warning = False
            cancel_days_left = None
            cancel_dl = str(row.get("cancellation_deadline", "")).strip()
            if cancel_dl and cancel_dl not in ("", "None", "NaT"):
                try:
                    cancel_date = datetime.strptime(cancel_dl[:10], "%Y-%m-%d").date()
                    cancel_days_left = (cancel_date - today).days
                    if cancel_days_left <= 3 and not row.get("cancellation_done", False):
                        is_cancel_warning = True
                except ValueError:
                    pass

            card_class = "warning-card" if is_cancel_warning else "active-card"

            with st.container():
                st.markdown(f'<div class="{card_class}">', unsafe_allow_html=True)
                col1, col2 = st.columns([3, 1])

                with col1:
                    st.subheader(row["title"])

                    if is_cancel_warning:
                        if cancel_days_left < 0:
                            st.error(f"⚠️ 解約期限を過ぎています！（{abs(cancel_days_left)}日超過）")
                        elif cancel_days_left == 0:
                            st.error("⚠️ 解約期限は今日です！")
                        else:
                            st.warning(f"⚠️ 解約期限まであと{cancel_days_left}日（{row.get('cancellation_target', '')}）")

                    st.caption(
                        f"📅 開始: {str(row.get('start_date', ''))[:10]}　|　"
                        f"中間報告: {str(row.get('mid_report_date', ''))[:10]}　|　"
                        f"終了: {str(row.get('end_date', ''))[:10]}"
                    )
                    st.markdown(f"💰 報酬: **¥{int(row['reward']):,}**")

                    if cancel_dl and cancel_dl not in ("", "None", "NaT"):
                        cancel_status = "✅ 解約済み" if row.get("cancellation_done") else "❌ 未解約"
                        st.caption(
                            f"🔄 解約期限: {cancel_dl[:10]}"
                            f"（{row.get('cancellation_target', '')}）{cancel_status}"
                        )

                with col2:
                    st.write("")
                    if st.button("✅ 完了", key=f"complete_{pid}", use_container_width=True):
                        has_cancel = cancel_dl and cancel_dl not in ("", "None", "NaT")
                        if has_cancel and not row.get("cancellation_done", False):
                            st.session_state[f"confirm_cancel_{pid}"] = True
                        else:
                            update_project_status(pid, "completed")
                            st.session_state["celebration"] = int(row["reward"])
                            st.rerun()

                    if st.session_state.get(f"confirm_cancel_{pid}", False):
                        st.warning(f"⚠️ {row.get('cancellation_target', '')}の解約はお済みですか？")
                        c1, c2 = st.columns(2)
                        with c1:
                            if st.button("解約済み", key=f"cancel_done_{pid}"):
                                update_cancellation_done(pid)
                                update_project_status(pid, "completed")
                                del st.session_state[f"confirm_cancel_{pid}"]
                                st.session_state["celebration"] = int(row["reward"])
                                st.rerun()
                        with c2:
                            if st.button("まだ", key=f"cancel_later_{pid}"):
                                update_project_status(pid, "completed")
                                del st.session_state[f"confirm_cancel_{pid}"]
                                st.session_state["celebration"] = int(row["reward"])
                                st.rerun()

                    if st.button("❌ キャンセル", key=f"cancel_{pid}", use_container_width=True):
                        st.session_state[f"confirm_project_cancel_{pid}"] = True

                    if st.session_state.get(f"confirm_project_cancel_{pid}", False):
                        st.warning("本当にキャンセルしますか？")
                        if st.button("はい、キャンセル", key=f"yes_cancel_{pid}"):
                            update_project_status(pid, "cancelled")
                            del st.session_state[f"confirm_project_cancel_{pid}"]
                            st.rerun()

                st.markdown('</div>', unsafe_allow_html=True)
                st.markdown("")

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
                    "title": title.strip(),
                    "startDate": start_date.isoformat(),
                    "midReportDate": mid_date.isoformat(),
                    "endDate": end_date.isoformat(),
                    "reward": reward,
                    "cancellationDeadline": cancel_deadline.isoformat() if cancel_deadline else None,
                    "cancellationTarget": cancel_target.strip() if cancel_target else None,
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
        completed = completed.copy()
        completed["end_date_parsed"] = pd.to_datetime(completed["end_date"], errors="coerce")
        completed = completed.dropna(subset=["end_date_parsed"])

        today_dt = datetime.now()
        months = []
        for i in range(5, -1, -1):
            m = today_dt - timedelta(days=30 * i)
            months.append(m.strftime("%Y-%m"))

        monthly_data = []
        for m in months:
            year, month_num = m.split("-")
            mask = (completed["end_date_parsed"].dt.year == int(year)) & \
                   (completed["end_date_parsed"].dt.month == int(month_num))
            total = completed.loc[mask, "reward"].sum()
            monthly_data.append({"月": f"{int(month_num)}月", "報酬合計": int(total)})

        chart_df = pd.DataFrame(monthly_data)

        fig = px.bar(
            chart_df, x="月", y="報酬合計", text="報酬合計",
            color_discrete_sequence=["#4F46E5"],
        )
        fig.update_traces(texttemplate="¥%{text:,.0f}", textposition="outside")
        fig.update_layout(
            yaxis_title="報酬（円）", xaxis_title="",
            plot_bgcolor="white", height=400, margin=dict(t=20),
        )
        st.plotly_chart(fig, use_container_width=True)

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
