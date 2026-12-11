import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  ArrowLeftRight,
  BadgeCheck,
  Boxes,
  ChevronDown,
  Gift,
  LayoutDashboard,
  LogOut,
  Menu,
  Network,
  Settings,
  Users,
  WalletCards,
  X,
} from "lucide-react";
import type { ReactNode } from "react";
import "./admin-overrides.css";

const navGroups = [
  {
    label: "Gift cards",
    icon: Gift,
    items: [
      { label: "Trade reviews", path: "/giftcards", icon: Gift },
      { label: "Categories", path: "/giftcard-categories", icon: Boxes },
      { label: "Products", path: "/giftcard-products", icon: Boxes },
    ],
  },
  {
    label: "Services & providers",
    icon: Network,
    items: [
      { label: "Provider controls", path: "/provider-controls", icon: Network },
      { label: "Providers", path: "/providers", icon: Network },
      { label: "Services", path: "/services", icon: WalletCards },
      { label: "Service types", path: "/service-types", icon: Boxes },
      { label: "Service products", path: "/products", icon: WalletCards },
    ],
  },
  {
    label: "Finance",
    icon: WalletCards,
    items: [
      { label: "Transactions", path: "/transactions", icon: ArrowLeftRight },
      { label: "Manual deposits", path: "/manual-deposits", icon: WalletCards },
      { label: "Manual withdrawals", path: "/manual-withdrawals", icon: WalletCards },
      { label: "Service charges", path: "/service-charges", icon: Settings },
      { label: "Pricing rules", path: "/pricing-rules", icon: Settings },
      { label: "Discounts", path: "/discounts", icon: Settings },
      { label: "Referral bonuses", path: "/referral-bonuses", icon: Gift },
      { label: "Trade bonuses", path: "/trade-bonuses", icon: Gift },
      { label: "Bank accounts", path: "/bank-accounts", icon: WalletCards },
      { label: "Reconciliation", path: "/reconciliation", icon: ArrowLeftRight },
    ],
  },
  {
    label: "Content & platform",
    icon: Boxes,
    items: [
      { label: "Alerts", path: "/alerts", icon: BadgeCheck },
      { label: "Banners", path: "/banners", icon: Boxes },
      { label: "FAQ categories", path: "/faq-categories", icon: Boxes },
      { label: "FAQs", path: "/faqs", icon: Boxes },
      { label: "Referral terms", path: "/referral-terms", icon: BadgeCheck },
      { label: "App versions", path: "/app-versions", icon: Settings },
      { label: "Leaderboard seeds", path: "/leaderboard-seed", icon: Users },
      { label: "Support contact", path: "/support-contact", icon: Settings },
      { label: "Email banners", path: "/email-banners", icon: Settings },
    ],
  },
  {
    label: "Security",
    icon: BadgeCheck,
    items: [
      { label: "KYC review", path: "/kyc", icon: BadgeCheck },
      { label: "Device trust requests", path: "/device-trust", icon: BadgeCheck },
      { label: "Trusted devices", path: "/trusted-devices", icon: BadgeCheck },
      { label: "IP blocklist", path: "/blocked-ips", icon: BadgeCheck },
      { label: "Audit logs", path: "/auditlogs", icon: ArrowLeftRight },
    ],
  },
  {
    label: "Administration",
    icon: Users,
    items: [
      { label: "Admin team", path: "/admins", icon: Users },
      { label: "Roles & permissions", path: "/roles", icon: BadgeCheck },
      { label: "Users", path: "/users", icon: Users },
    ],
  },
];

function readAdmin(): Record<string, string> {
  try {
    const value = JSON.parse(localStorage.getItem("paymint_admin") || "{}");
    return value && typeof value === "object" ? value : {};
  } catch {
    return {};
  }
}

function Logo() {
  return (
    <div className="admin-logo">
      <span>Q</span>
      <b>QoreCards</b>
      <small>ADMIN</small>
    </div>
  );
}

