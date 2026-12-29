/* === NOLANHUB 2.0 CLEAN & FAST ENGINE === */
const DB_URL = "https://" + "nolanhub-9b543-default-rtdb" + ".firebaseio.com";
const ADMIN_PASS = "nolan2027";

let allMedia = [];
let allNews = [];
let isAdmin = localStorage.getItem("nhAdmin") === "true";
let activeInterpreter = "ALL";

async function loadData() {
    try {
        const [mRes, nRes] = await Promise.all([
            fetch(DB_URL + "/media.json"),
            fetch(DB_URL + "/news.json")
        ]);
        const mData = await mRes.json();
        const nData = await nRes.json();
        allMedia = mData ? Object.keys(mData).map(k => ({ id: k, ...mData[k] })).reverse() : [];
        allNews = nData ? Object.keys(nData).map(k => ({ id: k, ...nData[k] })).reverse() : [];
    } catch (e) { console.error(e); }
    updateAdminUI();
    renderAll();
}

function updateAdminUI() {
    const addBtns = document.getElementById("adminAddBtns");
    const adminBtn = document.getElementById("adminBtn");
    if (addBtns) addBtns.style.display = isAdmin ? "flex" : "none";
    if (adminBtn) adminBtn.innerText = isAdmin ? "Admin ✓" : "Admin";
}

window.toggleAdminModal = function() {
    if (isAdmin) {
        if (confirm("Logout from Admin mode?")) {
            isAdmin = false;
            localStorage.removeItem("nhAdmin");
            updateAdminUI();
            renderAll();
        }
        return;
    }
    const pass = prompt("Enter NolanHub Admin Password:");
    if (pass === ADMIN_PASS) {
        isAdmin = true;
        localStorage.setItem("nhAdmin", "true");
        updateAdminUI();
        renderAll();
    } else if (pass !== null) {
        alert("Wrong password!");
    }
};

window.renderAll = function() {
    const q = (document.getElementById("searchInput")?.value || "").toLowerCase().trim();
    const movies = allMedia.filter(m => (m.type || "movie") !== "music" && (!q || (m.title || "").toLowerCase().includes(q) || (m.creator || "").toLowerCase().includes(q)));
    const songs = allMedia.filter(m => m.type === "music" && (!q || (m.title || "").toLowerCase().includes(q) || (m.creator || "").toLowerCase().includes(q)));

    renderHero(movies[0]);
    renderTop10(movies.slice(0, 10));
    renderMovies(movies);
    renderMusic(songs);
    renderNews(allNews);
};

function renderHero(item) {
    const sec = document.getElementById("heroSec");
    if (!sec) return;
    if (!item) {
        sec.innerHTML = `<div style="padding:36px 24px;border-radius:16px;background:linear-gradient(135deg,#1b0b10,#12141c);border:1px solid rgba(255,255,255,0.1);text-align:center;">
            <h1 style="font-size:26px;font-weight:900;margin-bottom:8px;">Welcome to NolanHub 🎬🎵</h1>
            <p style="color:#9ca3af;font-size:14px;">Kanda kuri <b>Admin</b> hejuru iburyo (Password: <b>nolan2027</b>) winjize filime n'indirimbo zawe za mbere!</p>
        </div>`;
        return;
    }
    sec.innerHTML = `<div style="position:relative;border-radius:18px;overflow:hidden;min-height:340px;background:#12141c url('${item.image}') center/cover no-repeat;display:flex;align-items:flex-end;border:1px solid rgba(255,255,255,0.12);">
        <div style="position:absolute;inset:0;background:linear-gradient(0deg,#08090c 5%,rgba(8,9,12,0.55) 60%,rgba(8,9,12,0.15) 100%);"></div>
        <div style="position:relative;z-index:2;padding:26px;max-width:650px;">
            <span style="background:#e50914;color:#fff;font-size:11px;font-weight:800;padding:4px 10px;border-radius:6px;">🔥 FEATURED • ${item.creator || "Agasobanuye"}</span>
            <h1 style="font-size:30px;font-weight:900;margin:10px 0 8px;">${item.title}</h1>
            <div style="display:flex;gap:10px;margin-top:14px;">
                <button class="btn-red" style="padding:11px 22px;font-size:14px;" onclick="playMedia('${item.id}','video')">▶ Watch Now</button>
                <a href="${item.link || '#'}" target="_blank" class="btn-dark" style="padding:11px 20px;font-size:14px;text-decoration:none;">⬇ Download</a>
            </div>
        </div>
    </div>`;
}

