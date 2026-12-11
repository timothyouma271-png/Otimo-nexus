
/* =========================================
   OTIMO NEXUS
   MAIN WEBSITE + CLIENT PORTAL
   Supabase Authentication
========================================= */


// ========================================
// 1. SUPABASE CONFIGURATION
// ========================================

const SUPABASE_URL = "https://osqhorboswvjbevodlvu.supabase.co";

const SUPABASE_KEY = "sb_publishable_lIjZwtXMesU7ntHm06v5Qg_ZPYe-TOm";


// Shared storage for Remember Me sessions

const authStorage = {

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


// Initialize Supabase

const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY,
    {
        auth: {
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: true,
            storage: authStorage
        }
    }
);


// ========================================
// 2. PAGE NAVIGATION
// ========================================

const pageLinks = document.querySelectorAll("[data-page]");
const pageViews = document.querySelectorAll(".page-view");
const navLinks = document.querySelectorAll(".nav-link");

const navigation = document.getElementById("navigation");
const menuToggle = document.getElementById("menu-toggle");

const accountNavLink = document.getElementById("account-nav-link");

let currentUser = null;
let isAuthenticated = false;


// ========================================
// 3. ABOUT STORY TYPING EFFECT
// ========================================

let storyTimeouts = [];
let storyIntervals = [];

function startStoryTyping() {

    storyTimeouts.forEach(timeout => clearTimeout(timeout));
    storyIntervals.forEach(interval => clearInterval(interval));

    storyTimeouts = [];
    storyIntervals = [];

    const storyTexts = document.querySelectorAll(".typing-text");

    storyTexts.forEach(paragraph => {
        paragraph.textContent = "";
    });

    storyTexts.forEach((paragraph, index) => {

        const originalText = paragraph.dataset.originalText || "";

        let letterIndex = 0;

        const timeout = setTimeout(() => {

            const typing = setInterval(() => {

                paragraph.textContent += originalText.charAt(letterIndex);

                letterIndex++;

                if (letterIndex >= originalText.length) {
                    clearInterval(typing);
                }

            }, 25);

            storyIntervals.push(typing);

        }, index * 2500);

        storyTimeouts.push(timeout);

    });

}


// ========================================
// 4. SAVE ORIGINAL STORY TEXT
// ========================================

document.querySelectorAll(".typing-text").forEach(paragraph => {

    paragraph.dataset.originalText = paragraph.textContent.trim();

});


// ========================================
// 5. SCROLL TO TOP
// ========================================

function scrollToTop() {

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });

}


// ========================================
// 6. UPDATE ACCOUNT NAVIGATION
// ========================================

function updateAccountNavigation() {

    if (!accountNavLink) return;

    accountNavLink.innerHTML =
        '<i class="fa-regular fa-user"></i> Account';

    if (isAuthenticated) {

        accountNavLink.href = "#account";
        accountNavLink.dataset.page = "account";

    } else {

        accountNavLink.href = "login.html";

        delete accountNavLink.dataset.page;

        accountNavLink.classList.remove("active");

    }

}


// ========================================
// 7. UPDATE ACCOUNT DETAILS
// ========================================

function updateAccountDetails(user) {

    if (!user) return;

    const accountUserName =
        document.getElementById("account-user-name");

    const displayName =
        user.user_metadata?.full_name ||
        user.email ||
        "Client";

    if (accountUserName) {

        accountUserName.textContent = displayName;

    }

}


// ========================================
// 8. SHOW PAGE FUNCTION
// ========================================

function showPage(pageName) {

    const selectedPage = document.getElementById(pageName);

    if (!selectedPage || !selectedPage.classList.contains("page-view")) {
        return;
    }

    // Protect the Account page

    if (pageName === "account" && !isAuthenticated) {

        window.location.href = "login.html";
        return;

    }

    // Hide all pages

    pageViews.forEach(page => {

        page.classList.remove("active");

    });

    // Show selected page

    selectedPage.classList.add("active");

    // Update navigation links

    navLinks.forEach(link => {

        link.classList.remove("active");

        if (link.dataset.page === pageName) {

            link.classList.add("active");

        }

    });

    if (accountNavLink) {

        accountNavLink.classList.toggle(
            "active",
            pageName === "account"
        );

    }

    // Close mobile menu

    if (navigation) {

        navigation.classList.remove("active");

    }

    if (menuToggle) {

        menuToggle.classList.remove("active");

        menuToggle.setAttribute("aria-expanded", "false");

    }

    // Update URL

    history.replaceState(null, "", "#" + pageName);

    scrollToTop();

    // Start About animation

    if (pageName === "about") {

        startStoryTyping();

    }

}


