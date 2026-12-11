
/* ============================================================
   OTIMO NEXUS ADMIN
   ============================================================ */


// ============================================================
// 1. HELPERS, UTILITIES AND SUPABASE CONFIGURATION
// ============================================================


// DOM SELECTORS

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];


// CURRENCY FORMATTER

const money = n =>
    "KSh " + Number(n || 0).toLocaleString("en-KE", {
        minimumFractionDigits: 0,
        maximumFractionDigits: 2
    });


// INITIALS GENERATOR

const ini = name =>
    String(name || "OTIMO")
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .map(x => x[0])
        .join("")
        .slice(0, 2)
        .toUpperCase();


// DATE HELPERS

const ymd = date =>
    date.getFullYear() + "-" +
    String(date.getMonth() + 1).padStart(2, "0") + "-" +
    String(date.getDate()).padStart(2, "0");

const d = days => {
    const date = new Date();
    date.setDate(date.getDate() + days);
    return ymd(date);
};

const today = ymd(new Date());


// DATE FORMATTER FOR DISPLAY

const formatDate = value => {
    if (!value) return "—";

    const date = new Date(value + "T00:00:00");

    if (Number.isNaN(date.getTime())) return "—";

    return date.toLocaleDateString("en-KE", {
        day: "numeric",
        month: "short",
        year: "numeric"
    });
};


// STATUS LABELS

const LABEL = {
    pending: "Pending",
    in_progress: "In Progress",
    on_hold: "On Hold",
    completed: "Completed",
    approved: "Approved",
    rejected: "Rejected",
    converted: "Converted",
    confirmed: "Confirmed",
    cancelled: "Cancelled",
    received: "Received",
    failed: "Failed",
    refunded: "Refunded",
    published: "Published",
    draft: "Draft"
};


// HTML ESCAPING
// Prevents user-controlled text from being interpreted as HTML.

const esc = value =>
    String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    }[char]));


// STATUS CHIP

const chip = status => {
    const normalizedStatus = String(status || "unknown");

    const label = LABEL[normalizedStatus] || normalizedStatus;

    const safeStatus = /^[a-z_]+$/.test(normalizedStatus)
        ? normalizedStatus
        : "pending";

    return `
        <span class="chip" style="--c:var(--${safeStatus})">
            ${esc(label)}
        </span>
    `;
};


// ============================================================
// SUPABASE CONFIGURATION
// ============================================================

const SUPABASE_URL =
    "https://osqhorboswvjbevodlvu.supabase.co";

const SUPABASE_KEY =
    "sb_publishable_lIjZwtXMesU7ntHm06v5Qg_ZPYe-TOm";

const { createClient } = supabase;


// ============================================================
// SHARED AUTH SESSION STORAGE
// ============================================================

const adminAuthStorage = {

    getItem(key) {

        return (
            localStorage.getItem(key) ??
            sessionStorage.getItem(key)
        );

    },

    setItem(key, value) {

        if (sessionStorage.getItem(key) !== null) {

            sessionStorage.setItem(key, value);

        } else {

            localStorage.setItem(key, value);

        }

    },

    removeItem(key) {

        localStorage.removeItem(key);

        sessionStorage.removeItem(key);

    }

};


// ============================================================
// INITIALIZE SUPABASE
// ============================================================

const supabaseClient = createClient(
    SUPABASE_URL,
    SUPABASE_KEY,
    {
        auth: {
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: true,
            storage: adminAuthStorage
        }
    }
);


// AUTHENTICATED ADMIN DETAILS

let currentUser = null;
let adminProfile = null;


// ============================================================
// 2. APPLICATION DATA — LOADED FROM SUPABASE
// ============================================================


// All arrays start empty.
// Actual records will be fetched from Supabase.

let services = [];
let clients = [];
let projects = [];
let requests = [];
let bookings = [];
let messages = [];
let notes = [];
let portfolio = [];
let payments = [];
let activity = [];


// APPLICATION STATE

let editing = null;

let charts = {};

let first = true;

let sel = 0;

let current = "overview";


// ============================================================
// 3. DATA LOOKUP AND NOTIFICATION HELPERS
// ============================================================


// ------------------------------------------------------------
// CLIENT LOOKUP
// ------------------------------------------------------------

const cN = id =>
    clients.find(c => c.id === id)?.name || "Unknown client";


// ------------------------------------------------------------
// SERVICE LOOKUP
// ------------------------------------------------------------

const sN = id =>
    services.find(s => s.id === id)?.name || "Unknown service";


// ------------------------------------------------------------
// PROJECT PAYMENT CALCULATIONS
// ------------------------------------------------------------


// Only payments marked as received count as money collected.

const paid = projectId =>
    payments
        .filter(payment =>
            payment.project === projectId &&
            payment.status === "received"
        )
        .reduce(
            (total, payment) =>
                total + Number(payment.amount || 0),
            0
        );


// ------------------------------------------------------------
// OUTSTANDING PROJECT BALANCE
// ------------------------------------------------------------


// Contract value minus payments already received.

const due = project =>
    Math.max(
        0,
        Number(project.value || 0) - paid(project.id)
    );


// ------------------------------------------------------------
// PROJECT DEADLINE CHECK
// ------------------------------------------------------------


// A project is overdue when:
// 1. It has a deadline.
// 2. The deadline has passed.
// 3. It is not completed or cancelled.

const overdue = project =>
    Boolean(
        project.deadline &&
        project.deadline < today &&
        project.status !== "completed" &&
        project.status !== "cancelled"
    );


// ------------------------------------------------------------
// TIMESTAMP HELPER
// ------------------------------------------------------------

const stamp = () =>
    new Date().toLocaleTimeString("en-GB", {
        hour: "2-digit",
        minute: "2-digit"
    });


// ============================================================
// ACTIVITY LOGGING
// ============================================================


// Local activity display.
// Persistent activity_logs integration will be handled
// when we connect the dashboard actions to Supabase.

function log(message) {

    const item = {
        message: String(message || ""),
        time: stamp()
    };

    activity.unshift(item);

    activity = activity.slice(0, 25);

    const list = $("#activity-list");

    if (list) {
        list.innerHTML = activity.map(item => `
            <li>
                <time>${esc(item.time)}</time>
                ${esc(item.message)}
            </li>
        `).join("");
    }
}


// ============================================================
// NOTIFICATION HELPERS
// ============================================================


// Local notification display.
// Supabase persistence will be connected in the notification
// integration section.

function notify(title, message) {

    const item = {
        id: crypto.randomUUID(),
        title: String(title || ""),
        text: String(message || ""),
        time: "just now",
        read: false
    };

    notes.unshift(item);

    renderNotes();
}


// ============================================================
// TOAST NOTIFICATIONS
// ============================================================

function toast(message) {

    const element = $("#toast");

    if (!element) return;

    element.textContent = String(message || "");

    element.classList.add("on");

    clearTimeout(element.h);

    element.h = setTimeout(() => {
        element.classList.remove("on");
    }, 2200);
}


// ============================================================
// EMPTY STATE
// ============================================================

const empty = (icon, message) => `
    <div class="empty-state">
        <i class="fa-solid fa-${esc(icon)}"></i>
        <p>${esc(message)}</p>
    </div>
`;


// ============================================================
// ADMIN AUTHENTICATION GUARD
// ============================================================


// Verify that:
// 1. A user has an active Supabase session.
// 2. The user's profile exists.
// 3. The user's role is administrator.

async function requireAdmin() {

    try {

        // ----------------------------------------------------
        // CHECK AUTHENTICATED SESSION
        // ----------------------------------------------------

        const {
            data: { session },
            error: sessionError
        } = await supabaseClient.auth.getSession();

        if (sessionError) {
            throw sessionError;
        }

        if (!session) {

            location.replace("login.html");

            return false;
        }


        // ----------------------------------------------------
        // STORE CURRENT USER
        // ----------------------------------------------------

        currentUser = session.user;


        // ----------------------------------------------------
        // FETCH ADMIN PROFILE
        // ----------------------------------------------------

        const {
            data: profile,
            error: profileError
        } = await supabaseClient
            .from("profiles")
            .select("id, full_name, role")
            .eq("id", currentUser.id)
            .maybeSingle();

        if (profileError) {
            throw profileError;
        }


        // ----------------------------------------------------
        // VERIFY ADMIN ROLE
        // ----------------------------------------------------

        if (!profile || profile.role !== "admin") {

            await supabaseClient.auth.signOut();

            location.replace("login.html");

            return false;
        }


        // ----------------------------------------------------
        // STORE VERIFIED ADMIN PROFILE
        // ----------------------------------------------------

        adminProfile = profile;

        return true;


    } catch (error) {

        console.error(
            "Admin authentication error:",
            error
        );

        toast("Unable to verify administrator access.");

        return false;
    }
}



// ============================================================
// 4. TABLE CONFIGURATION
// ============================================================


