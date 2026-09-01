/**
 * DSS Consent Widget — vanilla JS, framework-agnostic.
 *
 * Usage:
 *   <script src="https://governanceops.dataspacesecurity.com/embed/widget.js"
 *           data-consent-token="abc123"
 *           data-locale="en"
 *           data-theme="light">
 *   </script>
 *
 * Or programmatically:
 *   DSSWidget.init({ token: 'abc123', locale: 'en', theme: 'light' });
 */

(function (window) {
  "use strict";

  // ---- config ----
  var API_BASE = "https://governanceops.dataspacesecurity.com/embed/api";
  var EMBED_BASE = "https://governanceops.dataspacesecurity.com/embed";

  // ---- styles (injected once) ----
  var CSS = [
    ":root {",
    "  --dss-primary: #4f46e5;",
    "  --dss-primary-fg: #ffffff;",
    "  --dss-bg: #ffffff;",
    "  --dss-text: #1e293b;",
    "  --dss-muted: #64748b;",
    "  --dss-border: #e2e8f0;",
    "  --dss-card: #ffffff;",
    "  --dss-radius: 0.5rem;",
    '  --dss-font: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;',
    "}",
    ".dss-widget * { box-sizing: border-box; margin: 0; padding: 0; }",
    ".dss-widget { font-family: var(--dss-font); color: var(--dss-text); font-size: 14px; line-height: 1.5; }",
    ".dss-widget button { font-family: inherit; cursor: pointer; border: none; }",
    ".dss-widget .dss-banner { position: fixed; bottom: 0; left: 0; right: 0; z-index: 999999;",
    "  background: var(--dss-card); border-top: 1px solid var(--dss-border);",
    "  box-shadow: 0 -4px 24px rgba(0,0,0,.08); padding: 16px 24px; }",
    ".dss-widget .dss-banner-inner { max-width: 960px; margin: 0 auto; display: flex; align-items: center; gap: 16px; flex-wrap: wrap; }",
    ".dss-widget .dss-banner-text { flex: 1; min-width: 220px; }",
    ".dss-widget .dss-banner-text strong { display: block; font-size: 15px; margin-bottom: 2px; }",
    ".dss-widget .dss-banner-text p { color: var(--dss-muted); font-size: 13px; }",
    ".dss-widget .dss-btn { padding: 8px 20px; border-radius: var(--dss-radius); font-size: 13px; font-weight: 600; transition: opacity .15s; }",
    ".dss-widget .dss-btn:hover { opacity: .85; }",
    ".dss-widget .dss-btn-primary { background: var(--dss-primary); color: var(--dss-primary-fg); }",
    ".dss-widget .dss-btn-outline { background: transparent; color: var(--dss-text); border: 1px solid var(--dss-border); }",
    ".dss-widget .dss-btn-sm { padding: 5px 14px; font-size: 12px; }",
    ".dss-widget .dss-link { color: var(--dss-primary); cursor: pointer; text-decoration: underline; font-size: 12px; background: none; padding: 0; }",
    ".dss-widget .dss-overlay { position: fixed; inset: 0; z-index: 999998; background: rgba(0,0,0,.4); display: flex; align-items: center; justify-content: center; padding: 16px; }",
    ".dss-widget .dss-modal { background: var(--dss-card); border-radius: 12px; box-shadow: 0 20px 60px rgba(0,0,0,.15); max-width: 520px; width: 100%; max-height: 85vh; overflow-y: auto; padding: 24px; }",
    ".dss-widget .dss-modal h2 { font-size: 18px; margin-bottom: 4px; }",
    ".dss-widget .dss-modal .dss-org { color: var(--dss-muted); font-size: 13px; margin-bottom: 16px; }",
    ".dss-widget .dss-purpose { display: flex; align-items: flex-start; gap: 12px; padding: 12px 0; border-bottom: 1px solid var(--dss-border); }",
    ".dss-widget .dss-purpose:last-child { border-bottom: none; }",
    ".dss-widget .dss-purpose-info { flex: 1; min-width: 0; }",
    ".dss-widget .dss-purpose-name { font-weight: 600; font-size: 14px; }",
    ".dss-widget .dss-purpose-desc { color: var(--dss-muted); font-size: 12px; margin-top: 2px; }",
    ".dss-widget .dss-purpose-required { display: inline-block; background: #fef2f2; color: #dc2626; font-size: 10px; font-weight: 600; padding: 1px 6px; border-radius: 3px; margin-left: 6px; text-transform: uppercase; }",
    ".dss-widget .dss-purpose-actions { display: flex; gap: 6px; flex-shrink: 0; }",
    ".dss-widget .dss-purpose-actions button { padding: 4px 12px; border-radius: 20px; font-size: 12px; font-weight: 600; }",
    ".dss-widget .dss-granted { background: #dcfce7; color: #166534; }",
    ".dss-widget .dss-withdrawn { background: #fef3c7; color: #92400e; }",
    ".dss-widget .dss-actions { display: flex; gap: 8px; margin-top: 16px; justify-content: flex-end; }",
    ".dss-widget .dss-email-row { margin-bottom: 16px; }",
    ".dss-widget .dss-email-row input { width: 100%; padding: 8px 12px; border: 1px solid var(--dss-border); border-radius: var(--dss-radius); font-size: 14px; font-family: var(--dss-font); }",
    ".dss-widget .dss-spinner { display: inline-block; width: 14px; height: 14px; border: 2px solid var(--dss-border); border-top-color: var(--dss-primary); border-radius: 50%; animation: dss-spin .6s linear infinite; vertical-align: middle; }",
    "@keyframes dss-spin { to { transform: rotate(360deg); } }",
    ".dss-widget.dss-dark { --dss-bg: #0f172a; --dss-text: #e2e8f0; --dss-muted: #94a3b8; --dss-border: #1e293b; --dss-card: #1e293b; }",
  ].join("\n");

  function injectStyle() {
    if (document.getElementById("dss-widget-styles")) return;
    var style = document.createElement("style");
    style.id = "dss-widget-styles";
    style.textContent = CSS;
    document.head.appendChild(style);
  }

  function api(path, opts) {
    return fetch(API_BASE + path, {
      method: opts && opts.method ? opts.method : "GET",
      headers: Object.assign(
        { "Content-Type": "application/json" },
        (opts && opts.headers) || {},
      ),
      body: opts && opts.body ? JSON.stringify(opts.body) : undefined,
    }).then(function (res) {
      if (!res.ok) {
        return res
          .json()
          .catch(function () {
            return {};
          })
          .then(function (body) {
            throw new Error(body.error || "HTTP " + res.status);
          });
      }
      return res.json();
    });
  }

  function esc(str) {
    var div = document.createElement("div");
    div.textContent = String(str);
    return div.innerHTML;
  }

  // ---- state ----
  var state = {
    token: "",
    locale: "en",
    theme: "light",
    orgName: "",
    purposes: [],
    decisions: {},
    email: "",
    busy: null,
  };

  // ---- rendering ----
  function renderBanner() {
    var old = document.querySelector(".dss-widget");
    if (old) old.remove();

    var div = document.createElement("div");
    div.className = "dss-widget dss-" + state.theme;
    div.setAttribute("role", "banner");
    div.setAttribute("aria-label", "Consent preferences");

    div.innerHTML =
      '<div class="dss-banner">' +
      '<div class="dss-banner-inner">' +
      '<div class="dss-banner-text">' +
      "<strong>Consent preferences</strong>" +
      "<p>" +
      esc(state.orgName) +
      " uses cookies and processes personal data. Choose what you agree to.</p>" +
      "</div>" +
      '<button class="dss-btn dss-btn-outline dss-btn-sm" id="dss-manage">Manage preferences</button>' +
      '<button class="dss-btn dss-btn-primary dss-btn-sm" id="dss-accept-all">Accept all</button>' +
      "</div>" +
      "</div>";

    document.body.appendChild(div);

    var manageBtn = document.getElementById("dss-manage");
    var acceptBtn = document.getElementById("dss-accept-all");
    if (manageBtn)
      manageBtn.addEventListener("click", function () {
        renderModal();
      });
    if (acceptBtn)
      acceptBtn.addEventListener("click", function () {
        acceptAll();
      });
  }

  function renderModal() {
    var old = document.querySelector(".dss-widget.dss-overlay");
    if (old) old.remove();

    var div = document.createElement("div");
    div.className = "dss-widget dss-overlay dss-" + state.theme;
    div.setAttribute("role", "dialog");
    div.setAttribute("aria-modal", "true");
    div.setAttribute("aria-label", "Consent preferences");

    var purposesHtml = state.purposes
      .map(function (p) {
        var decided = Object.prototype.hasOwnProperty.call(
          state.decisions,
          p.id,
        );
        var granted = state.decisions[p.id];
        var badge = "";
        if (decided) {
          badge = granted
            ? '<span class="dss-granted">Granted</span>'
            : '<span class="dss-withdrawn">Withdrawn</span>';
        }
        var acceptDisabled = state.busy === p.id + ":true" ? "disabled" : "";
        var declineDisabled =
          p.required || state.busy === p.id + ":false" ? "disabled" : "";
        var acceptLabel =
          state.busy === p.id + ":true"
            ? '<span class="dss-spinner"></span>'
            : "Accept";
        var declineLabel =
          state.busy === p.id + ":false"
            ? '<span class="dss-spinner"></span>'
            : "Decline";

        return (
          '<div class="dss-purpose" data-purpose="' +
          esc(p.id) +
          '">' +
          '<div class="dss-purpose-info">' +
          '<span class="dss-purpose-name">' +
          esc(p.name) +
          (p.required
            ? '<span class="dss-purpose-required">Required</span>'
            : "") +
          "</span>" +
          (p.description
            ? '<p class="dss-purpose-desc">' + esc(p.description) + "</p>"
            : "") +
          badge +
          "</div>" +
          '<div class="dss-purpose-actions">' +
          '<button class="dss-btn dss-btn-outline dss-btn-sm dss-action" data-granted="true" ' +
          acceptDisabled +
          ">" +
          acceptLabel +
          "</button>" +
          '<button class="dss-btn dss-btn-outline dss-btn-sm dss-action" data-granted="false" ' +
          declineDisabled +
          ">" +
          declineLabel +
          "</button>" +
          "</div>" +
          "</div>"
        );
      })
      .join("");

    div.innerHTML =
      '<div class="dss-modal">' +
      "<h2>Consent preferences</h2>" +
      '<p class="dss-org">' +
      esc(state.orgName) +
      "</p>" +
      '<div class="dss-email-row">' +
      '<input type="email" id="dss-email" placeholder="your@email.com" value="' +
      esc(state.email) +
      '" />' +
      "</div>" +
      purposesHtml +
      '<div class="dss-actions">' +
      '<button class="dss-btn dss-btn-outline dss-btn-sm" id="dss-close">Close</button>' +
      '<button class="dss-btn dss-btn-outline dss-btn-sm" id="dss-notice">View privacy notice</button>' +
      "</div>" +
      "</div>";

    document.body.appendChild(div);

    div.addEventListener("click", function (e) {
      var target = e.target;
      if (
        target.id === "dss-close" ||
        (target.closest && target.closest("#dss-close"))
      ) {
        div.remove();
        return;
      }
      if (
        target.id === "dss-notice" ||
        (target.closest && target.closest("#dss-notice"))
      ) {
        window.open(
          EMBED_BASE + "/notice/" + state.token,
          "_blank",
          "width=640,height=720",
        );
        return;
      }
      var btn = target.closest ? target.closest(".dss-action") : null;
      if (btn) {
        var purposeEl = btn.closest(".dss-purpose");
        var purposeId = purposeEl
          ? purposeEl.getAttribute("data-purpose")
          : null;
        var granted = btn.getAttribute("data-granted") === "true";
        if (purposeId) setConsent(purposeId, granted);
      }
    });

    var emailInput = div.querySelector("#dss-email");
    if (emailInput) {
      emailInput.addEventListener("input", function (e) {
        state.email = e.target.value;
      });
    }
  }

  // ---- actions ----
  function setConsent(purposeId, granted) {
    if (!state.email) {
      alert("Please enter your email first.");
      return Promise.resolve();
    }
    state.busy = purposeId + ":" + granted;
    renderModal();
    return api("/consent/" + state.token, {
      method: "POST",
      body: {
        subjectRef: state.email,
        purposeId: purposeId,
        granted: granted,
        source: "api",
      },
    })
      .then(function () {
        state.decisions[purposeId] = granted;
      })
      .catch(function (e) {
        alert(e.message || "Failed");
      })
      .then(function () {
        state.busy = null;
        renderModal();
      });
  }

  function acceptAll() {
    if (!state.email) {
      alert("Please enter your email first.");
      return;
    }
    state.busy = "all";
    renderBanner();
    var reqs = state.purposes.map(function (p) {
      return api("/consent/" + state.token, {
        method: "POST",
        body: {
          subjectRef: state.email,
          purposeId: p.id,
          granted: true,
          source: "api",
        },
      });
    });
    Promise.all(reqs)
      .then(function () {
        state.purposes.forEach(function (p) {
          state.decisions[p.id] = true;
        });
      })
      .catch(function (e) {
        alert(e.message || "Failed to accept all");
      })
      .then(function () {
        state.busy = null;
        var banner = document.querySelector(".dss-widget .dss-banner");
        if (banner) banner.remove();
        else renderBanner();
      });
  }

  // ---- init ----
  function init(cfg) {
    injectStyle();

    state.token = cfg.token;
    state.locale = cfg.locale || "en";
    state.theme = cfg.theme === "dark" ? "dark" : "light";

    return api("/purposes/" + state.token)
      .then(function (data) {
        state.orgName = data.orgName;
        state.purposes = data.purposes;
        renderBanner();
      })
      .catch(function (e) {
        console.error("[DSS Widget] Failed to load purposes:", e);
      });
  }

  // ---- auto-init from <script> attributes ----
  function autoInit() {
    var script = document.querySelector('script[src*="embed/widget.js"]');
    if (!script) return;

    var token =
      script.getAttribute("data-consent-token") ||
      script.getAttribute("data-token");
    if (!token) {
      console.warn("[DSS Widget] Missing data-consent-token attribute");
      return;
    }

    var locale = script.getAttribute("data-locale") || "en";
    var theme = script.getAttribute("data-theme") || "light";

    init({ token: token, locale: locale, theme: theme });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", autoInit);
  } else {
    autoInit();
  }

  // expose public API
  window.DSSWidget = { init: init };
})(typeof globalThis !== "undefined" ? globalThis : window);