// ========================================
// 9. NAVIGATION CLICK EVENTS
// ========================================

pageLinks.forEach(link => {

    link.addEventListener("click", function(event) {

        event.preventDefault();

        showPage(this.dataset.page);

    });

});


// Account navigation

if (accountNavLink) {

    accountNavLink.addEventListener("click", function(event) {

        if (isAuthenticated) {

            event.preventDefault();

            showPage("account");

        }

    });

}


// ========================================
// 10. MOBILE MENU
// ========================================

if (menuToggle && navigation) {

    menuToggle.addEventListener("click", function() {

        navigation.classList.toggle("active");

        menuToggle.classList.toggle("active");

        const isOpen = navigation.classList.contains("active");

        menuToggle.setAttribute("aria-expanded", isOpen);

    });

}


// ========================================
// 11. CLIENT PORTAL HELPERS
// ========================================

function escapeHTML(value) {

    return String(value ?? "").replace(/[&<>"']/g, character => ({

        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"

    })[character]);

}


function formatDate(date) {

    return new Date(date).toLocaleDateString("en-KE", {

        day: "numeric",
        month: "short",
        year: "numeric"

    });

}


function showAccountMessage(elementId, message, type = "") {

    const element = document.getElementById(elementId);

    if (!element) return;

    element.textContent = message;

    element.className = `account-message ${type}`;

}



// ========================================
// 12. ACCOUNT TAB NAVIGATION
// ========================================

const accountRoot = document.getElementById("account");

const accountTabs = document.querySelectorAll(
    "#account [data-account-tab]"
);

const accountPanels = document.querySelectorAll(
    "#account .account-panel"
);

const accountSidebar = document.getElementById("side");

const accountBurger = document.getElementById("burger");

const accountOverlay = document.getElementById(
    "account-sidebar-overlay"
);


// ACCOUNT PAGE TITLES

const accountPageDetails = {

    overview: {
        title: "Overview",
        subtitle: "Your account activity and project summary."
    },

    projects: {
        title: "My Projects",
        subtitle: "Track your projects and their progress."
    },

    requests: {
        title: "Service Requests",
        subtitle: "Manage your submitted service requests."
    },

    bookings: {
        title: "My Bookings",
        subtitle: "View and manage your service bookings."
    },

    payments: {
        title: "Payments",
        subtitle: "View your payment information."
    },

    messages: {
        title: "Messages",
        subtitle: "Stay connected with OTIMO NEXUS."
    },

    profile: {
        title: "My Profile",
        subtitle: "Manage your personal account information."
    }

};


// CLOSE MOBILE SIDEBAR

function closeAccountSidebar() {

    if (accountSidebar) {
        accountSidebar.classList.remove("open");
    }

    if (accountOverlay) {
        accountOverlay.classList.remove("active");
    }

    if (accountBurger) {
        accountBurger.setAttribute("aria-expanded", "false");
    }

}


// OPEN MOBILE SIDEBAR

function openAccountSidebar() {

    if (accountSidebar) {
        accountSidebar.classList.add("open");
    }

    if (accountOverlay) {
        accountOverlay.classList.add("active");
    }

    if (accountBurger) {
        accountBurger.setAttribute("aria-expanded", "true");
    }

}


// SWITCH ACCOUNT SECTION

function showAccountSection(tab) {

    const targetPanel = document.getElementById(
        `account-${tab}`
    );

    // Make sure the requested panel exists

    if (!targetPanel || !accountRoot?.contains(targetPanel)) {
        return;
    }

    // Update active navigation button

    accountTabs.forEach(button => {

        button.classList.toggle(
            "active",
            button.dataset.accountTab === tab
        );

    });


    // Hide all account panels

    accountPanels.forEach(panel => {

        panel.classList.remove("active");

    });


    // Display selected panel

    targetPanel.classList.add("active");


    // Update page heading

    const pageTitle = document.getElementById("title");

    const pageSubtitle = document.getElementById("sub");

    const details = accountPageDetails[tab];

    if (details) {

        if (pageTitle) {
            pageTitle.textContent = details.title;
        }

        if (pageSubtitle) {
            pageSubtitle.textContent = details.subtitle;
        }

    }


    // Close sidebar after selecting a section

    closeAccountSidebar();

}


// ACCOUNT TAB CLICK EVENTS

accountTabs.forEach(button => {

    button.addEventListener("click", () => {

        showAccountSection(button.dataset.accountTab);

    });

});


// QUICK NAVIGATION BUTTONS

