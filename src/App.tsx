import { Navigate, Route, Routes, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import {
  ArrowLeftRight, BadgeCheck, Bell, ChevronDown, ChevronRight, CircleDollarSign,
  Gift, LayoutDashboard, LogOut, Menu, Search, Settings, ShieldCheck,
  Users, WalletCards, X,
} from "lucide-react";
import { adminApi } from "./api";

function Logo() {
  return <div className="admin-logo"><span>Q</span><b>QoreCards</b><small>ADMIN</small></div>;
}

function LoginPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    const data = Object.fromEntries(new FormData(event.currentTarget).entries());
    try {
      const result = await adminApi<any>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email: data.email, password: data.password }),
      });
      const token = result.data?.tokens?.accessToken || result.data?.accessToken || result.data?.token;
      if (token) localStorage.setItem("paymint_admin_token", token);
      if (result.data?.admin) localStorage.setItem("paymint_admin", JSON.stringify(result.data.admin));
      navigate("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to sign in");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="login-layout">
      <section className="login-panel">
        <Logo />
        <div className="login-copy">
          <div className="secure-mark"><ShieldCheck /></div>
          <h1>Operations,<br/><em>clearly controlled.</em></h1>
          <p>Monitor transactions, manage users and keep the platform running securely.</p>
        </div>
        <div className="login-status"><i></i> All systems operational</div>
      </section>
      <section className="login-form-area">
        <form className="login-form" onSubmit={submit}>
          <span>ADMIN PORTAL</span>
          <h2>Welcome back</h2>
          <p>Sign in to continue to QoreCards Admin Portal.</p>
          {error && <div className="login-error">{error}</div>}
          <label>Email address<input name="email" type="email" placeholder="admin@qorecards.com" required /></label>
          <label>Password<div className="password-wrap"><input name="password" type="password" placeholder="Enter your password" required /><button type="button">Forgot?</button></div></label>
          <button className="login-button" disabled={loading}>{loading ? "Signing in…" : "Sign in securely"}<ChevronRight /></button>
        </form>
      </section>
    </main>
  );
}

const navItems = [
  ["Overview", "/", LayoutDashboard],
  ["Users", "/users", Users],
  ["Transactions", "/transactions", ArrowLeftRight],
  ["Gift cards", "/giftcards", Gift],
  ["KYC review", "/kyc", BadgeCheck],
];

function Sidebar({ active, close }: { active: string; close: () => void }) {
  const navigate = useNavigate();
  return (
    <aside className="admin-sidebar">
      <div className="sidebar-logo"><Logo /><button onClick={close}><X /></button></div>
      <nav>
        <small>WORKSPACE</small>
        {navItems.map(([label, path, Icon]) => (
          <button key={path as string} className={active === path ? "active" : ""} onClick={() => { navigate(path as string); close(); }}>
            <Icon size={18}/><span>{label as string}</span>
          </button>
        ))}
      </nav>
      <div className="sidebar-admin">
        <button><Settings/><span>Settings</span></button>
        <button onClick={() => { localStorage.removeItem("paymint_admin_token"); navigate("/login"); }}><LogOut/><span>Log out</span></button>
      </div>
    </aside>
  );
}

