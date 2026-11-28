import { useCallback, useEffect, useMemo, useState } from "react";
import { endpoints, request } from "./api.js";

const navItems = [
  { id: "overview", label: "Overview", icon: "grid" },
  { id: "equipment", label: "Equipment", icon: "crane" },
  { id: "rentals", label: "Rentals", icon: "calendar" },
  { id: "dispatch", label: "Dispatch", icon: "truck" },
  { id: "payments", label: "Payments", icon: "receipt" },
  { id: "notifications", label: "Notifications", icon: "bell" },
];

const emptyData = {
  equipment: [],
  rentals: [],
  dispatches: [],
  payments: [],
  notifications: [],
};

const money = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);

const dateLabel = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
};

const listFrom = (result, ...keys) => {
  for (const key of keys) {
    if (Array.isArray(result?.[key])) return result[key];
  }
  return [];
};

function Icon({ name, size = 20 }) {
  const paths = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>,
    crane: <><path d="M3 21h18M6 21V5h8M6 8h13M14 5v3m5 0v9m0 0-3-3m3 3 3-3M6 12h8" /><path d="M4 5h4" /></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></>,
    truck: <><path d="M3 6h11v12H3zM14 10h4l3 3v5h-7z" /><circle cx="7.5" cy="18" r="1.5" /><circle cx="17.5" cy="18" r="1.5" /></>,
    receipt: <><path d="M5 3h14v18l-3-2-4 2-4-2-3 2zM8 8h8M8 12h8M8 16h4" /></>,
    bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></>,
    search: <><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4 4" /></>,
    plus: <><path d="M12 5v14M5 12h14" /></>,
    arrow: <><path d="M5 12h14m-6-6 6 6-6 6" /></>,
    refresh: <><path d="M20 7v5h-5M4 17v-5h5" /><path d="M5.5 9A7 7 0 0 1 18 6l2 2M4 16l2 2a7 7 0 0 0 12.5-3" /></>,
    close: <><path d="m6 6 12 12M18 6 6 18" /></>,
    check: <><path d="m5 12 4 4L19 6" /></>,
    menu: <><path d="M4 6h16M4 12h16M4 18h16" /></>,
    logout: <><path d="M10 17l5-5-5-5m5 5H3" /><path d="M12 3h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7" /></>,
  };
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      {paths[name] || paths.grid}
    </svg>
  );
}

function Badge({ children }) {
  const value = String(children || "UNKNOWN").toLowerCase().replaceAll("_", " ");
  const tone = value.includes("available") || value.includes("success") || value.includes("confirmed") || value.includes("read")
    ? "green"
    : value.includes("transit") || value.includes("dispatch") || value.includes("pending") || value.includes("unread")
      ? "amber"
      : value.includes("cancel") || value.includes("failed") || value.includes("maintenance")
        ? "red"
        : "slate";
  return <span className={`badge ${tone}`}><span className="badge-dot" />{value}</span>;
}

function EmptyState({ title, detail, action }) {
  return (
    <div className="empty-state">
      <div className="empty-mark"><Icon name="crane" size={24} /></div>
      <strong>{title}</strong>
      <p>{detail}</p>
      {action}
    </div>
  );
}

function SectionHeading({ eyebrow, title, detail, action }) {
  return (
    <div className="section-heading">
      <div><p className="eyebrow">{eyebrow}</p><h1>{title}</h1><p className="section-detail">{detail}</p></div>
      {action}
    </div>
  );
}