// ------------------------------------------------------------
// PHONE NUMBER HELPER FOR WHATSAPP
// ------------------------------------------------------------

const whatsappNumber = phone => {
    let number = String(phone || "").replace(/\D/g, "");

    if (number.startsWith("0")) {
        number = "254" + number.slice(1);
    }

    return number;
};


// ------------------------------------------------------------
// TABLE DEFINITIONS
// ------------------------------------------------------------

const TABLES = {

    // --------------------------------------------------------
    // CLIENTS TABLE
    // --------------------------------------------------------

    clients: {

        cols: [
            "Client",
            "Email",
            "Phone",
            "Projects",
            "Joined",
            "Action"
        ],

        search: "client-search",

        items: () => clients.map(c => ({

            k: `${c.name || ""} ${c.email || ""} ${c.phone || ""}`,

            h: `
                <tr>
                    <td>
                        <div class="who">
                            <i>${esc(ini(c.name))}</i>
                            ${esc(c.name || "Unnamed client")}
                        </div>
                    </td>

                    <td>${esc(c.email || "—")}</td>

                    <td class="n">${esc(c.phone || "—")}</td>

                    <td class="n">
                        ${projects.filter(p => p.client === c.id).length}
                    </td>

                    <td class="n">
                        ${esc(c.joined || "—")}
                    </td>

                    <td class="row-actions">
                        <button
                            data-act="client-view"
                            data-id="${esc(c.id)}">
                            View
                        </button>
                    </td>
                </tr>
            `
        })),

        none: "No clients yet."
    },


    // --------------------------------------------------------
    // PROJECTS TABLE
    // --------------------------------------------------------

    projects: {

        cols: [
            "Project",
            "Client",
            "Service",
            "Progress",
            "Status",
            "Deadline",
            "Action"
        ],

        search: "project-search",

        filter: "project-status-filter",

        items: () => projects.map(p => {

            const progress = Math.min(
                100,
                Math.max(0, Number(p.progress || 0))
            );

            const isLate = overdue(p);

            return {

                k: `${p.name || ""} ${cN(p.client)}`,

                s: p.status,

                o: isLate,

                h: `
                    <tr>
                        <td>
                            <strong>${esc(p.name || "Untitled project")}</strong>

                            <div class="muted">
                                ${money(p.value)}
                                | paid ${money(paid(p.id))}
                                | due ${money(due(p))}
                            </div>
                        </td>

                        <td>${esc(cN(p.client))}</td>

                        <td>${esc(sN(p.service))}</td>

                        <td>
                            <span class="bar">
                                <i style="width:${progress}%"></i>
                            </span>

                            <span class="mono">${progress}%</span>
                        </td>

                        <td>${chip(p.status)}</td>

                        <td class="n ${isLate ? "late" : ""}">
                            ${esc(formatDate(p.deadline))}
                        </td>

                        <td class="row-actions">
                            <button
                                data-act="pay"
                                data-id="${esc(p.id)}">
                                Payment
                            </button>

                            <button
                                data-act="edit-project"
                                data-id="${esc(p.id)}">
                                Edit
                            </button>

                            <button
                                class="danger"
                                data-act="del-project"
                                data-id="${esc(p.id)}">
                                Delete
                            </button>
                        </td>
                    </tr>
                `
            };
        }),

        none: "No projects yet."
    },


    // --------------------------------------------------------
    // SERVICE REQUESTS TABLE
    // --------------------------------------------------------

    requests: {

        cols: [
            "Request",
            "Client",
            "Service",
            "Submitted",
            "Status",
            "Action"
        ],

        search: "request-search",

        filter: "request-status-filter",

        items: () => requests.map(r => ({

            k: `${r.title || ""} ${cN(r.client)}`,

            s: r.status,

            h: `
                <tr>
                    <td>
                        <strong>
                            ${esc(r.title || "Untitled request")}
                        </strong>

                        <div class="muted">
                            ${
                                r.budget !== undefined &&
                                r.budget !== null &&
                                r.budget !== ""
                                    ? money(r.budget)
                                    : "Budget not specified"
                            }
                        </div>
                    </td>

                    <td>${esc(cN(r.client))}</td>

                    <td>${esc(sN(r.service))}</td>

                    <td class="n">
                        ${esc(formatDate(r.date))}
                    </td>

                    <td>${chip(r.status)}</td>

                    <td class="row-actions">
                        ${
                            r.status === "pending"
                                ? `
                                    <button
                                        data-act="req-approved"
                                        data-id="${esc(r.id)}">
                                        Approve
                                    </button>

                                    <button
                                        class="danger"
                                        data-act="req-rejected"
                                        data-id="${esc(r.id)}">
                                        Reject
                                    </button>
                                `
                                : r.status === "approved"
                                    ? `
                                        <button
                                            data-act="req-convert"
                                            data-id="${esc(r.id)}">
                                            Convert to project
                                        </button>
                                    `
                                    : `
                                        <span class="muted">Done</span>
                                    `
                        }
                    </td>
                </tr>
            `
        })),

        none: "No service requests yet."
    },


    // --------------------------------------------------------
    // BOOKINGS TABLE
    // --------------------------------------------------------

    bookings: {

        cols: [
            "Client",
            "Service",
            "Date",
            "Time",
            "Status",
            "Action"
        ],

        search: "booking-search",

        filter: "booking-status-filter",

        items: () => bookings.map(b => {

            const client = clients.find(c => c.id === b.client);

            const phone = whatsappNumber(client?.phone);

            const showWhatsApp = $("#set-whatsapp")?.checked;

            return {

                k: `${cN(b.client)} ${sN(b.service)}`,

                s: b.status,

                h: `
                    <tr>
                        <td>${esc(cN(b.client))}</td>

                        <td>${esc(sN(b.service))}</td>

                        <td class="n">
                            ${esc(formatDate(b.date))}
                        </td>

                        <td class="n">
                            ${esc(b.time || "—")}
                        </td>

                        <td>
                            ${chip(b.status)}

                            <select
                                data-act="bk-status"
                                data-id="${esc(b.id)}"
                                aria-label="Change booking status">

                                ${[
                                    "pending",
                                    "confirmed",
                                    "completed",
                                    "cancelled"
                                ].map(s => `
                                    <option
                                        value="${s}"
                                        ${s === b.status ? "selected" : ""}>
                                        ${LABEL[s]}
                                    </option>
                                `).join("")}

                            </select>
                        </td>

                        <td class="row-actions">
                            ${
                                showWhatsApp && phone
                                    ? `
                                        <a
                                            href="https://wa.me/${esc(phone)}"
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            aria-label="Contact client on WhatsApp">
                                            WhatsApp
                                        </a>
                                    `
                                    : ""
                            }
                        </td>
                    </tr>
                `
            };
        }),

        none: "No bookings yet."
    }

};


// ============================================================
// 5. TABLE RENDERING
// ============================================================


function renderTable(name) {

    const t = TABLES[name];

    if (!t) {
        console.error("Unknown table:", name);
        return;
    }

    const searchInput = $("#" + t.search);

    const filterInput = t.filter
        ? $("#" + t.filter)
        : null;

    const q = (searchInput?.value || "").trim().toLowerCase();

    const f = filterInput?.value || "all";


    // BUILD AND FILTER TABLE ROWS

    const rows = t.items().filter(item => {

        const matchesSearch = String(item.k || "")
            .toLowerCase()
            .includes(q);

        const matchesFilter =
            f === "all" ||
            (f === "overdue"
                ? item.o === true
                : item.s === f);

        return matchesSearch && matchesFilter;
    });


    // RENDER TABLE

    const container = $("#t-" + name);

    if (!container) {
        console.warn("Table container not found:", name);
        return;
    }

    container.innerHTML = `
        <table class="data-table">

            <thead>
                <tr>
                    ${t.cols.map(c => `<th>${esc(c)}</th>`).join("")}
                </tr>
            </thead>

            <tbody>
                ${
                    rows.length
                        ? rows.map(r => r.h).join("")
                        : `
                            <tr>
                                <td
                                    colspan="${t.cols.length}"
                                    class="table-empty">

                                    ${esc(t.none)}
                                    Try a different search or filter.

                                </td>
                            </tr>
                        `
                }
            </tbody>

        </table>
    `;
}


// ============================================================
// 6. OVERVIEW AND ANALYTICS
// ============================================================


// ------------------------------------------------------------
// STATISTIC CARD GENERATOR
// ------------------------------------------------------------

function statCard(
    icon,
    label,
    val,
    sub,
    color,
    go,
    num,
    f
) {

    return `
        <button
            class="stat-card"
            style="--c:${esc(color)}"
            data-go="${esc(go)}"
            ${f ? `data-f="${esc(f)}"` : ""}>

            <div class="stat-icon">
                <i class="fa-solid fa-${esc(icon)}"></i>
            </div>

            <div class="stat-info">

                <span>${esc(label)}</span>

                <h3 ${num !== undefined ? `data-count="${Number(num)}"` : ""}>
                    ${esc(val)}
                </h3>

                <small>${esc(sub)}</small>

            </div>

        </button>
    `;
}


