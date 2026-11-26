import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, MotionConfig, useReducedMotion } from "framer-motion";
import {
  ArrowDownRight, ArrowRight, BarChart3, Bell, BookOpen,
  CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, CircleHelp,
  Clock3, CloudUpload, Download, FileBarChart2, Filter, LayoutDashboard,
  Leaf, Menu, MoreHorizontal, Plus, Search, Settings2, ShieldCheck,
  Sprout, Trash2, TrendingDown, TrendingUp, Utensils, X,
} from "lucide-react";
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie,
  PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";

const CATEGORY_COLORS = ["#188c61", "#e7ae54", "#809a70", "#e17b58", "#7589ad", "#a58b73", "#b08cc5"];
const CATEGORIES = ["Fruits", "Vegetables", "Rice and Grains", "Dairy Products", "Meat and Fish", "Bakery", "Other"];
const REASONS = ["Spoiled", "Over-prepared", "Plate leftovers", "Expired", "Storage issue", "Other"];
const emptyMetrics = {
  total_waste_kg: 0, today_waste_kg: 0, record_count: 0, most_wasted_category: "—",
  category_distribution: [], daily_trend: [], weekly_trend: [], monthly_trend: [],
  daily_comparison: [], alerts: [], average_daily_kg: 0, weekly_change_percent: null,
};
const todayISO = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};
const formatNumber = (number, digits = 1) => Number(number || 0).toLocaleString(undefined, {
  minimumFractionDigits: digits, maximumFractionDigits: digits,
});
const pageMotion = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.32, ease: "easeOut" } },
  exit: { opacity: 0, y: -6, transition: { duration: 0.18 } },
};

async function request(path, options = {}) {
  const response = await fetch(path, options);
  const contentType = response.headers.get("content-type") || "";
  const result = contentType.includes("application/json") ? await response.json() : null;
  if (!response.ok) throw new Error(result?.message || `Request failed (${response.status}).`);
  return result;
}

function Counter({ value, suffix = "", decimals = 1 }) {
  const [shown, setShown] = useState(0);
  const reduceMotion = useReducedMotion();
  useEffect(() => {
    if (reduceMotion) {
      setShown(Number(value) || 0);
      return undefined;
    }
    let frame;
    const start = performance.now();
    const target = Number(value) || 0;
    const animate = (now) => {
      const progress = Math.min((now - start) / 650, 1);
      setShown(target * (1 - (1 - progress) ** 3));
      if (progress < 1) frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [value, reduceMotion]);
  return <>{formatNumber(shown, decimals)}{suffix}</>;
}

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="chart-tooltip">
      <strong>{label}</strong>
      {payload.map((item) => <span key={item.dataKey}><i style={{ background: item.color || item.fill }} />{item.name || "Waste"} <b>{formatNumber(item.value)} kg</b></span>)}
    </div>
  );
}