function Modal({ title, onClose, children, wide = false }) {
  useEffect(() => {
    const closeOnEscape = (event) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);

  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className={`modal ${wide ? "modal-wide" : ""}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-heading"><div><p className="eyebrow">BUILDASSET WORKSPACE</p><h2>{title}</h2></div><button className="icon-button" onClick={onClose} aria-label="Close"><Icon name="close" /></button></div>
        {children}
      </section>
    </div>
  );
}

function Field({ label, children, className = "" }) {
  return <label className={`field ${className}`}><span>{label}</span>{children}</label>;
}

function App() {
  const [active, setActive] = useState("overview");
  const [mobileNav, setMobileNav] = useState(false);
  const [modal, setModal] = useState("");
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("buildasset-session") || "null");
    } catch {
      return null;
    }
  });
  const [data, setData] = useState(emptyData);
  const [serviceStatus, setServiceStatus] = useState({});
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState(null);
  const [search, setSearch] = useState("");
  const [equipmentFilter, setEquipmentFilter] = useState("ALL");
  const [trackingQuery, setTrackingQuery] = useState("");
  const [trackingResult, setTrackingResult] = useState(null);
  const [actionBusy, setActionBusy] = useState(false);

  const notify = useCallback((message, kind = "success") => {
    setToast({ message, kind });
    window.clearTimeout(notify.timeout);
    notify.timeout = window.setTimeout(() => setToast(null), 4200);
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    const calls = [
      ["equipment", `${endpoints.equipment}/equipment`, ["data"]],
      ["rentals", user?.username ? `${endpoints.rentals}/rentals/contractor/${encodeURIComponent(user.username)}` : `${endpoints.rentals}/rentals`, ["data"]],
      ["dispatches", `${endpoints.dispatch}/dispatch`, ["data"]],
      ["payments", user?.username ? `${endpoints.payments}/contractor/${encodeURIComponent(user.username)}` : endpoints.payments, ["payments"]],
    ];
    if (user?.username) {
      calls.push(["notifications", `${endpoints.notifications}/user/${encodeURIComponent(user.username)}`, ["notifications"]]);
    }

    const results = await Promise.allSettled(calls.map(([, path]) => request(path, { token: user?.token })));
    const nextData = { ...emptyData };
    const nextStatus = {};
    results.forEach((result, index) => {
      const [key, , listKeys] = calls[index];
      if (result.status === "fulfilled") {
        nextData[key] = listFrom(result.value, ...listKeys);
        nextStatus[key] = { online: true };
      } else {
        nextStatus[key] = { online: false, error: result.reason.message };
      }
    });
    if (!user?.username) nextStatus.notifications = { online: null, error: "Sign in to load your personal notifications." };
    setData(nextData);
    setServiceStatus(nextStatus);
    setLoading(false);
  }, [user]);

  useEffect(() => { loadData(); }, [loadData]);

  const runAction = useCallback(async (action, successMessage) => {
    setActionBusy(true);
    try {
      const result = await action();
      notify(successMessage || result?.status || "Changes saved.");
      await loadData();
      return result;
    } catch (error) {
      notify(error.message, "error");
      throw error;
    } finally {
      setActionBusy(false);
    }
  }, [loadData, notify]);

  const signOut = () => {
    localStorage.removeItem("buildasset-session");
    setUser(null);
    setModal("");
    notify("You have been signed out.");
  };

  const signIn = (session) => {
    localStorage.setItem("buildasset-session", JSON.stringify(session));
    setUser(session);
    setModal("");
    notify(`Welcome back, ${session.companyName || session.username}.`);
  };

  const filteredEquipment = useMemo(() => data.equipment.filter((item) => {
    const matchesStatus = equipmentFilter === "ALL" || item.status === equipmentFilter;
    const query = search.trim().toLowerCase();
    const matchesSearch = !query || [item.equipmentName, item.category, item.modelNumber, item.currentLocation].some((value) => String(value || "").toLowerCase().includes(query));
    return matchesStatus && matchesSearch;
  }), [data.equipment, equipmentFilter, search]);

  const unreadCount = data.notifications.filter((item) => item.status === "UNREAD").length;
  const title = navItems.find((item) => item.id === active)?.label || "Overview";

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileNav ? "sidebar-open" : ""}`}>
        <a className="brand" href="#" onClick={(event) => { event.preventDefault(); setActive("overview"); }}>
          <span className="brand-mark"><Icon name="crane" size={23} /></span>
          <span className="brand-copy"><strong>buildasset</strong><small>LOGISTICS PLATFORM</small></span>
        </a>
        <div className="workspace-switch"><span className="workspace-avatar">B</span><span><strong>BuildAsset HQ</strong><small>Operations workspace</small></span><span className="switch-chevron">⌄</span></div>
        <p className="nav-caption">WORKSPACE</p>
        <nav className="nav-list" aria-label="Main navigation">
          {navItems.map((item) => (
            <button key={item.id} className={`nav-item ${active === item.id ? "active" : ""}`} onClick={() => { setActive(item.id); setMobileNav(false); }}>
              <Icon name={item.icon} size={19} /><span>{item.label}</span>
              {item.id === "notifications" && unreadCount > 0 && <span className="nav-count">{unreadCount}</span>}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className={`gateway-status ${serviceStatus.equipment?.online === false ? "gateway-offline" : ""}`}><span className="status-pulse" /><span><strong>Gateway {serviceStatus.equipment?.online === false ? "unreachable" : "connected"}</strong><small>localhost:8000</small></span></div>
          <button className="profile-link" onClick={() => setModal(user ? "profile" : "auth")}>
            <span className="profile-avatar">{user?.username?.slice(0, 1).toUpperCase() || "G"}</span>
            <span className="profile-copy"><strong>{user?.companyName || user?.username || "Guest session"}</strong><small>{user?.role || "Sign in to your account"}</small></span>
            <span className="profile-dots">···</span>
          </button>
        </div>
      </aside>

      <main className="main-shell">
        <header className="topbar">
          <button className="icon-button mobile-menu" onClick={() => setMobileNav(!mobileNav)} aria-label="Toggle navigation"><Icon name="menu" /></button>
          <div className="breadcrumbs"><span>Workspace</span><span className="crumb-slash">/</span><strong>{title}</strong></div>
          <div className="topbar-actions">
            <label className="top-search"><Icon name="search" size={17} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search equipment..." aria-label="Search equipment" /></label>
            <button className={`icon-button refresh-button ${loading ? "spinning" : ""}`} onClick={loadData} disabled={loading} aria-label="Refresh data"><Icon name="refresh" /></button>
            {user ? <button className="button button-dark top-account" onClick={() => setModal("profile")}>{user.username}<span className="account-dot" /></button> : <button className="button button-dark top-account" onClick={() => setModal("auth")}>Sign in <span className="account-dot" /></button>}
          </div>
        </header>

        <div className="page-content">
          {active === "overview" && <Overview data={data} status={serviceStatus} loading={loading} onNavigate={setActive} onRefresh={loadData} />}
          {active === "equipment" && <EquipmentPage equipment={filteredEquipment} allEquipment={data.equipment} filter={equipmentFilter} onFilter={setEquipmentFilter} onAdd={() => setModal("equipment")} runAction={runAction} busy={actionBusy} />}
          {active === "rentals" && <RentalsPage data={data} user={user} runAction={runAction} busy={actionBusy} onNavigate={setActive} />}
          {active === "dispatch" && <DispatchPage data={data} runAction={runAction} busy={actionBusy} trackingQuery={trackingQuery} setTrackingQuery={setTrackingQuery} trackingResult={trackingResult} setTrackingResult={setTrackingResult} onTrack={async () => {
            if (!trackingQuery.trim()) return notify("Enter a tracking number first.", "error");
            try { setTrackingResult(await request(`${endpoints.dispatch}/dispatch/track/${encodeURIComponent(trackingQuery.trim())}`, { token: user?.token })); }
            catch (error) { setTrackingResult({ error: error.message }); }
          }} onAdd={() => setModal("dispatch")} />}
          {active === "payments" && <PaymentsPage data={data} runAction={runAction} busy={actionBusy} onAdd={() => setModal("payment")} user={user} />}
          {active === "notifications" && <NotificationsPage notifications={data.notifications} user={user} runAction={runAction} busy={actionBusy} onSignIn={() => setModal("auth")} />}
        </div>
      </main>

      {modal === "auth" && <AuthModal onClose={() => setModal("")} onSignIn={signIn} notify={notify} />}
      {modal === "profile" && <ProfileModal user={user} onClose={() => setModal("")} onSignOut={signOut} />}
      {modal === "equipment" && <EquipmentModal onClose={() => setModal("")} onSave={(payload) => runAction(() => request(`${endpoints.equipment}/equipment`, { method: "POST", body: payload, token: user?.token }), "Equipment added to the catalog.").then(() => setModal(""))} />}
      {modal === "dispatch" && <DispatchModal data={data} onClose={() => setModal("")} onSave={(payload) => runAction(() => request(`${endpoints.dispatch}/dispatch/schedule`, { method: "POST", body: payload, token: user?.token }), "Dispatch has been scheduled.").then(() => setModal(""))} />}
      {modal === "payment" && <PaymentModal rentals={data.rentals} user={user} onClose={() => setModal("")} onSave={async (payload) => {
        const result = await runAction(() => request(`${endpoints.payments}/pay`, { method: "POST", body: payload, token: user?.token }), "Payment processed. Your receipt is ready.");
        setModal("");
        return result;
      }} onReceipt={(transactionId, receiptWindow) => openReceipt(transactionId, user?.token, notify, receiptWindow)} />}
      {toast && <div className={`toast ${toast.kind}`} role="status"><span className="toast-icon">{toast.kind === "error" ? "!" : <Icon name="check" size={17} />}</span>{toast.message}<button onClick={() => setToast(null)} aria-label="Dismiss notification"><Icon name="close" size={16} /></button></div>}
    </div>
  );
}

function Overview({ data, status, loading, onNavigate, onRefresh }) {
  const available = data.equipment.filter((item) => item.status === "AVAILABLE").length;
  const activeRentals = data.rentals.filter((rental) => !["CANCELLED", "COMPLETED"].includes(rental.bookingStatus)).length;
  const inMotion = data.dispatches.filter((dispatch) => ["IN_TRANSIT", "SCHEDULED"].includes(dispatch.dispatchStatus)).length;
  const revenue = data.payments.reduce((sum, payment) => sum + Number(payment.totalAmount || 0), 0);
  const serviceCount = Object.values(status).filter((item) => item.online === true).length;

  return (
    <>
      <div className="welcome-strip">
        <div><p className="eyebrow">{new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" }).toUpperCase()}</p><h1>Operations overview<span className="heading-period">.</span></h1><p className="welcome-copy">A clear view of your fleet, active rentals, and job-site activity.</p></div>
        <div className="welcome-actions"><span className="live-label"><span />LIVE OPERATIONS</span><button className="button button-dark" onClick={onRefresh} disabled={loading}><Icon name="refresh" size={16} />{loading ? "Refreshing…" : "Refresh data"}</button></div>
      </div>

      {serviceCount < 4 && <div className="service-alert"><span className="alert-symbol">!</span><div><strong>{serviceCount === 0 ? "Gateway services are not responding" : "Some services are unavailable"}</strong><p>{Object.entries(status).filter(([, value]) => value.online === false).map(([name]) => name).join(", ") || "Start the backend services and gateway, then refresh."}</p></div><button className="text-button" onClick={onRefresh}>Try again <Icon name="arrow" size={15} /></button></div>}

      <section className="metric-grid" aria-label="Key metrics">
        <Metric label="Fleet size" value={data.equipment.length} icon="crane" note={`${available} ready to rent`} color="green" />
        <Metric label="Active rentals" value={activeRentals} icon="calendar" note={`${data.rentals.length} total bookings`} color="blue" />
        <Metric label="In motion" value={inMotion} icon="truck" note={`${data.dispatches.length} dispatch records`} color="amber" />
        <Metric label="Payments collected" value={money(revenue)} icon="receipt" note={`${data.payments.length} transactions`} color="violet" />
      </section>

      <div className="dashboard-grid">
        <section className="panel activity-panel">
          <div className="panel-header"><div><p className="eyebrow">YOUR FLEET</p><h2>Equipment availability</h2></div><button className="text-button" onClick={() => onNavigate("equipment")}>View inventory <Icon name="arrow" size={15} /></button></div>
          <div className="availability-layout">
            <div className="availability-total"><span className="availability-number">{data.equipment.length}</span><span>assets in catalog</span><div className="availability-track"><i style={{ width: `${data.equipment.length ? Math.max(4, (available / data.equipment.length) * 100) : 0}%` }} /></div><small>{data.equipment.length ? Math.round((available / data.equipment.length) * 100) : 0}% available</small></div>
            <div className="availability-legend">
              {[
                ["Available", available, "green"],
                ["Rented", data.equipment.filter((item) => item.status === "RENTED").length, "blue"],
                ["In dispatch", data.equipment.filter((item) => ["IN_DISPATCH", "DELIVERED_ON_SITE"].includes(item.status)).length, "amber"],
                ["Maintenance", data.equipment.filter((item) => item.status === "UNDER_MAINTENANCE").length, "red"],
              ].map(([label, count, color]) => <div key={label} className="legend-row"><span className={`legend-dot ${color}`} />{label}<strong>{count}</strong></div>)}
            </div>
          </div>
          <div className="panel-divider" />
          <div className="quick-actions">
            <button onClick={() => onNavigate("equipment")}><span className="quick-icon"><Icon name="crane" size={18} /></span><span><strong>Manage fleet</strong><small>View equipment and availability</small></span><Icon name="arrow" size={16} /></button>
            <button onClick={() => onNavigate("rentals")}><span className="quick-icon warm"><Icon name="calendar" size={18} /></span><span><strong>Create a rental</strong><small>Book equipment for a job site</small></span><Icon name="arrow" size={16} /></button>
            <button onClick={() => onNavigate("dispatch")}><span className="quick-icon blue"><Icon name="truck" size={18} /></span><span><strong>Track dispatch</strong><small>Follow a delivery in real time</small></span><Icon name="arrow" size={16} /></button>
          </div>
        </section>

        <section className="panel services-panel">
          <div className="panel-header"><div><p className="eyebrow">PLATFORM</p><h2>Service health</h2></div><span className={`health-pill ${serviceCount === 4 ? "healthy" : "degraded"}`}><span />{serviceCount === 4 ? "Operational" : "Check services"}</span></div>
          <div className="service-list">
            {[
              ["Equipment service", "equipment"],
              ["Rental service", "rentals"],
              ["Dispatch service", "dispatches"],
              ["Payment service", "payments"],
            ].map(([label, key]) => {
              const online = status[key]?.online;
              return <div key={key} className="service-row"><span className={`service-icon ${online === false ? "down" : ""}`}><span /></span><span className="service-name">{label}<small>{online === false ? "Not reachable" : online ? "Connected" : "Checking…"}</small></span><span className={`service-indicator ${online === false ? "offline" : online ? "online" : ""}`} /></div>;
            })}
          </div>
          <div className="gateway-foot"><span>API gateway</span><code>localhost:8000</code></div>
        </section>
      </div>

      <section className="panel table-panel">
        <div className="panel-header"><div><p className="eyebrow">LATEST ACTIVITY</p><h2>Recent rentals</h2></div><button className="text-button" onClick={() => onNavigate("rentals")}>All rentals <Icon name="arrow" size={15} /></button></div>
        {data.rentals.length ? <RentalTable rentals={data.rentals.slice(0, 5)} /> : <EmptyState title={loading ? "Loading rental activity…" : "No rental activity yet"} detail="New equipment bookings will show up here." />}
      </section>
    </>
  );
}

function Metric({ label, value, icon, note, color }) {
  return <article className="metric-card"><div className="metric-top"><span>{label}</span><span className={`metric-icon ${color}`}><Icon name={icon} size={18} /></span></div><strong className="metric-value">{value}</strong><div className="metric-foot"><span className="metric-trend">{note}</span></div></article>;
}

function EquipmentPage({ equipment, allEquipment, filter, onFilter, onAdd, runAction, busy }) {
  const filters = ["ALL", "AVAILABLE", "RENTED", "IN_DISPATCH", "UNDER_MAINTENANCE"];
  return (
    <>
      <SectionHeading eyebrow="FLEET MANAGEMENT" title="Equipment" detail="Manage your catalog, pricing, and asset availability." action={<button className="button button-green" onClick={onAdd}><Icon name="plus" size={17} />Add equipment</button>} />
      <div className="filter-toolbar">
        <div className="filter-tabs">{filters.map((item) => <button key={item} className={filter === item ? "selected" : ""} onClick={() => onFilter(item)}>{item === "ALL" ? "All assets" : item.replaceAll("_", " ")}</button>)}</div>
        <span className="result-count">{equipment.length} of {allEquipment.length} assets</span>
      </div>
      <section className="panel table-panel">
        {equipment.length ? <div className="table-scroll"><table><thead><tr><th>EQUIPMENT</th><th>CATEGORY</th><th>DAILY RATE</th><th>LOCATION</th><th>STATUS</th><th>UPDATE STATUS</th></tr></thead><tbody>
          {equipment.map((item) => <EquipmentRow key={item.id} item={item} runAction={runAction} busy={busy} />)}
        </tbody></table></div> : <EmptyState title="No equipment found" detail={allEquipment.length ? "Try changing the status filter or search term." : "Add your first machine to begin managing your fleet."} action={!allEquipment.length && <button className="button button-green" onClick={onAdd}><Icon name="plus" size={16} />Add equipment</button>} />}
      </section>
    </>
  );
}

function EquipmentRow({ item, runAction, busy }) {
  const [status, setStatus] = useState(item.status || "AVAILABLE");
  const [dirty, setDirty] = useState(false);
  const save = () => runAction(() => request(`${endpoints.equipment}/equipment/${item.id}/status`, { method: "PUT", body: { status }, }), "Equipment status updated.").then(() => setDirty(false));
  return <tr><td><div className="item-cell"><span className="item-illustration"><Icon name="crane" size={20} /></span><span><strong>{item.equipmentName}</strong><small>{item.modelNumber} · #{item.id}</small></span></div></td><td><span className="category-label">{String(item.category || "OTHER").replaceAll("_", " ")}</span></td><td className="rate-cell">{money(item.dailyRate)}<small> / day</small></td><td><span className="location-cell">{item.currentLocation || "—"}</span></td><td><Badge>{item.status}</Badge></td><td><div className="inline-edit"><select value={status} onChange={(event) => { setStatus(event.target.value); setDirty(true); }} aria-label={`Set status for ${item.equipmentName}`}><option>AVAILABLE</option><option>RENTED</option><option>IN_DISPATCH</option><option>DELIVERED_ON_SITE</option><option>UNDER_MAINTENANCE</option></select>{dirty && <button className="save-inline" disabled={busy} onClick={save}><Icon name="check" size={15} /></button>}</div></td></tr>;
}

function RentalsPage({ data, user, runAction, busy, onNavigate }) {
  const [selected, setSelected] = useState(null);
  return (
    <>
      <SectionHeading eyebrow="BOOKING MANAGEMENT" title="Rentals" detail="Reserve available equipment and keep every booking in one place." action={<button className="button button-green" onClick={() => setSelected("new")}><Icon name="plus" size={17} />New rental</button>} />
      <div className="rental-callout"><span className="callout-icon"><Icon name="calendar" size={20} /></span><div><strong>Plan your next site operation</strong><p>Choose an available machine, set the rental dates, and the service will calculate the total cost automatically.</p></div><button className="text-button" onClick={() => setSelected("new")}>Start booking <Icon name="arrow" size={15} /></button></div>
      <section className="panel table-panel">
        <div className="panel-header"><div><p className="eyebrow">BOOKING LEDGER</p><h2>All rentals <span className="heading-count">{data.rentals.length}</span></h2></div><span className="panel-caption">{user ? `Bookings for ${user.username}` : "All registered bookings"}</span></div>
        {data.rentals.length ? <RentalTable rentals={data.rentals} showActions runAction={runAction} busy={busy} onDispatch={() => onNavigate("dispatch")} /> : <EmptyState title="No bookings yet" detail="Create a rental to see dates, equipment, and booking status here." action={<button className="button button-green" onClick={() => setSelected("new")}><Icon name="plus" size={16} />Create first rental</button>} />}
      </section>
      {selected && <RentalModal data={data} user={user} onClose={() => setSelected(null)} onSave={(payload) => runAction(() => request(`${endpoints.rentals}/rentals/book`, { method: "POST", body: payload, token: user?.token }), "Rental confirmed. The equipment has been reserved.").then(() => setSelected(null))} />}
    </>
  );
}

function RentalTable({ rentals, showActions = false, runAction, busy, onDispatch }) {
  return <div className="table-scroll"><table><thead><tr><th>BOOKING</th><th>EQUIPMENT</th><th>RENTAL PERIOD</th><th>CONTRACTOR</th><th>TOTAL</th><th>STATUS</th>{showActions && <th>ACTIONS</th>}</tr></thead><tbody>
    {rentals.map((rental) => <tr key={rental.id || rental.bookingReference}><td><strong className="reference">{rental.bookingReference || `#${rental.id}`}</strong><small className="sub-cell">Booked {dateLabel(rental.createdAt)}</small></td><td><div className="table-primary">{rental.equipmentName || `Equipment #${rental.equipmentId}`}</div><small className="sub-cell">Asset #{rental.equipmentId}</small></td><td>{dateLabel(rental.startDate)}<small className="sub-cell">to {dateLabel(rental.endDate)} · {rental.totalDays || "—"} days</small></td><td>{rental.contractorUsername || "—"}</td><td className="rate-cell">{money(rental.totalCost)}</td><td><Badge>{rental.bookingStatus}</Badge></td>{showActions && <td><div className="row-actions">{rental.bookingStatus !== "CANCELLED" && <button className="table-action" onClick={() => onDispatch?.()}>Dispatch</button>}{rental.bookingStatus === "CONFIRMED" && <button className="table-action danger" disabled={busy} onClick={() => runAction(() => request(`${endpoints.rentals}/rentals/${rental.id}/cancel`, { method: "PUT" }), "Rental cancelled and equipment released.")}>Cancel</button>}</div></td>}</tr>)}
  </tbody></table></div>;
}

function DispatchPage({ data, runAction, busy, trackingQuery, setTrackingQuery, trackingResult, setTrackingResult, onTrack, onAdd }) {
  return (
    <>
      <SectionHeading eyebrow="ASSET MOVEMENT" title="Dispatch" detail="Schedule deliveries, update job-site status, and track assets." action={<button className="button button-green" onClick={onAdd}><Icon name="plus" size={17} />Schedule dispatch</button>} />
      <section className="tracking-panel"><div className="tracking-copy"><span className="tracking-icon"><Icon name="truck" size={20} /></span><div><strong>Track a delivery</strong><p>Enter the tracking number to see the latest dispatch details.</p></div></div><form className="tracking-form" onSubmit={(event) => { event.preventDefault(); onTrack(); }}><input value={trackingQuery} onChange={(event) => setTrackingQuery(event.target.value)} placeholder="e.g. TRK-DISP-48201" aria-label="Tracking number" /><button className="button button-dark">Track asset <Icon name="arrow" size={15} /></button></form>
        {trackingResult && <div className={`tracking-result ${trackingResult.error ? "error" : ""}`}>{trackingResult.error ? trackingResult.error : <><Badge>{trackingResult.data?.dispatchStatus}</Badge><strong>{trackingResult.data?.equipmentName || trackingResult.data?.dispatchTrackingNumber}</strong><span>{trackingResult.data?.siteLocation}</span></>}</div>}
      </section>
      <section className="panel table-panel">
        <div className="panel-header"><div><p className="eyebrow">FLEET MOVEMENT</p><h2>Dispatch schedule <span className="heading-count">{data.dispatches.length}</span></h2></div><span className="panel-caption">Status syncs with equipment inventory</span></div>
        {data.dispatches.length ? <div className="table-scroll"><table><thead><tr><th>TRACKING</th><th>BOOKING</th><th>JOB SITE</th><th>SUPERVISOR</th><th>EXPECTED RETURN</th><th>STATUS</th><th>UPDATE</th></tr></thead><tbody>{data.dispatches.map((item) => <DispatchRow key={item.id} item={item} runAction={runAction} busy={busy} />)}</tbody></table></div> : <EmptyState title="No dispatches scheduled" detail="Scheduled equipment deliveries and their tracking status will appear here." action={<button className="button button-green" onClick={onAdd}><Icon name="plus" size={16} />Schedule dispatch</button>} />}
      </section>
    </>
  );
}

function DispatchRow({ item, runAction, busy }) {
  const [status, setStatus] = useState(item.dispatchStatus);
  const [dirty, setDirty] = useState(false);
  const save = () => runAction(() => request(`${endpoints.dispatch}/dispatch/${item.id}/status`, { method: "PUT", body: { status } }), "Dispatch status updated and equipment synchronized.").then(() => setDirty(false));
  return <tr><td><strong className="reference">{item.dispatchTrackingNumber}</strong><small className="sub-cell">Asset #{item.equipmentId}</small></td><td>{item.bookingReference}</td><td><span className="table-primary">{item.siteLocation}</span></td><td>{item.siteSupervisorName}<small className="sub-cell">{item.supervisorContact}</small></td><td>{dateLabel(item.expectedReturnDate)}</td><td><Badge>{item.dispatchStatus}</Badge></td><td><div className="inline-edit"><select value={status} onChange={(event) => { setStatus(event.target.value); setDirty(true); }} aria-label={`Set dispatch status ${item.dispatchTrackingNumber}`}><option>SCHEDULED</option><option>IN_TRANSIT</option><option>DELIVERED_ON_SITE</option><option>RETURN_IN_TRANSIT</option><option>RETURNED</option></select>{dirty && <button className="save-inline" disabled={busy} onClick={save}><Icon name="check" size={15} /></button>}</div></td></tr>;
}

function PaymentsPage({ data, runAction, busy, onAdd, user }) {
  const [receiptQuery, setReceiptQuery] = useState("");
  const [receiptError, setReceiptError] = useState("");
  return (
    <>
      <SectionHeading eyebrow="BILLING & RECEIPTS" title="Payments" detail="Process rental payments and retrieve official receipts." action={<button className="button button-green" onClick={onAdd}><Icon name="plus" size={17} />Process payment</button>} />
      <section className="payment-summary">
        <div><p className="eyebrow">TOTAL COLLECTED</p><strong>{money(data.payments.reduce((sum, item) => sum + Number(item.totalAmount || 0), 0))}</strong><span>{data.payments.length} payment{data.payments.length === 1 ? "" : "s"} recorded</span></div>
        <div className="tax-note"><span className="tax-icon">%</span><p><strong>GST included</strong><small>Payments include 18% GST, calculated by the payment service.</small></p></div>
      </section>
      <section className="panel table-panel">
        <div className="panel-header"><div><p className="eyebrow">TRANSACTION HISTORY</p><h2>Payments <span className="heading-count">{data.payments.length}</span></h2></div><form className="receipt-search" onSubmit={async (event) => {
          event.preventDefault();
          setReceiptError("");
          if (!receiptQuery.trim()) return;
          try { const result = await request(`${endpoints.payments}/receipt/${encodeURIComponent(receiptQuery.trim())}`, { token: user?.token }); await openReceipt(result.receipt?.transactionId || receiptQuery.trim(), user?.token); }
          catch (error) { setReceiptError(error.message); }
        }}><input value={receiptQuery} onChange={(event) => setReceiptQuery(event.target.value)} placeholder="Find transaction…" aria-label="Find transaction receipt" /><button className="button button-light">Find receipt</button></form></div>
        {receiptError && <p className="inline-error">{receiptError}</p>}
        {data.payments.length ? <div className="table-scroll"><table><thead><tr><th>TRANSACTION</th><th>BOOKING</th><th>CONTRACTOR</th><th>METHOD</th><th>DATE</th><th>TOTAL PAID</th><th>RECEIPT</th></tr></thead><tbody>{data.payments.map((item) => <tr key={item.id || item.transactionId}><td><strong className="reference">{item.transactionId}</strong><small className="sub-cell"><Badge>{item.paymentStatus}</Badge></small></td><td>{item.bookingReference}</td><td>{item.contractorUsername || "—"}</td><td><span className="category-label">{String(item.paymentMethod || "—").replaceAll("_", " ")}</span></td><td>{dateLabel(item.paymentDate)}</td><td className="rate-cell">{money(item.totalAmount)}</td><td><button className="text-button compact" onClick={() => openReceipt(item.transactionId, user?.token)}>View <Icon name="arrow" size={14} /></button></td></tr>)}</tbody></table></div> : <EmptyState title="No payments recorded" detail="Successful rental payments and itemized receipts will be listed here." action={<button className="button button-green" onClick={onAdd}><Icon name="plus" size={16} />Process a payment</button>} />}
      </section>
    </>
  );
}

function NotificationsPage({ notifications, user, runAction, busy, onSignIn }) {
  if (!user) return <><SectionHeading eyebrow="UPDATES & ALERTS" title="Notifications" detail="Stay up to date with equipment and payment activity." /><section className="panel"><EmptyState title="Sign in to view notifications" detail="Your dispatch, payment, and equipment alerts are linked to your contractor account." action={<button className="button button-green" onClick={onSignIn}>Sign in</button>} /></section></>;
  return (
    <>
      <SectionHeading eyebrow="UPDATES & ALERTS" title="Notifications" detail={`Activity and service updates for ${user.username}.`} action={<span className="unread-summary">{notifications.filter((item) => item.status === "UNREAD").length} unread</span>} />
      <section className="panel notification-list">
        {notifications.length ? notifications.map((item) => <article className={`notification-item ${item.status === "UNREAD" ? "unread" : ""}`} key={item.id}>
          <span className={`notification-symbol ${item.notificationType?.includes("PAYMENT") ? "payment" : item.notificationType?.includes("RETURN") ? "return" : ""}`}><Icon name={item.notificationType?.includes("PAYMENT") ? "receipt" : "truck"} size={19} /></span>
          <div className="notification-content"><div className="notification-title"><strong>{item.title}</strong><Badge>{item.status}</Badge></div><p>{item.message}</p><div className="notification-meta"><span>{dateLabel(item.createdAt)}</span>{item.bookingReference && <span>Booking {item.bookingReference}</span>}{item.equipmentName && <span>{item.equipmentName}</span>}</div></div>
          {item.status === "UNREAD" && <button className="mark-read" disabled={busy} onClick={() => runAction(() => request(`${endpoints.notifications}/${item.id}/read`, { method: "PUT" }), "Notification marked as read.")}>Mark read</button>}
        </article>) : <EmptyState title="You’re all caught up" detail="There are no notifications for this account yet." />}
      </section>
    </>
  );
}

function AuthModal({ onClose, onSignIn, notify }) {
  const [mode, setMode] = useState("login");
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ username: "", password: "", companyName: "", licenseNumber: "", email: "", contactPhone: "", officeAddress: "" });
  const update = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));
  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    try {
      if (mode === "signup") {
        const result = await request(`${endpoints.contractor}/auth/signup`, { method: "POST", body: { ...form, role: "CONTRACTOR" } });
        notify(result.status || "Account created. Sign in to continue.");
        setMode("login");
      } else {
        const result = await request(`${endpoints.contractor}/auth/login`, { method: "POST", body: { username: form.username, password: form.password } });
        if (!result.token) throw new Error(result.message || "Sign in did not return an authentication token.");
        onSignIn({ username: result.username, companyName: result.companyName, role: result.role, token: result.token });
      }
    } catch (error) {
      notify(error.message, "error");
    } finally {
      setBusy(false);
    }
  };

  return <Modal title={mode === "login" ? "Welcome back" : "Create your contractor account"} onClose={onClose}>
    <p className="modal-intro">{mode === "login" ? "Sign in to manage your bookings and personal updates." : "Register your business to start booking equipment."}</p>
    <form className="form-grid" onSubmit={submit}>
      {mode === "signup" && <>
        <Field label="Company name"><input required value={form.companyName} onChange={update("companyName")} placeholder="Your construction company" /></Field>
        <Field label="Business license"><input required value={form.licenseNumber} onChange={update("licenseNumber")} placeholder="License number" /></Field>
        <Field label="Email address"><input required type="email" value={form.email} onChange={update("email")} placeholder="name@company.com" /></Field>
        <Field label="Phone number"><input value={form.contactPhone} onChange={update("contactPhone")} placeholder="+91 98765 43210" /></Field>
        <Field label="Office address" className="field-full"><input value={form.officeAddress} onChange={update("officeAddress")} placeholder="City, state" /></Field>
      </>}
      <Field label="Username"><input required autoComplete="username" value={form.username} onChange={update("username")} placeholder="Your account username" /></Field>
      <Field label="Password"><input required type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} value={form.password} onChange={update("password")} placeholder="Enter your password" /></Field>
      <button className="button button-green form-submit field-full" disabled={busy}>{busy ? "Please wait…" : mode === "login" ? "Sign in to BuildAsset" : "Create account"}<Icon name="arrow" size={16} /></button>
    </form>
    <div className="auth-switch">{mode === "login" ? "New to BuildAsset?" : "Already have an account?"}<button onClick={() => setMode(mode === "login" ? "signup" : "login")}>{mode === "login" ? "Create an account" : "Sign in"}</button></div>
    <p className="auth-footnote">Account credentials are sent only to your local API gateway.</p>
  </Modal>;
}

