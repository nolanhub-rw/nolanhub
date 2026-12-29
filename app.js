/* === NOLANHUB PRO: AUTH (NAME + PASSWORD), TIME TRACKER & ADMIN DASHBOARD === */
const DB_URL = "https://" + "firebaseio.com";
const ADMIN_USER = "Nolan";
const ADMIN_PASS = "nolan2027";

let allMedia = [];
let allNews = [];
let allUsers = [];
let currentUser = JSON.parse(localStorage.getItem("nhCurrentUser") || "null");
let isRegisterMode = false;
let activeInterpreter = "ALL";

function isSuperAdmin() {
    return currentUser && currentUser.username.toLowerCase() === ADMIN_USER.toLowerCase() && currentUser.isAdmin === true;
}

// 1. AUTHENTICATION (IZINA NA PASSWORD GUSA)
window.toggleAuthMode = function() {
    isRegisterMode = !isRegisterMode;
    document.getElementById("authHeading").innerText = isRegisterMode ? "Kora Konti Nshya" : "Murakaza Neza";
    document.getElementById("authSub").innerText = isRegisterMode ? "Andika izina n'ijambo ry'ibanga gusa" : "Injira muri konti yawe ya NolanHub";
    document.getElementById("authSubmitBtn").innerText = isRegisterMode ? "Iyandikishe" : "Injira";
    document.getElementById("authSwitchPrompt").innerText = isRegisterMode ? "Usanganywe konti?" : "Nta konti ufite?";
    document.getElementById("authToggleBtn").innerText = isRegisterMode ? "🔑 Subira aho binjirira (Injira)" : "👤+ Iyandikishe";
};

window.handleAuthSubmit = async function() {
    const uname = (document.getElementById("authUserInp").value || "").trim();
    const pass = (document.getElementById("authPassInp").value || "").trim();
    if (!uname || !pass) return alert("Andika izina ryawe n'ijambo ry'ibanga!");

    // Kwinjira kwa Admin (Nolan / nolan2027)
    if (uname.toLowerCase() === ADMIN_USER.toLowerCase() && pass === ADMIN_PASS) {
        currentUser = { id: "admin_nolan", username: ADMIN_USER, isAdmin: true };
        localStorage.setItem("nhCurrentUser", JSON.stringify(currentUser));
        enterSite();
        return;
    }

    try {
        const res = await fetch(DB_URL + "/users.json");
        const data = await res.json();
        const usersList = data ? Object.keys(data).map(k => ({ id: k, ...data[k] })) : [];

        if (isRegisterMode) {
            const exists = usersList.find(u => (u.username || "").toLowerCase() === uname.toLowerCase());
            if (exists) return alert("Iryo zina ryamaze gufatwa! Hitamo irindi cyangwa ukande 'Injira'.");

            const newUser = {
                username: uname,
                password: pass,
                secondsSpent: 0,
                joinedAt: new Date().toLocaleString(),
                lastActive: Date.now()
            };
            const postRes = await fetch(DB_URL + "/users.json", { method: "POST", body: JSON.stringify(newUser) });
            const postJson = await postRes.json();
            currentUser = { id: postJson.name, username: uname, isAdmin: false };
            localStorage.setItem("nhCurrentUser", JSON.stringify(currentUser));
            enterSite();
        } else {
            const found = usersList.find(u => (u.username || "").toLowerCase() === uname.toLowerCase() && u.password === pass);
            if (!found) return alert("Izina cyangwa ijambo ry'ibanga sibyo! Niba uri mushya kanda 'Iyandikishe'.");
            currentUser = { id: found.id, username: found.username, isAdmin: false };
            localStorage.setItem("nhCurrentUser", JSON.stringify(currentUser));
            enterSite();
        }
    } catch (e) {
        alert("Habaye akabazo ka internet, ongera ugerageze.");
    }
};

window.logoutUser = function() {
    if (confirm("Uremeza gusohoka muri konti yawe (" + (currentUser?.username || "") + ")?")) {
        localStorage.removeItem("nhCurrentUser");
        currentUser = null;
        document.getElementById("authOverlay").style.display = "flex";
    }
};

function enterSite() {
    document.getElementById("authOverlay").style.display = "none";
    document.getElementById("userProfileBtn").innerText = "👤 " + currentUser.username;
    document.getElementById("adminDashBtn").style.display = isSuperAdmin() ? "inline-block" : "none";
    loadData();
}

// 2. LIVE USER TIME TRACKER (IBARA IGIHE BURI MUKIRIYA AMARA KURI NOLANHUB)
setInterval(async () => {
    if (!currentUser || isSuperAdmin() || document.hidden) return;
    try {
        const res = await fetch(DB_URL + "/users/" + currentUser.id + "/secondsSpent.json");
        const curSec = (await res.json()) || 0;
        await fetch(DB_URL + "/users/" + currentUser.id + ".json", {
            method: "PATCH",
            body: JSON.stringify({ secondsSpent: curSec + 15, lastActive: Date.now() })
        });
    } catch (e) {}
}, 15000);