function App() {
  const [page, setPage] = useState("welcome");
  const [records, setRecords] = useState([]);
  const [metrics, setMetrics] = useState(emptyMetrics);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState(null);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [editing, setEditing] = useState(null);
  const [summary, setSummary] = useState("");

  const refresh = useCallback(async () => {
    setError("");
    try {
      const [nextRecords, nextMetrics] = await Promise.all([request("/api/records"), request("/api/analytics")]);
      setRecords(nextRecords);
      setMetrics(nextMetrics);
    } catch (problem) {
      setError(problem.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);
  useEffect(() => {
    if (!toast) return undefined;
    const timeout = window.setTimeout(() => setToast(null), 3600);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  const notify = (message, type = "success") => setToast({ message, type });
  const changePage = (nextPage) => {
    setPage(nextPage);
    setMobileMenu(false);
  };
  const saveRecord = async (payload) => {
    const update = Boolean(payload.id);
    const url = update ? `/api/records/${payload.id}` : "/api/records";
    await request(url, {
      method: update ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    await refresh();
    setEditing(null);
    notify(update ? "Entry updated successfully." : "Waste entry saved.");
    if (!update) changePage("records");
  };
  const removeRecord = async (record) => {
    if (!window.confirm(`Delete the ${record.food_name} entry from ${record.date}? This cannot be undone.`)) return;
    try {
      await request(`/api/records/${record.id}`, { method: "DELETE" });
      await refresh();
      notify("Entry deleted.");
    } catch (problem) { notify(problem.message, "error"); }
  };

  const pageTitles = {
    dashboard: ["Your impact, in focus", "Dashboard"],
    records: ["Every entry, thoughtfully tracked", "Food waste records"],
    add: ["Small notes. Meaningful change.", "Log food waste"],
    analytics: ["Patterns worth paying attention to", "Insights & analytics"],
    reports: ["The story behind your numbers", "Reports & exports"],
    settings: ["Make the diary work for you", "Settings"],
  };
  const isAppPage = page !== "welcome";

  return (
    <MotionConfig reducedMotion="user">
    <div className={`app-root ${isAppPage ? "app-mode" : "welcome-mode"}`}>
      {page === "welcome" ? (
        <Landing metrics={metrics} records={records} onStart={() => changePage("dashboard")} onNavigate={changePage} />
      ) : (
        <div className="workspace">
          <aside className={`sidebar ${mobileMenu ? "sidebar-open" : ""}`}>
            <button className="brand-lockup" onClick={() => changePage("welcome")} aria-label="Food Waste Diary home">
              <span className="brand-mark"><Leaf size={21} /></span>
              <span className="brand-name">foodwise<span>DIARY</span></span>
            </button>
            <div className="workspace-label">WORKSPACE</div>
            <nav className="side-nav" aria-label="Main navigation">
              <NavItem icon={LayoutDashboard} label="Overview" active={page === "dashboard"} onClick={() => changePage("dashboard")} />
              <NavItem icon={BookOpen} label="Food diary" active={page === "records"} onClick={() => changePage("records")} count={records.length} />
              <NavItem icon={BarChart3} label="Insights" active={page === "analytics"} onClick={() => changePage("analytics")} />
              <NavItem icon={FileBarChart2} label="Reports" active={page === "reports"} onClick={() => changePage("reports")} />
            </nav>
            <div className="side-spacer" />
            <div className="sidebar-tip">
              <span className="tip-icon"><Sprout size={18} /></span>
              <p>Every thoughtful choice adds up.</p>
              <span className="tip-caption">You’re building a better habit, one entry at a time.</span>
            </div>
            <NavItem icon={Settings2} label="Settings" active={page === "settings"} onClick={() => changePage("settings")} />
            <div className="profile-card">
              <span className="profile-avatar">F</span>
              <span><b>Food diary</b><small>Personal workspace</small></span>
              <MoreHorizontal size={18} className="muted-icon" />
            </div>
          </aside>
          {mobileMenu && <button className="mobile-backdrop" onClick={() => setMobileMenu(false)} aria-label="Close menu" />}
          <main className="main-panel">
            <header className="topbar">
              <div className="topbar-left">
                <button className="icon-button mobile-menu-button" onClick={() => setMobileMenu(!mobileMenu)} aria-label="Toggle navigation"><Menu size={20} /></button>
                <div className="breadcrumbs"><span>Workspace</span><ChevronRight size={14} /><b>{pageTitles[page]?.[1]}</b></div>
              </div>
              <div className="topbar-actions">
                <span className="today-label"><CalendarDays size={15} />{new Date().toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}</span>
                <button className="icon-button notification-button" aria-label={metrics.alerts?.length ? metrics.alerts[0].message : "No new alerts"} onClick={() => notify(metrics.alerts?.[0]?.message || "You’re all caught up — no waste threshold alerts.", metrics.alerts?.length ? "warning" : "success")}><Bell size={18} />{metrics.alerts?.length > 0 && <i />}</button>
                <button className="top-add-button" aria-label="New entry" onClick={() => changePage("add")}><Plus size={16} /><span>New entry</span></button>
              </div>
            </header>
            <AnimatePresence mode="wait">
              <motion.section key={page} className="page-content" variants={pageMotion} initial="initial" animate="animate" exit="exit">
                {error && <div className="error-banner" role="alert"><CircleHelp size={17} />{error}<button onClick={refresh}>Try again</button></div>}
                {loading && page !== "welcome" ? <LoadingState /> : (
                  <>
                    {page === "dashboard" && <Dashboard records={records} metrics={metrics} onNavigate={changePage} onAdd={() => changePage("add")} />}
                    {page === "records" && <Records records={records} onAdd={() => changePage("add")} onEdit={setEditing} onDelete={removeRecord} onImportDone={async (message, type = "success") => { await refresh(); notify(message, type); }} onImportError={(message) => notify(message, "error")} />}
                    {page === "add" && <EntryForm key="new-entry" onSubmit={saveRecord} onCancel={() => changePage("dashboard")} />}
                    {page === "analytics" && <Analytics metrics={metrics} />}
                    {page === "reports" && <Reports summary={summary} onSummary={setSummary} onError={(message) => notify(message, "error")} />}
                    {page === "settings" && <Settings onNotify={notify} onRefresh={refresh} />}
                  </>
                )}
              </motion.section>
            </AnimatePresence>
          </main>
        </div>
      )}
      <AnimatePresence>
        {editing && <EditDialog record={editing} onClose={() => setEditing(null)} onSubmit={saveRecord} />}
        {toast && <motion.div className={`toast toast-${toast.type}`} role="status" initial={{ opacity: 0, y: 20, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 12 }}><span>{toast.type === "success" ? <Check size={17} /> : <CircleHelp size={17} />}</span>{toast.message}<button onClick={() => setToast(null)} aria-label="Dismiss"><X size={15} /></button></motion.div>}
      </AnimatePresence>
    </div>
    </MotionConfig>
  );
}

function NavItem({ icon: Icon, label, active, onClick, count }) {
  return <button className={`nav-item ${active ? "nav-active" : ""}`} onClick={onClick}><Icon size={18} strokeWidth={active ? 2.2 : 1.8} /><span>{label}</span>{count !== undefined && <small>{count}</small>}</button>;
}

function LoadingState() {
  return <div className="loading-state"><span className="loading-orb"><Leaf size={20} /></span><span>Growing your insights…</span></div>;
}

function Landing({ metrics, records, onStart, onNavigate }) {
  const reduceMotion = useReducedMotion();
  const fadeUp = reduceMotion ? {} : { initial: { opacity: 0, y: 22 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, amount: 0.18 }, transition: { duration: 0.62, ease: "easeOut" } };
  return (
    <div className="landing-page">
      <nav className="landing-nav">
        <button className="brand-lockup landing-brand" onClick={onStart}><span className="brand-mark"><Leaf size={21} /></span><span className="brand-name">foodwise<span>DIARY</span></span></button>
        <div className="landing-links"><a href="#how">How it works</a><a href="#why">Our impact</a><button onClick={() => onNavigate("dashboard")}>Dashboard</button></div>
        <button className="landing-nav-cta" onClick={onStart}>Open your diary <ArrowRight size={16} /></button>
      </nav>
      <section className="hero-section">
        <div className="hero-glow" /><div className="hero-leaf hero-leaf-one"><Leaf /></div><div className="hero-leaf hero-leaf-two"><Leaf /></div>
        <div className="hero-copy">
          <motion.div className="eyebrow-pill" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}><span className="pulse-dot" /> FOOD WASTE DIARY <span aria-hidden="true">·</span> A little more mindful</motion.div>
          <motion.h1 initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.12, duration: 0.6 }}>Track waste.<br /><span>Grow change.</span></motion.h1>
          <motion.p className="hero-tagline" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }}>Track Waste. Understand Impact.<br />Build a Greener Future.</motion.p>
          <motion.p className="hero-description" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 }}>A calmer way to notice what gets thrown away. Keep a simple food diary, spot the patterns, and find small changes that make a real difference.</motion.p>
          <motion.div className="hero-actions" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.52 }}><button className="primary-button hero-button" onClick={onStart}>Start your diary <ArrowRight size={17} /></button><span className="no-signup"><ShieldCheck size={15} />Free to use · Your data stays yours</span></motion.div>
          <div className="hero-proof"><div className="proof-avatars"><span>F</span><span>+</span><span><Leaf size={12} /></span></div><span>Better habits begin with noticing.</span></div>
        </div>
        <motion.div className="hero-visual" initial={{ opacity: 0, x: 28, scale: 0.98 }} animate={{ opacity: 1, x: 0, scale: 1 }} transition={{ delay: 0.2, duration: 0.8, ease: "easeOut" }}>
          <div className="visual-orbit orbit-a" /><div className="visual-orbit orbit-b" />
          <div className="preview-card">
            <div className="preview-top"><div><span className="preview-kicker">YOUR LITTLE WINS</span><h3>Waste, with perspective.</h3></div><span className="preview-spark"><Sprout size={20} /></span></div>
            <div className="preview-metric-row"><div><small>Tracked so far</small><strong>{formatNumber(metrics.total_waste_kg)} <i>kg</i></strong></div><span className="preview-trend"><TrendingDown size={14} /> mindful starts here</span></div>
            <div className="preview-chart"><ResponsiveContainer width="100%" height="100%"><AreaChart data={metrics.weekly_trend || []}><defs><linearGradient id="landingFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#52b788" stopOpacity={0.28} /><stop offset="100%" stopColor="#52b788" stopOpacity={0.01} /></linearGradient></defs><Area type="natural" dataKey="waste" stroke="#28865c" strokeWidth={2.5} fill="url(#landingFill)" animationDuration={900} /><XAxis dataKey="label" hide /><YAxis hide /><Tooltip content={<ChartTooltip />} /></AreaChart></ResponsiveContainer></div>
            <div className="preview-footer"><span><span className="preview-dot" />A more thoughtful week</span><button onClick={onStart}>Explore diary <ArrowRight size={14} /></button></div>
          </div>
          <motion.div className="floating-note note-top" animate={reduceMotion ? {} : { y: [0, -6, 0] }} transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}><span><Leaf size={17} /></span><div><b>Awareness is a good start.</b><small>One entry at a time</small></div></motion.div>
          <motion.div className="floating-note note-bottom" animate={reduceMotion ? {} : { y: [0, 5, 0] }} transition={{ duration: 4.8, repeat: Infinity, ease: "easeInOut" }}><span className="note-check"><Check size={16} /></span><div><b>Your diary is growing</b><small>{records.length} moments noticed</small></div></motion.div>
        </motion.div>
        <div className="hero-bottom-note"><span>01</span> A softer footprint starts at home <ArrowDownRight size={15} /></div>
      </section>
      <motion.section className="landing-values section-wrap" {...fadeUp}>
        <div className="section-intro"><span className="section-overline">THE FIRST STEP IS SEEING IT</span><h2>Less guilt. More <em>understanding.</em></h2><p>Food waste can feel like a big problem. Your diary makes it personal, practical, and possible to change.</p></div>
        <div className="value-grid">
          <ValueCard number="01" icon={BookOpen} title="Notice the little things" text="Log what gets wasted in a few thoughtful moments. No judgement, just a clearer picture." />
          <ValueCard number="02" icon={BarChart3} title="Find your patterns" text="See which foods and days add up, with simple visuals that make the story easier to understand." />
          <ValueCard number="03" icon={Sprout} title="Make room for change" text="Use what you learn to plan a little better and celebrate progress that feels real to you." />
        </div>
      </motion.section>
      <section className="landing-how" id="how">
        <div className="how-inner">
          <motion.div className="how-copy" {...fadeUp}><span className="section-overline">A SIMPLE DAILY RITUAL</span><h2>It starts with<br /><em>one honest note.</em></h2><p>There’s no perfect way to begin. Just capture what you notice, and let your own patterns guide the next step.</p><button className="text-button" onClick={onStart}>Make your first entry <ArrowRight size={16} /></button></motion.div>
          <motion.div className="steps-list" {...fadeUp}>
            {[["01", "Write it down", "Add the food, amount, and a reason — in under a minute."], ["02", "Watch it take shape", "Your diary turns everyday entries into a clearer picture."], ["03", "Choose one small shift", "Try a practical change that fits your routine, not someone else’s."]].map(([number, title, text]) => <div className="how-step" key={number}><span className="step-number">{number}</span><div><h3>{title}</h3><p>{text}</p></div><span className="step-line" /></div>)}
          </motion.div>
        </div>
      </section>
      <motion.section className="impact-section" id="why" {...fadeUp}>
        <div className="impact-decoration"><span /><span /><span /></div>
        <div className="impact-content"><span className="impact-icon"><Leaf size={22} /></span><span className="section-overline">SMALL CHOICES, BIGGER PICTURE</span><h2>Awareness is where<br /><em>good things grow.</em></h2><p>When we make food waste visible, we give ourselves the chance to make thoughtful choices — for our homes, our communities, and the world we share.</p><button className="impact-button" onClick={onStart}>Start noticing <ArrowRight size={16} /></button></div>
        <div className="impact-side"><div className="impact-stat"><strong>{formatNumber(metrics.record_count, 0)}</strong><span>moments noticed<br />in your diary</span></div><div className="impact-stat-divider" /><div className="impact-quote">“Progress doesn’t have to be perfect to be meaningful.”<small>— A gentler way forward</small></div></div>
      </motion.section>
      <footer className="landing-footer"><button className="brand-lockup" onClick={onStart}><span className="brand-mark"><Leaf size={20} /></span><span className="brand-name">foodwise<span>DIARY</span></span></button><span>Made for mindful everyday moments.</span><button onClick={onStart}>Open your diary <ArrowRight size={14} /></button></footer>
    </div>
  );
}