function ProfileModal({ user, onClose, onSignOut }) {
  return <Modal title="Account" onClose={onClose}>
    <div className="profile-card"><span className="profile-avatar large">{user?.username?.slice(0, 1).toUpperCase()}</span><div><strong>{user?.companyName || user?.username}</strong><p>{user?.username}</p></div></div>
    <div className="profile-details"><div><span>Role</span><Badge>{user?.role}</Badge></div><div><span>Session</span><strong className="session-secure"><span />Authenticated</strong></div><div><span>Gateway</span><strong>localhost:8000</strong></div></div>
    <button className="button button-light signout-button" onClick={onSignOut}><Icon name="logout" size={17} />Sign out</button>
  </Modal>;
}

function EquipmentModal({ onClose, onSave }) {
  const [form, setForm] = useState({ equipmentName: "", category: "EXCAVATOR", modelNumber: "", hourlyRate: "", dailyRate: "", currentLocation: "" });
  const [busy, setBusy] = useState(false);
  const update = (key) => (event) => setForm((value) => ({ ...value, [key]: event.target.value }));
  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    try { await onSave({ ...form, hourlyRate: form.hourlyRate ? Number(form.hourlyRate) : null, dailyRate: Number(form.dailyRate), status: "AVAILABLE" }); }
    catch { /* The global toast reports the API error. */ }
    finally { setBusy(false); }
  };
  return <Modal title="Add equipment" onClose={onClose}>
    <p className="modal-intro">Add a machine to your fleet catalog. New assets start as available.</p>
    <form className="form-grid" onSubmit={submit}>
      <Field label="Equipment name" className="field-full"><input required value={form.equipmentName} onChange={update("equipmentName")} placeholder="e.g. Hydraulic excavator" /></Field>
      <Field label="Category"><select value={form.category} onChange={update("category")}><option>EXCAVATOR</option><option>CRANE</option><option>BULLDOZER</option><option>LOADER</option><option>CONCRETE_MIXER</option></select></Field>
      <Field label="Model number"><input required value={form.modelNumber} onChange={update("modelNumber")} placeholder="e.g. CAT-320-GC" /></Field>
      <Field label="Daily rate (₹)"><input required type="number" min="0" step="0.01" value={form.dailyRate} onChange={update("dailyRate")} placeholder="550" /></Field>
      <Field label="Hourly rate (₹)"><input type="number" min="0" step="0.01" value={form.hourlyRate} onChange={update("hourlyRate")} placeholder="Optional" /></Field>
      <Field label="Current location" className="field-full"><input value={form.currentLocation} onChange={update("currentLocation")} placeholder="Central Depot Yard" /></Field>
      <div className="modal-actions field-full"><button type="button" className="button button-light" onClick={onClose}>Cancel</button><button className="button button-green" disabled={busy}>{busy ? "Adding…" : "Add to catalog"}<Icon name="arrow" size={16} /></button></div>
    </form>
  </Modal>;
}

