const CLIENT_ID = "ed1dbbcd57e2430590b68ae1571bfa01";
const REDIRECT_URI = window.location.origin + window.location.pathname;
const SCOPES = "user-read-currently-playing user-read-playback-state user-modify-playback-state user-read-recently-played";

let accessToken = localStorage.getItem("sp_token") || null;
let isPlaying = false;
let currentTrackId = null;
let parsedLyrics = [];
let currentProgressMs = 0;
let trackDurationMs = 1;

// Build Smooth Audio Wave Bars (32 bars)
const waveContainer = document.getElementById("wave-bars");
const barCount = 32;
for (let i = 0; i < barCount; i++) {
  const bar = document.createElement("div");
  bar.className = "wbar";
  const baseHeight = 20 + Math.sin((i / barCount) * Math.PI) * 35;
  bar.style.height = baseHeight + "%";
  waveContainer.appendChild(bar);
}

// Animate Audio Wave Bars when playing
let wavePhase = 0;
setInterval(() => {
  const bars = document.querySelectorAll(".wbar");
  wavePhase += 0.35;
  bars.forEach((bar, i) => {
    if (!isPlaying) {
      const idle = 18 + Math.sin((i / barCount) * Math.PI) * 25;
      bar.style.height = idle + "%";
      return;
    }
    const wave1 = Math.sin(i * 0.45 + wavePhase) * 28;
    const wave2 = Math.cos(i * 0.25 - wavePhase * 1.3) * 22;
    const randomBounce = Math.random() * 18;
    const height = Math.max(12, Math.min(96, 42 + wave1 + wave2 + randomBounce));
    bar.style.height = height + "%";
  });
}, 130);


// ================= ASCII BUTTERFLY GENERATIVE ART =================
const butterflyCanvas = document.getElementById("ascii-butterfly");
const butterflyCtx = butterflyCanvas?.getContext("2d");
const asciiGlyphs = ["0","1","*","+","x","·",":",";","░","▒","<",">","/","\\","✳"];
const asciiParticles = [];
for (let i = 0; i < 760; i++) {
  const side = Math.random() < 0.5 ? -1 : 1;
  const lower = Math.random() < 0.34;
  const cx = side * (lower ? 0.24 : 0.29);
  const cy = lower ? 0.18 : -0.09;
  const rx = lower ? 0.22 : 0.29;
  const ry = lower ? 0.23 : 0.28;
  const angle = Math.random() * Math.PI * 2;
  const radius = Math.sqrt(Math.random());
  asciiParticles.push({
    x: cx + Math.cos(angle) * rx * radius,
    y: cy + Math.sin(angle) * ry * radius,
    glyph: asciiGlyphs[Math.floor(Math.random() * asciiGlyphs.length)],
    phase: Math.random() * Math.PI * 2,
    size: 8 + Math.random() * 4,
    hue: Math.random()
  });
}
function drawAsciiButterfly(now) {
  if (!butterflyCanvas || !butterflyCtx) return;
  const rect = butterflyCanvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (butterflyCanvas.width !== Math.round(rect.width * dpr) || butterflyCanvas.height !== Math.round(rect.height * dpr)) {
    butterflyCanvas.width = Math.round(rect.width * dpr);
    butterflyCanvas.height = Math.round(rect.height * dpr);
  }
  const ctx = butterflyCtx;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, rect.width, rect.height);
  const beat = isPlaying ? 1 : 0.35;
  const flutter = 1 + Math.sin(now * 0.0022) * 0.035 * beat;
  const centerX = rect.width * 0.5;
  const centerY = rect.height * 0.48;
  ctx.textAlign = "center";
  for (const p of asciiParticles) {
    const pulse = Math.sin(now * 0.002 + p.phase) * 0.012 * beat;
    const x = centerX + p.x * rect.width * flutter + pulse * rect.width;
    const y = centerY + p.y * rect.height + Math.sin(now * 0.0015 + p.phase) * 2.2;
    const pink = p.hue > 0.38;
    ctx.globalAlpha = 0.28 + (Math.sin(now * 0.0028 + p.phase) + 1) * 0.22;
    ctx.fillStyle = pink ? (p.hue > 0.8 ? "#ffb0e8" : "#ff54c9") : "#a7ff72";
    ctx.font = `${p.size}px "DM Mono", monospace`;
    ctx.fillText(p.glyph, x, y);
  }
  ctx.globalAlpha = 0.8;
  ctx.fillStyle = "#b8ff72";
  ctx.font = 'bold 13px "DM Mono", monospace';
  ctx.fillText("│", centerX, centerY + rect.height * 0.27);
  ctx.globalAlpha = 1;
  requestAnimationFrame(drawAsciiButterfly);
}
if (butterflyCtx) requestAnimationFrame(drawAsciiButterfly);
\n// Format Switcher
const modes = ["vinyl", "mp3", "wave"];
let modeIdx = 0;