// ------------------------------------------------------------
// NUMBER COUNT-UP ANIMATION
// ------------------------------------------------------------

function countUp() {

    $$("[data-count]").forEach(el => {

        const to = Number(el.dataset.count || 0);

        if (!first) {
            el.textContent = to;
            return;
        }

        const t0 = performance.now();

        (function step(t) {

            const p = Math.min((t - t0) / 700, 1);

            el.textContent = Math.round(
                to * (1 - Math.pow(1 - p, 3))
            );

            if (p < 1) {
                requestAnimationFrame(step);
            }

        })(t0);
    });
}


// ------------------------------------------------------------
// OVERVIEW STATISTICS
// ------------------------------------------------------------

function renderStats() {

    // PROJECT COUNTS

    const act = projects.filter(
        p => p.status === "in_progress"
    ).length;

    const done = projects.filter(
        p => p.status === "completed"
    ).length;

    const pend = requests.filter(
        r => r.status === "pending"
    ).length;


    // MAIN STATISTICS

    const stats = $("#stats");

    if (stats) {

        stats.innerHTML =

            statCard(
                "users",
                "Total clients",
                clients.length,
                "Registered clients",
                "#3de0ff",
                "clients",
                clients.length
            ) +

            statCard(
                "folder-open",
                "Active projects",
                act,
                "In progress",
                "#a66bff",
                "projects",
                act
            ) +

            statCard(
                "clipboard-list",
                "Pending requests",
                pend,
                "Awaiting review",
                "#ffb020",
                "requests",
                pend
            ) +

            statCard(
                "circle-check",
                "Completed",
                done,
                "Delivered",
                "#2ee6a0",
                "projects",
                done
            );
    }

    countUp();


    // --------------------------------------------------------
    // FINANCIAL CALCULATIONS
    // --------------------------------------------------------

    // Only received payments count as revenue.

    const rev = payments
        .filter(payment => payment.status === "received")
        .reduce(
            (total, payment) =>
                total + Number(payment.amount || 0),
            0
        );


    // Outstanding balances across all projects.

    const open = projects.reduce(
        (total, project) =>
            total + due(project),
        0
    );


    // Projects past their deadlines.

    const ov = projects.filter(overdue).length;


    // --------------------------------------------------------
    // REQUEST CONVERSION RATE
    // --------------------------------------------------------

    const conv = requests.length
        ? Math.round(
            requests.filter(r => r.status === "converted").length /
            requests.length * 100
        )
        : 0;


    // --------------------------------------------------------
    // KPI ROW
    // --------------------------------------------------------

    const kpiRow = $("#kpi-row");

    if (kpiRow) {

        const averageProject = projects.length
            ? projects.reduce(
                (total, project) =>
                    total + Number(project.value || 0),
                0
            ) / projects.length
            : 0;

        kpiRow.innerHTML =

            statCard(
                "coins",
                "Revenue received",
                money(rev),
                "Payments collected",
                "#2ee6a0",
                "projects"
            ) +

            statCard(
                "hourglass-half",
                "Outstanding payments",
                money(open),
                "Still owed by clients",
                "#ff8a4c",
                "projects"
            ) +

            statCard(
                "right-left",
                "Conversion rate",
                conv + "%",
                "Requests turned into projects",
                "#3de0ff",
                "requests"
            ) +

            statCard(
                "scale-balanced",
                "Average project",
                money(averageProject),
                "Across all projects",
                "#ffb020",
                "projects"
            );
    }


    // --------------------------------------------------------
    // FINANCIAL STATISTICS
    // --------------------------------------------------------

    const finStats = $("#fin-stats");

    if (finStats) {

        finStats.innerHTML =

            statCard(
                "coins",
                "Total revenue",
                money(rev),
                "Payments received",
                "#2ee6a0",
                "analytics"
            ) +

            statCard(
                "file-invoice-dollar",
                "Outstanding payments",
                money(open),
                "Still owed by clients",
                "#ff8a4c",
                "projects"
            ) +

            statCard(
                "triangle-exclamation",
                "Overdue projects",
                ov,
                "Past deadline, not completed",
                "#ff5d6c",
                "projects",
                undefined,
                "overdue"
            );
    }


    // --------------------------------------------------------
    // PENDING REQUEST DECISIONS
    // --------------------------------------------------------

    const decisionList = $("#decision-list");

    const pendingRequests = requests.filter(
        r => r.status === "pending"
    );

    if (decisionList) {

        decisionList.innerHTML = pendingRequests.length

            ? pendingRequests.map(r => `
                <div class="decision">

                    <div>
                        <strong>
                            ${esc(r.title || "Untitled request")}
                        </strong>

                        <small>
                            ${esc(cN(r.client))}
                            |
                            ${esc(sN(r.service))}
                        </small>
                    </div>

                    <div class="row-actions">

                        <button
                            data-act="req-approved"
                            data-id="${esc(r.id)}">
                            Approve
                        </button>

                        <button
                            class="danger"
                            data-act="req-rejected"
                            data-id="${esc(r.id)}">
                            Reject
                        </button>

                    </div>

                </div>
            `).join("")

            : empty(
                "circle-check",
                "All clear. No requests waiting."
            );
    }


    // --------------------------------------------------------
    // PROJECT STATUS LEGEND
    // --------------------------------------------------------

    const statusLegend = $("#status-legend");

    const statuses = [
        "pending",
        "in_progress",
        "on_hold",
        "completed"
    ];

    if (statusLegend) {

        statusLegend.innerHTML = statuses.map(s => {

            const count = projects.filter(
                p => p.status === s
            ).length;

            return `
                <div>
                    <i style="--c:var(--${s})"></i>

                    ${esc(LABEL[s])}

                    <b class="mono">${count}</b>
                </div>
            `;
        }).join("");
    }


    // --------------------------------------------------------
    // TOP CLIENTS
    // --------------------------------------------------------

    const topClients = $("#top-clients");

    if (topClients) {

        topClients.innerHTML = clients

            .map(c => ({

                id: c.id,

                name: c.name,

                value: projects
                    .filter(p => p.client === c.id)
                    .reduce(
                        (total, p) =>
                            total + Number(p.value || 0),
                        0
                    )
            }))

            .sort((a, b) => b.value - a.value)

            .slice(0, 5)

            .map(c => `
                <div
                    class="decision"
                    style="border-left-color:var(--cyan)">

                    <strong>${esc(c.name || "Unnamed client")}</strong>

                    <span class="mono">${money(c.value)}</span>

                </div>
            `)

            .join("") || empty(
                "users",
                "No client records available yet."
            );
    }
}


// ============================================================
// CHARTS AND ANALYTICS
// ============================================================