function Shell({ title, active, children }: { title: string; active: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  let admin: any = {};
  try { admin = JSON.parse(localStorage.getItem("paymint_admin") || "{}"); } catch {}
  return (
    <div className="admin-shell">
      {open && <button className="admin-scrim" onClick={() => setOpen(false)} />}
      <div className={open ? "sidebar-wrap open" : "sidebar-wrap"}><Sidebar active={active} close={() => setOpen(false)} /></div>
      <main className="admin-main">
        <header className="admin-header">
          <button className="mobile-menu" onClick={() => setOpen(true)}><Menu /></button>
          <h1>{title}</h1>
          <div className="admin-tools">
            <button className="header-search"><Search/><span>Search</span><kbd>⌘ K</kbd></button>
            <button className="header-bell"><Bell/><i /></button>
            <button className="admin-user"><span>{(admin.firstName?.[0] || "A").toUpperCase()}</span><div><b>{admin.firstName ? `${admin.firstName} ${admin.lastName || ""}` : "Admin User"}</b><small>{admin.adminLevel || "Super admin"}</small></div><ChevronDown /></button>
          </div>
        </header>
        <div className="admin-content">{children}</div>
      </main>
    </div>
  );
}

function StatCard({ label, value, change, icon, tone }: { label: string; value: string; change: string; icon: React.ReactNode; tone: string }) {
  return <article className="stat-card"><div className={`stat-icon ${tone}`}>{icon}</div><div><span>{label}</span><strong>{value}</strong><small>{change}</small></div></article>;
}

function Dashboard() {
  const [stats,setStats]=useState<any>(null);
  useEffect(()=>{adminApi("/dashboard/stats").then(r=>setStats(r.data)).catch(()=>{});},[]);
  const value=(key:string,fallback:string)=>stats?.[key] != null ? String(stats[key]) : fallback;
  return (
    <Shell title="Overview" active="/">
      <div className="page-title"><div><span>MONDAY, 24 NOVEMBER</span><h2>Good morning, Admin</h2></div><button className="primary-action"><CircleDollarSign/> Generate report</button></div>
      <div className="stats-grid">
        <StatCard label="Total volume" value={`₦${value("totalVolume","24.8M")}`} change="+12.5% from last month" icon={<CircleDollarSign/>} tone="lime"/>
        <StatCard label="Active users" value={value("activeUsers","12,480")} change="+8.2% from last month" icon={<Users/>} tone="blue"/>
        <StatCard label="Transactions" value={value("transactions","38,291")} change="+5.7% from last month" icon={<ArrowLeftRight/>} tone="violet"/>
        <StatCard label="Pending reviews" value={value("pendingReviews","164")} change="32 require action" icon={<ShieldCheck/>} tone="amber"/>
      </div>
      <div className="dashboard-grid-admin">
        <section className="admin-panel revenue-panel">
          <div className="panel-title"><div><h3>Revenue overview</h3><p>Monthly processed volume</p></div><button>Last 6 months <ChevronDown/></button></div>
          <div className="chart-wrap"><div className="chart-y"><span>30M</span><span>20M</span><span>10M</span><span>0</span></div><div className="chart"><i style={{height:"38%"}}/><i style={{height:"52%"}}/><i style={{height:"47%"}}/><i style={{height:"68%"}}/><i style={{height:"61%"}}/><i style={{height:"84%"}}/><div className="chart-tooltip">₦24.8M<small>November</small></div></div></div>
          <div className="chart-months"><span>Jun</span><span>Jul</span><span>Aug</span><span>Sep</span><span>Oct</span><span>Nov</span></div>
        </section>
        <section className="admin-panel distribution-panel">
          <div className="panel-title"><div><h3>Transaction mix</h3><p>Current month</p></div><button>•••</button></div>
          <div className="donut"><div><strong>38.2K</strong><span>Total</span></div></div>
          <div className="legend"><p><i className="gift-dot"/>Gift cards<b>48%</b></p><p><i className="wallet-dot"/>Wallet<b>32%</b></p><p><i className="bill-dot"/>Bills<b>20%</b></p></div>
        </section>
      </div>
      <section className="admin-panel activity-panel">
        <div className="panel-title"><div><h3>Recent activity</h3><p>Latest platform transactions</p></div><button>View all <ChevronRight/></button></div>
        <div className="activity-table"><div className="activity-head"><span>Transaction</span><span>User</span><span>Type</span><span>Status</span><span>Amount</span></div>
          {[["TXN-20481","Ada Okafor","Gift card","Completed","₦25,000"],["TXN-20480","Tunde Bello","Wallet","Pending","₦75,500"],["TXN-20479","Mira Cole","Withdrawal","Completed","₦12,500"],["TXN-20478","Sam Ade","Gift card","Review","₦48,200"]].map(row=><div className="activity-row" key={row[0]}>{row.map((v,i)=><span className={i===3?`table-status ${v.toLowerCase()}`:""} key={i}>{i===0?<b>{v}</b>:v}</span>)}</div>)}
        </div>
      </section>
    </Shell>
  );
}

function DataPage({ title, active, endpoint, columns, fallback }: {
  title: string; active: string; endpoint: string; columns: string[]; fallback: (string | React.ReactNode)[][];
}) {
  const [rows,setRows]=useState<any[]>([]);
  useEffect(()=>{adminApi(endpoint).then(r=>{
    const data:any=r.data;
    setRows(Array.isArray(data)?data:Array.isArray(data?.users)?data.users:Array.isArray(data?.transactions)?data.transactions:Array.isArray(data?.items)?data.items:[]);
  }).catch(()=>{});},[endpoint]);
  const displayRows = rows.length ? rows.map((row:any,i:number)=>columns.map((col:string)=>row[col] ?? row[col.toLowerCase()] ?? `—`) as (string|React.ReactNode)[]) : fallback;
  return (
    <Shell title={title} active={active}>
      <div className="page-title"><div><span>MANAGEMENT</span><h2>{title}</h2></div><div className="title-actions"><button className="secondary-action"><Search/> Search</button><button className="primary-action">Add new</button></div></div>
      <section className="admin-panel data-panel">
        <div className="table-toolbar"><b>{title}</b><button>Filter <ChevronDown/></button></div>
        <div className="data-table">
          <div className="data-head" style={{gridTemplateColumns:`repeat(${columns.length}, 1fr)`}}>{columns.map(c=><span key={c}>{c}</span>)}</div>
          {displayRows.map((row,i)=><div className="data-row" style={{gridTemplateColumns:`repeat(${columns.length}, 1fr)`}} key={i}>{row.map((cell,j)=><span key={j}>{cell}</span>)}</div>)}
        </div>
      </section>
    </Shell>
  );
}

function UsersPage() {
  return <DataPage title="Users" active="/users" endpoint="/users" columns={["Name","Email","Status","Joined","Volume"]} fallback={[
    ["Ada Okafor","ada@paymint.com",<span className="table-status completed">Active</span>,"Nov 24, 2026","₦425,000"],
    ["Tunde Bello","tunde@example.com",<span className="table-status pending">Pending</span>,"Nov 23, 2026","₦98,500"],
    ["Mira Cole","mira@example.com",<span className="table-status completed">Active</span>,"Nov 22, 2026","₦210,200"],
    ["Samuel Ade","sam@example.com",<span className="table-status review">Review</span>,"Nov 21, 2026","₦12,800"],
  ]}/>;
}

function TransactionsPage() {
  return <DataPage title="Transactions" active="/transactions" endpoint="/transactions" columns={["Reference","User","Type","Status","Amount"]} fallback={[
    ["TXN-20481","Ada Okafor","Gift card",<span className="table-status completed">Completed</span>,"₦25,000"],
    ["TXN-20480","Tunde Bello","Wallet",<span className="table-status pending">Pending</span>,"₦75,500"],
    ["TXN-20479","Mira Cole","Withdrawal",<span className="table-status completed">Completed</span>,"₦12,500"],
    ["TXN-20478","Sam Ade","Gift card",<span className="table-status review">Review</span>,"₦48,200"],
  ]}/>;
}

function GiftCardsPage() {
  return <DataPage title="Gift cards" active="/giftcards" endpoint="/giftcard-transactions" columns={["Reference","Brand","Category","Status","Value"]} fallback={[
    ["GC-10942","Amazon","Shopping",<span className="table-status completed">Approved</span>,"₦25,000"],
    ["GC-10941","Netflix","Entertainment",<span className="table-status pending">Pending</span>,"₦15,000"],
    ["GC-10940","Apple","Digital",<span className="table-status review">Review</span>,"₦50,000"],
  ]}/>;
}

function KycPage() {
  return <DataPage title="KYC review" active="/kyc" endpoint="/kyc/pending" columns={["Applicant","Tier","Submitted","Status","Documents"]} fallback={[
    ["Ada Okafor","Tier 3","Today, 10:42",<span className="table-status pending">Pending</span>,"3 / 3"],
    ["Tunde Bello","Tier 3","Today, 09:18",<span className="table-status review">Review</span>,"2 / 3"],
    ["Mira Cole","Tier 2","Yesterday",<span className="table-status completed">Verified</span>,"Verified"],
  ]}/>;
}

function Protected({ children }: { children: React.ReactNode }) {
  return localStorage.getItem("paymint_admin_token") ? children : <Navigate to="/login" replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage/>}/>
      <Route path="/" element={<Protected><Dashboard/></Protected>}/>
      <Route path="/users" element={<Protected><UsersPage/></Protected>}/>
      <Route path="/transactions" element={<Protected><TransactionsPage/></Protected>}/>
      <Route path="/giftcards" element={<Protected><GiftCardsPage/></Protected>}/>
      <Route path="/kyc" element={<Protected><KycPage/></Protected>}/>
      <Route path="*" element={<Navigate to="/" replace/>}/>
    </Routes>
  );
}