function switchMode(mode, btnEl) {
  modeIdx = modes.indexOf(mode);
  document.querySelectorAll(".view-panel").forEach(p => p.classList.remove("active"));
  document.getElementById("view-" + mode).classList.add("active");
  document.querySelectorAll(".mode-btn").forEach(b => b.classList.remove("active"));
  document.querySelectorAll(".mode-btn").forEach((b, i) => b.setAttribute("aria-pressed", String(i === modeIdx)));
  if (btnEl) btnEl.classList.add("active");
  else document.querySelectorAll(".mode-btn")[modeIdx].classList.add("active");
}

function cycleMode() {
  modeIdx = (modeIdx + 1) % modes.length;
  switchMode(modes[modeIdx]);
}

// ================= SPOTIFY PKCE OAUTH =================
async function loginWithSpotify() {
  if (CLIENT_ID === "YOUR_SPOTIFY_CLIENT_ID_HERE") {
    alert("Paste your Spotify Client ID into app.js first!");
    return;
  }
  const verifier = generateRandomString(64);
  localStorage.setItem("pkce_verifier", verifier);
  const challenge = await generateCodeChallenge(verifier);

  const params = new URLSearchParams({
    response_type: "code",
    client_id: CLIENT_ID,
    scope: SCOPES,
    redirect_uri: REDIRECT_URI,
    code_challenge_method: "S256",
    code_challenge: challenge
  });
  window.location = "https://accounts.spotify.com/authorize?" + params.toString();
}

function logoutSpotify() {
  localStorage.removeItem("sp_token");
  localStorage.removeItem("pkce_verifier");
  accessToken = null;
  document.getElementById("auth-btn").textContent = "Connect Spotify";
  document.getElementById("logout-btn").style.display = "none";
}

async function handleAuthCallback() {
  const code = new URLSearchParams(window.location.search).get("code");
  if (!code) return;

  const verifier = localStorage.getItem("pkce_verifier");
  const res = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: CLIENT_ID,
      grant_type: "authorization_code",
      code,
      redirect_uri: REDIRECT_URI,
      code_verifier: verifier
    })
  });
  const data = await res.json();
  if (data.access_token) {
    accessToken = data.access_token;
    localStorage.setItem("sp_token", accessToken);
    window.history.replaceState({}, document.title, REDIRECT_URI);
  }
}

function generateRandomString(len) {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  return Array.from(crypto.getRandomValues(new Uint8Array(len))).map(x => chars[x % chars.length]).join("");
}

