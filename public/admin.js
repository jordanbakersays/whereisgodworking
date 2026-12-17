/* Where's God at Work? — admin page */
(() => {
  "use strict";
  const CATEGORIES = window.CATEGORIES;
  const CAT = Object.fromEntries(CATEGORIES.map((c) => [c.key, c]));
  const KEY = "wgaw-admin-pw"; // kept for this browser tab only
  const $ = (id) => document.getElementById(id);

  let password = sessionStorage.getItem(KEY) || "";
  let pins = [];
  let filter = "all";
  let pendingRemove = null;
  let map, layer;
  const markers = new Map();

  const fmtDate = (iso) => {
    const d = new Date(iso);
    return isNaN(d) ? "" : d.toLocaleString(undefined, { month: "short", day: "numeric", year: "2-digit", hour: "numeric", minute: "2-digit" });
  };

  async function api(path, opts = {}) {
    const r = await fetch(path, { ...opts, headers: { ...(opts.headers || {}), "x-admin-password": password } });
    const data = await r.json().catch(() => ({}));
    if (r.status === 401) { signOut("Wrong password."); throw new Error("unauthorized"); }
    if (!r.ok) throw new Error(data.error || "Something went wrong.");
    return data;
  }

  // ---------- Sign in / out ----------
  $("loginForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    password = $("password").value;
    $("loginErr").textContent = "";
    try {
      await api("api/admin/login", { method: "POST" });
      sessionStorage.setItem(KEY, password);
      $("password").value = "";
      showPanel();
    } catch (err) {
      if (err.message !== "unauthorized") $("loginErr").textContent = err.message;
    }
  });

  function signOut(msg = "") {
    password = "";
    sessionStorage.removeItem(KEY);
    $("panel").hidden = true;
    $("logoutBtn").hidden = true;
    $("login").hidden = false;
    $("loginErr").textContent = msg;
  }
  $("logoutBtn").addEventListener("click", () => signOut());

  async function showPanel() {
    $("login").hidden = true;
    $("panel").hidden = false;
    $("logoutBtn").hidden = false;
    if (!map) initMap();
    setTimeout(() => map.invalidateSize(), 0);
    await loadPins(true);
  }

  // ---------- Map ----------
  function initMap() {
    map = L.map("adminMap", { zoomControl: true }).setView([42.351, -83.475], 12);
    L.tileLayer("https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png", {
      maxZoom: 19, subdomains: "abcd",
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>',
    }).addTo(map);
    layer = L.layerGroup().addTo(map);
  }

  const icon = (emoji) => L.divIcon({
    html: `<div class="pin"><span>${emoji}</span></div>`, className: "",
    iconSize: [40, 40], iconAnchor: [20, 46], popupAnchor: [0, -44],
  });

  // ---------- Data ----------
  async function loadPins(fit = false) {
    const r = await fetch("api/pins", { cache: "no-store" });
    pins = (await r.json()).pins || [];
    render();
    if (fit && pins.length) map.fitBounds(L.latLngBounds(pins.map((p) => [p.lat, p.lng])), { padding: [30, 30], maxZoom: 14 });
  }

  function render() {
    const shown = pins.filter((p) => filter === "all" || p.category === filter);
    $("count").textContent = `${shown.length} pin${shown.length === 1 ? "" : "s"}`;

    // Filter dropdown
    const counts = {};
    pins.forEach((p) => (counts[p.category] = (counts[p.category] || 0) + 1));
    $("filter").innerHTML = `<option value="all">All categories (${pins.length})</option>` +
      CATEGORIES.map((c) => `<option value="${c.key}">${c.emoji} ${c.label} (${counts[c.key] || 0})</option>`).join("");
    $("filter").value = filter;

    // Map markers
    layer.clearLayers();
    markers.clear();
    shown.forEach((p) => {
      const c = CAT[p.category] || CAT.other;
      const m = L.marker([p.lat, p.lng], { icon: icon(c.emoji) }).addTo(layer);
      const div = document.createElement("div");
      div.innerHTML = `<span class="popup-emoji">${c.emoji}</span><strong>${c.label}</strong><br><span class="popup-date">${fmtDate(p.created_at)}</span><div class="popup-actions"><button class="btn danger small">Remove</button></div>`;
      div.querySelector("button").onclick = () => askRemove(p);
      m.bindPopup(div);
      m.on("click", () => highlight(p.id));
      markers.set(p.id, m);
    });

    // List
    const ul = $("list");
    ul.innerHTML = "";
    if (!shown.length) { ul.innerHTML = `<li class="empty">No pins yet.</li>`; return; }
    shown.forEach((p) => {
      const c = CAT[p.category] || CAT.other;
      const li = document.createElement("li");
      li.dataset.id = p.id;
      li.innerHTML = `<span class="e">${c.emoji}</span>
        <div class="info"><div class="label">${c.label}</div><div class="date">${fmtDate(p.created_at)}</div></div>
        <button class="btn outline show">Show</button>
        <button class="btn danger remove">Remove</button>`;
      li.querySelector(".show").onclick = () => {
        map.setView([p.lat, p.lng], Math.max(map.getZoom(), 15));
        markers.get(p.id)?.openPopup();
        highlight(p.id);
        if (window.innerWidth < 820) window.scrollTo({ top: 0 });
      };
      li.querySelector(".remove").onclick = () => askRemove(p);
      ul.appendChild(li);
    });
  }

  function highlight(id) {
    document.querySelectorAll(".pin-list li").forEach((li) => li.classList.toggle("sel", li.dataset.id == id));
    document.querySelector(`.pin-list li[data-id="${id}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  $("filter").addEventListener("change", (e) => { filter = e.target.value; render(); });

  // ---------- Remove ----------
  function askRemove(p) {
    const c = CAT[p.category] || CAT.other;
    pendingRemove = p;
    $("confirmText").textContent = `${c.emoji} ${c.label}, added ${fmtDate(p.created_at)}. This can't be undone.`;
    $("confirm").showModal();
  }
  $("cancelRemove").addEventListener("click", () => $("confirm").close());
  $("doRemove").addEventListener("click", async () => {
    const p = pendingRemove;
    $("confirm").close();
    if (!p) return;
    try {
      await api(`api/admin/pins/${p.id}`, { method: "DELETE" });
      pins = pins.filter((x) => x.id !== p.id);
      map.closePopup();
      render();
      toast("Pin removed.");
    } catch (err) {
      if (err.message !== "unauthorized") toast(err.message, true);
      loadPins();
    }
  });

  // ---------- Toast ----------
  let t;
  function toast(msg, isError = false) {
    const el = $("toast");
    el.textContent = msg;
    el.classList.toggle("error", isError);
    el.classList.add("show");
    clearTimeout(t);
    t = setTimeout(() => el.classList.remove("show"), 2800);
  }

  if (password) {
    api("api/admin/login", { method: "POST" }).then(showPanel).catch(() => {});
  }
})();