function RentalModal({ data, user, onClose, onSave }) {
  const available = data.equipment.filter((item) => item.status === "AVAILABLE");
  const [form, setForm] = useState({ contractorUsername: user?.username || "", equipmentId: "", startDate: "", endDate: "", deliverySiteAddress: "" });
  const [busy, setBusy] = useState(false);
  const update = (key) => (event) => setForm((value) => ({ ...value, [key]: event.target.value }));
  const selectedEquipment = available.find((item) => String(item.id) === form.equipmentId);
  const days = form.startDate && form.endDate ? Math.max(0, Math.round((new Date(`${form.endDate}T00:00:00`) - new Date(`${form.startDate}T00:00:00`)) / 86400000) + 1) : 0;
  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    try { await onSave({ ...form, equipmentId: Number(form.equipmentId) }); }
    catch { /* The global toast reports the API error. */ }
    finally { setBusy(false); }
  };
  return <Modal title="Create a rental" onClose={onClose}>
    <p className="modal-intro">Rental duration and total cost are confirmed by the rental service.</p>
    <form className="form-grid" onSubmit={submit}>
      <Field label="Contractor username"><input required value={form.contractorUsername} onChange={update("contractorUsername")} placeholder="Your account username" /></Field>
      <Field label="Equipment"><select required value={form.equipmentId} onChange={update("equipmentId")}><option value="">Select available equipment</option>{available.map((item) => <option key={item.id} value={item.id}>{item.equipmentName} · {money(item.dailyRate)}/day</option>)}</select></Field>
      <Field label="Start date"><input required type="date" value={form.startDate} onChange={update("startDate")} /></Field>
      <Field label="End date"><input required type="date" min={form.startDate || undefined} value={form.endDate} onChange={update("endDate")} /></Field>
      <Field label="Delivery site address" className="field-full"><textarea required rows="2" value={form.deliverySiteAddress} onChange={update("deliverySiteAddress")} placeholder="Construction site address" /></Field>
      <div className="booking-estimate field-full"><span>{days ? `${days} rental day${days === 1 ? "" : "s"}` : "Select your rental dates"}<small>Inclusive of start and end dates</small></span><strong>{selectedEquipment && days ? money(days * Number(selectedEquipment.dailyRate)) : "—"}</strong></div>
      <div className="modal-actions field-full"><button type="button" className="button button-light" onClick={onClose}>Cancel</button><button className="button button-green" disabled={busy || !available.length}>{busy ? "Booking…" : "Confirm rental"}<Icon name="arrow" size={16} /></button></div>
      {!available.length && <p className="inline-error field-full">There is no equipment currently marked available.</p>}
    </form>
  </Modal>;
}

