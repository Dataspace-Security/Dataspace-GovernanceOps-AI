// DB-dependent smoke tests: fresh signup, then duplicate-email path.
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

const user = {
  name: "Dup Tester",
  email: "dup-test@example.com",
  password: "Str0ng-and-un1que-Passw0rd!",
  orgName: "Dup Test Org",
  consent: true,
  termsAccepted: true,
};

// 1. Fresh signup → expect { ok: true, verified: true } (no email provider
//    configured, so autoVerify) and a Set-Cookie csrf header.
await post("fresh signup", user);

// 2. Same email again → expect { ok: true, existing: true } (redirect hint).
await post("duplicate signup (same email)", user);
