
/* =========================================
   OTIMO NEXUS | ACCOUNT AUTHENTICATION
   Supabase Authentication
========================================= */


// 1. SUPABASE CONFIGURATION

const SUPABASE_URL = "https://osqhorboswvjbevodlvu.supabase.co";

const SUPABASE_KEY = "sb_publishable_lIjZwtXMesU7ntHm06v5Qg_ZPYe-TOm";

const { createClient } = supabase;


// 2. REMEMBER ME STORAGE

const rememberMe = document.getElementById("remember-me");

const AUTH_STORAGE_KEY =
    `sb-${new URL(SUPABASE_URL).hostname.split(".")[0]}-auth-token`;

let selectedStorage = localStorage;

const authStorage = {

    getItem(key) {

        return (
            localStorage.getItem(key) ??
            sessionStorage.getItem(key)
        );

    },

    setItem(key, value) {

        if (selectedStorage === sessionStorage) {

            sessionStorage.setItem(key, value);
            localStorage.removeItem(key);

        } else {

            localStorage.setItem(key, value);
            sessionStorage.removeItem(key);

        }

    },

    removeItem(key) {

        localStorage.removeItem(key);
        sessionStorage.removeItem(key);

    }

};


// 3. INITIALIZE SUPABASE CLIENT

const supabaseClient = createClient(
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


// 4. GET HTML ELEMENTS

const authForm = document.getElementById("auth-form");

const authTitle = document.getElementById("auth-title");
const authSubtitle = document.getElementById("auth-subtitle");

const signinTab = document.getElementById("signin-tab");
const signupTab = document.getElementById("signup-tab");

const authTabs = document.getElementById("auth-tabs");
const authCard = document.getElementById("auth-card");

const nameGroup = document.getElementById("name-group");
const confirmGroup = document.getElementById("confirm-group");

const fullName = document.getElementById("full-name");
const email = document.getElementById("email");

const password = document.getElementById("password");
const confirmPassword = document.getElementById("confirm-password");

const rememberRow = document.getElementById("remember-row");

const authSubmit = document.getElementById("auth-submit");
const submitText = document.getElementById("submit-text");

const authMessage = document.getElementById("auth-message");

const forgotPassword = document.getElementById("forgot-password");

const switchText = document.getElementById("switch-text");


// 5. CURRENT AUTH MODE

let currentMode = "signin";


// 6. COPYRIGHT YEAR

const yearElement = document.getElementById("year");

if (yearElement) {

    yearElement.textContent = new Date().getFullYear();

}


// 7. DISPLAY MESSAGES

function showMessage(message, type = "success") {

    authMessage.textContent = message;

    authMessage.className = `auth-message ${type}`;

}


// 8. LOADING STATE

function setLoading(loading, text = "") {

    authSubmit.disabled = loading;

    authSubmit.classList.toggle("loading", loading);

    if (loading) {

        submitText.textContent = text;

    } else {

        submitText.textContent =
            currentMode === "signin"
                ? "Sign in"
                : "Create account";

    }

}



// ============================================================
// 9. ROLE-BASED REDIRECTION
// ============================================================

let redirecting = false;

async function redirectToAccount() {

    if (redirecting) return;

    redirecting = true;

    try {

        // 1. Get the authenticated session.
        const {
            data: sessionData,
            error: sessionError
        } = await supabaseClient.auth.getSession();

        if (sessionError) throw sessionError;

        const session = sessionData.session;

        if (!session) {
            throw new Error("No active login session found.");
        }

        // 2. Retrieve the user's profile and role.
        const {
            data: profile,
            error: profileError
        } = await supabaseClient
            .from("profiles")
            .select("id, full_name, role")
            .eq("id", session.user.id)
            .maybeSingle();

        if (profileError) throw profileError;

        // 3. Handle accounts without a profile.
        if (!profile) {
            throw new Error(
                "Your account profile could not be found. Please contact the administrator."
            );
        }

        // 4. Redirect administrators.
        if (profile.role === "admin") {

            window.location.replace("admin.html");

            return;
        }

        // 5. Redirect clients.
        if (profile.role === "client") {

            window.location.replace("index.html#account");

            return;
        }

        // 6. Reject unauthorized roles.
        throw new Error(
            "Your account does not have an authorized access role."
        );

    } catch (error) {

        redirecting = false;

        console.error("Account redirection error:", error);

        showMessage(
            error.message || "Unable to redirect your account.",
            "error"
        );

        throw error;
    }
}


// 7. Handle authentication events.
supabaseClient.auth.onAuthStateChange((event, session) => {

    if (
        (event === "SIGNED_IN" || event === "INITIAL_SESSION") &&
        session
    ) {

        // Run outside the authentication callback.
        setTimeout(() => {

            redirectToAccount().catch(() => {});

        }, 0);
    }

});


// 10. SWITCH BETWEEN SIGN IN AND SIGN UP

function switchMode(mode) {

    currentMode = mode;

    authMessage.textContent = "";
    authMessage.className = "auth-message";

    authForm.reset();

    const isSignup = mode === "signup";

    signinTab.classList.toggle("active", !isSignup);
    signupTab.classList.toggle("active", isSignup);

    authTabs.classList.toggle("signup-mode", isSignup);
    authCard.classList.toggle("signup-mode", isSignup);

    nameGroup.classList.toggle("hidden-field", !isSignup);
    confirmGroup.classList.toggle("hidden-field", !isSignup);

    rememberRow.classList.toggle("hidden-field", isSignup);

    fullName.required = isSignup;
    confirmPassword.required = isSignup;

    password.autocomplete = isSignup
        ? "new-password"
        : "current-password";

    if (isSignup) {

        authTitle.textContent = "Create your account";

        authSubtitle.textContent =
            "Join OTIMO NEXUS.";

        submitText.textContent = "Create account";

        switchText.innerHTML =
            'Already have an account? <button type="button" id="switch-auth">Sign in</button>';

    } else {

        authTitle.textContent = "Welcome back";

        authSubtitle.textContent =
            "Sign in to continue your journey.";

        submitText.textContent = "Sign in";

        switchText.innerHTML =
            'New to OTIMO NEXUS? <button type="button" id="switch-auth">Create an account</button>';

    }

    document.getElementById("switch-auth").addEventListener(
        "click",
        () => switchMode(isSignup ? "signin" : "signup")
    );

}


// 11. TAB BUTTONS

signinTab.addEventListener("click", () => {

    switchMode("signin");

});

signupTab.addEventListener("click", () => {

    switchMode("signup");

});


// 12. SHOW / HIDE PASSWORD

document.querySelectorAll(".password-toggle").forEach(button => {

    button.addEventListener("click", () => {

        const target = document.getElementById(
            button.dataset.target
        );

        const isPassword = target.type === "password";

        target.type = isPassword ? "text" : "password";

        button.textContent = isPassword ? "Hide" : "Show";

    });

});


// 13. INPUT VALIDATION

function validateForm() {

    if (!email.value.trim()) {

        showMessage("Please enter your email address.", "error");

        email.focus();

        return false;

    }

    if (!email.validity.valid) {

        showMessage("Please enter a valid email address.", "error");

        email.focus();

        return false;

    }

    if (!password.value) {

        showMessage("Please enter your password.", "error");

        password.focus();

        return false;

    }

    if (currentMode === "signup") {

        if (!fullName.value.trim()) {

            showMessage("Please enter your full name.", "error");

            fullName.focus();

            return false;

        }

        if (password.value.length < 8) {

            showMessage(
                "Your password must contain at least 8 characters.",
                "error"
            );

            password.focus();

            return false;

        }

        if (password.value !== confirmPassword.value) {

            showMessage("Your passwords do not match.", "error");

            confirmPassword.focus();

            return false;

        }

    }

    return true;

}


// ============================================================
// 14. CREATE ACCOUNT / SIGN IN
// ============================================================

authForm.addEventListener("submit", async event => {

    event.preventDefault();

    if (authSubmit.disabled) return;

    if (!validateForm()) return;

    setLoading(
        true,
        currentMode === "signin"
            ? "Signing in..."
            : "Creating account..."
    );

    showMessage("");

    try {

        
        // CREATE NEW ACCOUNT
    

        if (currentMode === "signup") {

            const { data, error } =
                await supabaseClient.auth.signUp({

                    email: email.value.trim(),

                    password: password.value,

                    options: {

                        data: {
                            full_name: fullName.value.trim()
                        },

                        emailRedirectTo:
                            window.location.origin + "/login.html"

                    }

                });

            if (error) throw error;

            if (data.session) {

                showMessage(
                    "Account created successfully. Checking your account..."
                );

                await redirectToAccount();

                return;

            }

            showMessage(
                "Account created successfully! Please check your email to verify your account before signing in."
            );

            authForm.reset();

        }

        // ========================================
        // SIGN IN EXISTING ACCOUNT
        // ========================================

        else {

            // Choose storage BEFORE authentication.
            selectedStorage = rememberMe.checked
                ? localStorage
                : sessionStorage;

            const { data, error } =
                await supabaseClient.auth.signInWithPassword({

                    email: email.value.trim(),

                    password: password.value

                });

            if (error) throw error;

            if (!data.session) {

                throw new Error(
                    "Unable to establish a login session."
                );

            }

            showMessage(
                "Signed in successfully. Checking your account..."
            );

            await redirectToAccount();

            return;

        }

    } catch (error) {

        console.error("Authentication error:", error);

        showMessage(
            error.message || "Something went wrong. Please try again.",
            "error"
        );

    } finally {

        setLoading(false);

    }

});

// 15. FORGOT PASSWORD

forgotPassword.addEventListener("click", async event => {

    event.preventDefault();

    const userEmail = email.value.trim();

    if (!userEmail) {

        showMessage(
            "Enter your email address first to reset your password.",
            "error"
        );

        email.focus();

        return;

    }

    if (!email.validity.valid) {

        showMessage("Please enter a valid email address.", "error");

        email.focus();

        return;

    }

    try {

        forgotPassword.textContent = "Sending...";

        forgotPassword.disabled = true;

        const { error } =
            await supabaseClient.auth.resetPasswordForEmail(
                userEmail,
                {

                    redirectTo:
                        window.location.origin +
                        "/login.html"

                }
            );

        if (error) throw error;

        showMessage(
            "Password reset instructions have been sent to your email."
        );

    } catch (error) {

        showMessage(error.message, "error");

    } finally {

        forgotPassword.textContent = "Forgot password?";

        forgotPassword.disabled = false;

    }

});


// 16. INITIALIZE PAGE

switchMode("signin");