function DispatchModal({ data, onClose, onSave }) {
  const eligibleRentals = data.rentals.filter((item) => item.bookingStatus === "CONFIRMED" || item.bookingStatus === "DISPATCHED");
  const [form, setForm] = useState({ bookingReference: "", equipmentId: "", siteLocation: "", siteSupervisorName: "", supervisorContact: "", driverName: "", vehicleNumber: "", expectedReturnDate: "" });
  const [busy, setBusy] = useState(false);
  const update = (key) => (event) => setForm((value) => ({ ...value, [key]: event.target.value }));
  const selectBooking = (event) => {
    const booking = eligibleRentals.find((item) => item.bookingReference === event.target.value);
    setForm((value) => ({ ...value, bookingReference: event.target.value, equipmentId: booking ? String(booking.equipmentId) : "", siteLocation: booking?.deliverySiteAddress || "", expectedReturnDate: booking?.endDate || "" }));
  };
  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    try { await onSave({ ...form, equipmentId: Number(form.equipmentId) }); }
    catch { /* The global toast reports the API error. */ }
    finally { setBusy(false); }
  };
  return <Modal title="Schedule a dispatch" onClose={onClose}>
    <p className="modal-intro">Link a confirmed rental to its delivery and site supervisor.</p>
    <form className="form-grid" onSubmit={submit}>
      <Field label="Rental booking" className="field-full"><select required value={form.bookingReference} onChange={selectBooking}><option value="">Select a booking</option>{eligibleRentals.map((item) => <option key={item.id} value={item.bookingReference}>{item.bookingReference} · {item.equipmentName}</option>)}</select></Field>
      {!eligibleRentals.length && <p className="inline-error field-full">No confirmed rentals are available to dispatch yet.</p>}
      <Field label="Equipment ID"><input required type="number" min="1" value={form.equipmentId} onChange={update("equipmentId")} placeholder="Auto-filled from booking" /></Field>
      <Field label="Expected return"><input type="date" value={form.expectedReturnDate} onChange={update("expectedReturnDate")} /></Field>
      <Field label="Job-site location" className="field-full"><input required value={form.siteLocation} onChange={update("siteLocation")} placeholder="Delivery address" /></Field>
      <Field label="Site supervisor"><input required value={form.siteSupervisorName} onChange={update("siteSupervisorName")} placeholder="Supervisor name" /></Field>
      <Field label="Supervisor contact"><input required value={form.supervisorContact} onChange={update("supervisorContact")} placeholder="+91 98765 43210" /></Field>
      <Field label="Driver name"><input value={form.driverName} onChange={update("driverName")} placeholder="Optional" /></Field>
      <Field label="Vehicle number"><input value={form.vehicleNumber} onChange={update("vehicleNumber")} placeholder="Optional" /></Field>
      <div className="modal-actions field-full"><button type="button" className="button button-light" onClick={onClose}>Cancel</button><button className="button button-green" disabled={busy || !eligibleRentals.length}>{busy ? "Scheduling…" : "Schedule dispatch"}<Icon name="arrow" size={16} /></button></div>
    </form>
  </Modal>;
}