function renderCharts() {

    // --------------------------------------------------------
    // CHECK CHART.JS
    // --------------------------------------------------------

    if (typeof Chart === "undefined") {

        $$(".chart-container").forEach(container => {

            container.innerHTML = empty(
                "plug",
                "Charts need an internet connection to load Chart.js."
            );

        });

        return;
    }


    // --------------------------------------------------------
    // CHART THEME
    // --------------------------------------------------------

    const css = getComputedStyle(document.documentElement);

    const muted = css.getPropertyValue("--muted").trim();

    const grid = "rgba(125,139,176,.15)";


    // --------------------------------------------------------
    // CHART CREATOR
    // --------------------------------------------------------

    const mk = (id, cfg) => {

        const canvas = $("#" + id);

        if (!canvas) {
            console.warn("Chart canvas not found:", id);
            return;
        }

        if (charts[id]) {
            charts[id].destroy();
        }

        charts[id] = new Chart(canvas, cfg);
    };


    // --------------------------------------------------------
    // ANALYTICS PERIOD
    // --------------------------------------------------------

    const periodInput = $("#analytics-period");

    const per = Math.max(
        7,
        Number(periodInput?.value || 30)
    );


    // --------------------------------------------------------
    // PROJECT ACTIVITY OVER TIME
    // --------------------------------------------------------

    const labels = [];

    const started = [];

    const delivered = [];


    // Seven time intervals across the selected period.

    for (let i = 0; i < 7; i++) {

        const endOffset = Math.round(
            ((6 - i) / 7) * per
        );

        const startOffset = Math.round(
            ((7 - i) / 7) * per
        );

        const from = d(-startOffset);

        const to = d(-endOffset);

        labels.push(to.slice(5));


        // Projects created during this interval.

        started.push(
            projects.filter(p =>
                p.started &&
                p.started > from &&
                p.started <= to
            ).length
        );


        // Only count projects with an actual recorded
        // completion date. We will connect completed_at
        // when that field is added to the database.

        delivered.push(
            projects.filter(p =>
                p.completedAt &&
                p.completedAt > from &&
                p.completedAt <= to
            ).length
        );
    }


    // --------------------------------------------------------
    // SHARED AXIS CONFIGURATION
    // --------------------------------------------------------

    const axes = () => ({

        x: {
            ticks: {
                color: muted
            },

            grid: {
                display: false
            }
        },

        y: {
            ticks: {
                color: muted,
                precision: 0
            },

            grid: {
                color: grid
            },

            beginAtZero: true
        }
    });


    // --------------------------------------------------------
    // PROJECT ACTIVITY CHART
    // --------------------------------------------------------

    mk("projects-chart", {

        type: "line",

        data: {

            labels,

            datasets: [

                {
                    label: "Started",

                    data: started,

                    borderColor: "#3de0ff",

                    backgroundColor: "rgba(61,224,255,.12)",

                    fill: true,

                    tension: .35
                },

                {
                    label: "Delivered",

                    data: delivered,

                    borderColor: "#2ee6a0",

                    backgroundColor: "rgba(46,230,160,.08)",

                    tension: .35
                }

            ]
        },

        options: {

            maintainAspectRatio: false,

            plugins: {

                legend: {
                    labels: {
                        color: muted
                    }
                }
            },

            scales: axes()
        }
    });


    // --------------------------------------------------------
    // PROJECT STATUS CHART
    // --------------------------------------------------------

    const statuses = [
        "pending",
        "in_progress",
        "on_hold",
        "completed"
    ];

    mk("status-chart", {

        type: "doughnut",

        data: {

            labels: statuses.map(s => LABEL[s]),

            datasets: [

                {
                    data: statuses.map(s =>
                        projects.filter(p => p.status === s).length
                    ),

                    backgroundColor: [
                        "#ffb020",
                        "#a66bff",
                        "#ff8a4c",
                        "#2ee6a0"
                    ],

                    borderWidth: 0
                }

            ]
        },

        options: {

            maintainAspectRatio: false,

            cutout: "70%",

            plugins: {

                legend: {
                    display: false
                }
            }
        }
    });


    // --------------------------------------------------------
    // REVENUE BY SERVICE CHART
    // --------------------------------------------------------

    mk("revenue-chart", {

        type: "bar",

        data: {

            labels: services.map(s =>
                String(s.name || "Service").split(" ")[0]
            ),

            datasets: [

                {
                    label: "Revenue received",

                    data: services.map(s =>

                        projects

                            .filter(p => p.service === s.id)

                            .reduce(
                                (total, p) =>
                                    total + paid(p.id),
                                0
                            )
                    ),

                    backgroundColor: services.map(
                        s => s.color || "#3de0ff"
                    ),

                    borderRadius: 8
                }

            ]
        },

        options: {

            maintainAspectRatio: false,

            plugins: {

                legend: {
                    display: false
                }
            },

            scales: axes()
        }
    });
}



// ============================================================
// 7. MESSAGES, NOTIFICATIONS, SERVICES AND PORTFOLIO
// ============================================================

// ------------------------------------------------------------
// MESSAGE RENDERING
// Uses the actual messages table columns:
// sender_name, sender_email, sender_phone, subject,
// message, is_read, created_at
// ------------------------------------------------------------

function renderMessages(id = null) {

    const list = $("#message-list");
    const reader = $("#message-reader");

    if (!list || !reader) return;

    list.innerHTML = messages.length
        ? messages.map(m => `
            <div
                class="msg ${m.read ? "" : "unread"} ${String(m.id) === String(id) ? "sel" : ""}"
                data-act="msg-open"
                data-id="${esc(m.id)}">

                <div class="who">
                    <i>${esc(ini(m.from))}</i>

                    <div>
                        <strong>${esc(m.from || "Unknown sender")}</strong>
                        <small>${esc(m.subject || "No subject")}</small>
                    </div>
                </div>

            </div>
        `).join("")
        : empty("envelope", "No messages received yet.");

    const m = messages.find(x => String(x.id) === String(id));

    reader.innerHTML = m
        ? `
            <div class="reader">

                <h3>${esc(m.subject || "No subject")}</h3>

                <span class="muted">
                    ${esc(m.from || "Unknown sender")}
                    |
                    ${esc(m.email || "No email")}
                    |
                    ${esc(formatDate(m.date))}
                </span>

                <div class="body">${esc(m.body || "")}</div>

                ${
                    m.email
                        ? `
                            <a
                                class="primary-button"
                                href="mailto:${encodeURIComponent(m.email)}?subject=${encodeURIComponent("Re: " + (m.subject || ""))}">
                                Reply by email
                            </a>
                        `
                        : ""
                }

            </div>
        `
        : empty("envelope-open", "Select a message to read it.");

    const unread = messages.filter(m => !m.read).length;

    const count = $("#message-count");

    if (count) {
        count.textContent = unread;
        count.dataset.n = unread;
    }
}

// ------------------------------------------------------------
// NOTIFICATION RENDERING
// Uses the actual notifications table columns:
// title, message, type, is_read, created_at
// ------------------------------------------------------------

function renderNotes() {

    const list = $("#notification-list");

    if (!list) return;

    list.innerHTML = notes.length
        ? notes.map(n => `
            <div
                class="note ${n.read ? "" : "new"}"
                data-act="note-read"
                data-id="${esc(n.id)}">

                <i class="fa-solid fa-bell"></i>

                <div>
                    <strong>${esc(n.title)}</strong>

                    <small>
                        ${esc(n.text)}
                        |
                        ${esc(n.time || "—")}
                    </small>
                </div>

            </div>
        `).join("")
        : empty("bell", "No notifications yet.");

    const dot = $("#bell-dot");

    if (dot) {
        dot.hidden = !notes.some(n => !n.read);
    }
}

// ------------------------------------------------------------
// SERVICE AND PORTFOLIO ICON HELPERS
// ------------------------------------------------------------

function serviceIcon(service) {

    const category = String(service.category || "").toLowerCase();

    if (category.includes("web")) return "code";
    if (category.includes("design")) return "palette";
    if (category.includes("network")) return "network-wired";
    if (category.includes("security")) return "shield-halved";
    if (category.includes("media")) return "photo-film";
    if (category.includes("software")) return "laptop-code";

    return "gear";
}

function serviceColor(service) {

    const category = String(service.category || "").toLowerCase();

    if (category.includes("web")) return "#3de0ff";
    if (category.includes("design")) return "#a66bff";
    if (category.includes("network")) return "#2ee6a0";
    if (category.includes("security")) return "#ff5d6c";
    if (category.includes("media")) return "#ffb020";

    return "#3de0ff";
}

// ------------------------------------------------------------
// SERVICE AND PORTFOLIO CARDS
// Uses actual Supabase fields.
// services: name, description, category, is_active
// portfolio: title, description, category, image_url,
// project_url, status
// ------------------------------------------------------------

function renderCards() {

    const serviceGrid = $("#services-grid");
    const portfolioGrid = $("#portfolio-grid");

    // SERVICES

    if (serviceGrid) {

        serviceGrid.innerHTML = services.length
            ? services.map(s => {

                const active = Boolean(s.active);

                return `
                    <article
                        class="service-admin-card"
                        style="--c:${serviceColor(s)}">

                        <i class="fa-solid fa-${serviceIcon(s)}"></i>

                        <h3>${esc(s.name)}</h3>

                        <p>${esc(s.desc || "No description provided.")}</p>

                        <div class="foot">

                            <span>
                                ${projects.filter(p => p.service === s.id).length}
                                projects
                            </span>

                            <label class="switch">

                                <input
                                    type="checkbox"
                                    data-act="svc-toggle"
                                    data-id="${esc(s.id)}"
                                    ${active ? "checked" : ""}>

                                <span></span>

                                ${active ? "Active" : "Hidden"}

                            </label>

                        </div>

                    </article>
                `;
            }).join("")
            : empty("gear", "No services have been added yet.");
    }

    // PORTFOLIO

    if (portfolioGrid) {

        portfolioGrid.innerHTML = portfolio.length
            ? portfolio.map(p => {

                const published = p.published;

                const category = p.category || "Portfolio";

                const icon = serviceIcon({ category });

                const color = serviceColor({ category });

                return `
                    <article
                        class="service-admin-card"
                        style="--c:${color}">

                        <i class="fa-solid fa-${icon}"></i>

                        <h3>${esc(p.title)}</h3>

                        <p>${esc(p.desc || category)}</p>

                        <div class="foot">

                            <span>${esc(category)}</span>

                            <label class="switch">

                                <input
                                    type="checkbox"
                                    data-act="pf-toggle"
                                    data-id="${esc(p.id)}"
                                    ${published ? "checked" : ""}>

                                <span></span>

                                ${published ? "Published" : "Draft"}

                            </label>

                        </div>

                    </article>
                `;
            }).join("")
            : empty("briefcase", "No portfolio projects yet.");
    }

    // PROJECT CLIENT OPTIONS

    const clientSelect = $("#project-client");

    if (clientSelect) {

        clientSelect.innerHTML = `
            <option value="">Select client</option>
            ${clients.map(c => `
                <option value="${esc(c.id)}">
                    ${esc(c.name)}
                </option>
            `).join("")}
        `;
    }

    // PROJECT SERVICE OPTIONS

    const serviceSelect = $("#project-service");

    if (serviceSelect) {

        serviceSelect.innerHTML = `
            <option value="">Select service</option>
            ${services.map(s => `
                <option value="${esc(s.id)}">
                    ${esc(s.name)}
                </option>
            `).join("")}
        `;
    }
}