document.querySelectorAll(
    "#account [data-account-open]"
).forEach(button => {

    button.addEventListener("click", () => {

        showAccountSection(button.dataset.accountOpen);

    });

});


// MOBILE SIDEBAR TOGGLE

if (accountBurger) {

    accountBurger.addEventListener("click", () => {

        const isOpen =
            accountSidebar?.classList.contains("open");

        if (isOpen) {

            closeAccountSidebar();

        } else {

            openAccountSidebar();

        }

    });

}


// CLOSE SIDEBAR WHEN OVERLAY IS CLICKED

if (accountOverlay) {

    accountOverlay.addEventListener("click", closeAccountSidebar);

}


// CLOSE SIDEBAR WHEN ESCAPE IS PRESSED

document.addEventListener("keydown", event => {

    if (event.key === "Escape") {

        closeAccountSidebar();

    }

});



// ========================================
// 13. LOAD CLIENT PROFILE
// ========================================

async function loadClientProfile(user) {

    let { data: profile, error } = await supabaseClient

        .from("profiles")

        .select("*")

        .eq("id", user.id)

        .maybeSingle();

    if (error) throw error;


    // Create profile if it does not exist

    if (!profile) {

        const { data, error: insertError } = await supabaseClient

            .from("profiles")

            .insert({

                id: user.id,

                full_name:
                    user.user_metadata?.full_name ||
                    user.email ||
                    ""

            })

            .select()

            .single();

        if (insertError) {

            // Handle a possible simultaneous profile creation

            if (insertError.code === "23505") {

                const { data: existingProfile, error: fetchError } =
                    await supabaseClient

                        .from("profiles")

                        .select("*")

                        .eq("id", user.id)

                        .single();

                if (fetchError) throw fetchError;

                profile = existingProfile;

            } else {

                throw insertError;

            }

        } else {

            profile = data;

        }

    }

    return profile;

}



// 14. LOAD CLIENT PORTAL DATA

