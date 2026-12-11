import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Activity,
  ArrowLeftRight,
  ArrowDownLeft,
  ArrowUpRight,
  BadgeCheck,
  Ban,
  Building2,
  CircleHelp,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  FileText,
  Gift,
  Headset,
  Image,
  KeyRound,
  Landmark,
  LayoutDashboard,
  LogOut,
  Mail,
  Megaphone,
  Menu,
  MonitorSmartphone,
  Network,
  Package,
  PackageSearch,
  Percent,
  Receipt,
  ScrollText,
  Settings,
  ShieldCheck,
  Smartphone,
  SlidersHorizontal,
  Trophy,
  Users,
  WalletCards,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import "./admin-overrides.css";

interface NavItem {
  label: string;
  path: string;
  icon: LucideIcon;
  section?: string;
}

interface NavGroup {
  label: string;
  icon: LucideIcon;
  items: NavItem[];
}

const navGroups: NavGroup[] = [
  {
    label: "Catalog",
    icon: Gift,
    items: [
      { label: "Trade reviews", path: "/giftcards", icon: ClipboardList, section: "Gift cards" },
      { label: "Categories", path: "/giftcard-categories", icon: Activity, section: "Gift cards" },
      { label: "Products", path: "/giftcard-products", icon: Package, section: "Gift cards" },
    ],
  },
  {
    label: "Operations",
    icon: Network,
    items: [
      { label: "Provider status & sync", path: "/provider-controls", icon: Network, section: "Providers" },
      { label: "Provider setup", path: "/providers", icon: Building2, section: "Providers" },
      { label: "Services", path: "/services", icon: SlidersHorizontal, section: "Services" },
      { label: "Service types", path: "/service-types", icon: Activity, section: "Services" },
      { label: "Service products", path: "/products", icon: PackageSearch, section: "Services" },
    ],
  },
  {
    label: "Finance",
    icon: WalletCards,
    items: [
      { label: "Transactions", path: "/transactions", icon: ArrowLeftRight, section: "Money movement" },
      { label: "Manual deposits", path: "/manual-deposits", icon: ArrowDownLeft, section: "Money movement" },
      { label: "Manual withdrawals", path: "/manual-withdrawals", icon: ArrowUpRight, section: "Money movement" },
      { label: "Reconciliation", path: "/reconciliation", icon: Receipt, section: "Money movement" },
      { label: "Service charges", path: "/service-charges", icon: WalletCards, section: "Pricing & rewards" },
      { label: "Pricing rules", path: "/pricing-rules", icon: SlidersHorizontal, section: "Pricing & rewards" },
      { label: "Discounts", path: "/discounts", icon: Percent, section: "Pricing & rewards" },
      { label: "Referral bonuses", path: "/referral-bonuses", icon: Gift, section: "Pricing & rewards" },
      { label: "Trade bonuses", path: "/trade-bonuses", icon: Trophy, section: "Pricing & rewards" },
      { label: "Bank accounts", path: "/bank-accounts", icon: Landmark, section: "Banking" },
    ],
  },
  {
    label: "Content",
    icon: Megaphone,
    items: [
      { label: "Alerts", path: "/alerts", icon: Megaphone },
      { label: "Banners", path: "/banners", icon: Image },
      { label: "FAQ categories", path: "/faq-categories", icon: CircleHelp },
      { label: "FAQs", path: "/faqs", icon: FileText },
      { label: "Referral terms", path: "/referral-terms", icon: ScrollText },
    ],
  },
  {
    label: "Platform",
    icon: Smartphone,
    items: [
      { label: "App versions", path: "/app-versions", icon: Smartphone },
      { label: "Leaderboard", path: "/leaderboard-seed", icon: Trophy },
      { label: "Support contact", path: "/support-contact", icon: Headset },
      { label: "Email templates", path: "/email-banners", icon: Mail },
    ],
  },
  {
    label: "Security & access",
    icon: ShieldCheck,
    items: [
      { label: "KYC review", path: "/kyc", icon: BadgeCheck, section: "Security" },
      { label: "Device trust requests", path: "/device-trust", icon: MonitorSmartphone, section: "Security" },
      { label: "Trusted devices", path: "/trusted-devices", icon: Smartphone, section: "Security" },
      { label: "IP blocklist", path: "/blocked-ips", icon: Ban, section: "Security" },
      { label: "Audit logs", path: "/auditlogs", icon: ScrollText, section: "Security" },
      { label: "Admin team", path: "/admins", icon: Users, section: "Administration" },
      { label: "Roles & permissions", path: "/roles", icon: KeyRound, section: "Administration" },
      { label: "Users", path: "/users", icon: Building2, section: "Administration" },
    ],
  },
];