// ------------------------------------------------------------
// DASHBOARD REFRESH
// ------------------------------------------------------------

// ============================================================
// LOAD CLIENTS FROM SUPABASE
// ============================================================

async function loadAdminClients() {

    try {

        const {
            data,
            error
        } = await supabaseClient

            .from("clients")

            .select("*")

            .order("created_at", { ascending: false });

        if (error) throw error;

        // MAP DATABASE FIELDS TO ADMIN DASHBOARD FIELDS

        clients = (data || []).map(client => ({

            id: client.id,

            userId: client.user_id,

            name: client.full_name,

            email: client.email,

            phone: client.phone,

            company: client.company,

            notes: client.notes,

            joined: client.created_at
                ? formatDate(client.created_at.slice(0, 10))
                : "—"

        }));

        console.log(
            "Clients loaded from Supabase:",
            clients
        );

        return true;

    } catch (error) {

        console.error(
            "Client loading error:",
            error
        );

        toast(
            error.message || "Unable to load clients."
        );

        return false;
    }
}



function refresh() {

    renderStats();

    renderCharts();

    Object.keys(TABLES).forEach(name => renderTable(name));

    const selectedMessage = $(".msg.sel");

    renderMessages(selectedMessage?.dataset.id || null);

    renderNotes();

    renderCards();

    const pending = requests.filter(
        r => r.status === "pending"
    ).length;

    const requestCount = $("#request-count");

    if (requestCount) {
        requestCount.textContent = pending;
        requestCount.dataset.n = pending;
    }

    first = false;
}

// ============================================================
// 8. NAVIGATION
// ============================================================

const TITLES = {

    overview: [
        "Mission overview",
        "Welcome to your administration centre."
    ],

    clients: [
        "Clients",
        "Everyone registered with OTIMO NEXUS."
    ],

    projects: [
        "Projects",
        "Track every project from start to delivery."
    ],

    requests: [
        "Service requests",
        "Approve, reject or convert incoming requests."
    ],

    bookings: [
        "Bookings",
        "Consultations and appointments."
    ],

    messages: [
        "Messages",
        "Inquiries from your contact form."
    ],

    notifications: [
        "Notifications",
        "Important activity at a glance."
    ],

    services: [
        "Services",
        "What you offer on the public site."
    ],

    portfolio: [
        "Portfolio",
        "Work shown on the public site."
    ],

    analytics: [
        "Reports & analytics",
        "How the business is performing."
    ],

    settings: [
        "Settings",
        "Account and preferences."
    ]
};


// ============================================================
// LIVE CLIENT UPDATES — SUPABASE REALTIME
// ============================================================

let clientRealtimeChannel = null;

function subscribeToClientUpdates() {

    // PREVENT DUPLICATE SUBSCRIPTIONS

    if (clientRealtimeChannel) {
        return;
    }

    clientRealtimeChannel = supabaseClient

        .channel("otimo-admin-clients-live")

        .on(
            "postgres_changes",
            {
                event: "*",
                schema: "public",
                table: "clients"
            },

            async payload => {

                console.log(
                    "Live client database update:",
                    payload.eventType
                );

                // RELOAD CLIENT RECORDS

                const loaded = await loadAdminClients();

                if (!loaded) return;

                // UPDATE DASHBOARD DISPLAY

                refresh();

                console.log(
                    "Client dashboard updated automatically."
                );

            }
        )

        .subscribe(status => {

            console.log(
                "Client realtime status:",
                status
            );

        });

}


function show(id) {

    if (!TITLES[id]) id = "overview";

    current = id;

    $$(".dashboard-section").forEach(section => {

        section.classList.toggle(
            "active",
            section.id === id
        );
    });

    $$(".nav-link").forEach(nav => {

        const active = nav.dataset.section === id;

        nav.classList.toggle("active", active);

        if (active) {
            nav.setAttribute("aria-current", "page");
        } else {
            nav.removeAttribute("aria-current");
        }
    });

    const title = $("#page-title");
    const subtitle = $("#page-subtitle");

    if (title) title.textContent = TITLES[id][0];

    if (subtitle) subtitle.textContent = TITLES[id][1];

    $("#admin-sidebar")?.classList.remove("open");

    $("#sidebar-toggle")?.setAttribute("aria-expanded", "false");

    if (location.hash.slice(1) !== id) {
        location.hash = id;
    }

    Object.values(charts).forEach(chart => {

        if (chart && typeof chart.resize === "function") {
            chart.resize();
        }
    });
}

// 9. MODALS, DRAWER AND COMMAND PALETTE


// PROJECT MODAL

function openProject(id) {

    editing = id
        ? projects.find(p => String(p.id) === String(id))
        : null;

    if (id && !editing) {
        return toast("Project not found.");
    }

    const p = editing || {

        name: "",

        client: "",

        service: "",

        status: "pending",

        progress: 0,

        value: 0,

        deadline: d(30),

        desc: ""
    };

    $("#project-modal-title").textContent =
        editing ? "Edit project" : "Create new project";

    $("#project-name").value = p.name || "";

    $("#project-client").value = p.client || "";

    $("#project-service").value = p.service || "";

    $("#project-description").value = p.desc || "";

    $("#project-status").value = p.status || "pending";

    $("#project-value").value = Number(p.value || 0);

    $("#project-progress").value = Number(p.progress || 0);

    $("#progress-out").textContent = Number(p.progress || 0);

    $("#project-deadline").value = p.deadline || "";

    $("#project-modal").hidden = false;

    $("#project-name").focus();
}


// CLOSE MODALS


function closeModal() {

    const projectModal = $("#project-modal");

    const payModal = $("#pay-modal");

    if (projectModal) projectModal.hidden = true;

    if (payModal) payModal.hidden = true;
}


// DRAWER

function drawer(html) {

    $("#drawer-body").innerHTML = html;

    $("#drawer").classList.add("open");

    $("#scrim").classList.add("on");

    $("#drawer").setAttribute("aria-hidden", "false");
}

function closeDrawer() {

    $("#drawer").classList.remove("open");

    $("#scrim").classList.remove("on");

    $("#drawer").setAttribute("aria-hidden", "true");
}


// COMMAND PALETTE


function items() {

    const query = ($("#cmdIn")?.value || "").toLowerCase();

    return Object.keys(TITLES)

        .map(key => ({

            t: TITLES[key][0],

            s: "Go to page",

            f: () => show(key)
        }))

        .concat(

            clients.map(c => ({

                t: c.name,

                s: "Client",

                f: () => {

                    show("clients");

                    ACT["client-view"](c.id);
                }
            })),

            projects.map(p => ({

                t: p.name,

                s: "Project",

                f: () => {

                    show("projects");

                    openProject(p.id);
                }
            }))
        )

        .filter(item =>
            (item.t + item.s).toLowerCase().includes(query)
        )

        .slice(0, 8);
}

function drawCmd() {

    const list = items();

    sel = Math.min(
        sel,
        Math.max(list.length - 1, 0)
    );

    $("#cmdList").innerHTML = list.map((item, index) => `

        <li
            class="${index === sel ? "sel" : ""}"
            data-n="${index}">

            ${esc(item.t)}

            <small>${esc(item.s)}</small>

        </li>

    `).join("");

    return list;
}

const openCmd = () => {

    $("#cmd").hidden = false;

    $("#cmdIn").value = "";

    sel = 0;

    drawCmd();

    $("#cmdIn").focus();
};

const closeCmd = () => {

    $("#cmd").hidden = true;
};


// 10. PAYMENT MANAGEMENT



// OPEN PAYMENT MODAL

function openPay(id) {

    const project = projects.find(
        p => String(p.id) === String(id)
    );

    if (!project) {
        return toast("Project not found.");
    }

    if (due(project) <= 0) {
        return toast("This project has no outstanding balance.");
    }

    $("#pay-project").innerHTML = projects.map(p => `

        <option value="${esc(p.id)}">

            ${esc(p.name)}
            (owes ${money(due(p))})

        </option>

    `).join("");

    $("#pay-project").value = project.id;

    $("#pay-amount").value = "";

    $("#pay-date").value = today;

    $("#pay-ref").value = "";

    $("#pay-modal").hidden = false;

    $("#pay-amount").focus();
}