async function loadClientPortal(user) {

    if (!user) return;

    
    // LOAD CLIENT PROFILE


    const profile = await loadClientProfile(user);


    
    // CLIENT INFORMATION

    const displayName =
        profile.full_name ||
        user.user_metadata?.full_name ||
        user.email ||
        "Client";

    const firstName = displayName.trim().split(/\s+/)[0];

    const initials = displayName
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map(name => name.charAt(0).toUpperCase())
        .join("") || "C";


    // Sidebar name

    const accountUserName =
        document.getElementById("account-user-name");

    if (accountUserName) {
        accountUserName.textContent = displayName;
    }


    // Sidebar email

    const accountEmail =
        document.getElementById("account-email");

    if (accountEmail) {
        accountEmail.textContent = user.email || "";
    }


    // Header name

    const headerName =
        document.getElementById("meName");

    if (headerName) {
        headerName.textContent = displayName;
    }


    // Avatar initials

    const avatar =
        document.getElementById("avatar");

    if (avatar) {
        avatar.textContent = initials;
    }


    // Welcome heading

    const welcome =
        document.getElementById("welcome");

    if (welcome) {
        welcome.textContent = `Welcome back, ${firstName}!`;
    }


    // Welcome description

    const heroText =
        document.getElementById("heroText");

    if (heroText) {

        heroText.textContent =
            "Your OTIMO NEXUS workspace is ready. Track your projects, manage requests and stay updated.";

    }

    // FILL PROFILE FORM


    const profileName =
        document.getElementById("profile-name");

    const profileEmail =
        document.getElementById("profile-email");

    const profilePhone =
        document.getElementById("profile-phone");

    const profileCompany =
        document.getElementById("profile-company");


    if (profileName) {
        profileName.value = profile.full_name || "";
    }

    if (profileEmail) {
        profileEmail.value = user.email || "";
    }

    if (profilePhone) {
        profilePhone.value = profile.phone || "";
    }

    if (profileCompany) {
        profileCompany.value = profile.company || "";
    }


    
    // LOAD CLIENT PROJECTS
    

    const { data: projectData, error: projectError } =
        await supabaseClient

            .from("projects")

            .select("*")

            .order("created_at", { ascending: false });


    if (projectError) throw projectError;

    const projects = projectData || [];


    
    // LOAD CLIENT SERVICE REQUESTS


    const { data: requestData, error: requestError } =
        await supabaseClient

            .from("service_requests")

            .select("*")

            .order("created_at", { ascending: false });


    if (requestError) throw requestError;

    const requests = requestData || [];


    
    // STATUS HELPER
    

    function formatAccountStatus(status) {

        return String(status || "pending")
            .replace(/_/g, " ")
            .replace(/\b\w/g, letter => letter.toUpperCase());

    }


    // ====================================
    // UPDATE DASHBOARD STATISTICS
    // ====================================

    const total = projects.length;

    const activeProjects = projects.filter(project =>

        String(project.status).toLowerCase() === "in_progress"

    );

    const completed = projects.filter(project =>

        String(project.status).toLowerCase() === "completed"

    ).length;

    const pending = requests.filter(request =>

        String(request.status).toLowerCase() === "pending"

    ).length;


    // Total projects

    const totalElement =
        document.getElementById("total-projects");

    if (totalElement) {
        totalElement.textContent = total;
    }


    // Active projects

    const activeElement =
        document.getElementById("active-projects");

    if (activeElement) {
        activeElement.textContent = activeProjects.length;
    }


    // Completed projects

    const completedElement =
        document.getElementById("completed-projects");

    if (completedElement) {
        completedElement.textContent = completed;
    }


    // Pending requests

    const pendingElement =
        document.getElementById("pending-requests");

    if (pendingElement) {
        pendingElement.textContent = pending;
    }


    // Request notification count

    const requestBadge =
        document.getElementById("n-req");

    if (requestBadge) {
        requestBadge.textContent = pending;
    }


    
    // DISPLAY ALL CLIENT PROJECTS


    const projectList =
        document.getElementById("client-project-list");

    if (projectList) {

        projectList.innerHTML = projects.length

            ? projects.map(project => {

                const progress = Math.min(
                    100,
                    Math.max(0, Number(project.progress) || 0)
                );

                const status = formatAccountStatus(project.status);

                return `

                    <div class="account-list-item">

                        <div class="account-list-top">

                            <h4>
                                ${escapeHTML(project.project_name || "Untitled Project")}
                            </h4>

                            <span class="account-status">
                                ${escapeHTML(status)}
                            </span>

                        </div>

                        <p>
                            ${escapeHTML(project.service_type || "Project")}
                        </p>

                        <div class="account-progress">

                            <span style="width:${progress}%"></span>

                        </div>

                        <p>${progress}% complete</p>

                        <p>
                            ${escapeHTML(
                                project.description ||
                                "No additional details provided."
                            )}
                        </p>

                        <p>
                            Created: ${formatDate(project.created_at)}
                        </p>

                    </div>

                `;

            }).join("")

            : `

                <p class="account-empty">
                    You do not have any projects yet.
                    Submit a service request to get started.
                </p>

            `;

    }


    // ====================================
    // OVERVIEW: ACTIVE PROJECT PREVIEW
    // ====================================

    const overviewProjects =
        document.getElementById("ov-projects");

    if (overviewProjects) {

        overviewProjects.innerHTML = activeProjects.length

            ? activeProjects.slice(0, 3).map(project => {

                const progress = Math.min(
                    100,
                    Math.max(0, Number(project.progress) || 0)
                );

                return `

                    <div class="account-list-item">

                        <div class="account-list-top">

                            <h4>
                                ${escapeHTML(project.project_name || "Untitled Project")}
                            </h4>

                            <span class="account-status">
                                In Progress
                            </span>

                        </div>

                        <p>
                            ${escapeHTML(project.service_type || "Project")}
                        </p>

                        <div class="account-progress">

                            <span style="width:${progress}%"></span>

                        </div>

                        <p>${progress}% complete</p>

                    </div>

                `;

            }).join("")

            : `

                <p class="account-empty">
                    You currently have no active projects.
                    Your ongoing projects will appear here.
                </p>

            `;

    }


    // ====================================
    // DISPLAY SERVICE REQUESTS
    // ====================================

   
const requestList =
    document.getElementById("client-request-list");

if (requestList) {

    requestList.innerHTML = requests.length

        ? requests.map(request => `

            <details class="account-list-item account-request-item">

                <summary class="account-request-summary">

                    <div class="account-list-top">

                        <h4>
                            ${escapeHTML(request.title || "Untitled Request")}
                        </h4>

                        <span class="account-status">
                            ${escapeHTML(formatAccountStatus(request.status))}
                        </span>

                    </div>

                </summary>

                <div class="account-request-details">

                    <p>
                        <strong>Service:</strong>
                        ${escapeHTML(request.service_type || "Service Request")}
                    </p>

                    <p>
                        <strong>Message:</strong>
                    </p>

                    <p>
                        ${escapeHTML(
                            request.description ||
                            "No additional message provided."
                        )}
                    </p>

                    <p>
                        <strong>Submitted:</strong>
                        ${formatDate(request.created_at)}
                    </p>

                </div>

            </details>

        `).join("")

        : `

            <p class="account-empty">
                You have not submitted any service requests yet.
            </p>

        `;

}




    // DISPLAY RECENT ACTIVITY


    const activityList =
        document.getElementById("account-activity");

    if (activityList) {

        const activities = [

            ...projects.map(item => ({

                title: item.project_name || "Untitled Project",
                type: "Project",
                status: item.status,
                date: item.created_at

            })),

            ...requests.map(item => ({

                title: item.title || "Untitled Request",
                type: "Service Request",
                status: item.status,
                date: item.created_at

            }))

        ].sort((a, b) =>

            new Date(b.date) - new Date(a.date)

        ).slice(0, 5);


        activityList.innerHTML = activities.length

            ? activities.map(item => `

                <div class="account-list-item">

                    <div class="account-list-top">

                        <h4>${escapeHTML(item.title)}</h4>

                        <span class="account-status">
                            ${escapeHTML(formatAccountStatus(item.status))}
                        </span>

                    </div>

                    <p>
                        ${escapeHTML(item.type)}
                        · ${formatDate(item.date)}
                    </p>

                </div>

            `).join("")

            : `

                <p class="account-empty">
                    Your recent activity will appear here.
                </p>

            `;

    }
     // LOAD BOOKINGS, PAYMENTS AND MESSAGES

    await loadClientRecords(user);



}





