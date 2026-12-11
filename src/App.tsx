import { Navigate, Route, Routes, useNavigate } from "react-router-dom";
import { useState } from "react";
import type { ReactNode } from "react";
import { ChevronRight, ShieldCheck } from "lucide-react";
import { adminApi } from "./api";
import {
  DataPage,
  DashboardPage,
  AdminTeamPage,
  DeviceTrustPage,
  FinanceRequestsPage,
  GiftCardTradesPage,
  KycReviewPage,
  ManagementPage,
  IpBlocklistPage,
  RolesPage,
  ReconciliationPage,
  PricingRulesPage,
  ProviderControlsPage,
  SystemSettingsPage,
  UserManagementPage,
  TransactionsPage,
  SettingsPage,
} from "./AdminPages";

function Logo() {
  return (
    <div className="admin-logo">
      <span>Q</span>
      <b>QoreCards</b>
      <small>ADMIN</small>
    </div>
  );
}

function LoginPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    const form = new FormData(event.currentTarget);
    try {
      const result = await adminApi<any>("/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email: form.get("email"),
          password: form.get("password"),
        }),
      });
      const token =
        result.data?.tokens?.accessToken ||
        result.data?.accessToken ||
        result.data?.token;
      if (!token) {
        throw new Error("The login response did not include an access token.");
      }
      localStorage.setItem("paymint_admin_token", token);
      if (result.data?.admin) {
        localStorage.setItem("paymint_admin", JSON.stringify(result.data.admin));
      }
      navigate("/", { replace: true });
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to sign in.");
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
          <h1>Operations,<br /><em>clearly controlled.</em></h1>
          <p>Manage users, gift cards, services and platform operations.</p>
        </div>
        <div className="login-status"><i /> Authorized administrators only</div>
      </section>
      <section className="login-form-area">
        <form className="login-form" onSubmit={submit}>
          <span>ADMIN PORTAL</span>
          <h2>Welcome back</h2>
          <p>Sign in to continue to QoreCards Admin Portal.</p>
          {error && <div className="login-error" role="alert">{error}</div>}
          <label>
            Email address
            <input name="email" type="email" autoComplete="username" required />
          </label>
          <label>
            Password
            <input name="password" type="password" autoComplete="current-password" required />
          </label>
          <button className="login-button" disabled={loading}>
            {loading ? "Signing in…" : "Sign in securely"}
            <ChevronRight />
          </button>
        </form>
      </section>
    </main>
  );
}

function Protected({ children }: { children: ReactNode }) {
  return localStorage.getItem("paymint_admin_token")
    ? children
    : <Navigate to="/login" replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/" element={<Protected><DashboardPage /></Protected>} />
      <Route path="/users" element={<Protected><UserManagementPage /></Protected>} />
      <Route path="/transactions" element={<Protected><TransactionsPage /></Protected>} />
      <Route path="/giftcards" element={<Protected><GiftCardTradesPage /></Protected>} />
      <Route path="/kyc" element={<Protected><KycReviewPage /></Protected>} />
      <Route path="/manual-deposits" element={<Protected><FinanceRequestsPage kind="deposits" /></Protected>} />
      <Route path="/manual-withdrawals" element={<Protected><FinanceRequestsPage kind="withdrawals" /></Protected>} />
      <Route path="/admins" element={<Protected><AdminTeamPage /></Protected>} />
      <Route path="/roles" element={<Protected><RolesPage /></Protected>} />
      <Route path="/auditlogs" element={<Protected><DataPage title="Audit logs" active="/auditlogs" endpoint="/auditlogs" columns={[
        { label: "Actor", render: (row) => row.adminId?.email || row.admin?.email || row.actor || "—" },
        { label: "Action", key: "action" },
        { label: "Resource", key: "resource" },
        { label: "Status", key: "status" },
        { label: "Date", key: "createdAt" },
      ]} /></Protected>} />
      <Route path="/device-trust" element={<Protected><DeviceTrustPage /></Protected>} />
      <Route path="/blocked-ips" element={<Protected><IpBlocklistPage /></Protected>} />
      <Route path="/trusted-devices" element={<Protected><DataPage title="Trusted devices and IPs" active="/trusted-devices" endpoint="/auth/device-trust/all-trusted-devices" columns={[
        { label: "Admin", render: (row) => row.adminId?.email || row.admin?.email || "—" },
        { label: "Device", render: (row) => row.deviceName || row.deviceId || "—" },
        { label: "IP address", key: "ipAddress" },
        { label: "Last seen", key: "lastSeenAt" },
      ]} /></Protected>} />
      <Route path="/reconciliation" element={<Protected><ReconciliationPage /></Protected>} />
      <Route path="/giftcard-categories" element={<Protected><ManagementPage kind="categories" /></Protected>} />
      <Route path="/giftcard-products" element={<Protected><ManagementPage kind="giftcardProducts" /></Protected>} />
      <Route path="/providers" element={<Protected><ManagementPage kind="providers" /></Protected>} />
      <Route path="/services" element={<Protected><ManagementPage kind="services" /></Protected>} />
      <Route path="/service-types" element={<Protected><ManagementPage kind="serviceTypes" /></Protected>} />
      <Route path="/products" element={<Protected><ManagementPage kind="products" /></Protected>} />
      <Route path="/provider-controls" element={<Protected><ProviderControlsPage /></Protected>} />
      <Route path="/alerts" element={<Protected><ManagementPage kind="alerts" /></Protected>} />
      <Route path="/banners" element={<Protected><ManagementPage kind="banners" /></Protected>} />
      <Route path="/faq-categories" element={<Protected><ManagementPage kind="faqCategories" /></Protected>} />
      <Route path="/faqs" element={<Protected><ManagementPage kind="faqs" /></Protected>} />
      <Route path="/referral-terms" element={<Protected><ManagementPage kind="referralTerms" /></Protected>} />
      <Route path="/service-charges" element={<Protected><ManagementPage kind="serviceCharges" /></Protected>} />
      <Route path="/pricing-rules" element={<Protected><PricingRulesPage /></Protected>} />
      <Route path="/discounts" element={<Protected><ManagementPage kind="discounts" /></Protected>} />
      <Route path="/referral-bonuses" element={<Protected><ManagementPage kind="referralBonuses" /></Protected>} />
      <Route path="/trade-bonuses" element={<Protected><ManagementPage kind="tradeBonuses" /></Protected>} />
      <Route path="/bank-accounts" element={<Protected><ManagementPage kind="systemBanks" /></Protected>} />
      <Route path="/app-versions" element={<Protected><ManagementPage kind="appVersions" /></Protected>} />
      <Route path="/leaderboard-seed" element={<Protected><ManagementPage kind="leaderboardSeeds" /></Protected>} />
      <Route path="/support-contact" element={<Protected><SystemSettingsPage kind="support" /></Protected>} />
      <Route path="/email-banners" element={<Protected><SystemSettingsPage kind="email" /></Protected>} />
      <Route path="/settings" element={<Protected><SettingsPage /></Protected>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