function renderTop10(items) {
    const sec = document.getElementById("top10Sec");
    if (!sec) return;
    if (!items.length) { sec.innerHTML = ""; return; }
    sec.innerHTML = `<div style="display:flex;align-items:center;gap:12px;margin-bottom:14px;">
        <span style="font-size:38px;font-weight:900;color:transparent;-webkit-text-stroke:2px #e50914;">TOP 10</span>
        <span style="font-size:12px;font-weight:800;letter-spacing:2px;color:#e5e7eb;">CONTENTS<br>TODAY</span>
    </div>
    <div style="display:flex;gap:16px;overflow-x:auto;padding-bottom:10px;">
        ${items.map((it, idx) => `<div onclick="playMedia('${it.id}','video')" style="position:relative;padding-left:38px;flex-shrink:0;cursor:pointer;">
            <span style="position:absolute;left:0;bottom:-8px;font-size:110px;font-weight:900;line-height:0.85;color:#08090c;-webkit-text-stroke:2px #e50914;">${idx + 1}</span>
            <img src="${it.image}" style="position:relative;z-index:2;width:130px;height:190px;border-radius:10px;object-fit:cover;border:1px solid rgba(255,255,255,0.12);">
        </div>`).join("")}
    </div>`;
}

function renderMovies(movies) {
    const pills = document.getElementById("interpreterPills");
    const grid = document.getElementById("moviesGrid");
    if (!grid) return;
    const creators = ["ALL", ...new Set(movies.map(m => m.creator).filter(Boolean))];
    if (pills) {
        pills.innerHTML = creators.map(c => `<button class="pill ${activeInterpreter === c ? 'active' : ''}" onclick="activeInterpreter='${c}';renderAll()">${c}</button>`).join("");
    }
    const filtered = activeInterpreter === "ALL" ? movies : movies.filter(m => m.creator === activeInterpreter);
    if (!filtered.length) { grid.innerHTML = `<p style="color:#9ca3af;font-size:14px;">No movies added yet.</p>`; return; }
    grid.innerHTML = filtered.map(m => `<div class="card">
        <div class="card-poster" onclick="playMedia('${m.id}','video')">
            <span class="card-badge">${m.creator || "HD"}</span>
            <img src="${m.image}" loading="lazy">
        </div>
        <div class="card-body">
            <div>
                <div class="card-title">${m.title}</div>
                <div class="card-meta">👁 ${m.views || 0} views</div>
            </div>
            <div class="card-btns">
                <button class="btn-red" onclick="playMedia('${m.id}','video')">▶ Watch</button>
                <a href="${m.link || '#'}" target="_blank" class="btn-dark" style="text-align:center;text-decoration:none;">⬇ Save</a>
            </div>
            ${isAdmin ? `<button onclick="deleteEntry('media','${m.id}')" style="margin-top:6px;background:#7f1d1d;color:#fff;border:none;border-radius:6px;padding:4px;font-size:11px;cursor:pointer;">🗑 Delete</button>` : ""}
        </div>
    </div>`).join("");
}