// 15. SUBMIT CLIENT SERVICE REQUEST

const clientRequestForm =
    document.getElementById("client-request-form");

if (clientRequestForm) {

    clientRequestForm.addEventListener("submit", async event => {

        event.preventDefault();

        // CHECK AUTHENTICATION

        if (!currentUser) {

            showAccountMessage(
                "request-message",
                "Please sign in to submit a service request.",
                "error"
            );

            return;
        }

        // VALIDATE REQUIRED FIELDS

        const serviceType =
            document.getElementById("request-service").value.trim();

        const requestTitle =
            document.getElementById("request-title").value.trim();

        const requestDescription =
            document.getElementById("request-description").value.trim();

        if (!serviceType || !requestTitle || !requestDescription) {

            showAccountMessage(
                "request-message",
                "Please fill in all required fields before submitting.",
                "error"
            );

            return;
        }

        // SUBMIT REQUEST

        const submitButton =
            document.getElementById("request-submit");

        submitButton.disabled = true;
        submitButton.textContent = "Submitting...";

        try {

            const { error } = await supabaseClient

                .from("service_requests")

                .insert({

                    user_id: currentUser.id,

                    service_type: serviceType,

                    title: requestTitle,

                    description: requestDescription

                });

            if (error) throw error;

            clientRequestForm.reset();

            showAccountMessage(
                "request-message",
                "Your request has been submitted successfully!",
                "success"
            );

            await loadClientPortal(currentUser);

        } catch (error) {

            console.error("Request submission error:", error);

            showAccountMessage(
                "request-message",
                error.message || "Unable to submit your request.",
                "error"
            );

        } finally {

            submitButton.disabled = false;
            submitButton.textContent = "Submit Request";

        }

    });

}



// 16. UPDATE CLIENT PROFILE


const clientProfileForm =
    document.getElementById("client-profile-form");

if (clientProfileForm) {

    clientProfileForm.addEventListener("submit", async event => {

        event.preventDefault();

        if (!currentUser) return;

        const saveButton =
            document.getElementById("profile-save");

        saveButton.disabled = true;

        saveButton.textContent = "Saving...";

        try {

            const fullName =
                document.getElementById("profile-name").value.trim();

            const phone =
                document.getElementById("profile-phone").value.trim();

            const company =
                document.getElementById("profile-company").value.trim();


            if (!fullName) {

                throw new Error("Please enter your full name.");

            }


            // Update Supabase profile

            const { error } = await supabaseClient

                .from("profiles")

                .update({

                    full_name: fullName,

                    phone: phone,

                    company: company,

                    updated_at: new Date().toISOString()

                })

                .eq("id", currentUser.id);

            if (error) throw error;


            // Update authentication metadata

            const { data, error: metadataError } =
                await supabaseClient.auth.updateUser({

                    data: {

                        full_name: fullName

                    }

                });

            if (metadataError) throw metadataError;


            currentUser = data.user || currentUser;

            updateAccountDetails(currentUser);


            showAccountMessage(

                "profile-message",

                "Your profile has been updated successfully.",

                "success"

            );


        } catch (error) {

            console.error("Profile update error:", error);

            showAccountMessage(

                "profile-message",

                error.message || "Unable to update your profile.",

                "error"

            );

        } finally {

            saveButton.disabled = false;

            saveButton.textContent = "Save Changes";

        }

    });

}







