/* ─────────────────────────────────────────────────────────────────
   app.js — LocalPlayer client-side logic
──────────────────────────────────────────────────────────────────── */

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2];
let speedIdx = 2; // default 1×

// DOM refs
const movieGrid = document.getElementById("movieGrid");
const searchInput = document.getElementById("searchInput");
const searchClear = document.getElementById("searchClear");
const headerMeta = document.getElementById("headerMeta");
const loadingState = document.getElementById("loadingState");
const emptyState = document.getElementById("emptyState");
const errorState = document.getElementById("errorState");
const errorMsg = document.getElementById("errorMsg");
const dirBadge = document.getElementById("movieDir");

const playerOverlay = document.getElementById("playerOverlay");
const playerClose = document.getElementById("playerClose");
const playerTitle = document.getElementById("playerTitle");
const playerExt = document.getElementById("playerExt");
const playerSize = document.getElementById("playerSize");
const videoEl = document.getElementById("videoEl");
const controls = document.getElementById("controls");

const btnPlay = document.getElementById("btnPlay");
const iconPlay = document.getElementById("iconPlay");
const iconPause = document.getElementById("iconPause");
const btnMute = document.getElementById("btnMute");
const volumeSlider = document.getElementById("volumeSlider");
const progressBar = document.getElementById("progressBar");
const progressFill = document.getElementById("progressFill");
const progressThumb = document.getElementById("progressThumb");
const timeCurrent = document.getElementById("timeCurrent");
const timeDuration = document.getElementById("timeDuration");
const timeInline = document.getElementById("timeInline");
const btnSpeed = document.getElementById("btnSpeed");
const btnFullscreen = document.getElementById("btnFullscreen");
const videoWrap = document.getElementById("videoWrap");

let allMovies = [];
let controlsTimer;

// ── Helpers ────────────────────────────────────────────────────────
function fmtTime(s) {
    if (!isFinite(s)) return "0:00";
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = Math.floor(s % 60).toString().padStart(2, "0");
    return h > 0 ? `${h}:${m.toString().padStart(2, "0")}:${sec}` : `${m}:${sec}`;
}

function filmEmoji(title) {
    const t = title.toLowerCase();
    if (/action|war|fight|batman|marvel|avenger|fast|furious/.test(t)) return "💥";
    if (/horror|scream|evil|dark|ghost|zombie/.test(t)) return "👻";
    if (/comedy|funny|laugh|happy/.test(t)) return "😂";
    if (/love|romance|wedding|heart/.test(t)) return "❤️";
    if (/sci.fi|space|star|galaxy|alien|dune/.test(t)) return "🚀";
    if (/nature|planet|earth|ocean|wild/.test(t)) return "🌍";
    if (/music|song|band|concert/.test(t)) return "🎵";
    return "🎬";
}

// ── Fetch movies ───────────────────────────────────────────────────
async function loadMovies() {
    try {
        const res = await fetch("/api/movies");
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        allMovies = data.movies || [];

        loadingState.classList.add("hidden");

        if (data.dir) {
            dirBadge.textContent = "📁 " + data.dir;
            dirBadge.classList.remove("hidden");
        }

        if (allMovies.length === 0) {
            emptyState.classList.remove("hidden");
        } else {
            headerMeta.textContent = `${allMovies.length} movie${allMovies.length !== 1 ? "s" : ""}`;
            renderGrid(allMovies);
        }
    } catch (err) {
        loadingState.classList.add("hidden");
        errorState.classList.remove("hidden");
        errorMsg.textContent = err.message;
    }
}