function renderMusic(songs) {
    const box = document.getElementById("musicMaster");
    if (!box) return;
    if (!songs.length) { box.innerHTML = `<p style="color:#9ca3af;font-size:14px;">No songs added yet.</p>`; return; }
    box.innerHTML = `<div class="media-grid">
        ${songs.map(s => `<div class="card">
            <div class="card-poster" style="aspect-ratio:1/1;" onclick="playMedia('${s.id}','video')">
                <span class="card-badge">🎵 SONG</span>
                <img src="${s.image}" loading="lazy">
            </div>
            <div class="card-body">
                <div>
                    <div class="card-title">${s.title}</div>
                    <div class="card-meta">${s.creator || "Artist"} • 🎧 ${s.views || 0}</div>
                </div>
                <div class="card-btns">
                    <button class="btn-red" onclick="playMedia('${s.id}','video')">▶ Play</button>
                    <a href="${s.link || '#'}" target="_blank" class="btn-dark" style="text-align:center;text-decoration:none;">⬇ MP3/4</a>
                </div>
                ${isAdmin ? `<button onclick="deleteEntry('media','${s.id}')" style="margin-top:6px;background:#7f1d1d;color:#fff;border:none;border-radius:6px;padding:4px;font-size:11px;cursor:pointer;">🗑 Delete</button>` : ""}
            </div>
        </div>`).join("")}
    </div>`;
}

function renderNews(newsList) {
    const box = document.getElementById("newsMaster");
    if (!box) return;
    if (!newsList.length) { box.innerHTML = `<p style="color:#9ca3af;font-size:14px;">No entertainment news yet.</p>`; return; }
    box.innerHTML = `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:16px;">
        ${newsList.map(n => `<div class="card" style="cursor:pointer;" onclick="openNewsReader('${n.id}')">
            <img src="${n.image}" style="width:100%;aspect-ratio:16/9;object-fit:cover;">
            <div class="card-body">
                <div class="card-title" style="white-space:normal;">${n.title}</div>
                <div class="card-meta">${n.date || "Trending"}</div>
                ${isAdmin ? `<button onclick="event.stopPropagation();deleteEntry('news','${n.id}')" style="background:#7f1d1d;color:#fff;border:none;border-radius:6px;padding:4px;font-size:11px;cursor:pointer;">🗑 Siba</button>` : ""}
            </div>
        </div>`).join("")}
    </div>`;
}

function toEmbedUrl(url) {
    if (!url) return "";
    const m = url.match(/\/d\/([a-zA-Z0-9_-]+)/) || url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
    if (m && m[1]) return "https://" + "google.com" + "/file/d/" + m[1] + "/preview";
    return url;
}