// SAVE PAYMENT TO SUPABASE


$("#pay-form").onsubmit = async e => {

    e.preventDefault();

    const project = projects.find(
        p => String(p.id) === String($("#pay-project").value)
    );

    const amount = Number($("#pay-amount").value);

    if (!project) {
        return toast("Select a valid project.");
    }

    if (!Number.isFinite(amount) || amount <= 0) {
        return toast("Enter a valid payment amount.");
    }

    if (amount > due(project)) {
        return toast(
            "The payment exceeds the outstanding balance of " +
            money(due(project))
        );
    }

    const button = $("#pay-form button[type='submit']");

    if (button) button.disabled = true;

    try {

        const paymentData = {

            project_id: project.id,

            amount,

            payment_date: $("#pay-date").value || today,

            method: $("#pay-method").value,

            reference: $("#pay-ref").value.trim() || null,

            status: "received"
        };

        const {
            data,
            error
        } = await supabaseClient

            .from("payments")

            .insert(paymentData)

            .select()

            .single();

        if (error) throw error;

        // Update local data only after Supabase succeeds.

        payments.unshift({

            id: data.id,

            project: data.project_id,

            amount: Number(data.amount),

            date: data.payment_date,

            method: data.method,

            ref: data.reference,

            status: data.status
        });

        log(
            `Payment of ${money(amount)} recorded for ${project.name}`
        );

        notify(
            "Payment recorded",
            `${money(amount)} received for ${project.name}.`
        );

        closeModal();

        refresh();

        toast("Payment saved successfully.");

    } catch (error) {

        console.error("Payment error:", error);

        toast(error.message || "Unable to save payment.");

    } finally {

        if (button) button.disabled = false;
    }
};

$("#pay-modal").onclick = e => {

    if (e.target.id === "pay-modal") {
        closeModal();
    }
};


// 11. DASHBOARD ACTIONS — SUPABASE INTEGRATION



// SHARED DATABASE UPDATE HELPER


async function updateRecord(table, id, values) {

    const {
        error
    } = await supabaseClient

        .from(table)

        .update(values)

        .eq("id", id);

    if (error) throw error;
}


// ACTION DEFINITIONS