function ValueCard({ number, icon: Icon, title, text }) {
  return <motion.article className="value-card" whileHover={{ y: -5, transition: { duration: 0.2 } }}><span className="value-number">{number}</span><span className="value-icon"><Icon size={20} /></span><h3>{title}</h3><p>{text}</p><span className="value-accent" /></motion.article>;
}

function PageHeading({ eyebrow, title, description, action }) {
  return <div className="page-heading"><div><span className="page-eyebrow">{eyebrow}</span><h1>{title}</h1>{description && <p>{description}</p>}</div>{action}</div>;
}

function MetricCard({ label, value, suffix, icon: Icon, accent, hint, decimals = 1, category = false }) {
  return <motion.article className="metric-card" whileHover={{ y: -3, transition: { duration: 0.18 } }}><div className="metric-topline"><span>{label}</span><span className={`metric-icon ${accent}`}><Icon size={18} /></span></div><div className={`metric-number ${category ? "metric-category" : ""}`}>{category ? value : <Counter value={value} suffix={suffix} decimals={decimals} />}</div><div className="metric-foot">{hint}</div></motion.article>;
}

function ChartCard({ title, subtitle, children, className = "" }) {
  return <article className={`panel chart-panel ${className}`}><div className="panel-heading"><div><h3>{title}</h3><p>{subtitle}</p></div><span className="panel-more" aria-hidden="true"><MoreHorizontal size={19} /></span></div>{children}</article>;
}