window.playMedia = function(id, mode) {
    const item = allMedia.find(m => m.id === id);
    if (!item) return;
    fetch(DB_URL + "/media/" + id + "/views.json", { method: "PUT", body: JSON.stringify((item.views || 0) + 1) });
    const targetUrl = (mode === "audio" && item.audioLink) ? item.audioLink : (item.link || "");
    const embed = toEmbedUrl(targetUrl);
    const isEmbed = embed.includes("/preview") || embed.includes("youtube.com") || embed.includes("youtu.be");

    const modal = document.getElementById("mainModal");
    const body = document.getElementById("mainModalBody");
    body.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
        <h3 style="font-size:18px;font-weight:900;">${item.title}</h3>
        <button class="btn-red" onclick="closeMainModal()">✕ Close</button>
    </div>
    ${item.type === "music" ? `<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px;">
        <button class="${mode === 'video' ? 'btn-red' : 'btn-dark'}" onclick="playMedia('${id}','video')">🎬 Video Mode</button>
        <button class="${mode === 'audio' ? 'btn-red' : 'btn-dark'}" onclick="playMedia('${id}','audio')">🎵 Audio Mode</button>
    </div>` : ""}
    <div style="background:#000;border-radius:12px;overflow:hidden;aspect-ratio:16/9;">
        ${isEmbed ? `<iframe src="${embed}" style="width:100%;height:100%;border:none;" allow="autoplay;fullscreen" allowfullscreen></iframe>` : `<video controls autoplay style="width:100%;height:100%;"><source src="${targetUrl}"></video>`}
    </div>`;
    modal.style.display = "flex";
};

window.openNewsReader = function(id) {
    const n = allNews.find(x => x.id === id);
    if (!n) return;
    const modal = document.getElementById("mainModal");
    const body = document.getElementById("mainModalBody");
    body.innerHTML = `<button class="btn-red" style="float:right;" onclick="closeMainModal()">✕ Close</button>
        <h2 style="font-size:22px;font-weight:900;margin-bottom:10px;">${n.title}</h2>
        ${n.image ? `<img src="${n.image}" style="width:100%;max-height:320px;object-fit:cover;border-radius:12px;margin-bottom:14px;">` : ""}
        <div style="font-size:15px;line-height:1.75;color:#e5e7eb;white-space:pre-line;">${n.body || ""}</div>`;
    modal.style.display = "flex";
};

window.openAddModal = function(kind) {
    const modal = document.getElementById("mainModal");
    const body = document.getElementById("mainModalBody");
    if (kind === "media") {
        body.innerHTML = `<h3 style="margin-bottom:12px;">+ Add Movie, Series, or Song</h3>
            <select id="mType" class="inp"><option value="movie">Movie / Series</option><option value="music">Song (Audio & Video)</option></select>
            <input id="mTitle" class="inp" placeholder="Title (e.g. The Day of the Jackal)">
            <input id="mCreator" class="inp" placeholder="Interpreter or Artist (e.g. Rocky, Sankara, Ish Kevin)">
            <input id="mImage" class="inp" placeholder="Poster / Cover Image URL">
            <input id="mLink" class="inp" placeholder="Video / Google Drive Link">
            <input id="mAudioLink" class="inp" placeholder="Audio Link (Optional for Songs)">
            <div style="display:flex;gap:8px;"><button class="btn-red" style="flex:1;" onclick="saveMedia()">Save</button><button class="btn-dark" onclick="closeMainModal()">Cancel</button></div>`;
    } else {
        body.innerHTML = `<h3 style="margin-bottom:12px;">+ Add Entertainment News</h3>
            <input id="nTitle" class="inp" placeholder="Umutwe w'inkuru">
            <input id="nImage" class="inp" placeholder="Ifoto y'inkuru (URL)">
            <textarea id="nBody" class="inp" rows="5" placeholder="Andika inkuru yose hano..."></textarea>
            <div style="display:flex;gap:8px;"><button class="btn-red" style="flex:1;" onclick="saveNews()">Publish News</button><button class="btn-dark" onclick="closeMainModal()">Cancel</button></div>`;
    }
    modal.style.display = "flex";
};

window.saveMedia = async function() {
    const payload = {
        type: document.getElementById("mType").value,
        title: document.getElementById("mTitle").value.trim(),
        creator: document.getElementById("mCreator").value.trim(),
        image: document.getElementById("mImage").value.trim(),
        link: document.getElementById("mLink").value.trim(),
        audioLink: document.getElementById("mAudioLink").value.trim(),
        views: 0
    };
    if (!payload.title || !payload.link) return alert("Title and Link are required!");
    await fetch(DB_URL + "/media.json", { method: "POST", body: JSON.stringify(payload) });
    closeMainModal();
    loadData();
};

window.saveNews = async function() {
    const payload = {
        title: document.getElementById("nTitle").value.trim(),
        image: document.getElementById("nImage").value.trim(),
        body: document.getElementById("nBody").value.trim(),
        date: new Date().toLocaleDateString()
    };
    if (!payload.title || !payload.body) return alert("Title and Body are required!");
    await fetch(DB_URL + "/news.json", { method: "POST", body: JSON.stringify(payload) });
    closeMainModal();
    loadData();
};

window.deleteEntry = async function(col, id) {
    if (!confirm("Delete this item permanently?")) return;
    await fetch(DB_URL + "/" + col + "/" + id + ".json", { method: "DELETE" });
    loadData();
};

window.closeMainModal = function() {
    const m = document.getElementById("mainModal");
    const b = document.getElementById("mainModalBody");
    if (b) b.innerHTML = "";
    if (m) m.style.display = "none";
};

loadData();
