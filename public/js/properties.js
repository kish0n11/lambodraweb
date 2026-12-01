// Listing page: search, filters, sorting, pagination — all server-side.
(function () {
    "use strict";

    const form = document.getElementById("filterForm");
    const list = document.getElementById("propertyList");
    const count = document.getElementById("resultCount");
    const pager = document.getElementById("pagination");
    const statusButtons = document.getElementById("statusButtons");
    if (!form || !list) return;

    const LIMIT = 6;
    const state = { q: "", city: "", status: "", minPrice: "", maxPrice: "", sort: "newest", page: 1 };

    // ---- state <-> URL (so filtered views are shareable) ----
    function readUrl() {
        const params = new URLSearchParams(location.search);
        Object.keys(state).forEach((k) => { if (params.has(k)) state[k] = params.get(k); });
        state.page = Math.max(1, parseInt(state.page, 10) || 1);
    }
    function writeUrl() {
        const params = new URLSearchParams();
        Object.entries(state).forEach(([k, v]) => {
            if (v !== "" && !(k === "page" && v === 1) && !(k === "sort" && v === "newest")) params.set(k, v);
        });
        const qs = params.toString();
        history.replaceState(null, "", qs ? "?" + qs : location.pathname);
    }
    function syncControls() {
        Object.keys(state).forEach((k) => { if (form.elements[k]) form.elements[k].value = state[k]; });
        statusButtons.querySelectorAll("button[data-status]").forEach((b) =>
            b.classList.toggle("active", b.dataset.status === state.status));
    }

    // ---- API ----
    function buildQuery() {
        const params = new URLSearchParams({ page: state.page, limit: LIMIT, sort: state.sort });
        ["q", "city", "status"].forEach((k) => state[k] && params.set(k, state[k]));
        // UI works in lakhs; API works in rupees
        if (state.minPrice !== "") params.set("minPrice", Math.round(Number(state.minPrice) * 1e5));
        if (state.maxPrice !== "") params.set("maxPrice", Math.round(Number(state.maxPrice) * 1e5));
        return params.toString();
    }

    let requestId = 0; // ignore out-of-order responses
    async function load() {
        const mine = ++requestId;
        list.innerHTML = '<p class="state-msg">Loading properties…</p>';
        try {
            const { data, meta } = await L.api("/api/properties?" + buildQuery());
            if (mine !== requestId) return;
            count.textContent = meta.total
                ? `Showing ${data.length} of ${meta.total} ${meta.total === 1 ? "property" : "properties"}`
                : "";
            list.innerHTML = data.length
                ? data.map(L.propertyCard).join("")
                : '<p class="state-msg">No properties match your filters. Try widening your search.</p>';
            renderPager(meta);
        } catch (err) {
            if (mine !== requestId) return;
            count.textContent = "";
            pager.innerHTML = "";
            list.innerHTML = '<p class="state-msg error">Could not load properties. Please try again.</p>';
        }
    }

    function renderPager(meta) {
        if (meta.totalPages <= 1) { pager.innerHTML = ""; return; }
        let html = `<button type="button" data-page="${meta.page - 1}" ${meta.page === 1 ? "disabled" : ""}>← Prev</button>`;
        for (let i = 1; i <= meta.totalPages; i++) {
            html += `<button type="button" data-page="${i}" class="${i === meta.page ? "active" : ""}" ${i === meta.page ? 'aria-current="page"' : ""}>${i}</button>`;
        }
        html += `<button type="button" data-page="${meta.page + 1}" ${meta.page === meta.totalPages ? "disabled" : ""}>Next →</button>`;
        pager.innerHTML = html;
    }

    function refresh(resetPage) {
        if (resetPage) state.page = 1;
        writeUrl();
        syncControls();
        load();
    }

    // ---- events ----
    let timer;
    form.addEventListener("input", (event) => {
        const el = event.target;
        if (!(el.name in state)) return;
        state[el.name] = el.value.trim();
        clearTimeout(timer);                       // debounce typing
        timer = setTimeout(() => refresh(true), el.type === "search" || el.type === "number" ? 350 : 0);
    });
    form.addEventListener("submit", (e) => e.preventDefault());

    statusButtons.addEventListener("click", (event) => {
        const btn = event.target.closest("button");
        if (!btn) return;
        if (btn.id === "resetFilters") {
            Object.assign(state, { q: "", city: "", status: "", minPrice: "", maxPrice: "", sort: "newest", page: 1 });
            return refresh(false);
        }
        state.status = btn.dataset.status;
        refresh(true);
    });

    pager.addEventListener("click", (event) => {
        const btn = event.target.closest("button[data-page]");
        if (!btn || btn.disabled) return;
        state.page = Number(btn.dataset.page);
        refresh(false);
        document.querySelector(".filter-bar").scrollIntoView({ behavior: "smooth" });
    });

    // ---- init ----
    (async function init() {
        readUrl();
        try {
            const { data } = await L.api("/api/properties/cities");
            const select = form.elements.city;
            data.forEach((city) => select.add(new Option(city, city)));
        } catch (_) { /* filter still works without the city list */ }
        syncControls();
        load();
    })();
})();
