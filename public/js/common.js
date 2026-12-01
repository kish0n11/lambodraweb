// Shared helpers used by every public page.
(function () {
    "use strict";

    // ---------- helpers exposed on window.L ----------
    const L = {};

    L.escape = (value) =>
        String(value ?? "").replace(/[&<>"']/g, (c) => ({
            "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
        }[c]));

    // 22000000 -> "₹2.2 Cr", 4500000 -> "₹45 Lakh"
    L.formatPrice = (inr) => {
        const n = Number(inr);
        if (!Number.isFinite(n)) return "—";
        const trim = (x) => String(Number(x.toFixed(2)));
        if (n >= 1e7) return "₹" + trim(n / 1e7) + " Cr";
        if (n >= 1e5) return "₹" + trim(n / 1e5) + " Lakh";
        return "₹" + n.toLocaleString("en-IN");
    };

    L.formatArea = (sqft) => Number(sqft).toLocaleString("en-IN");

    L.api = async (url, options = {}) => {
        const res = await fetch(url, {
            ...options,
            headers: { "Content-Type": "application/json", ...(options.headers || {}) },
            body: options.body ? JSON.stringify(options.body) : undefined
        });
        let payload = null;
        try { payload = await res.json(); } catch (_) { /* empty body */ }
        if (!res.ok) {
            const err = new Error((payload && payload.error) || "Something went wrong");
            err.status = res.status;
            err.details = payload && payload.details;
            throw err;
        }
        return payload;
    };

    L.imageSrc = (url) => L.escape(url || "images/logo.png");

    // third stat on a card: facing if known, otherwise a generic label
    L.thirdStat = (p) =>
        p.facing ? { value: p.facing, label: "Facing" } : { value: "Ready", label: "Investment" };

    L.badge = (status) => (status && status !== "standard" ? status.toUpperCase() : "");

    // Card used on the listing page
    L.propertyCard = (p) => {
        const third = L.thirdStat(p);
        const badge = L.badge(p.status);
        return `
        <article class="property-card">
            <div class="property-image">
                <a href="property.html?id=${p.id}" aria-label="View ${L.escape(p.title)}">
                    <img src="${L.imageSrc(p.image_url)}" alt="${L.escape(p.title)}" loading="lazy">
                </a>
                ${badge ? `<span class="badge">${badge}</span>` : ""}
            </div>
            <div class="property-content">
                <div>
                    <p class="property-location">${L.escape(p.location)}</p>
                    <h3>${L.escape(p.title)}</h3>
                    <p class="property-description">${L.escape(p.description || "")}</p>
                    <div class="property-info">
                        <div><strong>${L.formatPrice(p.price_inr)}</strong><span>Price</span></div>
                        <div><strong>${L.formatArea(p.area_sqft)}</strong><span>Sq.ft</span></div>
                        <div><strong>${L.escape(third.value)}</strong><span>${third.label}</span></div>
                    </div>
                </div>
                <div class="property-footer">
                    <a class="link-details" href="property.html?id=${p.id}">View details →</a>
                    <button type="button" class="btn-primary" data-enquire="${p.id}" data-title="${L.escape(p.title)}">
                        Enquire Now →
                    </button>
                </div>
            </div>
        </article>`;
    };

    // Card used on the home page (existing .featured-card styles)
    L.featuredCard = (p) => {
        const third = L.thirdStat(p);
        const badge = L.badge(p.status);
        return `
        <article class="featured-card">
            <div class="featured-image">
                <img src="${L.imageSrc(p.image_url)}" alt="${L.escape(p.title)}" loading="lazy">
                ${badge ? `<span class="featured-badge">${badge}</span>` : ""}
            </div>
            <div class="featured-content">
                <p class="location">${L.escape(p.location)}</p>
                <h3>${L.escape(p.title)}</h3>
                <div class="featured-details">
                    <span><strong>${L.formatPrice(p.price_inr)}</strong> Price</span>
                    <span><strong>${L.formatArea(p.area_sqft)}</strong> Sq.ft</span>
                    <span><strong>${L.escape(third.value)}</strong> ${third.label}</span>
                </div>
                <a href="property.html?id=${p.id}" class="card-link">View Property →</a>
            </div>
        </article>`;
    };

    // ---------- enquiry dialog + form (listing & detail pages) ----------
    L.bindEnquiryForm = (form) => {
        if (!form) return;
        const msg = form.querySelector(".form-msg");
        const submit = form.querySelector("button[type=submit]");

        form.addEventListener("submit", async (event) => {
            event.preventDefault();
            const data = Object.fromEntries(new FormData(form).entries());
            const name = (data.name || "").trim();
            const phone = (data.phone || "").trim();

            msg.className = "form-msg";
            if (name.length < 2) { msg.textContent = "Please enter your name."; msg.classList.add("error"); return; }
            if (!/^\+?[0-9\s-]{8,15}$/.test(phone)) { msg.textContent = "Please enter a valid phone number."; msg.classList.add("error"); return; }

            submit.disabled = true;
            msg.textContent = "Sending…";
            try {
                await L.api("/api/enquiries", {
                    method: "POST",
                    body: {
                        name, phone,
                        message: (data.message || "").trim(),
                        property_id: data.property_id ? Number(data.property_id) : null,
                        website: data.website || ""
                    }
                });
                msg.textContent = "Thank you! Our team will contact you shortly.";
                msg.classList.add("success");
                form.reset();
            } catch (err) {
                msg.textContent = err.message;
                msg.classList.add("error");
            } finally {
                submit.disabled = false;
            }
        });
    };

    L.initEnquiryDialog = () => {
        const dialog = document.getElementById("enquiryDialog");
        const form = document.getElementById("enquiryForm");
        if (!dialog || !form) return;
        L.bindEnquiryForm(form);

        // event delegation: works for cards rendered later
        document.addEventListener("click", (event) => {
            const btn = event.target.closest("[data-enquire]");
            if (!btn) return;
            form.reset();
            form.querySelector("[name=property_id]").value = btn.dataset.enquire;
            document.getElementById("enquiryPropertyName").textContent = btn.dataset.title || "this property";
            const msg = document.getElementById("enquiryMsg");
            msg.textContent = ""; msg.className = "form-msg";
            dialog.showModal();
        });
        // click on backdrop closes
        dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); });
    };

    // ---------- mobile menu ----------
    function initMenu() {
        const nav = document.getElementById("mainNav");
        const button = document.getElementById("menuToggle");
        if (!nav || !button) return;

        const setOpen = (open) => {
            nav.classList.toggle("show", open);
            button.setAttribute("aria-expanded", String(open));
            button.setAttribute("aria-label", open ? "Close menu" : "Open menu");
        };

        button.addEventListener("click", () => setOpen(!nav.classList.contains("show")));
        nav.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => setOpen(false)));
        document.addEventListener("click", (e) => {
            if (window.innerWidth <= 768 && !nav.contains(e.target) && !button.contains(e.target)) setOpen(false);
        });
        window.addEventListener("resize", () => { if (window.innerWidth > 768) setOpen(false); });
    }

    // ---------- smooth scroll for in-page anchors ----------
    function initSmoothScroll() {
        document.querySelectorAll('a[href^="#"]').forEach((link) => {
            link.addEventListener("click", (event) => {
                const id = link.getAttribute("href");
                if (!id || id === "#") return;
                const target = document.querySelector(id);
                if (target) { event.preventDefault(); target.scrollIntoView({ behavior: "smooth", block: "start" }); }
            });
        });
    }

    window.L = L;
    document.addEventListener("DOMContentLoaded", () => {
        initMenu();
        initSmoothScroll();
        L.initEnquiryDialog();
        L.bindEnquiryForm(document.getElementById("contactForm"));
    });
})();