// 17. LOAD CLIENT BOOKINGS, PAYMENTS AND MESSAGE

async function loadClientRecords(user) {

    if (!user) return;

        function formatAccountStatus(status) {

        return String(status || "pending")
            .replace(/_/g, " ")
            .replace(/\b\w/g, letter => letter.toUpperCase());

    }

    try {

        // ----------------------------------------------------
        // LOAD CLIENT BOOKINGS
        // ----------------------------------------------------

        const { data: bookingData, error: bookingError } =
            await supabaseClient
                .from("bookings")
                .select("*")
                .eq("client_id", user.id)
                .order("created_at", { ascending: false });

        if (bookingError) throw bookingError;

        const bookings = bookingData || [];

        const bookingList =
            document.getElementById("client-booking-list");

        if (bookingList) {

            bookingList.innerHTML = bookings.length

                ? bookings.map(booking => `

                    <div class="account-list-item">

                        <div class="account-list-top">

                            <h4>
                                ${escapeHTML(booking.customer_name || "Booking")}
                            </h4>

                            <span class="account-status">
                                ${escapeHTML(formatAccountStatus(booking.status))}
                            </span>

                        </div>

                        <p>
                            <strong>Date:</strong>
                            ${formatDate(booking.booking_date)}
                        </p>

                        <p>
                            <strong>Time:</strong>
                            ${escapeHTML(booking.booking_time || "Not specified")}
                        </p>

                        <p>
                            <strong>Service ID:</strong>
                            ${escapeHTML(booking.service_id || "Not specified")}
                        </p>

                        <p>
                            ${escapeHTML(booking.message || "")}
                        </p>

                    </div>

                `).join("")

                : `
                    <p class="account-empty">
                        You have no bookings yet.
                    </p>
                `;
        }


        // ----------------------------------------------------
        // LOAD CLIENT PROJECT IDS FOR PAYMENTS
        // ----------------------------------------------------

        const { data: projectData, error: projectError } =
            await supabaseClient
                .from("projects")
                .select("id");

        if (projectError) throw projectError;

        const projectIds = (projectData || [])
            .map(project => project.id);


        // ----------------------------------------------------
        // LOAD CLIENT PAYMENTS
        // ----------------------------------------------------

        let payments = [];

        if (projectIds.length > 0) {

            const { data: paymentData, error: paymentError } =
                await supabaseClient
                    .from("payments")
                    .select("*")
                    .in("project_id", projectIds)
                    .order("created_at", { ascending: false });

            if (paymentError) throw paymentError;

            payments = paymentData || [];
        }

        const paymentList =
            document.getElementById("client-payment-list");

        if (paymentList) {

            paymentList.innerHTML = payments.length

                ? payments.map(payment => `

                    <div class="account-list-item">

                        <div class="account-list-top">

                            <h4>
                                Payment #${escapeHTML(payment.id.slice(0, 8))}
                            </h4>

                            <span class="account-status">
                                ${escapeHTML(formatAccountStatus(payment.status))}
                            </span>

                        </div>

                        <p>
                            <strong>Amount:</strong>
                            ${Number(payment.amount || 0).toLocaleString("en-KE")}
                        </p>

                        <p>
                            <strong>Payment Date:</strong>
                            ${formatDate(payment.payment_date)}
                        </p>

                        <p>
                            <strong>Method:</strong>
                            ${escapeHTML(payment.method || "Not specified")}
                        </p>

                        <p>
                            <strong>Reference:</strong>
                            ${escapeHTML(payment.reference || "Not provided")}
                        </p>

                    </div>

                `).join("")

                : `
                    <p class="account-empty">
                        No payment records are available yet.
                    </p>
                `;
        }


        // ----------------------------------------------------
        // LOAD CLIENT MESSAGES
        // ----------------------------------------------------

        const { data: messageData, error: messageError } =
            await supabaseClient
                .from("messages")
                .select("*")
                .eq("client_id", user.id)
                .order("created_at", { ascending: false });

        if (messageError) throw messageError;

        const messages = messageData || [];

        const messageList =
            document.getElementById("client-message-list");

        if (messageList) {

            messageList.innerHTML = messages.length

                ? messages.map(message => `

                    <div class="account-list-item">

                        <div class="account-list-top">

                            <h4>
                                ${escapeHTML(message.subject || "Message")}
                            </h4>

                            <span class="account-status">
                                ${message.is_read ? "Read" : "Unread"}
                            </span>

                        </div>

                        <p>
                            <strong>From:</strong>
                            ${escapeHTML(message.sender_name || "Unknown")}
                        </p>

                        <p>
                            ${escapeHTML(message.message || "")}
                        </p>

                        <p>
                            <strong>Received:</strong>
                            ${formatDate(message.created_at)}
                        </p>

                    </div>

                `).join("")

                : `
                    <p class="account-empty">
                        You have no messages yet.
                    </p>
                `;
        }


        // ----------------------------------------------------
        // UPDATE UNREAD MESSAGE COUNT
        // ----------------------------------------------------

        const unreadMessages =
            messages.filter(message => !message.is_read).length;

        const messageBadge =
            document.getElementById("n-msg");

        if (messageBadge) {

            messageBadge.textContent = unreadMessages;

            messageBadge.style.display =
                unreadMessages > 0 ? "" : "none";
        }


    } catch (error) {

        console.error("Client records loading error:", error);

    }
}







 

