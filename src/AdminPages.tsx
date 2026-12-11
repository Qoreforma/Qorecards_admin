import { useEffect, useMemo, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { RefreshCw, Search, UserRound, Wallet } from "lucide-react";
import { adminApi, referenceApi } from "./api";
import { AdminPageTitle, AdminShell } from "./AdminShell";

type RecordValue = Record<string, any>;

interface PageResult {
  rows: RecordValue[];
  total: number;
  totalPages: number;
}

interface Column {
  label: string;
  key?: string;
  render?: (row: RecordValue) => ReactNode;
}

function extractRows(data: unknown): RecordValue[] {
  if (Array.isArray(data)) return data as RecordValue[];
  if (!data || typeof data !== "object") return [];

  const record = data as RecordValue;
  for (const key of [
    "data",
    "items",
    "users",
    "transactions",
    "requests",
    "deposits",
    "withdrawals",
    "services",
    "providers",
    "products",
    "categories",
    "alerts",
    "banners",
    "faqs",
    "faqCategories",
    "referralTerms",
    "discounts",
    "bonuses",
    "serviceCharges",
    "bankAccounts",
    "appVersions",
    "admins",
    "roles",
    "logs",
    "blockedIps",
    "trustedDevices",
    "ips",
    "seedEntries",
    "walletTransactions",
    "serviceTransactions",
    "failedTransactions",
    "pendingTransactions",
  ]) {
    if (Array.isArray(record[key])) return record[key] as RecordValue[];
  }
  return [];
}

function getEntityId(value: unknown): string {
  if (typeof value === "string" || typeof value === "number") return String(value);
  if (!value || typeof value !== "object") return "";
  const record = value as RecordValue;
  return String(record._id || record.id || "");
}

function getPath(record: RecordValue, path: string): unknown {
  return path.split(".").reduce<unknown>((current, key) => {
    if (!current || typeof current !== "object") return undefined;
    return (current as RecordValue)[key];
  }, record);
}

function displayValue(value: unknown): ReactNode {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Active" : "Inactive";
  if (typeof value === "number") return value.toLocaleString();
  if (typeof value === "string") {
    const date = new Date(value);
    if (/^\d{4}-\d{2}-\d{2}T/.test(value) && !Number.isNaN(date.getTime())) {
      return date.toLocaleString();
    }
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => {
      if (typeof item === "string") return item;
      if (!item || typeof item !== "object") return String(item);
      const record = item as RecordValue;
      return record.name || record.code || getEntityId(record);
    }).filter(Boolean).join(", ") || "—";
  }
  if (typeof value === "object") {
    const record = value as RecordValue;
    return record.name || record.code || record.email || getEntityId(record) || "—";
  }
  return String(value);
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "The request failed.";
}

function getPageResult(data: unknown, pagination: RecordValue | undefined, requestedPage: number): PageResult {
  const rows = extractRows(data);
  const nestedPagination =
    pagination ||
    (data && typeof data === "object"
      ? (data as RecordValue).pagination
      : undefined);
  const total = Number(nestedPagination?.total ?? rows.length);
  const totalPages = Number(
    nestedPagination?.totalPages ??
      Math.max(1, Math.ceil(total / Number(nestedPagination?.limit || 20))),
  );
  return { rows, total, totalPages: Number.isFinite(totalPages) ? totalPages : requestedPage };
}

function formatCurrency(value: unknown): string {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return "—";
  return `₦${amount.toLocaleString("en-NG", { maximumFractionDigits: 2 })}`;
}

function formatCount(value: unknown): string {
  const count = Number(value);
  return Number.isFinite(count) ? count.toLocaleString() : "—";
}

function countNounForTitle(title: string): string {
  const normalized = title.toLowerCase();
  if (normalized.includes("categor")) return "categories";
  if (normalized.includes("product")) return "products";
  if (normalized.includes("provider")) return "providers";
  if (normalized.includes("transaction")) return "transactions";
  if (normalized.includes("deposit")) return "deposits";
  if (normalized.includes("withdrawal")) return "withdrawals";
  if (normalized.includes("user")) return "users";
  if (normalized.includes("role")) return "roles";
  if (normalized.includes("service")) return "services";
  if (normalized.includes("faq")) return "FAQs";
  if (normalized.includes("account")) return "accounts";
  if (normalized.includes("alert")) return "alerts";
  if (normalized.includes("banner")) return "banners";
  if (normalized.includes("bonus")) return "bonuses";
  if (normalized.includes("discount")) return "discounts";
  if (normalized.includes("version")) return "versions";
  return "results";
}

function descriptionForTitle(title: string): string {
  const normalized = title.toLowerCase();
  if (normalized.includes("categor")) {
    return "Organise gift-card brands and the products and countries available for each.";
  }
  if (normalized.includes("gift-card product") || normalized.includes("gift card product")) {
    return "Manage card variants, country coverage, rates, and sales availability.";
  }
  if (normalized.includes("provider control") || normalized.includes("provider status")) {
    return "Monitor provider availability, service-type decisions, and catalog syncs.";
  }
  if (normalized.includes("transaction")) {
    return "Review platform activity and narrow results by type, status, provider, or date.";
  }
  if (normalized.includes("audit")) {
    return "Review administrator actions and changes made across the platform.";
  }
  return `Review and manage ${title.toLowerCase()} across the platform.`;
}

function emptyMessageForTitle(title: string): string {
  const normalized = title.toLowerCase();
  if (normalized.includes("transaction")) {
    return "No transactions found for these filters.";
  }
  return `No ${countNounForTitle(title)} found.`;
}

function singularLabelForTitle(title: string): string {
  const labels: Record<string, string> = {
    "gift card categories": "category",
    "gift card products": "product",
    "providers": "provider",
    "services": "service",
    "service types": "service type",
    "service products": "service product",
    "leaderboard seeds": "leaderboard seed",
    "alerts": "alert",
    "banners": "banner",
    "faq categories": "FAQ category",
    "faqs": "FAQ",
    "referral terms": "referral term",
    "service charges": "service charge",
    "discounts": "discount",
    "referral bonuses": "referral bonus",
    "trade bonuses": "trade bonus",
    "system bank accounts": "bank account",
    "app versions": "app version",
  };
  return labels[title.toLowerCase()] || "item";
}

function TableSkeleton({ columns, rows = 5 }: { columns: number; rows?: number }) {
  return (
    <div
      className="table-skeleton"
      role="status"
      aria-label="Loading table data"
      style={{ gridTemplateColumns: `repeat(${Math.max(columns, 1)}, minmax(72px, 1fr))` }}
    >
      {Array.from({ length: rows * Math.max(columns, 1) }, (_, index) => (
        <span className="table-skeleton-cell" key={index} />
      ))}
    </div>
  );
}

function StatCard({
  label,
  value,
  note,
  icon,
}: {
  label: string;
  value: string;
  note: string;
  icon: ReactNode;
}) {
  return (
    <article className="stat-card">
      <div className="stat-icon lime">{icon}</div>
      <div>
        <span>{label}</span>
        <strong>{value}</strong>
        <small>{note}</small>
      </div>
    </article>
  );
}