function PaymentModal({ rentals, user, onClose, onSave, onReceipt }) {
  const payable = rentals.filter((item) => item.bookingStatus !== "CANCELLED");
  const [form, setForm] = useState({ bookingReference: "", paymentMethod: "UPI" });
  const [busy, setBusy] = useState(false);
  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    const receiptWindow = window.open("about:blank", "_blank");
    if (receiptWindow) receiptWindow.document.body.textContent = "Processing payment…";
    try {
      const result = await onSave(form);
      if (result?.transactionId) onReceipt(result.transactionId, receiptWindow);
      else receiptWindow?.close();
    } catch {
      receiptWindow?.close();
    }
    finally { setBusy(false); }
  };
  return <Modal title="Process payment" onClose={onClose}>
    <p className="modal-intro">Choose a rental booking to calculate and pay its invoice.</p>
    <form className="form-grid" onSubmit={submit}>
      <Field label="Rental booking" className="field-full"><select required value={form.bookingReference} onChange={(event) => setForm((value) => ({ ...value, bookingReference: event.target.value }))}><option value="">Select a rental booking</option>{payable.map((item) => <option key={item.id} value={item.bookingReference}>{item.bookingReference} · {item.equipmentName} · {money(item.totalCost)}</option>)}</select></Field>
      <Field label="Payment method" className="field-full"><select value={form.paymentMethod} onChange={(event) => setForm((value) => ({ ...value, paymentMethod: event.target.value }))}><option value="UPI">UPI</option><option value="CREDIT_CARD">Credit card</option><option value="NET_BANKING">Net banking</option><option value="PURCHASE_ORDER">Purchase order</option></select></Field>
      <div className="tax-note field-full"><span className="tax-icon">%</span><p><strong>18% GST applied</strong><small>Final total is calculated by the payment service.</small></p></div>
      <div className="modal-actions field-full"><button type="button" className="button button-light" onClick={onClose}>Cancel</button><button className="button button-green" disabled={busy || !payable.length}>{busy ? "Processing…" : "Pay and get receipt"}<Icon name="arrow" size={16} /></button></div>
      {!payable.length && <p className="inline-error field-full">Create a rental booking before processing payment.</p>}
      {!user && <p className="form-hint field-full">The payment will be linked to the contractor on the selected booking.</p>}
    </form>
  </Modal>;
}

