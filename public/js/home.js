// Home page: load featured properties from the API.
(async function () {
    "use strict";
    const grid = document.getElementById("featuredGrid");
    if (!grid) return;
    try {
        const { data } = await L.api("/api/properties?featured=1&limit=2&sort=newest");
        grid.innerHTML = data.length
            ? data.map(L.featuredCard).join("")
            : '<p class="state-msg">New properties are coming soon.</p>';
    } catch (err) {
        grid.innerHTML = '<p class="state-msg error">Could not load properties right now. Please try again later.</p>';
    }
})();