// ============================================================
// 18. DARK / LIGHT THEME TOGGLE
// ============================================================

const accountThemeButton =
    document.getElementById("theme");

const lightThemePreference =
    document.getElementById("p-light");

const accountSection =
    document.getElementById("account");


// CURRENT THEME

let currentAccountTheme = "dark";

try {

    currentAccountTheme =
        localStorage.getItem("otimo-account-theme") || "dark";

} catch (error) {

    console.warn("Unable to read saved theme:", error);

}


// APPLY THE SELECTED THEME

function setAccountTheme(theme) {

    currentAccountTheme =
        theme === "light" ? "light" : "dark";


    // APPLY THEME TO ACCOUNT PORTAL

    if (accountSection) {

        accountSection.setAttribute(
            "data-theme",
            currentAccountTheme
        );

    }


    // SYNCHRONIZE PROFILE PREFERENCE CHECKBOX

    if (lightThemePreference) {

        lightThemePreference.checked =
            currentAccountTheme === "light";

    }


    // UPDATE THEME BUTTON ACCESSIBILITY

    if (accountThemeButton) {

        accountThemeButton.setAttribute(
            "aria-pressed",
            currentAccountTheme === "light"
        );

        accountThemeButton.setAttribute(
            "aria-label",
            currentAccountTheme === "light"
                ? "Switch to dark theme"
                : "Switch to light theme"
        );

    }


    // SAVE THE SELECTED THEME

    try {

        localStorage.setItem(
            "otimo-account-theme",
            currentAccountTheme
        );

    } catch (error) {

        console.warn("Unable to save theme:", error);

    }

}


// HEADER THEME BUTTON

if (accountThemeButton) {

    accountThemeButton.addEventListener("click", () => {

        setAccountTheme(
            currentAccountTheme === "dark"
                ? "light"
                : "dark"
        );

    });

}


// PROFILE LIGHT THEME CHECKBOX

if (lightThemePreference) {

    lightThemePreference.addEventListener("change", () => {

        setAccountTheme(
            lightThemePreference.checked
                ? "light"
                : "dark"
        );

    });

}


// RESTORE SAVED THEME

setAccountTheme(currentAccountTheme);


// 19. CHECK AUTHENTICATION SESSION


async function initializeAuthentication() {

    const initialPage =
        window.location.hash.replace("#", "");

    try {

        // Check the Supabase session first

        const { data, error } =
            await supabaseClient.auth.getSession();

        if (error) throw error;

        currentUser = data.session?.user || null;
        isAuthenticated = !!currentUser;

        updateAccountNavigation();

        // Protect the account dashboard

        if (initialPage === "account" && !isAuthenticated) {

            window.location.replace("login.html");
            return;

        }

        // Open the requested page immediately

        const requestedPage =
            document.getElementById(initialPage);

        const pageToOpen =
            requestedPage?.classList.contains("page-view")
                ? initialPage
                : "home";

        showPage(pageToOpen);

        // Reveal the page after the correct page is selected

        document.documentElement.classList.remove(
            "account-loading"
        );

        // Update account information

        if (currentUser) {

            updateAccountDetails(currentUser);

            // Load dashboard data without delaying page display

            if (pageToOpen === "account") {

                try {

                    await loadClientPortal(currentUser);

                } catch (portalError) {

                    console.error(
                        "Client portal loading error:",
                        portalError
                    );

                    showAccountMessage(
                        "account-activity",
                        "Unable to load some dashboard information. Please refresh and try again.",
                        "error"
                    );

                }

            }

        }

    } catch (error) {

        console.error(
            "Authentication initialization error:",
            error
        );

        currentUser = null;
        isAuthenticated = false;

        updateAccountNavigation();

        document.documentElement.classList.remove(
            "account-loading"
        );

        // Only redirect when the requested page is protected

        if (initialPage === "account") {

            window.location.replace("login.html");
            return;

        }

        showPage(
            document.getElementById(initialPage)?.classList.contains("page-view")
                ? initialPage
                : "home"
        );

    }

}



