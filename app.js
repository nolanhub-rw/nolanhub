/*! NolanHub Web Application v2.4 | Built by Nolan (Kigali, RW) | All Rights Reserved 2027 */
const DB_URL = "https://" + "nolanhub-9b543-default-rtdb" + ".firebaseio.com";
const ADMIN_USER = "Nolan";
const ADMIN_PASS = "nolan2027";

let allMedia = [];
let allNews = [];
let allUsers = [];
let allInterpreters = {};
let currentUser = JSON.parse(localStorage.getItem("nhCurrentUser") || "null");
let isRegisterMode = false;
let activeInterpreter = "ALL";
let activeMovieTab = "ALL";
let activeMusicTab = "ALL";
let activeNewsTab = "ALL";
let adminTab = "dashboard";

function isSuperAdmin() {
    return currentUser && currentUser.username.toLowerCase() === ADMIN_USER.toLowerCase() && currentUser.isAdmin === true;
}

// 1. AUTHENTICATION (USERNAME & PASSWORD ONLY)
window.toggleAuthMode = function() {
    isRegisterMode = !isRegisterMode;
    document.getElementById("authHeading").innerText = isRegisterMode ? "Create Account" : "Welcome Back";
    document.getElementById("authSub").innerText = isRegisterMode ? "Choose a username and password to join" : "Sign in to your NolanHub account";
    document.getElementById("authSubmitBtn").innerText = isRegisterMode ? "Sign Up" : "Sign In";
    document.getElementById("authSwitchPrompt").innerText = isRegisterMode ? "Already have an account?" : "Don't have an account?";
    document.getElementById("authToggleBtn").innerText = isRegisterMode ? "🔑 Back to Sign In" : "👤+ Create Account";
};
window.forgotPasswordFlow = async function() {
    const uname = prompt("Enter your NolanHub Username to reset your password:");
    if (!uname || !uname.trim()) return;
    if (uname.trim().toLowerCase() === ADMIN_USER.toLowerCase()) return alert("Admin password reset is locked.");
    const res = await fetch(DB_URL + "/users.json");
    const data = await res.json();
    const usersList = data ? Object.keys(data).map(k => ({ id: k, ...data[k] })) : [];
    const found = usersList.find(u => (u.username || "").toLowerCase() === uname.trim().toLowerCase());
    if (!found) return alert("Username not found!");
    const newPass = prompt("Hello " + found.username + "! Enter your new password:");
    if (!newPass || newPass.trim().length < 3) return alert("Password must be at least 3 characters.");
    await fetch(DB_URL + "/users/" + found.id + ".json", { method: "PATCH", body: JSON.stringify({ password: newPass.trim() }) });
    alert("Password updated! You can now Sign In.");
};
window.handleAuthSubmit = async function() {
    const uname = (document.getElementById("authUserInp").value || "").trim();
    const pass = (document.getElementById("authPassInp").value || "").trim();
    if (!uname || !pass) return alert("Please enter both your username and password!");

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
            if (exists) return alert("That username is already taken! Please choose another one or Sign In.");

            const newUser = {
                username: uname,
                password: pass,
                secondsSpent: 0,
                moviesWatched: 0,
                seriesWatched: 0,
                songsPlayed: 0,
                favorites: [],
                recentActivity: [],
                joinedAt: new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
                lastActive: Date.now()
            };
            const postRes = await fetch(DB_URL + "/users.json", { method: "POST", body: JSON.stringify(newUser) });
            const postJson = await postRes.json();
            currentUser = { id: postJson.name, username: uname, isAdmin: false };
            localStorage.setItem("nhCurrentUser", JSON.stringify(currentUser));
            enterSite();
        } else {
            const found = usersList.find(u => (u.username || "").toLowerCase() === uname.toLowerCase() && u.password === pass);
            if (!found) return alert("Invalid username or password! Click 'Create Account' if you are new.");
            currentUser = { id: found.id, username: found.username, isAdmin: false };
            localStorage.setItem("nhCurrentUser", JSON.stringify(currentUser));
            enterSite();
        }
    } catch (e) {
        alert("Network error, please try again.");
    }
};

window.logoutUser = function() {
    if (confirm("Sign out of your account (" + (currentUser?.username || "") + ")?")) {
        localStorage.removeItem("nhCurrentUser");
        currentUser = null;
        closeMainModal();
        document.getElementById("authOverlay").style.display = "flex";
    }
};

function enterSite() {
    document.getElementById("authOverlay").style.display = "none";
    const uBtn = document.getElementById("userProfileBtn");
    uBtn.innerText = "👤 " + currentUser.username;
    uBtn.onclick = function() { openUserDashboard(currentUser.id); };
    document.getElementById("adminDashBtn").style.display = isSuperAdmin() ? "inline-block" : "none";
    loadData();
}

// 2. LIVE USER TIME TRACKER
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
// 3. LOAD DATA
async function loadData() {
    try {
        const [mRes, nRes, uRes, iRes] = await Promise.all([
            fetch(DB_URL + "/media.json"),
            fetch(DB_URL + "/news.json"),
            fetch(DB_URL + "/users.json"),
            fetch(DB_URL + "/interpreters.json")
        ]);
        const mData = await mRes.json();
        const nData = await nRes.json();
        const uData = await uRes.json();
        allMedia = mData ? Object.keys(mData).map(k => ({ id: k, ...mData[k] })).reverse() : [];
        allNews = nData ? Object.keys(nData).map(k => ({ id: k, ...nData[k] })).reverse() : [];
        allUsers = uData ? Object.keys(uData).map(k => ({ id: k, ...uData[k] })).reverse() : [];
        allInterpreters = (await iRes.json()) || {};
    } catch (e) { console.error(e); }
    renderAll();
}
async function recordUserActivity(item) {
    if (!currentUser || isSuperAdmin()) return;
    try {
        const res = await fetch(DB_URL + "/users/" + currentUser.id + ".json");
        const u = await res.json();
        if (!u) return;
        const mWatched = (u.moviesWatched || 0) + (item.type === "movie" || !item.type ? 1 : 0);
        const sWatched = (u.seriesWatched || 0) + (item.type === "series" ? 1 : 0);
        const sPlayed = (u.songsPlayed || 0) + (item.type === "music" ? 1 : 0);
        let rec = Array.isArray(u.recentActivity) ? u.recentActivity : [];
        rec = [{ id: item.id, title: item.title, image: item.image, type: item.type || "movie" }, ...rec.filter(x => x.id !== item.id)].slice(0, 6);

        await fetch(DB_URL + "/users/" + currentUser.id + ".json", {
            method: "PATCH",
            body: JSON.stringify({ moviesWatched: mWatched, seriesWatched: sWatched, songsPlayed: sPlayed, recentActivity: rec })
        });
    } catch (e) {}
}

window.toggleFavorite = async function(mediaId) {
    if (!currentUser || isSuperAdmin()) return alert("Sign in with a user account to save favorites!");
    try {
        const res = await fetch(DB_URL + "/users/" + currentUser.id + "/favorites.json");
        let favs = (await res.json()) || [];
        if (!Array.isArray(favs)) favs = [];
        if (favs.includes(mediaId)) {
            favs = favs.filter(x => x !== mediaId);
            alert("Removed from Favorites");
        } else {
            favs.push(mediaId);
            alert("Added to Favorites ❤️");
        }
        await fetch(DB_URL + "/users/" + currentUser.id + "/favorites.json", { method: "PUT", body: JSON.stringify(favs) });
    } catch (e) {}
};

// 4. USER PROFILE & ACTIVITY CARD
window.openUserDashboard = async function(userId, fromAdmin) {
    if (isSuperAdmin() && userId === "admin_nolan") {
        if (confirm("Sign out of NolanHub Admin?")) logoutUser();
        return;
    }
    await loadData();
    const u = allUsers.find(x => x.id === userId);
    if (!u) return;

    const now = Date.now();
    const isOnline = u.lastActive && (now - u.lastActive) < 45000;
    const favCount = Array.isArray(u.favorites) ? u.favorites.length : 0;
    const recentList = Array.isArray(u.recentActivity) ? u.recentActivity : [];
    const initial = (u.username || "U").charAt(0).toUpperCase();

    const modal = document.getElementById("mainModal");
    const body = document.getElementById("mainModalBody");
    body.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
            ${fromAdmin ? `<button class="btn-dark" onclick="openAdminDashboard('users')">← Back to Users</button>` : `<span style="font-size:13px;color:#9ca3af;font-weight:700;">NolanHub Member Profile</span>`}
            <button class="btn-red" onclick="closeMainModal()">✕ Close</button>
        </div>

        <div style="background:linear-gradient(135deg,#1d1035,#121626);border:1px solid rgba(139,92,246,0.35);border-radius:16px;padding:18px;display:flex;align-items:center;gap:16px;margin-bottom:16px;">
            <div style="width:62px;height:62px;border-radius:50%;background:#7c3aed;color:#fff;font-size:26px;font-weight:900;display:flex;align-items:center;justify-content:center;flex-shrink:0;">${initial}</div>
            <div>
                <h2 style="font-size:22px;font-weight:900;color:#fff;margin-bottom:2px;">${u.username}</h2>
                <div style="font-size:12px;color:#cbd5e1;margin-bottom:6px;">NolanHub Member</div>
                <span style="background:${isOnline ? '#7c3aed' : '#374151'};color:#fff;font-size:11px;font-weight:800;padding:3px 12px;border-radius:20px;">${isOnline ? 'Active Now' : 'Offline'}</span>
            </div>
        </div>

        <div style="background:#0c0e14;border:1px solid rgba(255,255,255,0.08);border-radius:14px;padding:14px;margin-bottom:14px;">
            <div style="font-size:14px;font-weight:800;margin-bottom:10px;color:#fff;">Account Information</div>
            <div style="display:flex;justify-content:space-between;font-size:13px;padding:6px 0;border-bottom:1px solid rgba(255,255,255,0.05);">
                <span style="color:#9ca3af;">👤 Username</span><strong style="color:#fff;">${u.username}</strong>
            </div>
            <div style="display:flex;justify-content:space-between;font-size:13px;padding:6px 0;border-bottom:1px solid rgba(255,255,255,0.05);">
                <span style="color:#9ca3af;">📅 Joined Date</span><strong style="color:#fff;">${u.joinedAt || "Dec 2026"}</strong>
            </div>
            <div style="display:flex;justify-content:space-between;font-size:13px;padding:6px 0;">
                <span style="color:#9ca3af;">⏱ Total Time on Site</span><strong style="color:#fbbf24;">${formatDuration(u.secondsSpent)}</strong>
            </div>
        </div>

        <div style="background:#0c0e14;border:1px solid rgba(255,255,255,0.08);border-radius:14px;padding:14px;margin-bottom:14px;">
            <div style="font-size:14px;font-weight:800;margin-bottom:10px;color:#fff;">Activity Summary</div>
            <div style="display:flex;justify-content:space-between;font-size:13px;padding:6px 0;border-bottom:1px solid rgba(255,255,255,0.05);">
                <span style="color:#9ca3af;">🎬 Movies Watched</span><strong style="color:#fff;">${u.moviesWatched || 0}</strong>
            </div>
            <div style="display:flex;justify-content:space-between;font-size:13px;padding:6px 0;border-bottom:1px solid rgba(255,255,255,0.05);">
                <span style="color:#9ca3af;">📺 Series Watched</span><strong style="color:#fff;">${u.seriesWatched || 0}</strong>
            </div>
            <div style="display:flex;justify-content:space-between;font-size:13px;padding:6px 0;border-bottom:1px solid rgba(255,255,255,0.05);">
                <span style="color:#9ca3af;">🎵 Songs Played</span><strong style="color:#fff;">${u.songsPlayed || 0}</strong>
            </div>
            <div style="display:flex;justify-content:space-between;font-size:13px;padding:6px 0;">
                <span style="color:#9ca3af;">❤️ Favorites Saved</span><strong style="color:#f43f5e;">${favCount}</strong>
            </div>
        </div>

        ${recentList.length ? `<div style="margin-bottom:14px;">
            <div style="font-size:14px;font-weight:800;margin-bottom:8px;">Recent Activity</div>
            <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;">
                ${recentList.slice(0, 3).map(r => `<div style="background:#0c0e14;border-radius:10px;overflow:hidden;border:1px solid rgba(255,255,255,0.08);">
                    <img src="${r.image}" style="width:100%;aspect-ratio:16/10;object-fit:cover;">
                    <div style="padding:6px;font-size:11px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${r.title}</div>
                </div>`).join("")}
            </div>
        </div>` : ""}

        ${!fromAdmin ? `<button class="btn-red" style="width:100%;padding:11px;" onclick="logoutUser()">🚪 Sign Out</button>` : ""}
    `;
    modal.style.display = "flex";
};

// 5. PRO ADMIN DASHBOARD
window.openAdminDashboard = async function(tab) {
    if (!isSuperAdmin()) return;
    if (tab) adminTab = tab;
    await loadData();

    const now = Date.now();
    const onlineCount = allUsers.filter(u => u.lastActive && (now - u.lastActive) < 45000).length;
    const moviesCount = allMedia.filter(m => (m.type || "movie") === "movie").length;
    const seriesCount = allMedia.filter(m => m.type === "series").length;
    const songsCount = allMedia.filter(m => m.type === "music").length;
    const totalHours = Math.round(allUsers.reduce((acc, u) => acc + (u.secondsSpent || 0), 0) / 3600);

    const tabsNav = `
        <div style="display:flex;gap:6px;overflow-x:auto;padding-bottom:10px;margin-bottom:16px;border-bottom:1px solid rgba(255,255,255,0.08);">
            <button class="${adminTab === 'dashboard' ? 'btn-red' : 'btn-dark'}" onclick="openAdminDashboard('dashboard')">🏠 Dashboard</button>
            <button class="${adminTab === 'users' ? 'btn-red' : 'btn-dark'}" onclick="openAdminDashboard('users')">👥 Users (${allUsers.length})</button>
            <button class="${adminTab === 'movies' ? 'btn-red' : 'btn-dark'}" onclick="openAdminDashboard('movies')">🎬 Movies (${moviesCount})</button>
            <button class="${adminTab === 'series' ? 'btn-red' : 'btn-dark'}" onclick="openAdminDashboard('series')">📺 Series (${seriesCount})</button>
            <button class="${adminTab === 'music' ? 'btn-red' : 'btn-dark'}" onclick="openAdminDashboard('music')">🎵 Music (${songsCount})</button>
            <button class="${adminTab === 'news' ? 'btn-red' : 'btn-dark'}" onclick="openAdminDashboard('news')">📰 News (${allNews.length})</button>
        </div>
    `;

    let contentHtml = "";
    if (adminTab === "dashboard") {
        contentHtml = `
            <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:10px;margin-bottom:16px;">
                <div style="background:linear-gradient(135deg,#6d28d9,#4c1d95);border-radius:14px;padding:14px;">
                    <div style="font-size:24px;font-weight:900;">${allUsers.length}</div>
                    <div style="font-size:12px;opacity:0.9;">Registered Users (${onlineCount} Online 🟢)</div>
                </div>
                <div style="background:linear-gradient(135deg,#1d4ed8,#1e3a8a);border-radius:14px;padding:14px;">
                    <div style="font-size:24px;font-weight:900;">${moviesCount + seriesCount}</div>
                    <div style="font-size:12px;opacity:0.9;">Movies (${moviesCount}) & Series (${seriesCount})</div>
                </div>
                <div style="background:linear-gradient(135deg,#059669,#065f46);border-radius:14px;padding:14px;">
                    <div style="font-size:24px;font-weight:900;">${songsCount}</div>
                    <div style="font-size:12px;opacity:0.9;">Music Tracks</div>
                </div>
                <div style="background:linear-gradient(135deg,#d97706,#92400e);border-radius:14px;padding:14px;">
                    <div style="font-size:24px;font-weight:900;">${allNews.length}</div>
                    <div style="font-size:12px;opacity:0.9;">News Articles • ${totalHours}h Watch Time</div>
                </div>
            </div>

            <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:8px;margin-bottom:16px;">
                <button class="btn-red" onclick="openAddModal('movie')">+ Add Movie (Single / Multi-Part)</button>
                <button class="btn-red" style="background:#7c3aed;" onclick="openAddModal('series')">+ Add Series (Episodes)</button>
                <button class="btn-red" style="background:#059669;" onclick="openAddModal('music')">+ Add Song</button>
                <button class="btn-dark" onclick="openAddModal('news')">+ Add News</button>
            </div>

            <div style="background:#0c0e14;border:1px solid rgba(255,255,255,0.08);border-radius:14px;padding:14px;">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
                    <span style="font-size:14px;font-weight:800;">Recent Signups (Click user to inspect)</span>
                    <button style="background:none;border:none;color:#8b5cf6;font-size:12px;font-weight:700;cursor:pointer;" onclick="openAdminDashboard('users')">View All →</button>
                </div>
                ${allUsers.slice(0, 5).map(u => `<div onclick="openUserDashboard('${u.id}', true)" style="display:flex;justify-content:space-between;align-items:center;padding:8px;border-radius:8px;background:rgba(255,255,255,0.03);margin-bottom:6px;cursor:pointer;">
                    <div><strong style="color:#fff;font-size:13px;">👤 ${u.username}</strong><div style="font-size:11px;color:#9ca3af;">Joined: ${u.joinedAt || "Recently"}</div></div>
                    <span style="color:#fbbf24;font-size:12px;font-weight:800;">⏱ ${formatDuration(u.secondsSpent)} →</span>
                </div>`).join("") || `<p style="color:#9ca3af;font-size:13px;">No registered users yet.</p>`}
            </div>
        `;
    } else if (adminTab === "users") {
        contentHtml = `
            <p style="font-size:12px;color:#9ca3af;margin-bottom:10px;">Click any user below to view their full activity:</p>
            <div style="max-height:340px;overflow-y:auto;border:1px solid rgba(255,255,255,0.08);border-radius:12px;">
                <table style="width:100%;border-collapse:collapse;font-size:12.5px;text-align:left;">
                    <thead>
                        <tr style="background:#181b26;color:#9ca3af;">
                            <th style="padding:10px;">User</th>
                            <th style="padding:10px;">Joined</th>
                            <th style="padding:10px;">Time</th>
                            <th style="padding:10px;">Status</th>
                            <th style="padding:10px;"></th>
                        </tr>
                    </thead>
                    <tbody>
                        ${allUsers.map(u => {
                            const isOnline = u.lastActive && (now - u.lastActive) < 45000;
                            return `<tr onclick="openUserDashboard('${u.id}', true)" style="border-top:1px solid rgba(255,255,255,0.06);cursor:pointer;">
                                <td style="padding:10px;font-weight:800;color:#fff;">👤 ${u.username}</td>
                                <td style="padding:10px;color:#9ca3af;">${u.joinedAt || "-"}</td>
                                <td style="padding:10px;color:#fbbf24;font-weight:700;">${formatDuration(u.secondsSpent)}</td>
                                <td style="padding:10px;">${isOnline ? '<span style="color:#25D366;font-weight:800;">Active</span>' : '<span style="color:#6b7280;">Offline</span>'}</td>
                                <td style="padding:10px;"><button onclick="event.stopPropagation();deleteEntry('users','${u.id}',true)" style="background:#7f1d1d;color:#fff;border:none;border-radius:6px;padding:3px 7px;font-size:11px;cursor:pointer;">🗑</button></td>
                            </tr>`;
                        }).join("") || `<tr><td colspan="5" style="padding:14px;text-align:center;color:#9ca3af;">No users found.</td></tr>`}
                    </tbody>
                </table>
            </div>
        `;
    } else if (adminTab === "movies" || adminTab === "series" || adminTab === "music") {
        const list = allMedia.filter(m => (m.type || "movie") === (adminTab === "movies" ? "movie" : adminTab));
        contentHtml = `
            <button class="btn-red" style="width:100%;margin-bottom:12px;" onclick="openAddModal('${adminTab === 'movies' ? 'movie' : adminTab}')">+ Add New ${adminTab.toUpperCase()}</button>
            <div style="max-height:320px;overflow-y:auto;display:flex;flex-direction:column;gap:8px;">
                ${list.map(it => {
                    const epCount = Array.isArray(it.parts) ? it.parts.length : 1;
                    return `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;background:#0c0e14;padding:8px 12px;border-radius:10px;border:1px solid rgba(255,255,255,0.08);">
                        <div style="display:flex;align-items:center;gap:10px;min-width:0;">
                            <img src="${it.image}" style="width:40px;height:40px;border-radius:6px;object-fit:cover;flex-shrink:0;">
                            <div style="min-width:0;"><div style="font-weight:800;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${it.title}</div><div style="font-size:11px;color:#9ca3af;">${it.creator || ""} • ${epCount} ${it.type === 'series' ? 'Eps' : 'Part(s)'}</div></div>
                        </div>
                        <div style="display:flex;gap:6px;flex-shrink:0;">
                            ${it.type !== 'music' ? `<button onclick="openAddPartModal('${it.id}')" style="background:#2563eb;color:#fff;border:none;border-radius:6px;padding:5px 9px;font-size:11px;font-weight:700;cursor:pointer;">+ Part/Ep</button>` : ""}
                            <button onclick="deleteEntry('media','${it.id}',true)" style="background:#7f1d1d;color:#fff;border:none;border-radius:6px;padding:5px 9px;font-size:11px;cursor:pointer;">🗑</button>
                        </div>
                    </div>`;
                }).join("") || `<p style="color:#9ca3af;font-size:13px;">No items in this category yet.</p>`}
            </div>
        `;
    } else if (adminTab === "news") {
        contentHtml = `
            <button class="btn-red" style="width:100%;margin-bottom:12px;" onclick="openAddModal('news')">+ Publish New Article</button>
            <div style="max-height:320px;overflow-y:auto;display:flex;flex-direction:column;gap:8px;">
                ${allNews.map(n => `<div style="display:flex;align-items:center;justify-content:space-between;background:#0c0e14;padding:8px 12px;border-radius:10px;border:1px solid rgba(255,255,255,0.08);">
                    <div style="font-weight:800;font-size:13px;flex:1;padding-right:10px;">${n.title}</div>
                    <button onclick="deleteEntry('news','${n.id}',true)" style="background:#7f1d1d;color:#fff;border:none;border-radius:6px;padding:5px 9px;font-size:11px;cursor:pointer;">🗑 Delete</button>
                </div>`).join("") || `<p style="color:#9ca3af;font-size:13px;">No news articles yet.</p>`}
            </div>
        `;
    }

    const modal = document.getElementById("mainModal");
    const body = document.getElementById("mainModalBody");
    body.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
            <h2 style="font-size:20px;font-weight:900;">👑 NolanHub Admin Panel</h2>
            <button class="btn-red" onclick="closeMainModal()">✕ Close</button>
        </div>
        ${tabsNav}
        ${contentHtml}
    `;
    modal.style.display = "flex";
};