// ── Render grid ────────────────────────────────────────────────────
function renderGrid(movies) {
    movieGrid.innerHTML = "";

    if (movies.length === 0) {
        movieGrid.innerHTML = `
      <div class="no-results">
        <div class="nr-icon">🎞️</div>
        <p>No movies match your search.</p>
      </div>`;
        return;
    }

    const frag = document.createDocumentFragment();
    for (const m of movies) {
        const card = document.createElement("div");
        card.className = "card";
        card.setAttribute("role", "button");
        card.setAttribute("tabindex", "0");
        card.setAttribute("aria-label", `Play ${m.title}`);
        card.innerHTML = `
      <div class="card-thumb">
        <span>${filmEmoji(m.title)}</span>
        <div class="card-play-icon">
          <svg viewBox="0 0 24 24"><polygon points="5,3 19,12 5,21"/></svg>
        </div>
        <span class="card-ext">${m.ext}</span>
      </div>
      <div class="card-body">
        <div class="card-title">${escHtml(m.title)}</div>
        <div class="card-size">${m.size}</div>
      </div>`;
        card.addEventListener("click", () => openPlayer(m));
        card.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") openPlayer(m); });
        frag.appendChild(card);
    }
    movieGrid.appendChild(frag);
}

function escHtml(s) {
    return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

// ── Search ─────────────────────────────────────────────────────────
searchInput.addEventListener("input", () => {
    const q = searchInput.value.trim().toLowerCase();
    searchClear.classList.toggle("visible", q.length > 0);
    headerMeta.textContent = q ? "searching…" : `${allMovies.length} movies`;
    const filtered = q ? allMovies.filter(m => m.title.toLowerCase().includes(q)) : allMovies;
    if (q) headerMeta.textContent = `${filtered.length} result${filtered.length !== 1 ? "s" : ""}`;
    renderGrid(filtered);
});

searchClear.addEventListener("click", () => {
    searchInput.value = "";
    searchClear.classList.remove("visible");
    headerMeta.textContent = `${allMovies.length} movies`;
    renderGrid(allMovies);
    searchInput.focus();
});

// ── Player ─────────────────────────────────────────────────────────
function openPlayer(movie) {
    playerTitle.textContent = movie.title;
    playerExt.textContent = movie.ext;
    playerSize.textContent = movie.size;

    const streamUrl = "/stream/" + encodeURIComponent(movie.relativePath).replace(/%2F/g, "/");
    videoEl.src = streamUrl;
    playerOverlay.classList.remove("hidden");
    document.body.style.overflow = "hidden";

    videoEl.load();
    videoEl.play().catch(() => { });
    speedIdx = 2;
    btnSpeed.textContent = "1×";
}

function closePlayer() {
    playerOverlay.classList.add("hidden");
    videoEl.pause();
    videoEl.src = "";
    document.body.style.overflow = "";
}

playerClose.addEventListener("click", closePlayer);
playerOverlay.addEventListener("click", e => { if (e.target === playerOverlay) closePlayer(); });

// ── Video events ───────────────────────────────────────────────────
videoEl.addEventListener("timeupdate", () => {
    if (!videoEl.duration) return;
    const pct = (videoEl.currentTime / videoEl.duration) * 100;
    progressFill.style.width = pct + "%";
    progressThumb.style.left = pct + "%";
    const cur = fmtTime(videoEl.currentTime);
    const dur = fmtTime(videoEl.duration);
    timeCurrent.textContent = cur;
    timeDuration.textContent = dur;
    timeInline.textContent = `${cur} / ${dur}`;
});

videoEl.addEventListener("play", updatePlayBtn);
videoEl.addEventListener("pause", updatePlayBtn);
videoEl.addEventListener("ended", updatePlayBtn);

function updatePlayBtn() {
    const playing = !videoEl.paused && !videoEl.ended;
    iconPlay.classList.toggle("hidden", playing);
    iconPause.classList.toggle("hidden", !playing);
}

// ── Seek bar ────────────────────────────────────────────────────────
function seekFromEvent(e) {
    const rect = progressBar.getBoundingClientRect();
    const x = Math.max(0, Math.min(e.clientX - rect.left, rect.width));
    const pct = x / rect.width;
    videoEl.currentTime = pct * videoEl.duration;
}
let seeking = false;
progressBar.addEventListener("mousedown", e => { seeking = true; seekFromEvent(e); });
window.addEventListener("mousemove", e => { if (seeking) seekFromEvent(e); });
window.addEventListener("mouseup", () => { seeking = false; });

// Touch support for seek
progressBar.addEventListener("touchstart", e => { seeking = true; seekFromEvent(e.touches[0]); }, { passive: true });
window.addEventListener("touchmove", e => { if (seeking) seekFromEvent(e.touches[0]); }, { passive: true });
window.addEventListener("touchend", () => { seeking = false; });

// ── Play / Pause ────────────────────────────────────────────────────
btnPlay.addEventListener("click", () => {
    videoEl.paused ? videoEl.play() : videoEl.pause();
});

// ── Volume ────────────────────────────────────────────────────────
volumeSlider.addEventListener("input", () => {
    videoEl.volume = volumeSlider.value;
    videoEl.muted = videoEl.volume === 0;
    btnMute.textContent = videoEl.muted ? "🔇" : videoEl.volume < 0.5 ? "🔉" : "🔊";
});
btnMute.addEventListener("click", () => {
    videoEl.muted = !videoEl.muted;
    volumeSlider.value = videoEl.muted ? 0 : videoEl.volume || 1;
    btnMute.textContent = videoEl.muted ? "🔇" : "🔊";
});

// ── Speed ─────────────────────────────────────────────────────────
btnSpeed.addEventListener("click", () => {
    speedIdx = (speedIdx + 1) % SPEEDS.length;
    videoEl.playbackRate = SPEEDS[speedIdx];
    btnSpeed.textContent = SPEEDS[speedIdx] + "×";
});

// ── Fullscreen ────────────────────────────────────────────────────
btnFullscreen.addEventListener("click", toggleFullscreen);

function toggleFullscreen() {
    const el = playerModal;
    if (!document.fullscreenElement) {
        (el.requestFullscreen || el.webkitRequestFullscreen).call(el);
    } else {
        (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    }
}

// Track fullscreen state — toggle is-fullscreen class on modal
const playerModal = document.getElementById("playerModal");

function onFullscreenChange() {
    const isFs = !!document.fullscreenElement;
    playerModal.classList.toggle("is-fullscreen", isFs);
    if (!isFs) playerModal.classList.remove("show-chrome");
}
document.addEventListener("fullscreenchange", onFullscreenChange);
document.addEventListener("webkitfullscreenchange", onFullscreenChange);

function showChrome() {
    controls.classList.add("always-show");
    playerModal.classList.add("show-chrome");
    clearTimeout(controlsTimer);
    controlsTimer = setTimeout(() => {
        controls.classList.remove("always-show");
        playerModal.classList.remove("show-chrome");
    }, 2500);
}

// Auto-hide controls + chrome on mouse/touch movement over modal
playerModal.addEventListener("mousemove", showChrome);
playerModal.addEventListener("touchstart", () => {
    showChrome();
    controlsTimer = setTimeout(() => {
        controls.classList.remove("always-show");
        playerModal.classList.remove("show-chrome");
    }, 3000);
}, { passive: true });

// ── Keyboard shortcuts ────────────────────────────────────────────
document.addEventListener("keydown", e => {
    if (playerOverlay.classList.contains("hidden")) return;
    if (e.target.tagName === "INPUT") return;

    switch (e.key) {
        case " ":
        case "k":
            e.preventDefault();
            videoEl.paused ? videoEl.play() : videoEl.pause();
            break;
        case "f":
        case "F":
            toggleFullscreen();
            break;
        case "Escape":
            closePlayer();
            break;
        case "ArrowRight":
            videoEl.currentTime = Math.min(videoEl.duration, videoEl.currentTime + 10);
            break;
        case "ArrowLeft":
            videoEl.currentTime = Math.max(0, videoEl.currentTime - 10);
            break;
        case "ArrowUp":
            e.preventDefault();
            videoEl.volume = Math.min(1, videoEl.volume + 0.1);
            volumeSlider.value = videoEl.volume;
            break;
        case "ArrowDown":
            e.preventDefault();
            videoEl.volume = Math.max(0, videoEl.volume - 0.1);
            volumeSlider.value = videoEl.volume;
            break;
    }
});

// ── Init ──────────────────────────────────────────────────────────
loadMovies();
