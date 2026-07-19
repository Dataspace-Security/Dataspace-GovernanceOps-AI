// Temporary API smoke test for the 4 signup improvements.
// Run against the local dev server on :3001; writes findings to stdout.
const BASE = "http://localhost:3001";

async function post(name, body) {
  try {
    const res = await fetch(`${BASE}/api/auth/signup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    let data = null;
    try {
      data = await res.json();
    } catch {
      /* non-JSON body */
    }
    console.log(`\n=== ${name} ===`);
    console.log("status:", res.status);
    console.log("body:", JSON.stringify(data));
  } catch (e) {
    console.log(`\n=== ${name} ===`);
    console.log("FETCH ERROR:", e.message);
  }
}

const base = {
  name: "Smoke Tester",
  email: `smoke-${Math.random().toString(36).slice(2, 8)}@example.com`,
  password: "Str0ng-and-un1que-Passw0rd!",
  orgName: "Smoke Test Org",
  consent: true,
  termsAccepted: true,
};

// 1. Missing terms acceptance → 422 (zod literal true)
await post("missing termsAccepted", { ...base, termsAccepted: false });

// 2. Reserved org name → 422 orgName field error
await post("reserved org name 'admin'", { ...base, orgName: "admin" });

// 3. Breached password → 422 password field error (HIBP k-anonymity)
await post("breached password 'password123'", {
  ...base,
  password: "password123",
});

// 4. Valid signup (hits DB — expected to fail here if staging DB is
//    unreachable from this machine; duplicate-email path needs this).
await post("valid signup (DB-dependent)", base);