window.renderAll = function() {
    const q = (document.getElementById("searchInput")?.value || "").toLowerCase().trim();
    const movies = allMedia.filter(m => (m.type || "movie") !== "music" && (!q || (m.title || "").toLowerCase().includes(q) || (m.creator || "").toLowerCase().includes(q)));
    const songs = allMedia.filter(m => m.type === "music" && (!q || (m.title || "").toLowerCase().includes(q) || (m.creator || "").toLowerCase().includes(q)));

    renderHero(movies.slice(0, 5));
    renderTop10(movies.slice(0, 10));
    renderInterpreters(movies);
    renderMovies(movies);
    renderMusic(songs);
    renderNews(allNews);
    renderLeaderboard();
};
let heroSlideIdx = 0;
let heroSlidesList = [];
let heroAutoTimer = null;

function renderHero(items) {
    const sec = document.getElementById("heroSec");
    if (!sec) return;
    heroSlidesList = Array.isArray(items) ? items : (items ? [items] : []);

    if (!heroSlidesList.length) {
        sec.innerHTML = `<div style="padding:44px 24px;border-radius:18px;background:linear-gradient(135deg,#1b0b10,#12141c);border:1px solid rgba(255,255,255,0.1);text-align:center;">
            <h1 style="font-size:28px;font-weight:900;margin-bottom:8px;">Welcome to NolanHub 🎬🎵</h1>
            <p style="color:#9ca3af;font-size:14px;">Translated movies, series, music & entertainment news in 4K & Full HD!</p>
        </div>`;
        return;
    }

    if (heroSlideIdx >= heroSlidesList.length) heroSlideIdx = 0;
    const item = heroSlidesList[heroSlideIdx];
    const partsCount = Array.isArray(item.parts) ? item.parts.length : 1;
    const heroImg = item.bannerImage || item.image;
    const next1 = heroSlidesList.length > 1 ? heroSlidesList[(heroSlideIdx + 1) % heroSlidesList.length] : null;
    const next2 = heroSlidesList.length > 2 ? heroSlidesList[(heroSlideIdx + 2) % heroSlidesList.length] : null;

    sec.innerHTML = `
        <style>
            .nh-bhb {
                position: relative;
                border-radius: 20px;
                overflow: hidden;
                min-height: 440px;
                background: #0a0c12;
                border: 1px solid rgba(255,255,255,0.12);
                box-shadow: 0 24px 60px rgba(0,0,0,0.9);
                display: flex;
                align-items: center;
            }
            .nh-bhb-art {
                position: absolute;
                top: 0; right: 0; bottom: 0;
                width: 68%;
                background: #0a0c12 center 18%/cover no-repeat;
                transition: background-image 0.5s ease;
            }
            .nh-bhb-art::after {
                content: "";
                position: absolute;
                inset: 0;
                background:
                    linear-gradient(90deg, #0a0c12 0%, rgba(10,12,18,0.88) 22%, rgba(10,12,18,0.15) 55%, rgba(10,12,18,0.25) 100%),
                    linear-gradient(0deg, #0a0c12 0%, transparent 28%);
            }
            .nh-bhb-content {
                position: relative;
                z-index: 3;
                width: 56%;
                padding: 36px 24px 36px 54px;
            }
            .nh-bhb-arrow {
                position: absolute;
                top: 50%;
                transform: translateY(-50%);
                z-index: 5;
                width: 38px;
                height: 38px;
                border-radius: 50%;
                background: rgba(15,18,28,0.75);
                color: #fff;
                border: 1px solid rgba(255,255,255,0.22);
                font-size: 19px;
                cursor: pointer;
                backdrop-filter: blur(6px);
            }
            .nh-bhb-arrow:hover { background: #e50914; border-color: #e50914; }
            .nh-bhb-next {
                position: absolute;
                bottom: 18px;
                right: 22px;
                z-index: 4;
                display: flex;
                gap: 10px;
            }
            .nh-bhb-ncard {
                width: 135px;
                height: 76px;
                border-radius: 10px;
                overflow: hidden;
                position: relative;
                border: 1px solid rgba(255,255,255,0.22);
                cursor: pointer;
                background: #12141c center/cover no-repeat;
                transition: transform 0.2s, border-color 0.2s;
            }
            .nh-bhb-ncard:hover { transform: translateY(-3px); border-color: #e50914; }
            .nh-bhb-ncard span {
                position: absolute;
                inset: 0;
                background: linear-gradient(0deg, rgba(0,0,0,0.92) 15%, transparent 80%);
                display: flex;
                align-items: flex-end;
                padding: 6px 8px;
                font-size: 10.5px;
                font-weight: 800;
                color: #fff;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }
            @media (max-width: 860px) {
                .nh-bhb { flex-direction: column; min-height: auto; }
                .nh-bhb-art { position: relative; width: 100%; aspect-ratio: 16/9; }
                .nh-bhb-art::after { background: linear-gradient(0deg, #0a0c12 4%, rgba(10,12,18,0.2) 55%, transparent 100%); }
                .nh-bhb-content { width: 100%; padding: 14px 18px 22px; margin-top: -28px; }
                .nh-bhb-next { display: none; }
                .nh-bhb-arrow { top: 28%; width: 32px; height: 32px; font-size: 16px; }
            }
        </style>

        <div class="nh-bhb">
            <div class="nh-bhb-art" style="background-image:url('${heroImg}');"></div>

            ${heroSlidesList.length > 1 ? `
                <button class="nh-bhb-arrow" style="left:12px;" onclick="prevHeroSlide()">‹</button>
                <button class="nh-bhb-arrow" style="right:12px;" onclick="nextHeroSlide()">›</button>
            ` : ""}

            <div class="nh-bhb-content">
                <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
                    <span style="background:#e50914;color:#fff;font-size:11px;font-weight:900;padding:4px 10px;border-radius:6px;">🔥 #${heroSlideIdx + 1} TRENDING</span>
                    ${item.genre ? `<span style="background:rgba(255,255,255,0.12);color:#e5e7eb;font-size:11px;font-weight:800;padding:4px 10px;border-radius:6px;">${item.genre}</span>` : ""}
                    <span style="background:rgba(245,158,11,0.16);color:#fbbf24;border:1px solid rgba(245,158,11,0.4);font-size:11px;font-weight:800;padding:3px 9px;border-radius:6px;">4K • HD 1080P</span>
                </div>

                <h1 style="font-size:clamp(24px, 3.6vw, 42px);font-weight:900;color:#fff;line-height:1.1;margin-bottom:10px;letter-spacing:-0.5px;">${item.title}</h1>

                <div style="font-size:13px;color:#d1d5db;margin-bottom:12px;display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                    <span>🎙️ <strong style="color:#fff;">${item.creator || "Translated"}</strong></span>
                    <span>•</span>
                    <span>${item.type === "series" ? `📺 ${partsCount} Episode(s)` : (partsCount > 1 ? `🎬 ${partsCount} Parts` : "🎬 Full Movie")}</span>
                    <span>•</span>
                    <span>👁 ${item.views || 0} views</span>
                </div>

                <p style="font-size:13.5px;color:#cbd5e1;line-height:1.55;margin-bottom:18px;max-width:500px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;">
                    ${item.description || "Stream or download the latest Kinyarwanda-translated movies and series in HD."}
                </p>

                <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
                    <button class="btn-red" style="padding:12px 24px;font-size:14px;border-radius:10px;box-shadow:0 8px 22px rgba(229,9,20,0.5);" onclick="openMediaDetails('${item.id}', 0)">▶ Watch Now</button>
                    <button class="btn-dark" style="padding:12px 18px;font-size:14px;border-radius:10px;" onclick="toggleFavorite('${item.id}')">+ My List</button>
                </div>
            </div>

            ${next1 ? `
                <div class="nh-bhb-next">
                    <div class="nh-bhb-ncard" style="background-image:url('${next1.bannerImage || next1.image}');" onclick="nextHeroSlide()">
                        <span>NEXT: ${next1.title}</span>
                    </div>
                    ${next2 ? `<div class="nh-bhb-ncard" style="background-image:url('${next2.bannerImage || next2.image}');" onclick="heroSlideIdx=(heroSlideIdx+2)%heroSlidesList.length;renderHero(heroSlidesList)">
                        <span>NEXT: ${next2.title}</span>
                    </div>` : ""}
                </div>
            ` : ""}
        </div>
    `;

    if (!heroAutoTimer && heroSlidesList.length > 1) {
        heroAutoTimer = setInterval(() => {
            if (heroSlidesList.length > 1 && !document.hidden) {
                heroSlideIdx = (heroSlideIdx + 1) % heroSlidesList.length;
                renderHero(heroSlidesList);
            }
        }, 6000);
    }
}
window.nextHeroSlide = function() {
    if (!heroSlidesList.length) return;
    heroSlideIdx = (heroSlideIdx + 1) % heroSlidesList.length;
    renderHero(heroSlidesList);
};

window.prevHeroSlide = function() {
    if (!heroSlidesList.length) return;
    heroSlideIdx = (heroSlideIdx - 1 + heroSlidesList.length) % heroSlidesList.length;
    renderHero(heroSlidesList);
};

function renderTop10(items) {
    const sec = document.getElementById("top10Sec");
    if (!sec || !items.length) { if (sec) sec.innerHTML = ""; return; }
    sec.innerHTML = `<div style="display:flex;align-items:center;gap:12px;margin-bottom:14px;">
        <span style="font-size:38px;font-weight:900;color:transparent;-webkit-text-stroke:2px #e50914;">TOP 10</span>
        <span style="font-size:12px;font-weight:800;letter-spacing:2px;color:#e5e7eb;">CONTENTS<br>TODAY</span>
    </div>
    <div style="display:flex;gap:16px;overflow-x:auto;padding-bottom:10px;">
        ${items.map((it, idx) => `<div onclick="openMediaDetails('${it.id}', 0)" style="position:relative;padding-left:38px;flex-shrink:0;cursor:pointer;">
            <span style="position:absolute;left:0;bottom:-8px;font-size:110px;font-weight:900;line-height:0.85;color:#08090c;-webkit-text-stroke:2px #e50914;">${idx + 1}</span>
            <img src="${it.image}" style="position:relative;z-index:2;width:130px;height:190px;border-radius:10px;object-fit:cover;border:1px solid rgba(255,255,255,0.12);">
        </div>`).join("")}
    </div>`;
}
function renderInterpreters(movies) {
    const sec = document.getElementById("interpretersSec");
    if (!sec) return;

    const map = {};
    movies.forEach(m => {
        const name = (m.creator || "").trim();
        if (!name) return;
        if (!map[name]) {
            const key = name.toLowerCase().replace(/[^a-z0-9]/g, "_");
            const savedPhoto = allInterpreters[key]?.photo || "";
            map[name] = { name, count: 0, photo: savedPhoto };
        }
        map[name].count += 1;
    });

    const list = Object.values(map).sort((a, b) => b.count - a.count);
    if (!list.length) {
        sec.innerHTML = "";
        return;
    }

    const totalTitles = movies.length;

    sec.innerHTML = `
        <style>
            .nh-icards-row { display: flex; gap: 14px; overflow-x: auto; padding-bottom: 10px; scrollbar-width: thin; }
            .nh-icard-all {
                flex-shrink: 0;
                width: 155px;
                min-height: 185px;
                border-radius: 16px;
                background: linear-gradient(155deg, #e50914 0%, #8b0000 100%);
                border: 1.5px solid rgba(255,255,255,0.28);
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                text-align: center;
                padding: 14px;
                cursor: pointer;
                box-shadow: 0 10px 26px rgba(229,9,20,0.4);
                transition: transform 0.2s;
            }
            .nh-icard-all:hover { transform: translateY(-3px); }
            .nh-icard {
                position: relative;
                flex-shrink: 0;
                width: 155px;
                min-height: 185px;
                border-radius: 16px;
                overflow: hidden;
                background: #141722;
                border: 1px solid rgba(255,255,255,0.12);
                display: flex;
                flex-direction: column;
                justify-content: flex-end;
                cursor: pointer;
                transition: transform 0.2s, border-color 0.2s, box-shadow 0.2s;
            }
            .nh-icard:hover, .nh-icard.active {
                transform: translateY(-3px);
                border-color: #fbbf24;
                box-shadow: 0 10px 26px rgba(251,191,36,0.28);
            }
            .nh-icard-img {
                position: absolute;
                inset: 0;
                width: 100%;
                height: 100%;
                object-fit: cover;
                object-position: center top;
            }
            .nh-icard-ov {
                position: absolute;
                inset: 0;
                background: linear-gradient(0deg, #090b10 10%, rgba(9,11,16,0.45) 55%, rgba(9,11,16,0.1) 100%);
            }
            .nh-icard-badge {
                position: absolute;
                top: 8px;
                right: 8px;
                z-index: 3;
                background: rgba(15,18,28,0.85);
                border: 1px solid rgba(251,191,36,0.5);
                color: #fbbf24;
                font-size: 10.5px;
                font-weight: 900;
                padding: 3px 8px;
                border-radius: 8px;
            }
            .nh-icard-info {
                position: relative;
                z-index: 2;
                padding: 12px;
            }
            @media (max-width: 768px) {
                .nh-icard-all, .nh-icard { width: 132px; min-height: 160px; border-radius: 14px; }
                .nh-icard-info { padding: 9px; }
            }
        </style>

        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;flex-wrap:wrap;gap:8px;">
            <div style="font-size:13.5px;font-weight:800;color:#cbd5e1;display:flex;align-items:center;gap:6px;">
                <span>🎙️</span> <span>Top Rwandan Interpreters</span>
            </div>
            ${isSuperAdmin() ? `<button class="btn-dark" style="padding:5px 12px;font-size:11.5px;" onclick="openInterpreterPhotoModal()">🖼️ Edit Interpreter Photos</button>` : ""}
        </div>

        <div class="nh-icards-row">
            <div class="nh-icard-all" onclick="selectInterpreter('ALL')">
                <div style="width:44px;height:44px;border-radius:50%;background:rgba(255,255,255,0.2);display:flex;align-items:center;justify-content:center;font-size:22px;margin-bottom:10px;">🎙️</div>
                <div style="font-size:14.5px;font-weight:900;color:#fff;margin-bottom:3px;">All Interpreters</div>
                <div style="font-size:11px;color:rgba(255,255,255,0.85);font-weight:700;">All Voices • ${totalTitles} Titles</div>
            </div>

            ${list.map((it, idx) => {
                const isAct = activeInterpreter === it.name;
             const fallbackAvatar = "https://unsplash.com";
                return `<div class="nh-icard ${isAct ? 'active' : ''}" onclick="selectInterpreter('${it.name.replace(/'/g, "\\'")}')">
                    <img class="nh-icard-img" src="${it.photo || fallbackAvatar}" alt="${it.name}">
                    <div class="nh-icard-ov"></div>
                    <span class="nh-icard-badge">${idx < 2 ? '★ #' + (idx + 1) : '🎙️'}</span>
                    <div class="nh-icard-info">
                        <div style="font-size:14px;font-weight:900;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${it.name}</div>
                        <div style="font-size:11px;color:#cbd5e1;font-weight:700;margin-top:3px;border-top:1px solid rgba(255,255,255,0.12);padding-top:4px;">${it.count} Film(s)</div>
                    </div>
                </div>`;
            }).join("")}
        </div>
    `;
}

