/* NOVA first-party visit counter for the owner panel. No IP stored, no third parties.
   Respects Do Not Track / Global Privacy Control and the opt-out at /painel/off. */
(function () {
  try {
    if (window.__novaPainel) return;
    window.__novaPainel = 1;
    var nav = navigator;
    if (nav.doNotTrack === "1" || window.doNotTrack === "1" || nav.globalPrivacyControl) return;
    if (/(?:^|;\s*)(nova_ign|nova_optout)=/.test(document.cookie)) return;
    if (nav.webdriver) return;

    var END = "/api/painel/t";
    var rid = function () {
      var a = new Uint8Array(12);
      (window.crypto || window.msCrypto).getRandomValues(a);
      return Array.prototype.map.call(a, function (x) { return ("0" + x.toString(16)).slice(-2); }).join("");
    };
    var store = function (k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };
    var sstore = function (k, v) { try { if (v === undefined) return sessionStorage.getItem(k); sessionStorage.setItem(k, v); } catch (e) { return null; } };

    var vid = store("nova_vid");
    if (!vid) { vid = rid(); store("nova_vid", vid); }
    // A session ends after 30 minutes without activity.
    var now = Date.now();
    var sid = sstore("nova_sid");
    var last = Number(store("nova_last") || 0);
    var newSession = 0;
    if (!sid || now - last > 30 * 60 * 1000) { sid = rid(); sstore("nova_sid", sid); newSession = 1; }
    store("nova_last", String(now));

    var send = function (body, beacon) {
      body.vid = vid; body.sid = sid;
      var data = JSON.stringify(body);
      if (beacon && nav.sendBeacon) { try { if (nav.sendBeacon(END, new Blob([data], { type: "text/plain" }))) return; } catch (e) {} }
      try { fetch(END, { method: "POST", body: data, keepalive: true, credentials: "same-origin", headers: { "content-type": "text/plain" } }); } catch (e) {}
    };

    var path = location.pathname, start = Date.now(), maxScroll = 0, ended = false;
    var scrollPct = function () {
      var h = document.documentElement, b = document.body;
      var total = Math.max(h.scrollHeight, b ? b.scrollHeight : 0) - window.innerHeight;
      return total <= 0 ? 100 : Math.min(100, Math.round(((window.scrollY || h.scrollTop) / total) * 100));
    };
    window.addEventListener("scroll", function () { var s = scrollPct(); if (s > maxScroll) maxScroll = s; store("nova_last", String(Date.now())); }, { passive: true });

    var pageview = function (first) {
      var q = new URLSearchParams(location.search);
      var body = { ev: "pv", path: location.pathname, title: document.title.slice(0, 140) };
      if (first) {
        body.ns = newSession;
        body.ref = document.referrer || "";
        body.us = q.get("utm_source") || q.get("ref") || q.get("source") || "";
        body.um = q.get("utm_medium") || "";
        body.uc = q.get("utm_campaign") || "";
        body.g = q.has("gclid") || q.has("gbraid") || q.has("wbraid") ? 1 : 0;
        body.f = q.has("fbclid") ? 1 : 0;
      }
      send(body, false);
      path = location.pathname; start = Date.now(); maxScroll = scrollPct(); ended = false;
    };
    var pageEnd = function () {
      if (ended) return;
      ended = true;
      send({ ev: "end", path: path, dur: Math.round((Date.now() - start) / 1000), sc: Math.max(maxScroll, scrollPct()) }, true);
    };

    // Single-page navigation (Next.js router).
    var onRoute = function () {
      if (location.pathname === path) return;
      pageEnd();
      setTimeout(function () { pageview(false); }, 60);
    };
    ["pushState", "replaceState"].forEach(function (m) {
      var orig = history[m];
      history[m] = function () { var r = orig.apply(this, arguments); onRoute(); return r; };
    });
    window.addEventListener("popstate", onRoute);
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "hidden") pageEnd();
      else if (ended) { start = Date.now(); ended = false; }
    });
    window.addEventListener("pagehide", pageEnd);

    // Clicks on links and buttons (what people press).
    document.addEventListener("click", function (e) {
      var el = e.target && e.target.closest ? e.target.closest("a,button,[role=button]") : null;
      if (!el) return;
      var label = (el.getAttribute("aria-label") || el.innerText || el.getAttribute("title") || "").replace(/\s+/g, " ").trim().slice(0, 80);
      var href = el.tagName === "A" ? (el.getAttribute("href") || "") : "";
      if (!label && !href) return;
      send({ ev: "click", path: location.pathname, label: (label || href) + (href && label ? " → " + href.slice(0, 60) : "") }, true);
    }, true);

    window.addEventListener("nova:preview", function (event) {
      send({ev:"preview", path:location.pathname, label:event.detail}, true);
    });
    pageview(true);
  } catch (e) {}
})();