function formatDuration(sec) {
    sec = Number(sec) || 0;
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    if (h > 0) return h + "h " + m + "m";
    if (m > 0) return m + "m " + s + "s";
    return s + "s";
}

// 3. LOAD MEDIA, NEWS & USERS
async function loadData() {
    try {
        const [mRes, nRes, uRes] = await Promise.all([
            fetch(DB_URL + "/media.json"),
            fetch(DB_URL + "/news.json"),
            isSuperAdmin() ? fetch(DB_URL + "/users.json") : Promise.resolve(null)
        ]);
        const mData = await mRes.json();
        const nData = await nRes.json();
        allMedia = mData ? Object.keys(mData).map(k => ({ id: k, ...mData[k] })).reverse() : [];
        allNews = nData ? Object.keys(nData).map(k => ({ id: k, ...nData[k] })).reverse() : [];
        if (uRes) {
            const uData = await uRes.json();
            allUsers = uData ? Object.keys(uData).map(k => ({ id: k, ...uData[k] })).reverse() : [];
        }
    } catch (e) { console.error(e); }
    renderAll();
}

// 4. SUPER ADMIN DASHBOARD (KURI WOWE WENYINE)
window.openAdminDashboard = async function() {
    if (!isSuperAdmin()) return;
    await loadData();
    const now = Date.now();
    const onlineCount = allUsers.filter(u => u.lastActive && (now - u.lastActive) < 45000).length;

    const modal = document.getElementById("mainModal");
    const body = document.getElementById("mainModalBody");
    body.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">
            <h2 style="font-size:20px;font-weight:900;">📊 NolanHub Admin Dashboard</h2>
            <button class="btn-red" onclick="closeMainModal()">✕ Close</button>
        </div>

        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:16px;">
            <div style="background:#0c0e14;border:1px solid rgba(255,255,255,0.1);border-radius:12px;padding:12px;text-align:center;">
                <div style="font-size:22px;font-weight:900;color:#fff;">${allUsers.length}</div>
                <div style="font-size:11px;color:#9ca3af;">Abiyandikije Bose</div>
            </div>
            <div style="background:#0c0e14;border:1px solid rgba(37,211,102,0.3);border-radius:12px;padding:12px;text-align:center;">
                <div style="font-size:22px;font-weight:900;color:#25D366;">${onlineCount} 🟢</div>
                <div style="font-size:11px;color:#9ca3af;">Bari ku rubuga ubu</div>
            </div>
            <div style="background:#0c0e14;border:1px solid rgba(229,9,20,0.3);border-radius:12px;padding:12px;text-align:center;">
                <div style="font-size:22px;font-weight:900;color:#e50914;">${allMedia.length + allNews.length}</div>
                <div style="font-size:11px;color:#9ca3af;">Filime, Indirimbo & News</div>
            </div>
        </div>

        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:18px;">
            <button class="btn-red" onclick="openAddModal('movie')">+ Movie / Series</button>
            <button class="btn-red" style="background:#2563eb;" onclick="openAddModal('music')">+ Song</button>
            <button class="btn-dark" onclick="openAddModal('news')">+ News</button>
        </div>

        <h3 style="font-size:15px;font-weight:800;margin-bottom:10px;">👥 Abiyandikije n'igihe bamara kuri NolanHub</h3>
        <div style="max-height:280px;overflow-y:auto;border:1px solid rgba(255,255,255,0.08);border-radius:12px;">
            <table style="width:100%;border-collapse:collapse;font-size:12.5px;text-align:left;">
                <thead>
                    <tr style="background:#181b26;color:#9ca3af;">
                        <th style="padding:10px;">Izina (User)</th>
                        <th style="padding:10px;">Status</th>
                        <th style="padding:10px;">Igihe amaze</th>
                        <th style="padding:10px;">Action</th>
                    </tr>
                </thead>
                <tbody>
                    ${allUsers.length ? allUsers.map(u => {
                        const isOnline = u.lastActive && (now - u.lastActive) < 45000;
                        return `<tr style="border-top:1px solid rgba(255,255,255,0.06);">
                            <td style="padding:10px;font-weight:800;color:#fff;">${u.username}</td>
                            <td style="padding:10px;">${isOnline ? '<span style="color:#25D366;font-weight:800;">🟢 Online</span>' : '<span style="color:#6b7280;">Offline</span>'}</td>
                            <td style="padding:10px;color:#fbbf24;font-weight:700;">⏱ ${formatDuration(u.secondsSpent)}</td>
                            <td style="padding:10px;"><button onclick="deleteEntry('users','${u.id}',true)" style="background:#7f1d1d;color:#fff;border:none;border-radius:6px;padding:3px 7px;font-size:11px;cursor:pointer;">🗑</button></td>
                        </tr>`;
                    }).join("") : `<tr><td colspan="4" style="padding:14px;text-align:center;color:#9ca3af;">Nta mukiriya uriyandikisha.</td></tr>`}
                </tbody>
            </table>
        </div>
    `;
    modal.style.display = "flex";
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
            <p style="color:#9ca3af;font-size:14px;">Filime nshya zisobanuwe, indirimbo, n'amakuru bigezweho mu Rwanda!</p>
        </div>`;
        return;
    }
    sec.innerHTML = `<div style="position:relative;border-radius:18px;overflow:hidden;min-height:360px;background:#12141c url('${item.image}') center/cover no-repeat;display:flex;align-items:flex-end;border:1px solid rgba(255,255,255,0.12);">
        <div style="position:absolute;inset:0;background:linear-gradient(0deg,#08090c 5%,rgba(8,9,12,0.65) 55%,rgba(8,9,12,0.15) 100%);"></div>
        <div style="position:relative;z-index:2;padding:26px;max-width:650px;">
            <span style="background:#e50914;color:#fff;font-size:11px;font-weight:800;padding:4px 10px;border-radius:6px;">🔥 FEATURED • ${item.creator || "Agasobanuye"}</span>
            <h1 style="font-size:32px;font-weight:900;margin:10px 0 8px;">${item.title}</h1>
            <div style="display:flex;gap:10px;margin-top:14px;">
                <button class="btn-red" style="padding:11px 22px;font-size:14px;" onclick="playMedia('${item.id}','video')">▶ Watch Now</button>
                <a href="${item.link || '#'}" target="_blank" class="btn-dark" style="padding:11px 20px;font-size:14px;text-decoration:none;">⬇ Download</a>
            </div>
        </div>
    </div>`;
}