function Dashboard({ records, metrics, onNavigate, onAdd }) {
  const recent = records.slice(0, 5);
  const category = metrics.category_distribution?.[0];
  return (
    <div className="content-stack">
      <PageHeading eyebrow={`${new Date().toLocaleDateString(undefined, { weekday: "long" }).toUpperCase()}, A FRESH START`} title="A little more mindful." description="Here’s the story your food diary is telling today." action={<button className="primary-button" onClick={onAdd}><Plus size={16} />Log food waste</button>} />
      {metrics.alerts?.length > 0 && <motion.div className={`alert-strip ${metrics.alerts[0].type}`} initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}><span><Sprout size={17} /></span><div><b>A gentle nudge</b><p>{metrics.alerts[0].message}</p></div><button onClick={() => onNavigate("analytics")}>See insights <ArrowRight size={14} /></button></motion.div>}
      <div className="metrics-grid">
        <MetricCard label="Total waste recorded" value={metrics.total_waste_kg} suffix=" kg" icon={Utensils} accent="mint" hint={`${records.length} thoughtful ${records.length === 1 ? "entry" : "entries"} so far`} />
        <MetricCard label="Today’s waste" value={metrics.today_waste_kg} suffix=" kg" icon={CalendarDays} accent="peach" hint={`${formatNumber(metrics.reduction_goal_kg || 1.5)} kg daily reduction goal`} />
        <MetricCard label="Diary entries" value={metrics.record_count} suffix="" decimals={0} icon={BookOpen} accent="lavender" hint="Every entry is a step toward clarity" />
        <MetricCard label="Top category" value={metrics.most_wasted_category} icon={Sprout} accent="yellow" category hint={category ? `${formatNumber(category.waste)} kg · ${category.share}% of total` : "Add an entry to discover patterns"} />
      </div>
      <div className="dashboard-charts">
        <ChartCard title="A week in perspective" subtitle="Waste recorded across recent weeks" className="wide-chart"><div className="chart-area large"><ResponsiveContainer width="100%" height="100%"><AreaChart data={metrics.weekly_trend || []} margin={{ top: 12, right: 12, left: -18, bottom: 0 }}><defs><linearGradient id="weeklyGradient" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#3c9b70" stopOpacity={0.2} /><stop offset="100%" stopColor="#3c9b70" stopOpacity={0} /></linearGradient></defs><CartesianGrid vertical={false} stroke="#edf0eb" /><XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: "#919b91", fontSize: 11 }} dy={9} /><YAxis axisLine={false} tickLine={false} tick={{ fill: "#919b91", fontSize: 11 }} tickFormatter={(value) => `${value}`} /><Tooltip content={<ChartTooltip />} /><Area type="monotone" dataKey="waste" name="Waste" stroke="#27845a" strokeWidth={2.5} fill="url(#weeklyGradient)" activeDot={{ r: 5, strokeWidth: 3, stroke: "#fff" }} animationDuration={850} /></AreaChart></ResponsiveContainer></div><div className="chart-footnote"><span><i className="legend-dot green-dot" />Waste (kg)</span><span>{metrics.weekly_change_percent == null ? <Clock3 size={13} /> : metrics.weekly_change_percent <= 0 ? <TrendingDown size={14} /> : <TrendingUp size={14} />}{metrics.weekly_change_percent == null ? " Building a weekly baseline" : ` ${Math.abs(metrics.weekly_change_percent)}% vs previous week`}</span></div></ChartCard>
        <ChartCard title="Where it adds up" subtitle="Share by food category"><div className="chart-area donut-area"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={metrics.category_distribution || []} dataKey="waste" nameKey="category" innerRadius={62} outerRadius={83} paddingAngle={3} stroke="none" animationDuration={900}>{metrics.category_distribution?.map((row, index) => <Cell key={row.category} fill={CATEGORY_COLORS[index % CATEGORY_COLORS.length]} />)}</Pie><Tooltip content={({ active, payload }) => active && payload?.length ? <div className="chart-tooltip"><strong>{payload[0].name}</strong><span><i style={{ background: payload[0].payload.fill }} />{formatNumber(payload[0].value)} kg</span></div> : null} /></PieChart></ResponsiveContainer><div className="donut-center"><b>{formatNumber(metrics.total_waste_kg)}</b><span>kg total</span></div></div><div className="category-legend">{(metrics.category_distribution || []).slice(0, 4).map((row, index) => <div key={row.category}><span><i style={{ background: CATEGORY_COLORS[index % CATEGORY_COLORS.length] }} />{row.category}</span><b>{formatNumber(row.share, 0)}%</b></div>)}</div></ChartCard>
      </div>
      <div className="dashboard-bottom">
        <section className="panel recent-panel"><div className="panel-heading"><div><h3>Recent moments</h3><p>Your latest diary entries</p></div><button className="text-button small-text-button" onClick={() => onNavigate("records")}>View all <ArrowRight size={14} /></button></div>{recent.length ? <div className="recent-list">{recent.map((record, index) => <div className="recent-row" key={record.id}><span className={`food-avatar food-avatar-${index % 5}`}>{record.food_name.slice(0, 1).toUpperCase()}</span><div className="recent-food"><b>{record.food_name}</b><span>{record.category} · {record.reason}</span></div><div className="recent-amount"><b>{formatNumber(record.waste_kg)} kg</b><span>{new Date(`${record.date}T12:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</span></div></div>)}</div> : <EmptyState title="A fresh page" text="Your food diary is ready when you are." action="Add your first entry" onClick={onAdd} />}</section>
        <section className="panel progress-panel"><div className="panel-heading"><div><h3>A gentle goal</h3><p>Today’s waste vs your daily goal</p></div><span className="goal-badge"><Sprout size={13} /> YOUR PACE</span></div><div className="goal-reading"><strong>{formatNumber(metrics.today_waste_kg)} <small>kg</small></strong><span>of {formatNumber(metrics.reduction_goal_kg || 1.5)} kg</span></div><div className="goal-track"><motion.span initial={{ width: 0 }} animate={{ width: `${Math.min(100, metrics.today_waste_kg / (metrics.reduction_goal_kg || 1.5) * 100)}%` }} transition={{ duration: 0.7 }} /></div><div className="goal-labels"><span>0 kg</span><span>{formatNumber(metrics.reduction_goal_kg || 1.5)} kg daily goal</span></div><div className="goal-encouragement"><span><Leaf size={16} /></span><p>{metrics.today_waste_kg <= (metrics.reduction_goal_kg || 1.5) ? "You’re within your daily goal. Every mindful moment counts." : "A gentle nudge: notice what made today different. Patterns help us learn."}</p></div><button className="text-button" onClick={() => onNavigate("analytics")}>Explore your patterns <ArrowRight size={15} /></button></section>
      </div>
    </div>
  );
}

function EmptyState({ title, text, action, onClick }) {
  return <div className="empty-state"><span><Sprout size={21} /></span><b>{title}</b><p>{text}</p>{action && <button className="text-button" onClick={onClick}>{action} <ArrowRight size={14} /></button>}</div>;
}

function EntryForm({ onSubmit, onCancel, initial = null, compact = false }) {
  const [form, setForm] = useState(initial || { food_name: "", category: "", quantity: "", unit: "kg", date: todayISO(), reason: "", notes: "" });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const setField = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: "" }));
  };
  const submit = async (event) => {
    event.preventDefault();
    const nextErrors = {};
    if (!form.food_name.trim()) nextErrors.food_name = "Add a food name to continue.";
    if (!form.category) nextErrors.category = "Choose a food category.";
    if (!form.quantity || !Number.isFinite(Number(form.quantity)) || Number(form.quantity) <= 0) nextErrors.quantity = "Enter a quantity greater than zero.";
    if (!form.date || form.date > todayISO()) nextErrors.date = "Choose a valid date, up to today.";
    if (!form.reason) nextErrors.reason = "Choose the reason that fits best.";
    if (Object.keys(nextErrors).length) { setErrors(nextErrors); return; }
    setSubmitting(true);
    try { await onSubmit({ ...form, quantity: Number(form.quantity) }); }
    catch (problem) { setErrors(problem.errors || { form: problem.message }); }
    finally { setSubmitting(false); }
  };
  return (
    <div className={`form-layout ${compact ? "compact-form-layout" : ""}`}>
      {!compact && <div className="form-aside"><div className="form-aside-art"><div className="form-art-circle"><Utensils size={29} /></div><span className="art-leaf art-leaf-a"><Leaf size={22} /></span><span className="art-leaf art-leaf-b"><Sprout size={19} /></span></div><span className="page-eyebrow">A MOMENT OF NOTICING</span><h2>Every entry<br />helps you <em>see more.</em></h2><p>A quick, honest note is enough. This is your space to learn, not to judge.</p><div className="form-aside-foot"><ShieldCheck size={16} /> Your records stay on this device.</div></div>}
      <form className="entry-form panel" onSubmit={submit} noValidate>
        {compact && <div className="modal-heading"><div><span className="page-eyebrow">YOUR FOOD DIARY</span><h2>Edit entry</h2></div><button type="button" className="icon-button" onClick={onCancel} aria-label="Close edit form"><X size={19} /></button></div>}
        {!compact && <div className="form-title"><span className="page-eyebrow">ADD TO YOUR DIARY</span><h2>What went to waste?</h2><p>The small details help make your patterns clearer over time.</p></div>}
        {errors.form && <div className="form-error-summary">{errors.form}</div>}
        <div className="field-grid">
          <Field label="Food name" error={errors.food_name} className="field-full"><input autoFocus={!compact} value={form.food_name} onChange={(event) => setField("food_name", event.target.value)} placeholder="e.g. Fresh spinach" maxLength={80} /></Field>
          <Field label="Food category" error={errors.category}><select value={form.category} onChange={(event) => setField("category", event.target.value)}><option value="">Choose category</option>{CATEGORIES.map((category) => <option key={category}>{category}</option>)}</select></Field>
          <Field label="Date" error={errors.date}><input type="date" max={todayISO()} value={form.date} onChange={(event) => setField("date", event.target.value)} /></Field>
          <Field label="Amount" error={errors.quantity}><div className="quantity-input"><input inputMode="decimal" type="number" step="any" min="0.001" value={form.quantity} onChange={(event) => setField("quantity", event.target.value)} placeholder="0.0" /><select aria-label="Quantity unit" value={form.unit} onChange={(event) => setField("unit", event.target.value)}><option value="kg">kg</option><option value="grams">grams</option><option value="portions">portions</option></select></div></Field>
          <Field label="What happened?" error={errors.reason}><select value={form.reason} onChange={(event) => setField("reason", event.target.value)}><option value="">Choose a reason</option>{REASONS.map((reason) => <option key={reason}>{reason}</option>)}</select></Field>
          <Field label="A note for later" error={errors.notes} className="field-full"><textarea rows="3" maxLength={500} value={form.notes || ""} onChange={(event) => setField("notes", event.target.value)} placeholder="Anything you’d like to remember? (optional)" /></Field>
        </div>
        <div className="form-footer"><span><ShieldCheck size={15} />Stored privately on your device</span><div><button type="button" className="secondary-button" onClick={onCancel}>Cancel</button><button type="submit" className="primary-button" disabled={submitting}>{submitting ? <span className="button-spinner" /> : <Check size={16} />}{initial ? "Save changes" : "Save entry"}</button></div></div>
      </form>
    </div>
  );
}

function Field({ label, error, className = "", children }) {
  return <label className={`form-field ${className} ${error ? "field-has-error" : ""}`}><span>{label}</span>{children}{error && <motion.small initial={{ opacity: 0, y: -3 }} animate={{ opacity: 1, y: 0 }} className="field-error">{error}</motion.small>}</label>;
}

function EditDialog({ record, onClose, onSubmit }) {
  const overlayRef = useRef(null);
  const initial = useMemo(() => ({ ...record }), [record]);
  useEffect(() => {
    const handleKey = (event) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);
  return <motion.div className="modal-backdrop" ref={overlayRef} onMouseDown={(event) => { if (event.target === overlayRef.current) onClose(); }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}><motion.div className="edit-modal" initial={{ opacity: 0, y: 14, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 10 }}><EntryForm compact initial={initial} onSubmit={onSubmit} onCancel={onClose} /></motion.div></motion.div>;
}

function Records({ records, onAdd, onEdit, onDelete, onImportDone, onImportError }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [sort, setSort] = useState("newest");
  const [page, setCurrentPage] = useState(1);
  const uploadRef = useRef(null);
  const pageSize = 8;
  const filtered = useMemo(() => {
    const result = records.filter((record) => record.food_name.toLowerCase().includes(query.toLowerCase()) && (!category || record.category === category) && (!dateFilter || record.date === dateFilter));
    return result.sort((a, b) => sort === "newest" ? b.date.localeCompare(a.date) : sort === "oldest" ? a.date.localeCompare(b.date) : sort === "highest" ? b.waste_kg - a.waste_kg : a.food_name.localeCompare(b.food_name));
  }, [records, query, category, dateFilter, sort]);
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const visible = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const upload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const body = new FormData();
      body.append("file", file);
      const result = await request("/api/import", { method: "POST", body });
      if (result.errors.length) {
        const details = result.errors.map((item) => `Row ${item.row}: ${item.errors.join(", ")}`).slice(0, 2).join(" · ");
        await onImportDone(`${result.message} ${details}`, "error");
      } else {
        onImportDone(result.message);
      }
    } catch (problem) { onImportError(problem.message); }
    finally { event.target.value = ""; }
  };
  return (
    <div className="content-stack">
      <PageHeading eyebrow="THE WHOLE PICTURE" title="Your food diary." description={`${records.length} ${records.length === 1 ? "moment" : "moments"} noticed. Each one helps reveal a pattern.`} action={<button className="primary-button" onClick={onAdd}><Plus size={16} />Add an entry</button>} />
      <section className="panel records-panel">
        <div className="records-toolbar"><div className="records-toolbar-title"><div className="records-title-icon"><BookOpen size={17} /></div><div><h3>All entries <span>{filtered.length}</span></h3><p>A growing picture of the food you save or waste.</p></div></div><div className="records-actions"><input ref={uploadRef} type="file" accept=".csv,text/csv" className="visually-hidden" onChange={upload} /><button className="secondary-button import-button" onClick={() => uploadRef.current?.click()}><CloudUpload size={15} />Import CSV</button><button className="secondary-button export-mini" onClick={() => window.location.assign("/api/reports/export/csv")}><Download size={15} /><span>Export</span></button></div></div>
        <div className="filter-bar"><label className="search-field"><Search size={16} /><input placeholder="Search foods…" value={query} onChange={(event) => { setQuery(event.target.value); setCurrentPage(1); }} /><kbd>⌕</kbd></label><label className="select-filter"><Filter size={14} /><select value={category} onChange={(event) => { setCategory(event.target.value); setCurrentPage(1); }}><option value="">All categories</option>{CATEGORIES.map((item) => <option key={item}>{item}</option>)}</select><ChevronDown size={13} /></label><label className="date-filter"><CalendarDays size={14} /><input type="date" aria-label="Filter by date" value={dateFilter} onChange={(event) => { setDateFilter(event.target.value); setCurrentPage(1); }} />{dateFilter && <button onClick={() => setDateFilter("")} aria-label="Clear date filter"><X size={13} /></button>}</label><label className="sort-filter"><select value={sort} onChange={(event) => setSort(event.target.value)}><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="highest">Highest waste</option><option value="name">Name A–Z</option></select><ChevronDown size={13} /></label></div>
        <div className="table-scroll"><table className="records-table"><thead><tr><th>FOOD</th><th>CATEGORY</th><th>DATE</th><th>AMOUNT</th><th>REASON</th><th className="actions-heading">ACTIONS</th></tr></thead><tbody>{visible.map((record) => <tr key={record.id}><td><div className="table-food"><span className="food-avatar">{record.food_name.slice(0, 1).toUpperCase()}</span><span><b>{record.food_name}</b>{record.notes && <small>{record.notes}</small>}</span></div></td><td><span className="category-tag">{record.category}</span></td><td className="table-date">{new Date(`${record.date}T12:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}</td><td><b className="table-amount">{formatNumber(record.waste_kg)} <small>kg</small></b><small className="original-amount">{record.quantity} {record.unit}</small></td><td><span className="reason-text">{record.reason}</span></td><td><div className="row-actions"><button title="Edit entry" aria-label={`Edit ${record.food_name}`} onClick={() => onEdit(record)}><Settings2 size={15} /></button><button title="Delete entry" aria-label={`Delete ${record.food_name}`} onClick={() => onDelete(record)}><Trash2 size={15} /></button></div></td></tr>)}</tbody></table>
          {visible.length === 0 && <EmptyState title={records.length ? "No entries match" : "Your diary is ready"} text={records.length ? "Try a different search or filter." : "Add an entry or import your food diary CSV."} action={records.length ? null : "Add an entry"} onClick={onAdd} />}
        </div>
        <div className="table-footer"><span>Showing <b>{filtered.length ? (currentPage - 1) * pageSize + 1 : 0}–{Math.min(currentPage * pageSize, filtered.length)}</b> of <b>{filtered.length}</b> entries</span><div className="pagination"><button disabled={currentPage === 1} onClick={() => setCurrentPage(currentPage - 1)} aria-label="Previous page"><ChevronLeft size={16} /></button><span>Page <b>{currentPage}</b> of {totalPages}</span><button disabled={currentPage === totalPages} onClick={() => setCurrentPage(currentPage + 1)} aria-label="Next page"><ChevronRight size={16} /></button></div></div>
      </section>
    </div>
  );
}

function Analytics({ metrics }) {
  const trendingDown = metrics.weekly_change_percent != null && metrics.weekly_change_percent <= 0;
  return (
    <div className="content-stack">
      <PageHeading eyebrow="A CLEARER PICTURE" title="Notice the patterns." description="A thoughtful look at what your entries are adding up to." action={<span className={`trend-pill ${metrics.weekly_change_percent == null ? "" : trendingDown ? "trend-good" : "trend-high"}`}>{metrics.weekly_change_percent == null ? <Clock3 size={14} /> : trendingDown ? <TrendingDown size={15} /> : <TrendingUp size={15} />}{metrics.weekly_change_percent == null ? "Building a baseline" : `${Math.abs(metrics.weekly_change_percent)}% week over week`}</span>} />
      <div className="insight-metrics"><MetricCard label="Total recorded" value={metrics.total_waste_kg} suffix=" kg" icon={Utensils} accent="mint" hint="Across all diary entries" /><MetricCard label="Average / active day" value={metrics.average_daily_kg} suffix=" kg" icon={CalendarDays} accent="peach" hint="Days with at least one entry" /><MetricCard label="Leading category" value={metrics.most_wasted_category} icon={Sprout} accent="yellow" category hint={`${formatNumber(metrics.most_wasted_category_kg)} kg recorded`} /></div>
      <div className="dashboard-charts analytics-chart-grid">
        <ChartCard title="Daily rhythm" subtitle="A closer look at the last 30 days" className="wide-chart"><div className="chart-area analytics-area"><ResponsiveContainer width="100%" height="100%"><AreaChart data={metrics.daily_trend || []} margin={{ top: 12, right: 14, left: -18, bottom: 0 }}><defs><linearGradient id="dailyGradient" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#3c9b70" stopOpacity={0.19} /><stop offset="100%" stopColor="#3c9b70" stopOpacity={0.01} /></linearGradient></defs><CartesianGrid vertical={false} stroke="#edf0eb" /><XAxis dataKey="label" interval={4} axisLine={false} tickLine={false} tick={{ fill: "#919b91", fontSize: 10 }} dy={8} /><YAxis axisLine={false} tickLine={false} tick={{ fill: "#919b91", fontSize: 11 }} /><Tooltip content={<ChartTooltip />} /><Area type="monotone" dataKey="waste" name="Waste" stroke="#27845a" strokeWidth={2.2} fill="url(#dailyGradient)" animationDuration={850} /></AreaChart></ResponsiveContainer></div></ChartCard>
        <ChartCard title="Category comparison" subtitle="Recorded kilograms by category"><div className="chart-area analytics-bar"><ResponsiveContainer width="100%" height="100%"><BarChart data={metrics.category_distribution || []} layout="vertical" margin={{ top: 0, right: 18, left: 10, bottom: 0 }}><CartesianGrid horizontal={false} stroke="#edf0eb" /><XAxis type="number" axisLine={false} tickLine={false} tick={{ fill: "#919b91", fontSize: 10 }} /><YAxis type="category" dataKey="category" width={95} axisLine={false} tickLine={false} tick={{ fill: "#69766a", fontSize: 10 }} /><Tooltip content={<ChartTooltip />} /><Bar dataKey="waste" name="Waste" radius={[0, 5, 5, 0]} barSize={15} animationDuration={750}>{metrics.category_distribution?.map((item, index) => <Cell key={item.category} fill={CATEGORY_COLORS[index % CATEGORY_COLORS.length]} />)}</Bar></BarChart></ResponsiveContainer></div></ChartCard>
        <ChartCard title="Monthly perspective" subtitle="A steady view across recent months"><div className="chart-area monthly-area"><ResponsiveContainer width="100%" height="100%"><BarChart data={metrics.monthly_trend || []} margin={{ top: 12, right: 10, left: -18, bottom: 0 }}><CartesianGrid vertical={false} stroke="#edf0eb" /><XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: "#919b91", fontSize: 11 }} dy={8} /><YAxis axisLine={false} tickLine={false} tick={{ fill: "#919b91", fontSize: 11 }} /><Tooltip content={<ChartTooltip />} /><Bar dataKey="waste" name="Waste" fill="#68a681" radius={[5, 5, 0, 0]} barSize={32} animationDuration={800} /></BarChart></ResponsiveContainer></div></ChartCard>
        <ChartCard title="Day-to-day comparison" subtitle="Today, yesterday, and a gentle goal"><div className="chart-area monthly-area"><ResponsiveContainer width="100%" height="100%"><BarChart data={metrics.daily_comparison || []} margin={{ top: 12, right: 12, left: -18, bottom: 0 }}><CartesianGrid vertical={false} stroke="#edf0eb" /><XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: "#919b91", fontSize: 10 }} dy={8} /><YAxis axisLine={false} tickLine={false} tick={{ fill: "#919b91", fontSize: 11 }} /><Tooltip content={<ChartTooltip />} /><Bar dataKey="waste" name="Waste" radius={[5, 5, 0, 0]} barSize={34} animationDuration={700}>{metrics.daily_comparison?.map((item, index) => <Cell key={item.label} fill={index === 2 ? "#d9e6d9" : index === 1 ? "#27845a" : "#91b59e"} />)}</Bar></BarChart></ResponsiveContainer></div></ChartCard>
      </div>
      <div className="insight-note"><span><Leaf size={17} /></span><div><b>A note on your numbers</b><p>Portions are estimated at 150 g each so different units can be compared on the same chart. A lower weekly total can be a useful signal — not a measure of perfection.</p></div></div>
    </div>
  );
}

