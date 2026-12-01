// Admin dashboard. JWT is kept in sessionStorage (cleared when the tab closes).
(function () {
    "use strict";
    const $ = (id) => document.getElementById(id);
    const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    const inr = (n) => "₹" + Number(n).toLocaleString("en-IN");
    const TOKEN_KEY = "lambodra_admin_token";

    async function api(url, { method = "GET", body } = {}) {
        const headers = { "Content-Type": "application/json" };
        const token = sessionStorage.getItem(TOKEN_KEY);
        if (token) headers.Authorization = "Bearer " + token;
        const res = await fetch(url, { method, headers, body: body ? JSON.stringify(body) : undefined });
        let payload = null;
        try { payload = await res.json(); } catch (_) {}
        if (res.status === 401 && url !== "/api/auth/login") { logout(); throw new Error("Session expired. Please sign in again."); }
        if (!res.ok) {
            const err = new Error((payload && payload.error) || "Request failed");
            err.details = payload && payload.details;
            throw err;
        }
        return payload;
    }

    // ---------- auth ----------
    function showDash(show) {
        $("loginView").hidden = show;
        $("dashView").hidden = !show;
        if (show) { loadProperties(); loadEnquiries(); }
    }
    function logout() { sessionStorage.removeItem(TOKEN_KEY); showDash(false); }

    $("loginForm").addEventListener("submit", async (e) => {
        e.preventDefault();
        const msg = $("loginMsg");
        msg.textContent = ""; msg.className = "form-msg";
        const f = e.target;
        try {
            const { token } = await api("/api/auth/login", { method: "POST", body: { email: f.email.value.trim(), password: f.password.value } });
            sessionStorage.setItem(TOKEN_KEY, token);
            f.reset();
            showDash(true);
        } catch (err) { msg.textContent = err.message; msg.classList.add("error"); }
    });
    $("logoutBtn").addEventListener("click", logout);

    // ---------- tabs ----------
    document.querySelectorAll(".dash-tabs button").forEach((btn) => btn.addEventListener("click", () => {
        document.querySelectorAll(".dash-tabs button").forEach((b) => b.classList.toggle("active", b === btn));
        $("tab-properties").hidden = btn.dataset.tab !== "properties";
        $("tab-enquiries").hidden = btn.dataset.tab !== "enquiries";
    }));

    // ---------- properties ----------
    let properties = [];
    async function loadProperties() {
        try {
            const { data } = await api("/api/properties?limit=100&sort=newest");
            properties = data;
            $("propertyRows").innerHTML = data.length ? data.map((p) => `
                <tr>
                    <td><strong>${esc(p.title)}</strong><br><small>${esc(p.location)}</small></td>
                    <td>${esc(p.city)}</td><td>${inr(p.price_inr)}</td><td>${Number(p.area_sqft).toLocaleString("en-IN")}</td>
                    <td>${esc(p.status)}</td><td>${p.is_featured ? "Yes" : "—"}</td>
                    <td class="actions">
                        <button class="mini" data-edit="${p.id}">Edit</button>
                        <button class="mini danger" data-del="${p.id}">Delete</button>
                    </td>
                </tr>`).join("") : '<tr><td colspan="7">No properties yet. Click “Add property”.</td></tr>';
        } catch (err) { $("propertyRows").innerHTML = `<tr><td colspan="7" class="error">${esc(err.message)}</td></tr>`; }
    }

    const dialog = $("propertyDialog"), pform = $("propertyForm");
    function openForm(p) {
        pform.reset();
        $("propertyMsg").textContent = ""; $("propertyMsg").className = "form-msg span2";
        $("propertyDialogTitle").textContent = p ? "Edit property" : "Add property";
        if (p) {
            ["id", "title", "location", "city", "price_inr", "area_sqft", "facing", "status", "image_url", "latitude", "longitude", "description"]
                .forEach((k) => { pform.elements[k].value = p[k] ?? ""; });
            pform.elements.is_featured.checked = !!p.is_featured;
        }
        dialog.showModal();
    }
    $("addProperty").addEventListener("click", () => openForm(null));
    dialog.addEventListener("click", (e) => { if (e.target === dialog) dialog.close(); });

    $("propertyRows").addEventListener("click", async (e) => {
        const edit = e.target.closest("[data-edit]"), del = e.target.closest("[data-del]");
        if (edit) openForm(properties.find((p) => p.id === Number(edit.dataset.edit)));
        if (del && confirm("Delete this property? Related enquiries will be kept.")) {
            try { await api("/api/properties/" + del.dataset.del, { method: "DELETE" }); loadProperties(); }
            catch (err) { alert(err.message); }
        }
    });

    pform.addEventListener("submit", async (e) => {
        e.preventDefault();
        const f = pform.elements, msg = $("propertyMsg");
        const num = (v) => (v === "" ? null : Number(v));
        const body = {
            title: f.title.value.trim(), location: f.location.value.trim(), city: f.city.value.trim(),
            price_inr: num(f.price_inr.value), area_sqft: num(f.area_sqft.value),
            facing: f.facing.value.trim() || null, status: f.status.value,
            image_url: f.image_url.value.trim() || null, description: f.description.value.trim() || null,
            latitude: num(f.latitude.value), longitude: num(f.longitude.value), is_featured: f.is_featured.checked
        };
        const id = f.id.value;
        try {
            await api(id ? "/api/properties/" + id : "/api/properties", { method: id ? "PUT" : "POST", body });
            dialog.close();
            loadProperties();
        } catch (err) {
            msg.className = "form-msg span2 error";
            msg.textContent = err.details ? err.details.join(" ") : err.message;
        }
    });

    // ---------- enquiries ----------
    let enquiryPage = 1;
    async function loadEnquiries() {
        const status = $("enquiryFilter").value;
        try {
            const { data, meta, newCount } = await api(`/api/enquiries?page=${enquiryPage}&limit=15${status ? "&status=" + status : ""}`);
            $("newCount").hidden = !newCount; $("newCount").textContent = newCount;
            $("enquiryRows").innerHTML = data.length ? data.map((q) => `
                <tr>
                    <td>${new Date(q.created_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</td>
                    <td>${esc(q.name)}</td>
                    <td><a href="tel:${esc(q.phone)}">${esc(q.phone)}</a></td>
                    <td>${esc(q.property_title || "General enquiry")}</td>
                    <td class="msg-cell">${esc(q.message || "—")}</td>
                    <td><select data-status="${q.id}">${["new", "contacted", "closed"].map((s) => `<option ${s === q.status ? "selected" : ""}>${s}</option>`).join("")}</select></td>
                    <td class="actions"><button class="mini danger" data-delq="${q.id}">Delete</button></td>
                </tr>`).join("") : '<tr><td colspan="7">No enquiries found.</td></tr>';
            $("enquiryPager").innerHTML = meta.totalPages > 1
                ? `<button ${meta.page === 1 ? "disabled" : ""} data-p="${meta.page - 1}">← Prev</button><span class="page-info">Page ${meta.page} of ${meta.totalPages}</span><button ${meta.page === meta.totalPages ? "disabled" : ""} data-p="${meta.page + 1}">Next →</button>`
                : "";
        } catch (err) { $("enquiryRows").innerHTML = `<tr><td colspan="7" class="error">${esc(err.message)}</td></tr>`; }
    }
    $("enquiryFilter").addEventListener("change", () => { enquiryPage = 1; loadEnquiries(); });
    $("enquiryPager").addEventListener("click", (e) => { const b = e.target.closest("[data-p]"); if (b && !b.disabled) { enquiryPage = Number(b.dataset.p); loadEnquiries(); } });
    $("enquiryRows").addEventListener("change", async (e) => {
        const sel = e.target.closest("[data-status]");
        if (!sel) return;
        try { await api("/api/enquiries/" + sel.dataset.status, { method: "PATCH", body: { status: sel.value } }); loadEnquiries(); }
        catch (err) { alert(err.message); }
    });
    $("enquiryRows").addEventListener("click", async (e) => {
        const b = e.target.closest("[data-delq]");
        if (b && confirm("Delete this enquiry?")) {
            try { await api("/api/enquiries/" + b.dataset.delq, { method: "DELETE" }); loadEnquiries(); }
            catch (err) { alert(err.message); }
        }
    });

    showDash(!!sessionStorage.getItem(TOKEN_KEY));
})();