export function DashboardPage() {
  const [stats, setStats] = useState<RecordValue | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    adminApi<RecordValue>("/dashboard/stats")
      .then((response) => {
        if (active) setStats(response.data || null);
      })
      .catch((requestError: unknown) => {
        if (active) setError(errorMessage(requestError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refreshKey]);

  const wallet = stats?.wallet_transaction?.all?.total;
  const walletBalance = stats?.wallet_balance;
  const giftcardBuy = stats?.giftcard_transaction?.buy?.total;
  const giftcardSell = stats?.giftcard_transaction?.sell?.total;
  const giftcardCount = Number(giftcardBuy?.count || 0) + Number(giftcardSell?.count || 0);
  const giftcardAmount = Number(giftcardBuy?.amount || 0) + Number(giftcardSell?.amount || 0);
  const pendingGiftcards =
    Number(stats?.giftcard_transaction?.buy?.pending?.count || 0) +
    Number(stats?.giftcard_transaction?.sell?.pending?.count || 0);
  const statusRows = [
    { label: "Pending", wallet: wallet?.pending, buy: stats?.giftcard_transaction?.buy?.pending, sell: stats?.giftcard_transaction?.sell?.pending },
    { label: "Successful / approved", wallet: wallet?.successful, buy: stats?.giftcard_transaction?.buy?.approved, sell: stats?.giftcard_transaction?.sell?.approved },
    { label: "Failed / declined", wallet: wallet?.failed, buy: stats?.giftcard_transaction?.buy?.failed || stats?.giftcard_transaction?.buy?.declined, sell: stats?.giftcard_transaction?.sell?.failed || stats?.giftcard_transaction?.sell?.declined },
  ];

  return (
    <AdminShell title="Overview" active="/">
      <AdminPageTitle
        eyebrow={new Date().toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
        title="Live platform overview"
        description="Monitor wallet activity, gift-card trading, and service performance."
        action={
          <button
            className="secondary-action"
            onClick={() => setRefreshKey((key) => key + 1)}
            disabled={loading}
          >
            <RefreshCw size={15} /> Refresh
          </button>
        }
      />
      {error && <div className="notice error-notice" role="alert">{error}</div>}
      {loading && <div className="notice">Loading dashboard data…</div>}
      {!loading && !error && stats && (
        <>
          <div className="stats-grid">
            <StatCard
              label="Active users"
              value={formatCount(stats.users?.active)}
              note={`${formatCount(stats.users?.total)} total users`}
              icon={<UserRound />}
            />
            <StatCard
              label="Wallet balance"
              value={formatCurrency(walletBalance?.amount)}
              note={`${formatCount(walletBalance?.users)} funded wallets`}
              icon={<Wallet />}
            />
            <StatCard
              label="Wallet transactions"
              value={formatCount(wallet?.count)}
              note={`${formatCurrency(wallet?.amount)} total amount`}
              icon={<RefreshCw />}
            />
            <StatCard
              label="Gift card trades"
              value={formatCount(giftcardCount)}
              note={`${formatCurrency(giftcardAmount)} total amount`}
              icon={<UserRound />}
            />
            <StatCard
              label="Gift card reviews pending"
              value={formatCount(pendingGiftcards)}
              note="Buy and sell transactions"
              icon={<RefreshCw />}
            />
          </div>
          <section className="admin-panel activity-panel">
            <div className="panel-title">
              <div>
                <h3>Transaction status summary</h3>
                <p>Counts and amounts returned by the dashboard API</p>
              </div>
            </div>
            <div className="table-scroll">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Status</th>
                    <th>Wallet count</th>
                    <th>Wallet amount</th>
                    <th>Gift card buy count</th>
                    <th>Gift card sell count</th>
                  </tr>
                </thead>
                <tbody>
                  {statusRows.map((row) => (
                    <tr key={row.label}>
                      <td>{row.label}</td>
                      <td>{formatCount(row.wallet?.count)}</td>
                      <td>{formatCurrency(row.wallet?.amount)}</td>
                      <td>
                        {formatCount(
                          Number(row.buy?.count || 0) +
                            (row.label === "Failed / declined"
                              ? Number(stats.giftcard_transaction?.buy?.declined?.count || 0)
                              : 0),
                        )}
                      </td>
                      <td>
                        {formatCount(
                          Number(row.sell?.count || 0) +
                            (row.label === "Failed / declined"
                              ? Number(stats.giftcard_transaction?.sell?.declined?.count || 0)
                              : 0),
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <p className="data-footnote">
            A zero means the backend reported no matching records for the selected period; this page does not substitute sample figures.
          </p>
        </>
      )}
      {!loading && !error && !stats && (
        <div className="notice">The dashboard API returned no data.</div>
      )}
    </AdminShell>
  );
}

type TransactionView = "all" | "wallet" | "services" | "withdrawals" | "failed" | "pending" | "manualDeposits" | "manualWithdrawals";

export function TransactionsPage() {
  const [view, setView] = useState<TransactionView>("all");
  const [providers, setProviders] = useState<RecordValue[]>([]);
  const [providerLoadError, setProviderLoadError] = useState("");
  const [filters, setFilters] = useState({
    type: "",
    status: "",
    provider: "",
    period: "7d",
    startDate: "",
    endDate: "",
    minAmount: "",
    maxAmount: "",
  });
  const [appliedFilters, setAppliedFilters] = useState(filters);
  const invalidAmountRange =
    filters.minAmount !== "" &&
    filters.maxAmount !== "" &&
    Number(filters.minAmount) > Number(filters.maxAmount);

  useEffect(() => {
    let active = true;
    adminApi<unknown>("/providers?page=1&limit=100")
      .then((response) => {
        if (active) setProviders(extractRows(response.data));
      })
      .catch((requestError: unknown) => {
        if (active) setProviderLoadError(errorMessage(requestError));
      });
    return () => {
      active = false;
    };
  }, []);

  const views: Record<TransactionView, { label: string; endpoint: string }> = {
    all: { label: "All transactions", endpoint: "/transactions" },
    wallet: { label: "Wallet transactions", endpoint: "/transactions/wallet" },
    services: { label: "Service transactions", endpoint: "/transactions/services" },
    withdrawals: { label: "Withdrawal requests", endpoint: "/withdrawals" },
    failed: { label: "Failed transactions", endpoint: "/transactions/failed" },
    pending: { label: "Pending transactions", endpoint: "/transactions/pending" },
    manualDeposits: { label: "Manual deposit requests", endpoint: "/manual-deposits" },
    manualWithdrawals: { label: "Manual withdrawal requests", endpoint: "/manual-withdrawals" },
  };
  const queryParams: Record<string, string> = {};
  const isGeneralList = view === "all";
  if (isGeneralList) {
    if (appliedFilters.type) queryParams.type = appliedFilters.type;
    if (appliedFilters.status) queryParams.status = appliedFilters.status;
    if (appliedFilters.provider) queryParams.provider = appliedFilters.provider;
    if (appliedFilters.minAmount) queryParams.minAmount = appliedFilters.minAmount;
    if (appliedFilters.maxAmount) queryParams.maxAmount = appliedFilters.maxAmount;
    if (appliedFilters.period === "custom") {
      if (appliedFilters.startDate && appliedFilters.endDate) {
        queryParams.period = "custom";
        queryParams.startDate = new Date(appliedFilters.startDate).toISOString();
        queryParams.endDate = new Date(`${appliedFilters.endDate}T23:59:59`).toISOString();
      }
    } else if (appliedFilters.period) {
      queryParams.period = appliedFilters.period;
    }
  }
  if ((view === "manualDeposits" || view === "manualWithdrawals") && appliedFilters.status) {
    queryParams.status = appliedFilters.status;
  }

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAppliedFilters(filters);
  }

  function clearFilters() {
    const cleared = { type: "", status: "", provider: "", period: "", startDate: "", endDate: "", minAmount: "", maxAmount: "" };
    setFilters(cleared);
    setAppliedFilters(cleared);
  }

  return (
    <DataPage
      title={views[view].label}
      active="/transactions"
      endpoint={views[view].endpoint}
      queryParams={queryParams}
      headerAction={() => (
        <div className="transaction-controls">
          <label><span>Transaction view</span><select aria-label="Transaction view" value={view} onChange={(event) => {
            setView(event.target.value as TransactionView);
            setFilters((current) => ({ ...current, status: "" }));
            setAppliedFilters((current) => ({ ...current, status: "" }));
          }}>
            {Object.entries(views).map(([key, item]) => <option value={key} key={key}>{item.label}</option>)}
          </select></label>
        </div>
      )}
      toolbarContent={view === "manualDeposits" || view === "manualWithdrawals" ? (
        <div className="transaction-filter-bar">
          <label><span>Status</span><select value={filters.status} onChange={(event) => {
            const next = { ...filters, status: event.target.value };
            setFilters(next);
            setAppliedFilters(next);
          }}>
            <option value="">All statuses</option>
            {(view === "manualDeposits"
              ? ["pending", "approved", "declined"]
              : ["pending", "approved", "rejected"]
            ).map((status) => <option value={status} key={status}>{status}</option>)}
          </select></label>
        </div>
      ) : view === "all" ? (
        <form className="transaction-filter-bar" onSubmit={applyFilters}>
          <label><span>Activity type</span><select value={filters.type} onChange={(event) => setFilters((current) => ({ ...current, type: event.target.value }))}>
            <option value="">All transaction types</option>
            {[
              ["deposit", "Deposits"],
              ["withdrawal", "Withdrawals"],
              ["wallet_transfer", "Wallet transfers"],
              ["wallet_credit", "Wallet credits"],
              ["wallet_debit", "Wallet debits"],
              ["service_charge", "Service charges"],
              ["system_revenue", "System revenue"],
              ["cashback", "Cashback"],
              ["withdrawal_stamp_duty", "Withdrawal stamp duty"],
              ["airtime", "Airtime"],
              ["airtime_epin", "Airtime ePIN"],
              ["data", "Data"],
              ["data_epin", "Data ePIN"],
              ["cable_tv", "Cable TV"],
              ["electricity", "Electricity"],
              ["education", "Education"],
              ["betting", "Betting"],
              ["internationalairtime", "International airtime"],
              ["internationaldata", "International data"],
              ["airtime_cash", "Airtime cash"],
              ["flight", "Flight"],
              ["hotel", "Hotel"],
              ["giftcard", "Gift-card transactions"],
              ["gift_card_sale", "Gift-card sale"],
              ["gift_card_purchase", "Gift-card purchase"],
              ["crypto", "Crypto"],
              ["crypto_sale", "Crypto sale"],
              ["crypto_purchase", "Crypto purchase"],
              ["flight_booking", "Flight booking"],
              ["referral_commission", "Referral commission"],
              ["smm", "Social media services"],
              ["refund", "Refunds"],
            ].map(([value, label]) => <option value={value} key={value}>{label}</option>)}
          </select></label>
          <label><span>Status</span><select value={filters.status} onChange={(event) => setFilters((current) => ({ ...current, status: event.target.value }))}>
            <option value="">All statuses</option>
            {["pending", "processing", "success", "failed", "reversed"].map((status) => <option value={status} key={status}>{status}</option>)}
          </select></label>
          <label><span>Provider</span><input list="transaction-provider-options" value={filters.provider} onChange={(event) => setFilters((current) => ({ ...current, provider: event.target.value }))} placeholder="All providers" /><datalist id="transaction-provider-options">{providers.flatMap((provider) => [provider.name, provider.code].filter(Boolean).map((value: string) => <option value={value} key={`${provider._id || provider.id}-${value}`} />))}</datalist></label>
          <label><span>Period</span><select value={filters.period} onChange={(event) => setFilters((current) => ({ ...current, period: event.target.value }))}>
            <option value="">All time</option><option value="1d">Last 24 hours</option><option value="7d">Last 7 days</option><option value="1m">Last month</option><option value="custom">Custom range</option>
          </select></label>
          {filters.period === "custom" && <>
            <label><span>From</span><input type="date" value={filters.startDate} onChange={(event) => setFilters((current) => ({ ...current, startDate: event.target.value }))} required /></label>
            <label><span>To</span><input type="date" min={filters.startDate || undefined} value={filters.endDate} onChange={(event) => setFilters((current) => ({ ...current, endDate: event.target.value }))} required /></label>
          </>}
          <fieldset className="amount-filter">
            <legend>Amount</legend>
            <div className="amount-filter-fields">
              <label><span>Min</span><input type="text" inputMode="decimal" value={filters.minAmount} onChange={(event) => setFilters((current) => ({ ...current, minAmount: event.target.value }))} /></label>
              <span aria-hidden="true">to</span>
              <label><span>Max</span><input type="text" inputMode="decimal" value={filters.maxAmount} onChange={(event) => setFilters((current) => ({ ...current, maxAmount: event.target.value }))} /></label>
            </div>
          </fieldset>
          <div className="transaction-filter-actions"><button type="submit" className="primary-action" disabled={invalidAmountRange}>Apply filters</button><button type="button" className="secondary-action" onClick={clearFilters}>Clear filters</button></div>
          {invalidAmountRange && <p className="filter-error" role="alert">Minimum amount must not exceed maximum amount.</p>}
          {providerLoadError && <p className="filter-helper-error" role="status">Provider suggestions are unavailable; you can still enter a provider name or code.</p>}
        </form>
      ) : null}
      columns={[
        { label: "Reference", render: (row) => row.reference || row.transactionId || row._id || "—" },
        { label: "User", render: (row) => [row.userId?.firstname || row.userId?.firstName, row.userId?.lastname || row.userId?.lastName].filter(Boolean).join(" ") || row.userId?.email || "—" },
        { label: "Type", key: "type" },
        { label: "Status", key: "status" },
        { label: "Amount", render: (row) => row.amount == null ? "—" : formatCurrency(row.amount) },
        { label: "Created", key: "createdAt" },
      ]}
    />
  );
}

export function ProviderControlsPage() {
  const [selectedProvider, setSelectedProvider] = useState<RecordValue | null>(null);
  const [serviceTypes, setServiceTypes] = useState<RecordValue[]>([]);
  const [loadingTypes, setLoadingTypes] = useState(false);
  const [busyType, setBusyType] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [refresh, setRefresh] = useState<() => void>(() => () => undefined);

  async function openServiceTypes(provider: RecordValue, refreshRows: () => void) {
    setSelectedProvider(provider);
    setRefresh(() => refreshRows);
    setServiceTypes([]);
    setLoadingTypes(true);
    setError("");
    setNotice("");
    try {
      const response = await adminApi<RecordValue>(`/providers/${encodeURIComponent(getEntityId(provider))}/service-types`);
      const entries = response.data?.serviceTypes;
      if (!Array.isArray(entries)) throw new Error("The provider service-type endpoint returned an unexpected response.");
      setServiceTypes(entries);
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setLoadingTypes(false);
    }
  }

  async function toggleServiceType(serviceType: RecordValue) {
    if (!selectedProvider) return;
    const providerId = getEntityId(selectedProvider);
    const serviceTypeId = getEntityId(serviceType.serviceTypeId);
    if (!serviceTypeId) {
      setError("The service-type relationship did not include a service-type ID.");
      return;
    }
    const next = !Boolean(serviceType.isActive);
    if (!window.confirm(`${next ? "Enable" : "Disable"} ${selectedProvider.name} for ${serviceType.name}?`)) return;
    setBusyType(serviceTypeId);
    setError("");
    try {
      await adminApi(`/providers/${encodeURIComponent(providerId)}/service-types/${encodeURIComponent(serviceTypeId)}/toggle`, {
        method: "PUT",
        body: JSON.stringify({ isActive: next }),
      });
      setServiceTypes((current) => current.map((item) =>
        getEntityId(item.serviceTypeId) === serviceTypeId ? { ...item, isActive: next } : item,
      ));
      setNotice(`${selectedProvider.name} ${next ? "enabled" : "disabled"} for ${serviceType.name}.`);
      refresh();
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setBusyType("");
    }
  }

  return (
    <>
      <DataPage
        title="Provider status & sync"
        active="/provider-controls"
        endpoint="/providers"
        statusMessage={notice}
        statusError={error}
        columns={[
          { label: "Provider", key: "name" },
          { label: "Code", key: "code" },
          { label: "Active", key: "isActive" },
          { label: "Catalog sync", key: "hasSync" },
          { label: "Last synced", key: "lastSyncedAt" },
        ]}
        renderActions={(provider, refreshRows) => (
          <div className="row-actions">
            <button className="text-action" disabled={Boolean(busyType)} onClick={() => void openServiceTypes(provider, refreshRows)}>Manage service types</button>
            <button className="text-action" disabled={Boolean(busyType) || !provider.hasSync || !provider.isActive} onClick={async () => {
              const providerId = getEntityId(provider);
              if (!window.confirm(`Sync the ${provider.name} catalog now? This may update live products and gift-card records.`)) return;
              setBusyType(providerId);
              setError("");
              setNotice("");
              try {
                const response = await adminApi<RecordValue>(`/providers/${encodeURIComponent(providerId)}/sync`, {
                  method: "POST",
                  body: JSON.stringify({ forceUpdate: false }),
                });
                const result = response.data || {};
                const resultSummary = [
                  `${formatCount(result.created)} created`,
                  `${formatCount(result.updated)} updated`,
                  `${formatCount(result.failed)} failed`,
                  `${formatCount(result.total)} total`,
                ].join(" · ");
                setNotice(`${provider.name} sync finished: ${resultSummary}`);
                if (result.success === false || Number(result.failed) > 0 || Number(result.total) === 0) {
                  setError(Array.isArray(result.errors) && result.errors.length
                    ? result.errors.join("; ")
                    : Number(result.total) === 0
                      ? "The provider returned no catalog entries; the existing gift-card tables may remain empty."
                      : "Some records failed to sync.");
                }
                refreshRows();
              } catch (requestError) {
                setError(errorMessage(requestError));
              } finally {
                setBusyType("");
              }
            }}>
              {busyType === getEntityId(provider) ? "Syncing…" : "Sync catalog"}
            </button>
          </div>
        )}
      />
      {selectedProvider && (
        <div className="modal-backdrop" role="presentation">
          <section className="admin-modal provider-types-modal" role="dialog" aria-modal="true" aria-labelledby="provider-types-title">
            <div className="modal-heading">
              <h3 id="provider-types-title">{selectedProvider.name}: service-type availability</h3>
              <button className="icon-button" aria-label="Close service types" onClick={() => setSelectedProvider(null)}>×</button>
            </div>
            <p className="data-footnote">Turning a service type off prevents this provider from being selected for that service. It does not delete products or transactions.</p>
            {error && <div className="notice error-notice" role="alert">{error}</div>}
            {loadingTypes && <div className="notice">Loading provider service types…</div>}
            {!loadingTypes && !error && serviceTypes.length === 0 && <div className="notice">No supported service types are configured for this provider.</div>}
            {!loadingTypes && serviceTypes.length > 0 && (
              <div className="provider-type-list">
                {serviceTypes.map((item) => {
                  const id = getEntityId(item.serviceTypeId);
                  return (
                    <div className="provider-type-row" key={id || item.code}>
                      <div>
                        <strong>{item.name || "Unnamed service type"}</strong>
                        <span>{item.code || "No code"} · {item.status || "status unknown"}</span>
                      </div>
                      <button
                        className={item.isActive ? "secondary-action" : "primary-action"}
                        disabled={Boolean(busyType)}
                        onClick={() => void toggleServiceType(item)}
                      >
                        {busyType === id ? "Saving…" : item.isActive ? "Turn off" : "Turn on"}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}
    </>
  );
}

export function DataPage({
  title,
  active,
  endpoint,
  columns,
  renderActions,
  statusMessage,
  statusError,
  headerAction,
  toolbarContent,
  queryParams,
}: {
  title: string;
  active: string;
  endpoint: string;
  columns: Column[];
  renderActions?: (row: RecordValue, refresh: () => void) => ReactNode;
  statusMessage?: string;
  statusError?: string;
  headerAction?: (refresh: () => void) => ReactNode;
  toolbarContent?: ReactNode;
  queryParams?: Record<string, string>;
}) {
  const [result, setResult] = useState<PageResult>({ rows: [], total: 0, totalPages: 1 });
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const queryParamsSignature = JSON.stringify(queryParams || {});

  useEffect(() => {
    setPage(1);
  }, [endpoint, queryParamsSignature]);

  useEffect(() => {
    let activeRequest = true;
    const query = new URLSearchParams({ page: String(page), limit: "20" });
    if (search) query.set("search", search);
    for (const [key, value] of Object.entries(queryParams || {})) {
      if (value) query.set(key, value);
    }
    setLoading(true);
    setError("");
    adminApi<unknown>(`${endpoint}?${query.toString()}`)
      .then((response) => {
        if (activeRequest) {
          setResult(getPageResult(response.data, response.pagination, page));
        }
      })
      .catch((requestError: unknown) => {
        if (activeRequest) setError(errorMessage(requestError));
      })
      .finally(() => {
        if (activeRequest) setLoading(false);
      });
    return () => {
      activeRequest = false;
    };
  }, [endpoint, page, search, refreshKey, queryParamsSignature]);

  function applySearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  }

  return (
    <AdminShell title={title} active={active}>
      <AdminPageTitle
        title={title}
        description={descriptionForTitle(title)}
        action={
          <div className="row-actions">
            {headerAction?.(() => setRefreshKey((key) => key + 1))}
            <button className="secondary-action" onClick={() => setRefreshKey((key) => key + 1)} disabled={loading} aria-label={`Refresh ${countNounForTitle(title)}`} title={`Refresh ${countNounForTitle(title)}`}>
              <RefreshCw size={15} /> Refresh
            </button>
          </div>
        }
      />
      {statusMessage && <div className="notice success-notice" role="status">{statusMessage}</div>}
      {statusError && <div className="notice error-notice" role="alert">{statusError}</div>}
      <section className="admin-panel data-panel" aria-busy={loading}>
        {toolbarContent}
        <form className="table-toolbar" onSubmit={applySearch}>
          <b>{error
            ? `Unable to load ${countNounForTitle(title)}`
            : loading && result.rows.length === 0
              ? "Loading…"
              : `${formatCount(result.total)} ${countNounForTitle(title)}`}</b>
          <div className="toolbar-search">
            <input
              type="search"
              aria-label={`Search ${title}`}
              placeholder={`Search ${countNounForTitle(title)}`}
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
            />
            <button type="submit" className="secondary-action"><Search size={14} /> Search</button>
          </div>
        </form>
        {loading && result.rows.length > 0 && <div className="table-progress" aria-hidden="true" />}
        {error && (
          <div className="notice error-notice" role="alert">
            <span>{error}</span>
            <button className="secondary-action" onClick={() => setRefreshKey((key) => key + 1)}>Retry</button>
          </div>
        )}
        {loading && result.rows.length === 0 && !error && (
          <TableSkeleton columns={columns.length + (renderActions ? 1 : 0)} />
        )}
        {!loading && !error && result.rows.length === 0 && (
          <div className="empty-state">{emptyMessageForTitle(title)}</div>
        )}
        {!error && result.rows.length > 0 && (
          <>
            <div className="table-scroll">
              <table className="admin-table">
                <thead>
                  <tr>
                    {columns.map((column) => <th key={column.label}>{column.label}</th>)}
                    {renderActions && <th>Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {result.rows.map((row, index) => (
                    <tr key={getEntityId(row) || index}>
                      {columns.map((column) => (
                        <td key={column.label}>
                          {column.render ? column.render(row) : displayValue(column.key ? getPath(row, column.key) : undefined)}
                        </td>
                      ))}
                      {renderActions && (
                        <td>{renderActions(row, () => setRefreshKey((key) => key + 1))}</td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {result.totalPages > 1 && (
              <div className="pagination">
                <span>{(page - 1) * 20 + 1}–{Math.min(page * 20, result.total)} of {formatCount(result.total)}</span>
                <div>
                  <button className="secondary-action" disabled={page <= 1 || loading} onClick={() => setPage((value) => value - 1)}>Previous</button>
                  <button className="secondary-action" disabled={page >= result.totalPages || loading} onClick={() => setPage((value) => value + 1)}>Next</button>
                </div>
              </div>
            )}
          </>
        )}
      </section>
    </AdminShell>
  );
}

type UserAdminAction = "status" | "credit" | "debit";

export function UserManagementPage() {
  const [selected, setSelected] = useState<{ row: RecordValue; action: UserAdminAction; refresh: () => void } | null>(null);
  const [details, setDetails] = useState<RecordValue | null>(null);
  const [status, setStatus] = useState("active");
  const [amount, setAmount] = useState("");
  const [remark, setRemark] = useState("");
  const [otp, setOtp] = useState("");
  const [otpRequested, setOtpRequested] = useState(false);
  const [otpMessage, setOtpMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  function openAction(row: RecordValue, action: UserAdminAction, refreshRows: () => void) {
    setSelected({ row, action, refresh: refreshRows });
    setStatus(String(row.status || "active"));
    setAmount("");
    setRemark("");
    setOtp("");
    setOtpRequested(false);
    setOtpMessage("");
    setError("");
    setNotice("");
  }

  async function viewDetails(row: RecordValue) {
    setBusy(true);
    setError("");
    try {
      const response = await adminApi<RecordValue>(`/users/${encodeURIComponent(getEntityId(row))}?include=relations`);
      setDetails(response.data || {});
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setBusy(false);
    }
  }

  async function requestWalletOtp() {
    if (!selected || !Number(amount) || Number(amount) <= 0) {
      setError("Enter a valid amount greater than zero first.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const response = await adminApi(`/users/${encodeURIComponent(getEntityId(selected.row))}/wallet/send-otp`, {
        method: "POST",
        body: JSON.stringify({ type: selected.action, amount: Number(amount) }),
      });
      setOtpRequested(true);
      setOtpMessage(response.message || "Verification code requested.");
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setBusy(false);
    }
  }

  async function submitAction(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    const userId = encodeURIComponent(getEntityId(selected.row));
    setBusy(true);
    setError("");
    try {
      if (selected.action === "status") {
        if (!window.confirm(`Change this user's status to ${status}?`)) {
          setBusy(false);
          return;
        }
        await adminApi(`/users/${userId}/status`, {
          method: "PUT",
          body: JSON.stringify({ status }),
        });
      } else {
        if (!otpRequested) throw new Error("Request a verification code before submitting this wallet action.");
        if (!window.confirm(`${selected.action === "credit" ? "Credit" : "Debit"} ${formatCurrency(amount)} ${selected.action === "credit" ? "to" : "from"} this user's wallet?`)) {
          setBusy(false);
          return;
        }
        await adminApi(`/users/${userId}/wallet/${selected.action}`, {
          method: "POST",
          body: JSON.stringify({
            amount: Number(amount),
            remark: remark.trim(),
            type: selected.action,
            otp: otp.trim(),
          }),
        });
      }
      selected.refresh();
      setNotice(selected.action === "status" ? "User status updated." : `Wallet ${selected.action} completed.`);
      setSelected(null);
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <DataPage
        title="Users"
        active="/users"
        endpoint="/users"
        statusMessage={notice}
        statusError={error}
        columns={[
          { label: "Name", render: (row) => [row.firstName || row.firstname, row.lastName || row.lastname].filter(Boolean).join(" ") || row.name || "—" },
          { label: "Email", key: "email" },
          { label: "Phone", key: "phone" },
          { label: "Status", key: "status" },
          { label: "Joined", key: "createdAt" },
        ]}
        renderActions={(row, refreshRows) => (
          <div className="row-actions">
            <button className="text-action" disabled={busy} onClick={() => void viewDetails(row)}>Details</button>
            <button className="text-action" disabled={busy} onClick={() => openAction(row, "status", refreshRows)}>Status</button>
            <button className="text-action" disabled={busy} onClick={() => openAction(row, "credit", refreshRows)}>Credit</button>
            <button className="text-action" disabled={busy} onClick={() => openAction(row, "debit", refreshRows)}>Debit</button>
          </div>
        )}
      />
      {details && (
        <div className="modal-backdrop" role="presentation">
          <section className="admin-modal kyc-review-modal" role="dialog" aria-modal="true" aria-labelledby="user-details-title">
            <div className="modal-heading">
              <h3 id="user-details-title">User details</h3>
              <button className="icon-button" aria-label="Close details" onClick={() => setDetails(null)}>×</button>
            </div>
            <div className="kyc-details">{renderKycDetail(details, "user")}</div>
          </section>
        </div>
      )}
      {selected && (
        <div className="modal-backdrop" role="presentation">
          <section className="admin-modal" role="dialog" aria-modal="true" aria-labelledby="user-action-title">
            <div className="modal-heading">
              <h3 id="user-action-title">{selected.action === "status" ? "Update user status" : `${selected.action === "credit" ? "Credit" : "Debit"} user wallet`}</h3>
              <button className="icon-button" aria-label="Close form" onClick={() => !busy && setSelected(null)}>×</button>
            </div>
            <p className="review-reference">{selected.row.email || getEntityId(selected.row)} · current status: {selected.row.status || "unknown"}</p>
            {error && <div className="notice error-notice" role="alert">{error}</div>}
            {selected.action === "status" ? (
              <form onSubmit={submitAction}>
                <label className="form-field"><span>Status *</span><select value={status} onChange={(event) => setStatus(event.target.value)}>{["active", "inactive", "suspended"].map((item) => <option value={item} key={item}>{item}</option>)}</select></label>
                <div className="modal-actions">
                  <button type="button" className="secondary-action" onClick={() => !busy && setSelected(null)} disabled={busy}>Cancel</button>
                  <button type="submit" className="primary-action" disabled={busy}>{busy ? "Saving…" : "Update status"}</button>
                </div>
              </form>
            ) : (
              <>
                <label className="form-field"><span>Amount *</span><input type="number" min="0.01" step="any" value={amount} onChange={(event) => setAmount(event.target.value)} required disabled={otpRequested} /></label>
                <label className="form-field"><span>Remark *</span><textarea value={remark} onChange={(event) => setRemark(event.target.value)} required disabled={otpRequested} /></label>
                {otpMessage && <div className="notice success-notice" role="status">{otpMessage}</div>}
                {!otpRequested ? (
                  <div className="modal-actions">
                    <button type="button" className="secondary-action" onClick={() => !busy && setSelected(null)} disabled={busy}>Cancel</button>
                    <button type="button" className="primary-action" onClick={() => void requestWalletOtp()} disabled={busy || !Number(amount)}>{busy ? "Requesting…" : "Request verification code"}</button>
                  </div>
                ) : (
                  <form onSubmit={submitAction}>
                    <label className="form-field"><span>6-digit verification code *</span><input value={otp} onChange={(event) => setOtp(event.target.value)} required minLength={6} maxLength={6} inputMode="numeric" autoComplete="one-time-code" /></label>
                    <div className="modal-actions">
                      <button type="button" className="secondary-action" onClick={() => !busy && setSelected(null)} disabled={busy}>Cancel</button>
                      <button type="submit" className="primary-action" disabled={busy || !remark.trim() || !/^\d{6}$/.test(otp)}>{busy ? "Submitting…" : `Confirm ${selected.action}`}</button>
                    </div>
                  </form>
                )}
              </>
            )}
          </section>
        </div>
      )}
    </>
  );
}

export function RolesPage() {
  const [permissions, setPermissions] = useState<Option[]>([]);
  const [permissionsError, setPermissionsError] = useState("");
  const [selected, setSelected] = useState<RecordValue | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [values, setValues] = useState<{ name: string; description: string; permissions: string[] }>({
    name: "",
    description: "",
    permissions: [],
  });
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [refresh, setRefresh] = useState<() => void>(() => () => undefined);

  useEffect(() => {
    let active = true;
    adminApi<RecordValue>("/roles/permissions/available")
      .then((response) => {
        const allPermissions = response.data?.allPermissions;
        if (!Array.isArray(allPermissions)) throw new Error("The permissions endpoint returned an unexpected response.");
        if (active) setPermissions(allPermissions
          .filter((permission): permission is string => typeof permission === "string" && permission !== "*")
          .map((permission) => ({ value: permission, label: permission })));
      })
      .catch((requestError: unknown) => {
        if (active) setPermissionsError(errorMessage(requestError));
      });
    return () => { active = false; };
  }, []);

  function openForm(row: RecordValue | null, refreshRows: () => void) {
    setRefresh(() => refreshRows);
    setSelected(row);
    setFormOpen(true);
    setValues({
      name: String(row?.name || ""),
      description: String(row?.description || ""),
      permissions: Array.isArray(row?.permissions) ? row.permissions.filter((value): value is string => typeof value === "string" && value !== "*") : [],
    });
    setError("");
    setNotice("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!values.permissions.length) {
      setError("Select at least one permission.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const body = JSON.stringify(values);
      await adminApi(selected ? `/roles/${encodeURIComponent(getEntityId(selected))}` : "/roles", {
        method: selected ? "PATCH" : "POST",
        body,
      });
      setFormOpen(false);
      setSelected(null);
      setNotice(`Role ${selected ? "updated" : "created"} successfully.`);
      refresh();
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setSaving(false);
    }
  }

  async function deleteRole(row: RecordValue, refreshRows: () => void) {
    const id = getEntityId(row);
    if (!window.confirm(`Delete the "${row.name || "unnamed"}" role? Existing assignments may prevent deletion.`)) return;
    setBusyId(id);
    setError("");
    setNotice("");
    try {
      await adminApi(`/roles/${encodeURIComponent(id)}`, { method: "DELETE" });
      setNotice("Role deleted successfully.");
      refreshRows();
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setBusyId("");
    }
  }

  return (
    <>
      <DataPage
        title="Roles & permissions"
        active="/roles"
        endpoint="/roles"
        statusMessage={notice}
        statusError={error}
        headerAction={(refreshRows) => <button className="primary-action" onClick={() => openForm(null, refreshRows)}>Create role</button>}
        columns={[
          { label: "Role", key: "name" },
          { label: "Description", key: "description" },
          { label: "Permissions", render: (row) => formatCount(Array.isArray(row.permissions) ? row.permissions.length : 0) },
          { label: "Updated", key: "updatedAt" },
        ]}
        renderActions={(row, refreshRows) => (
          <div className="row-actions">
            <button className="text-action" onClick={() => openForm(row, refreshRows)}>Edit permissions</button>
            <button className="text-action danger-action" disabled={busyId === getEntityId(row)} onClick={() => void deleteRole(row, refreshRows)}>Delete</button>
          </div>
        )}
      />
      {permissionsError && <div className="notice error-notice" role="alert">Could not load available permissions: {permissionsError}</div>}
      {formOpen && (
        <div className="modal-backdrop" role="presentation">
          <section className="admin-modal" role="dialog" aria-modal="true" aria-labelledby="role-form-title">
            <div className="modal-heading">
              <h3 id="role-form-title">{selected ? "Edit role" : "Create role"}</h3>
              <button className="icon-button" aria-label="Close form" onClick={() => !saving && setFormOpen(false)}>×</button>
            </div>
            <form onSubmit={submit}>
              <label className="form-field"><span>Name *</span><input value={values.name} onChange={(event) => setValues((v) => ({ ...v, name: event.target.value }))} required minLength={3} maxLength={50} /></label>
              <label className="form-field"><span>Description * (10–500 characters)</span><textarea value={values.description} onChange={(event) => setValues((v) => ({ ...v, description: event.target.value }))} required minLength={10} maxLength={500} /></label>
              <label className="form-field"><span>Permissions *</span><select multiple size={12} value={values.permissions} onChange={(event) => {
                const permissions = Array.from(event.currentTarget.selectedOptions, (option) => option.value);
                setValues((current) => ({ ...current, permissions }));
              }}>{permissions.map((permission) => <option key={permission.value} value={permission.value}>{permission.label}</option>)}</select></label>
              {error && <div className="notice error-notice" role="alert">{error}</div>}
              <div className="modal-actions">
                <button type="button" className="secondary-action" onClick={() => !saving && setFormOpen(false)} disabled={saving}>Cancel</button>
                <button type="submit" className="primary-action" disabled={saving || !permissions.length}>{saving ? "Saving…" : "Save role"}</button>
              </div>
            </form>
          </section>
        </div>
      )}
    </>
  );
}

export function DeviceTrustPage() {
  const [selected, setSelected] = useState<{ row: RecordValue; refresh: () => void } | null>(null);
  const [reason, setReason] = useState("");
  const [blockIp, setBlockIp] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function approve(row: RecordValue, refreshRows: () => void) {
    const requestId = getEntityId(row);
    if (!window.confirm("Approve this administrator device-trust request?")) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await adminApi(`/auth/device-trust/requests/${encodeURIComponent(requestId)}/approve`, { method: "POST" });
      setNotice("Device-trust request approved.");
      refreshRows();
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setBusy(false);
    }
  }

  async function deny(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    const requestId = getEntityId(selected.row);
    if (!window.confirm("Deny this device-trust request?")) return;
    setBusy(true);
    setError("");
    try {
      await adminApi(`/auth/device-trust/requests/${encodeURIComponent(requestId)}/deny`, {
        method: "POST",
        body: JSON.stringify({ reason: reason.trim(), blockIp }),
      });
      selected.refresh();
      setSelected(null);
      setReason("");
      setBlockIp(false);
      setNotice("Device-trust request denied.");
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <DataPage
        title="Device trust requests"
        active="/device-trust"
        endpoint="/auth/device-trust/pending-requests"
        statusMessage={notice}
        statusError={error}
        columns={[
          { label: "Admin", render: (row) => row.adminId?.email || [row.adminId?.firstName, row.adminId?.lastName].filter(Boolean).join(" ") || "—" },
          { label: "IP address", key: "ipAddress" },
          { label: "Device", render: (row) => row.deviceName || row.deviceId || row.userAgent || "—" },
          { label: "Requested", key: "createdAt" },
        ]}
        renderActions={(row, refreshRows) => (
          <div className="row-actions">
            <button className="text-action" disabled={busy} onClick={() => void approve(row, refreshRows)}>Approve</button>
            <button className="text-action danger-action" disabled={busy} onClick={() => { setSelected({ row, refresh: refreshRows }); setError(""); setReason(""); setBlockIp(false); }}>Deny</button>
          </div>
        )}
      />
      {selected && (
        <div className="modal-backdrop" role="presentation">
          <section className="admin-modal" role="dialog" aria-modal="true" aria-labelledby="deny-device-title">
            <div className="modal-heading">
              <h3 id="deny-device-title">Deny device request</h3>
              <button className="icon-button" aria-label="Close form" onClick={() => !busy && setSelected(null)}>×</button>
            </div>
            <p className="review-reference">{selected.row.adminId?.email || getEntityId(selected.row)} · {selected.row.ipAddress || "IP unavailable"}</p>
            <form onSubmit={deny}>
              <label className="form-field"><span>Reason</span><textarea value={reason} onChange={(event) => setReason(event.target.value)} maxLength={255} /></label>
              <label className="form-checkbox"><input type="checkbox" checked={blockIp} onChange={(event) => setBlockIp(event.target.checked)} /><span>Also block this IP address globally</span></label>
              {error && <div className="notice error-notice" role="alert">{error}</div>}
              <div className="modal-actions">
                <button type="button" className="secondary-action" onClick={() => !busy && setSelected(null)} disabled={busy}>Cancel</button>
                <button type="submit" className="primary-action" disabled={busy}>{busy ? "Submitting…" : "Confirm denial"}</button>
              </div>
            </form>
          </section>
        </div>
      )}
    </>
  );
}

export function IpBlocklistPage() {
  const [cidr, setCidr] = useState("");
  const [reason, setReason] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [refresh, setRefresh] = useState<() => void>(() => () => undefined);

  async function addIp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy("add");
    setError("");
    try {
      await adminApi("/auth/device-trust/blocked-ips", {
        method: "POST",
        body: JSON.stringify({ cidr: cidr.trim(), reason: reason.trim() }),
      });
      setFormOpen(false);
      setCidr("");
      setReason("");
      setNotice("IP/CIDR added to the blocklist.");
      refresh();
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setBusy("");
    }
  }

  async function removeIp(row: RecordValue, refreshRows: () => void) {
    const value = String(row.cidr || row.ip || row.address || "");
    if (!value) {
      setError("This blocklist record did not include its CIDR/IP value.");
      return;
    }
    if (!window.confirm(`Remove ${value} from the IP blocklist?`)) return;
    setBusy(value);
    setError("");
    try {
      await adminApi(`/auth/device-trust/blocked-ips/${encodeURIComponent(value)}`, { method: "DELETE" });
      setNotice("IP/CIDR removed from the blocklist.");
      refreshRows();
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setBusy("");
    }
  }

  return (
    <>
      <DataPage
        title="IP blocklist"
        active="/blocked-ips"
        endpoint="/auth/device-trust/blocked-ips"
        statusMessage={notice}
        statusError={error}
        headerAction={(refreshRows) => (
          <button className="primary-action" onClick={() => { setRefresh(() => refreshRows); setFormOpen(true); setError(""); }}>Block IP/CIDR</button>
        )}
        columns={[
          { label: "IP/CIDR", render: (row) => row.cidr || row.ip || row.address || "—" },
          { label: "Reason", key: "reason" },
          { label: "Created", key: "createdAt" },
        ]}
        renderActions={(row, refreshRows) => (
          <button className="text-action danger-action" disabled={busy !== ""} onClick={() => void removeIp(row, refreshRows)}>Remove</button>
        )}
      />
      {formOpen && (
        <div className="modal-backdrop" role="presentation">
          <section className="admin-modal" role="dialog" aria-modal="true" aria-labelledby="block-ip-title">
            <div className="modal-heading">
              <h3 id="block-ip-title">Add IP to blocklist</h3>
              <button className="icon-button" aria-label="Close form" onClick={() => !busy && setFormOpen(false)}>×</button>
            </div>
            <form onSubmit={addIp}>
              <label className="form-field"><span>IP address or CIDR *</span><input value={cidr} onChange={(event) => setCidr(event.target.value)} required placeholder="192.0.2.1/32" /></label>
              <label className="form-field"><span>Reason (optional)</span><textarea value={reason} onChange={(event) => setReason(event.target.value)} maxLength={255} /></label>
              {error && <div className="notice error-notice" role="alert">{error}</div>}
              <div className="modal-actions">
                <button type="button" className="secondary-action" onClick={() => !busy && setFormOpen(false)} disabled={busy !== ""}>Cancel</button>
                <button type="submit" className="primary-action" disabled={busy !== ""}>{busy === "add" ? "Adding…" : "Add to blocklist"}</button>
              </div>
            </form>
          </section>
        </div>
      )}
    </>
  );
}

type ReconciliationAction = "investigate" | "resolve" | "ignore";

export function ReconciliationPage() {
  const [view, setView] = useState<"runs" | "discrepancies">("runs");
  const [selected, setSelected] = useState<{ row: RecordValue; action: ReconciliationAction; refresh: () => void } | null>(null);
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [triggering, setTriggering] = useState(false);
  let isSuperAdmin = false;
  try {
    const admin = JSON.parse(localStorage.getItem("paymint_admin") || "{}") as RecordValue;
    isSuperAdmin = admin.adminLevel === "super_admin";
  } catch {
    isSuperAdmin = false;
  }

  async function trigger(refreshRows: () => void) {
    if (!window.confirm("Run provider reconciliation now? This calls the live provider reconciliation workflow.")) return;
    setTriggering(true);
    setError("");
    setNotice("");
    try {
      const response = await adminApi("/reconciliation/trigger", { method: "POST" });
      setNotice(response.message || "Reconciliation run started/completed.");
      refreshRows();
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setTriggering(false);
    }
  }

  async function submitAction(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    const id = getEntityId(selected.row);
    const requiredLength = selected.action === "investigate" ? 0 : 10;
    if (notes.trim().length < requiredLength) {
      setError(`Enter ${selected.action === "investigate" ? "investigation notes" : "a reason of at least 10 characters"}.`);
      return;
    }
    if (!window.confirm(`Confirm ${selected.action} for this discrepancy?`)) return;
    setBusy(true);
    setError("");
    try {
      const body = selected.action === "resolve"
        ? { resolution: notes.trim(), rootCause: notes.trim() }
        : selected.action === "ignore"
          ? { reason: notes.trim() }
          : { notes: notes.trim() };
      await adminApi(`/reconciliation/discrepancies/${encodeURIComponent(id)}/${selected.action}`, {
        method: "POST",
        body: JSON.stringify(body),
      });
      selected.refresh();
      setNotice(`Discrepancy ${selected.action} action completed.`);
      setSelected(null);
      setNotes("");
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setBusy(false);
    }
  }

  const endpoint = view === "runs" ? "/reconciliation/runs" : "/reconciliation/discrepancies";
  const title = view === "runs" ? "Reconciliation runs" : "Unresolved discrepancies";

  return (
    <>
      <DataPage
        title={title}
        active="/reconciliation"
        endpoint={endpoint}
        statusMessage={notice}
        statusError={error}
        headerAction={(refreshRows) => (
          <div className="row-actions">
            <button className="secondary-action" onClick={() => { setView(view === "runs" ? "discrepancies" : "runs"); setError(""); setNotice(""); }}>
              {view === "runs" ? "View discrepancies" : "View runs"}
            </button>
            {view === "runs" && isSuperAdmin && (
              <button className="primary-action" onClick={() => void trigger(refreshRows)} disabled={triggering}>
                {triggering ? "Running…" : "Run reconciliation"}
              </button>
            )}
          </div>
        )}
        columns={view === "runs" ? [
          { label: "Provider", key: "provider" },
          { label: "Date", key: "date" },
          { label: "Status", key: "status" },
          { label: "Discrepancies", key: "discrepanciesCreated" },
          { label: "Duration (ms)", key: "durationMs" },
        ] : [
          { label: "Provider", key: "provider" },
          { label: "Type", key: "type" },
          { label: "Severity", key: "severity" },
          { label: "Our amount", render: (row) => formatCurrency(row.ourAmount) },
          { label: "Provider amount", render: (row) => formatCurrency(row.providerAmount) },
          { label: "Status", key: "status" },
          { label: "Created", key: "createdAt" },
        ]}
        renderActions={view === "discrepancies" ? (row, refreshRows) => (
          <div className="row-actions">
            <button className="text-action" disabled={busy} onClick={() => { setSelected({ row, action: "investigate", refresh: refreshRows }); setNotes(""); setError(""); }}>Investigate</button>
            <button className="text-action" disabled={busy} onClick={() => { setSelected({ row, action: "resolve", refresh: refreshRows }); setNotes(""); setError(""); }}>Resolve</button>
            <button className="text-action danger-action" disabled={busy} onClick={() => { setSelected({ row, action: "ignore", refresh: refreshRows }); setNotes(""); setError(""); }}>Ignore</button>
          </div>
        ) : undefined}
      />
      {selected && (
        <div className="modal-backdrop" role="presentation">
          <section className="admin-modal" role="dialog" aria-modal="true" aria-labelledby="reconciliation-action-title">
            <div className="modal-heading">
              <h3 id="reconciliation-action-title">{selected.action} discrepancy</h3>
              <button className="icon-button" aria-label="Close form" onClick={() => !busy && setSelected(null)}>×</button>
            </div>
            <p className="review-reference">{selected.row.provider} · {selected.row.type} · {selected.row.severity}</p>
            <form onSubmit={submitAction}>
              <label className="form-field">
                <span>{selected.action === "resolve" ? "Resolution and root cause" : selected.action === "ignore" ? "Reason" : "Investigation notes"}{selected.action !== "investigate" ? " (at least 10 characters)" : ""}</span>
                <textarea value={notes} onChange={(event) => setNotes(event.target.value)} minLength={selected.action === "investigate" ? 0 : 10} required={selected.action !== "investigate"} />
              </label>
              {error && <div className="notice error-notice" role="alert">{error}</div>}
              <div className="modal-actions">
                <button type="button" className="secondary-action" onClick={() => !busy && setSelected(null)} disabled={busy}>Cancel</button>
                <button type="submit" className="primary-action" disabled={busy || (selected.action !== "investigate" && notes.trim().length < 10)}>
                  {busy ? "Submitting…" : `Confirm ${selected.action}`}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </>
  );
}

export function PricingRulesPage() {
  const [providers, setProviders] = useState<Option[]>([]);
  const [services, setServices] = useState<Option[]>([]);
  const [optionsError, setOptionsError] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [selected, setSelected] = useState<RecordValue | null>(null);
  const [values, setValues] = useState<RecordValue>({});
  const [refresh, setRefresh] = useState<() => void>(() => () => undefined);
  const [busyId, setBusyId] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
      adminApi<unknown>("/providers?page=1&limit=100"),
      adminApi<unknown>("/services?page=1&limit=100"),
    ])
      .then(([providerResponse, serviceResponse]) => {
        if (!active) return;
        setProviders(getOptions(providerResponse.data));
        setServices(getOptions(serviceResponse.data));
        setOptionsError("");
      })
      .catch((requestError: unknown) => {
        if (active) setOptionsError(errorMessage(requestError));
      });
    return () => { active = false; };
  }, []);

  function openForm(row: RecordValue | null, refreshRows: () => void) {
    setSelected(row);
    setRefresh(() => refreshRows);
    setValues({
      providerId: getEntityId(row?.providerId),
      serviceId: getEntityId(row?.serviceId),
      name: row?.name || "",
      typeValue: row?.typeValue || "percentage",
      discountValue: row?.discountValue ?? "",
      cap: row?.cap ?? 0,
      active: row?.active ?? true,
    });
    setError("");
    setNotice("");
    setFormOpen(true);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const providerId = String(selected ? getEntityId(selected.providerId) : values.providerId);
    const serviceId = String(selected ? getEntityId(selected.serviceId) : values.serviceId);
    if (!providerId || !serviceId) {
      setError("Select both a provider and a service.");
      return;
    }
    if (!window.confirm("Save this pricing rule? It may change customer charges for the selected provider and service.")) return;
    setSaving(true);
    setError("");
    try {
      await adminApi(`/pricing-rules/${encodeURIComponent(providerId)}/${encodeURIComponent(serviceId)}`, {
        method: "PUT",
        body: JSON.stringify({
          providerId,
          serviceId,
          name: String(values.name || "").trim(),
          typeValue: values.typeValue,
          discountValue: Number(values.discountValue),
          cap: Number(values.cap || 0),
          active: Boolean(values.active),
        }),
      });
      setFormOpen(false);
      setSelected(null);
      setNotice("Pricing rule saved.");
      refresh();
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(row: RecordValue, refreshRows: () => void) {
    const providerId = getEntityId(row.providerId);
    const serviceId = getEntityId(row.serviceId);
    const next = !Boolean(row.active);
    if (!providerId || !serviceId) {
      setError("The pricing rule is missing provider/service identifiers.");
      return;
    }
    if (!window.confirm(`${next ? "Enable" : "Disable"} this pricing rule?`)) return;
    setBusyId(`${providerId}:${serviceId}`);
    setError("");
    try {
      await adminApi(`/pricing-rules/${encodeURIComponent(providerId)}/${encodeURIComponent(serviceId)}/status`, {
        method: "PATCH",
        body: JSON.stringify({ active: next }),
      });
      setNotice("Pricing rule status updated.");
      refreshRows();
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setBusyId("");
    }
  }

  return (
    <>
      <DataPage
        title="Pricing rules"
        active="/pricing-rules"
        endpoint="/pricing-rules"
        statusMessage={notice}
        statusError={error}
        headerAction={(refreshRows) => <button className="primary-action" onClick={() => openForm(null, refreshRows)}>Add pricing rule</button>}
        columns={[
          { label: "Name", key: "name" },
          { label: "Provider", render: (row) => displayValue(row.providerId) },
          { label: "Service", render: (row) => displayValue(row.serviceId) },
          { label: "Type", key: "typeValue" },
          { label: "Value", key: "discountValue" },
          { label: "Cap", key: "cap" },
          { label: "Active", key: "active" },
        ]}
        renderActions={(row, refreshRows) => (
          <div className="row-actions">
            <button className="text-action" onClick={() => openForm(row, refreshRows)}>Edit</button>
            <button className="text-action" disabled={busyId !== ""} onClick={() => void toggleActive(row, refreshRows)}>{row.active ? "Disable" : "Enable"}</button>
          </div>
        )}
      />
      {optionsError && <div className="notice error-notice" role="alert">Could not load providers/services: {optionsError}</div>}
      {formOpen && (
        <div className="modal-backdrop" role="presentation">
          <section className="admin-modal" role="dialog" aria-modal="true" aria-labelledby="pricing-rule-title">
            <div className="modal-heading">
              <h3 id="pricing-rule-title">{selected ? "Edit" : "Add"} pricing rule</h3>
              <button className="icon-button" aria-label="Close form" onClick={() => !saving && setFormOpen(false)}>×</button>
            </div>
            <form onSubmit={submit}>
              <label className="form-field"><span>Provider *</span><select required disabled={Boolean(selected)} value={String(values.providerId || "")} onChange={(event) => setValues((v) => ({ ...v, providerId: event.target.value }))}><option value="">Select…</option>{providers.map((option) => <option value={option.value} key={option.value}>{option.label}</option>)}</select></label>
              <label className="form-field"><span>Service *</span><select required disabled={Boolean(selected)} value={String(values.serviceId || "")} onChange={(event) => setValues((v) => ({ ...v, serviceId: event.target.value }))}><option value="">Select…</option>{services.map((option) => <option value={option.value} key={option.value}>{option.label}</option>)}</select></label>
              <label className="form-field"><span>Name *</span><input value={String(values.name || "")} onChange={(event) => setValues((v) => ({ ...v, name: event.target.value }))} required maxLength={100} /></label>
              <label className="form-field"><span>Value type *</span><select value={String(values.typeValue || "percentage")} onChange={(event) => setValues((v) => ({ ...v, typeValue: event.target.value }))}><option value="percentage">Percentage</option><option value="flat">Flat amount</option></select></label>
              <label className="form-field"><span>Value *</span><input type="number" min="0" step="any" value={String(values.discountValue)} onChange={(event) => setValues((v) => ({ ...v, discountValue: event.target.value }))} required /></label>
              <label className="form-field"><span>Cap</span><input type="number" min="0" step="any" value={String(values.cap)} onChange={(event) => setValues((v) => ({ ...v, cap: event.target.value }))} /></label>
              <label className="form-checkbox"><input type="checkbox" checked={Boolean(values.active)} onChange={(event) => setValues((v) => ({ ...v, active: event.target.checked }))} /><span>Active</span></label>
              {error && <div className="notice error-notice" role="alert">{error}</div>}
              <div className="modal-actions">
                <button type="button" className="secondary-action" onClick={() => !saving && setFormOpen(false)} disabled={saving}>Cancel</button>
                <button type="submit" className="primary-action" disabled={saving}>{saving ? "Saving…" : "Save pricing rule"}</button>
              </div>
            </form>
          </section>
        </div>
      )}
    </>
  );
}

type FinanceDecision = "approve" | "reject";

export function AdminTeamPage() {
  const [selected, setSelected] = useState<RecordValue | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [values, setValues] = useState<RecordValue>({});
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const [actionBusy, setActionBusy] = useState("");
  const [refresh, setRefresh] = useState<() => void>(() => () => undefined);
  const admin = (() => {
    try { return JSON.parse(localStorage.getItem("paymint_admin") || "{}") as RecordValue; }
    catch { return {}; }
  })();
  const currentAdminId = String(admin._id || admin.id || "");

  function openForm(row: RecordValue | null, refreshRows: () => void) {
    setFormOpen(true);
    setSelected(row);
    setRefresh(() => refreshRows);
    setValues(row ? {
      firstName: row.firstName || "",
      lastName: row.lastName || "",
      email: row.email || "",
      adminLevel: row.adminLevel || "moderator",
      status: row.status || "active",
      phone: row.phone || "",
      department: row.department || "",
    } : {
      firstName: "",
      lastName: "",
      email: "",
      adminLevel: "moderator",
      status: "active",
      phone: "",
      department: "",
    });
    setError("");
    setNotice("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    const body = {
      firstName: String(values.firstName || "").trim(),
      lastName: String(values.lastName || "").trim(),
      adminLevel: String(values.adminLevel || ""),
      status: String(values.status || ""),
      phone: String(values.phone || ""),
      ...(selected ? { department: String(values.department || "") } : { email: String(values.email || "").trim() }),
    };
    try {
      await adminApi(selected ? `/admins/${encodeURIComponent(getEntityId(selected))}` : "/admins", {
        method: selected ? "PUT" : "POST",
        body: JSON.stringify(body),
      });
      setSelected(null);
      setFormOpen(false);
      setNotice(`Admin account ${selected ? "updated" : "created"} successfully.`);
      refresh();
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setSaving(false);
    }
  }

  async function runAction(row: RecordValue, action: "reset-password" | "deactivate") {
    const id = getEntityId(row);
    const actionLabel = action === "deactivate" ? "deactivate" : "reset the password for";
    if (!window.confirm(`Are you sure you want to ${actionLabel} ${row.email || id}?`)) return;
    setActionBusy(id);
    setError("");
    setNotice("");
    try {
      await adminApi(`/admins/${encodeURIComponent(id)}/${action}`, {
        method: action === "reset-password" ? "PATCH" : "DELETE",
      });
      setNotice(action === "deactivate" ? "Admin account deactivated." : "Password reset initiated.");
      refresh();
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setActionBusy("");
    }
  }

  return (
    <>
      <DataPage
        title="Admin team"
        active="/admins"
        endpoint="/admins"
        statusMessage={notice}
        statusError={error}
        headerAction={(refreshRows) => <button className="primary-action" onClick={() => openForm(null, refreshRows)}>Add admin</button>}
        columns={[
          { label: "Name", render: (row) => [row.firstName, row.lastName].filter(Boolean).join(" ") || "—" },
          { label: "Email", key: "email" },
          { label: "Level", key: "adminLevel" },
          { label: "Department", key: "department" },
          { label: "Status", key: "status" },
        ]}
        renderActions={(row, refreshRows) => (
          <div className="row-actions">
            <button className="text-action" onClick={() => openForm(row, refreshRows)}>Edit</button>
            <button className="text-action" disabled={actionBusy === getEntityId(row)} onClick={() => void runAction(row, "reset-password")}>Reset password</button>
            {getEntityId(row) !== currentAdminId && row.status !== "deactivated" && (
              <button className="text-action danger-action" disabled={actionBusy === getEntityId(row)} onClick={() => void runAction(row, "deactivate")}>Deactivate</button>
            )}
          </div>
        )}
      />
      {formOpen && (
        <div className="modal-backdrop" role="presentation">
          <section className="admin-modal" role="dialog" aria-modal="true" aria-labelledby="admin-team-title">
            <div className="modal-heading">
              <h3 id="admin-team-title">{selected ? "Edit admin account" : "Add admin account"}</h3>
              <button className="icon-button" aria-label="Close form" onClick={() => !saving && setFormOpen(false)}>×</button>
            </div>
            {!selected && <p className="data-footnote">The backend accepts new admin accounts only with Gmail or Yahoo addresses.</p>}
            <form onSubmit={submit}>
              <label className="form-field"><span>First name *</span><input value={String(values.firstName || "")} onChange={(event) => setValues((v) => ({ ...v, firstName: event.target.value }))} required minLength={2} /></label>
              <label className="form-field"><span>Last name *</span><input value={String(values.lastName || "")} onChange={(event) => setValues((v) => ({ ...v, lastName: event.target.value }))} required minLength={2} /></label>
              {!selected && <label className="form-field"><span>Email *</span><input type="email" value={String(values.email || "")} onChange={(event) => setValues((v) => ({ ...v, email: event.target.value }))} required /></label>}
              <label className="form-field"><span>Admin level *</span><select value={String(values.adminLevel || "")} onChange={(event) => setValues((v) => ({ ...v, adminLevel: event.target.value }))}><option value="moderator">Moderator</option><option value="admin">Admin</option><option value="super_admin">Super admin</option></select></label>
              <label className="form-field"><span>Status</span><select value={String(values.status || "active")} onChange={(event) => setValues((v) => ({ ...v, status: event.target.value }))}>{["active", "pending_verification", "suspended", "deactivated"].map((status) => <option value={status} key={status}>{status}</option>)}</select></label>
              <label className="form-field"><span>Phone</span><input value={String(values.phone || "")} onChange={(event) => setValues((v) => ({ ...v, phone: event.target.value }))} /></label>
              {selected && <label className="form-field"><span>Department</span><input value={String(values.department || "")} onChange={(event) => setValues((v) => ({ ...v, department: event.target.value }))} /></label>}
              {error && <div className="notice error-notice" role="alert">{error}</div>}
              <div className="modal-actions">
                <button type="button" className="secondary-action" onClick={() => !saving && setFormOpen(false)} disabled={saving}>Cancel</button>
                <button type="submit" className="primary-action" disabled={saving}>{saving ? "Saving…" : "Save admin"}</button>
              </div>
            </form>
          </section>
        </div>
      )}
    </>
  );
}

export function FinanceRequestsPage({ kind }: { kind: "deposits" | "withdrawals" }) {
  const isDeposit = kind === "deposits";
  const title = isDeposit ? "Manual deposits" : "Manual withdrawals";
  const endpoint = isDeposit ? "/manual-deposits" : "/manual-withdrawals";
  const [selected, setSelected] = useState<{ row: RecordValue; decision: FinanceDecision; refresh: () => void } | null>(null);
  const [otp, setOtp] = useState("");
  const [reason, setReason] = useState("");
  const [otpRequested, setOtpRequested] = useState(false);
  const [otpMessage, setOtpMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  function closeModal() {
    setSelected(null);
    setOtp("");
    setReason("");
    setOtpRequested(false);
    setOtpMessage("");
    setError("");
  }

  async function requestOtp() {
    if (!selected) return;
    setBusy(true);
    setError("");
    setOtpMessage("");
    try {
      const response = await adminApi(`${endpoint}/${encodeURIComponent(getEntityId(selected.row))}/send-otp`, {
        method: "POST",
      });
      setOtpRequested(true);
      setOtpMessage(response.message || "Verification requested. Use the emailed code or authenticator code.");
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setBusy(false);
    }
  }

  async function submitDecision(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    if (!otpRequested) {
      setError("Request a verification code before approving or rejecting this request.");
      return;
    }
    if (selected.decision === "reject" && reason.trim().length < 10) {
      setError("Enter a rejection reason of at least 10 characters.");
      return;
    }
    if (!window.confirm(
      selected.decision === "approve"
        ? `Approve this ${isDeposit ? "deposit" : "withdrawal"} for ${formatCurrency(selected.row.amount)}?`
        : `Reject this request and ${isDeposit ? "leave the wallet unchanged" : "refund the user"}?`,
    )) return;

    setBusy(true);
    setError("");
    try {
      await adminApi(`${endpoint}/${encodeURIComponent(getEntityId(selected.row))}/${selected.decision}`, {
        method: "POST",
        body: JSON.stringify({
          otp: otp.trim(),
          ...(selected.decision === "reject" ? { reason: reason.trim() } : {}),
        }),
      });
      selected.refresh();
      setMessage(`${isDeposit ? "Deposit" : "Withdrawal"} ${selected.decision === "approve" ? "approved" : "rejected"} successfully.`);
      closeModal();
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <DataPage
        title={title}
        active={isDeposit ? "/manual-deposits" : "/manual-withdrawals"}
        endpoint={endpoint}
        statusMessage={message}
        columns={[
          { label: "Reference", render: (row) => row.reference || row.transactionId || getEntityId(row) },
          { label: "User", render: (row) => row.userId?.email || row.user?.email || row.userId?.phone || "—" },
          { label: "Amount", render: (row) => formatCurrency(row.amount) },
          { label: "Status", key: "status" },
          { label: "Created", key: "createdAt" },
        ]}
        renderActions={(row, refresh) => (
          <div className="row-actions">
            <button
              className="text-action"
              disabled={busy || String(row.status).toLowerCase() !== "pending"}
              onClick={() => {
                setSelected({ row, decision: "approve", refresh });
                setError("");
                setMessage("");
              }}
            >
              Approve
            </button>
            <button
              className="text-action danger-action"
              disabled={busy || String(row.status).toLowerCase() !== "pending"}
              onClick={() => {
                setSelected({ row, decision: "reject", refresh });
                setError("");
                setMessage("");
              }}
            >
              Reject
            </button>
          </div>
        )}
      />
      {selected && (
        <div className="modal-backdrop" role="presentation">
          <section className="admin-modal" role="dialog" aria-modal="true" aria-labelledby="finance-request-title">
            <div className="modal-heading">
              <h3 id="finance-request-title">{selected.decision === "approve" ? "Approve" : "Reject"} {isDeposit ? "deposit" : "withdrawal"}</h3>
              <button className="icon-button" aria-label="Close form" onClick={closeModal} disabled={busy}>×</button>
            </div>
            <p className="review-reference">
              {selected.row.reference || getEntityId(selected.row)} · {formatCurrency(selected.row.amount)}
            </p>
            <p className="data-footnote">
              This financial action requires a fresh second-factor code. Approval affects the user wallet immediately.
            </p>
            {otpMessage && <div className="notice success-notice" role="status">{otpMessage}</div>}
            {error && <div className="notice error-notice" role="alert">{error}</div>}
            {!otpRequested ? (
              <div className="modal-actions">
                <button type="button" className="secondary-action" onClick={closeModal} disabled={busy}>Cancel</button>
                <button type="button" className="primary-action" onClick={() => void requestOtp()} disabled={busy}>
                  {busy ? "Requesting…" : "Request verification code"}
                </button>
              </div>
            ) : (
              <form onSubmit={submitDecision}>
                <label className="form-field">
                  <span>Authenticator / email code *</span>
                  <input value={otp} onChange={(event) => setOtp(event.target.value)} required autoComplete="one-time-code" />
                </label>
                {selected.decision === "reject" && (
                  <label className="form-field">
                    <span>Reason (at least 10 characters) *</span>
                    <textarea value={reason} onChange={(event) => setReason(event.target.value)} minLength={10} required />
                  </label>
                )}
                <div className="modal-actions">
                  <button type="button" className="secondary-action" onClick={closeModal} disabled={busy}>Cancel</button>
                  <button type="submit" className="primary-action" disabled={busy || !otp.trim() || (selected.decision === "reject" && reason.trim().length < 10)}>
                    {busy ? "Submitting…" : `Confirm ${selected.decision}`}
                  </button>
                </div>
              </form>
            )}
          </section>
        </div>
      )}
    </>
  );
}

type GiftCardReviewAction = "approve" | "decline" | "second-approve";

export function GiftCardTradesPage() {
  const [selected, setSelected] = useState<{ row: RecordValue; action: GiftCardReviewAction } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState("");
  const [message, setMessage] = useState("");
  const [refresh, setRefresh] = useState<() => void>(() => () => undefined);

  function openAction(row: RecordValue, action: GiftCardReviewAction, refreshRows: () => void) {
    setSelected({ row, action });
    setRefresh(() => refreshRows);
    setActionError("");
    setMessage("");
  }

  async function submitReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    const form = new FormData(event.currentTarget);
    const id = getEntityId(selected.row);
    const body: RecordValue = {};

    if (selected.action === "approve") {
      body.reviewNote = String(form.get("reviewNote") || "");
    } else if (selected.action === "decline") {
      body.declineNote = String(form.get("declineNote") || "").trim();
      const declinePrompt = String(form.get("declinePrompt") || "").trim();
      const declineProof = String(form.get("declineProof") || "").trim();
      if (declinePrompt) body.declinePrompt = declinePrompt;
      if (declineProof) body.declineProof = declineProof;
    } else {
      body.reviewedAmount = Number(form.get("reviewedAmount"));
      body.reviewNote = String(form.get("reviewNote") || "").trim();
      const reviewProof = String(form.get("reviewProof") || "").trim();
      if (reviewProof) body.reviewProof = reviewProof;
    }

    const confirmation = selected.action === "decline"
      ? "Decline this gift-card transaction? This action may affect the customer's payout."
      : "Approve this gift-card transaction and continue its payout workflow?";
    if (!window.confirm(confirmation)) return;

    setSubmitting(true);
    setActionError("");
    try {
      await adminApi(
        `/giftcard-transactions/${encodeURIComponent(id)}/${selected.action}`,
        { method: "PUT", body: JSON.stringify(body) },
      );
      setSelected(null);
      setMessage("Gift-card transaction review saved.");
      refresh();
    } catch (requestError) {
      setActionError(errorMessage(requestError));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <DataPage
        title="Gift card trades"
        active="/giftcards"
        endpoint="/giftcard-transactions"
        statusMessage={message}
        columns={[
          { label: "Reference", render: (row) => row.reference || row.transactionReference || row._id || "—" },
          {
            label: "User",
            render: (row) =>
              [row.userId?.firstname || row.userId?.firstName, row.userId?.lastname || row.userId?.lastName]
                .filter(Boolean)
                .join(" ") || row.userId?.email || "—",
          },
          { label: "Gift card", key: "giftCardId.name" },
          { label: "Trade type", key: "tradeType" },
          { label: "Status", key: "status" },
          { label: "Amount", render: (row) => row.amount == null ? "—" : `₦${Number(row.amount).toLocaleString()}` },
        ]}
        renderActions={(row, refreshRows) => {
          const status = String(row.status || "").toLowerCase();
          const actions: GiftCardReviewAction[] =
            status === "pending"
              ? ["approve", "decline"]
              : status === "s.approved"
                ? ["second-approve"]
                : [];
          if (actions.length === 0) return "—";
          return (
            <div className="row-actions">
              {actions.map((action) => (
                <button
                  key={action}
                  className={action === "decline" ? "text-action danger-action" : "text-action"}
                  onClick={() => openAction(row, action, refreshRows)}
                >
                  {action === "second-approve" ? "Second approve" : action[0].toUpperCase() + action.slice(1)}
                </button>
              ))}
            </div>
          );
        }}
      />
      {selected && (
        <div className="modal-backdrop" role="presentation">
          <section className="admin-modal" role="dialog" aria-modal="true" aria-labelledby="giftcard-review-title">
            <div className="modal-heading">
              <h3 id="giftcard-review-title">
                {selected.action === "second-approve" ? "Second approval" : selected.action === "approve" ? "Approve transaction" : "Decline transaction"}
              </h3>
              <button className="icon-button" aria-label="Close form" onClick={() => setSelected(null)}>×</button>
            </div>
            <p className="review-reference">
              {selected.row.reference || selected.row.transactionReference || getEntityId(selected.row)}
              {" · "}{selected.row.giftCardId?.name || "Gift card"}
              {" · "}{selected.row.amount == null ? "Amount unavailable" : `₦${Number(selected.row.amount).toLocaleString()}`}
            </p>
            <form onSubmit={submitReview}>
              {selected.action === "approve" && (
                <label className="form-field">
                  <span>Review note (optional)</span>
                  <textarea name="reviewNote" maxLength={500} />
                </label>
              )}
              {selected.action === "decline" && (
                <>
                  <label className="form-field">
                    <span>Decline reason *</span>
                    <textarea name="declineNote" maxLength={500} required />
                  </label>
                  <label className="form-field">
                    <span>Additional prompt (optional)</span>
                    <textarea name="declinePrompt" maxLength={500} />
                  </label>
                  <label className="form-field">
                    <span>Proof URL (optional)</span>
                    <input name="declineProof" type="url" />
                  </label>
                </>
              )}
              {selected.action === "second-approve" && (
                <>
                  <label className="form-field">
                    <span>Reviewed payout amount *</span>
                    <input
                      name="reviewedAmount"
                      type="number"
                      min="0.01"
                      step="any"
                      defaultValue={selected.row.payableAmount ?? selected.row.amount ?? ""}
                      required
                    />
                  </label>
                  <label className="form-field">
                    <span>Review note *</span>
                    <textarea name="reviewNote" maxLength={500} required />
                  </label>
                  <label className="form-field">
                    <span>Review proof URL (optional)</span>
                    <input name="reviewProof" type="url" />
                  </label>
                </>
              )}
              {actionError && <div className="notice error-notice" role="alert">{actionError}</div>}
              <div className="modal-actions">
                <button type="button" className="secondary-action" onClick={() => setSelected(null)} disabled={submitting}>Cancel</button>
                <button type="submit" className="primary-action" disabled={submitting}>
                  {submitting ? "Submitting…" : selected.action === "decline" ? "Confirm decline" : "Confirm approval"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </>
  );
}

export function KycReviewPage() {
  const [selected, setSelected] = useState<{ row: RecordValue; refresh: () => void; details: RecordValue } | null>(null);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [reviewed, setReviewed] = useState(false);
  const [rejectionReason, setRejectionReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState("");
  const [message, setMessage] = useState("");

  async function openReview(row: RecordValue, refreshRows: () => void) {
    const userId = getEntityId(row);
    setLoadingDetails(true);
    setActionError("");
    setMessage("");
    setReviewed(false);
    setRejectionReason("");
    try {
      const response = await adminApi<RecordValue>(`/kyc/${encodeURIComponent(userId)}`);
      setSelected({ row, refresh: refreshRows, details: response.data || {} });
    } catch (requestError) {
      setActionError(errorMessage(requestError));
    } finally {
      setLoadingDetails(false);
    }
  }

  async function approve() {
    if (!selected || !reviewed) return;
    const userId = getEntityId(selected.row);
    if (!window.confirm("Approve this Tier 3 KYC submission? Approval may release the user's held deposits.")) return;
    setActionError("");
    setMessage("");
    setSubmitting(true);
    try {
      await adminApi(`/kyc/${encodeURIComponent(userId)}/approve`, { method: "POST" });
      setMessage("KYC submission approved.");
      selected.refresh();
      setSelected(null);
    } catch (requestError) {
      setActionError(errorMessage(requestError));
    } finally {
      setSubmitting(false);
    }
  }

  async function reject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || !reviewed) return;
    const userId = getEntityId(selected.row);
    if (!window.confirm("Reject this Tier 3 KYC submission?")) return;
    setSubmitting(true);
    setActionError("");
    try {
      await adminApi(`/kyc/${encodeURIComponent(userId)}/reject`, {
        method: "POST",
        body: JSON.stringify({ rejectionReason: rejectionReason.trim() }),
      });
      selected.refresh();
      setSelected(null);
      setRejectionReason("");
      setReviewed(false);
      setMessage("KYC submission rejected.");
    } catch (requestError) {
      setActionError(errorMessage(requestError));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <DataPage
        title="KYC review"
        active="/kyc"
        endpoint="/kyc/pending"
        statusMessage={message}
        statusError={actionError}
        headerAction={() => loadingDetails ? <span className="notice">Loading submission…</span> : null}
        columns={[
          {
            label: "Applicant",
            render: (row) =>
              [row.firstName || row.firstname, row.lastName || row.lastname]
                .filter(Boolean)
                .join(" ") || row.email || "—",
          },
          { label: "Email", key: "email" },
          { label: "Tier", render: (row) => row.kycTier || row.tier || row.kyc?.tier || "—" },
          { label: "Status", render: (row) => row.tier3Status || row.kycStatus || row.status || row.kyc?.status || "—" },
          { label: "Submitted", render: (row) => row.kycSubmittedAt || row.updatedAt || row.createdAt || "—" },
        ]}
        renderActions={(row, refreshRows) => (
          <div className="row-actions">
            <button className="text-action" disabled={submitting || loadingDetails} onClick={() => void openReview(row, refreshRows)}>Review details</button>
          </div>
        )}
      />
      {selected && (
        <div className="modal-backdrop" role="presentation">
          <section className="admin-modal kyc-review-modal" role="dialog" aria-modal="true" aria-labelledby="kyc-review-title">
            <div className="modal-heading">
              <h3 id="kyc-review-title">Review KYC submission</h3>
              <button className="icon-button" aria-label="Close review" onClick={() => !submitting && setSelected(null)}>×</button>
            </div>
            <p className="review-reference">
              {[selected.row.firstName || selected.row.firstname, selected.row.lastName || selected.row.lastname]
                .filter(Boolean)
                .join(" ") || selected.row.email || getEntityId(selected.row)}
            </p>
            <div className="kyc-details">
              {Object.entries(selected.details).map(([key, value]) => (
                <div className="kyc-detail-section" key={key}>
                  <h4>{key.replace(/([A-Z])/g, " $1").replace(/^./, (letter) => letter.toUpperCase())}</h4>
                  {renderKycDetail(value, key)}
                </div>
              ))}
            </div>
            <label className="form-checkbox">
              <input type="checkbox" checked={reviewed} onChange={(event) => setReviewed(event.target.checked)} />
              <span>I have reviewed the submitted identity details and documents.</span>
            </label>
            <form onSubmit={reject}>
              <label className="form-field">
                <span>Rejection reason (required only when rejecting)</span>
                <textarea
                  value={rejectionReason}
                  onChange={(event) => setRejectionReason(event.target.value)}
                  minLength={10}
                  maxLength={500}
                />
              </label>
              {actionError && <div className="notice error-notice" role="alert">{actionError}</div>}
              <div className="modal-actions">
                <button type="button" className="secondary-action" onClick={() => !submitting && setSelected(null)} disabled={submitting}>Close</button>
                <button type="button" className="primary-action" onClick={() => void approve()} disabled={submitting || !reviewed}>
                  {submitting ? "Submitting…" : "Approve"}
                </button>
                <button type="submit" className="primary-action danger-action" disabled={submitting || !reviewed || rejectionReason.trim().length < 10}>
                  {submitting ? "Submitting…" : "Reject"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </>
  );
}

function renderKycDetail(value: unknown, key: string): ReactNode {
  if (value === null || value === undefined || value === "") return <p className="data-footnote">Not provided</p>;
  if (Array.isArray(value)) {
    return <ul>{value.map((item, index) => <li key={`${key}-${index}`}>{renderKycDetail(item, `${key}-${index}`)}</li>)}</ul>;
  }
  if (typeof value === "object") {
    return (
      <dl>
        {Object.entries(value as RecordValue).map(([childKey, childValue]) => (
          <div key={`${key}-${childKey}`}>
            <dt>{childKey.replace(/([A-Z])/g, " $1")}</dt>
            <dd>{renderKycDetail(childValue, `${key}-${childKey}`)}</dd>
          </div>
        ))}
      </dl>
    );
  }
  if (typeof value === "string" && /^https?:\/\//i.test(value)) {
    return <a href={value} target="_blank" rel="noreferrer">{value}</a>;
  }
  if (typeof value === "boolean") return value ? "Yes" : "No";
  return String(value);
}

type ManagerKind =
  | "categories"
  | "giftcardProducts"
  | "providers"
  | "services"
  | "serviceTypes"
  | "products"
  | "alerts"
  | "banners"
  | "faqCategories"
  | "faqs"
  | "referralTerms"
  | "serviceCharges"
  | "discounts"
  | "referralBonuses"
  | "tradeBonuses"
  | "systemBanks"
  | "appVersions"
  | "leaderboardSeeds";
type FieldKind = "text" | "number" | "checkbox" | "textarea" | "select" | "multiselect" | "datetime-local";
type FormValue = string | boolean | string[];

interface Option {
  value: string;
  label: string;
}

interface FormField {
  name: string;
  payloadName?: string;
  label: string;
  type?: FieldKind;
  required?: boolean;
  createOnly?: boolean;
  defaultValue?: FormValue;
  options?: Option[];
  placeholder?: string;
  csv?: boolean;
}

interface StatusToggle {
  label: string;
  field: string;
  bodyKey: string;
  suffix: string;
}

interface ManagerRowAction {
  label: string;
  method: "POST" | "PUT" | "PATCH";
  suffix: string;
  confirm?: string;
  when?: (row: RecordValue) => boolean;
}

interface ManagerConfig {
  title: string;
  endpoint: string;
  columns: Column[];
  fields: FormField[];
  delete?: boolean;
  canCreate?: boolean;
  canEdit?: boolean;
  canEditRow?: (row: RecordValue) => boolean;
  updateMethod?: "PUT" | "POST" | "PATCH";
  toggles?: StatusToggle[];
  rowActions?: ManagerRowAction[];
  statusField?: {
    field: string;
    currentValue?: (row: RecordValue) => string;
    values: string[];
    suffix: string;
    bodyKey: string;
    method?: "PUT" | "PATCH";
    confirmOnChange?: boolean;
  };
}

function getOptions(data: unknown): Option[] {
  return extractRows(data).map((row) => ({
    value: getEntityId(row),
    label: String(row.name || row.code || row.iso2 || getEntityId(row)),
  })).filter((option) => option.value);
}

function getResourceConfig(
  kind: ManagerKind,
  options: { countries: Option[]; categories: Option[]; providers: Option[]; services: Option[]; serviceTypes: Option[]; faqCategories?: Option[] },
): ManagerConfig {
  if (kind === "leaderboardSeeds") {
    return {
      title: "Leaderboard seeds",
      endpoint: "/leaderboard-seed",
      columns: [
        { label: "Username", key: "username" },
        { label: "Email", key: "email" },
        { label: "Total amount", key: "totalAmount" },
        { label: "Transaction count", key: "transactionCount" },
      ],
      fields: [
        { name: "username", label: "Username", required: true },
        { name: "email", label: "Email" },
        { name: "totalAmount", label: "Total amount", type: "number", required: true },
        { name: "transactionCount", label: "Transaction count", type: "number", required: true },
      ],
      updateMethod: "PATCH",
      delete: true,
    };
  }
  if (kind === "categories") {
    return {
      title: "Gift card categories",
      endpoint: "/giftcard-categories",
      columns: [
        { label: "Name", key: "name" },
        { label: "Provider", key: "providerId.name" },
        { label: "Countries", key: "countries" },
        { label: "Products", key: "productCount" },
        { label: "Active", key: "isActive" },
      ],
      fields: [
        { name: "providerId", label: "Provider", type: "select", required: true, createOnly: true, options: options.providers },
        { name: "name", label: "Category name", required: true },
        { name: "countries", label: "Countries", type: "multiselect", required: true, options: options.countries },
        { name: "icon", label: "Icon URL" },
        { name: "saleTerm", label: "Sale terms", type: "textarea" },
        { name: "saleActivated", label: "Sale enabled", type: "checkbox", defaultValue: false },
        { name: "isActive", label: "Active", type: "checkbox", defaultValue: true },
      ],
      updateMethod: "PUT",
      delete: true,
      toggles: [
        { label: "category", field: "isActive", bodyKey: "isActive", suffix: "status" },
        { label: "sales", field: "saleActivated", bodyKey: "saleActivated", suffix: "status/sale-activation" },
      ],
    };
  }
  if (kind === "giftcardProducts") {
    return {
      title: "Gift card products",
      endpoint: "/giftcard-products",
      columns: [
        { label: "Name", key: "name" },
        { label: "Category", key: "categoryId.name" },
        { label: "Country", key: "countryId.name" },
        { label: "Sell rate", key: "sellRate" },
        { label: "Active", key: "isActive" },
        { label: "Sales enabled", key: "saleActivated" },
      ],
      fields: [
        { name: "categoryId", label: "Category", type: "select", required: true, options: options.categories },
        { name: "name", label: "Product name", required: true },
        { name: "countryId", label: "Country", type: "select", options: [{ value: "", label: "Not specified" }, ...options.countries] },
        { name: "sellRate", label: "Sell rate", type: "number" },
        { name: "sellMinAmount", label: "Minimum sell amount", type: "number" },
        { name: "sellMaxAmount", label: "Maximum sell amount", type: "number" },
        { name: "commissionType", label: "Commission type", type: "select", defaultValue: "percentage", options: [{ value: "percentage", label: "Percentage" }, { value: "flat", label: "Flat" }] },
        { name: "commisionValue", label: "Commission value", type: "number" },
        { name: "isActive", label: "Active", type: "checkbox", defaultValue: true },
      ],
      updateMethod: "PUT",
      delete: true,
      toggles: [
        { label: "product", field: "isActive", bodyKey: "isActive", suffix: "status" },
        { label: "sales", field: "saleActivated", bodyKey: "saleActivated", suffix: "status/sale-activation" },
      ],
    };
  }
  if (kind === "providers") {
    return {
      title: "Providers",
      endpoint: "/providers",
      columns: [
        { label: "Name", key: "name" },
        { label: "Code", key: "code" },
        { label: "Service types", key: "serviceType" },
        { label: "Active", key: "isActive" },
        { label: "Catalog sync", key: "hasSync" },
      ],
      fields: [
        { name: "name", label: "Provider name", required: true },
        { name: "logo", label: "Logo URL" },
        { name: "serviceType", payloadName: "serviceTypes", label: "Supported service types", type: "multiselect", options: options.serviceTypes, defaultValue: [] },
        { name: "hasSync", label: "Supports product sync", type: "checkbox", defaultValue: false },
        { name: "isActive", label: "Active", type: "checkbox", defaultValue: true },
      ],
      updateMethod: "POST",
      toggles: [{ label: "provider", field: "isActive", bodyKey: "isActive", suffix: "status" }],
      rowActions: [
        {
          label: "Sync catalog",
          method: "POST",
          suffix: "sync",
          confirm: "Sync this provider's product catalog now? Existing products may be updated.",
          when: (row) => Boolean(row.hasSync && row.isActive && ["npay", "prestmit", "reloadly"].includes(String(row.code || "").toLowerCase())),
        },
      ],
    };
  }
  if (kind === "services") {
    return {
      title: "Services",
      endpoint: "/services",
      columns: [
        { label: "Name", key: "name" },
        { label: "Code", key: "code" },
        { label: "Service type", key: "serviceTypeId.name" },
        { label: "Display order", key: "displayOrder" },
        { label: "Active", key: "isActive" },
      ],
      fields: [
        { name: "name", label: "Service name", required: true },
        { name: "serviceTypeId", label: "Service type", type: "select", required: true, options: options.serviceTypes },
        { name: "logo", label: "Logo URL" },
        { name: "displayOrder", label: "Display order", type: "number", defaultValue: "0" },
        { name: "isActive", label: "Active", type: "checkbox", defaultValue: true, createOnly: true },
      ],
      updateMethod: "PUT",
      toggles: [{ label: "service", field: "isActive", bodyKey: "isActive", suffix: "status" }],
    };
  }
  if (kind === "serviceTypes") {
    return {
      title: "Service types",
      endpoint: "/service-types",
      columns: [
        { label: "Name", key: "name" },
        { label: "Code", key: "code" },
        { label: "Description", key: "description" },
        { label: "Status", key: "status" },
        { label: "Display order", key: "displayOrder" },
      ],
      fields: [
        { name: "name", label: "Service type name", required: true },
        { name: "description", label: "Description", type: "textarea" },
        { name: "icon", label: "Icon URL" },
        { name: "status", label: "Initial status", type: "select", defaultValue: "active", createOnly: true, options: ["active", "coming-soon", "deactivated", "temporary-deactivated"].map((value) => ({ value, label: value })) },
      ],
      updateMethod: "PUT",
      statusField: {
        field: "status",
        bodyKey: "status",
        suffix: "status",
        values: ["active", "coming-soon", "deactivated", "temporary-deactivated"],
        confirmOnChange: true,
      },
    };
  }
  if (kind === "products") {
    return {
      title: "Service products",
      endpoint: "/products",
      columns: [
        { label: "Name", key: "name" },
        { label: "Code", key: "code" },
        { label: "Service", key: "serviceId.name" },
        { label: "Provider", key: "providerId.name" },
        { label: "Provider amount", key: "providerAmount" },
        { label: "Customer amount", key: "amount" },
        { label: "Active", key: "isActive" },
      ],
      fields: [
        { name: "serviceId", label: "Service", type: "select", required: true, options: options.services },
        { name: "providerId", label: "Provider", type: "select", required: true, options: options.providers },
        { name: "name", label: "Product name", required: true },
        { name: "code", label: "Product code", required: true },
        { name: "providerAmount", label: "Provider amount", type: "number", required: true },
        { name: "amount", label: "Customer amount", type: "number", required: true },
        { name: "apiAmount", label: "API amount", type: "number" },
        { name: "logo", label: "Logo URL" },
        { name: "validity", label: "Validity (days)" },
        { name: "description", label: "Description", type: "textarea" },
        { name: "isActive", label: "Active", type: "checkbox", defaultValue: true },
      ],
      updateMethod: "POST",
      delete: true,
      toggles: [{ label: "product", field: "isActive", bodyKey: "isActive", suffix: "status" }],
    };
  }
  if (kind === "alerts") {
    return {
      title: "Alerts",
      endpoint: "/alerts",
      columns: [
        { label: "Title", key: "title" },
        { label: "Audience", key: "target" },
        { label: "Channels", render: (row) => displayValue(row.channels) },
        { label: "Status", key: "status" },
        { label: "Created", key: "createdAt" },
      ],
      fields: [
        { name: "title", label: "Title", required: true },
        { name: "body", label: "Message", type: "textarea", required: true },
        { name: "target", label: "Audience", type: "select", required: true, defaultValue: "all", options: ["all", "verified", "phone-verified", "email-verified", "profile-completed", "specific"].map((value) => ({ value, label: value })) },
        { name: "users", label: "Specific user IDs (comma-separated, 24-character IDs)", type: "textarea", csv: true, placeholder: "Required only for a specific audience" },
        { name: "channels", label: "Channels", type: "multiselect", required: true, defaultValue: ["push"], options: ["email", "sms", "push", "in_app"].map((value) => ({ value, label: value })) },
        { name: "dispatchTime", label: "Schedule time", type: "datetime-local" },
        { name: "isImmediate", label: "Dispatch immediately", type: "checkbox", defaultValue: false },
        { name: "isPersonalised", label: "Personalise message", type: "checkbox", defaultValue: false },
        { name: "status", label: "Initial status", type: "select", defaultValue: "pending", createOnly: true, options: ["pending", "sent", "failed"].map((value) => ({ value, label: value })) },
      ],
      updateMethod: "PUT",
      delete: true,
      canEditRow: (row) => row.status !== "sent" && row.status !== "dispatching",
      rowActions: [
        { label: "Dispatch now", method: "POST", suffix: "dispatch", confirm: "Dispatch this alert to its selected audience?", when: (row) => row.status === "pending" || row.status === "failed" },
        { label: "Redispatch", method: "POST", suffix: "redispatch", confirm: "Redispatch this alert to its selected audience?", when: (row) => row.status === "sent" },
        { label: "Restore", method: "PUT", suffix: "restore", confirm: "Restore this deleted alert?", when: (row) => Boolean(row.deletedAt) },
      ],
    };
  }
  if (kind === "banners") {
    return {
      title: "Banners",
      endpoint: "/banners",
      columns: [
        { label: "Name", key: "name" },
        { label: "Preview image", key: "previewImageUrl" },
        { label: "Featured image", key: "featuredImageUrl" },
        { label: "Priority", key: "priority" },
        { label: "Active", key: "isActive" },
      ],
      fields: [
        { name: "name", label: "Banner name" },
        { name: "previewImageUrl", label: "Preview image URL", required: true },
        { name: "featuredImageUrl", label: "Featured image URL", required: true },
        { name: "target", label: "Target URL" },
        { name: "link", label: "Target link" },
      ],
      updateMethod: "PUT",
      delete: true,
      toggles: [{ label: "banner", field: "isActive", bodyKey: "isActive", suffix: "status" }],
    };
  }
  if (kind === "faqCategories") {
    return {
      title: "FAQ categories",
      endpoint: "/faqs/categories",
      columns: [
        { label: "Name", key: "name" },
        { label: "Active", key: "isActive" },
      ],
      fields: [
        { name: "name", label: "Category name", required: true },
        { name: "isActive", label: "Active", type: "checkbox", defaultValue: true },
      ],
      updateMethod: "POST",
      delete: true,
      toggles: [{ label: "FAQ category", field: "isActive", bodyKey: "isActive", suffix: "status" }],
    };
  }
  if (kind === "faqs") {
    return {
      title: "FAQs",
      endpoint: "/faqs",
      columns: [
        { label: "Question", key: "question" },
        { label: "Category", key: "faqCategoryId.name" },
        { label: "Active", key: "isActive" },
      ],
      fields: [
        { name: "question", label: "Question", required: true },
        { name: "answer", label: "Answer", type: "textarea", required: true },
        { name: "faqCategoryId", label: "Category", type: "select", required: true, options: options.faqCategories || [] },
        { name: "isActive", label: "Active", type: "checkbox", defaultValue: true },
      ],
      updateMethod: "POST",
      delete: true,
    };
  }
  if (kind === "referralTerms") {
    return {
      title: "Referral terms",
      endpoint: "/referral-terms",
      columns: [
        { label: "Title", key: "title" },
        { label: "Created", key: "createdAt" },
        { label: "Updated", key: "updatedAt" },
      ],
      fields: [
        { name: "title", label: "Title", required: true },
        { name: "body", label: "Terms", type: "textarea", required: true },
      ],
      updateMethod: "PUT",
      delete: true,
    };
  }
  if (kind === "serviceCharges") {
    return {
      title: "Service charges",
      endpoint: "/service-charges",
      columns: [
        { label: "Name", key: "name" },
        { label: "Code", key: "code" },
        { label: "Type", key: "type" },
        { label: "Value", key: "value" },
        { label: "Cap", key: "cap" },
      ],
      fields: [
        { name: "name", label: "Charge name" },
        { name: "type", label: "Type", type: "select", options: ["percentage", "flat"].map((value) => ({ value, label: value })) },
        { name: "value", label: "Value", type: "number" },
        { name: "cap", label: "Percentage cap", type: "number" },
        { name: "details", label: "Details", type: "textarea" },
      ],
      canCreate: false,
      canEdit: true,
      updateMethod: "PUT",
    };
  }
  if (kind === "discounts") {
    return {
      title: "Discounts",
      endpoint: "/discounts",
      columns: [
        { label: "Name", key: "name" },
        { label: "Code", key: "code" },
        { label: "Type", key: "type" },
        { label: "Value", key: "value" },
        { label: "Active", key: "active" },
      ],
      fields: [
        { name: "code", label: "Code", required: true, createOnly: true },
        { name: "name", label: "Name" },
        { name: "type", label: "Type", type: "select", required: true, options: ["percentage", "flat"].map((value) => ({ value, label: value })) },
        { name: "value", label: "Value", type: "number", required: true },
        { name: "cap", label: "Percentage cap", type: "number" },
        { name: "active", label: "Active", type: "checkbox", defaultValue: true },
      ],
      updateMethod: "PUT",
      delete: true,
      toggles: [{ label: "discount", field: "active", bodyKey: "active", suffix: "status" }],
    };
  }
  if (kind === "referralBonuses") {
    return {
      title: "Referral bonuses",
      endpoint: "/referral-bonuses",
      columns: [
        { label: "Name", key: "name" },
        { label: "User type", key: "userType" },
        { label: "Bonus", render: (row) => `${displayValue(row.value)} ${row.bonusType || ""}` },
        { label: "Threshold", key: "threshold" },
        { label: "Active", key: "isActive" },
      ],
      fields: [
        { name: "name", label: "Name", required: true },
        { name: "userType", label: "User type", type: "select", options: ["regular", "influencer", "micro-influencer"].map((value) => ({ value, label: value })) },
        { name: "bonusType", label: "Bonus type", type: "select", required: true, options: ["flat", "percentage"].map((value) => ({ value, label: value })) },
        { name: "value", label: "Value", type: "number", required: true },
        { name: "threshold", label: "Threshold", type: "number", required: true },
        { name: "description", label: "Description", type: "textarea" },
        { name: "isActive", label: "Active", type: "checkbox", defaultValue: true },
      ],
      updateMethod: "PUT",
    };
  }
  if (kind === "tradeBonuses") {
    return {
      title: "Trade bonuses",
      endpoint: "/trade-bonuses",
      columns: [
        { label: "Name", key: "name" },
        { label: "Required amount", key: "amountRequired" },
        { label: "Type", key: "bonusType" },
        { label: "Value", key: "value" },
        { label: "Active", key: "isActive" },
      ],
      fields: [
        { name: "name", label: "Name", required: true },
        { name: "description", label: "Description", type: "textarea" },
        { name: "amountRequired", label: "Required amount", type: "number", required: true },
        { name: "bonusType", label: "Bonus type", type: "select", required: true, options: ["flat", "percentage"].map((value) => ({ value, label: value })) },
        { name: "value", label: "Value", type: "number", required: true },
        { name: "maxCashbackAmount", label: "Maximum cashback", type: "number" },
        { name: "startDate", label: "Start time", type: "datetime-local" },
        { name: "endDate", label: "End time", type: "datetime-local" },
        { name: "isActive", label: "Active", type: "checkbox", defaultValue: true },
      ],
      updateMethod: "PUT",
      delete: true,
    };
  }
  if (kind === "systemBanks") {
    return {
      title: "System bank accounts",
      endpoint: "/bank-accounts",
      columns: [
        { label: "Account name", key: "accountName" },
        { label: "Account number", key: "accountNumber" },
        { label: "Bank", key: "bankName" },
        { label: "Active", key: "isActive" },
      ],
      fields: [
        { name: "accountName", label: "Account name", required: true },
        { name: "accountNumber", label: "Account number", required: true },
        { name: "bankCode", label: "Bank code" },
        { name: "isActive", label: "Active", type: "checkbox", defaultValue: true },
      ],
      canEdit: false,
      delete: true,
      statusField: {
        field: "isActive",
        currentValue: (row) => row.isActive ? "active" : "inactive",
        bodyKey: "isActive",
        suffix: "status",
        method: "PATCH",
        values: ["active", "inactive"],
      },
    };
  }
  return {
    title: "App versions",
    endpoint: "/app-versions",
    columns: [
      { label: "Platform", key: "platform" },
      { label: "Version", key: "version" },
      { label: "Build", key: "buildNumber" },
      { label: "Required", key: "isRequired" },
      { label: "Force update", key: "isForceUpdate" },
    ],
    fields: [
      { name: "platform", label: "Platform", type: "select", required: true, createOnly: true, options: ["Android", "iOS"].map((value) => ({ value, label: value })) },
      { name: "version", label: "Version" },
      { name: "buildNumber", label: "Build number", type: "number" },
      { name: "storeLink", label: "Store link" },
      { name: "isRequired", label: "Required update", type: "checkbox", defaultValue: false },
      { name: "isForceUpdate", label: "Force update", type: "checkbox", defaultValue: false },
    ],
    updateMethod: "PUT",
    delete: true,
  };
}

function optionsFor(kind: ManagerKind): Promise<Partial<Record<"countries" | "categories" | "providers" | "services" | "serviceTypes" | "faqCategories", Option[]>>> {
  const requests: Array<Promise<[string, Option[]]>> = [];
  const addAdminOptions = (key: "categories" | "providers" | "services" | "serviceTypes" | "faqCategories", path: string) => {
    requests.push(adminApi<unknown>(`${path}?page=1&limit=100`).then((response) => [key, getOptions(response.data)]));
  };
  if (kind === "categories") {
    addAdminOptions("providers", "/providers");
    requests.push(referenceApi<unknown>("/reference/countries?limit=100").then((response) => ["countries", getOptions(response.data)]));
  } else if (kind === "giftcardProducts") {
    addAdminOptions("categories", "/giftcard-categories");
    addAdminOptions("providers", "/providers");
    requests.push(referenceApi<unknown>("/reference/countries?limit=100").then((response) => ["countries", getOptions(response.data)]));
  } else if (kind === "services") {
    addAdminOptions("serviceTypes", "/service-types");
  } else if (kind === "providers") {
    addAdminOptions("serviceTypes", "/service-types");
  } else if (kind === "products") {
    addAdminOptions("services", "/services");
    addAdminOptions("providers", "/providers");
  } else if (kind === "faqs") {
    addAdminOptions("faqCategories", "/faqs/categories");
  }
  return Promise.all(requests).then((entries) => Object.fromEntries(entries));
}

function initialValues(fields: FormField[], row?: RecordValue): Record<string, FormValue> {
  return Object.fromEntries(fields.map((field) => {
    if (!row) return [field.name, field.defaultValue ?? (field.type === "checkbox" ? false : field.type === "multiselect" ? [] : "")];
    const value = row[field.name];
    if (field.type === "multiselect") {
      return [field.name, Array.isArray(value) ? value.map(getEntityId).filter(Boolean) : []];
    }
    if (field.type === "select" && value && typeof value === "object") {
      return [field.name, getEntityId(value)];
    }
    return [field.name, value ?? field.defaultValue ?? (field.type === "checkbox" ? false : "")];
  }));
}

function makePayload(values: Record<string, FormValue>, fields: FormField[], editing: boolean): RecordValue {
  const payload: RecordValue = {};
  for (const field of fields) {
    if (editing && field.createOnly) continue;
    const value = values[field.name];
    if (field.type === "number") {
      if (value !== "")       payload[field.payloadName || field.name] = Number(value);
    } else if (field.csv) {
      const entries = String(value).split(/[\n,]/).map((entry) => entry.trim()).filter(Boolean);
      if (entries.length) payload[field.payloadName || field.name] = entries;
    } else if (field.type === "multiselect") {
      payload[field.payloadName || field.name] = Array.isArray(value) ? value : [];
    } else if (field.type === "checkbox") {
      payload[field.payloadName || field.name] = Boolean(value);
    } else if (field.type === "datetime-local" && value !== "") {
      payload[field.payloadName || field.name] = new Date(String(value)).toISOString();
    } else if (value !== "") {
      payload[field.payloadName || field.name] = value;
    }
  }
  return payload;
}

function ResourceManager({ kind }: { kind: ManagerKind }) {
  const [options, setOptions] = useState<{ countries: Option[]; categories: Option[]; providers: Option[]; services: Option[]; serviceTypes: Option[]; faqCategories: Option[] }>({
    countries: [], categories: [], providers: [], services: [], serviceTypes: [], faqCategories: [],
  });
  const [optionsError, setOptionsError] = useState("");
  const [result, setResult] = useState<PageResult>({ rows: [], total: 0, totalPages: 1 });
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [providerFilter, setProviderFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [editing, setEditing] = useState<RecordValue | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [formValues, setFormValues] = useState<Record<string, FormValue>>({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [bankVerificationKey, setBankVerificationKey] = useState("");
  const [bankVerificationMessage, setBankVerificationMessage] = useState("");

  const config = useMemo(() => getResourceConfig(kind, options), [kind, options]);
  const fields = useMemo(
    () => config.fields.filter((field) => !(editing && field.createOnly)),
    [config.fields, editing],
  );

  useEffect(() => {
    let active = true;
    optionsFor(kind)
      .then((loaded) => {
        if (active) {
          setOptions((current) => ({ ...current, ...loaded }));
          setOptionsError("");
        }
      })
      .catch((requestError: unknown) => {
        if (active) setOptionsError(errorMessage(requestError));
      });
    return () => {
      active = false;
    };
  }, [kind]);

  useEffect(() => {
    let active = true;
    const query = new URLSearchParams({ page: String(page), limit: "20" });
    if (search) query.set("search", search);
    if (providerFilter && (kind === "categories" || kind === "giftcardProducts")) {
      query.set("providerId", providerFilter);
    }
    setLoading(true);
    setLoadError("");
    adminApi<unknown>(`${config.endpoint}?${query.toString()}`)
      .then((response) => {
        if (active) setResult(getPageResult(response.data, response.pagination, page));
      })
      .catch((requestError: unknown) => {
        if (active) setLoadError(errorMessage(requestError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [config.endpoint, page, search, providerFilter, kind, refreshKey]);

  function openForm(row?: RecordValue) {
    setEditing(row || null);
    setFormOpen(true);
    setFormValues(initialValues(config.fields, row));
    setFormError("");
    setActionError("");
    setNotice("");
    setBankVerificationKey("");
    setBankVerificationMessage("");
  }

  function closeForm() {
    if (!saving) {
      setEditing(null);
      setFormOpen(false);
      setFormValues({});
    }
  }

  async function saveForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (kind === "systemBanks" && !editing) {
      const currentKey = `${formValues.bankCode || ""}:${formValues.accountNumber || ""}`;
      if (!formValues.bankCode || bankVerificationKey !== currentKey) {
        setFormError("Verify the bank account before adding it.");
        return;
      }
    }
    if (kind === "alerts" && Boolean(formValues.isImmediate) && !window.confirm(
      `Send this alert immediately to the selected ${String(formValues.target || "audience")} audience? This may notify real users.`,
    )) return;
    setSaving(true);
    setFormError("");
    try {
      const id = getEntityId(editing);
      const path = editing ? `${config.endpoint}/${encodeURIComponent(id)}` : config.endpoint;
      await adminApi(path, {
        method: editing ? (config.updateMethod || "PUT") : "POST",
        body: JSON.stringify(makePayload(formValues, config.fields, Boolean(editing))),
      });
      setEditing(null);
      setFormOpen(false);
      setNotice(`${singularLabelForTitle(config.title)} ${editing ? "updated" : "created"} successfully.`);
      setRefreshKey((key) => key + 1);
    } catch (requestError) {
      setFormError(errorMessage(requestError));
    } finally {
      setSaving(false);
    }
  }

  async function verifyBankAccount() {
    const bankCode = String(formValues.bankCode || "").trim();
    const accountNumber = String(formValues.accountNumber || "").trim();
    if (!bankCode || !accountNumber) {
      setFormError("Enter both a bank code and account number before verification.");
      return;
    }
    setSaving(true);
    setFormError("");
    setBankVerificationMessage("");
    try {
      const response = await adminApi<RecordValue>("/bank-accounts/verify", {
        method: "POST",
        body: JSON.stringify({ bankCode, accountNumber }),
      });
      const accountName = String(response.data?.accountName || response.data?.account_name || "").trim();
      if (!accountName) throw new Error("The verification response did not include an account name.");
      setFormValues((values) => ({ ...values, accountName }));
      setBankVerificationKey(`${bankCode}:${accountNumber}`);
      setBankVerificationMessage(`Verified account name: ${accountName}`);
    } catch (requestError) {
      setFormError(errorMessage(requestError));
    } finally {
      setSaving(false);
    }
  }

  async function toggleField(row: RecordValue, toggle: StatusToggle) {
    const id = getEntityId(row);
    const next = !Boolean(row[toggle.field]);
    if (!window.confirm(`${next ? "Enable" : "Disable"} ${toggle.label} "${row.name || row.code || id}"?`)) return;
    setBusyId(id);
    setActionError("");
    setNotice("");
    try {
      await adminApi(`${config.endpoint}/${encodeURIComponent(id)}/${toggle.suffix}`, {
        method: "PUT",
        body: JSON.stringify({ [toggle.bodyKey]: next }),
      });
      setNotice(`${toggle.label} status updated.`);
      setRefreshKey((key) => key + 1);
    } catch (requestError) {
      setActionError(errorMessage(requestError));
    } finally {
      setBusyId("");
    }
  }

  async function changeStatus(row: RecordValue, value: string) {
    const id = getEntityId(row);
    const statusField = config.statusField;
    if (!statusField || value === (statusField.currentValue?.(row) ?? String(row[statusField.field] || ""))) return;
    if (config.statusField?.confirmOnChange && !window.confirm(`Change status for "${row.name || row.code}" to ${value}? This can cascade to its services and products.`)) return;
    setBusyId(id);
    setActionError("");
    try {
      await adminApi(`${config.endpoint}/${encodeURIComponent(id)}/${statusField.suffix}`, {
        method: statusField.method || "PUT",
        body: JSON.stringify({ [statusField.bodyKey]: value }),
      });
      setNotice("Status updated.");
      setRefreshKey((key) => key + 1);
    } catch (requestError) {
      setActionError(errorMessage(requestError));
    } finally {
      setBusyId("");
    }
  }

  async function runRowAction(row: RecordValue, action: ManagerRowAction) {
    const id = getEntityId(row);
    if (action.confirm && !window.confirm(action.confirm)) return;
    setBusyId(id);
    setActionError("");
    setNotice("");
    try {
      await adminApi(`${config.endpoint}/${encodeURIComponent(id)}/${action.suffix}`, {
        method: action.method,
      });
      setNotice(`${action.label} completed successfully.`);
      setRefreshKey((key) => key + 1);
    } catch (requestError) {
      setActionError(errorMessage(requestError));
    } finally {
      setBusyId("");
    }
  }

  async function deleteRow(row: RecordValue) {
    const id = getEntityId(row);
    const name = row.name || row.code || id;
    const confirmation = kind === "categories"
      ? `Delete category "${name}"? Its products will also be removed from the active catalog.`
      : `Delete ${singularLabelForTitle(config.title)} "${name}"?`;
    if (!window.confirm(confirmation)) return;
    setBusyId(id);
    setActionError("");
    setNotice("");
    try {
      await adminApi(`${config.endpoint}/${encodeURIComponent(id)}`, { method: "DELETE" });
      setNotice("Record deleted.");
      setRefreshKey((key) => key + 1);
    } catch (requestError) {
      setActionError(errorMessage(requestError));
    } finally {
      setBusyId("");
    }
  }

  function applySearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  }

  const activePath: Record<ManagerKind, string> = {
    categories: "/giftcard-categories",
    giftcardProducts: "/giftcard-products",
    providers: "/providers",
    services: "/services",
    serviceTypes: "/service-types",
    products: "/products",
    alerts: "/alerts",
    banners: "/banners",
    faqCategories: "/faq-categories",
    faqs: "/faqs",
    referralTerms: "/referral-terms",
    serviceCharges: "/service-charges",
    discounts: "/discounts",
    referralBonuses: "/referral-bonuses",
    tradeBonuses: "/trade-bonuses",
    systemBanks: "/bank-accounts",
    appVersions: "/app-versions",
    leaderboardSeeds: "/leaderboard-seed",
  };

  return (
    <AdminShell title={config.title} active={activePath[kind]}>
      <AdminPageTitle
        title={config.title}
        description={descriptionForTitle(config.title)}
        action={
          config.canCreate === false ? undefined : (
            <button className="primary-action" onClick={() => openForm()}>
              Add {singularLabelForTitle(config.title)}
            </button>
          )
        }
      />
      {notice && <div className="notice success-notice" role="status">{notice}</div>}
      {actionError && <div className="notice error-notice" role="alert">{actionError}</div>}
      {optionsError && <div className="notice error-notice" role="alert">Related options could not be loaded: {optionsError}</div>}
      <section className="admin-panel data-panel" aria-busy={loading}>
        <form className="table-toolbar" onSubmit={applySearch}>
          <b>{loadError
            ? `Unable to load ${countNounForTitle(config.title)}`
            : loading && result.rows.length === 0
              ? "Loading…"
              : `${formatCount(result.total)} ${countNounForTitle(config.title)}`}</b>
          <div className="table-toolbar-tools">
            {(kind === "categories" || kind === "giftcardProducts") && (
              <label className="catalog-provider-filter">
                <span>Provider</span>
                <select value={providerFilter} onChange={(event) => {
                  setProviderFilter(event.target.value);
                  setPage(1);
                }}>
                  <option value="">All providers</option>
                  {options.providers.map((provider) => <option value={provider.value} key={provider.value}>{provider.label}</option>)}
                </select>
              </label>
            )}
            <div className="toolbar-search">
            <input
              type="search"
              aria-label={`Search ${config.title}`}
              placeholder={`Search ${countNounForTitle(config.title)}`}
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
            />
            <button type="submit" className="secondary-action"><Search size={14} /> Search</button>
            <button type="button" className="secondary-action" aria-label={`Refresh ${countNounForTitle(config.title)}`} title={`Refresh ${countNounForTitle(config.title)}`} onClick={() => setRefreshKey((key) => key + 1)} disabled={loading}>
              <RefreshCw size={14} />
            </button>
            </div>
          </div>
        </form>
        {loading && result.rows.length > 0 && <div className="table-progress" aria-hidden="true" />}
        {loadError && (
          <div className="notice error-notice" role="alert">
            <span>{loadError}</span>
            <button className="secondary-action" onClick={() => setRefreshKey((key) => key + 1)}>Retry</button>
          </div>
        )}
        {loading && result.rows.length === 0 && !loadError && (
          <TableSkeleton columns={config.columns.length + 1} />
        )}
        {!loading && !loadError && result.rows.length === 0 && (
          <div className="empty-state">No {countNounForTitle(config.title)} found.</div>
        )}
        {!loadError && result.rows.length > 0 && (
          <>
            <div className="table-scroll">
              <table className="admin-table">
                <thead>
                  <tr>
                    {config.columns.map((column) => <th key={column.label}>{column.label}</th>)}
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {result.rows.map((row, index) => {
                    const id = getEntityId(row);
                    return (
                      <tr key={id || index}>
                        {config.columns.map((column) => (
                          <td key={column.label}>
                            {column.render ? column.render(row) : displayValue(column.key ? getPath(row, column.key) : undefined)}
                          </td>
                        ))}
                        <td>
                          <div className="row-actions">
                            {config.canEdit !== false && (!config.canEditRow || config.canEditRow(row)) && (
                              <button className="text-action" onClick={() => openForm(row)}>Edit</button>
                            )}
                            {config.toggles?.map((toggle) => (
                              <button
                                key={toggle.field}
                                className="text-action"
                                disabled={busyId === id}
                                onClick={() => void toggleField(row, toggle)}
                              >
                                {row[toggle.field] ? `Disable ${toggle.label}` : `Enable ${toggle.label}`}
                              </button>
                            ))}
                            {config.statusField && (
                              <select
                                aria-label={`Change status for ${row.name || row.code}`}
                                value={config.statusField.currentValue?.(row) ?? String(row[config.statusField.field] || "")}
                                disabled={busyId === id}
                                onChange={(event) => void changeStatus(row, event.target.value)}
                              >
                                {config.statusField.values.map((value) => <option key={value} value={value}>{value}</option>)}
                              </select>
                            )}
                            {config.rowActions?.filter((action) => !action.when || action.when(row)).map((action) => (
                              <button key={action.suffix} className="text-action" disabled={busyId === id} onClick={() => void runRowAction(row, action)}>
                                {action.label}
                              </button>
                            ))}
                            {config.delete && <button className="text-action danger-action" disabled={busyId === id} onClick={() => void deleteRow(row)}>Delete</button>}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {result.totalPages > 1 && (
              <div className="pagination">
                <span>{(page - 1) * 20 + 1}–{Math.min(page * 20, result.total)} of {formatCount(result.total)}</span>
                <div>
                  <button className="secondary-action" disabled={page <= 1 || loading} onClick={() => setPage((value) => value - 1)}>Previous</button>
                  <button className="secondary-action" disabled={page >= result.totalPages || loading} onClick={() => setPage((value) => value + 1)}>Next</button>
                </div>
              </div>
            )}
          </>
        )}
      </section>
      {formOpen && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) closeForm();
        }}>
          <section className="admin-modal" role="dialog" aria-modal="true" aria-labelledby="manager-form-title">
            <div className="modal-heading">
              <h3 id="manager-form-title">{editing ? "Edit" : "Add"} {singularLabelForTitle(config.title)}</h3>
              <button className="icon-button" aria-label="Close form" onClick={closeForm}>×</button>
            </div>
            <form onSubmit={saveForm}>
              {fields.map((field) => (
                <label className={field.type === "checkbox" ? "form-checkbox" : "form-field"} key={field.name}>
                  {field.type === "checkbox" ? (
                    <>
                      <input
                        type="checkbox"
                        checked={Boolean(formValues[field.name])}
                        onChange={(event) => setFormValues((values) => ({ ...values, [field.name]: event.target.checked }))}
                      />
                      <span>{field.label}</span>
                    </>
                  ) : (
                    <>
                      <span>{field.label}{field.required && " *"}</span>
                      {field.type === "textarea" ? (
                        <textarea
                          required={field.required}
                          value={String(formValues[field.name] ?? "")}
                          onChange={(event) => setFormValues((values) => ({ ...values, [field.name]: event.target.value }))}
                        />
                      ) : field.type === "select" ? (
                        <select
                          required={field.required}
                          value={String(formValues[field.name] ?? "")}
                          onChange={(event) => setFormValues((values) => ({ ...values, [field.name]: event.target.value }))}
                        >
                          <option value="">Select…</option>
                          {(field.options || []).map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                        </select>
                      ) : field.type === "multiselect" ? (
                        <select
                          multiple
                          required={field.required}
                          value={Array.isArray(formValues[field.name]) ? formValues[field.name] as string[] : []}
                          onChange={(event) => {
                            const selectedValues = Array.from(
                              event.currentTarget.selectedOptions,
                              (option) => option.value,
                            );
                            setFormValues((values) => ({
                              ...values,
                              [field.name]: selectedValues,
                            }));
                          }}
                        >
                          {(field.options || []).map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                        </select>
                      ) : (
                        <input
                          type={field.type || "text"}
                          required={field.required}
                          disabled={kind === "systemBanks" && field.name === "accountName" && !editing}
                          min={field.type === "number" ? "0" : undefined}
                          step={field.type === "number" ? "any" : undefined}
                          placeholder={field.placeholder}
                          value={String(formValues[field.name] ?? "")}
                          onChange={(event) => {
                            if (kind === "systemBanks" && (field.name === "bankCode" || field.name === "accountNumber")) {
                              setBankVerificationKey("");
                              setBankVerificationMessage("");
                            }
                            setFormValues((values) => ({ ...values, [field.name]: event.target.value }));
                          }}
                        />
                      )}
                    </>
                  )}
                </label>
              ))}
              {kind === "systemBanks" && !editing && (
                <>
                  <button type="button" className="secondary-action" onClick={() => void verifyBankAccount()} disabled={saving}>
                    {saving ? "Verifying…" : "Verify bank account"}
                  </button>
                  {bankVerificationMessage && <div className="notice success-notice" role="status">{bankVerificationMessage}</div>}
                </>
              )}
              {formError && <div className="notice error-notice" role="alert">{formError}</div>}
              <div className="modal-actions">
                <button type="button" className="secondary-action" onClick={closeForm} disabled={saving}>Cancel</button>
                <button type="submit" className="primary-action" disabled={saving}>{saving ? "Saving…" : "Save changes"}</button>
              </div>
            </form>
          </section>
        </div>
      )}
    </AdminShell>
  );
}

export function ManagementPage({ kind }: { kind: ManagerKind }) {
  return <ResourceManager key={kind} kind={kind} />;
}

export function SettingsPage() {
  const [profile, setProfile] = useState<RecordValue>({});
  const [loading, setLoading] = useState(true);
  const [profileError, setProfileError] = useState("");
  const [profileMessage, setProfileMessage] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [passwordMessage, setPasswordMessage] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [twoFactorSetup, setTwoFactorSetup] = useState<RecordValue | null>(null);
  const [twoFactorError, setTwoFactorError] = useState("");
  const [twoFactorMessage, setTwoFactorMessage] = useState("");
  const [savingTwoFactor, setSavingTwoFactor] = useState(false);

  useEffect(() => {
    let active = true;
    adminApi<RecordValue>("/profile")
      .then((response) => {
        if (active) setProfile(response.data || {});
      })
      .catch((requestError: unknown) => {
        if (active) setProfileError(errorMessage(requestError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSavingProfile(true);
    setProfileError("");
    setProfileMessage("");
    try {
      const response = await adminApi<RecordValue>("/profile", {
        method: "PATCH",
        body: JSON.stringify({
          firstName: profile.firstName,
          lastName: profile.lastName,
          phone: profile.phone,
        }),
      });
      const updatedProfile = response.data || profile;
      setProfile(updatedProfile);
      localStorage.setItem("paymint_admin", JSON.stringify(updatedProfile));
      setProfileMessage(response.message || "Profile saved.");
    } catch (requestError) {
      setProfileError(errorMessage(requestError));
    } finally {
      setSavingProfile(false);
    }
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    setSavingPassword(true);
    setPasswordError("");
    setPasswordMessage("");
    const form = new FormData(event.currentTarget);
    const currentPassword = String(form.get("currentPassword") || "");
    const newPassword = String(form.get("newPassword") || "");
    const confirmPassword = String(form.get("confirmPassword") || "");
    if (newPassword !== confirmPassword) {
      setPasswordError("The new password and confirmation do not match.");
      setSavingPassword(false);
      return;
    }
    try {
      const response = await adminApi("/profile/change-password", {
        method: "PATCH",
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      formElement.reset();
      setPasswordMessage(response.message || "Password changed.");
    } catch (requestError) {
      setPasswordError(errorMessage(requestError));
    } finally {
      setSavingPassword(false);
    }
  }

  async function setupTwoFactor() {
    setSavingTwoFactor(true);
    setTwoFactorError("");
    setTwoFactorMessage("");
    try {
      const response = await adminApi<RecordValue>("/profile/2fa/setup", { method: "POST" });
      setTwoFactorSetup(response.data || {});
    } catch (requestError) {
      setTwoFactorError(errorMessage(requestError));
    } finally {
      setSavingTwoFactor(false);
    }
  }

  async function toggleTwoFactor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const enabled = !Boolean(profile.twoFactorEnabled);
    setSavingTwoFactor(true);
    setTwoFactorError("");
    setTwoFactorMessage("");
    try {
      const body = enabled
        ? { enabled: true, code: String(form.get("twoFactorCode") || "").trim() }
        : { enabled: false, currentPassword: String(form.get("disableCurrentPassword") || "") };
      const response = await adminApi<RecordValue>("/profile/toggle-2fa", {
        method: "PATCH",
        body: JSON.stringify(body),
      });
      setProfile((current) => ({ ...current, twoFactorEnabled: enabled }));
      setTwoFactorSetup(null);
      setTwoFactorMessage(response.message || `Two-factor authentication ${enabled ? "enabled" : "disabled"}.`);
    } catch (requestError) {
      setTwoFactorError(errorMessage(requestError));
    } finally {
      setSavingTwoFactor(false);
    }
  }

  return (
    <AdminShell title="Settings" active="/settings">
      <AdminPageTitle title="Account settings" description="Update your administrator profile, password, and sign-in security." />
      <div className="settings-grid">
        <section className="admin-panel settings-panel">
          <h3>Profile</h3>
          {loading && <div className="notice">Loading profile…</div>}
          {profileError && <div className="notice error-notice" role="alert">{profileError}</div>}
          {profileMessage && <div className="notice success-notice" role="status">{profileMessage}</div>}
          {!loading && (
            <form onSubmit={saveProfile}>
              <label className="form-field"><span>First name</span><input value={profile.firstName || ""} onChange={(event) => setProfile((value) => ({ ...value, firstName: event.target.value }))} required minLength={2} /></label>
              <label className="form-field"><span>Last name</span><input value={profile.lastName || ""} onChange={(event) => setProfile((value) => ({ ...value, lastName: event.target.value }))} required minLength={2} /></label>
              <label className="form-field"><span>Email</span><input value={profile.email || ""} disabled /></label>
              <label className="form-field"><span>Phone</span><input value={profile.phone || ""} onChange={(event) => setProfile((value) => ({ ...value, phone: event.target.value }))} /></label>
              <button className="primary-action" type="submit" disabled={savingProfile}>{savingProfile ? "Saving…" : "Save profile"}</button>
            </form>
          )}
        </section>
        <section className="admin-panel settings-panel">
          <h3>Change password</h3>
          {passwordError && <div className="notice error-notice" role="alert">{passwordError}</div>}
          {passwordMessage && <div className="notice success-notice" role="status">{passwordMessage}</div>}
          <form onSubmit={changePassword}>
            <label className="form-field"><span>Current password</span><input name="currentPassword" type="password" autoComplete="current-password" required /></label>
            <label className="form-field"><span>New password</span><input name="newPassword" type="password" autoComplete="new-password" minLength={8} required /></label>
            <label className="form-field"><span>Confirm new password</span><input name="confirmPassword" type="password" autoComplete="new-password" minLength={8} required /></label>
            <button className="primary-action" type="submit" disabled={savingPassword}>{savingPassword ? "Updating…" : "Change password"}</button>
          </form>
        </section>
        <section className="admin-panel settings-panel">
          <h3>Two-factor authentication</h3>
          <p className="data-footnote">Protect administrative sign-in and sensitive financial actions with an authenticator app.</p>
          {twoFactorError && <div className="notice error-notice" role="alert">{twoFactorError}</div>}
          {twoFactorMessage && <div className="notice success-notice" role="status">{twoFactorMessage}</div>}
          {loading ? <div className="notice">Loading security status…</div> : profileError ? null : profile.twoFactorEnabled ? (
            <form onSubmit={toggleTwoFactor}>
              <div className="notice success-notice">Two-factor authentication is enabled.</div>
              <label className="form-field"><span>Current password to disable *</span><input name="disableCurrentPassword" type="password" autoComplete="current-password" required /></label>
              <button className="secondary-action" type="submit" disabled={savingTwoFactor}>{savingTwoFactor ? "Updating…" : "Disable 2FA"}</button>
            </form>
          ) : twoFactorSetup ? (
            <form onSubmit={toggleTwoFactor}>
              <p>Scan the authenticator URI or enter this setup key in your authenticator app:</p>
              <code className="two-factor-secret">{String(twoFactorSetup.secret || "Secret unavailable")}</code>
              {twoFactorSetup.otpauth_url && <a className="two-factor-uri" href={String(twoFactorSetup.otpauth_url)}>Open authenticator URI</a>}
              <label className="form-field"><span>6-digit authenticator code *</span><input name="twoFactorCode" inputMode="numeric" autoComplete="one-time-code" minLength={6} maxLength={6} pattern="[0-9]{6}" required /></label>
              <button className="primary-action" type="submit" disabled={savingTwoFactor}>{savingTwoFactor ? "Enabling…" : "Verify and enable 2FA"}</button>
            </form>
          ) : (
            <button className="primary-action" type="button" onClick={() => void setupTwoFactor()} disabled={savingTwoFactor}>
              {savingTwoFactor ? "Preparing…" : "Set up authenticator"}
            </button>
          )}
        </section>
      </div>
    </AdminShell>
  );
}

export function SystemSettingsPage({ kind }: { kind: "support" | "email" }) {
  const isSupport = kind === "support";
  const title = isSupport ? "Support contact" : "Email banners";
  const endpoint = isSupport ? "/support-contact" : "/email-banners";
  const [values, setValues] = useState<RecordValue>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    adminApi<RecordValue>(endpoint)
      .then((response) => {
        if (active) setValues(response.data || {});
      })
      .catch((requestError: unknown) => {
        if (active) setError(errorMessage(requestError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [endpoint]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const body = isSupport
        ? {
            phoneNumber: values.phoneNumber,
            whatsappNumber: values.whatsappNumber,
            emailAddress: values.emailAddress,
            instagramLink: values.instagramLink || "",
            linkedinLink: values.linkedinLink || "",
            tiktokLink: values.tiktokLink || "",
            facebookLink: values.facebookLink || "",
            twitterLink: values.twitterLink || "",
          }
        : {
            logoUrl: values.logoUrl || "",
            headerBannerUrl: values.headerBannerUrl || "",
            footerBannerUrl: values.footerBannerUrl || "",
          };
      const response = await adminApi<RecordValue>(endpoint, {
        method: "PUT",
        body: JSON.stringify(body),
      });
      setValues(response.data || values);
      setNotice(response.message || `${title} updated successfully.`);
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setSaving(false);
    }
  }

  const fields = isSupport
    ? [
        { name: "phoneNumber", label: "Phone number", type: "tel", required: true },
        { name: "whatsappNumber", label: "WhatsApp number", type: "tel", required: true },
        { name: "emailAddress", label: "Support email", type: "email", required: true },
        { name: "instagramLink", label: "Instagram URL", type: "url" },
        { name: "linkedinLink", label: "LinkedIn URL", type: "url" },
        { name: "tiktokLink", label: "TikTok URL", type: "url" },
        { name: "facebookLink", label: "Facebook URL", type: "url" },
        { name: "twitterLink", label: "X/Twitter URL", type: "url" },
      ]
    : [
        { name: "logoUrl", label: "Email logo URL", type: "url" },
        { name: "headerBannerUrl", label: "Header banner URL", type: "url" },
        { name: "footerBannerUrl", label: "Footer banner URL", type: "url" },
      ];

  return (
    <AdminShell title={title} active={isSupport ? "/support-contact" : "/email-banners"}>
      <AdminPageTitle title={title} description={isSupport ? "Update the live support contact details shown to customers." : "Manage the images used by transactional email templates."} />
      {error && <div className="notice error-notice" role="alert">{error}</div>}
      {notice && <div className="notice success-notice" role="status">{notice}</div>}
      {loading ? <div className="notice">Loading {title.toLowerCase()}…</div> : (
        <section className="admin-panel settings-panel">
          {!isSupport && <p className="data-footnote">Leave an image field blank to clear it. Image URLs are validated by the backend.</p>}
          <form onSubmit={submit}>
            {fields.map((field) => (
              <label className="form-field" key={field.name}>
                <span>{field.label}{field.required && " *"}</span>
                <input
                  type={field.type}
                  required={field.required}
                  value={String(values[field.name] || "")}
                  onChange={(event) => setValues((current) => ({ ...current, [field.name]: event.target.value }))}
                />
              </label>
            ))}
            <button type="submit" className="primary-action" disabled={saving}>{saving ? "Saving…" : "Save settings"}</button>
          </form>
        </section>
      )}
    </AdminShell>
  );
}