const ACT = {


    // CREATE PROJECT
    

    "new-project": () => openProject(),

    
    // PAYMENT
    

    "pay": id => openPay(id),

    // --------------------------------------------------------
    // EDIT PROJECT
    // --------------------------------------------------------

    "edit-project": id => openProject(id),

    // --------------------------------------------------------
    // DELETE PROJECT
    // --------------------------------------------------------

    "del-project": async id => {

        const project = projects.find(
            p => String(p.id) === String(id)
        );

        if (!project) return toast("Project not found.");

        if (!confirm(
            `Delete "${project.name}"? This cannot be undone.`
        )) return;

        try {

            const {
                error
            } = await supabaseClient

                .from("projects")

                .delete()

                .eq("id", id);

            if (error) throw error;

            projects = projects.filter(
                p => String(p.id) !== String(id)
            );

            log(`Deleted project ${project.name}`);

            refresh();

            toast("Project deleted.");

        } catch (error) {

            console.error("Project deletion error:", error);

            toast(
                error.message ||
                "Unable to delete project. Check whether it has associated payments."
            );
        }
    },

    
    // VIEW CLIENT

    
"client-view": async id => {

    // FIND SELECTED CLIENT

    const client = clients.find(
        c => String(c.id) === String(id)
    );

    if (!client) return toast("Client not found.");

    // GET CLIENT ACCOUNT ID

    const userId = client.userId || client.user_id || null;

    // SHOW LOADING STATE

    drawer(`
        <div class="client-profile-loading">
            <h2>${esc(client.name)}</h2>
            <p class="muted">Loading complete client profile...</p>
        </div>
    `);

    try {

        // LOAD CLIENT PROJECTS AND REQUESTS

        const [
            projectResult,
            requestResult,
            bookingResult,
            messageResult
        ] = await Promise.all([

            userId
                ? supabaseClient
                    .from("projects")
                    .select("*")
                    .eq("user_id", userId)
                    .order("created_at", { ascending: false })
                : Promise.resolve({ data: [], error: null }),

            userId
                ? supabaseClient
                    .from("service_requests")
                    .select("*")
                    .eq("user_id", userId)
                    .order("created_at", { ascending: false })
                : Promise.resolve({ data: [], error: null }),

            supabaseClient
                .from("bookings")
                .select("*")
                .eq("client_id", client.id)
                .order("created_at", { ascending: false }),

            supabaseClient
                .from("messages")
                .select("*")
                .eq("client_id", client.id)
                .order("created_at", { ascending: false })

        ]);

        // CHECK DATABASE ERRORS

        const results = [
            projectResult,
            requestResult,
            bookingResult,
            messageResult
        ];

        const failed = results.find(result => result.error);

        if (failed) {
            console.error("Client profile error:", failed.error);
            return toast("Unable to load complete client profile.");
        }

        // STORE CLIENT DATA

        const clientProjects = projectResult.data || [];
        const clientRequests = requestResult.data || [];
        const clientBookings = bookingResult.data || [];
        const clientMessages = messageResult.data || [];

        // LOAD PAYMENTS THROUGH PROJECTS

        const projectIds = clientProjects.map(
            p => p.id
        );

        let clientPayments = [];

        if (projectIds.length) {

            const { data, error } = await supabaseClient
                .from("payments")
                .select("*")
                .in("project_id", projectIds)
                .order("payment_date", { ascending: false });

            if (error) throw error;

            clientPayments = data || [];
        }

        // FINANCIAL SUMMARY

        const totalValue = clientProjects.reduce(
            (total, p) =>
                total + Number(p.contract_value || 0),
            0
        );

        const totalPaid = clientPayments
            .filter(p => p.status === "received")
            .reduce(
                (total, p) => total + Number(p.amount || 0),
                0
            );

        const outstanding = Math.max(
            0,
            totalValue - totalPaid
        );

        // FORMAT DATE

        const date = value =>
            value
                ? esc(formatDate(value))
                : "—";

        // PROJECT CARDS

        const projectHTML = clientProjects.length

            ? clientProjects.map(p => `

                <div class="client-history-item">

                    <div class="client-history-heading">

                        <strong>${esc(p.project_name)}</strong>

                        ${chip(p.status)}

                    </div>

                    <p class="muted">
                        ${esc(p.service_type || "General service")}
                    </p>

                    <div class="client-progress-track">

                        <div
                            class="client-progress-fill"
                            style="width:${Math.min(100, Math.max(0, Number(p.progress || 0)))}%">
                        </div>

                    </div>

                    <div class="client-history-meta">

                        <span>${Number(p.progress || 0)}% complete</span>

                        <span>${money(p.contract_value)}</span>

                    </div>

                    <small class="muted">
                        Deadline: ${date(p.deadline)}
                    </small>

                </div>

            `).join("")

            : `<p class="muted">No projects found for this client.</p>`;


        // SERVICE REQUEST CARDS

        const requestHTML = clientRequests.length

            ? clientRequests.map(r => `

                <div class="client-history-item">

                    <div class="client-history-heading">

                        <strong>${esc(r.title)}</strong>

                        ${chip(r.status)}

                    </div>

                    <p>${esc(r.description || "No description provided.")}</p>

                    <div class="client-history-meta">

                        <span>${esc(r.service_type)}</span>

                        <span>${date(r.created_at)}</span>

                    </div>

                </div>

            `).join("")

            : `<p class="muted">No service requests found.</p>`;


        // BOOKING CARDS

        const bookingHTML = clientBookings.length

            ? clientBookings.map(b => `

                <div class="client-history-item">

                    <div class="client-history-heading">

                        <strong>${esc(b.customer_name)}</strong>

                        ${chip(b.status)}

                    </div>

                    <p>
                        ${date(b.booking_date)}
                        ${b.booking_time ? " · " + esc(b.booking_time) : ""}
                    </p>

                    <p class="muted">
                        ${esc(b.message || "No booking message.")}
                    </p>

                </div>

            `).join("")

            : `<p class="muted">No bookings found.</p>`;


        // PAYMENT HISTORY

        const paymentHTML = clientPayments.length

            ? clientPayments.map(p => `

                <div class="client-history-item">

                    <div class="client-history-heading">

                        <strong>${money(p.amount)}</strong>

                        ${chip(p.status)}

                    </div>

                    <div class="client-history-meta">

                        <span>${date(p.payment_date)}</span>

                        <span>${esc(p.method || "Method not specified")}</span>

                    </div>

                    <small class="muted">
                        Reference: ${esc(p.reference || "—")}
                    </small>

                </div>

            `).join("")

            : `<p class="muted">No payment records found.</p>`;


        // MESSAGE HISTORY

        const messageHTML = clientMessages.length

            ? clientMessages.map(m => `

                <div class="client-history-item">

                    <div class="client-history-heading">

                        <strong>${esc(m.subject || "Client inquiry")}</strong>

                        ${m.is_read
                            ? chip("Read")
                            : chip("Unread")
                        }

                    </div>

                    <p>${esc(m.message)}</p>

                    <div class="client-history-meta">

                        <span>${esc(m.sender_name)}</span>

                        <span>${date(m.created_at)}</span>

                    </div>

                </div>

            `).join("")

            : `<p class="muted">No messages found.</p>`;


        // WHATSAPP NUMBER

        const phone = whatsappNumber(client.phone);


        // RENDER COMPLETE CLIENT PROFILE

        drawer(`

            <div class="client-profile">

                <!-- CLIENT HEADER -->

                <div class="client-profile-header">

                    <h2>${esc(client.name)}</h2>

                    <p class="muted">
                        Client since ${esc(client.joined || "—")}
                    </p>

                </div>


                <!-- PERSONAL INFORMATION -->

                <section class="client-profile-section">

                    <h3>Personal Information</h3>

                    <dl>

                        <dt>Full Name</dt>
                        <dd>${esc(client.name)}</dd>

                         <dt>Email Address</dt>
                        <dd>${esc(client.email || "—")}</dd>      
            

                        <dt>Phone Number</dt>
                        <dd>${esc(client.phone || "—")}</dd>

                        <dt>Company</dt>
                        <dd>${esc(client.company || "—")}</dd>

                        <dt>Account ID</dt>
                        <dd class="mono">${esc(userId || "—")}</dd>

                    </dl>

                </section>


                <!-- FINANCIAL SUMMARY -->

                <section class="client-profile-section">

                    <h3>Financial Summary</h3>

                    <div class="client-finance-grid">

                        <div class="client-finance-card">

                            <span>Total Value</span>

                            <strong>${money(totalValue)}</strong>

                        </div>

                        <div class="client-finance-card">

                            <span>Total Paid</span>

                            <strong>${money(totalPaid)}</strong>

                        </div>

                        <div class="client-finance-card">

                            <span>Outstanding</span>

                            <strong>${money(outstanding)}</strong>

                        </div>

                    </div>

                </section>


                <!-- PROJECTS -->

                <section class="client-profile-section">

                    <h3>Projects (${clientProjects.length})</h3>

                    ${projectHTML}

                </section>


                <!-- SERVICE REQUESTS -->

                <section class="client-profile-section">

                    <h3>Service Requests (${clientRequests.length})</h3>

                    ${requestHTML}

                </section>


                <!-- BOOKINGS -->

                <section class="client-profile-section">

                    <h3>Bookings (${clientBookings.length})</h3>

                    ${bookingHTML}

                </section>


                <!-- PAYMENTS -->

                <section class="client-profile-section">

                    <h3>Payment History (${clientPayments.length})</h3>

                    ${paymentHTML}

                </section>


                <!-- MESSAGES -->

                <section class="client-profile-section">

                    <h3>Messages (${clientMessages.length})</h3>

                    ${messageHTML}

                </section>


                <!-- CONTACT ACTIONS -->

                <div class="actions">

    ${
        client.email
            ? `
                <a
                    class="primary-button"
                    href="https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(client.email)}&su=${encodeURIComponent("OTIMO NEXUS — Client Inquiry")}"
                    target="_blank"
                    rel="noopener noreferrer">

                    <i class="fa-solid fa-envelope"></i>
                    Email Client

                </a>
            `
            : ""
    }

    ${
        phone
            ? `
                <a
                    class="secondary-button"
                    href="https://wa.me/${esc(phone)}"
                    target="_blank"
                    rel="noopener noreferrer">

                    <i class="fa-brands fa-whatsapp"></i>
                    WhatsApp

                </a>
            `
            : ""
    }

</div>
            </div>

        `);


    } catch (error) {

        console.error("Client profile loading failed:", error);

        toast("Unable to load client information.");

    }

},


    // --------------------------------------------------------
    // APPROVE REQUEST
    // --------------------------------------------------------

    "req-approved": id => setReq(id, "approved"),

    // --------------------------------------------------------
    // REJECT REQUEST
    // --------------------------------------------------------

    "req-rejected": id => setReq(id, "rejected"),

    // --------------------------------------------------------
    // CONVERT REQUEST INTO PROJECT
    // --------------------------------------------------------

    "req-convert": async id => {

        const request = requests.find(
            r => String(r.id) === String(id)
        );

        if (!request) return toast("Request not found.");

        if (!request.userId) {
            return toast(
                "This request has no linked user account. Cannot create a project yet."
            );
        }

        if (!confirm(
            `Convert "${request.title}" into a project?`
        )) return;

        try {

            const projectData = {

                user_id: request.userId,

                project_name: request.title,

                service_type: request.serviceType || request.serviceName || "",

                description: request.desc || "",

                status: "pending",

                progress: 0,

                contract_value: 0,

                deadline: d(30)
            };

            const {
                data,
                error
            } = await supabaseClient

                .from("projects")

                .insert(projectData)

                .select()

                .single();

            if (error) throw error;

            await updateRecord(
                "service_requests",
                request.id,
                { status: "converted" }
            );

            // Update local arrays after successful operations.

            projects.unshift({

                id: data.id,

                name: data.project_name,

                client: request.client,

                service: request.service,

                status: data.status,

                progress: data.progress,

                value: Number(data.contract_value || 0),

                deadline: data.deadline || "",

                started: data.created_at?.slice(0, 10) || today,

                desc: data.description || ""
            });

            request.status = "converted";

            log(`Converted ${request.title} into a project.`);

            notify(
                "Project created",
                `${request.title} is now a project.`
            );

            refresh();

            toast("Request converted successfully.");

        } catch (error) {

            console.error("Request conversion error:", error);

            toast(
                error.message ||
                "Unable to convert request."
            );
        }
    },

    // --------------------------------------------------------
    // BOOKING STATUS
    // --------------------------------------------------------

    "bk-status": async (id, element) => {

        const booking = bookings.find(
            b => String(b.id) === String(id)
        );

        if (!booking) return toast("Booking not found.");

        const oldStatus = booking.status;

        try {

            await updateRecord(
                "bookings",
                id,
                { status: element.value }
            );

            booking.status = element.value;

            log(
                `Booking for ${cN(booking.client)} is now ${LABEL[booking.status]}`
            );

            refresh();

            toast("Booking updated.");

        } catch (error) {

            element.value = oldStatus;

            console.error("Booking update error:", error);

            toast(error.message || "Unable to update booking.");
        }
    },

    // --------------------------------------------------------
    // OPEN MESSAGE AND MARK AS READ
    // --------------------------------------------------------

    "msg-open": async id => {

        const message = messages.find(
            m => String(m.id) === String(id)
        );

        if (!message) return;

        renderMessages(id);

        if (message.read) return;

        try {

            await updateRecord(
                "messages",
                id,
                { is_read: true }
            );

            message.read = true;

            renderMessages(id);

        } catch (error) {

            console.error("Message read error:", error);

            toast("Unable to update message status.");
        }
    },

    // --------------------------------------------------------
    // MARK NOTIFICATION AS READ
    // --------------------------------------------------------

    "note-read": async id => {

        const note = notes.find(
            n => String(n.id) === String(id)
        );

        if (!note || note.read) return;

        try {

            await updateRecord(
                "notifications",
                id,
                { is_read: true }
            );

            note.read = true;

            renderNotes();

        } catch (error) {

            console.error("Notification update error:", error);

            toast("Unable to update notification.");
        }
    },

    // --------------------------------------------------------
    // SERVICE VISIBILITY
    // --------------------------------------------------------

    "svc-toggle": async (id, element) => {

        const service = services.find(
            s => String(s.id) === String(id)
        );

        if (!service) return;

        const oldValue = service.active;

        try {

            await updateRecord(
                "services",
                id,
                { is_active: element.checked }
            );

            service.active = element.checked;

            log(
                `${service.name} ${element.checked ? "activated" : "hidden"}`
            );

            renderCards();

            toast(
                element.checked
                    ? "Service activated."
                    : "Service hidden."
            );

        } catch (error) {

            element.checked = oldValue;

            console.error("Service update error:", error);

            toast(error.message || "Unable to update service.");
        }
    },

    // --------------------------------------------------------
    // PORTFOLIO PUBLISHING
    // --------------------------------------------------------

    "pf-toggle": async (id, element) => {

        const project = portfolio.find(
            p => String(p.id) === String(id)
        );

        if (!project) return;

        const oldValue = project.published;

        const newStatus = element.checked
            ? "published"
            : "draft";

        try {

            await updateRecord(
                "portfolio",
                id,
                { status: newStatus }
            );

            project.published = element.checked;

            renderCards();

            log(
                `${project.title} ${element.checked ? "published" : "moved to draft"}`
            );

            toast(
                element.checked
                    ? "Portfolio project published."
                    : "Portfolio project moved to draft."
            );

        } catch (error) {

            element.checked = oldValue;

            console.error("Portfolio update error:", error);

            toast(error.message || "Unable to update portfolio.");
        }
    }

};