function Reports({ summary, onSummary, onError }) {
  const [generating, setGenerating] = useState(false);
  const createSummary = async () => {
    setGenerating(true);
    try {
      const result = await request("/api/reports/summary");
      onSummary(result.markdown);
    } catch (problem) { onError(problem.message); }
    finally { setGenerating(false); }
  };
  const download = (kind) => { window.location.assign(`/api/reports/export/${kind}`); };
  return (
    <div className="content-stack">
      <PageHeading eyebrow="YOUR DIARY, IN CONTEXT" title="Share the bigger picture." description="Generate a concise summary or take your entries with you." />
      <section className="report-hero panel"><div className="report-hero-art"><div className="report-art-circle"><FileBarChart2 size={30} /></div><span className="report-art-leaf"><Leaf size={21} /></span><span className="report-art-dot" /></div><div className="report-hero-copy"><span className="page-eyebrow">A THOUGHTFUL RECAP</span><h2>Make the numbers<br />a little more <em>human.</em></h2><p>Your executive summary brings totals, category patterns, and recent trends together in a report that’s easy to share.</p><button className="primary-button" onClick={createSummary} disabled={generating}>{generating ? <span className="button-spinner" /> : <Sprout size={16} />}{generating ? "Gathering your insights…" : "Generate executive summary"}</button></div><div className="report-feature-list"><div><span><Check size={14} /></span>Totals & active-day average</div><div><span><Check size={14} /></span>Category distribution</div><div><span><Check size={14} /></span>Date-wise trends</div><div><span><Check size={14} /></span>Practical observations</div></div></section>
      <div className="export-heading"><div><span className="page-eyebrow">TAKE YOUR DATA WITH YOU</span><h2>Choose an export.</h2></div><span>Your records are always yours.</span></div>
      <div className="export-grid">
        <ExportCard icon={BookOpen} title="CSV spreadsheet" description="Every entry, ready for a spreadsheet or your own analysis." format="CSV · .csv" color="mint" onClick={() => download("csv")} />
        <ExportCard icon={FileBarChart2} title="Executive summary" description="A readable Markdown report with totals and observations." format="MARKDOWN · .md" color="lavender" onClick={() => download("markdown")} />
        <ExportCard icon={Clock3} title="Plain-text audit log" description="A chronological record of your diary entries and amounts." format="TEXT · .txt" color="peach" onClick={() => download("audit")} />
        <ExportCard icon={BarChart3} title="Category chart" description="A simple, presentation-ready picture of category totals." format="IMAGE · .png" color="yellow" onClick={() => download("chart")} />
      </div>
      {summary && <section className="panel summary-preview"><div className="panel-heading"><div><h3>Your executive summary</h3><p>Generated just now from saved diary entries.</p></div><button className="secondary-button" onClick={() => download("markdown")}><Download size={15} />Download .md</button></div><pre>{summary}</pre></section>}
    </div>
  );
}

