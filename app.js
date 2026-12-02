(function () {
  "use strict";
  const C = window.SADRA_CONFIG, I = window.SADRA_I18N, GH = window.GH;
  const $ = (s, r) => (r || document).querySelector(s);
  const app = $("#app");

  /* storage that never throws (private mode, blocked cookies) */
  const mk = (n) => {
    try { const s = window[n]; s.getItem("x"); return s; }
    catch (e) { const m = {}; return { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: (k) => { delete m[k]; } }; }
  };
  const LS = mk("localStorage"), SS = mk("sessionStorage");

  const state = {
    lang: LS.getItem("sf_lang") || C.defaultLang || "fa",
    theme: document.documentElement.dataset.theme || "light",
    files: null, loadFailed: false, q: "", cat: "all", sort: LS.getItem("sf_sort") || "new",
    gh: null, info: null, admin: []
  };

  /* ---------- helpers ---------- */
  const t = (k, p) => {
    let s = (I[state.lang] && I[state.lang][k]) || I.en[k] || k;
    if (p) Object.keys(p).forEach((x) => (s = s.split("{" + x + "}").join(p[x])));
    return s;
  };
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const locale = () => (state.lang === "fa" ? "fa-IR" : "en-US");
  const num = (n) => new Intl.NumberFormat(locale()).format(n);
  const fmtSize = (b) => {
    const u = state.lang === "fa" ? ["بایت", "کیلوبایت", "مگابایت", "گیگابایت"] : ["B", "KB", "MB", "GB"];
    let i = 0, v = b || 0;
    while (v >= 1024 && i < 3) { v /= 1024; i++; }
    return new Intl.NumberFormat(locale(), { maximumFractionDigits: i ? 1 : 0 }).format(v) + " " + u[i];
  };
  const fmtDate = (iso) => {
    try { return new Intl.DateTimeFormat(state.lang === "fa" ? "fa-IR-u-ca-persian" : "en-GB", { dateStyle: "medium" }).format(new Date(iso)); }
    catch (e) { return iso || ""; }
  };
  /* bilingual fields: titleFa / titleEn, descFa / descEn, catFa / catEn, with fallback to the other language */
  const loc = (f, k) => {
    const a = state.lang === "fa" ? "Fa" : "En", b = a === "Fa" ? "En" : "Fa";
    return String(f[k + a] || f[k + b] || "").trim();
  };
  const titleOf = (f) => loc(f, "title") || f.name;
  const kind = (ext) => {
    ext = (ext || "").toLowerCase();
    if (/^(zip|rar|7z|tar|gz|tgz|bz2|xz|iso|apk|exe|msi|dmg|deb|rpm)$/.test(ext)) return "archive";
    if (/^(pdf|docx?|xlsx?|pptx?|txt|md|epub|csv|rtf|odt)$/.test(ext)) return "doc";
    if (/^(mp3|wav|flac|ogg|m4a|mp4|mkv|mov|avi|webm|png|jpe?g|gif|webp|svg)$/.test(ext)) return "media";
    if (/^(js|ts|py|java|c|cpp|h|cs|go|rs|php|html|css|json|xml|sh|sql|ya?ml)$/.test(ext)) return "code";
    return "other";
  };
  const toast = (msg) => {
    const el = document.createElement("div");
    el.className = "toast"; el.textContent = msg;
    $("#toasts").appendChild(el);
    setTimeout(() => el.remove(), 2600);
  };
  const copy = async (text, okMsg) => {
    try { await navigator.clipboard.writeText(text); }
    catch (e) {
      const ta = document.createElement("textarea"); ta.value = text; document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); } catch (_) {} ta.remove();
    }
    toast(okMsg);
  };
  const absUrl = (p) => new URL(p, location.href.split("#")[0]).href;
  const safeName = (n) => {
    const dot = n.lastIndexOf(".");
    const ext = dot > 0 ? n.slice(dot + 1).toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 10) : "";
    const base = (dot > 0 ? n.slice(0, dot) : n).normalize("NFKD").replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "file";
    return ext ? base + "." + ext : base;
  };
  const extOf = (n) => { const d = n.lastIndexOf("."); return d > 0 ? n.slice(d + 1).toLowerCase().slice(0, 10) : ""; };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const byNew = (a, b) => (b.added || "").localeCompare(a.added || "");

  const icon = {
    search: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>',
    dl: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11M7 11l5 5 5-5M5 20h14"/></svg>',
    link: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>',
    hash: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 9h15M4 15h15M10 3L8 21M16 3l-2 18"/></svg>',
    box: '<svg viewBox="0 0 48 48" width="56" height="56" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"><path d="M6 14l18-8 18 8v20L24 42 6 34z"/><path d="M6 14l18 8 18-8M24 22v20"/></svg>'
  };

  /* ---------- chrome (lang / theme) ---------- */
  function applyChrome() {
    const d = document.documentElement;
    d.lang = state.lang; d.dir = state.lang === "fa" ? "rtl" : "ltr"; d.dataset.theme = state.theme;
    $("#langBtn").textContent = t("langName");
    $("#brandName").textContent = t("brand");
    const yr = new Intl.DateTimeFormat(locale(), { year: "numeric" }).format(new Date());
    $("#footText").innerHTML = "© " + esc(yr) + " · " + esc(t("foot")).replace("GitHub Pages", "<bdi>GitHub Pages</bdi>");
    document.title = state.lang === "fa" ? "صدرا فایلز · Sadra Files" : "Sadra Files · صدرا فایلز";
    document.querySelectorAll("[data-i18n]").forEach((el) => (el.textContent = t(el.dataset.i18n)));
  }
  $("#langBtn").addEventListener("click", () => {
    state.lang = state.lang === "fa" ? "en" : "fa";
    LS.setItem("sf_lang", state.lang);
    applyChrome(); route();
  });
  $("#themeBtn").addEventListener("click", () => {
    state.theme = state.theme === "dark" ? "light" : "dark";
    LS.setItem("sf_theme", state.theme);
    applyChrome();
  });
  $("#skipLink").addEventListener("click", (e) => { e.preventDefault(); app.focus(); });
  document.addEventListener("keydown", (e) => {
    const q = $("#q");
    if (e.key === "/" && q && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) { e.preventDefault(); q.focus(); }
  });

  /* ---------- public view ---------- */
  async function loadFiles() {
    try {
      const early = window.__manifest; window.__manifest = null;
      const r = await (early || fetch(C.manifestPath, { cache: "no-cache" }));
      if (!r.ok) throw new Error(r.status);
      const d = await r.json();
      state.files = (d.files || []).slice().sort(byNew);
      state.loadFailed = false;
    } catch (e) { state.files = []; state.loadFailed = true; }
  }

  function renderHome() {
    app.innerHTML = `
      <section class="hero">
        <h1>${esc(t("brand"))}</h1>
        <p>${esc(t("tagline"))}</p>
        <div class="stats" id="stats"></div>
        <div class="search">${icon.search}<input id="q" type="search" autocomplete="off" placeholder="${esc(t("searchPh"))}" value="${esc(state.q)}" aria-label="${esc(t("searchPh"))}"></div>
      </section>
      <div class="bar"><div class="cats" id="cats"></div>
        <label class="sort">${esc(t("sortLabel"))}
          <select id="sort">${["new", "old", "name", "size"].map((k) => `<option value="${k}"${state.sort === k ? " selected" : ""}>${esc(t("sort" + k[0].toUpperCase() + k.slice(1)))}</option>`).join("")}</select>
        </label></div>
      <ul class="files" id="list"></ul>`;
    $("#q").addEventListener("input", (e) => { state.q = e.target.value; paintList(); });
    $("#sort").addEventListener("change", (e) => { state.sort = e.target.value; LS.setItem("sf_sort", state.sort); paintList(); });
    if (state.files === null) {
      $("#list").innerHTML = '<li class="skeleton"></li><li class="skeleton"></li><li class="skeleton"></li>';
      loadFiles().then(() => { if (!location.hash.startsWith("#/admin")) paintList(); });
    } else paintList();
  }

  function paintList() {
    const list = $("#list"); if (!list) return;
    const all = state.files || [];
    const total = all.reduce((s, f) => s + (f.size || 0), 0);
    $("#stats").innerHTML = all.length ? `<span class="stat">${esc(t("statFiles", { n: num(all.length) }))}</span><span class="stat">${esc(t("statSize", { s: fmtSize(total) }))}</span>` : "";
    $("#sort").parentElement.style.visibility = all.length > 1 ? "visible" : "hidden";

    const cats = Array.from(new Set(all.map((f) => loc(f, "cat")).filter(Boolean))).sort((a, b) => a.localeCompare(b, state.lang));
    if (state.cat !== "all" && !cats.includes(state.cat)) state.cat = "all";
    $("#cats").innerHTML = cats.length ? [["all", t("all")]].concat(cats.map((c) => [c, c])).map(
      ([v, l]) => `<button type="button" class="cat" data-c="${esc(v)}" aria-pressed="${state.cat === v}">${esc(l)}</button>`).join("") : "";
    $("#cats").querySelectorAll(".cat").forEach((b) => b.addEventListener("click", () => { state.cat = b.dataset.c; paintList(); }));

    const q = state.q.trim().toLowerCase();
    const cmp = { new: byNew, old: (a, b) => -byNew(a, b), name: (a, b) => titleOf(a).localeCompare(titleOf(b), state.lang), size: (a, b) => (b.size || 0) - (a.size || 0) }[state.sort] || byNew;
    const shown = all.filter((f) =>
      (state.cat === "all" || loc(f, "cat") === state.cat) &&
      (!q || [f.titleFa, f.titleEn, f.descFa, f.descEn, f.catFa, f.catEn, f.name, f.ext].join(" ").toLowerCase().includes(q))).sort(cmp);

    if (state.loadFailed) { list.innerHTML = `<li class="empty"><h2>${esc(t("loadError"))}</h2></li>`; return; }
    if (!all.length) { list.innerHTML = `<li class="empty">${icon.box}<h2>${esc(t("emptyTitle"))}</h2><p>${esc(t("emptyText"))}</p></li>`; return; }
    if (!shown.length) { list.innerHTML = `<li class="empty"><p>${esc(t("noResult"))}</p></li>`; return; }

    list.innerHTML = shown.map((f) => {
      const d = loc(f, "desc"), c = loc(f, "cat");
      return `
      <li class="file">
        <div class="tab" data-k="${kind(f.ext)}" aria-hidden="true">${esc((f.ext || "file").slice(0, 5))}</div>
        <div>
          <h3>${esc(titleOf(f))}</h3>
          ${d ? `<p class="desc">${esc(d)}</p>` : ""}
          <div class="meta">
            <span>${esc(fmtSize(f.size))}</span>
            <span>${esc(t("added"))}: <b>${esc(fmtDate(f.added))}</b></span>
            ${c ? `<span class="tag">${esc(c)}</span>` : ""}
            <span class="fn" title="${esc(f.name)}">${esc(f.name)}</span>
          </div>
        </div>
        <div class="acts">
          <a class="btn" href="${esc(f.path)}" download="${esc(f.name)}">${icon.dl}${esc(t("download"))}</a>
          <button class="icon-btn" type="button" data-copy="${esc(f.path)}" title="${esc(t("copyLink"))}" aria-label="${esc(t("copyLink"))}">${icon.link}</button>
          ${f.sha256 ? `<button class="icon-btn" type="button" data-hash="${esc(f.sha256)}" title="${esc(t("copyHash"))}" aria-label="${esc(t("copyHash"))}">${icon.hash}</button>` : ""}
        </div>
      </li>`;
    }).join("");
    list.querySelectorAll("[data-copy]").forEach((b) => b.addEventListener("click", () => copy(absUrl(b.dataset.copy), t("copied"))));
    list.querySelectorAll("[data-hash]").forEach((b) => b.addEventListener("click", () => copy(b.dataset.hash, t("hashCopied"))));
  }

  /* ---------- admin ---------- */
  function detectRepo() {
    let owner = C.owner, repo = C.repo;
    if (!owner) {
      const h = location.hostname;
      if (h.endsWith(".github.io")) {
        owner = h.split(".")[0];
        const seg = location.pathname.split("/")[1];
        repo = seg && !seg.includes(".") ? seg : owner + ".github.io";
      }
    }
    if (!owner) {
      try { const saved = JSON.parse(LS.getItem("sf_repo") || "null"); if (saved) { owner = saved.owner; repo = saved.repo; } } catch (e) {}
    }
    return { owner: owner || "", repo: repo || "" };
  }
  const errMsg = (e) => (/rate limit|secondary|abuse/i.test(e.message || "") ? t("errRate") : e.status === 401 ? t("err401") : e.status === 403 ? t("err403") : e.status === 404 ? t("err404") : e.message);

  async function signIn(token, owner, repo, remember) {
    const gh = new GH(token, owner, repo);
    const info = await gh.repoInfo();
    if (!info.permissions || !info.permissions.push) throw new Error(t("noPush"));
    gh.branch = info.default_branch;
    state.gh = gh; state.info = info;
    SS.setItem("sf_token", token);
    if (remember) LS.setItem("sf_token", token); else LS.removeItem("sf_token");
    LS.setItem("sf_repo", JSON.stringify({ owner, repo }));
  }
  function signOut() {
    state.gh = null; state.info = null;
    SS.removeItem("sf_token"); LS.removeItem("sf_token");
    renderAdmin();
  }

  async function renderAdmin() {
    if (!state.gh) {
      const tok = SS.getItem("sf_token") || LS.getItem("sf_token");
      const r = detectRepo();
      if (tok && r.owner && r.repo) {
        app.innerHTML = `<div class="panel"><p class="lead">${esc(t("signingIn"))}</p></div>`;
        try { await signIn(tok, r.owner, r.repo, !!LS.getItem("sf_token")); }
        catch (e) { SS.removeItem("sf_token"); LS.removeItem("sf_token"); }
      }
    }
    if (!location.hash.startsWith("#/admin")) return;
    state.gh ? renderDashboard() : renderLogin();
  }

  function renderLogin() {
    const r = detectRepo();
    app.innerHTML = `
      <div class="panel" style="max-width:560px;margin-inline:auto">
        <h2>${esc(t("adminTitle"))}</h2>
        <p class="lead">${esc(t("loginLead"))}</p>
        <form id="lf" autocomplete="off">
          <label for="tk">${esc(t("token"))}</label>
          <input id="tk" class="field ltr" type="password" placeholder="github_pat_…" required autofocus>
          <details${r.owner && r.repo ? "" : " open"}><summary>${esc(t("advanced"))}</summary>
            <div class="row2">
              <div><label for="o">${esc(t("owner"))}</label><input id="o" class="field ltr" value="${esc(r.owner)}" required></div>
              <div><label for="r">${esc(t("repo"))}</label><input id="r" class="field ltr" value="${esc(r.repo)}" required></div>
            </div>
          </details>
          <label class="check"><input id="rm" type="checkbox"> ${esc(t("remember"))}</label>
          <button class="btn" type="submit" id="go">${esc(t("signIn"))}</button>
          <p class="err" id="err" role="alert"></p>
        </form>
        <details><summary>${esc(t("tokenHelpTitle"))}</summary><p>${esc(t("tokenHelp"))}</p>
          <p><a class="link" href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener noreferrer">${esc(t("createToken"))}</a></p></details>
      </div>
      <p style="text-align:center"><a href="#/">${esc(t("back"))}</a></p>`;
    setTimeout(() => { const f = $("#tk"); if (f) f.focus(); }, 0);
    $("#lf").addEventListener("submit", async (e) => {
      e.preventDefault();
      const o = $("#o").value.trim(), rp = $("#r").value.trim(), tk = $("#tk").value.trim();
      if (!o || !rp || !tk) { $("#err").textContent = t("needFields"); return; }
      $("#go").disabled = true; $("#err").textContent = t("signingIn");
      try { await signIn(tk, o, rp, $("#rm").checked); renderDashboard(); }
      catch (ex) { $("#err").textContent = errMsg(ex); $("#go").disabled = false; }
    });
  }

  async function refreshAdmin() {
    const box = $("#manage"); if (!box) return;
    try {
      const { data } = await state.gh.readManifest(C.manifestPath);
      state.admin = data.files.slice().sort(byNew);
    } catch (e) { toast(errMsg(e)); }
    if (!$("#manage")) return;
    box.innerHTML = state.admin.length ? state.admin.map((f) => `
      <div class="mrow">
        <div><div class="t">${esc(titleOf(f))}</div>
          <div class="m"><span dir="auto">${esc(f.name)}</span> · ${esc(fmtSize(f.size))} · ${esc(fmtDate(f.added))}${loc(f, "cat") ? " · " + esc(loc(f, "cat")) : ""}</div></div>
        <div class="acts">
          <a class="btn ghost small" href="${esc(f.path)}" target="_blank" rel="noopener">${esc(t("open"))}</a>
          <button class="btn ghost small" data-edit="${esc(f.id)}">${esc(t("edit"))}</button>
          <button class="btn danger small" data-del="${esc(f.id)}">${esc(t("del"))}</button>
        </div>
      </div>`).join("") : `<p class="lead">${esc(t("nothing"))}</p>`;
    box.querySelectorAll("[data-edit]").forEach((b) => b.addEventListener("click", () => editDialog(b.dataset.edit)));
    box.querySelectorAll("[data-del]").forEach((b) => b.addEventListener("click", () => removeFile(b.dataset.del, b)));
    const fa = $("#catlistFa"), en = $("#catlistEn"), opts = (k) => Array.from(new Set(state.admin.map((f) => f[k]).filter(Boolean))).map((c) => `<option value="${esc(c)}">`).join("");
    if (fa) fa.innerHTML = opts("catFa");
    if (en) en.innerHTML = opts("catEn");
    state.files = null; // public list reloads next visit
  }

  function renderDashboard() {
    const siteUrl = location.href.split("#")[0];
    app.innerHTML = `
      <div class="admin-head">
        <div><h1>${esc(t("adminTitle"))}</h1><div class="who">${esc(t("signedAs"))} ${esc(state.info.full_name)}</div></div>
        <div class="acts"><a class="btn ghost small" href="#/">${esc(t("back"))}</a><button class="btn ghost small" id="so" type="button">${esc(t("signOut"))}</button></div>
      </div>
      ${state.info.private ? `<p class="warn">${esc(t("privateWarn"))}</p>` : ""}
      <section class="panel">
        <h2>${esc(t("upload"))}</h2>
        <div class="row2">
          <div><label for="catFa">${esc(t("fCatFa"))}</label><input id="catFa" class="field" list="catlistFa"><datalist id="catlistFa"></datalist></div>
          <div><label for="catEn">${esc(t("fCatEn"))}</label><input id="catEn" class="field ltr" list="catlistEn"><datalist id="catlistEn"></datalist></div>
        </div>
        <p class="lead" style="margin:6px 0 0;font-size:13px">${esc(t("catNote"))}</p>
        <label class="drop" id="drop" for="pick"><strong>${esc(t("drop"))}</strong><span>${esc(t("dropHint", { n: num(C.maxFileMB) }))}</span>
          <input id="pick" type="file" multiple></label>
        <div class="q" id="queue"></div>
        <p class="note">${esc(t("deployNote"))} <a class="link" href="${esc(siteUrl)}" target="_blank" rel="noopener">${esc(t("openSite"))}</a></p>
      </section>
      <section class="manage"><h2>${esc(t("manage"))}</h2><div id="manage"></div></section>
      <dialog id="dlg"></dialog>`;
    $("#so").addEventListener("click", signOut);
    const drop = $("#drop"), pick = $("#pick");
    pick.addEventListener("change", () => { handleFiles(Array.from(pick.files)); pick.value = ""; });
    ["dragenter", "dragover"].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add("over"); }));
    ["dragleave", "drop"].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove("over"); }));
    drop.addEventListener("drop", (e) => handleFiles(Array.from(e.dataTransfer.files)));
    refreshAdmin();
  }

  const sha256 = async (file) => {
    const buf = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
    return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
  };
  const toB64 = (file) => new Promise((res, rej) => {
    const fr = new FileReader();
    fr.onload = () => res(String(fr.result).split(",")[1] || "");
    fr.onerror = () => rej(fr.error);
    fr.readAsDataURL(file);
  });

  async function handleFiles(files) {
    const catFa = ($("#catFa") ? $("#catFa").value : "").trim(), catEn = ($("#catEn") ? $("#catEn").value : "").trim();
    const queue = $("#queue"), gh = state.gh;
    let first = true;
    for (const f of files) {
      if (!first) await new Promise((r) => setTimeout(r, 1200)); /* be gentle with GitHub's write limits */
      first = false;
      const el = document.createElement("div");
      el.className = "q-item";
      el.innerHTML = `<div class="q-top"><span class="n">${esc(f.name)}</span><span class="s"></span></div><div class="prog"><i></i></div>`;
      if (queue) queue.prepend(el);
      const st = $(".s", el), bar = $(".prog i", el);
      try {
        if (f.size > C.maxFileMB * 1048576) throw new Error(t("tooBig", { n: num(C.maxFileMB) }));
        st.textContent = t("hashing");
        const hash = await sha256(f);
        const b64 = await toB64(f);
        const id = uid(), path = `${C.filesDir}/${id}/${safeName(f.name)}`;
        st.textContent = t("sending");
        await gh.putFile(path, b64, "Add file: " + f.name, null, (p) => (bar.style.width = Math.round(p * 100) + "%"));
        st.textContent = t("publishing");
        const base = f.name.replace(/\.[^.]+$/, "");
        const entry = {
          id, name: f.name, titleFa: base, titleEn: base, descFa: "", descEn: "", catFa, catEn,
          ext: extOf(f.name), size: f.size, sha256: hash, path, added: new Date().toISOString()
        };
        await gh.updateManifest(C.manifestPath, (d) => { d.files.push(entry); return d; }, "Update list: add " + f.name);
        bar.style.width = "100%"; el.classList.add("ok"); st.textContent = t("done");
      } catch (e) {
        el.classList.add("bad"); st.textContent = t("failed") + ": " + errMsg(e);
      }
    }
    await refreshAdmin();
  }

  function editDialog(id) {
    const f = state.admin.find((x) => x.id === id); if (!f) return;
    const dlg = $("#dlg");
    dlg.innerHTML = `<form method="dialog" id="ef">
      <h2>${esc(t("editTitle"))}</h2>
      <p class="lead" style="margin:0;font-size:13px">${esc(t("bilingualNote"))}</p>
      <label for="etf">${esc(t("fTitleFa"))}</label><input id="etf" class="field" value="${esc(f.titleFa || "")}">
      <label for="ete">${esc(t("fTitleEn"))}</label><input id="ete" class="field ltr" value="${esc(f.titleEn || "")}">
      <label for="edf">${esc(t("fDescFa"))}</label><textarea id="edf" class="field">${esc(f.descFa || "")}</textarea>
      <label for="ede">${esc(t("fDescEn"))}</label><textarea id="ede" class="field ltr">${esc(f.descEn || "")}</textarea>
      <div class="row2">
        <div><label for="ecf">${esc(t("fCatFa"))}</label><input id="ecf" class="field" value="${esc(f.catFa || "")}"></div>
        <div><label for="ece">${esc(t("fCatEn"))}</label><input id="ece" class="field ltr" value="${esc(f.catEn || "")}"></div>
      </div>
      <div class="acts"><button class="btn ghost small" type="button" id="ex">${esc(t("cancel"))}</button><button class="btn small" type="submit" id="es">${esc(t("save"))}</button></div></form>`;
    dlg.showModal();
    $("#ex").addEventListener("click", () => dlg.close());
    $("#ef").addEventListener("submit", async (e) => {
      e.preventDefault();
      const v = {
        titleFa: $("#etf").value.trim(), titleEn: $("#ete").value.trim(),
        descFa: $("#edf").value.trim(), descEn: $("#ede").value.trim(),
        catFa: $("#ecf").value.trim(), catEn: $("#ece").value.trim()
      };
      $("#es").disabled = true;
      try {
        await state.gh.updateManifest(C.manifestPath, (d) => { d.files = d.files.map((x) => (x.id === id ? Object.assign({}, x, v) : x)); return d; }, "Update list: edit " + f.name);
        dlg.close(); toast(t("saved")); refreshAdmin();
      } catch (ex) { toast(errMsg(ex)); $("#es").disabled = false; }
    });
  }

  async function removeFile(id, btn) {
    const f = state.admin.find((x) => x.id === id); if (!f) return;
    if (!confirm(t("confirmDel", { name: titleOf(f) }))) return;
    btn.disabled = true;
    try {
      try { const cur = await state.gh.getFile(f.path); await state.gh.deleteFile(f.path, "Delete file: " + f.name, cur.sha); }
      catch (e) { if (e.status !== 404) throw e; }
      await state.gh.updateManifest(C.manifestPath, (d) => { d.files = d.files.filter((x) => x.id !== id); return d; }, "Update list: remove " + f.name);
      toast(t("deleted")); refreshAdmin();
    } catch (e) { toast(errMsg(e)); btn.disabled = false; }
  }

  /* ---------- router ---------- */
  function route() {
    if (location.hash.startsWith("#/admin")) renderAdmin();
    else renderHome();
    window.scrollTo(0, 0);
  }
  window.addEventListener("hashchange", route);
  applyChrome();
  route();
})();