function renderTop10(items) {
    const sec = document.getElementById("top10Sec");
    if (!sec || !items.length) { if (sec) sec.innerHTML = ""; return; }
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
    if (pills) pills.innerHTML = creators.map(c => `<button class="pill ${activeInterpreter === c ? 'active' : ''}" onclick="activeInterpreter='${c}';renderAll()">${c}</button>`).join("");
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
            ${isSuperAdmin() ? `<button onclick="deleteEntry('media','${m.id}')" style="margin-top:6px;background:#7f1d1d;color:#fff;border:none;border-radius:6px;padding:4px;font-size:11px;cursor:pointer;">🗑 Delete</button>` : ""}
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
                ${isSuperAdmin() ? `<button onclick="deleteEntry('media','${s.id}')" style="margin-top:6px;background:#7f1d1d;color:#fff;border:none;border-radius:6px;padding:4px;font-size:11px;cursor:pointer;">🗑 Delete</button>` : ""}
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
                ${isSuperAdmin() ? `<button onclick="event.stopPropagation();deleteEntry('news','${n.id}')" style="background:#7f1d1d;color:#fff;border:none;border-radius:6px;padding:4px;font-size:11px;cursor:pointer;">🗑 Siba</button>` : ""}
            </div>
        </div>`).join("")}
    </div>`;
}

function toEmbedUrl(url) {
    if (!url) return "";
    const m = url.match(/\/d\/([a-zA-Z0-9_-]+)/) || url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
    if (m && m[1]) return "https://" + "google.com" + m[1] + "/preview";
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
    if (kind === "movie" || kind === "music") {
        body.innerHTML = `<h3 style="margin-bottom:12px;">+ Add ${kind === 'music' ? 'Song' : 'Movie / Series'}</h3>
            <input type="hidden" id="mType" value="${kind}">
            <input id="mTitle" class="inp" placeholder="Title (e.g. The Day of the Jackal)">
            <input id="mCreator" class="inp" placeholder="${kind === 'music' ? 'Artist Name' : 'Interpreter (e.g. Rocky, Sankara)'}">
            <input id="mImage" class="inp" placeholder="Poster / Cover Image URL">
            <input id="mLink" class="inp" placeholder="Video / Google Drive Link">
            ${kind === 'music' ? `<input id="mAudioLink" class="inp" placeholder="Audio Link (Optional)">` : `<input type="hidden" id="mAudioLink" value="">`}
            <div style="display:flex;gap:8px;"><button class="btn-red" style="flex:1;" onclick="saveMedia()">Save</button><button class="btn-dark" onclick="openAdminDashboard()">Back</button></div>`;
    } else {
        body.innerHTML = `<h3 style="margin-bottom:12px;">+ Add Entertainment News</h3>
            <input id="nTitle" class="inp" placeholder="Umutwe w'inkuru">
            <input id="nImage" class="inp" placeholder="Ifoto y'inkuru (URL)">
            <textarea id="nBody" class="inp" rows="5" placeholder="Andika inkuru yose hano..."></textarea>
            <div style="display:flex;gap:8px;"><button class="btn-red" style="flex:1;" onclick="saveNews()">Publish News</button><button class="btn-dark" onclick="openAdminDashboard()">Back</button></div>`;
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

window.deleteEntry = async function(col, id, refreshDash) {
    if (!confirm("Uremeza gusiba iki kintu burundu?")) return;
    await fetch(DB_URL + "/" + col + "/" + id + ".json", { method: "DELETE" });
    if (refreshDash) openAdminDashboard(); else loadData();
};

window.closeMainModal = function() {
    const m = document.getElementById("mainModal");
    const b = document.getElementById("mainModalBody");
    if (b) b.innerHTML = "";
    if (m) m.style.display = "none";
};

if (currentUser) {
    enterSite();
}