function ExportCard({ icon: Icon, title, description, format, color, onClick }) {
  return <motion.button className="export-card panel" onClick={onClick} whileHover={{ y: -3 }}><span className={`export-icon ${color}`}><Icon size={19} /></span><span className="export-card-body"><b>{title}</b><small>{description}</small><i>{format}</i></span><span className="export-arrow"><Download size={16} /></span></motion.button>;
}

function Settings({ onNotify, onRefresh }) {
  const [working, setWorking] = useState(false);
  const action = async (kind) => {
    const prompt = kind === "clear-samples"
      ? "Remove all sample entries? Your own entries will be kept. This cannot be undone."
      : "Restore the original sample diary? This replaces all current entries. This cannot be undone.";
    if (!window.confirm(prompt)) return;
    setWorking(true);
    try {
      const result = await request(`/api/settings/${kind}`, { method: "POST" });
      await onRefresh();
      onNotify(kind === "clear-samples" ? `Removed ${result.removed} sample entries. Your records remain safe.` : `Sample diary restored with ${result.restored} entries.`);
    } catch (problem) { onNotify(problem.message, "error"); }
    finally { setWorking(false); }
  };
  const exportAll = () => window.location.assign("/api/reports/export/csv");
  return (
    <div className="content-stack">
      <PageHeading eyebrow="YOUR SPACE, YOUR WAY" title="Thoughtfully yours." description="A few details about how Food Waste Diary works and keeps your data." />
      <div className="settings-layout">
        <section className="panel settings-panel"><div className="settings-section-head"><span className="settings-section-icon"><Sprout size={17} /></span><div><h3>About your diary</h3><p>Simple tools for a more mindful kitchen.</p></div></div><div className="settings-list"><SettingsRow label="Application" value="Food Waste Diary" /><SettingsRow label="Version" value="1.0.0 · Campus Catalyst #68" /><SettingsRow label="Your daily goal" value="1.5 kg · Gentle guide, not a rule" /><SettingsRow label="Category estimate" value="Portions counted as 150 g each" /></div></section>
        <section className="panel settings-panel"><div className="settings-section-head"><span className="settings-section-icon lavender-settings"><ShieldCheck size={17} /></span><div><h3>Your data & privacy</h3><p>Your diary lives locally on this computer.</p></div></div><div className="privacy-callout"><span><ShieldCheck size={18} /></span><p><b>Private by design</b>Your records are saved to local JSON and CSV files by the Python backend. No account or external data service is used.</p></div><div className="settings-list"><SettingsRow label="Storage" value="Local JSON + CSV" /><SettingsRow label="Automatic saving" value="On · after each change" /></div><button className="secondary-button full-button" onClick={exportAll}><Download size={15} />Download a copy of all records</button></section>
        <section className="panel settings-panel settings-danger"><div className="settings-section-head"><span className="settings-section-icon peach-settings"><Settings2 size={17} /></span><div><h3>Diary management</h3><p>Manage your sample and saved entries.</p></div></div><div className="management-row"><div><b>Clear sample entries</b><p>Remove demo entries while keeping anything you recorded yourself.</p></div><button className="secondary-button danger-outline" onClick={() => action("clear-samples")} disabled={working}><Trash2 size={14} />Clear samples</button></div><div className="management-row"><div><b>Reset the diary</b><p>Replace all entries with the original sample diary for a fresh demo.</p></div><button className="secondary-button danger-outline" onClick={() => action("reset")} disabled={working}><Settings2 size={14} />Reset diary</button></div></section>
      </div>
    </div>
  );
}

function SettingsRow({ label, value }) {
  return <div className="settings-row"><span>{label}</span><b>{value}</b></div>;
}

export default App;