// ------------------------------------------------------------
// SERVICE REQUEST STATUS UPDATE
// ------------------------------------------------------------

async function setReq(id, status) {

    const request = requests.find(
        r => String(r.id) === String(id)
    );

    if (!request) return toast("Request not found.");

    const oldStatus = request.status;

    try {

        await updateRecord(
            "service_requests",
            id,
            { status }
        );

        request.status = status;

        log(`Request "${request.title}" ${status}.`);

        notify(
            "Service request updated",
            `${request.title}: ${LABEL[status] || status}.`
        );

        refresh();

        toast("Request " + status + ".");

    } catch (error) {

        request.status = oldStatus;

        console.error("Request update error:", error);

        toast(error.message || "Unable to update request.");
    }
}

// 12. CSV EXPORT
// ============================================================

const EXPORT = {

    payments: () => [
        ["Date", "Project", "Client", "Amount", "Method", "Reference"]
    ].concat(
        payments.map(x => {
            const p = projects.find(q => q.id == x.project) || {};

            return [
                x.date,
                p.name,
                cN(p.client),
                x.amount,
                x.method,
                x.ref
            ];
        })
    ),

    clients: () => [
        ["Name", "Email", "Phone", "Joined"]
    ].concat(
        clients.map(c => [
            c.name,
            c.email,
            c.phone,
            c.joined
        ])
    ),

    projects: () => [
        ["Project", "Client", "Service", "Status", "Progress", "Value", "Deadline"]
    ].concat(
        projects.map(p => [
            p.name,
            cN(p.client),
            sN(p.service),
            LABEL[p.status],
            p.progress,
            p.value,
            p.deadline
        ])
    )

};

// ============================================================
// 13. GLOBAL CLICK EVENTS
// ============================================================

document.addEventListener("click", e => {
    const t = e.target.closest(
        "[data-act],[data-section],[data-go],[data-export],[data-close-modal]"
    );

    if (!t) return;

    if (t.dataset.section) return show(t.dataset.section);

    if (t.dataset.go) {
        if (t.dataset.f) {
            $("#project-status-filter").value = t.dataset.f;
            renderTable("projects");
        }

        return show(t.dataset.go);
    }

    if (t.hasAttribute("data-close-modal")) return closeModal();

    if (t.dataset.export) {
        const csv = EXPORT[t.dataset.export]()
            .map(r => r.map(v =>
                `"${String(v).replace(/"/g, '""')}"`
            ).join(","))
            .join("\n");

        const a = document.createElement("a");

        a.href = URL.createObjectURL(
            new Blob([csv], { type: "text/csv" })
        );

        a.download = t.dataset.export + ".csv";
        a.click();

        return toast("CSV downloaded");
    }

    if (t.tagName == "SELECT" || t.type == "checkbox") return;

    ACT[t.dataset.act] && ACT[t.dataset.act](t.dataset.id, t);
});

document.addEventListener("change", e => {
    const t = e.target;

    if ((t.tagName == "SELECT" || t.type == "checkbox") && t.dataset.act) {
        ACT[t.dataset.act](t.dataset.id, t);
    }
});

// ============================================================
// 14. PROJECT FORM EVENTS
// ============================================================

$("#project-progress").oninput = e =>
    $("#progress-out").textContent = e.target.value;

$("#project-form").onsubmit = e => {
    e.preventDefault();

    const data = {
        name: $("#project-name").value.trim(),
        client: +$("#project-client").value,
        service: +$("#project-service").value,
        desc: $("#project-description").value,
        status: $("#project-status").value,
        value: +$("#project-value").value,
        progress: +$("#project-progress").value,
        deadline: $("#project-deadline").value
    };

    if (data.status == "completed") {
        data.progress = 100;
        data.done = editing && editing.done || today;
    }

    if (editing) {
        Object.assign(editing, data);
        log(`Updated project ${esc(data.name)}`);
    } else {
        projects.unshift(
            Object.assign({ id: Date.now(), started: today }, data)
        );

        log(`Created project ${esc(data.name)}`);

        notify("Project created", data.name);
    }

    closeModal();
    refresh();
    toast("Project saved");
};

$("#project-modal").onclick = e => {
    if (e.target.id == "project-modal") closeModal();
};

// ============================================================
// 15. SEARCH AND FILTER EVENTS
// ============================================================

["client-search", "project-search", "request-search", "booking-search"]
    .forEach(id => {
        $("#" + id).oninput = () =>
            renderTable({
                "client-search": "clients",
                "project-search": "projects",
                "request-search": "requests",
                "booking-search": "bookings"
            }[id]);
    });

[
    ["project-status-filter", "projects"],
    ["request-status-filter", "requests"],
    ["booking-status-filter", "bookings"]
].forEach(a => {
    $("#" + a[0]).onchange = () => renderTable(a[1]);
});

$("#analytics-period").onchange = renderCharts;

// ============================================================
// 16. SETTINGS AND INTERFACE EVENTS
// ============================================================

$("#mark-all-read").onclick = () => {
    notes.forEach(n => n.read = true);

    renderNotes();
    toast("All marked as read");
};

$("#notification-button").onclick = () => show("notifications");

$("#sidebar-toggle").onclick = () => {
    const o = $("#admin-sidebar").classList.toggle("open");

    $("#sidebar-toggle").setAttribute("aria-expanded", o);
};

$("#logout-button").onclick = () =>
    toast("Connect Supabase Auth sign out here");

$("#drawer-close").onclick = $("#scrim").onclick = closeDrawer;

$("#kbar").onclick = openCmd;

$("#cmdIn").oninput = () => {
    sel = 0;
    drawCmd();
};

$("#cmdList").onclick = e => {
    const li = e.target.closest("li");

    if (li) {
        items()[li.dataset.n].f();
        closeCmd();
    }
};

$("#cmd").onclick = e => {
    if (e.target.id == "cmd") closeCmd();
};

// ============================================================
// 17. KEYBOARD SHORTCUTS
// ============================================================

document.addEventListener("keydown", e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() == "k") {
        e.preventDefault();
        openCmd();
    }

    if (e.key == "Escape") {
        closeCmd();
        closeModal();
        closeDrawer();
    }

    if (!$("#cmd").hidden) {
        const l = items();

        if (e.key == "ArrowDown") {
            sel = (sel + 1) % l.length;
            drawCmd();
        }

        if (e.key == "ArrowUp") {
            sel = (sel - 1 + l.length) % l.length;
            drawCmd();
        }

        if (e.key == "Enter" && l[sel]) {
            l[sel].f();
            closeCmd();
        }
    }
});

// ============================================================
// 18. THEME MANAGEMENT
// ============================================================

function setTheme(light) {
    document.documentElement.dataset.theme = light ? "light" : "dark";

    $("#set-theme").checked = light;

    try {
        localStorage.setItem("otimo-theme", light ? "light" : "dark");
    } catch (_) {}

    renderCharts();
}

$("#theme-button").onclick = () =>
    setTheme(document.documentElement.dataset.theme == "dark");

$("#set-theme").onchange = e =>
    setTheme(e.target.checked);

$("#set-whatsapp").onchange = () =>
    renderTable("bookings");

$("#save-settings").onclick = () => {
    const n = $("#set-name").value.trim() || "Administrator";

    $(".header-user h4").textContent = n;

    toast("Settings saved");
};

// ============================================================
// 19. WINDOW EVENTS AND CLOCK
// ============================================================

window.addEventListener("hashchange", () =>
    show(location.hash.slice(1))
);

setInterval(() =>
    $("#clock").textContent = new Date().toLocaleString("en-GB"),
    1000
);

// ============================================================
// 20. INITIALIZATION
// ============================================================

$("#footer-year").textContent = new Date().getFullYear();

try {
    if (localStorage.getItem("otimo-theme") == "light") {
        document.documentElement.dataset.theme = "light";
        $("#set-theme").checked = true;
    }
} catch (_) {}


// ============================================================
// INITIALIZE ADMIN DASHBOARD
// ============================================================

async function initializeAdminDashboard() {

    // VERIFY ADMIN SESSION

    const authorized = await requireAdmin();

    if (!authorized) return;

    // LOAD CLIENT RECORDS

    const clientsLoaded = await loadAdminClients();

    if (!clientsLoaded) return;
    // START LIVE CLIENT UPDATES

subscribeToClientUpdates();

    // RENDER DASHBOARD

    refresh();

    show(location.hash.slice(1) || "overview");

    log("Control center online");

    log(`Loaded ${clients.length} clients`);

}

// START DASHBOARD

initializeAdminDashboard();



















































