// Detail page: /property.html?id=3
(async function () {
    "use strict";
    const box = document.getElementById("detail");
    if (!box) return;

    const id = Number(new URLSearchParams(location.search).get("id"));
    if (!Number.isInteger(id) || id < 1) {
        box.innerHTML = '<p class="state-msg error">Property not found. <a href="properties.html">Browse all properties</a></p>';
        return;
    }

    function mapHtml(p) {
        const lat = Number(p.latitude), lng = Number(p.longitude);
        if (p.latitude !== null && p.longitude !== null && Number.isFinite(lat) && Number.isFinite(lng)) {
            const d = 0.012;
            const bbox = [lng - d, lat - d * 0.7, lng + d, lat + d * 0.7].map((n) => n.toFixed(5)).join("%2C");
            return `<iframe class="detail-map" title="Map of ${L.escape(p.title)}" loading="lazy"
                src="https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&amp;layer=mapnik&amp;marker=${lat.toFixed(5)}%2C${lng.toFixed(5)}"></iframe>`;
        }
        const q = encodeURIComponent(p.location);
        return `<a class="btn-outline" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&amp;query=${q}">View ${L.escape(p.location)} on Google Maps →</a>`;
    }

    try {
        const { data: p } = await L.api("/api/properties/" + id);
        document.title = p.title + " | Lambodra";
        document.getElementById("crumb").textContent = p.title;
        const third = L.thirdStat(p);
        const badge = L.badge(p.status);
        const wa = "https://wa.me/919279750060?text=" +
            encodeURIComponent("Hello Lambodra, I am interested in " + p.title + ". Please share more details.");

        box.innerHTML = `
        <div class="detail-grid">
            <div>
                <div class="detail-image">
                    <img src="${L.imageSrc(p.image_url)}" alt="${L.escape(p.title)}">
                    ${badge ? `<span class="badge">${badge}</span>` : ""}
                </div>
                <p class="property-location">${L.escape(p.location)}</p>
                <h2 class="detail-title">${L.escape(p.title)}</h2>
                <div class="property-info detail-stats">
                    <div><strong>${L.formatPrice(p.price_inr)}</strong><span>Price</span></div>
                    <div><strong>${L.formatArea(p.area_sqft)}</strong><span>Sq.ft</span></div>
                    <div><strong>${L.escape(third.value)}</strong><span>${third.label}</span></div>
                    <div><strong>₹${L.formatArea(Math.round(p.price_inr / p.area_sqft))}</strong><span>Per sq.ft</span></div>
                </div>
                <p class="detail-desc">${L.escape(p.description || "Contact us for complete details about this property.")}</p>
                <h3 class="detail-sub">Location</h3>
                ${mapHtml(p)}
            </div>

            <aside class="detail-side">
                <h3>Interested in this property?</h3>
                <form class="enquiry-form" id="detailForm" novalidate>
                    <input type="hidden" name="property_id" value="${p.id}">
                    <label class="field"><span>Your name</span><input name="name" required minlength="2" maxlength="100" autocomplete="name"></label>
                    <label class="field"><span>Phone</span><input name="phone" type="tel" required maxlength="20" autocomplete="tel" placeholder="+91 98765 43210"></label>
                    <label class="field"><span>Message (optional)</span><textarea name="message" rows="3" maxlength="1000"></textarea></label>
                    <input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
                    <p class="form-msg" role="status"></p>
                    <button class="btn-primary" type="submit">Request a call back</button>
                </form>
                <a class="whatsapp-btn full" target="_blank" rel="noopener" href="${wa}">Chat on WhatsApp</a>
            </aside>
        </div>`;
        L.bindEnquiryForm(document.getElementById("detailForm"));
    } catch (err) {
        box.innerHTML = err.status === 404
            ? '<p class="state-msg error">This property is no longer available. <a href="properties.html">Browse all properties</a></p>'
            : '<p class="state-msg error">Could not load this property. Please try again.</p>';
    }
})();
