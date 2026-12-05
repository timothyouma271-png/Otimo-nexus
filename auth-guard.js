
/* =========================================
   OTIMO NEXUS | USER AUTHENTICATION GUARD
========================================= */

const SUPABASE_URL = "https://osqhorboswvjbevodlvu.supabase.co";

const SUPABASE_KEY = "sb_publishable_lIjZwtXMesU7ntHm06v5Qg_ZPYe-TOm";

const { createClient } = supabase;

// Support both Remember Me storage options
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

// Check whether a valid session exists
async function protectUserPage() {

    const {
        data: { session },
        error
    } = await supabaseClient.auth.getSession();

    if (error || !session) {

        window.location.replace("login.html");

        return;
    }

    // User is authenticated
    console.log("OTIMO NEXUS: User authenticated.");

}

// Run the authentication check
protectUserPage();