// 20. AUTHENTICATION STATE CHANGES


supabaseClient.auth.onAuthStateChange((event, session) => {

    currentUser = session?.user || null;

    isAuthenticated = !!currentUser;

    updateAccountNavigation();


    if (currentUser) {

        updateAccountDetails(currentUser);

    } else {

        if (window.location.hash === "#account") {

            showPage("home");

        }

    }

});



// 21. SIGN OUT

const logoutButton =
    document.getElementById("logout-button");

if (logoutButton) {

    logoutButton.addEventListener("click", async function() {

        logoutButton.disabled = true;

        logoutButton.textContent = "Signing Out...";

        try {

            const { error } =
                await supabaseClient.auth.signOut();

            if (error) throw error;

            window.location.replace("index.html#home");


        } catch (error) {

            console.error("Sign out error:", error);

            logoutButton.disabled = false;

            logoutButton.textContent = "Sign Out";

            alert("Unable to sign out. Please try again.");

        }

    });

}



// 22. INITIALIZE WEBSITE


initializeAuthentication();



// 23. AUTOMATIC COPYRIGHT YEAR


const yearElement = document.getElementById("year");

if (yearElement) {

    yearElement.textContent = new Date().getFullYear();

}



// 24. BOOKING FORM - FORMSPREE

const bookingForm =
    document.getElementById("booking-form");

const formNote =
    document.getElementById("form-note");


if (bookingForm) {

    bookingForm.addEventListener("submit", async function(event) {

        event.preventDefault();

        const submitButton =
            bookingForm.querySelector('button[type="submit"]');

        const originalButtonText = submitButton

            ? submitButton.textContent

            : "Submit Project Request";


        // Check Formspree endpoint

        if (!bookingForm.action.includes("formspree.io/f/myejygwn")) {

            if (formNote) {

                formNote.textContent =
                    "The form endpoint is not configured correctly. Please contact us directly.";

            }

            return;

        }


        // Prevent repeated submissions

        if (submitButton) {

            submitButton.disabled = true;

            submitButton.textContent = "Submitting...";

        }


        if (formNote) {

            formNote.textContent =
                "Sending your project request...";

        }


        try {

            const response = await fetch(bookingForm.action, {

                method: "POST",

                body: new FormData(bookingForm),

                headers: {

                    "Accept": "application/json"

                }

            });


            const result =
                await response.json().catch(() => ({}));


            if (response.ok) {

                if (formNote) {

                    formNote.textContent =
                        "Thank you! Your project request has been submitted successfully. We will get back to you soon.";

                }

                bookingForm.reset();


            } else {

                const errorMessage = result.errors

                    ? result.errors.map(error => error.message).join(", ")

                    : "Your request could not be submitted. Please try again.";


                if (formNote) {

                    formNote.textContent = errorMessage;

                }

            }


        } catch (error) {

            if (formNote) {

                formNote.textContent =
                    "A connection error occurred. Please check your internet and try again.";

            }

        } finally {

            if (submitButton) {

                submitButton.disabled = false;

                submitButton.textContent = originalButtonText;

            }

        }

    });

}

/* =========================================
   OTIMO NEXUS | PORTFOLIO IMAGE LAZY LOADING
========================================= */

document.addEventListener("DOMContentLoaded", () => {

    const portfolioImages = document.querySelectorAll(
        "#portfolio .portfolio-visual[data-bg]"
    );

    // Check browser support
    if ("IntersectionObserver" in window) {

        const imageObserver = new IntersectionObserver(
            (entries, observer) => {

                entries.forEach(entry => {

                    if (entry.isIntersecting) {

                        const element = entry.target;
                        const imagePath = element.dataset.bg;

                        // Load the portfolio image
                        element.style.backgroundImage =
                            `url("${imagePath}")`;

                        // Stop observing after loading
                        observer.unobserve(element);
                    }

                });

            },
            {
                rootMargin: "300px 0px",
                threshold: 0.01
            }
        );

        portfolioImages.forEach(image => {
            imageObserver.observe(image);
        });

    } else {

        // Fallback for older browsers
        portfolioImages.forEach(image => {
            image.style.backgroundImage =
                `url("${image.dataset.bg}")`;
        });

    }

});