const NAV_STORAGE_KEY = "paymint_admin_nav_expanded";
const NAV_SECTION_STORAGE_KEY = "paymint_admin_nav_sections_expanded";

function getNavigationSectionKey(group: string, section: string) {
  return `${group}:${section}`;
}

function getExpandedSections(activeSectionKey?: string): string[] {
  try {
    const stored = JSON.parse(localStorage.getItem(NAV_SECTION_STORAGE_KEY) || "[]");
    const expanded = Array.isArray(stored)
      ? stored.filter((key): key is string => typeof key === "string")
      : [];
    return activeSectionKey && !expanded.includes(activeSectionKey)
      ? [...expanded, activeSectionKey]
      : expanded;
  } catch {
    return activeSectionKey ? [activeSectionKey] : [];
  }
}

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

function getExpandedGroups(activeGroup?: string): string[] {
  try {
    const stored = JSON.parse(localStorage.getItem(NAV_STORAGE_KEY) || "[]");
    const expanded = Array.isArray(stored)
      ? stored.filter((label): label is string => typeof label === "string")
      : [];
    return activeGroup && !expanded.includes(activeGroup)
      ? [...expanded, activeGroup]
      : expanded;
  } catch {
    return activeGroup ? [activeGroup] : [];
  }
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
  const activeGroup =
    navGroups.find((group) => group.items.some((item) => item.path === active))?.label ||
    (active === "/settings" ? "Platform" : undefined);
  const activeSection = navGroups
    .map((group) => ({
      group: group.label,
      section: group.items.find((item) => item.path === active)?.section,
    }))
    .find((item) => item.section);
  const activeSectionKey = activeSection
    ? getNavigationSectionKey(activeSection.group, activeSection.section || "")
    : undefined;
  const [expandedGroups, setExpandedGroups] = useState<string[]>(
    () => getExpandedGroups(activeGroup),
  );
  const [expandedSections, setExpandedSections] = useState<string[]>(
    () => getExpandedSections(activeSectionKey),
  );

  useEffect(() => {
    const group = navGroups.find((item) => item.items.some((navItem) => navItem.path === location.pathname));
    if (group) {
      setExpandedGroups((current) => current.includes(group.label) ? current : [...current, group.label]);
    }
    const section = group?.items.find((item) => item.path === location.pathname)?.section;
    if (group && section) {
      const key = getNavigationSectionKey(group.label, section);
      setExpandedSections((current) => current.includes(key) ? current : [...current, key]);
    }
  }, [location.pathname]);

  useEffect(() => {
    try {
      localStorage.setItem(NAV_STORAGE_KEY, JSON.stringify(expandedGroups));
    } catch {
      // Navigation remains usable if browser storage is unavailable.
    }
  }, [expandedGroups]);

  useEffect(() => {
    try {
      localStorage.setItem(NAV_SECTION_STORAGE_KEY, JSON.stringify(expandedSections));
    } catch {
      // Navigation remains usable if browser storage is unavailable.
    }
  }, [expandedSections]);

  function toggleGroup(label: string) {
    setExpandedGroups((current) => current.includes(label)
      ? current.filter((item) => item !== label)
      : [...current, label]);
  }

  function toggleSection(key: string) {
    setExpandedSections((current) => current.includes(key)
      ? current.filter((item) => item !== key)
      : [...current, key]);
  }

  return (
    <aside className="admin-sidebar">
      <div className="sidebar-logo">
        <Logo />
        <button aria-label="Close navigation" onClick={close}>
          <X />
        </button>
      </div>
      <nav aria-label="Main navigation">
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
          const itemSections = items.reduce<{ section?: string; items: NavItem[] }[]>((groups, item) => {
            const current = groups[groups.length - 1];
            if (item.section && current?.section === item.section) {
              current.items.push(item);
            } else {
              groups.push({ section: item.section, items: [item] });
            }
            return groups;
          }, []);
          const hasSubgroups = itemSections.filter((group) => group.section).length > 1;
          return (
            <section className="sidebar-nav-group" key={label}>
              <button
                className={`sidebar-group-trigger${groupActive ? " active-group" : ""}`}
                aria-expanded={expanded}
                aria-controls={`nav-group-${label.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}`}
                onClick={() => toggleGroup(label)}
                title={label}
              >
                <Icon size={18} />
                <span>{label}</span>
                <ChevronDown className={expanded ? "group-chevron expanded" : "group-chevron"} size={15} />
              </button>
              {expanded && (
                <div
                  className="sidebar-group-items"
                  id={`nav-group-${label.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}`}
                >
                  {itemSections.map(({ section, items: sectionItems }, index) => {
                    const sectionKey = section ? getNavigationSectionKey(label, section) : "";
                    const sectionExpanded = !hasSubgroups || !section || expandedSections.includes(sectionKey);
                    const sectionId = `nav-section-${label}-${section || index}`.replace(/[^a-z0-9]+/gi, "-").toLowerCase();
                    return (
                      <div className="sidebar-nav-section" key={section || sectionItems[0].path}>
                        {section && (hasSubgroups ? (
                          <button
                            type="button"
                            className="sidebar-subgroup-trigger"
                            aria-expanded={sectionExpanded}
                            aria-controls={sectionId}
                            onClick={() => toggleSection(sectionKey)}
                          >
                            <span>{section}</span>
                            <ChevronDown className={sectionExpanded ? "group-chevron expanded" : "group-chevron"} size={13} />
                          </button>
                        ) : (
                          <small className="sidebar-item-section">{section}</small>
                        ))}
                        <div className="sidebar-subgroup-items" id={sectionId} hidden={!sectionExpanded}>
                          {sectionItems.map(({ label: itemLabel, path, icon: ItemIcon }) => (
                            <button
                              className={active === path ? "active" : ""}
                              aria-current={active === path ? "page" : undefined}
                              onClick={() => { navigate(path); close(); }}
                              title={itemLabel}
                              key={path}
                            >
                              <ItemIcon size={16} />
                              <span>{itemLabel}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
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
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const admin = readAdmin();
  const name = [admin.firstName, admin.lastName].filter(Boolean).join(" ");
  const navigate = useNavigate();
  const location = useLocation();
  const userMenuRef = useRef<HTMLDivElement>(null);
  const activeGroup =
    navGroups.find((group) => group.items.some((item) => item.path === active))?.label ||
    (active === "/settings" ? "Platform" : undefined);

  useEffect(() => {
    if (!menuOpen) return;

    const previousFocus = document.activeElement as HTMLElement | null;
    const sidebar = document.querySelector<HTMLElement>(".sidebar-wrap.open");
    const focusable = () => sidebar?.querySelectorAll<HTMLElement>(
      'button:not(:disabled), a[href], input:not(:disabled), [tabindex]:not([tabindex="-1"])',
    ) || [];
    focusable()[0]?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMenuOpen(false);
        return;
      }
      if (event.key !== "Tab") return;
      const elements = focusable();
      const first = elements[0];
      const last = elements[elements.length - 1];
      if (!first || !last) return;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
      previousFocus?.focus();
    };
  }, [menuOpen]);

  useEffect(() => {
    if (!userMenuOpen) return;
    function closeOnOutsideClick(event: MouseEvent) {
      if (!userMenuRef.current?.contains(event.target as Node)) {
        setUserMenuOpen(false);
      }
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setUserMenuOpen(false);
    }
    document.addEventListener("mousedown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("mousedown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [userMenuOpen]);

  function logOut() {
    localStorage.removeItem("paymint_admin_token");
    localStorage.removeItem("paymint_admin");
    navigate("/login", { replace: true });
  }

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
          <nav className="admin-breadcrumb" aria-label="Breadcrumb">
            {activeGroup ? <span>{activeGroup}</span> : <span>Overview</span>}
            {location.pathname !== "/" && (
              <>
                <ChevronRight size={14} aria-hidden="true" />
                <span aria-current="page">{title}</span>
              </>
            )}
          </nav>
          <div className="admin-tools">
            <div className="admin-user-menu" ref={userMenuRef}>
              <button
                className="admin-user"
                type="button"
                aria-haspopup="true"
                aria-expanded={userMenuOpen}
                onClick={() => setUserMenuOpen((open) => !open)}
              >
                <span>{(admin.firstName?.[0] || "A").toUpperCase()}</span>
                <div>
                  <b>{name || "Administrator"}</b>
                  <small>{admin.adminLevel || "Admin account"}</small>
                </div>
                <ChevronDown size={14} aria-hidden="true" />
              </button>
              {userMenuOpen && (
                <div className="admin-user-dropdown">
                  <div className="admin-user-summary">
                    <b>{name || "Administrator"}</b>
                    <span>{admin.adminLevel || "Admin account"}</span>
                  </div>
                  <button
                    onClick={() => {
                      setUserMenuOpen(false);
                      navigate("/settings");
                    }}
                  >
                    <Settings size={16} />
                    Account settings
                  </button>
                  <button onClick={logOut}>
                    <LogOut size={16} />
                    Log out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>
        <div className="admin-content">{children}</div>
      </main>
    </div>
  );
}

export function AdminPageTitle({
  eyebrow,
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
        <h1>{title}</h1>
        {description && <p className="page-description">{description}</p>}
      </div>
      {action}
    </div>
  );
}