function Sidebar({
  active,
  close,
}: {
  active: string;
  close: () => void;
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const activeGroup = navGroups.find((group) => group.items.some((item) => item.path === active))?.label;
  const [expandedGroups, setExpandedGroups] = useState<string[]>(activeGroup ? [activeGroup] : []);

  useEffect(() => {
    const group = navGroups.find((item) => item.items.some((navItem) => navItem.path === location.pathname));
    if (group) {
      setExpandedGroups((current) => current.includes(group.label) ? current : [...current, group.label]);
    }
  }, [location.pathname]);

  function toggleGroup(label: string) {
    setExpandedGroups((current) => current.includes(label)
      ? current.filter((item) => item !== label)
      : [...current, label]);
  }

  function logOut() {
    localStorage.removeItem("paymint_admin_token");
    localStorage.removeItem("paymint_admin");
    navigate("/login", { replace: true });
  }

  return (
    <aside className="admin-sidebar">
      <div className="sidebar-logo">
        <Logo />
        <button aria-label="Close navigation" onClick={close}>
          <X />
        </button>
      </div>
      <nav>
        <small>WORKSPACE</small>
        <button
          className={active === "/" ? "active" : ""}
          aria-current={active === "/" ? "page" : undefined}
          onClick={() => { navigate("/"); close(); }}
        >
          <LayoutDashboard size={18} />
          <span>Overview</span>
        </button>
        {navGroups.map(({ label, icon: Icon, items }) => {
          const expanded = expandedGroups.includes(label);
          const groupActive = items.some((item) => item.path === active);
          return (
            <section className="sidebar-nav-group" key={label}>
              <button
                className={`sidebar-group-trigger${groupActive ? " active-group" : ""}`}
                aria-expanded={expanded}
                onClick={() => toggleGroup(label)}
              >
                <Icon size={18} />
                <span>{label}</span>
                <ChevronDown className={expanded ? "group-chevron expanded" : "group-chevron"} size={15} />
              </button>
              {expanded && (
                <div className="sidebar-group-items">
                  {items.map(({ label: itemLabel, path, icon: ItemIcon }) => (
                    <button
                      key={path}
                      className={active === path ? "active" : ""}
                      aria-current={active === path ? "page" : undefined}
                      onClick={() => { navigate(path); close(); }}
                    >
                      <ItemIcon size={16} />
                      <span>{itemLabel}</span>
                    </button>
                  ))}
                </div>
              )}
            </section>
          );
        })}
      </nav>
      <div className="sidebar-admin">
        <button
          className={active === "/settings" ? "active" : ""}
          onClick={() => {
            navigate("/settings");
            close();
          }}
        >
          <Settings />
          <span>Settings</span>
        </button>
        <button onClick={logOut}>
          <LogOut />
          <span>Log out</span>
        </button>
      </div>
    </aside>
  );
}

export function AdminShell({
  title,
  active,
  children,
}: {
  title: string;
  active: string;
  children: ReactNode;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const admin = readAdmin();
  const name = [admin.firstName, admin.lastName].filter(Boolean).join(" ");

  return (
    <div className="admin-shell">
      {menuOpen && (
        <button
          className="admin-scrim"
          aria-label="Close navigation"
          onClick={() => setMenuOpen(false)}
        />
      )}
      <div className={menuOpen ? "sidebar-wrap open" : "sidebar-wrap"}>
        <Sidebar active={active} close={() => setMenuOpen(false)} />
      </div>
      <main className="admin-main">
        <header className="admin-header">
          <button
            className="mobile-menu"
            aria-label="Open navigation"
            onClick={() => setMenuOpen(true)}
          >
            <Menu />
          </button>
          <h1>{title}</h1>
          <div className="admin-tools">
            <div className="admin-user">
              <span>{(admin.firstName?.[0] || "A").toUpperCase()}</span>
              <div>
                <b>{name || "Administrator"}</b>
                <small>{admin.adminLevel || "Admin account"}</small>
              </div>
            </div>
          </div>
        </header>
        <div className="admin-content">{children}</div>
      </main>
    </div>
  );
}

export function AdminPageTitle({
  eyebrow = "MANAGEMENT",
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="page-title">
      <div>
        <span>{eyebrow}</span>
        <h2>{title}</h2>
        {description && <p className="page-description">{description}</p>}
      </div>
      {action}
    </div>
  );
}