async function generateCodeChallenge(verifier) {
  const data = new TextEncoder().encode(verifier);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return btoa(String.fromCharCode(...new Uint8Array(digest)))
    .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

// ================= SPOTIFY API SYNC =================
async function spotifyFetch(endpoint, method = "GET") {
  if (!accessToken) return null;
  const res = await fetch("https://api.spotify.com/v1" + endpoint, {
    method,
    headers: { Authorization: "Bearer " + accessToken }
  });
  if (res.status === 401) {
    logoutSpotify();
    return null;
  }
  if (res.status === 204) return null;
  return res.json().catch(() => null);
}

async function syncPlayback() {
  if (!accessToken) return;
  document.getElementById("auth-btn").textContent = "● Live";
  document.getElementById("logout-btn").style.display = "inline-block";

  const state = await spotifyFetch("/me/player/currently-playing");
  if (!state || !state.item) return;

  isPlaying = state.is_playing;
  currentProgressMs = state.progress_ms;
  trackDurationMs = state.item.duration_ms;

  const title = state.item.name;
  const artist = state.item.artists.map(a => a.name).join(", ");
  const art = state.item.album.images[0]?.url || "";

  ["v-title", "m-title", "w-title"].forEach(id => document.getElementById(id).textContent = title);
  ["v-artist", "m-artist", "w-artist"].forEach(id => document.getElementById(id).textContent = artist);
  ["vinyl-art", "mp3-art", "wave-art"].forEach(id => document.getElementById(id).src = art);
  const sleeve = document.getElementById("vinyl-art");
  sleeve.classList.remove("sleeve-swap");
  void sleeve.offsetWidth;
  sleeve.classList.add("sleeve-swap");

  document.getElementById("vinyl-disc").classList.toggle("playing", isPlaying);
  document.getElementById("tonearm").classList.toggle("playing", isPlaying);
  document.getElementById("ascii-cat")?.classList.toggle("playing", isPlaying);
  document.getElementById("m-state").textContent = isPlaying ? "▶ PLAYING" : "⏸ PAUSED";
  ["v-play", "w-play"].forEach(id => document.getElementById(id).textContent = isPlaying ? "⏸" : "▶");

  updateProgressUI();

  if (state.item.id !== currentTrackId) {
    currentTrackId = state.item.id;
    fetchLyrics(title, state.item.artists[0].name, Math.round(trackDurationMs / 1000));
    fetchRecentlyPlayed();
    fetchQueue();
  }
}

function updateProgressUI() {
  const pct = Math.min(100, (currentProgressMs / trackDurationMs) * 100);
  ["v-fill", "m-fill", "w-fill"].forEach(id => document.getElementById(id).style.width = pct + "%");
  ["v-cur", "m-cur", "w-cur"].forEach(id => document.getElementById(id).textContent = formatTime(currentProgressMs));
  ["v-dur", "m-dur", "w-dur"].forEach(id => document.getElementById(id).textContent = formatTime(trackDurationMs));
  highlightActiveLyric();
}

function formatTime(ms) {
  const totalSec = Math.floor(ms / 1000);
  const m = Math.floor(totalSec / 60);
  const s = String(totalSec % 60).padStart(2, "0");
  return `${m}:${s}`;
}

async function togglePlay() {
  await spotifyFetch(isPlaying ? "/me/player/pause" : "/me/player/play", "PUT");
  setTimeout(syncPlayback, 300);
}

async function playerAction(action) {
  await spotifyFetch("/me/player/" + action, "POST");
  setTimeout(syncPlayback, 400);
}

// ================= UP NEXT =================
async function fetchQueue() {
  const data = await spotifyFetch("/me/player/queue");
  const list = document.getElementById("next-up-list");
  if (!list) return;
  const tracks = (data?.queue || []).slice(0, 5);
  if (!tracks.length) {
    list.innerHTML = '<div class="empty-state">Nothing waiting in the queue.<br>Pick the next little obsession ♫</div>';
    return;
  }
  list.innerHTML = tracks.map(track => {
    const art = track.album?.images?.[2]?.url || track.album?.images?.[0]?.url || "";
    const artist = (track.artists || []).map(a => a.name).join(", ");
    return `<div class="queue-item"><img src="${art}" alt=""><div class="queue-meta"><div class="q-title">${track.name}</div><div class="q-artist">${artist}</div></div></div>`;
  }).join("");
}

// ================= RECENTLY PLAYED =================
async function fetchRecentlyPlayed() {
  const data = await spotifyFetch("/me/player/recently-played?limit=8");
  const list = document.getElementById("queue-list");
  if (!list) return;
  if (!data || !data.items || data.items.length === 0) {
    list.innerHTML = '<div class="q-artist">Your listening history will appear here.</div>';
    return;
  }

  list.innerHTML = data.items.map(item => {
    const track = item.track;
    const art = track.album.images[2]?.url || track.album.images[0]?.url || "";
    const played = new Date(item.played_at);
    const ago = formatTimeAgo(played);
    return `
      <div class="queue-item">
        <img src="${art}" alt="">
        <div class="queue-meta">
          <div class="q-title">${track.name}</div>
          <div class="q-artist">${track.artists.map(a => a.name).join(", ")} · ${ago}</div>
        </div>
      </div>
    `;
  }).join("");
}

function formatTimeAgo(date) {
  const minutes = Math.max(0, Math.floor((Date.now() - date.getTime()) / 60000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return minutes + "m ago";
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return hours + "h ago";
  return Math.floor(hours / 24) + "d ago";
}

// ================= SYNCED LYRICS (LRCLIB) =================
async function fetchLyrics(track, artist, durationSec) {
  const container = document.getElementById("lyrics-container");
  container.innerHTML = `<div class="lyric-line">Searching lyrics...</div>`;
  parsedLyrics = [];

  try {
    const url = `https://lrclib.net/api/get?artist_name=${encodeURIComponent(artist)}&track_name=${encodeURIComponent(track)}&duration=${durationSec}`;
    const res = await fetch(url);
    const data = await res.json();

    if (data && data.syncedLyrics) {
      parsedLyrics = data.syncedLyrics.split("\n").map(line => {
        const match = line.match(/\[(\d+):(\d+\.\d+)\](.*)/);
        if (!match) return null;
        const timeMs = (parseInt(match[1]) * 60 + parseFloat(match[2])) * 1000;
        return { timeMs, text: match[3].trim() || "♪" };
      }).filter(Boolean);

      container.innerHTML = parsedLyrics.map((l, idx) =>
        `<div class="lyric-line" id="lyric-${idx}">${l.text}</div>`
      ).join("");
    } else if (data && data.plainLyrics) {
      container.innerHTML = data.plainLyrics.split("\n").map(l => `<div class="lyric-line">${l}</div>`).join("");
    } else {
      container.innerHTML = `<div class="lyric-line">No synced lyrics found for this track.</div>`;
    }
  } catch {
    container.innerHTML = `<div class="lyric-line">Could not load lyrics.</div>`;
  }
}

function highlightActiveLyric() {
  if (!parsedLyrics.length) return;
  let activeIdx = 0;
  for (let i = 0; i < parsedLyrics.length; i++) {
    if (currentProgressMs >= parsedLyrics[i].timeMs) activeIdx = i;
    else break;
  }
  document.querySelectorAll(".lyric-line").forEach(el => el.classList.remove("active"));
  const activeEl = document.getElementById("lyric-" + activeIdx);
  if (activeEl) {
    activeEl.classList.add("active");
    // Scroll only the lyrics pane; scrollIntoView can move the whole page.
    const pane = document.getElementById("lyrics-container");
    const targetTop = activeEl.offsetTop - pane.offsetTop - (pane.clientHeight / 2) + (activeEl.clientHeight / 2);
    pane.scrollTop = targetTop;
  }
}

setInterval(() => {
  if (isPlaying) {
    currentProgressMs += 500;
    updateProgressUI();
  }
}, 500);

setInterval(syncPlayback, 3000);

(async () => {
await handleAuthCallback();
syncPlayback();
fetchRecentlyPlayed();
fetchQueue();
})();
setInterval(fetchQueue, 15000);