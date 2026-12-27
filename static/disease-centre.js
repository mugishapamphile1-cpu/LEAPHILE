/* LEAPHILE Disease Centre: searchable profiles stored in the database. */
(() => {
  const { $, esc, api, icon, list, openModal, cropByKey, fail } = LP;
  const KIND = { healthy: "Healthy", disease: "Disease", pest: "Pest damage", nutrient: "Nutrient problem" };
  let request = 0, timer;

  const cropName = key => cropByKey(key)?.name || key;
  const tag = p => `<span class="badge ${p.category === "healthy" ? "healthy" : "problem"}">${KIND[p.category] || esc(p.category)}</span>`;

  async function show() {
    const mine = ++request;
    const query = new URLSearchParams({ crop: $("#d-crop").value, search: $("#d-search").value });
    const profiles = await api(`/api/profiles?${query}`);
    if (mine !== request) return;
    $("#d-list").innerHTML = profiles.map(p => `<button class="profile" data-profile="${p.id}">
      <span class="profile-top">${icon("leaf")}<small>${esc(cropName(p.crop))}</small></span>
      <b>${esc(p.name)}</b><i>${esc(p.scientific_name)}</i><span>${esc(p.summary)}</span>${tag(p)}</button>`).join("")
      || `<p class="empty">No profiles match. Profiles exist for crops with trained models.</p>`;
  }

  async function open(id) {
    const p = (await api("/api/profiles")).find(item => item.id === id);
    if (!p) throw new Error("Profile not found.");
    openModal(`<small>${esc(cropName(p.crop))}</small><h2>${esc(p.name)}</h2>
      ${p.scientific_name ? `<p><i>${esc(p.scientific_name)}</i></p>` : ""}${tag(p)}<p>${esc(p.summary)}</p>
      <h3>Symptoms</h3>${list(p.symptoms)}<h3>Cause</h3><p>${esc(p.causes)}</p>
      <h3>Transmission</h3>${Array.isArray(p.transmission) ? list(p.transmission) : `<p>${esc(p.transmission)}</p>`}
      <h3>Prevention</h3>${list(p.prevention)}<h3>Management</h3>${list(p.management)}
      <h3>Sources</h3><ul>${p.sources.map(s => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a></li>`).join("")}</ul>
      <p class="notice">General guidance. Confirm the problem and any chemical use with your local agricultural extension officer.</p>`);
  }

  function init() {
    $("#d-search").oninput = () => { clearTimeout(timer); timer = setTimeout(() => show().catch(fail), 250); };
    $("#d-crop").onchange = () => show().catch(fail);
  }

  LP.diseases = { init, show, open };
})();
