/* Where's God at Work? — map page */
(() => {
  "use strict";

  // ---- Settings you may want to change ----
  const CONFIG = {
    // Where the map starts when there are no pins yet: the church area.
    home: { lat: 42.351, lng: -83.475, zoom: 12 }, // Canton, MI (Joy Rd)
    // Most zoomed-in the map goes when it fits all the pins on load.
    fitMaxZoom: 13,
  };

  const CATEGORIES = window.CATEGORIES;
  const CAT = Object.fromEntries(CATEGORIES.map((c) => [c.key, c]));

  const $ = (id) => document.getElementById(id);
  const state = {
    pins: [],
    active: new Set(CATEGORIES.map((c) => c.key)),
    adding: false,
    pending: null, // { lat, lng }
    category: null,
    demo: false, // true when no server is available (static preview)
  };

  // ---------- Map ----------
  const map = L.map("map", { zoomControl: false, worldCopyJump: true, maxZoom: 19 })
    .setView([CONFIG.home.lat, CONFIG.home.lng], CONFIG.home.zoom);
  L.control.zoom({ position: "topright" }).addTo(map);
  if (!window.PREVIEW) L.tileLayer("https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png", {
    maxZoom: 19,
    subdomains: "abcd",
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>',
  }).addTo(map);

  const cluster = L.markerClusterGroup({
    showCoverageOnHover: false,
    maxClusterRadius: 45,
    iconCreateFunction: (c) =>
      L.divIcon({ html: `<div class="cluster">${c.getChildCount()}</div>`, className: "", iconSize: [44, 44] }),
  }).addTo(map);

  const pinIcon = (emoji, extra = "") =>
    L.divIcon({
      html: `<div class="pin ${extra}"><span>${emoji}</span></div>`,
      className: "",
      iconSize: [40, 40],
      iconAnchor: [20, 46],
      popupAnchor: [0, -44],
    });

  const fmtDate = (iso) => {
    const d = new Date(iso);
    return isNaN(d) ? "" : d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
  };

  function markerFor(pin, isNew = false) {
    const c = CAT[pin.category] || CAT.other;
    return L.marker([pin.lat, pin.lng], { icon: pinIcon(c.emoji, isNew ? "new" : ""), keyboard: true, title: c.label })
      .bindPopup(`<span class="popup-emoji">${c.emoji}</span><strong>${c.label}</strong><br><span class="popup-date">${fmtDate(pin.created_at)}</span>`);
  }

  function renderPins() {
    cluster.clearLayers();
    cluster.addLayers(state.pins.filter((p) => state.active.has(p.category)).map((p) => markerFor(p)));
    renderFilters();
  }

  // ---------- Filter chips ----------
  function renderFilters() {
    const counts = Object.fromEntries(CATEGORIES.map((c) => [c.key, 0]));
    state.pins.forEach((p) => { if (p.category in counts) counts[p.category]++; });
    const allOn = state.active.size === CATEGORIES.length;
    const nav = $("filters");
    nav.innerHTML = "";

    const total = document.createElement("button");
    total.className = "chip total";
    total.setAttribute("aria-pressed", "true");
    total.innerHTML = `📍 <span class="count">${state.pins.length}</span> ${allOn ? "pins" : "· show all"}`;
    total.onclick = () => { CATEGORIES.forEach((c) => state.active.add(c.key)); renderPins(); };
    nav.appendChild(total);

    CATEGORIES.forEach((c) => {
      const b = document.createElement("button");
      b.className = "chip";
      b.title = c.label;
      b.setAttribute("aria-label", `${c.label}: ${counts[c.key]}`);
      b.setAttribute("aria-pressed", String(state.active.has(c.key)));
      b.innerHTML = `${c.emoji} <span class="count">${counts[c.key]}</span>`;
      b.onclick = () => {
        // First tap on a chip while everything is showing = show only that category.
        if (allOn) { state.active = new Set([c.key]); }
        else if (state.active.has(c.key)) { state.active.delete(c.key); if (!state.active.size) CATEGORIES.forEach((x) => state.active.add(x.key)); }
        else { state.active.add(c.key); }
        renderPins();
      };
      nav.appendChild(b);
    });
  }

  // ---------- Data ----------
  const DEMO_KEY = "wgaw-demo-pins";
  const demoRead = () => { try { return JSON.parse(localStorage.getItem(DEMO_KEY) || "[]"); } catch { return []; } };
  const demoWrite = (all) => { try { localStorage.setItem(DEMO_KEY, JSON.stringify(all)); } catch {} };
  async function loadPins() {
    try {
      const r = await fetch("api/pins", { headers: { accept: "application/json" } });
      if (!r.ok || !(r.headers.get("content-type") || "").includes("json")) throw new Error(r.status);
      state.pins = (await r.json()).pins || [];
    } catch {
      if (!window.PREVIEW) {
        toast("Couldn't load pins right now. Please try again later.", true);
        renderPins();
        return;
      }
      state.demo = true;
      state.pins = demoRead();
      if (!state.pins.length && window.PREVIEW_PINS) { state.pins = window.PREVIEW_PINS; demoWrite(state.pins); }
      console.info("Pins API not available, running in preview mode (pins saved in this browser only).");
    }
    renderPins();
    if (state.pins.length) {
      const b = L.latLngBounds(state.pins.map((p) => [p.lat, p.lng]));
      map.fitBounds(b, { padding: [40, 40], maxZoom: CONFIG.fitMaxZoom });
    }
  }

  async function savePin(lat, lng, category) {
    if (state.demo) {
      const pin = { id: Date.now(), lat: +lat.toFixed(4), lng: +lng.toFixed(4), category, created_at: new Date().toISOString() };
      demoWrite([pin, ...demoRead()]);
      return pin;
    }
    const r = await fetch("api/pins", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ lat, lng, category }),
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(data.error || "Something went wrong. Please try again.");
    return data.pin;
  }

  // ---------- Add-a-pin flow ----------
  let pendingMarker = null;

  function openSheet() {
    state.adding = true;
    document.body.classList.add("adding");
    $("sheet").classList.add("open");
    $("sheet").setAttribute("aria-hidden", "false");
    map.closePopup();
  }

  function closeSheet() {
    state.adding = false;
    state.pending = null;
    state.category = null;
    document.body.classList.remove("adding");
    $("sheet").classList.remove("open");
    $("sheet").setAttribute("aria-hidden", "true");
    if (pendingMarker) { map.removeLayer(pendingMarker); pendingMarker = null; }
    $("searchInput").value = "";
    $("results").innerHTML = "";
    setHint(window.innerWidth < 820 ? "You can drag the pin to adjust it." : "Or click the map. You can drag the pin to adjust it.");
    document.body.classList.remove("picking");
    renderCats();
    updateSteps();
  }

  function setHint(text, ok = false) {
    const h = $("whereHint");
    h.textContent = text;
    h.classList.toggle("ok", ok);
  }

  // Keep the chosen spot visible above the bottom sheet on phones.
  function showSpot(lat, lng, zoom) {
    const z = Math.max(zoom ?? map.getZoom(), 15);
    map.setView([lat, lng], z, { animate: false });
    if (window.innerWidth < 820) map.panBy([0, $("sheet").offsetHeight / 2], { animate: false });
    else map.panBy([-200, 0], { animate: false });
  }

  function setPending(lat, lng, { center = true } = {}) {
    state.pending = { lat, lng };
    const emoji = state.category ? CAT[state.category].emoji : "📍";
    if (!pendingMarker) {
      pendingMarker = L.marker([lat, lng], { draggable: true, icon: pinIcon(emoji, "pending"), zIndexOffset: 1000 }).addTo(map);
      pendingMarker.on("dragend", () => {
        const p = pendingMarker.getLatLng();
        state.pending = { lat: p.lat, lng: p.lng };
      });
    } else {
      pendingMarker.setLatLng([lat, lng]);
    }
    if (center) showSpot(lat, lng);
    setHint("✓ Spot chosen. Drag the pin to fine-tune.", true);
    $("results").innerHTML = "";
    updateSteps();
  }

  function renderCats() {
    const wrap = $("cats");
    wrap.innerHTML = "";
    CATEGORIES.forEach((c) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "cat";
      b.setAttribute("role", "radio");
      b.setAttribute("aria-checked", String(state.category === c.key));
      b.innerHTML = `<span class="e" aria-hidden="true">${c.emoji}</span><span>${c.label}</span>`;
      b.onclick = () => {
        state.category = c.key;
        renderCats();
        if (pendingMarker) pendingMarker.setIcon(pinIcon(c.emoji, "pending"));
        updateSteps();
      };
      wrap.appendChild(b);
    });
  }

  function updateSteps() {
    $("stepWhere").classList.toggle("done", !!state.pending);
    $("stepWhat").classList.toggle("done", !!state.category);
    $("submitBtn").disabled = !(state.pending && state.category);
  }

  map.on("click", (e) => {
    if (!state.adding) return;
    const wasPicking = document.body.classList.contains("picking");
    document.body.classList.remove("picking");
    setPending(e.latlng.lat, e.latlng.lng, { center: wasPicking });
  });

  // Phones: hide the sheet so the whole map is tappable.
  $("pickBtn").addEventListener("click", () => document.body.classList.add("picking"));
  $("pickCancel").addEventListener("click", () => document.body.classList.remove("picking"));

  // Address search (OpenStreetMap Nominatim). The address goes only to the
  // geocoder from this browser; it is never sent to or stored by our server.
  $("searchForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const q = $("searchInput").value.trim();
    if (!q) return;
    $("searchInput").blur();
    setHint("Searching…");
    const b = map.getBounds();
    const url = new URL("https://nominatim.openstreetmap.org/search");
    url.search = new URLSearchParams({
      q, format: "jsonv2", limit: "5",
      viewbox: [b.getWest(), b.getNorth(), b.getEast(), b.getSouth()].join(","), // prefer places near the current view
    });
    try {
      const r = await fetch(url, { headers: { "accept-language": navigator.language || "en" } });
      const list = await r.json();
      const ul = $("results");
      ul.innerHTML = "";
      if (!list.length) { setHint("No matches. Try adding the city, or tap the map instead."); return; }
      if (list.length === 1) { setPending(+list[0].lat, +list[0].lon); return; }
      setHint("Pick the right one:");
      list.forEach((item) => {
        const li = document.createElement("li");
        const btn = document.createElement("button");
        btn.type = "button";
        btn.textContent = item.display_name;
        btn.onclick = () => setPending(+item.lat, +item.lon);
        li.appendChild(btn);
        ul.appendChild(li);
      });
    } catch {
      setHint("Search isn't working right now. Tap the map or use your location instead.");
    }
  });

  $("locateBtn").addEventListener("click", () => {
    if (!navigator.geolocation) { setHint("Your browser can't share location. Tap the map instead."); return; }
    setHint("Finding you…");
    navigator.geolocation.getCurrentPosition(
      (pos) => setPending(pos.coords.latitude, pos.coords.longitude),
      () => setHint("Couldn't get your location. Check location permission, or tap the map."),
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 }
    );
  });

  $("submitBtn").addEventListener("click", async () => {
    if (!state.pending || !state.category) return;
    const btn = $("submitBtn");
    btn.disabled = true;
    btn.textContent = "Dropping…";
    try {
      const pin = await savePin(state.pending.lat, state.pending.lng, state.category);
      state.pins.unshift(pin);
      state.active.add(pin.category);
      closeSheet();
      renderPins();
      // Briefly show the new pin with a drop animation.
      const m = markerFor(pin, true).addTo(map);
      setTimeout(() => map.removeLayer(m), 700);
      map.setView([pin.lat, pin.lng], Math.max(map.getZoom(), 14));
      toast(`${CAT[pin.category].emoji} Thanks for sharing! Your pin is on the map.`);
    } catch (err) {
      toast(err.message, true);
      updateSteps();
    } finally {
      btn.textContent = "Drop pin";
    }
  });

  $("addBtn").addEventListener("click", openSheet);
  $("closeSheet").addEventListener("click", closeSheet);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && state.adding) closeSheet(); });

  // ---------- About ----------
  $("legend").innerHTML = CATEGORIES.map((c) => `<li><span class="e">${c.emoji}</span>${c.label}</li>`).join("");
  $("infoBtn").addEventListener("click", () => $("about").showModal());

  // ---------- Toast ----------
  let toastTimer;
  function toast(msg, isError = false) {
    const t = $("toast");
    t.textContent = msg;
    t.classList.toggle("error", isError);
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), 3200);
  }

  renderCats();
  updateSteps();
  closeSheet();
  loadPins();
})();
