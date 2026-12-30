/* === NOLANHUB UNIVERSAL PRO: FAST CACHE, ALL PHONES COMPATIBLE, FORGOT PASSWORD & COMMENTS === */
var DB_URL = "https://" + "nolanhub-9b543-default-rtdb" + ".firebaseio.com";
var ADMIN_USER = "Nolan";
var ADMIN_PASS = "nolan2027";

var allMedia = JSON.parse(localStorage.getItem("nhCacheMedia") || "[]");
var allNews = JSON.parse(localStorage.getItem("nhCacheNews") || "[]");
var allUsers = [];
var allInterpreters = JSON.parse(localStorage.getItem("nhCacheInterp") || "{}");
var currentUser = JSON.parse(localStorage.getItem("nhCurrentUser") || "null");
var isRegisterMode = false;
var activeInterpreter = "ALL";
var activeMovieTab = "ALL";
var activeMusicTab = "ALL";
var activeNewsTab = "ALL";
var adminTab = "dashboard";

function isSuperAdmin() {
    return currentUser && currentUser.username && currentUser.username.toLowerCase() === ADMIN_USER.toLowerCase() && currentUser.isAdmin === true;
}

function escHtml(str) {
    return String(str || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

// 1. AUTHENTICATION + FORGOT PASSWORD (COMPATIBLE WITH ALL PHONES)
window.toggleAuthMode = function() {
    isRegisterMode = !isRegisterMode;
    document.getElementById("authHeading").innerText = isRegisterMode ? "Create Account" : "Welcome Back";
    document.getElementById("authSub").innerText = isRegisterMode ? "Choose a username and password to join" : "Sign in to your NolanHub account";
    document.getElementById("authSubmitBtn").innerText = isRegisterMode ? "Sign Up" : "Sign In";
    document.getElementById("authSwitchPrompt").innerText = isRegisterMode ? "Already have an account?" : "Don't have an account?";
    document.getElementById("authToggleBtn").innerText = isRegisterMode ? "🔑 Back to Sign In" : "👤+ Create Account";
};

window.forgotPasswordFlow = function() {
    var uname = prompt("Enter your NolanHub Username to reset your password:");
    if (!uname || !uname.trim()) return;
    if (uname.trim().toLowerCase() === ADMIN_USER.toLowerCase()) {
        alert("Admin password reset is locked for security.");
        return;
    }
    fetch(DB_URL + "/users.json").then(function(r) { return r.json(); }).then(function(data) {
        var usersList = data ? Object.keys(data).map(function(k) { var o = data[k]; o.id = k; return o; }) : [];
        var found = usersList.find(function(u) { return (u.username || "").toLowerCase() === uname.trim().toLowerCase(); });
        if (!found) {
            alert("Username not found! Please check spelling or Create Account.");
            return;
        }
        var newPass = prompt("Hello " + found.username + "! Enter your new password:");
        if (!newPass || newPass.trim().length < 3) {
            alert("Password must be at least 3 characters.");
            return;
        }
        fetch(DB_URL + "/users/" + found.id + ".json", {
            method: "PATCH",
            body: JSON.stringify({ password: newPass.trim() })
        }).then(function() {
            alert("Password updated! You can now Sign In with your new password.");
        });
    }).catch(function() {
        alert("Network error, please check your internet connection.");
    });
};

window.handleAuthSubmit = function() {
    var uInp = document.getElementById("authUserInp");
    var pInp = document.getElementById("authPassInp");
    var btn = document.getElementById("authSubmitBtn");
    var uname = (uInp ? uInp.value : "").trim();
    var pass = (pInp ? pInp.value : "").trim();
    if (!uname || !pass) {
        alert("Please enter both your username and password!");
        return;
    }

    if (uname.toLowerCase() === ADMIN_USER.toLowerCase() && pass === ADMIN_PASS) {
        currentUser = { id: "admin_nolan", username: ADMIN_USER, isAdmin: true };
        localStorage.setItem("nhCurrentUser", JSON.stringify(currentUser));
        enterSite();
        return;
    }

    if (btn) btn.innerText = "Loading...";
    fetch(DB_URL + "/users.json").then(function(r) { return r.json(); }).then(function(data) {
        if (btn) btn.innerText = isRegisterMode ? "Sign Up" : "Sign In";
        var usersList = data ? Object.keys(data).map(function(k) { var o = data[k]; o.id = k; return o; }) : [];

        if (isRegisterMode) {
            var exists = usersList.find(function(u) { return (u.username || "").toLowerCase() === uname.toLowerCase(); });
            if (exists) {
                alert("That username is already taken! Choose another or Sign In.");
                return;
            }
            var newUser = {
                username: uname,
                password: pass,
                secondsSpent: 0,
                moviesWatched: 0,
                seriesWatched: 0,
                songsPlayed: 0,
                favorites: [],
                recentActivity: [],
                joinedAt: new Date().toLocaleDateString(),
                lastActive: Date.now()
            };
            fetch(DB_URL + "/users.json", { method: "POST", body: JSON.stringify(newUser) })
                .then(function(pr) { return pr.json(); })
                .then(function(pj) {
                    currentUser = { id: pj.name, username: uname, isAdmin: false };
                    localStorage.setItem("nhCurrentUser", JSON.stringify(currentUser));
                    enterSite();
                });
        } else {
            var found = usersList.find(function(u) { return (u.username || "").toLowerCase() === uname.toLowerCase() && u.password === pass; });
            if (!found) {
                alert("Invalid username or password! Click 'Forgot Password?' if you forgot it.");
                return;
            }
            currentUser = { id: found.id, username: found.username, isAdmin: false };
            localStorage.setItem("nhCurrentUser", JSON.stringify(currentUser));
            enterSite();
        }
    }).catch(function() {
        if (btn) btn.innerText = isRegisterMode ? "Sign Up" : "Sign In";
        alert("Network error, please check your connection and try again.");
    });
};

window.logoutUser = function() {
    var name = currentUser ? currentUser.username : "";
    if (confirm("Sign out of your account (" + name + ")?")) {
        localStorage.removeItem("nhCurrentUser");
        currentUser = null;
        closeMainModal();
        document.getElementById("authOverlay").style.display = "flex";
    }
};

function enterSite() {
    document.getElementById("authOverlay").style.display = "none";
    var uBtn = document.getElementById("userProfileBtn");
    uBtn.innerText = "👤 " + currentUser.username;
    uBtn.onclick = function() { openUserDashboard(currentUser.id); };
    document.getElementById("adminDashBtn").style.display = isSuperAdmin() ? "inline-block" : "none";
    if (allMedia.length || allNews.length) renderAll();
    loadData();
}

// 2. LIVE USER TIME TRACKER
setInterval(function() {
    if (!currentUser || isSuperAdmin() || document.hidden) return;
    fetch(DB_URL + "/users/" + currentUser.id + "/secondsSpent.json")
        .then(function(r) { return r.json(); })
        .then(function(curSec) {
            fetch(DB_URL + "/users/" + currentUser.id + ".json", {
                method: "PATCH",
                body: JSON.stringify({ secondsSpent: (curSec || 0) + 15, lastActive: Date.now() })
            });
        }).catch(function() {});
}, 15000);

function formatDuration(sec) {
    sec = Number(sec) || 0;
    var h = Math.floor(sec / 3600);
    var m = Math.floor((sec % 3600) / 60);
    var s = sec % 60;
    if (h > 0) return h + "h " + m + "m";
    if (m > 0) return m + "m " + s + "s";
    return s + "s";
}

// 3. FAST DATA LOADER WITH INSTANT CACHE
function loadData() {
    Promise.all([
        fetch(DB_URL + "/media.json").then(function(r) { return r.json(); }),
        fetch(DB_URL + "/news.json").then(function(r) { return r.json(); }),
        fetch(DB_URL + "/users.json").then(function(r) { return r.json(); }),
        fetch(DB_URL + "/interpreters.json").then(function(r) { return r.json(); })
    ]).then(function(res) {
        var mData = res[0], nData = res[1], uData = res[2], iData = res[3];
        allMedia = mData ? Object.keys(mData).map(function(k) { var o = mData[k]; o.id = k; return o; }).reverse() : [];
        allNews = nData ? Object.keys(nData).map(function(k) { var o = nData[k]; o.id = k; return o; }).reverse() : [];
        allUsers = uData ? Object.keys(uData).map(function(k) { var o = uData[k]; o.id = k; return o; }).reverse() : [];
        allInterpreters = iData || {};

        try {
            localStorage.setItem("nhCacheMedia", JSON.stringify(allMedia));
            localStorage.setItem("nhCacheNews", JSON.stringify(allNews));
            localStorage.setItem("nhCacheInterp", JSON.stringify(allInterpreters));
        } catch (e) {}
        renderAll();
    }).catch(function(e) { console.error(e); });
}

function recordUserActivity(item) {
    if (!currentUser || isSuperAdmin()) return;
    fetch(DB_URL + "/users/" + currentUser.id + ".json").then(function(r) { return r.json(); }).then(function(u) {
        if (!u) return;
        var mWatched = (u.moviesWatched || 0) + (item.type === "movie" || !item.type ? 1 : 0);
        var sWatched = (u.seriesWatched || 0) + (item.type === "series" ? 1 : 0);
        var sPlayed = (u.songsPlayed || 0) + (item.type === "music" ? 1 : 0);
        var rec = Array.isArray(u.recentActivity) ? u.recentActivity : [];
        rec = [{ id: item.id, title: item.title, image: item.image, type: item.type || "movie" }].concat(rec.filter(function(x) { return x.id !== item.id; })).slice(0, 6);
        fetch(DB_URL + "/users/" + currentUser.id + ".json", {
            method: "PATCH",
            body: JSON.stringify({ moviesWatched: mWatched, seriesWatched: sWatched, songsPlayed: sPlayed, recentActivity: rec })
        });
    }).catch(function() {});
}

window.toggleFavorite = function(mediaId) {
    if (!currentUser || isSuperAdmin()) {
        alert("Sign in with a user account to save favorites!");
        return;
    }
    fetch(DB_URL + "/users/" + currentUser.id + "/favorites.json").then(function(r) { return r.json(); }).then(function(favs) {
        if (!Array.isArray(favs)) favs = [];
        if (favs.indexOf(mediaId) !== -1) {
            favs = favs.filter(function(x) { return x !== mediaId; });
            alert("Removed from Favorites");
        } else {
            favs.push(mediaId);
            alert("Added to Favorites ❤️");
        }
        fetch(DB_URL + "/users/" + currentUser.id + "/favorites.json", { method: "PUT", body: JSON.stringify(favs) });
    });
};

// 4. COMMENT BOX SYSTEM (FOR MOVIES, SERIES, SONGS & NEWS)
window.renderCommentsSection = function(targetId) {
    return '<div style="margin-top:18px;padding-top:14px;border-top:1px solid rgba(255,255,255,0.1);">' +
        '<div style="font-size:15px;font-weight:900;color:#fff;margin-bottom:10px;">💬 Comments</div>' +
        '<div style="display:flex;gap:8px;margin-bottom:12px;">' +
            '<input id="nhCommentInp" class="inp" style="margin:0;flex:1;" placeholder="Write a comment as ' + escHtml(currentUser ? currentUser.username : "Guest") + '...">' +
            '<button class="btn-red" onclick="postComment(\'' + targetId + '\')">Post</button>' +
        '</div>' +
        '<div id="nhCommentsList" style="display:flex;flex-direction:column;gap:8px;max-height:220px;overflow-y:auto;">' +
            '<p style="color:#9ca3af;font-size:12px;">Loading comments...</p>' +
        '</div>' +
    '</div>';
};

window.loadComments = function(targetId) {
    var box = document.getElementById("nhCommentsList");
    if (!box) return;
    fetch(DB_URL + "/comments/" + targetId + ".json").then(function(r) { return r.json(); }).then(function(data) {
        var list = data ? Object.keys(data).map(function(k) { var o = data[k]; o.id = k; return o; }).reverse() : [];
        if (!list.length) {
            box.innerHTML = '<p style="color:#9ca3af;font-size:12.5px;">No comments yet. Be the first to comment!</p>';
            return;
        }
        box.innerHTML = list.map(function(c) {
            var initial = (c.user || "U").charAt(0).toUpperCase();
            return '<div style="background:#0c0e14;border:1px solid rgba(255,255,255,0.07);border-radius:10px;padding:9px 12px;display:flex;align-items:flex-start;justify-content:space-between;gap:8px;">' +
                '<div style="display:flex;gap:9px;min-width:0;">' +
                    '<div style="width:28px;height:28px;border-radius:50%;background:#e50914;color:#fff;font-size:12px;font-weight:900;display:flex;align-items:center;justify-content:center;flex-shrink:0;">' + initial + '</div>' +
                    '<div style="min-width:0;">' +
                        '<div style="font-size:12px;font-weight:800;color:#fbbf24;">' + escHtml(c.user) + ' <span style="color:#6b7280;font-weight:400;font-size:10.5px;">• ' + escHtml(c.date || "") + '</span></div>' +
                        '<div style="font-size:13px;color:#e5e7eb;margin-top:2px;word-wrap:break-word;">' + escHtml(c.text) + '</div>' +
                    '</div>' +
                '</div>' +
                (isSuperAdmin() ? '<button onclick="deleteComment(\'' + targetId + '\',\'' + c.id + '\')" style="background:#7f1d1d;color:#fff;border:none;border-radius:5px;padding:2px 6px;font-size:10px;cursor:pointer;">🗑</button>' : '') +
            '</div>';
        }).join("");
    }).catch(function() {});
};

window.postComment = function(targetId) {
    var inp = document.getElementById("nhCommentInp");
    var txt = (inp ? inp.value : "").trim();
    if (!txt) return;
    var payload = {
        user: currentUser ? currentUser.username : "Guest",
        text: txt,
        date: new Date().toLocaleDateString()
    };
    inp.value = "";
    fetch(DB_URL + "/comments/" + targetId + ".json", { method: "POST", body: JSON.stringify(payload) })
        .then(function() { loadComments(targetId); });
};

window.deleteComment = function(targetId, commentId) {
    if (!confirm("Delete this comment?")) return;
    fetch(DB_URL + "/comments/" + targetId + "/" + commentId + ".json", { method: "DELETE" })
        .then(function() { loadComments(targetId); });
};

// 5. USER PROFILE & ACTIVITY CARD
window.openUserDashboard = function(userId, fromAdmin) {
    if (isSuperAdmin() && userId === "admin_nolan") {
        if (confirm("Sign out of NolanHub Admin?")) logoutUser();
        return;
    }
    var u = allUsers.find(function(x) { return x.id === userId; });
    if (!u) return;

    var now = Date.now();
    var isOnline = u.lastActive && (now - u.lastActive) < 45000;
    var favCount = Array.isArray(u.favorites) ? u.favorites.length : 0;
    var recentList = Array.isArray(u.recentActivity) ? u.recentActivity : [];
    var initial = (u.username || "U").charAt(0).toUpperCase();

    var modal = document.getElementById("mainModal");
    var body = document.getElementById("mainModalBody");
    body.innerHTML =
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">' +
            (fromAdmin ? '<button class="btn-dark" onclick="openAdminDashboard(\'users\')">← Back to Users</button>' : '<span style="font-size:13px;color:#9ca3af;font-weight:700;">NolanHub Member Profile</span>') +
            '<button class="btn-red" onclick="closeMainModal()">✕ Close</button>' +
        '</div>' +
        '<div style="background:linear-gradient(135deg,#1d1035,#121626);border:1px solid rgba(139,92,246,0.35);border-radius:16px;padding:18px;display:flex;align-items:center;gap:16px;margin-bottom:16px;">' +
            '<div style="width:62px;height:62px;border-radius:50%;background:#7c3aed;color:#fff;font-size:26px;font-weight:900;display:flex;align-items:center;justify-content:center;flex-shrink:0;">' + initial + '</div>' +
            '<div>' +
                '<h2 style="font-size:22px;font-weight:900;color:#fff;margin-bottom:2px;">' + escHtml(u.username) + '</h2>' +
                '<div style="font-size:12px;color:#cbd5e1;margin-bottom:6px;">NolanHub Member</div>' +
                '<span style="background:' + (isOnline ? '#7c3aed' : '#374151') + ';color:#fff;font-size:11px;font-weight:800;padding:3px 12px;border-radius:20px;">' + (isOnline ? 'Active Now' : 'Offline') + '</span>' +
            '</div>' +
        '</div>' +
        '<div style="background:#0c0e14;border:1px solid rgba(255,255,255,0.08);border-radius:14px;padding:14px;margin-bottom:14px;">' +
            '<div style="font-size:14px;font-weight:800;margin-bottom:10px;color:#fff;">Account Information</div>' +
            '<div style="display:flex;justify-content:space-between;font-size:13px;padding:6px 0;border-bottom:1px solid rgba(255,255,255,0.05);"><span style="color:#9ca3af;">👤 Username</span><strong style="color:#fff;">' + escHtml(u.username) + '</strong></div>' +
            (fromAdmin ? '<div style="display:flex;justify-content:space-between;font-size:13px;padding:6px 0;border-bottom:1px solid rgba(255,255,255,0.05);"><span style="color:#9ca3af;">🔑 Password</span><strong style="color:#38bdf8;">' + escHtml(u.password || "-") + '</strong></div>' : '') +
            '<div style="display:flex;justify-content:space-between;font-size:13px;padding:6px 0;border-bottom:1px solid rgba(255,255,255,0.05);"><span style="color:#9ca3af;">📅 Joined Date</span><strong style="color:#fff;">' + escHtml(u.joinedAt || "Dec 2026") + '</strong></div>' +
            '<div style="display:flex;justify-content:space-between;font-size:13px;padding:6px 0;"><span style="color:#9ca3af;">⏱ Total Time on Site</span><strong style="color:#fbbf24;">' + formatDuration(u.secondsSpent) + '</strong></div>' +
        '</div>' +
        '<div style="background:#0c0e14;border:1px solid rgba(255,255,255,0.08);border-radius:14px;padding:14px;margin-bottom:14px;">' +
            '<div style="font-size:14px;font-weight:800;margin-bottom:10px;color:#fff;">Activity Summary</div>' +
            '<div style="display:flex;justify-content:space-between;font-size:13px;padding:6px 0;border-bottom:1px solid rgba(255,255,255,0.05);"><span style="color:#9ca3af;">🎬 Movies Watched</span><strong style="color:#fff;">' + (u.moviesWatched || 0) + '</strong></div>' +
            '<div style="display:flex;justify-content:space-between;font-size:13px;padding:6px 0;border-bottom:1px solid rgba(255,255,255,0.05);"><span style="color:#9ca3af;">📺 Series Watched</span><strong style="color:#fff;">' + (u.seriesWatched || 0) + '</strong></div>' +
            '<div style="display:flex;justify-content:space-between;font-size:13px;padding:6px 0;border-bottom:1px solid rgba(255,255,255,0.05);"><span style="color:#9ca3af;">🎵 Songs Played</span><strong style="color:#fff;">' + (u.songsPlayed || 0) + '</strong></div>' +
            '<div style="display:flex;justify-content:space-between;font-size:13px;padding:6px 0;"><span style="color:#9ca3af;">❤️ Favorites Saved</span><strong style="color:#f43f5e;">' + favCount + '</strong></div>' +
        '</div>' +
        (recentList.length ? '<div style="margin-bottom:14px;"><div style="font-size:14px;font-weight:800;margin-bottom:8px;">Recent Activity</div><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;">' +
            recentList.slice(0, 3).map(function(r) {
                return '<div style="background:#0c0e14;border-radius:10px;overflow:hidden;border:1px solid rgba(255,255,255,0.08);"><img src="' + r.image + '" style="width:100%;aspect-ratio:16/10;object-fit:cover;"><div style="padding:6px;font-size:11px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + escHtml(r.title) + '</div></div>';
            }).join("") + '</div></div>' : '') +
        (!fromAdmin ? '<button class="btn-red" style="width:100%;padding:11px;" onclick="logoutUser()">🚪 Sign Out</button>' : '');
    modal.style.display = "flex";
};

// 6. PRO ADMIN DASHBOARD
window.openAdminDashboard = function(tab) {
    if (!isSuperAdmin()) return;
    if (tab) adminTab = tab;

    var now = Date.now();
    var onlineCount = allUsers.filter(function(u) { return u.lastActive && (now - u.lastActive) < 45000; }).length;
    var moviesCount = allMedia.filter(function(m) { return (m.type || "movie") === "movie"; }).length;
    var seriesCount = allMedia.filter(function(m) { return m.type === "series"; }).length;
    var songsCount = allMedia.filter(function(m) { return m.type === "music"; }).length;
    var totalHours = Math.round(allUsers.reduce(function(acc, u) { return acc + (u.secondsSpent || 0); }, 0) / 3600);

    var tabsNav =
        '<div style="display:flex;gap:6px;overflow-x:auto;padding-bottom:10px;margin-bottom:16px;border-bottom:1px solid rgba(255,255,255,0.08);">' +
            '<button class="' + (adminTab === 'dashboard' ? 'btn-red' : 'btn-dark') + '" onclick="openAdminDashboard(\'dashboard\')">🏠 Dashboard</button>' +
            '<button class="' + (adminTab === 'users' ? 'btn-red' : 'btn-dark') + '" onclick="openAdminDashboard(\'users\')">👥 Users (' + allUsers.length + ')</button>' +
            '<button class="' + (adminTab === 'movies' ? 'btn-red' : 'btn-dark') + '" onclick="openAdminDashboard(\'movies\')">🎬 Movies (' + moviesCount + ')</button>' +
            '<button class="' + (adminTab === 'series' ? 'btn-red' : 'btn-dark') + '" onclick="openAdminDashboard(\'series\')">📺 Series (' + seriesCount + ')</button>' +
            '<button class="' + (adminTab === 'music' ? 'btn-red' : 'btn-dark') + '" onclick="openAdminDashboard(\'music\')">🎵 Music (' + songsCount + ')</button>' +
            '<button class="' + (adminTab === 'news' ? 'btn-red' : 'btn-dark') + '" onclick="openAdminDashboard(\'news\')">📰 News (' + allNews.length + ')</button>' +
        '</div>';

    var contentHtml = "";
    if (adminTab === "dashboard") {
        contentHtml =
            '<div style="display:grid;grid-template-columns:repeat(2,1fr);gap:10px;margin-bottom:16px;">' +
                '<div style="background:linear-gradient(135deg,#6d28d9,#4c1d95);border-radius:14px;padding:14px;"><div style="font-size:24px;font-weight:900;">' + allUsers.length + '</div><div style="font-size:12px;opacity:0.9;">Registered Users (' + onlineCount + ' Online 🟢)</div></div>' +
                '<div style="background:linear-gradient(135deg,#1d4ed8,#1e3a8a);border-radius:14px;padding:14px;"><div style="font-size:24px;font-weight:900;">' + (moviesCount + seriesCount) + '</div><div style="font-size:12px;opacity:0.9;">Movies (' + moviesCount + ') & Series (' + seriesCount + ')</div></div>' +
                '<div style="background:linear-gradient(135deg,#059669,#065f46);border-radius:14px;padding:14px;"><div style="font-size:24px;font-weight:900;">' + songsCount + '</div><div style="font-size:12px;opacity:0.9;">Music Tracks</div></div>' +
                '<div style="background:linear-gradient(135deg,#d97706,#92400e);border-radius:14px;padding:14px;"><div style="font-size:24px;font-weight:900;">' + allNews.length + '</div><div style="font-size:12px;opacity:0.9;">News Articles • ' + totalHours + 'h Watch Time</div></div>' +
            '</div>' +
            '<div style="display:grid;grid-template-columns:repeat(2,1fr);gap:8px;margin-bottom:16px;">' +
                '<button class="btn-red" onclick="openAddModal(\'movie\')">+ Add Movie (Single / Part A,B,C)</button>' +
                '<button class="btn-red" style="background:#7c3aed;" onclick="openAddModal(\'series\')">+ Add Series (Seasons & Eps)</button>' +
                '<button class="btn-red" style="background:#059669;" onclick="openAddModal(\'music\')">+ Add Song</button>' +
                '<button class="btn-dark" onclick="openAddModal(\'news\')">+ Add News</button>' +
            '</div>' +
            '<div style="background:#0c0e14;border:1px solid rgba(255,255,255,0.08);border-radius:14px;padding:14px;">' +
                '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;"><span style="font-size:14px;font-weight:800;">Recent Signups (Click user to inspect)</span><button style="background:none;border:none;color:#8b5cf6;font-size:12px;font-weight:700;cursor:pointer;" onclick="openAdminDashboard(\'users\')">View All →</button></div>' +
                (allUsers.slice(0, 5).map(function(u) {
                    return '<div onclick="openUserDashboard(\'' + u.id + '\', true)" style="display:flex;justify-content:space-between;align-items:center;padding:8px;border-radius:8px;background:rgba(255,255,255,0.03);margin-bottom:6px;cursor:pointer;">' +
                        '<div><strong style="color:#fff;font-size:13px;">👤 ' + escHtml(u.username) + '</strong><div style="font-size:11px;color:#9ca3af;">Joined: ' + escHtml(u.joinedAt || "Recently") + '</div></div>' +
                        '<span style="color:#fbbf24;font-size:12px;font-weight:800;">⏱ ' + formatDuration(u.secondsSpent) + ' →</span>' +
                    '</div>';
                }).join("") || '<p style="color:#9ca3af;font-size:13px;">No registered users yet.</p>') +
            '</div>';
    } else if (adminTab === "users") {
        contentHtml =
            '<p style="font-size:12px;color:#9ca3af;margin-bottom:10px;">Click any user below to view their activity & password:</p>' +
            '<div style="max-height:340px;overflow-y:auto;border:1px solid rgba(255,255,255,0.08);border-radius:12px;">' +
                '<table style="width:100%;border-collapse:collapse;font-size:12.5px;text-align:left;">' +
                    '<thead><tr style="background:#181b26;color:#9ca3af;"><th style="padding:10px;">User</th><th style="padding:10px;">Joined</th><th style="padding:10px;">Time</th><th style="padding:10px;">Status</th><th style="padding:10px;"></th></tr></thead>' +
                    '<tbody>' + (allUsers.map(function(u) {
                        var isOnline = u.lastActive && (now - u.lastActive) < 45000;
                        return '<tr onclick="openUserDashboard(\'' + u.id + '\', true)" style="border-top:1px solid rgba(255,255,255,0.06);cursor:pointer;">' +
                            '<td style="padding:10px;font-weight:800;color:#fff;">👤 ' + escHtml(u.username) + '</td>' +
                            '<td style="padding:10px;color:#9ca3af;">' + escHtml(u.joinedAt || "-") + '</td>' +
                            '<td style="padding:10px;color:#fbbf24;font-weight:700;">' + formatDuration(u.secondsSpent) + '</td>' +
                            '<td style="padding:10px;">' + (isOnline ? '<span style="color:#25D366;font-weight:800;">Active</span>' : '<span style="color:#6b7280;">Offline</span>') + '</td>' +
                            '<td style="padding:10px;"><button onclick="event.stopPropagation();deleteEntry(\'users\',\'' + u.id + '\',true)" style="background:#7f1d1d;color:#fff;border:none;border-radius:6px;padding:3px 7px;font-size:11px;cursor:pointer;">🗑</button></td>' +
                        '</tr>';
                    }).join("") || '<tr><td colspan="5" style="padding:14px;text-align:center;color:#9ca3af;">No users found.</td></tr>') + '</tbody>' +
                '</table>' +
            '</div>';
    } else if (adminTab === "movies" || adminTab === "series" || adminTab === "music") {
        var targetType = adminTab === "movies" ? "movie" : adminTab;
        var list = allMedia.filter(function(m) { return (m.type || "movie") === targetType; });
        contentHtml =
            '<button class="btn-red" style="width:100%;margin-bottom:12px;" onclick="openAddModal(\'' + targetType + '\')">+ Add New ' + adminTab.toUpperCase() + '</button>' +
            '<div style="max-height:320px;overflow-y:auto;display:flex;flex-direction:column;gap:8px;">' +
                (list.map(function(it) {
                    var epCount = Array.isArray(it.parts) ? it.parts.length : 1;
                    return '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;background:#0c0e14;padding:8px 12px;border-radius:10px;border:1px solid rgba(255,255,255,0.08);">' +
                        '<div style="display:flex;align-items:center;gap:10px;min-width:0;"><img src="' + it.image + '" style="width:40px;height:40px;border-radius:6px;object-fit:cover;flex-shrink:0;"><div style="min-width:0;"><div style="font-weight:800;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + escHtml(it.title || 'Untitled') + '</div><div style="font-size:11px;color:#9ca3af;">' + escHtml(it.creator || "") + ' • ' + epCount + ' ' + (it.type === 'series' ? 'Eps' : 'Part(s)') + '</div></div></div>' +
                        '<div style="display:flex;gap:6px;flex-shrink:0;">' +
                            (it.type !== 'music' ? '<button onclick="openAddPartModal(\'' + it.id + '\')" style="background:#2563eb;color:#fff;border:none;border-radius:6px;padding:5px 9px;font-size:11px;font-weight:700;cursor:pointer;">+ Part/Ep</button>' : '') +
                            '<button onclick="deleteEntry(\'media\',\'' + it.id + '\',true)" style="background:#7f1d1d;color:#fff;border:none;border-radius:6px;padding:5px 9px;font-size:11px;cursor:pointer;">🗑</button>' +
                        '</div>' +
                    '</div>';
                }).join("") || '<p style="color:#9ca3af;font-size:13px;">No items in this category yet.</p>') +
            '</div>';
    } else if (adminTab === "news") {
        contentHtml =
            '<button class="btn-red" style="width:100%;margin-bottom:12px;" onclick="openAddModal(\'news\')">+ Publish New Article</button>' +
            '<div style="max-height:320px;overflow-y:auto;display:flex;flex-direction:column;gap:8px;">' +
                (allNews.map(function(n) {
                    return '<div style="display:flex;align-items:center;justify-content:space-between;background:#0c0e14;padding:8px 12px;border-radius:10px;border:1px solid rgba(255,255,255,0.08);">' +
                        '<div style="font-weight:800;font-size:13px;flex:1;padding-right:10px;">' + escHtml(n.title) + '</div>' +
                        '<button onclick="deleteEntry(\'news\',\'' + n.id + '\',true)" style="background:#7f1d1d;color:#fff;border:none;border-radius:6px;padding:5px 9px;font-size:11px;cursor:pointer;">🗑 Delete</button>' +
                    '</div>';
                }).join("") || '<p style="color:#9ca3af;font-size:13px;">No news articles yet.</p>') +
            '</div>';
    }

    var modal = document.getElementById("mainModal");
    var body = document.getElementById("mainModalBody");
    body.innerHTML =
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">' +
            '<h2 style="font-size:20px;font-weight:900;">👑 NolanHub Admin Panel</h2>' +
            '<button class="btn-red" onclick="closeMainModal()">✕ Close</button>' +
        '</div>' + tabsNav + contentHtml;
    modal.style.display = "flex";
};

window.renderAll = function() {
    var sInp = document.getElementById("searchInput");
    var q = (sInp ? sInp.value : "").toLowerCase().trim();
    var movies = allMedia.filter(function(m) {
        return m.title && (m.type || "movie") !== "music" && (!q || (m.title || "").toLowerCase().indexOf(q) !== -1 || (m.creator || "").toLowerCase().indexOf(q) !== -1);
    });
    var songs = allMedia.filter(function(m) {
        return m.title && m.type === "music" && (!q || (m.title || "").toLowerCase().indexOf(q) !== -1 || (m.creator || "").toLowerCase().indexOf(q) !== -1);
    });

    renderHero(movies.slice(0, 5));
    renderTop10(movies.slice(0, 10));
    renderInterpreters(movies);
    renderMovies(movies);
    renderMusic(songs);
    renderNews(allNews);
};

// 7. 4K CINEMA SPLIT-HERO BANNER
var heroSlideIdx = 0;
var heroSlidesList = [];
var heroAutoTimer = null;

function renderHero(items) {
    var sec = document.getElementById("heroSec");
    if (!sec) return;
    heroSlidesList = Array.isArray(items) ? items : (items ? [items] : []);

    if (!heroSlidesList.length) {
        sec.innerHTML = '<div style="padding:44px 24px;border-radius:18px;background:linear-gradient(135deg,#1b0b10,#12141c);border:1px solid rgba(255,255,255,0.1);text-align:center;"><h1 style="font-size:28px;font-weight:900;margin-bottom:8px;">Welcome to NolanHub 🎬🎵</h1><p style="color:#9ca3af;font-size:14px;">Translated movies, series, music & entertainment news in 4K & Full HD!</p></div>';
        return;
    }

    if (heroSlideIdx >= heroSlidesList.length) heroSlideIdx = 0;
    var item = heroSlidesList[heroSlideIdx];
    var partsCount = Array.isArray(item.parts) ? item.parts.length : 1;
    var heroImg = item.bannerImage || item.image;
    var next1 = heroSlidesList.length > 1 ? heroSlidesList[(heroSlideIdx + 1) % heroSlidesList.length] : null;
    var next2 = heroSlidesList.length > 2 ? heroSlidesList[(heroSlideIdx + 2) % heroSlidesList.length] : null;

    sec.innerHTML =
        '<style>' +
            '.nh-bhb { position: relative; border-radius: 20px; overflow: hidden; min-height: 440px; background: #0a0c12; border: 1px solid rgba(255,255,255,0.12); box-shadow: 0 24px 60px rgba(0,0,0,0.9); display: flex; align-items: center; }' +
            '.nh-bhb-art { position: absolute; top: 0; right: 0; bottom: 0; width: 68%; background: #0a0c12 center 18%/cover no-repeat; transition: background-image 0.5s ease; }' +
            '.nh-bhb-art::after { content: ""; position: absolute; inset: 0; background: linear-gradient(90deg, #0a0c12 0%, rgba(10,12,18,0.88) 22%, rgba(10,12,18,0.15) 55%, rgba(10,12,18,0.25) 100%), linear-gradient(0deg, #0a0c12 0%, transparent 28%); }' +
            '.nh-bhb-content { position: relative; z-index: 3; width: 56%; padding: 36px 24px 36px 54px; }' +
            '.nh-bhb-arrow { position: absolute; top: 50%; transform: translateY(-50%); z-index: 5; width: 38px; height: 38px; border-radius: 50%; background: rgba(15,18,28,0.75); color: #fff; border: 1px solid rgba(255,255,255,0.22); font-size: 19px; cursor: pointer; }' +
            '.nh-bhb-next { position: absolute; bottom: 18px; right: 22px; z-index: 4; display: flex; gap: 10px; }' +
            '.nh-bhb-ncard { width: 135px; height: 76px; border-radius: 10px; overflow: hidden; position: relative; border: 1px solid rgba(255,255,255,0.22); cursor: pointer; background: #12141c center/cover no-repeat; }' +
            '.nh-bhb-ncard span { position: absolute; inset: 0; background: linear-gradient(0deg, rgba(0,0,0,0.92) 15%, transparent 80%); display: flex; align-items: flex-end; padding: 6px 8px; font-size: 10.5px; font-weight: 800; color: #fff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }' +
            '@media (max-width: 860px) { .nh-bhb { flex-direction: column; min-height: auto; } .nh-bhb-art { position: relative; width: 100%; aspect-ratio: 16/9; } .nh-bhb-art::after { background: linear-gradient(0deg, #0a0c12 4%, rgba(10,12,18,0.2) 55%, transparent 100%); } .nh-bhb-content { width: 100%; padding: 14px 18px 22px; margin-top: -28px; } .nh-bhb-next { display: none; } .nh-bhb-arrow { top: 28%; width: 32px; height: 32px; font-size: 16px; } }' +
        '</style>' +
        '<div class="nh-bhb">' +
            '<div class="nh-bhb-art" style="background-image:url(\'' + heroImg + '\');"></div>' +
            (heroSlidesList.length > 1 ? '<button class="nh-bhb-arrow" style="left:12px;" onclick="prevHeroSlide()">‹</button><button class="nh-bhb-arrow" style="right:12px;" onclick="nextHeroSlide()">›</button>' : '') +
            '<div class="nh-bhb-content">' +
                '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:12px;">' +
                    '<span style="background:#e50914;color:#fff;font-size:11px;font-weight:900;padding:4px 10px;border-radius:6px;">🔥 #' + (heroSlideIdx + 1) + ' TRENDING</span>' +
                    (item.genre ? '<span style="background:rgba(255,255,255,0.12);color:#e5e7eb;font-size:11px;font-weight:800;padding:4px 10px;border-radius:6px;">' + escHtml(item.genre) + '</span>' : '') +
                    '<span style="background:rgba(245,158,11,0.16);color:#fbbf24;border:1px solid rgba(245,158,11,0.4);font-size:11px;font-weight:800;padding:3px 9px;border-radius:6px;">4K • HD 1080P</span>' +
                '</div>' +
                '<h1 style="font-size:clamp(24px, 3.6vw, 42px);font-weight:900;color:#fff;line-height:1.1;margin-bottom:10px;">' + escHtml(item.title) + '</h1>' +
                '<div style="font-size:13px;color:#d1d5db;margin-bottom:12px;display:flex;align-items:center;gap:8px;flex-wrap:wrap;">' +
                    '<span>🎙️ <strong style="color:#fff;">' + escHtml(item.creator || "Translated") + '</strong></span><span>•</span>' +
                    '<span>' + (item.type === "series" ? ('📺 ' + partsCount + ' Episode(s)') : (partsCount > 1 ? ('🎬 ' + partsCount + ' Parts') : '🎬 Full Movie')) + '</span>' +
                '</div>' +
                '<p style="font-size:13.5px;color:#cbd5e1;line-height:1.55;margin-bottom:18px;max-width:500px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;">' + escHtml(item.description || "Watch in crystal clear 4K & Full HD translated quality, exclusively on NolanHub.") + '</p>' +
                '<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">' +
                    '<button class="btn-red" style="padding:12px 24px;font-size:14px;border-radius:10px;" onclick="openMediaDetails(\'' + item.id + '\', 0)">▶ Watch Now</button>' +
                    '<button class="btn-dark" style="padding:12px 18px;font-size:14px;border-radius:10px;" onclick="toggleFavorite(\'' + item.id + '\')">+ My List</button>' +
                '</div>' +
            '</div>' +
            (next1 ? '<div class="nh-bhb-next"><div class="nh-bhb-ncard" style="background-image:url(\'' + (next1.bannerImage || next1.image) + '\');" onclick="nextHeroSlide()"><span>NEXT: ' + escHtml(next1.title) + '</span></div>' +
                (next2 ? '<div class="nh-bhb-ncard" style="background-image:url(\'' + (next2.bannerImage || next2.image) + '\');" onclick="heroSlideIdx=(heroSlideIdx+2)%heroSlidesList.length;renderHero(heroSlidesList)"><span>NEXT: ' + escHtml(next2.title) + '</span></div>' : '') + '</div>' : '') +
        '</div>';

    if (!heroAutoTimer && heroSlidesList.length > 1) {
        heroAutoTimer = setInterval(function() {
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
    var sec = document.getElementById("top10Sec");
    if (!sec || !items.length) { if (sec) sec.innerHTML = ""; return; }
    sec.innerHTML = '<div style="display:flex;align-items:center;gap:12px;margin-bottom:14px;"><span style="font-size:38px;font-weight:900;color:transparent;-webkit-text-stroke:2px #e50914;">TOP 10</span><span style="font-size:12px;font-weight:800;letter-spacing:2px;color:#e5e7eb;">CONTENTS<br>TODAY</span></div>' +
        '<div style="display:flex;gap:16px;overflow-x:auto;padding-bottom:10px;">' +
        items.map(function(it, idx) {
            return '<div onclick="openMediaDetails(\'' + it.id + '\', 0)" style="position:relative;padding-left:38px;flex-shrink:0;cursor:pointer;"><span style="position:absolute;left:0;bottom:-8px;font-size:110px;font-weight:900;line-height:0.85;color:#08090c;-webkit-text-stroke:2px #e50914;">' + (idx + 1) + '</span><img src="' + it.image + '" style="position:relative;z-index:2;width:130px;height:190px;border-radius:10px;object-fit:cover;border:1px solid rgba(255,255,255,0.12);"></div>';
        }).join("") + '</div>';
}

function renderInterpreters(movies) {
    var sec = document.getElementById("interpretersSec");
    if (!sec) return;
    var map = {};
    movies.forEach(function(m) {
        var name = (m.creator || "").trim();
        if (!name) return;
        if (!map[name]) {
            var key = name.toLowerCase().replace(/[^a-z0-9]/g, "_");
            var savedPhoto = (allInterpreters[key] && allInterpreters[key].photo) ? allInterpreters[key].photo : "";
            map[name] = { name: name, count: 0, photo: savedPhoto };
        }
        map[name].count += 1;
    });

    var list = Object.keys(map).map(function(k) { return map[k]; }).sort(function(a, b) { return b.count - a.count; });
    if (!list.length) { sec.innerHTML = ""; return; }
    var fallbackAvatar = "https://unsplash.com";

    sec.innerHTML =
        '<style>' +
            '.nh-icards-row { display: flex; gap: 14px; overflow-x: auto; padding-bottom: 10px; }' +
            '.nh-icard-all { flex-shrink: 0; width: 155px; min-height: 185px; border-radius: 16px; background: linear-gradient(155deg, #e50914 0%, #8b0000 100%); border: 1.5px solid rgba(255,255,255,0.28); display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 14px; cursor: pointer; }' +
            '.nh-icard { position: relative; flex-shrink: 0; width: 155px; min-height: 185px; border-radius: 16px; overflow: hidden; background: #141722; border: 1px solid rgba(255,255,255,0.12); display: flex; flex-direction: column; justify-content: flex-end; cursor: pointer; }' +
            '.nh-icard.active { border-color: #fbbf24; }' +
            '.nh-icard-img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: center top; }' +
            '.nh-icard-ov { position: absolute; inset: 0; background: linear-gradient(0deg, #090b10 10%, rgba(9,11,16,0.45) 55%, rgba(9,11,16,0.1) 100%); }' +
            '.nh-icard-badge { position: absolute; top: 8px; right: 8px; z-index: 3; background: rgba(15,18,28,0.85); border: 1px solid rgba(251,191,36,0.5); color: #fbbf24; font-size: 10.5px; font-weight: 900; padding: 3px 8px; border-radius: 8px; }' +
            '.nh-icard-info { position: relative; z-index: 2; padding: 12px; }' +
            '@media (max-width: 768px) { .nh-icard-all, .nh-icard { width: 132px; min-height: 160px; border-radius: 14px; } .nh-icard-info { padding: 9px; } }' +
        '</style>' +
        '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;flex-wrap:wrap;gap:8px;">' +
            '<div style="font-size:13.5px;font-weight:800;color:#cbd5e1;">🎙️ Top Rwandan Interpreters</div>' +
            (isSuperAdmin() ? '<button class="btn-dark" style="padding:5px 12px;font-size:11.5px;" onclick="openInterpreterPhotoModal()">🖼️ Edit Interpreter Photos</button>' : '') +
        '</div>' +
        '<div class="nh-icards-row">' +
            '<div class="nh-icard-all" onclick="selectInterpreter(\'ALL\')"><div style="width:44px;height:44px;border-radius:50%;background:rgba(255,255,255,0.2);display:flex;align-items:center;justify-content:center;font-size:22px;margin-bottom:10px;">🎙️</div><div style="font-size:14.5px;font-weight:900;color:#fff;margin-bottom:3px;">All Interpreters</div><div style="font-size:11px;color:rgba(255,255,255,0.85);font-weight:700;">All Voices • ' + movies.length + ' Titles</div></div>' +
            list.map(function(it, idx) {
                var isAct = activeInterpreter === it.name;
                return '<div class="nh-icard ' + (isAct ? 'active' : '') + '" onclick="selectInterpreter(\'' + it.name.replace(/'/g, "\\'") + '\')">' +
                    '<img class="nh-icard-img" src="' + (it.photo || fallbackAvatar) + '" alt="' + escHtml(it.name) + '">' +
                    '<div class="nh-icard-ov"></div>' +
                    '<span class="nh-icard-badge">' + (idx < 2 ? '★ #' + (idx + 1) : '🎙️') + '</span>' +
                    '<div class="nh-icard-info"><div style="font-size:14px;font-weight:900;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + escHtml(it.name) + '</div><div style="font-size:11px;color:#cbd5e1;font-weight:700;margin-top:3px;border-top:1px solid rgba(255,255,255,0.12);padding-top:4px;">' + it.count + ' Film(s)</div></div>' +
                '</div>';
            }).join("") +
        '</div>';
}

window.selectInterpreter = function(name) {
    activeInterpreter = (activeInterpreter === name) ? "ALL" : name;
    renderAll();
    var mSec = document.getElementById("moviesSec");
    if (mSec) mSec.scrollIntoView({ behavior: "smooth", block: "start" });
};

window.openInterpreterPhotoModal = function() {
    var seen = {};
    var names = [];
    allMedia.forEach(function(m) {
        if ((m.type || "movie") !== "music" && m.creator && !seen[m.creator.trim()]) {
            seen[m.creator.trim()] = true;
            names.push(m.creator.trim());
        }
    });
    var modal = document.getElementById("mainModal");
    var body = document.getElementById("mainModalBody");
    body.innerHTML =
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;"><h3 style="font-size:18px;font-weight:900;">🖼️ Set Interpreter Photos</h3><button class="btn-red" onclick="closeMainModal()">✕ Close</button></div>' +
        names.map(function(n) {
            var key = n.toLowerCase().replace(/[^a-z0-9]/g, "_");
            var cur = (allInterpreters[key] && allInterpreters[key].photo) ? allInterpreters[key].photo : "";
            return '<div style="margin-bottom:10px;"><label style="display:block;font-size:12px;font-weight:800;color:#fbbf24;margin-bottom:4px;">🎙️ ' + escHtml(n) + '</label><input class="inp nh-iphoto-inp" data-key="' + key + '" data-name="' + escHtml(n) + '" value="' + escHtml(cur) + '" placeholder="Photo URL..."></div>';
        }).join("") +