window.openInterpreterPhotoModal = function() {
    const names = [...new Set(allMedia.filter(m => (m.type || "movie") !== "music").map(m => (m.creator || "").trim()).filter(Boolean))];
    const modal = document.getElementById("mainModal");
    const body = document.getElementById("mainModalBody");
    body.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
            <h3 style="font-size:18px;font-weight:900;">🖼️ Set Interpreter Photos</h3>
            <button class="btn-red" onclick="closeMainModal()">✕ Close</button>
        </div>
        <p style="font-size:12.5px;color:#9ca3af;margin-bottom:12px;">Paste a portrait photo URL for each interpreter:</p>
        ${names.map(n => {
            const key = n.toLowerCase().replace(/[^a-z0-9]/g, "_");
            const cur = allInterpreters[key]?.photo || "";
            return `<div style="margin-bottom:10px;">
                <label style="display:block;font-size:12px;font-weight:800;color:#fbbf24;margin-bottom:4px;">🎙️ ${n}</label>
                <input class="inp nh-iphoto-inp" data-key="${key}" data-name="${n}" value="${cur}" placeholder="Photo URL for ${n}...">
            </div>`;
        }).join("")}
        <button class="btn-red" style="width:100%;padding:11px;" onclick="saveInterpreterPhotos()">Save Photos</button>
    `;
    modal.style.display = "flex";
};

window.saveInterpreterPhotos = async function() {
    const inputs = document.querySelectorAll(".nh-iphoto-inp");
    const updates = {};
    inputs.forEach(inp => {
        updates[inp.dataset.key] = { name: inp.dataset.name, photo: inp.value.trim() };
    });
    await fetch(DB_URL + "/interpreters.json", { method: "PATCH", body: JSON.stringify(updates) });
    closeMainModal();
    loadData();
};
function renderMovies(movies) {
    const pills = document.getElementById("interpreterPills");
    const grid = document.getElementById("moviesGrid");
    if (!grid) return;

    const mainTabs = [
        { id: "ALL", label: "🎬 All" },
        { id: "NEW", label: "🆕 New" },
        { id: "ACTION", label: "💥 Action" },
        { id: "SERIES", label: "📺 Series" },
        { id: "HORROR", label: "👻 Horror" },
        { id: "ROMANCE", label: "❤️ Romance" }
    ];

     if (pills) {
        pills.innerHTML = mainTabs.map(t => `<button class="pill ${activeMovieTab === t.id ? 'active' : ''}" onclick="activeMovieTab='${t.id}';renderAll()">${t.label}</button>`).join("");
    }
    let filtered = movies.slice();
    if (activeMovieTab === "NEW") filtered = filtered.slice(0, 12);
    else if (activeMovieTab === "SERIES") filtered = filtered.filter(m => m.type === "series");
    else if (activeMovieTab === "ACTION") filtered = filtered.filter(m => (m.genre || "").toUpperCase().includes("ACTION"));
    else if (activeMovieTab === "HORROR") filtered = filtered.filter(m => (m.genre || "").toUpperCase().includes("HORROR"));
    else if (activeMovieTab === "ROMANCE") filtered = filtered.filter(m => (m.genre || "").toUpperCase().includes("ROMANCE"));

    if (activeInterpreter !== "ALL") {
        filtered = filtered.filter(m => m.creator === activeInterpreter);
    }

    if (!filtered.length) {
        grid.innerHTML = `<p style="color:#9ca3af;font-size:14px;">No movies or series found in this category.</p>`;
        return;
    }

    grid.innerHTML = filtered.map(m => {
        const partsCount = Array.isArray(m.parts) ? m.parts.length : 1;
        const badgeText = m.type === "series" ? `📺 SEASON (${partsCount} EPS)` : (partsCount > 1 ? `🎬 ${partsCount} PARTS` : (m.genre || m.creator || "HD"));
        return `<div class="card">
            <div class="card-poster" onclick="openMediaDetails('${m.id}', 0)">
                <span class="card-badge">${badgeText}</span>
                <img src="${m.image}" loading="lazy">
            </div>
            <div class="card-body">
                <div>
                    <div class="card-title">${m.title}</div>
                    <div class="card-meta">${m.creator || "Translated"} • 👁 ${m.views || 0}</div>
                </div>
                <div class="card-btns">
                    <button class="btn-red" onclick="openMediaDetails('${m.id}', 0)">▶ Watch</button>
                    <button class="btn-dark" onclick="toggleFavorite('${m.id}')">❤️</button>
                </div>
            </div>
        </div>`;
    }).join("");
}
function renderMusic(songs) {
    const box = document.getElementById("musicMaster");
    if (!box) return;

    const musicTabs = [
        { id: "ALL", label: "🎵 All Music" },
        { id: "NEW", label: "🆕 New" },
        { id: "POPULAR", label: "⭐ Popular" },
        { id: "HIPHOP", label: "🎤 Hip Hop / Trap" },
        { id: "RNB", label: "💜 R&B" },
        { id: "AFROBEATS", label: "🌍 Afrobeats" }
    ];

    const tabsHtml = `<div style="display:flex;gap:8px;overflow-x:auto;padding-bottom:10px;margin-bottom:14px;">
        ${musicTabs.map(t => `<button class="pill ${activeMusicTab === t.id ? 'active' : ''}" onclick="activeMusicTab='${t.id}';renderAll()">${t.label}</button>`).join("")}
    </div>`;

    let filtered = songs.slice();
    if (activeMusicTab === "NEW") filtered = filtered.slice(0, 12);
    else if (activeMusicTab === "POPULAR") filtered.sort((a, b) => (b.views || 0) - (a.views || 0));
    else if (activeMusicTab !== "ALL") {
        filtered = filtered.filter(s => (s.genre || "").toUpperCase().replace(/[^A-Z]/g, "").includes(activeMusicTab));
    }

    if (!songs.length) {
        box.innerHTML = tabsHtml + `<p style="color:#9ca3af;font-size:14px;">No songs added yet. Use Admin Dashboard (+ Song) to upload!</p>`;
        return;
    }

    const top10Songs = songs.slice().sort((a, b) => (b.views || 0) - (a.views || 0)).slice(0, 10);

    box.innerHTML = `
        ${tabsHtml}
        <style>
            .nh-mhub-wrap { display: grid; grid-template-columns: 1.75fr 1fr; gap: 20px; align-items: start; }
            .nh-mhub-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(165px, 1fr)); gap: 14px; }
            .nh-t10-songs { background: linear-gradient(160deg, #1b0b10 0%, #11131b 60%, #0c0e14 100%); border: 1px solid rgba(245,158,11,0.3); border-radius: 16px; padding: 18px; }
            @media (max-width: 860px) {
                .nh-mhub-wrap { grid-template-columns: 1fr; gap: 18px; }
                .nh-mhub-grid { grid-template-columns: repeat(2, 1fr); gap: 10px; }
            }
        </style>
        <div class="nh-mhub-wrap">
            <div>
                ${filtered.length ? `<div class="nh-mhub-grid">
                    ${filtered.map(s => `<div class="card">
                        <div class="card-poster" style="aspect-ratio:1/1;" onclick="playSong('${s.id}','audio')">
                            <span class="card-badge">${s.genre || '🎵 HQ'}</span>
                            <img src="${s.image}" loading="lazy">
                        </div>
                        <div class="card-body">
                            <div>
                                <div class="card-title">${s.title}</div>
                                <div class="card-meta">${s.creator || "Artist"}</div>
                            </div>
                            <div class="card-btns">
                                <button class="btn-red" onclick="playSong('${s.id}','audio')">▶ Play</button>
                                <button class="btn-dark" onclick="toggleFavorite('${s.id}')">❤️</button>
                            </div>
                        </div>
                    </div>`).join("")}
                </div>` : `<p style="color:#9ca3af;font-size:14px;">No songs found in this category yet.</p>`}
            </div>

            <div class="nh-t10-songs">
                <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;padding-bottom:12px;border-bottom:1px solid rgba(255,255,255,0.08);">
                    <div>
                        <div style="font-size:21px;font-weight:900;color:#fff;line-height:1.15;">👑 Top 10 <span style="color:#fbbf24;display:block;font-size:25px;">Songs</span></div>
                        <div style="font-size:11.5px;color:#9ca3af;margin-top:3px;">Trending tracks in Rwanda</div>
                    </div>
                    <div style="font-size:40px;">🎧</div>
                </div>
                <div style="display:flex;flex-direction:column;gap:8px;">
                    ${top10Songs.map((s, idx) => `<div onclick="playSong('${s.id}','audio')" style="display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:10px;background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.05);cursor:pointer;">
                        <span style="width:24px;height:24px;border-radius:50%;background:#e50914;color:#fff;font-size:12px;font-weight:900;display:flex;align-items:center;justify-content:center;flex-shrink:0;">${idx + 1}</span>
                        <div style="flex:1;min-width:0;">
                            <div style="font-size:13px;font-weight:800;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${s.title}</div>
                            <div style="font-size:11px;color:#9ca3af;">${s.creator || "Artist"}</div>
                        </div>
                        <span style="color:#fbbf24;font-size:13px;">▶</span>
                    </div>`).join("")}
                </div>
            </div>
        </div>
    `;
}
function renderNews(newsList) {
    const box = document.getElementById("newsMaster");
    if (!box) return;

    const newsTabs = [
        { id: "ALL", label: "📰 All News" },
        { id: "LOCAL", label: "🔥 Local Showbiz" },
        { id: "INTERNATIONAL", label: "🌍 International" },
        { id: "CINEMA", label: "🎬 Cinema" },
        { id: "PARTY", label: "🎉 Parties & Events" },
        { id: "MUSIC", label: "🎵 Music" }
    ];

    const tabsHtml = `<div style="display:flex;gap:8px;overflow-x:auto;padding-bottom:10px;margin-bottom:14px;">
        ${newsTabs.map(t => `<button class="pill ${activeNewsTab === t.id ? 'active' : ''}" onclick="activeNewsTab='${t.id}';renderAll()">${t.label}</button>`).join("")}
    </div>`;

    let filtered = newsList.slice();
    if (activeNewsTab !== "ALL") {
        filtered = filtered.filter(n => (n.category || "LOCAL").toUpperCase().includes(activeNewsTab));
    }

    if (!newsList.length) {
        box.innerHTML = tabsHtml + `<p style="color:#9ca3af;font-size:14px;">No entertainment news published yet. Use Admin Dashboard (+ News) to post!</p>`;
        return;
    }

    const heroItem = filtered[0] || newsList[0];
    const subItems = filtered.slice(1, 4);
    const top5News = newsList.slice(0, 5);
    const tickerText = newsList.slice(0, 5).map(n => "⚡ " + n.title).join("   •   ");

    box.innerHTML = `
        <style>
            @keyframes nhNewsMarquee { 0% { transform: translateX(0%); } 100% { transform: translateX(-50%); } }
            .nh-ticker-bar { background: linear-gradient(90deg, #270811 0%, #141724 50%, #241709 100%); border: 1px solid rgba(251,191,36,0.35); border-radius: 12px; padding: 9px 14px; margin-bottom: 14px; display: flex; align-items: center; gap: 12px; overflow: hidden; }
            .nh-ticker-tag { background: #e50914; color: #fff; font-size: 10.5px; font-weight: 900; padding: 4px 10px; border-radius: 6px; white-space: nowrap; flex-shrink: 0; }
            .nh-ticker-track { display: inline-block; white-space: nowrap; font-size: 12.5px; font-weight: 700; color: #f3f4f6; animation: nhNewsMarquee 24s linear infinite; }
            .nh-nhub-wrap { display: grid; grid-template-columns: 1.7fr 1fr; gap: 20px; align-items: start; }
            .nh-nhero { position: relative; min-height: 360px; border-radius: 18px; overflow: hidden; background: #12141c center/cover no-repeat; border: 1px solid rgba(255,255,255,0.12); display: flex; align-items: flex-end; cursor: pointer; margin-bottom: 14px; box-shadow: 0 16px 40px rgba(0,0,0,0.75); }
            .nh-nhero-ov { position: absolute; inset: 0; background: linear-gradient(0deg, rgba(8,9,12,0.98) 4%, rgba(8,9,12,0.62) 48%, rgba(8,9,12,0.12) 100%); }
            .nh-n3grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }
            .nh-t5-news { background: linear-gradient(160deg, #1b0b10 0%, #11131b 60%, #0c0e14 100%); border: 1px solid rgba(245,158,11,0.3); border-radius: 18px; padding: 18px; }
            @media (max-width: 860px) {
                .nh-nhub-wrap { grid-template-columns: 1fr; gap: 18px; }
                .nh-nhero { min-height: 290px; }
                .nh-n3grid { grid-template-columns: 1fr; gap: 10px; }
            }
        </style>
        <div class="nh-ticker-bar">
            <span class="nh-ticker-tag">⚡ BREAKING</span>
            <div style="overflow:hidden;flex:1;">
                <div class="nh-ticker-track">${tickerText}   •   ${tickerText}</div>
            </div>
        </div>
        ${tabsHtml}
        <div class="nh-nhub-wrap">
            <div>
                <div class="nh-nhero" style="background-image:url('${heroItem.image || 'https://unsplash.com'}');" onclick="openNewsReader('${heroItem.id}')">
                    <div class="nh-nhero-ov"></div>
                    <div style="position:relative;z-index:2;padding:24px;width:100%;">
                        <div style="display:flex;gap:8px;align-items:center;margin-bottom:10px;">
                            <span style="background:#e50914;color:#fff;font-size:11px;font-weight:900;padding:4px 10px;border-radius:6px;">🔥 ${heroItem.category || 'LOCAL SHOWBIZ'}</span>
                            <span style="background:rgba(255,255,255,0.14);color:#fbbf24;font-size:11px;font-weight:800;padding:4px 10px;border-radius:6px;">FEATURED STORY</span>
                        </div>
                        <h3 style="font-size:clamp(20px,2.6vw,27px);font-weight:900;color:#fff;line-height:1.22;margin-bottom:8px;">${heroItem.title}</h3>
                        <p style="font-size:13.5px;color:#d1d5db;line-height:1.5;margin-bottom:14px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;">${heroItem.body || ''}</p>
                        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;">
                            <span style="font-size:12px;color:#9ca3af;font-weight:700;">NolanHub Editorial • ${heroItem.date || 'Today'}</span>
                            <button class="btn-red" style="padding:9px 18px;font-size:13px;">Read Full Story →</button>
                        </div>
                    </div>
                </div>
                ${subItems.length ? `<div class="nh-n3grid">
                    ${subItems.map(n => `<div class="card" style="cursor:pointer;" onclick="openNewsReader('${n.id}')">
                        <div style="position:relative;">
                            <img src="${n.image || 'https://unsplash.com'}" style="width:100%;aspect-ratio:16/10;object-fit:cover;display:block;">
                            <span style="position:absolute;top:8px;left:8px;background:rgba(229,9,20,0.92);color:#fff;font-size:9.5px;font-weight:900;padding:3px 8px;border-radius:6px;">${n.category || 'SHOWBIZ'}</span>
                        </div>
                        <div class="card-body">
                            <div class="card-title" style="white-space:normal;font-size:13.5px;line-height:1.35;margin-bottom:6px;">${n.title}</div>
                            <div style="display:flex;align-items:center;justify-content:space-between;margin-top:auto;">
                                <span style="font-size:11px;color:#9ca3af;">${n.date || 'Trending'}</span>
                                <span style="font-size:11px;font-weight:800;color:#e50914;">Read →</span>
                            </div>
                        </div>
                    </div>`).join("")}
                </div>` : ""}
            </div>
            <div class="nh-t5-news">
                <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;padding-bottom:12px;border-bottom:1px solid rgba(255,255,255,0.08);">
                    <div>
                        <div style="font-size:20px;font-weight:900;color:#fff;line-height:1.15;">🔥 Top 5 <span style="color:#fbbf24;display:block;font-size:23px;">Trending Stories</span></div>
                        <div style="font-size:11.5px;color:#9ca3af;margin-top:3px;">Hot takes & showbiz highlights</div>
                    </div>
                    <div style="font-size:36px;">📰</div>
                </div>
                <div style="display:flex;flex-direction:column;gap:10px;">
                    ${top5News.map((n, idx) => `<div onclick="openNewsReader('${n.id}')" style="display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:12px;background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.06);cursor:pointer;">
                        <span style="font-size:16px;font-weight:900;color:#e50914;width:22px;flex-shrink:0;">0${idx + 1}</span>
                        <img src="${n.image || 'https://unsplash.com'}" style="width:46px;height:46px;border-radius:8px;object-fit:cover;flex-shrink:0;">
                        <div style="flex:1;min-width:0;">
                            <div style="font-size:13px;font-weight:800;color:#f3f4f6;line-height:1.3;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;">${n.title}</div>
                            <div style="font-size:10.5px;color:#fbbf24;font-weight:700;margin-top:2px;">${n.category || 'SHOWBIZ'} • ${n.date || 'Today'}</div>
                        </div>
                    </div>`).join("")}
                </div>
            </div>
        </div>
    `;
}
function toEmbedUrl(url) {
    if (!url) return "";
    const m = url.match(/\/d\/([a-zA-Z0-9_-]+)/) || url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
    if (m && m[1]) return "https://" + "drive." + "google.com" + "/file/d/" + m[1] + "/preview";
    return url;
}

// 6. MULTI-SEASON SERIES & MULTI-PART MOVIES (PART A, B, C) WATCH / DOWNLOAD HUB
window.openMediaDetails = function(id, partIndex, selectedSeason) {
    const item = allMedia.find(m => m.id === id);
    if (!item) return;

    fetch(DB_URL + "/media/" + id + "/views.json", { method: "PUT", body: JSON.stringify((item.views || 0) + 1) });
    recordUserActivity(item);

    const allParts = (Array.isArray(item.parts) && item.parts.length)
        ? item.parts.map(p => ({ season: p.season || "Season 1", label: p.label || "Part A", link: p.link || "" }))
        : [{ season: "Season 1", label: item.type === "series" ? "Episode 1" : "Part A", link: item.link || "" }];

    const seasons = [...new Set(allParts.map(p => p.season))];
    const activeSeason = (selectedSeason && seasons.includes(selectedSeason)) ? selectedSeason : seasons[0];
    const visibleParts = item.type === "series" ? allParts.filter(p => p.season === activeSeason) : allParts;

    const activeIdx = Math.min(Math.max(0, Number(partIndex) || 0), visibleParts.length - 1);
    const activePart = visibleParts[activeIdx];
    const embed = toEmbedUrl(activePart.link);
    const isEmbed = embed.includes("/preview") || embed.includes("youtube.com") || embed.includes("youtu.be");

    const modal = document.getElementById("mainModal");
    const body = document.getElementById("mainModalBody");
    body.innerHTML = `
        <div style="position:relative;border-radius:14px;overflow:hidden;margin-bottom:14px;background:#0a0c12;">
            <div style="background:#000;aspect-ratio:16/9;width:100%;">
                ${isEmbed
                    ? `<iframe src="${embed}" style="width:100%;height:100%;border:none;" allow="autoplay;fullscreen" allowfullscreen></iframe>`
                    : `<video controls autoplay style="width:100%;height:100%;"><source src="${activePart.link}"></video>`}
            </div>
            <button class="btn-red" style="position:absolute;top:10px;right:10px;z-index:5;" onclick="closeMainModal()">✕ Close</button>
        </div>

        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px;">
            <h2 style="font-size:24px;font-weight:900;color:#fff;margin:0;">${item.title}</h2>
            ${item.genre ? `<span style="background:#e50914;color:#fff;font-size:11px;font-weight:900;padding:4px 10px;border-radius:6px;text-transform:uppercase;">${item.genre}</span>` : ""}
            ${item.type === "series" ? `<span style="background:#f59e0b;color:#000;font-size:11px;font-weight:900;padding:4px 10px;border-radius:6px;text-transform:uppercase;">${seasons.length} SEASON(S)</span>` : ""}
        </div>

        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-bottom:16px;">
            <div style="display:inline-flex;align-items:center;gap:8px;background:#1a1d29;border:1px solid rgba(255,255,255,0.12);padding:6px 14px;border-radius:20px;font-size:13px;font-weight:800;color:#fff;">
                <span>🎙️</span> <span>${item.creator || "Translated"}</span>
            </div>
            <button class="btn-dark" style="padding:7px 14px;font-size:12.5px;" onclick="toggleFavorite('${item.id}')">❤️ Save to Favorites</button>
        </div>

        ${item.type === "series" && seasons.length > 0 ? `
            <div style="display:flex;gap:8px;overflow-x:auto;padding-bottom:10px;margin-bottom:12px;border-bottom:1px solid rgba(255,255,255,0.08);">
                ${seasons.map(s => `<button class="${s === activeSeason ? 'btn-red' : 'btn-dark'}" style="padding:7px 14px;font-size:12.5px;white-space:nowrap;" onclick="openMediaDetails('${item.id}', 0, '${s.replace(/'/g, "\\'")}')">📺 ${s}</button>`).join("")}
            </div>
        ` : ""}

        <div style="font-size:16px;font-weight:900;color:#fff;margin-bottom:10px;">Watch / Download ${item.type === "series" ? `(${activeSeason})` : ""}</div>
        <div style="display:flex;flex-direction:column;gap:10px;">
            ${visibleParts.map((p, idx) => {
                const isPlaying = idx === activeIdx;
                return `<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;background:${isPlaying ? 'rgba(229,9,20,0.12)' : '#141722'};border:1px solid ${isPlaying ? '#e50914' : 'rgba(255,255,255,0.09)'};border-radius:12px;padding:12px 14px;">
                    <div style="font-size:14.5px;font-weight:800;color:#fff;">${p.label} ${isPlaying ? '<span style="font-size:11px;color:#ff4d56;margin-left:6px;">(Now Playing)</span>' : ''}</div>
                    <div style="display:flex;gap:8px;flex-shrink:0;">
                        <button class="btn-red" style="padding:8px 14px;font-size:13px;" onclick="openMediaDetails('${item.id}', ${idx}, '${activeSeason.replace(/'/g, "\\'")}')">▶ Watch</button>
                        <a href="${p.link || '#'}" target="_blank" class="btn-dark" style="padding:8px 14px;font-size:13px;text-decoration:none;">⬇ Download</a>
                    </div>
                </div>`;
            }).join("")}
        </div>
    `;
    modal.style.display = "flex";
};
window.playSong = function(id, mode) {
    const songs = allMedia.filter(m => m.type === "music");
    const curIndex = songs.findIndex(m => m.id === id);
    const item = songs[curIndex] || allMedia.find(m => m.id === id);
    if (!item) return;

    fetch(DB_URL + "/media/" + id + "/views.json", { method: "PUT", body: JSON.stringify((item.views || 0) + 1) });
    recordUserActivity(item);

    const isAudio = mode === "audio";
    const targetUrl = (isAudio && item.audioLink) ? item.audioLink : (item.link || "");
    const embed = toEmbedUrl(targetUrl);
    const isEmbed = embed.includes("/preview") || embed.includes("youtube.com") || embed.includes("youtu.be");

    const prevSong = songs.length > 1 ? songs[(curIndex - 1 + songs.length) % songs.length] : null;
    const nextSong = songs.length > 1 ? songs[(curIndex + 1) % songs.length] : null;
    const upNextList = songs.filter(s => s.id !== item.id).slice(0, 4);
    const shareMsg = encodeURIComponent("🎵 Listen to " + item.title + " by " + (item.creator || "Artist") + " on NolanHub:\nhttps://github.io");

    const modal = document.getElementById("mainModal");
    const body = document.getElementById("mainModalBody");
    body.innerHTML = `
        <style>
            @keyframes nhEqBounce { 0%, 100% { transform: scaleY(0.28); } 50% { transform: scaleY(1); } }
            .nh-eq-bar { width: 4px; height: 34px; border-radius: 3px; background: linear-gradient(180deg, #fbbf24 0%, #e50914 100%); animation: nhEqBounce 0.9s ease-in-out infinite; }
            .nh-splayer-grid { display: grid; grid-template-columns: ${upNextList.length ? '1.35fr 1fr' : '1fr'}; gap: 16px; align-items: start; }
            @media (max-width: 768px) { .nh-splayer-grid { grid-template-columns: 1fr; } }
        </style>

        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
            <span style="font-size:12px;font-weight:800;color:#fbbf24;letter-spacing:0.5px;">🎧 NOLANHUB STUDIO PLAYER</span>
            <button class="btn-red" onclick="closeMainModal()">✕ Close</button>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:14px;">
            <button class="${isAudio ? 'btn-red' : 'btn-dark'}" onclick="playSong('${id}','audio')">🎵 Audio Mode</button>
            <button class="${!isAudio ? 'btn-red' : 'btn-dark'}" onclick="playSong('${id}','video')">🎬 Video Mode</button>
        </div>

        ${isAudio ? `
            <div class="nh-splayer-grid">
                <div style="background:radial-gradient(circle at 20% 20%, rgba(229,9,20,0.24), transparent 60%), linear-gradient(155deg,#19121e,#0b0d14);border:1px solid rgba(229,9,20,0.35);border-radius:16px;padding:16px;box-shadow:0 14px 35px rgba(0,0,0,0.75);">
                    <div style="display:flex;align-items:center;gap:14px;margin-bottom:14px;">
                        <div style="position:relative;flex-shrink:0;">
                            <img src="${item.image}" style="width:86px;height:86px;border-radius:14px;object-fit:cover;border:1.5px solid rgba(251,191,36,0.5);box-shadow:0 8px 20px rgba(0,0,0,0.6);">
                            <span style="position:absolute;top:-6px;left:-6px;background:#11131b;border:1px solid #fbbf24;color:#fbbf24;font-size:9px;font-weight:900;padding:2px 6px;border-radius:6px;">🔥 TOP RWANDA</span>
                        </div>
                        <div style="min-width:0;">
                            <h3 style="font-size:20px;font-weight:900;color:#fff;margin-bottom:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${item.title}</h3>
                            <div style="font-size:13px;color:#cbd5e1;margin-bottom:6px;">${item.creator || "Rwandan Artist"} • <span style="color:#fbbf24;">NolanHub Music</span></div>
                            <div style="display:flex;gap:6px;flex-wrap:wrap;">
                                <span style="background:rgba(255,255,255,0.08);font-size:10px;font-weight:800;padding:3px 8px;border-radius:6px;color:#e5e7eb;">320kbps MP3</span>
                                <span style="background:rgba(229,9,20,0.2);font-size:10px;font-weight:800;padding:3px 8px;border-radius:6px;color:#ff5c66;">HQ AUDIO</span>
                            </div>
                        </div>
                    </div>

                    <div style="display:flex;align-items:flex-end;justify-content:center;gap:4px;height:38px;margin-bottom:12px;padding:4px 0;">
                        ${Array.from({ length: 28 }).map((_, i) => `<span class="nh-eq-bar" style="animation-delay:${(i % 7) * 0.12}s;"></span>`).join("")}
                    </div>

                    <div style="background:#07080c;border-radius:12px;overflow:hidden;height:96px;border:1px solid rgba(255,255,255,0.08);margin-bottom:12px;">
                        ${isEmbed
                            ? `<iframe src="${embed}" style="width:100%;height:145px;margin-top:-26px;border:none;" allow="autoplay;fullscreen"></iframe>`
                            : `<audio controls autoplay style="width:100%;margin-top:22px;"><source src="${targetUrl}"></audio>`}
                    </div>

                    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                        <div style="display:flex;gap:6px;">
                            ${prevSong ? `<button class="btn-dark" style="padding:8px 12px;" onclick="playSong('${prevSong.id}','audio')" title="Previous">⏮</button>` : ""}
                            ${nextSong ? `<button class="btn-dark" style="padding:8px 12px;" onclick="playSong('${nextSong.id}','audio')" title="Next">⏭</button>` : ""}
                            <button class="btn-dark" style="padding:8px 12px;" onclick="toggleFavorite('${item.id}')">❤️</button>
                        </div>
                        <div style="display:flex;gap:6px;flex:1;justify-content:flex-end;">
                            <a href="https://wa.me{shareMsg}" target="_blank" class="btn-dark" style="padding:8px 12px;text-decoration:none;font-size:12px;">📤 Share</a>
                            <a href="${targetUrl || '#'}" target="_blank" class="btn-red" style="padding:8px 14px;text-decoration:none;font-size:12px;">⬇ Download MP3</a>
                        </div>
                    </div>
                </div>

                ${upNextList.length ? `
                    <div style="background:#0c0e14;border:1px solid rgba(255,255,255,0.09);border-radius:16px;padding:14px;">
                        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;padding-bottom:8px;border-bottom:1px solid rgba(255,255,255,0.07);">
                            <span style="font-size:13px;font-weight:900;color:#fff;">🎵 Up Next on NolanHub</span>
                            <span style="font-size:11px;color:#9ca3af;">Queue (${upNextList.length})</span>
                        </div>
                        <div style="display:flex;flex-direction:column;gap:8px;">
                            ${upNextList.map(nx => `<div onclick="playSong('${nx.id}','audio')" style="display:flex;align-items:center;gap:10px;padding:7px 9px;border-radius:10px;background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.05);cursor:pointer;">
                                <img src="${nx.image}" style="width:40px;height:40px;border-radius:8px;object-fit:cover;flex-shrink:0;">
                                <div style="flex:1;min-width:0;">
                                    <div style="font-size:12.5px;font-weight:800;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${nx.title}</div>
                                    <div style="font-size:11px;color:#9ca3af;">${nx.creator || "Artist"}</div>
                                </div>
                                <span style="color:#e50914;font-size:13px;">▶</span>
                            </div>`).join("")}
                        </div>
                    </div>
                ` : ""}
            </div>
        ` : `
            <div style="background:#000;border-radius:12px;overflow:hidden;aspect-ratio:16/9;">
                ${isEmbed
                    ? `<iframe src="${embed}" style="width:100%;height:100%;border:none;" allow="autoplay;fullscreen" allowfullscreen></iframe>`
                    : `<video controls autoplay style="width:100%;height:100%;"><source src="${targetUrl}"></video>`}
            </div>
            <div style="display:flex;gap:10px;margin-top:12px;">
                <a href="${targetUrl || '#'}" target="_blank" class="btn-red" style="flex:1;text-align:center;text-decoration:none;padding:10px;">⬇ Download Video</a>
                <button class="btn-dark" style="flex:1;" onclick="toggleFavorite('${item.id}')">❤️ Save to Favorites</button>
            </div>
        `}
             ${item.lyrics ? `
         <div style="margin-top:16px;background:#0c0e14;border:1px solid rgba(251,191,36,0.28);border-radius:14px;padding:14px;">
             <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;padding-bottom:8px;border-bottom:1px solid rgba(255,255,255,0.08);">
                 <span style="font-size:13px;font-weight:900;color:#fbbf24;">🎤 Official Lyrics • ${item.title}</span>
                 <button class="btn-dark" style="padding:4px 10px;font-size:11px;" onclick="navigator.clipboard.writeText(this.parentElement.nextElementSibling.innerText);alert('Lyrics copied!')">📋 Copy</button>
             </div>
             <div style="font-size:13.5px;line-height:1.75;color:#e5e7eb;white-space:pre-line;max-height:220px;overflow-y:auto;">${item.lyrics}</div>
         </div>
     ` : ""}
    `;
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

// 7. ADMIN ADD MODAL (SUPPORTS MULTI-SEASON SERIES & MULTI-PART MOVIES A, B, C)
window.addPartRowInput = function(kind) {
    const container = document.getElementById("partsInputsList");
    const count = container.children.length + 1;
    const isSer = kind === "series";
    const defaultLabel = isSer ? ("Episode " + count) : ("Part " + String.fromCharCode(64 + count));
    const row = document.createElement("div");
    row.className = "nh-part-row";
    row.style.cssText = isSer
        ? "display:grid;grid-template-columns:1fr 1fr 2fr auto;gap:6px;margin-bottom:8px;"
        : "display:grid;grid-template-columns:1fr 2fr auto;gap:6px;margin-bottom:8px;";
    row.innerHTML = `
        ${isSer ? `<input class="inp part-season" style="margin:0;" value="Season 1" placeholder="Season 1">` : `<input type="hidden" class="part-season" value="Season 1">`}
        <input class="inp part-lbl" style="margin:0;" value="${defaultLabel}" placeholder="Part / Ep Name">
        <input class="inp part-url" style="margin:0;" placeholder="Video / Google Drive Link">
        <button type="button" onclick="this.parentElement.remove()" style="background:#7f1d1d;color:#fff;border:none;border-radius:8px;padding:0 10px;cursor:pointer;">✕</button>
    `;
    container.appendChild(row);
};

window.openAddModal = function(kind) {
    const modal = document.getElementById("mainModal");
    const body = document.getElementById("mainModalBody");
    if (kind === "movie" || kind === "series") {
        const isSer = kind === "series";
        const firstLbl = isSer ? "Episode 1" : "Part A";
        body.innerHTML = `
            <h3 style="margin-bottom:12px;">+ Add ${isSer ? 'Series (Multi-Season & Episodes)' : 'Movie (Single or Part A, B, C)'}</h3>
            <input type="hidden" id="mType" value="${kind}">
            <input id="mTitle" class="inp" placeholder="Title (e.g. ${isSer ? 'Money Heist' : 'Ramayana'})">
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
                <input id="mCreator" class="inp" placeholder="Interpreter (e.g. Rocky, Junior Giti)">
                <input id="mGenre" class="inp" placeholder="Genre (ACTION, HORROR, ROMANCE)">
            </div>
            <input id="mImage" class="inp" placeholder="Poster Image URL">
            <input id="mBannerImage" class="inp" placeholder="4K Wide Hero Banner URL (16:9 - Optional)">
<input id="mDesc" class="inp" placeholder="Short Story Summary / Synopsis (Optional)">
            <div style="font-size:13px;font-weight:800;margin:8px 0 6px;color:#fbbf24;">${isSer ? 'Seasons & Episodes:' : 'Movie Parts (Part A, Part B, Part C...):'}</div>
            <div id="partsInputsList">
                <div class="nh-part-row" style="display:grid;grid-template-columns:${isSer ? '1fr 1fr 2fr' : '1fr 2fr'};gap:6px;margin-bottom:8px;">
                    ${isSer ? `<input class="inp part-season" style="margin:0;" value="Season 1" placeholder="Season 1">` : `<input type="hidden" class="part-season" value="Season 1">`}
                    <input class="inp part-lbl" style="margin:0;" value="${firstLbl}" placeholder="Part / Ep Name">
                    <input class="inp part-url" style="margin:0;" placeholder="Video / Google Drive Link">
                </div>
            </div>
            <button type="button" class="btn-dark" style="width:100%;margin-bottom:12px;border:1px dashed rgba(255,255,255,0.3);" onclick="addPartRowInput('${kind}')">+ Add Another ${isSer ? 'Episode / Season' : 'Part (Part B, Part C...)'}</button>
            <div style="display:flex;gap:8px;"><button class="btn-red" style="flex:1;" onclick="saveMedia()">Save ${isSer ? 'Series' : 'Movie'}</button><button class="btn-dark" onclick="openAdminDashboard()">Back</button></div>
        `;
    } else if (kind === "music") {
        body.innerHTML = `<h3 style="margin-bottom:12px;">+ Add Song</h3>
            <input type="hidden" id="mType" value="music">
            <input id="mTitle" class="inp" placeholder="Song Title">
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
                <input id="mCreator" class="inp" placeholder="Artist Name">
                <input id="mGenre" class="inp" placeholder="Genre (RWANDAN, AFROBEATS, GOSPEL, HIPHOP)">
            </div>
            <input id="mImage" class="inp" placeholder="Cover Image URL">
            <input id="mLink" class="inp" placeholder="Video / Google Drive Link">
            <input id="mAudioLink" class="inp" placeholder="Audio Link (Optional)">
            <textarea id="mLyrics" class="inp" rows="4" placeholder="Song Lyrics (Optional - Paste lyrics here...)"></textarea>
            <div style="display:flex;gap:8px;"><button class="btn-red" style="flex:1;" onclick="saveMedia()">Save Song</button><button class="btn-dark" onclick="openAdminDashboard()">Back</button></div>`;
    } else {
        body.innerHTML = `<h3 style="margin-bottom:12px;">+ Add Entertainment News</h3>
            <input id="nTitle" class="inp" placeholder="Article Headline">
            <input id="nImage" class="inp" placeholder="Article Image URL">
            <textarea id="nBody" class="inp" rows="5" placeholder="Write full story here..."></textarea>
            <div style="display:flex;gap:8px;"><button class="btn-red" style="flex:1;" onclick="saveNews()">Publish News</button><button class="btn-dark" onclick="openAdminDashboard()">Back</button></div>`;
    }
    modal.style.display = "flex";
};

window.openAddPartModal = function(mediaId) {
    const item = allMedia.find(m => m.id === mediaId);
    if (!item) return;
    const isSer = item.type === "series";
    const nextNum = (Array.isArray(item.parts) ? item.parts.length : 1) + 1;
    const suggested = isSer ? ("Episode " + nextNum) : ("Part " + String.fromCharCode(64 + nextNum));

    const modal = document.getElementById("mainModal");
    const body = document.getElementById("mainModalBody");
    body.innerHTML = `
        <h3 style="margin-bottom:10px;">+ Add ${isSer ? 'Episode / Season' : 'Part'} to "${item.title}"</h3>
        ${isSer ? `<input id="newPartSeason" class="inp" value="Season 1" placeholder="Season (e.g. Season 1, Season 2)">` : `<input type="hidden" id="newPartSeason" value="Season 1">`}
        <input id="newPartLbl" class="inp" value="${suggested}" placeholder="e.g. Episode ${nextNum} or Part B">
        <input id="newPartUrl" class="inp" placeholder="Video / Google Drive Link">
        <div style="display:flex;gap:8px;">
            <button class="btn-red" style="flex:1;" onclick="appendPartToMedia('${mediaId}')">Save</button>
            <button class="btn-dark" onclick="openAdminDashboard()">Cancel</button>
        </div>
    `;
    modal.style.display = "flex";
};

window.appendPartToMedia = async function(mediaId) {
    const item = allMedia.find(m => m.id === mediaId);
    if (!item) return;
    const season = (document.getElementById("newPartSeason")?.value || "Season 1").trim();
    const lbl = (document.getElementById("newPartLbl").value || "").trim();
    const url = (document.getElementById("newPartUrl").value || "").trim();
    if (!lbl || !url) return alert("Both label and link are required!");

    const existing = Array.isArray(item.parts) && item.parts.length
        ? item.parts
        : [{ season: "Season 1", label: item.type === "series" ? "Episode 1" : "Part A", link: item.link || "" }];
    existing.push({ season, label: lbl, link: url });

    await fetch(DB_URL + "/media/" + mediaId + ".json", {
        method: "PATCH",
        body: JSON.stringify({ parts: existing, link: existing[0].link })
    });
    openAdminDashboard(item.type === "series" ? "series" : "movies");
};

window.saveMedia = async function() {
    const type = document.getElementById("mType").value;
    const title = document.getElementById("mTitle").value.trim();
    const creator = document.getElementById("mCreator").value.trim();
    const image = document.getElementById("mImage").value.trim();
    const bannerImage = (document.getElementById("mBannerImage")?.value || "").trim();
    const description = (document.getElementById("mDesc")?.value || "").trim();
    const genre = (document.getElementById("mGenre")?.value || "").trim().toUpperCase();

   if (type === "music") {
     const link = document.getElementById("mLink").value.trim();
     const audioLink = document.getElementById("mAudioLink").value.trim();
     const lyrics = (document.getElementById("mLyrics")?.value || "").trim();
     if (!title || !link) return alert("Title and Link are required!");
     await fetch(DB_URL + "/media.json", {
         method: "POST",
         body: JSON.stringify({ type, title, creator, genre, image, link, audioLink, lyrics, views: 0 })
     });
        openAdminDashboard("music");
        return;
    }

    const rows = document.querySelectorAll(".nh-part-row");
    const parts = [];
    rows.forEach(r => {
        const season = (r.querySelector(".part-season")?.value || "Season 1").trim();
        const lbl = r.querySelector(".part-lbl").value.trim();
        const url = r.querySelector(".part-url").value.trim();
        if (lbl && url) parts.push({ season, label: lbl, link: url });
    });

    if (!title || !parts.length) return alert("Please enter the title and at least one Part/Episode link!");

    const existingItem = allMedia.find(m =>
        (m.type || "movie") === type &&
        (m.title || "").trim().toLowerCase() === title.toLowerCase()
    );

    if (existingItem) {
        const oldParts = (Array.isArray(existingItem.parts) && existingItem.parts.length)
            ? existingItem.parts
            : [{ season: "Season 1", label: type === "series" ? "Episode 1" : "Part A", link: existingItem.link || "" }];
        const mergedParts = [...oldParts, ...parts];
        await fetch(DB_URL + "/media/" + existingItem.id + ".json", {
            method: "PATCH",
            body: JSON.stringify({
                parts: mergedParts,
                link: mergedParts[0].link,
                ...(bannerImage ? { bannerImage } : {}),
                ...(description ? { description } : {})
            })
        });
        openAdminDashboard(type === "series" ? "series" : "movies");
        return;
    }

    await fetch(DB_URL + "/media.json", {
        method: "POST",
        body: JSON.stringify({ type, title, creator, genre, image, bannerImage, description, link: parts[0].link, parts, views: 0 })
    });
    openAdminDashboard(type === "series" ? "series" : "movies");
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
    openAdminDashboard("news");
};

window.deleteEntry = async function(col, id, refreshDash) {
    if (!confirm("Delete this item permanently?")) return;
    await fetch(DB_URL + "/" + col + "/" + id + ".json", { method: "DELETE" });
    if (refreshDash) openAdminDashboard(); else loadData();
};

window.closeMainModal = function() {
    const m = document.getElementById("mainModal");
    const b = document.getElementById("mainModalBody");
    if (b) b.innerHTML = "";
    if (m) m.style.display = "none";
};
window.renderCommentsSection = function(targetId) {
    return `<div style="margin-top:18px;padding-top:14px;border-top:1px solid rgba(255,255,255,0.1);">
        <div style="font-size:15px;font-weight:900;color:#fff;margin-bottom:10px;">💬 Comments</div>
        <div style="display:flex;gap:8px;margin-bottom:12px;">
            <input id="nhCommentInp" class="inp" style="margin:0;flex:1;" placeholder="Write a comment...">
            <button class="btn-red" onclick="postComment('${targetId}')">Post</button>
        </div>
        <div id="nhCommentsList" style="display:flex;flex-direction:column;gap:8px;max-height:200px;overflow-y:auto;"></div>
    </div>`;
};
window.loadComments = async function(targetId) {
    const box = document.getElementById("nhCommentsList");
    if (!box) return;
    const r = await fetch(DB_URL + "/comments/" + targetId + ".json");
    const d = await r.json();
    const list = d ? Object.keys(d).map(k => ({ id: k, ...d[k] })).reverse() : [];
    box.innerHTML = list.length ? list.map(c => `<div style="background:#0c0e14;padding:8px 12px;border-radius:10px;display:flex;justify-content:space-between;">
        <div><strong style="color:#fbbf24;font-size:12px;">${c.user}</strong><div style="font-size:13px;color:#e5e7eb;">${c.text}</div></div>
        ${isSuperAdmin() ? `<button onclick="deleteComment('${targetId}','${c.id}')" style="background:#7f1d1d;color:#fff;border:none;border-radius:5px;padding:2px 6px;font-size:10px;cursor:pointer;">🗑</button>` : ""}
    </div>`).join("") : `<p style="color:#9ca3af;font-size:12px;">No comments yet.</p>`;
};
window.postComment = async function(targetId) {
    const inp = document.getElementById("nhCommentInp");
    const txt = (inp?.value || "").trim();
    if (!txt) return;
    inp.value = "";
    await fetch(DB_URL + "/comments/" + targetId + ".json", { method: "POST", body: JSON.stringify({ user: currentUser?.username || "Guest", text: txt }) });
    loadComments(targetId);
};
window.deleteComment = async function(targetId, cId) {
    await fetch(DB_URL + "/comments/" + targetId + "/" + cId + ".json", { method: "DELETE" });
    loadComments(targetId);
};
/* === TOP 10 FANS LEADERBOARD (MONTHLY REWARDS & RECOGNITION) === */
function renderLeaderboard() {
    const sec = document.getElementById("leaderboardSec");
    if (!sec) return;

    const monthName = new Date().toLocaleDateString("en-US", { month: "long", year: "numeric" });
    const ranked = allUsers
        .filter(u => u && u.username && u.username.toLowerCase() !== ADMIN_USER.toLowerCase())
        .map(u => {
            const watched = (Number(u.moviesWatched) || 0) + (Number(u.seriesWatched) || 0) + (Number(u.songsPlayed) || 0);
            const timePts = Math.floor((Number(u.secondsSpent) || 0) / 60);
            const points = (watched * 10) + timePts;
            return { id: u.id, username: u.username, watched: watched, points: points };
        })
        .sort((a, b) => b.points - a.points || b.watched - a.watched)
        .slice(0, 10);

    if (!ranked.length) {
        sec.innerHTML = "";
        return;
    }

    const top3 = ranked.slice(0, 3);
    const rest = ranked.slice(3, 10);
        const makeMedalSvg = (c1, c2, rankNum) => `
        <svg width="46" height="46" viewBox="0 0 64 64" fill="none" style="filter:drop-shadow(0 6px 12px rgba(0,0,0,0.65));margin:0 auto 6px;display:block;">
            <defs>
                <linearGradient id="nhMed${rankNum}" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stop-color="${c1}"/>
                    <stop offset="100%" stop-color="${c2}"/>
                </linearGradient>
            </defs>
            <path d="M20 6L28 24H36L44 6H35L32 14L29 6H20Z" fill="#e50914"/>
            <circle cx="32" cy="40" r="19" fill="url(#nhMed${rankNum})" stroke="#ffffff" stroke-opacity="0.45" stroke-width="2"/>
            <circle cx="32" cy="40" r="14" fill="none" stroke="#000000" stroke-opacity="0.25" stroke-width="1.5"/>
            <text x="32" y="46" text-anchor="middle" fill="#090b10" font-family="Arial,sans-serif" font-weight="900" font-size="16">${rankNum}</text>
        </svg>
    `;

    const medals = [
        { svg: makeMedalSvg("#fde047", "#ca8a04", 1), bg: "linear-gradient(155deg, rgba(250,204,21,0.18) 0%, #11131d 70%)", border: "#fbbf24", color: "#fde047", label: "#1 GOLD VIP" },
        { svg: makeMedalSvg("#f8fafc", "#94a3b8", 2), bg: "linear-gradient(155deg, rgba(203,213,225,0.15) 0%, #11131d 70%)", border: "#cbd5e1", color: "#f1f5f9", label: "#2 SILVER VIP" },
        { svg: makeMedalSvg("#fdba74", "#b45309", 3), bg: "linear-gradient(155deg, rgba(245,158,11,0.15) 0%, #11131d 70%)", border: "#d97706", color: "#fb923c", label: "#3 BRONZE VIP" }
    ];

    sec.innerHTML = `
        <style>
            .nh-lb-box { background: linear-gradient(160deg, #161122 0%, #0b0e16 100%); border: 1px solid rgba(251,191,36,0.28); border-radius: 20px; padding: 22px; box-shadow: 0 18px 45px rgba(0,0,0,0.75); }
            .nh-lb-top3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; margin-bottom: 14px; }
            .nh-lb-pcard { border-radius: 16px; padding: 16px 12px; text-align: center; position: relative; box-shadow: 0 10px 25px rgba(0,0,0,0.45); }
            .nh-lb-list { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; }
            @media (max-width: 768px) {
                .nh-lb-box { padding: 15px; }
                .nh-lb-top3 { grid-template-columns: 1fr; gap: 10px; }
                .nh-lb-list { grid-template-columns: 1fr; }
            }
        </style>
        <div class="nh-lb-box">
            <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-bottom:16px;padding-bottom:12px;border-bottom:1px solid rgba(255,255,255,0.08);">
                <div>
                    <h2 style="font-size:clamp(18px,2.5vw,23px);font-weight:900;color:#fff;margin-bottom:3px;">👑 Top 10 Fans Leaderboard</h2>
                    <p style="font-size:12.5px;color:#cbd5e1;">Most active members for <strong style="color:#fbbf24;">${monthName}</strong></p>
                </div>
                ${isSuperAdmin() ? `<button class="btn-dark" style="padding:6px 12px;font-size:11.5px;" onclick="resetMonthlyLeaderboard()">🔄 Reset Month</button>` : `<span style="background:rgba(251,191,36,0.14);color:#fbbf24;border:1px solid rgba(251,191,36,0.35);font-size:11px;font-weight:800;padding:4px 12px;border-radius:20px;">VIP Hall of Fame</span>`}
            </div>

            <div class="nh-lb-top3">
                ${top3.map((u, i) => {
                    const m = medals[i];
                    return `<div class="nh-lb-pcard" style="background:${m.bg};border:1.5px solid ${m.border};">
                        ${m.svg}
                        <div style="font-size:10.5px;font-weight:900;color:${m.color};letter-spacing:0.8px;margin-bottom:4px;">${m.label}</div>
                        <div style="font-size:17px;font-weight:900;color:#fff;margin-bottom:4px;">${u.username}</div>
                        <div style="font-size:12px;color:#d1d5db;">${u.watched} Watched • <strong style="color:${m.color};">${u.points} pts</strong></div>
                    </div>`;
                }).join("")}
            </div>

            ${rest.length ? `<div class="nh-lb-list">
                ${rest.map((u, idx) => `<div style="display:flex;align-items:center;justify-content:space-between;padding:9px 12px;border-radius:10px;background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.06);">
                    <div style="display:flex;align-items:center;gap:10px;min-width:0;">
                        <span style="width:24px;height:24px;border-radius:50%;background:#1f2433;color:#fbbf24;font-size:11.5px;font-weight:900;display:flex;align-items:center;justify-content:center;flex-shrink:0;">#${idx + 4}</span>
                        <span style="font-size:13.5px;font-weight:800;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${u.username}</span>
                    </div>
                    <span style="font-size:12px;font-weight:800;color:#fbbf24;flex-shrink:0;">${u.points} pts</span>
                </div>`).join("")}
            </div>` : ""}
        </div>
    `;
}
window.resetMonthlyLeaderboard = async function() {
    if (!isSuperAdmin()) return;
    if (!confirm("Start a new month? This will reset monthly fan points to 0 for all users.")) return;
    for (const u of allUsers) {
        await fetch(DB_URL + "/users/" + u.id + ".json", {
            method: "PATCH",
            body: JSON.stringify({ moviesWatched: 0, seriesWatched: 0, songsPlayed: 0, secondsSpent: 0 })
        });
    }
    loadData();
    alert("Monthly Leaderboard has been reset for the new month!");
};
/* === PWA INSTALL PROMPT (ALWAYS VISIBLE UNTIL INSTALLED) === */
let deferredInstallPrompt = null;

if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js").catch(function() {});
}

(function checkPwaInstalled() {
    const isStandalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
    if (isStandalone || localStorage.getItem("nhPwaInstalled") === "1") {
        const btn = document.getElementById("pwaInstallBtn");
        if (btn) btn.style.display = "none";
    }
})();

window.addEventListener("beforeinstallprompt", function(e) {
    e.preventDefault();
    deferredInstallPrompt = e;
});

window.addEventListener("appinstalled", function() {
    localStorage.setItem("nhPwaInstalled", "1");
    const btn = document.getElementById("pwaInstallBtn");
    if (btn) btn.style.display = "none";
});

window.installNolanApp = async function() {
    if (deferredInstallPrompt) {
        deferredInstallPrompt.prompt();
        const choice = await deferredInstallPrompt.userChoice;
        if (choice && choice.outcome === "accepted") {
            localStorage.setItem("nhPwaInstalled", "1");
            const btn = document.getElementById("pwaInstallBtn");
            if (btn) btn.style.display = "none";
        }
        deferredInstallPrompt = null;
    } else {
        alert("Install NolanHub App:\n• Android (Chrome): Tap 3 dots (⋮) -> 'Install app' or 'Add to Home screen'.\n• iPhone (Safari): Tap Share (↑) -> 'Add to Home Screen'.\n• PC (Chrome/Edge): Click the Install icon in the top address bar.");
    }
};
/* === CONTINUE WATCHING (NETFLIX STYLE) + SAFE SHARE === */
(function initContinueWatchingAndShare() {
    // 1. Safe Share (Copies link + Opens WhatsApp cleanly)
    window.shareNolanItem = function(kind, id, title) {
        const baseUrl = "https://github.io";
        const deepUrl = baseUrl + "?" + kind + "=" + encodeURIComponent(id);
        const shareText = "🔥 " + (title || "Watch now") + " on NolanHub:\n" + deepUrl;

        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(deepUrl).catch(() => {});
        }

        if (currentUser && !isSuperAdmin()) {
            fetch(DB_URL + "/users/" + currentUser.id + "/secondsSpent.json")
                .then(r => r.json())
                .then(curSec => {
                    fetch(DB_URL + "/users/" + currentUser.id + ".json", {
                        method: "PATCH",
                        body: JSON.stringify({ secondsSpent: (Number(curSec) || 0) + 900 })
                    });
                }).catch(() => {});
        }

        if (navigator.share) {
            navigator.share({ title: title || "NolanHub", text: "🔥 " + (title || "") + " on NolanHub", url: deepUrl }).catch(() => {});
        } else {
            alert("Link copied! Paste it anywhere to share:\n" + deepUrl);
        }
    };

    // 2. Save Continue Watching progress whenever user opens a Movie or Episode
    const prevOpenMedia = window.openMediaDetails;
    if (typeof prevOpenMedia === "function") {
        window.openMediaDetails = function(id, partIndex, selectedSeason) {
            prevOpenMedia(id, partIndex, selectedSeason);
            const item = allMedia.find(m => m.id === id);
            const body = document.getElementById("mainModalBody");

            if (item) {
                const allParts = (Array.isArray(item.parts) && item.parts.length)
                    ? item.parts
                    : [{ season: "Season 1", label: item.type === "series" ? "Episode 1" : "Part A" }];
                const seasonName = selectedSeason || (allParts[0] && allParts[0].season) || "Season 1";
                const visibleParts = item.type === "series" ? allParts.filter(p => (p.season || "Season 1") === seasonName) : allParts;
                const activePart = visibleParts[Number(partIndex) || 0] || visibleParts[0];
                const progressLabel = item.type === "series"
                    ? (seasonName + " • " + (activePart ? activePart.label : "Episode 1"))
                    : (activePart ? activePart.label : "Part A");

                localStorage.setItem("nhContinueWatching", JSON.stringify({
                    id: item.id,
                    title: item.title,
                    image: item.image,
                    partIndex: Number(partIndex) || 0,
                    season: seasonName,
                    label: progressLabel
                }));
            }

            if (item && body) {
                const favBtn = body.querySelector("button[onclick^='toggleFavorite']");
                if (favBtn && favBtn.parentElement && !body.querySelector(".nh-share-deep-btn")) {
                    const sBtn = document.createElement("button");
                    sBtn.type = "button";
                    sBtn.className = "btn-dark nh-share-deep-btn";
                    sBtn.style.cssText = "padding:7px 14px;font-size:12.5px;border-color:#25D366;color:#25D366;cursor:pointer;";
                    sBtn.innerText = "📲 Share (+15 pts)";
                    sBtn.onclick = function() { shareNolanItem("watch", item.id, item.title); };
                    favBtn.parentElement.appendChild(sBtn);
                }
            }
        };
    }

    // 3. Render Continue Watching Banner above Movies & Series
    function renderContinueWatchingBar() {
        const moviesSec = document.getElementById("moviesSec");
        if (!moviesSec) return;
        let bar = document.getElementById("nhContinueBar");
        const saved = JSON.parse(localStorage.getItem("nhContinueWatching") || "null");

        if (!saved || !saved.id) {
            if (bar) bar.remove();
            return;
        }

        if (!bar) {
            bar = document.createElement("div");
            bar.id = "nhContinueBar";
            moviesSec.parentNode.insertBefore(bar, moviesSec);
        }

        bar.innerHTML = `
            <div style="max-width:1300px;margin:0 auto 18px;padding:0 16px;">
                <div style="background:linear-gradient(135deg,#1d0d14 0%,#121520 100%);border:1px solid rgba(229,9,20,0.45);border-radius:16px;padding:12px 16px;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;box-shadow:0 10px 26px rgba(0,0,0,0.6);">
                    <div style="display:flex;align-items:center;gap:12px;min-width:0;">
                        <img src="${saved.image}" style="width:52px;height:52px;border-radius:10px;object-fit:cover;border:1px solid rgba(255,255,255,0.2);flex-shrink:0;">
                        <div style="min-width:0;">
                            <div style="font-size:11px;font-weight:900;color:#fbbf24;letter-spacing:0.5px;">⏱ CONTINUE WATCHING</div>
                            <div style="font-size:15px;font-weight:900;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${saved.title}</div>
                            <div style="font-size:12px;color:#cbd5e1;">Resume at: <strong style="color:#ff5c66;">${saved.label}</strong></div>
                        </div>
                    </div>
                    <div style="display:flex;gap:8px;flex-shrink:0;">
                        <button class="btn-red" style="padding:8px 16px;font-size:13px;" onclick="openMediaDetails('${saved.id}', ${saved.partIndex}, '${(saved.season || "Season 1").replace(/'/g, "\\'")}')">▶ Resume</button>
                        <button class="btn-dark" style="padding:8px 11px;font-size:12px;" onclick="localStorage.removeItem('nhContinueWatching');document.getElementById('nhContinueBar').remove();" title="Dismiss">✕</button>
                    </div>
                </div>
            </div>
        `;
    }

    const prevRenderAllCW = window.renderAll;
    if (typeof prevRenderAllCW === "function") {
        window.renderAll = function() {
            prevRenderAllCW();
            renderContinueWatchingBar();
        };
    }

    // 4. Lock Screen Metadata for Songs
    const prevSongFn = window.playSong;
    if (typeof prevSongFn === "function") {
        window.playSong = function(id, mode) {
            prevSongFn(id, mode);
            const item = allMedia.find(m => m.id === id);
            if (item && "mediaSession" in navigator) {
                navigator.mediaSession.metadata = new MediaMetadata({
                    title: item.title || "NolanHub Track",
                    artist: item.creator || "Rwandan Artist",
                    album: "NolanHub Music",
                    artwork: item.image ? [{ src: item.image, sizes: "512x512", type: "image/jpeg" }] : []
                });
            }
        };
    }

    // 5. Auto-open Shared Links
    window.addEventListener("load", function() {
        setTimeout(function() {
            const params = new URLSearchParams(window.location.search);
            const watchId = params.get("watch");
            const songId = params.get("song");
            const newsId = params.get("news");
            if (watchId && typeof openMediaDetails === "function") openMediaDetails(watchId, 0);
            else if (songId && typeof playSong === "function") playSong(songId, "audio");
            else if (newsId && typeof openNewsReader === "function") openNewsReader(newsId);
        }, 1200);
    });
})();
/* === CAST TO SMART TV + NOLANHUB 5-STAR RATING === */
window.castToSmartTv = function() {
    const body = document.getElementById("mainModalBody");
    const vid = body ? body.querySelector("video") : null;

    if (vid && vid.remote && typeof vid.remote.prompt === "function") {
        vid.remote.prompt().catch(() => {
            alert("Cast to Smart TV:\n• Connect Phone/PC & Smart TV to the same Wi-Fi.\n• Tap Chrome menu (⋮) -> 'Cast...' or use Screen Mirroring.");
        });
        return;
    }

    if (vid && typeof vid.webkitShowPlaybackTargetPicker === "function") {
        vid.webkitShowPlaybackTargetPicker();
        return;
    }

    alert("📺 Watch NolanHub on Your Smart TV:\n\n1. Connect Phone/PC & Smart TV to the same Wi-Fi.\n2. Android: Swipe down Quick Settings -> tap 'Cast' or 'Smart View'.\n3. iPhone / iPad: Open Control Center -> tap 'Screen Mirroring' (AirPlay).\n4. PC (Chrome): Click 3 dots (⋮) top-right -> 'Save and share' -> 'Cast...'.");
};

window.rateNolanMedia = async function(id, stars) {
    const item = allMedia.find(m => m.id === id);
    if (!item) return;
    const prevSum = Number(item.ratingSum) || 0;
    const prevCount = Number(item.ratingCount) || 0;
    const newSum = prevSum + stars;
    const newCount = prevCount + 1;

    item.ratingSum = newSum;
    item.ratingCount = newCount;

    const avg = (newSum / newCount).toFixed(1);
    const labelEl = document.getElementById("nhRatingLabel");
    if (labelEl) labelEl.innerText = `⭐ ${avg} / 5.0 (${newCount} vote${newCount > 1 ? 's' : ''}) — Thank you for rating!`;

    try {
        await fetch(DB_URL + "/media/" + id + ".json", {
            method: "PATCH",
            body: JSON.stringify({ ratingSum: newSum, ratingCount: newCount })
        });
    } catch (e) {}
};

function buildRatingWidget(item) {
    const sum = Number(item.ratingSum) || 0;
    const count = Number(item.ratingCount) || 0;
    const avgText = count > 0 ? `${(sum / count).toFixed(1)} / 5.0 (${count} vote${count > 1 ? 's' : ''})` : "Not rated yet — Be the first to rate!";

    return `
        <div class="nh-rating-box" style="margin-top:14px;background:#0c0e14;border:1px solid rgba(251,191,36,0.28);border-radius:12px;padding:12px 14px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;">
            <div>
                <div style="font-size:12.5px;font-weight:900;color:#fbbf24;">⭐ NolanHub Audience Rating</div>
                <div id="nhRatingLabel" style="font-size:12px;color:#d1d5db;margin-top:2px;">${avgText}</div>
            </div>
            <div style="display:flex;gap:5px;">
                ${[1, 2, 3, 4, 5].map(n => `<button type="button" onclick="rateNolanMedia('${item.id}', ${n})" style="background:#181c28;border:1px solid rgba(251,191,36,0.45);color:#fbbf24;border-radius:8px;padding:5px 10px;font-size:13px;font-weight:900;cursor:pointer;" title="Rate ${n} Star${n > 1 ? 's' : ''}">${n}★</button>`).join("")}
            </div>
        </div>
    `;
}

// Attach Cast to TV + 5-Star Rating on Movies & Series
const prevWatchCastRate = window.openMediaDetails;
if (typeof prevWatchCastRate === "function") {
    window.openMediaDetails = function(id, partIndex, selectedSeason) {
        prevWatchCastRate(id, partIndex, selectedSeason);
        const item = allMedia.find(m => m.id === id);
        const body = document.getElementById("mainModalBody");
        if (item && body) {
            // Add Cast to TV next to Mini-Player
            const miniBtn = body.querySelector("button[onclick='minimizeToMiniPlayer()']");
            if (miniBtn && miniBtn.parentElement && !body.querySelector(".nh-cast-tv-btn")) {
                miniBtn.parentElement.style.gap = "8px";
                const cBtn = document.createElement("button");
                cBtn.type = "button";
                cBtn.className = "btn-dark nh-cast-tv-btn";
                cBtn.style.cssText = "padding:5px 12px;font-size:12px;border-color:#fbbf24;color:#fbbf24;cursor:pointer;";
                cBtn.innerText = "📺 Cast to TV";
                cBtn.onclick = castToSmartTv;
                miniBtn.parentElement.insertBefore(cBtn, miniBtn);
            }
            // Add 5-Star Rating before Comments
            const commentsDiv = body.querySelector("#nhCommentsList")?.parentElement;
            if (commentsDiv && !body.querySelector(".nh-rating-box")) {
                commentsDiv.insertAdjacentHTML("beforebegin", buildRatingWidget(item));
            }
        }
    };
}

// Attach 5-Star Rating on Songs
const prevSongRate = window.playSong;
if (typeof prevSongRate === "function") {
    window.playSong = function(id, mode) {
        prevSongRate(id, mode);
        const item = allMedia.find(m => m.id === id);
        const body = document.getElementById("mainModalBody");
        if (item && body) {
            const commentsDiv = body.querySelector("#nhCommentsList")?.parentElement;
            if (commentsDiv && !body.querySelector(".nh-rating-box")) {
                commentsDiv.insertAdjacentHTML("beforebegin", buildRatingWidget(item));
            }
        }
    };
}
/* === COMMENT BOX + ANTI-SPAM & SCAM LINK BLOCKER === */
(function initSafeCommentsBox() {
    const blockedWords = [
        "fuck", "shit", "bitch", "asshole", "porn", "xxx", "sex", "nude",
        "scam", "free money", "betting", "casino", "hack", "whatsapp.com", "t.me"
    ];

    function hasBlockedContent(text) {
        const lower = text.toLowerCase();
        // Block any external links or domains
        const urlPattern = /(https?:\/\/|www\.|[a-z0-9-]+\.(com|net|org|xyz|io|rw|me|co|info|biz|tk|ml|ga|cf|gq)\b)/i;
        if (urlPattern.test(lower)) {
            return "Links and website URLs are blocked in comments to protect NolanHub members.";
        }
        // Block profanity & scam keywords
        for (let i = 0; i < blockedWords.length; i++) {
            if (lower.includes(blockedWords[i])) {
                return "Your comment contains restricted words. Please keep discussions respectful.";
            }
        }
        return null;
    }

    function buildCommentsHtml(targetId) {
        return `
            <div class="nh-comments-wrap" style="margin-top:18px;padding-top:14px;border-top:1px solid rgba(255,255,255,0.1);">
                <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">
                    <span style="font-size:15px;font-weight:900;color:#fff;">💬 Audience Comments</span>
                    <span style="font-size:11px;color:#25D366;font-weight:700;">🛡️ Anti-Spam Protected</span>
                </div>
                <div style="display:flex;gap:8px;margin-bottom:12px;">
                    <input id="nhCommentInp" class="inp" style="margin:0;flex:1;" maxlength="280" placeholder="Write a comment as ${currentUser ? currentUser.username : 'Guest'} (No links)...">
                    <button type="button" class="btn-red" onclick="postSafeComment('${targetId}')">Post</button>
                </div>
                <div id="nhCommentsList" style="display:flex;flex-direction:column;gap:8px;max-height:220px;overflow-y:auto;">
                    <p style="color:#9ca3af;font-size:12px;">Loading comments...</p>
                </div>
            </div>
        `;
    }

    window.loadSafeComments = async function(targetId) {
        const box = document.getElementById("nhCommentsList");
        if (!box) return;
        try {
            const r = await fetch(DB_URL + "/comments/" + targetId + ".json");
            const d = await r.json();
            const list = d ? Object.keys(d).map(k => ({ id: k, ...d[k] })).reverse() : [];
            if (!list.length) {
                box.innerHTML = `<p style="color:#9ca3af;font-size:12.5px;">No comments yet. Be the first to comment!</p>`;
                return;
            }
            box.innerHTML = list.map(c => {
                const safeUser = String(c.user || "Member").replace(/</g, "&lt;");
                const safeText = String(c.text || "").replace(/</g, "&lt;");
                const initial = safeUser.charAt(0).toUpperCase();
                return `
                    <div style="background:#0c0e14;border:1px solid rgba(255,255,255,0.07);padding:9px 12px;border-radius:10px;display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
                        <div style="display:flex;gap:9px;min-width:0;">
                            <div style="width:28px;height:28px;border-radius:50%;background:#e50914;color:#fff;font-size:12px;font-weight:900;display:flex;align-items:center;justify-content:center;flex-shrink:0;">${initial}</div>
                            <div style="min-width:0;">
                                <div style="font-size:12px;font-weight:800;color:#fbbf24;">${safeUser} <span style="color:#6b7280;font-weight:400;font-size:10.5px;">• ${c.date || ""}</span></div>
                                <div style="font-size:13px;color:#e5e7eb;margin-top:2px;word-wrap:break-word;">${safeText}</div>
                            </div>
                        </div>
                        ${isSuperAdmin() ? `<button type="button" onclick="deleteSafeComment('${targetId}','${c.id}')" style="background:#7f1d1d;color:#fff;border:none;border-radius:5px;padding:3px 7px;font-size:10.5px;cursor:pointer;">🗑</button>` : ""}
                    </div>
                `;
            }).join("");
        } catch (e) {}
    };

    window.postSafeComment = async function(targetId) {
        const inp = document.getElementById("nhCommentInp");
        const txt = (inp && inp.value ? inp.value : "").trim();
        if (!txt) return;

        const blockReason = hasBlockedContent(txt);
        if (blockReason) {
            alert("🚫 Blocked: " + blockReason);
            return;
        }

        inp.value = "";
        await fetch(DB_URL + "/comments/" + targetId + ".json", {
            method: "POST",
            body: JSON.stringify({
                user: currentUser ? currentUser.username : "Guest",
                text: txt,
                date: new Date().toLocaleDateString()
            })
        });
        loadSafeComments(targetId);
    };

    window.deleteSafeComment = async function(targetId, cId) {
        if (!confirm("Delete this comment?")) return;
        await fetch(DB_URL + "/comments/" + targetId + "/" + cId + ".json", { method: "DELETE" });
        loadSafeComments(targetId);
    };

    // Attach Comment Box to Movies, Series, Songs & News
    ["openMediaDetails", "playSong", "openNewsReader"].forEach(function(fnName) {
        const prevFn = window[fnName];
        if (typeof prevFn === "function") {
            window[fnName] = function(id, a2, a3) {
                prevFn(id, a2, a3);
                const body = document.getElementById("mainModalBody");
                if (body && id) {
                    body.querySelectorAll(".nh-comments-wrap").forEach(el => el.remove());
                    body.insertAdjacentHTML("beforeend", buildCommentsHtml(id));
                    loadSafeComments(id);
                }
            };
        }
    });
})();
/* === SHOW 5-STAR RATING RIGHT ABOVE COMMENTS === */
["openMediaDetails", "playSong"].forEach(function(fnName) {
    const prevFn = window[fnName];
    if (typeof prevFn === "function") {
        window[fnName] = function(id, a2, a3) {
            prevFn(id, a2, a3);
            const item = allMedia.find(m => m.id === id);
            const body = document.getElementById("mainModalBody");
            const commentsWrap = body ? body.querySelector(".nh-comments-wrap") : null;
            if (item && commentsWrap && !body.querySelector(".nh-rating-box") && typeof buildRatingWidget === "function") {
                commentsWrap.insertAdjacentHTML("beforebegin", buildRatingWidget(item));
            }
        };
    }
});
/* === DUAL COMMUNITY POLLS: PERSISTENT UNTIL ADMIN RESETS + ABOVE FOOTER === */
(function initDualCommunityPolls() {
    window.castWeeklyVote = async function(movieId) {
        let roundId = "r1";
        try {
            const rRes = await fetch(DB_URL + "/pollsMeta/weeklyRound.json");
            const rVal = await rRes.json();
            if (rVal) roundId = rVal;
        } catch (e) {}

        const votedKey = "nhVoted_" + roundId;
        if (localStorage.getItem(votedKey)) {
            alert("You have already voted in this round!");
            return;
        }
        try {
            const res = await fetch(DB_URL + "/weeklyPoll/" + roundId + "/" + movieId + ".json");
            const cur = (await res.json()) || 0;
            await fetch(DB_URL + "/weeklyPoll/" + roundId + "/" + movieId + ".json", {
                method: "PUT",
                body: JSON.stringify(Number(cur) + 1)
            });
            localStorage.setItem(votedKey, movieId);
            renderBothPolls();
        } catch (e) {}
    };

    window.resetWeeklyChoicePoll = async function() {
        if (!isSuperAdmin()) return;
        if (!confirm("Reset all votes for People's Choice: Movie of the Week and start a fresh round?")) return;
        const newRound = "r_" + Date.now();
        await fetch(DB_URL + "/pollsMeta/weeklyRound.json", {
            method: "PUT",
            body: JSON.stringify(newRound)
        });
        renderBothPolls();
        alert("Movie of the Week votes have been reset!");
    };

    window.editWeekendPollOptions = async function() {
        if (!isSuperAdmin()) return;
        const input = prompt(
            "Enter 2 to 4 Movie Titles for Weekend Poll (separated by commas):",
            "Avatar 3 (Agasobanuye), Squid Game Season 3, Gladiator II"
        );
        if (!input || !input.trim()) return;
        const titles = input.split(",").map(s => s.trim()).filter(Boolean).slice(0, 4);
        if (titles.length < 2) return alert("Please enter at least 2 movie titles separated by a comma!");

        const newWkndRound = "wk_" + Date.now();
        await Promise.all([
            fetch(DB_URL + "/weekendPollConfig/active.json", { method: "PUT", body: JSON.stringify(titles) }),
            fetch(DB_URL + "/pollsMeta/wkndRound.json", { method: "PUT", body: JSON.stringify(newWkndRound) })
        ]);
        renderBothPolls();
        alert("Weekend Poll updated and votes reset for the new options!");
    };

    window.resetWeekendOnlyVotes = async function() {
        if (!isSuperAdmin()) return;
        if (!confirm("Reset all votes for Weekend Movie Poll?")) return;
        const newWkndRound = "wk_" + Date.now();
        await fetch(DB_URL + "/pollsMeta/wkndRound.json", { method: "PUT", body: JSON.stringify(newWkndRound) });
        renderBothPolls();
        alert("Weekend Movie Poll votes have been reset!");
    };

    window.castWeekendVote = async function(optIndex) {
        let wkndRound = "wk1";
        try {
            const rRes = await fetch(DB_URL + "/pollsMeta/wkndRound.json");
            const rVal = await rRes.json();
            if (rVal) wkndRound = rVal;
        } catch (e) {}

        const votedKey = "nhWkndVoted_" + wkndRound;
        if (localStorage.getItem(votedKey) !== null) {
            alert("You have already voted in this Weekend Poll!");
            return;
        }
        try {
            const res = await fetch(DB_URL + "/weekendPollVotes/" + wkndRound + "/opt_" + optIndex + ".json");
            const cur = (await res.json()) || 0;
            await fetch(DB_URL + "/weekendPollVotes/" + wkndRound + "/opt_" + optIndex + ".json", {
                method: "PUT",
                body: JSON.stringify(Number(cur) + 1)
            });
            localStorage.setItem(votedKey, String(optIndex));
            renderBothPolls();
        } catch (e) {}
    };

    async function renderBothPolls() {
        const lbSec = document.getElementById("leaderboardSec");
        const footer = document.querySelector("footer");
        if (!lbSec) return;

        // Ensure leaderboard & polls sit cleanly ABOVE footer
        if (footer && lbSec.compareDocumentPosition(footer) & Node.DOCUMENT_POSITION_PRECEDING) {
            footer.parentNode.insertBefore(lbSec, footer);
        }

        let pollWrap = document.getElementById("nhWeeklyPollWrap");
        if (!pollWrap) {
            pollWrap = document.createElement("div");
            pollWrap.id = "nhWeeklyPollWrap";
            pollWrap.style.marginBottom = "18px";
            lbSec.insertBefore(pollWrap, lbSec.firstChild);
        }

        const candidates = allMedia.filter(m => m.title && (m.type || "movie") !== "music").slice(0, 4);

        let roundId = "r1";
        let wkndRound = "wk1";
        let votesMap = {};
        let wkndOptions = ["Avatar 3 (Agasobanuye)", "Squid Game Season 3", "Gladiator II"];
        let wkndVotes = {};

        try {
            const metaRes = await fetch(DB_URL + "/pollsMeta.json");
            const meta = (await metaRes.json()) || {};
            if (meta.weeklyRound) roundId = meta.weeklyRound;
            if (meta.wkndRound) wkndRound = meta.wkndRound;

            const [v1, cfg, v2] = await Promise.all([
                fetch(DB_URL + "/weeklyPoll/" + roundId + ".json"),
                fetch(DB_URL + "/weekendPollConfig/active.json"),
                fetch(DB_URL + "/weekendPollVotes/" + wkndRound + ".json")
            ]);
            votesMap = (await v1.json()) || {};
            const cfgData = await cfg.json();
            if (Array.isArray(cfgData) && cfgData.length >= 2) wkndOptions = cfgData;
            wkndVotes = (await v2.json()) || {};
        } catch (e) {}

        // 1. Movie of the Week stats + Gold Badge
        let totalVotes = 0, winnerId = null, maxVotes = 0;
        candidates.forEach(c => {
            const v = Number(votesMap[c.id]) || 0;
            totalVotes += v;
            if (v > maxVotes) { maxVotes = v; winnerId = c.id; }
        });

        if (winnerId && maxVotes > 0) {
            document.querySelectorAll(".card").forEach(card => {
                const btn = card.querySelector("button[onclick*='" + winnerId + "']");
                const poster = card.querySelector(".card-poster");
                if (btn && poster && !poster.querySelector(".nh-pchoice-badge")) {
                    const gBadge = document.createElement("span");
                    gBadge.className = "nh-pchoice-badge";
                    gBadge.style.cssText = "position:absolute;bottom:8px;left:8px;right:8px;background:linear-gradient(90deg,#f59e0b,#fbbf24);color:#000;font-size:10px;font-weight:900;padding:3px 7px;border-radius:6px;text-align:center;box-shadow:0 4px 12px rgba(0,0,0,0.6);z-index:4;";
                    gBadge.innerText = "🏆 People's Choice";
                    poster.appendChild(gBadge);
                }
            });
        }

        // 2. Weekend Poll stats
        let wkndTotal = 0, wkndMax = 0, wkndWinner = -1;
        wkndOptions.forEach((_, idx) => {
            const v = Number(wkndVotes["opt_" + idx]) || 0;
            wkndTotal += v;
            if (v > wkndMax) { wkndMax = v; wkndWinner = idx; }
        });

        const userVotedId = localStorage.getItem("nhVoted_" + roundId);
        const userWkndChoice = localStorage.getItem("nhWkndVoted_" + wkndRound);

        pollWrap.innerHTML = `
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:16px;">
                ${candidates.length >= 2 ? `
                <div style="background:linear-gradient(155deg,#1a1410 0%,#0e111a 100%);border:1px solid rgba(251,191,36,0.35);border-radius:18px;padding:18px;box-shadow:0 14px 35px rgba(0,0,0,0.7);">
                    <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
                        <div>
                            <h3 style="font-size:17px;font-weight:900;color:#fff;margin-bottom:2px;">🏆 People's Choice: Movie of the Week</h3>
                            <p style="font-size:11.5px;color:#cbd5e1;">Winner earns the <strong style="color:#fbbf24;">Gold Badge</strong>!</p>
                        </div>
                        <div style="display:flex;align-items:center;gap:6px;">
                            <span style="background:rgba(251,191,36,0.14);color:#fbbf24;border:1px solid rgba(251,191,36,0.35);font-size:11px;font-weight:800;padding:3px 9px;border-radius:20px;">${totalVotes} Votes</span>
                            ${isSuperAdmin() ? `<button type="button" onclick="resetWeeklyChoicePoll()" class="btn-dark" style="padding:4px 9px;font-size:10.5px;border-color:#e50914;color:#ff5c66;">🔄 Reset</button>` : ""}
                        </div>
                    </div>
                    <div style="display:flex;flex-direction:column;gap:8px;">
                        ${candidates.map(c => {
                            const v = Number(votesMap[c.id]) || 0;
                            const pct = totalVotes > 0 ? Math.round((v / totalVotes) * 100) : 0;
                            const isWinner = c.id === winnerId && maxVotes > 0;
                            const isMine = userVotedId === c.id;
                            return `
                                <div style="background:#0c0e14;border:1px solid ${isWinner ? '#fbbf24' : 'rgba(255,255,255,0.08)'};border-radius:11px;padding:8px 10px;display:flex;align-items:center;gap:10px;">
                                    <img src="${c.image}" style="width:38px;height:50px;border-radius:6px;object-fit:cover;flex-shrink:0;">
                                    <div style="flex:1;min-width:0;">
                                        <div style="font-size:12.5px;font-weight:900;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${isWinner ? '🏆 ' : ''}${c.title}</div>
                                        <div style="height:5px;background:#1e2230;border-radius:4px;overflow:hidden;margin:5px 0;">
                                            <div style="width:${pct}%;height:100%;background:linear-gradient(90deg,#e50914,#fbbf24);"></div>
                                        </div>
                                        <div style="display:flex;align-items:center;justify-content:space-between;">
                                            <span style="font-size:10.5px;color:#fbbf24;font-weight:800;">${pct}% (${v})</span>
                                            ${userVotedId
                                                ? `<span style="font-size:10.5px;color:${isMine ? '#25D366' : '#6b7280'};font-weight:800;">${isMine ? '✓ Your Vote' : 'Voted'}</span>`
                                                : `<button type="button" onclick="castWeeklyVote('${c.id}')" class="btn-red" style="padding:3px 10px;font-size:10.5px;">Vote</button>`}
                                        </div>
                                    </div>
                                </div>
                            `;
                        }).join("")}
                    </div>
                </div>` : ""}

                <div style="background:linear-gradient(155deg,#131522 0%,#0c0e16 100%);border:1px solid rgba(56,189,248,0.3);border-radius:18px;padding:18px;box-shadow:0 14px 35px rgba(0,0,0,0.7);">
                    <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
                        <div>
                            <h3 style="font-size:17px;font-weight:900;color:#fff;margin-bottom:2px;">🗳️ Weekend Movie Poll</h3>
                            <p style="font-size:11.5px;color:#cbd5e1;">Vote what we should upload this Weekend!</p>
                        </div>
                        <div style="display:flex;align-items:center;gap:6px;">
                            <span style="background:rgba(56,189,248,0.14);color:#38bdf8;border:1px solid rgba(56,189,248,0.35);font-size:11px;font-weight:800;padding:3px 9px;border-radius:20px;">${wkndTotal} Votes</span>
                            ${isSuperAdmin() ? `<button type="button" onclick="editWeekendPollOptions()" class="btn-dark" style="padding:4px 9px;font-size:10.5px;border-color:#fbbf24;color:#fbbf24;">✏️ Edit</button><button type="button" onclick="resetWeekendOnlyVotes()" class="btn-dark" style="padding:4px 9px;font-size:10.5px;border-color:#e50914;color:#ff5c66;">🔄 Reset</button>` : ""}
                        </div>
                    </div>
                    <div style="display:flex;flex-direction:column;gap:8px;">
                        ${wkndOptions.map((title, idx) => {
                            const v = Number(wkndVotes["opt_" + idx]) || 0;
                            const pct = wkndTotal > 0 ? Math.round((v / wkndTotal) * 100) : 0;
                            const isLeading = idx === wkndWinner && wkndMax > 0;
                            const isMine = userWkndChoice === String(idx);
                            return `
                                <div style="background:#0c0e14;border:1px solid ${isLeading ? '#38bdf8' : 'rgba(255,255,255,0.08)'};border-radius:11px;padding:9px 12px;">
                                    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:5px;">
                                        <span style="font-size:12.5px;font-weight:800;color:#fff;">${isLeading ? '🔥 ' : '🎬 '}${title}</span>
                                        <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">
                                            <span style="font-size:11px;font-weight:800;color:#38bdf8;">${pct}% (${v})</span>
                                            ${userWkndChoice !== null
                                                ? `<span style="font-size:10.5px;color:${isMine ? '#25D366' : '#6b7280'};font-weight:800;">${isMine ? '✓ Voted' : ''}</span>`
                                                : `<button type="button" onclick="castWeekendVote(${idx})" class="btn-red" style="padding:3px 10px;font-size:10.5px;">Vote</button>`}
                                        </div>
                                    </div>
                                    <div style="height:5px;background:#1e2230;border-radius:4px;overflow:hidden;">
                                        <div style="width:${pct}%;height:100%;background:linear-gradient(90deg,#2563eb,#38bdf8);"></div>
                                    </div>
                                </div>
                            `;
                        }).join("")}
                    </div>
                </div>
            </div>
        `;
    }

    const prevRenderAllDual = window.renderAll;
    if (typeof prevRenderAllDual === "function") {
        window.renderAll = function() {
            prevRenderAllDual();
            renderBothPolls();
        };
    }
})();
/* === DMCA COPYRIGHT DISCLAIMER + ADMIN ONE-CLICK BACKUP === */
(function initDmcaAndBackup() {
    window.openDmcaModal = function() {
        const modal = document.getElementById("mainModal");
        const body = document.getElementById("mainModalBody");
        if (!modal || !body) return;
        body.innerHTML = `
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
                <h3 style="font-size:18px;font-weight:900;color:#fbbf24;">⚖️ DMCA &amp; Copyright Policy</h3>
                <button class="btn-red" onclick="closeMainModal()">✕ Close</button>
            </div>
            <div style="font-size:13.5px;line-height:1.7;color:#d1d5db;">
                <p style="margin-bottom:10px;"><strong style="color:#fff;">NolanHub Entertainment</strong> operates strictly as an online index and directory of publicly available third-party media embeds and links.</p>
                <p style="margin-bottom:10px;">• <strong style="color:#fff;">No Hosting:</strong> NolanHub does not host, upload, or store any video or audio files on its own servers or repository.</p>
                <p style="margin-bottom:10px;">• <strong style="color:#fff;">Takedown Requests:</strong> If you are a copyright owner and believe any link on NolanHub infringes your rights, please contact us at <strong style="color:#38bdf8;">nolanhubentertainment@gmail.com</strong> with the exact URL, and we will remove the link within 24 hours.</p>
            </div>
        `;
        modal.style.display = "flex";
    };

    window.downloadNolanBackup = function() {
        if (!isSuperAdmin()) return;
        const backupObj = {
            exportedAt: new Date().toISOString(),
            media: allMedia,
            news: allNews,
            users: allUsers,
            interpreters: allInterpreters
        };
        const blob = new Blob([JSON.stringify(backupObj, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "NolanHub_Backup_" + new Date().toISOString().slice(0, 10) + ".json";
        a.click();
        URL.revokeObjectURL(url);
    };

    // Add DMCA link cleanly to Footer
    window.addEventListener("load", function() {
        const footer = document.querySelector("footer");
        if (footer && !footer.querySelector(".nh-dmca-link")) {
            const p = document.createElement("p");
            p.className = "nh-dmca-link";
            p.style.cssText = "margin-top:6px;font-size:12px;";
            p.innerHTML = `<a href="javascript:void(0)" onclick="openDmcaModal()" style="color:#fbbf24;text-decoration:none;font-weight:700;">⚖️ DMCA &amp; Copyright Policy</a> • <span style="color:#9ca3af;">Contact: nolanhubentertainment@gmail.com</span>`;
            footer.appendChild(p);
        }
    });

    // Add Backup button inside Admin Dashboard
    const prevAdminFn = window.openAdminDashboard;
    if (typeof prevAdminFn === "function") {
        window.openAdminDashboard = function(tab) {
            prevAdminFn(tab);
            const body = document.getElementById("mainModalBody");
            const closeBtn = body ? body.querySelector("button[onclick='closeMainModal()']") : null;
            if (closeBtn && closeBtn.parentElement && !body.querySelector(".nh-backup-btn")) {
                const bBtn = document.createElement("button");
                bBtn.type = "button";
                bBtn.className = "btn-dark nh-backup-btn";
                bBtn.style.cssText = "padding:6px 11px;font-size:11.5px;border-color:#25D366;color:#25D366;margin-right:8px;";
                bBtn.innerText = "💾 Backup DB";
                bBtn.onclick = downloadNolanBackup;
                closeBtn.parentElement.insertBefore(bBtn, closeBtn);
            }
        };
    }
})();
/* === NOLANHUB AUTO-WATERMARK BRANDING ON POSTERS & ARTICLES === */
(function initNolanAutoWatermark() {
    function applyBrandWatermarks() {
        document.querySelectorAll(".card-poster, .nh-nhero").forEach(box => {
            if (box.querySelector(".nh-wm-tag")) return;
            const wm = document.createElement("span");
            wm.className = "nh-wm-tag";
            wm.style.cssText = "position:absolute;bottom:7px;right:7px;z-index:3;background:rgba(8,9,12,0.72);backdrop-filter:blur(3px);border:1px solid rgba(255,255,255,0.16);color:#fff;font-size:9px;font-weight:900;letter-spacing:0.4px;padding:2px 6px;border-radius:5px;pointer-events:none;display:inline-flex;align-items:center;gap:3px;";
            wm.innerHTML = `<span style="color:#e50914;">●</span> NolanHub`;
            box.appendChild(wm);
        });
    }

    const prevRenderAllWm = window.renderAll;
    if (typeof prevRenderAllWm === "function") {
        window.renderAll = function() {
            prevRenderAllWm();
            applyBrandWatermarks();
        };
    }
})();
/* === LIVE VIDEO PLAYER WATERMARK OVERLAY (MOVIES, SERIES & MUSIC VIDEOS) === */
["openMediaDetails", "playSong"].forEach(function(fnName) {
    const prevFn = window[fnName];
    if (typeof prevFn === "function") {
        window[fnName] = function(id, a2, a3) {
            prevFn(id, a2, a3);
            const body = document.getElementById("mainModalBody");
            const mediaEl = body ? body.querySelector("iframe, video") : null;
            if (mediaEl && mediaEl.parentElement && !mediaEl.parentElement.querySelector(".nh-vid-wm")) {
                mediaEl.parentElement.style.position = "relative";
                const vWm = document.createElement("div");
                vWm.className = "nh-vid-wm";
                vWm.style.cssText = "position:absolute;top:12px;left:12px;z-index:4;background:rgba(8,9,12,0.68);backdrop-filter:blur(4px);border:1px solid rgba(255,255,255,0.18);color:#fff;font-size:11px;font-weight:900;letter-spacing:0.5px;padding:4px 10px;border-radius:7px;pointer-events:none;display:inline-flex;align-items:center;gap:5px;box-shadow:0 4px 12px rgba(0,0,0,0.5);";
                vWm.innerHTML = `<span style="color:#e50914;font-size:12px;">●</span> NolanHub`;
                mediaEl.parentElement.appendChild(vWm);
            }
        };
    }
});
/* === UNIVERSAL WORKING SHARE BUTTON (+15 PTS) ON MOVIES, SERIES, SONGS & NEWS === */
(function initUniversalWorkingShare() {
    window.shareNolanItem = function(kind, id, title) {
        const baseUrl = "https://nolanhub-rw.github.io/nolanhub/";
        const deepUrl = baseUrl + "?" + kind + "=" + encodeURIComponent(id);
        const shareMsg = "🔥 " + (title || "Check this out") + " on NolanHub:\n" + deepUrl;

        // 1. Copy link to clipboard automatically
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(deepUrl).catch(() => {});
        }

        // 2. Award +15 Fan Points in background
        if (currentUser && !isSuperAdmin()) {
            fetch(DB_URL + "/users/" + currentUser.id + "/secondsSpent.json")
                .then(r => r.json())
                .then(curSec => {
                    fetch(DB_URL + "/users/" + currentUser.id + ".json", {
                        method: "PATCH",
                        body: JSON.stringify({ secondsSpent: (Number(curSec) || 0) + 900 })
                    });
                }).catch(() => {});
        }

        // 3. Open Native Share Sheet on Mobile or WhatsApp Web on PC
        if (navigator.share) {
            navigator.share({
                title: title || "NolanHub",
                text: "🔥 " + (title || "") + " on NolanHub",
                url: deepUrl
            }).catch(() => {});
            return;
        }

        const waEndpoint = ["https:/", "whatsapp.com", "send?text="].join("/");
        window.open(waEndpoint + encodeURIComponent(shareMsg), "_blank", "noopener");
    };

    // Attach to Movies & Series
    const prevM = window.openMediaDetails;
    if (typeof prevM === "function") {
        window.openMediaDetails = function(id, a2, a3) {
            prevM(id, a2, a3);
            const item = allMedia.find(m => m.id === id);
            const body = document.getElementById("mainModalBody");
            if (item && body && !body.querySelector(".nh-u-share")) {
                const favBtn = body.querySelector("button[onclick^='toggleFavorite']");
                if (favBtn && favBtn.parentElement) {
                    const b = document.createElement("button");
                    b.type = "button";
                    b.className = "btn-dark nh-u-share";
                    b.style.cssText = "padding:7px 14px;font-size:12.5px;border-color:#25D366;color:#25D366;cursor:pointer;";
                    b.innerText = "📲 Share (+15 pts)";
                    b.onclick = function() { shareNolanItem("watch", item.id, item.title); };
                    favBtn.parentElement.appendChild(b);
                }
            }
        };
    }

    // Attach to Songs (Studio Player)
    const prevS = window.playSong;
    if (typeof prevS === "function") {
        window.playSong = function(id, mode) {
            prevS(id, mode);
            const item = allMedia.find(m => m.id === id);
            const body = document.getElementById("mainModalBody");
            if (item && body) {
                body.querySelectorAll("a").forEach(a => {
                    if ((a.innerText || "").includes("Share")) {
                        const b = document.createElement("button");
                        b.type = "button";
                        b.className = "btn-dark nh-u-share";
                        b.style.cssText = "padding:8px 12px;font-size:12px;border-color:#25D366;color:#25D366;cursor:pointer;";
                        b.innerText = "📲 Share (+15 pts)";
                        b.onclick = function() { shareNolanItem("song", item.id, item.title + " - " + (item.creator || "")); };
                        a.parentNode.replaceChild(b, a);
                    }
                });
            }
        };
    }

    // Attach to Entertainment News
    const prevN = window.openNewsReader;
    if (typeof prevN === "function") {
        window.openNewsReader = function(id) {
            prevN(id);
            const n = allNews.find(x => x.id === id);
            const body = document.getElementById("mainModalBody");
            if (n && body) {
                body.querySelectorAll("a").forEach(a => {
                    if ((a.innerText || "").includes("Share")) {
                        const b = document.createElement("button");
                        b.type = "button";
                        b.className = "nh-u-share";
                        b.style.cssText = "flex:1;background:#25D366;color:#000;border:none;text-align:center;padding:11px;border-radius:10px;font-size:13.5px;font-weight:800;cursor:pointer;";
                        b.innerText = "📲 Share on WhatsApp (+15 pts)";
                        b.onclick = function() { shareNolanItem("news", n.id, n.title); };
                        a.parentNode.replaceChild(b, a);
                    }
                });
            }
        };
    }
})();
/* === AUTO-LANDSCAPE ORIENTATION ON FULLSCREEN (MOBILE CINEMA MODE) === */
(function initAutoLandscapeFullscreen() {
    function lockLandscape() {
        if (screen.orientation && screen.orientation.lock) {
            screen.orientation.lock("landscape").catch(function() {});
        }
    }

    function unlockOrientation() {
        if (screen.orientation && screen.orientation.unlock) {
            try { screen.orientation.unlock(); } catch (e) {}
        }
    }

    // Listen whenever any fullscreen opens or closes (including iframe fullscreen)
    document.addEventListener("fullscreenchange", function() {
        if (document.fullscreenElement) {
            lockLandscape();
        } else {
            unlockOrientation();
        }
    });

    // Also trigger landscape directly when tapping NolanHub's custom Fullscreen button
    document.addEventListener("click", function(e) {
        const btn = e.target && e.target.closest ? e.target.closest("button") : null;
        if (btn && (btn.innerText || "").includes("Fullscreen")) {
            setTimeout(lockLandscape, 150);
        }
    });
})();
/* === ADMIN WEBSITE ANALYTICS STUDIO (REAL-TIME FIREBASE METRICS) === */
(function initAdminAnalyticsStudio() {
    // 1. Track real visitor device & traffic source silently in background
    (function recordVisitTelemetry() {
        if (sessionStorage.getItem("nhVisitLogged")) return;
        sessionStorage.setItem("nhVisitLogged", "1");

        const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
        const deviceKey = isMobile ? "mobile" : "desktop";

        const ref = (document.referrer || "").toLowerCase();
        const search = (window.location.search || "").toLowerCase();
        let sourceKey = "direct";
        if (search.indexOf("watch=") !== -1 || search.indexOf("song=") !== -1 || search.indexOf("news=") !== -1 || ref.indexOf("whatsapp") !== -1 || ref.indexOf("instagram") !== -1 || ref.indexOf("tiktok") !== -1 || ref.indexOf("facebook") !== -1) {
            sourceKey = "social";
        } else if (ref.indexOf("google.") !== -1 || ref.indexOf("bing.") !== -1) {
            sourceKey = "google";
        }

        const dayKey = new Date().toISOString().slice(0, 10);

        fetch(DB_URL + "/analytics.json").then(r => r.json()).then(data => {
            const cur = data || {};
            const dev = cur.devices || { mobile: 0, desktop: 0 };
            const src = cur.sources || { direct: 0, social: 0, google: 0 };
            const daily = cur.daily || {};

            dev[deviceKey] = (Number(dev[deviceKey]) || 0) + 1;
            src[sourceKey] = (Number(src[sourceKey]) || 0) + 1;
            daily[dayKey] = (Number(daily[dayKey]) || 0) + 1;

            fetch(DB_URL + "/analytics.json", {
                method: "PATCH",
                body: JSON.stringify({ devices: dev, sources: src, daily: daily })
            });
        }).catch(() => {});
    })();

    // 2. Render full Analytics Studio view inside Admin Modal
    window.renderAdminAnalyticsView = async function() {
        if (!isSuperAdmin()) return;
        const body = document.getElementById("mainModalBody");
        if (!body) return;

        let analyticsData = { devices: { mobile: 1, desktop: 0 }, sources: { direct: 1, social: 0, google: 0 }, daily: {} };
        try {
            const res = await fetch(DB_URL + "/analytics.json");
            const json = await res.json();
            if (json) analyticsData = json;
        } catch (e) {}

        const now = Date.now();
        const liveNow = allUsers.filter(u => u.lastActive && (now - u.lastActive) < 45000).length;
        const mediaViews = allMedia.reduce((sum, m) => sum + (Number(m.views) || 0), 0);
        const newsViews = allNews.reduce((sum, n) => sum + (Number(n.views) || 0), 0);
        const totalViews = mediaViews + newsViews;

        const totalSec = allUsers.reduce((sum, u) => sum + (Number(u.secondsSpent) || 0), 0);
        const totalHrs = (totalSec / 3600).toFixed(1);
        const avgMin = allUsers.length ? Math.round((totalSec / allUsers.length) / 60) : 0;

        const returningUsers = allUsers.filter(u => ((Number(u.moviesWatched) || 0) + (Number(u.seriesWatched) || 0) + (Number(u.songsPlayed) || 0)) > 1).length;
        const returningPct = allUsers.length ? Math.round((returningUsers / allUsers.length) * 100) : 0;

        // Top 5 Viewed Content (Media + News combined)
        const combinedContent = [
            ...allMedia.map(m => ({ title: m.title, image: m.image, views: Number(m.views) || 0, tag: m.type === "music" ? "🎵 Music" : (m.type === "series" ? "📺 Series" : "🎬 Movie") })),
            ...allNews.map(n => ({ title: n.title, image: n.image, views: Number(n.views) || 0, tag: "📰 News" }))
        ].sort((a, b) => b.views - a.views).slice(0, 5);

        // Devices & Sources percentages
        const dev = analyticsData.devices || { mobile: 1, desktop: 0 };
        const devTotal = (Number(dev.mobile) || 0) + (Number(dev.desktop) || 0) || 1;
        const mobPct = Math.round(((Number(dev.mobile) || 0) / devTotal) * 100);
        const deskPct = 100 - mobPct;

        const src = analyticsData.sources || { direct: 1, social: 0, google: 0 };
        const srcTotal = (Number(src.direct) || 0) + (Number(src.social) || 0) + (Number(src.google) || 0) || 1;
        const dirPct = Math.round(((Number(src.direct) || 0) / srcTotal) * 100);
        const socPct = Math.round(((Number(src.social) || 0) / srcTotal) * 100);
        const gooPct = Math.max(0, 100 - dirPct - socPct);

        // Last 7 days bar chart
        const dailyMap = analyticsData.daily || {};
        const last7 = [];
        for (let i = 6; i >= 0; i--) {
            const d = new Date(Date.now() - i * 86400000);
            const k = d.toISOString().slice(0, 10);
            const lbl = d.toLocaleDateString("en-US", { weekday: "short" });
            last7.push({ label: lbl, val: Number(dailyMap[k]) || 0 });
        }
        const maxDay = Math.max(1, ...last7.map(x => x.val));

        body.innerHTML = `
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;flex-wrap:wrap;gap:8px;">
                <div>
                    <h2 style="font-size:20px;font-weight:900;color:#fff;margin:0;">📈 NolanHub Website Analytics</h2>
                    <div style="font-size:11.5px;color:#9ca3af;">Real-time audience, watch time &amp; content performance</div>
                </div>
                <div style="display:flex;gap:8px;">
                    <button class="btn-dark" onclick="openAdminDashboard('dashboard')">← Back to Panel</button>
                    <button class="btn-red" onclick="closeMainModal()">✕ Close</button>
                </div>
            </div>

            <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:10px;margin-bottom:14px;">
                <div style="background:linear-gradient(145deg,#2a0d14,#11141f);border:1px solid rgba(229,9,20,0.4);border-radius:14px;padding:13px;">
                    <div style="font-size:11px;color:#fca5a5;font-weight:800;">👁 TOTAL CONTENT VIEWS</div>
                    <div style="font-size:24px;font-weight:900;color:#fff;margin:3px 0;">${totalViews.toLocaleString()}</div>
                    <div style="font-size:11px;color:#25D366;font-weight:700;">Media (${mediaViews}) + News (${newsViews})</div>
                </div>
                <div style="background:linear-gradient(145deg,#0b291e,#11141f);border:1px solid rgba(37,211,102,0.4);border-radius:14px;padding:13px;">
                    <div style="font-size:11px;color:#86efac;font-weight:800;">🟢 LIVE VISITORS NOW</div>
                    <div style="font-size:24px;font-weight:900;color:#fff;margin:3px 0;">${liveNow} <span style="font-size:12px;color:#25D366;">Online</span></div>
                    <div style="font-size:11px;color:#cbd5e1;">Total Members: <strong>${allUsers.length}</strong></div>
                </div>
                <div style="background:linear-gradient(145deg,#0f1f3d,#11141f);border:1px solid rgba(56,189,248,0.4);border-radius:14px;padding:13px;">
                    <div style="font-size:11px;color:#7dd3fc;font-weight:800;">⏱ TOTAL WATCH TIME</div>
                    <div style="font-size:24px;font-weight:900;color:#fff;margin:3px 0;">${totalHrs} hrs</div>
                    <div style="font-size:11px;color:#cbd5e1;">Avg. per member: <strong>${avgMin} mins</strong></div>
                </div>
                <div style="background:linear-gradient(145deg,#2b1d0a,#11141f);border:1px solid rgba(251,191,36,0.4);border-radius:14px;padding:13px;">
                    <div style="font-size:11px;color:#fde047;font-weight:800;">🔄 RETURNING MEMBERS</div>
                    <div style="font-size:24px;font-weight:900;color:#fff;margin:3px 0;">${returningPct}%</div>
                    <div style="font-size:11px;color:#cbd5e1;">${returningUsers} loyal repeat fans</div>
                </div>
            </div>

            <div style="background:#0c0e14;border:1px solid rgba(255,255,255,0.08);border-radius:14px;padding:14px;margin-bottom:14px;">
                <div style="font-size:13px;font-weight:900;color:#fff;margin-bottom:10px;">📊 7-Day Visitor Trend</div>
                <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:8px;align-items:end;height:95px;padding-top:10px;">
                    ${last7.map(d => {
                        const hPct = Math.max(12, Math.round((d.val / maxDay) * 100));
                        return `<div style="display:flex;flex-direction:column;align-items:center;height:100%;justify-content:flex-end;">
                            <span style="font-size:10px;color:#fbbf24;font-weight:800;margin-bottom:3px;">${d.val}</span>
                            <div style="width:100%;max-width:28px;height:${hPct}%;background:linear-gradient(180deg,#e50914,#fbbf24);border-radius:6px 6px 2px 2px;"></div>
                            <span style="font-size:10px;color:#9ca3af;margin-top:4px;">${d.label}</span>
                        </div>`;
                    }).join("")}
                </div>
            </div>

            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px;margin-bottom:14px;">
                <div style="background:#0c0e14;border:1px solid rgba(255,255,255,0.08);border-radius:14px;padding:14px;">
                    <div style="font-size:13px;font-weight:900;color:#fff;margin-bottom:10px;">📱 Devices Used</div>
                    <div style="margin-bottom:8px;">
                        <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:4px;"><span>📱 Mobile Phones</span><strong style="color:#fbbf24;">${mobPct}%</strong></div>
                        <div style="height:6px;background:#1e2230;border-radius:4px;overflow:hidden;"><div style="width:${mobPct}%;height:100%;background:#fbbf24;"></div></div>
                    </div>
                    <div>
                        <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:4px;"><span>💻 Desktop / Laptop</span><strong style="color:#38bdf8;">${deskPct}%</strong></div>
                        <div style="height:6px;background:#1e2230;border-radius:4px;overflow:hidden;"><div style="width:${deskPct}%;height:100%;background:#38bdf8;"></div></div>
                    </div>
                </div>

                <div style="background:#0c0e14;border:1px solid rgba(255,255,255,0.08);border-radius:14px;padding:14px;">
                    <div style="font-size:13px;font-weight:900;color:#fff;margin-bottom:10px;">🌐 Traffic Sources</div>
                    <div style="margin-bottom:7px;">
                        <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:3px;"><span>🔗 Direct Link</span><strong style="color:#e50914;">${dirPct}%</strong></div>
                        <div style="height:5px;background:#1e2230;border-radius:4px;overflow:hidden;"><div style="width:${dirPct}%;height:100%;background:#e50914;"></div></div>
                    </div>
                    <div style="margin-bottom:7px;">
                        <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:3px;"><span>📲 Social / WhatsApp</span><strong style="color:#25D366;">${socPct}%</strong></div>
                        <div style="height:5px;background:#1e2230;border-radius:4px;overflow:hidden;"><div style="width:${socPct}%;height:100%;background:#25D366;"></div></div>
                    </div>
                    <div>
                        <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:3px;"><span>🔍 Google Search</span><strong style="color:#fbbf24;">${gooPct}%</strong></div>
                        <div style="height:5px;background:#1e2230;border-radius:4px;overflow:hidden;"><div style="width:${gooPct}%;height:100%;background:#fbbf24;"></div></div>
                    </div>
                </div>
            </div>

            <div style="background:#0c0e14;border:1px solid rgba(255,255,255,0.08);border-radius:14px;padding:14px;">
                <div style="font-size:13px;font-weight:900;color:#fff;margin-bottom:10px;">🏆 Top 5 Most Viewed Content (Private)</div>
                <div style="display:flex;flex-direction:column;gap:8px;">
                    ${combinedContent.map((it, idx) => `
                        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:7px 10px;border-radius:10px;background:rgba(255,255,255,0.03);">
                            <div style="display:flex;align-items:center;gap:9px;min-width:0;">
                                <span style="font-size:13px;font-weight:900;color:#fbbf24;width:18px;">#${idx + 1}</span>
                                <img src="${it.image || 'logo.png'}" style="width:36px;height:36px;border-radius:6px;object-fit:cover;flex-shrink:0;">
                                <div style="min-width:0;">
                                    <div style="font-size:12.5px;font-weight:800;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${it.title}</div>
                                    <div style="font-size:10.5px;color:#9ca3af;">${it.tag}</div>
                                </div>
                            </div>
                            <span style="font-size:12px;font-weight:900;color:#ff5c66;flex-shrink:0;">👁 ${it.views}</span>
                        </div>
                    `).join("") || `<p style="color:#9ca3af;font-size:12px;">No content views recorded yet.</p>`}
                </div>
            </div>
        `;
    };

    // Inject "📈 Analytics" Tab into Admin Dashboard bar
    const prevAdminAnalytics = window.openAdminDashboard;
    if (typeof prevAdminAnalytics === "function") {
        window.openAdminDashboard = function(tab) {
            prevAdminAnalytics(tab);
            const body = document.getElementById("mainModalBody");
            const dashTabBtn = body ? body.querySelector("button[onclick=\"openAdminDashboard('dashboard')\"]") : null;
            if (dashTabBtn && dashTabBtn.parentElement && !body.querySelector(".nh-analytics-tab")) {
                const aBtn = document.createElement("button");
                aBtn.type = "button";
                aBtn.className = "btn-dark nh-analytics-tab";
                aBtn.style.cssText = "border-color:#fbbf24;color:#fbbf24;";
                aBtn.innerText = "📈 Analytics";
                aBtn.onclick = renderAdminAnalyticsView;
                dashTabBtn.parentElement.insertBefore(aBtn, dashTabBtn.nextSibling);
            }
        };
    }
})();

if (currentUser) {
    enterSite();
}
