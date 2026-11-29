const $ = s => document.querySelector(s);
const unlock = () => document.body.classList.remove("locked");
const gate = $("#gate"), acct = $("#acct");
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

let cfg = null;
try { cfg = (await import("./firebase-config.js")).default; } catch (e) {}

if (!cfg || !cfg.apiKey || String(cfg.apiKey).startsWith("PASTE")) {
  gate.hidden = true; unlock();
} else {
  try {
    const B = "https://www.gstatic.com/firebasejs/10.14.1/";
    const [{ initializeApp }, Au, F] = await Promise.all([
      import(B + "firebase-app.js"), import(B + "firebase-auth.js"), import(B + "firebase-firestore.js")
    ]);
    const app = initializeApp(cfg), auth = Au.getAuth(app), db = F.getFirestore(app);
    const ctl = window.AppSync, UIDK = "loanLedger.uid";
    let uid = null, unsub = null, timer = null, first = true;

    const status = t => { const el = $("#sst"); if (el) el.textContent = t; };
    const msg = (t, bad) => { const m = $("#gmsg"); m.textContent = t; m.className = "sub" + (bad ? " bad" : ""); };
    const err = e => ({
      "auth/invalid-credential": "Wrong email or password.",
      "auth/wrong-password": "Wrong email or password.",
      "auth/user-not-found": "Wrong email or password.",
      "auth/invalid-email": "Enter a valid email address.",
      "auth/weak-password": "Password must be at least 6 characters.",
      "auth/email-already-in-use": "That email already has an account. Tap Sign in.",
      "auth/too-many-requests": "Too many attempts. Wait a few minutes and try again.",
      "auth/network-request-failed": "No internet connection.",
      "auth/operation-not-allowed": "Email sign-in is not enabled in Firebase yet.",
      "auth/unauthorized-domain": "This website address is not authorised in Firebase yet."
    }[e.code] || "Something went wrong (" + (e.code || e.message) + ").");
    const creds = () => [$("#em").value.trim(), $("#pw").value];

    $("#gf").addEventListener("submit", async e => {
      e.preventDefault();
      const [m, p] = creds();
      try { await Au.signInWithEmailAndPassword(auth, m, p); } catch (x) { msg(err(x), 1); }
    });
    $("#su").onclick = async () => {
      const [m, p] = creds();
      if (!m || p.length < 6) return msg("Enter your email and a password of at least 6 characters.", 1);
      try { await Au.createUserWithEmailAndPassword(auth, m, p); } catch (x) { msg(err(x), 1); }
    };
    $("#fp").onclick = async () => {
      const [m] = creds();
      if (!m) return msg("Type your email above first.", 1);
      try { await Au.sendPasswordResetEmail(auth, m); msg("Password reset email sent. Check your inbox and spam folder."); } catch (x) { msg(err(x), 1); }
    };

    const merge = (local, remote) => { const m = new Map(); remote.forEach(l => m.set(l.id, l)); local.forEach(l => { if (!m.has(l.id)) m.set(l.id, l); }); return [...m.values()]; };
    function push() {
      if (!uid) return Promise.resolve();
      const s = ctl.get(); status("Saving…");
      return F.setDoc(F.doc(db, "users", uid), { data: JSON.stringify(s.loans), updated: s.updated || Date.now() })
        .then(() => status("Synced")).catch(e => status("Not synced: " + (e.code || "error")));
    }
    function start(user) {
      uid = user.uid; first = true;
      const prev = localStorage.getItem(UIDK);
      if (prev && prev !== uid) ctl.set({ loans: [], updated: 0 });
      const fresh = !prev;
      localStorage.setItem(UIDK, uid);
      unsub = F.onSnapshot(F.doc(db, "users", uid), snap => {
        const l = ctl.get();
        if (!snap.exists()) { if (l.loans.length) push(); else status("Synced"); first = false; return; }
        if (snap.metadata.hasPendingWrites) return;
        const d = snap.data(), r = { loans: JSON.parse(d.data || "[]"), updated: d.updated || 0 };
        if (fresh && first && l.loans.length) { first = false; ctl.set({ loans: merge(l.loans, r.loans), updated: Date.now() }); push(); return; }
        first = false;
        if (r.updated > (l.updated || 0)) { ctl.set(r); status("Synced"); }
        else if ((l.updated || 0) > r.updated) push();
        else status("Synced");
      }, e => status("Sync error: " + (e.code || "")));
      window.onSaved = () => { clearTimeout(timer); status("Saving…"); timer = setTimeout(push, 600); };
    }
    function stop() { if (unsub) { unsub(); unsub = null; } window.onSaved = null; uid = null; }

    async function signout() {
      await Promise.race([push(), new Promise(r => setTimeout(r, 3000))]);
      stop();
      await Au.signOut(auth);
      ctl.set({ loans: [], updated: 0 });
      localStorage.removeItem(UIDK);
    }
    addEventListener("online", () => { if (uid) push(); });

    Au.onAuthStateChanged(auth, user => {
      if (user) {
        gate.hidden = true;
        acct.innerHTML = '<span>' + esc(user.email) + ' · <span id="sst">Connecting…</span></span><button class="g" id="so" type="button">Sign out</button>';
        $("#so").onclick = signout;
        start(user); unlock();
      } else {
        stop(); acct.innerHTML = ""; gate.hidden = false;
        document.body.classList.add("locked");
        msg("Sign in to see your loans on any device.");
      }
    });
  } catch (e) {
    gate.hidden = true; unlock();
    acct.textContent = "Cloud login unavailable right now. Showing the data saved on this device.";
  }
}