async function openReceipt(transactionId, token, notify, receiptWindow) {
  const target = receiptWindow || window.open("about:blank", "_blank");
  if (!target) {
    notify?.("Allow pop-ups to open the payment receipt.", "error");
    return;
  }
  try {
    const result = await request(`${endpoints.payments}/receipt/${encodeURIComponent(transactionId)}`, { token });
    if (!result.receipt) throw new Error("The payment service did not return receipt details.");
    const receipt = new Blob([receiptHtml(result.receipt)], { type: "text/html" });
    const url = URL.createObjectURL(receipt);
    target.opener = null;
    target.location.href = url;
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch (error) {
    target.close();
    notify?.(error.message, "error");
  }
}

function escapeHtml(value) {
  return String(value ?? "—").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

function receiptHtml(receipt) {
  const fields = [
    ["Transaction", receipt.transactionId],
    ["Booking reference", receipt.bookingReference],
    ["Contractor", receipt.contractorUsername],
    ["Payment date", receipt.paymentDate],
    ["Payment method", receipt.paymentMethod],
    ["Equipment", receipt.equipmentName],
    ["Rental period", `${receipt.startDate || "—"} to ${receipt.endDate || "—"}`],
    ["Delivery site", receipt.deliverySiteAddress],
  ];
  const details = fields.map(([label, value]) => `<div><small>${escapeHtml(label)}</small><strong>${escapeHtml(value)}</strong></div>`).join("");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Receipt ${escapeHtml(receipt.transactionId)}</title><style>
    *{box-sizing:border-box}body{margin:0;padding:40px 18px;background:#f3f5f0;color:#253128;font:14px Arial,sans-serif}.receipt{max-width:720px;margin:auto;background:#fff;border:1px solid #e5e9e1;border-radius:12px;overflow:hidden}.head{padding:28px 32px;background:#17231c;color:#fff}.head h1{margin:0;font-size:22px}.head p{margin:7px 0 0;color:#bac6bc;font-size:12px}.paid{float:right;padding:7px 10px;border-radius:16px;background:#a6d375;color:#203024;font-size:10px;font-weight:bold}.content{padding:28px 32px}.grid{display:grid;grid-template-columns:1fr 1fr;gap:20px;border-bottom:1px solid #edf0ea;padding-bottom:24px}.grid div{display:grid;gap:6px}.grid small{color:#818a82;font-size:10px;text-transform:uppercase;letter-spacing:.5px}.grid strong{font-size:13px;font-weight:600;overflow-wrap:anywhere}.total{display:flex;justify-content:space-between;margin-top:22px;padding-top:18px;border-top:1px solid #e7ebe4;font-weight:bold;font-size:16px}.amount{color:#496d37}.print{margin-top:24px;padding:10px 18px;border:0;border-radius:6px;background:#17231c;color:white;font-weight:bold;cursor:pointer}@media print{body{padding:0;background:#fff}.receipt{border:0}.print{display:none}}@media(max-width:520px){.head,.content{padding:22px}.grid{grid-template-columns:1fr;gap:14px}}
    </style></head><body><main class="receipt"><header class="head"><span class="paid">PAID · ${escapeHtml(receipt.paymentStatus)}</span><h1>BuildAsset Logistics</h1><p>Equipment rental payment receipt</p></header><section class="content"><div class="grid">${details}</div><div class="total"><span>Total paid (includes ${escapeHtml(receipt.taxRate)}% GST)</span><span class="amount">${escapeHtml(money(receipt.totalAmount))}</span></div><button class="print" onclick="window.print()">Print receipt</button></section></main></body></html>`;
}

export default App;
