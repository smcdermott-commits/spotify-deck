const CLIENT_ID = "ed1dbbcd57e2430590b68ae1571bfa01";
const REDIRECT_URI = window.location.origin + window.location.pathname;
const SCOPES = "user-read-currently-playing user-read-playback-state user-modify-playback-state user-read-recently-played";

let accessToken = localStorage.getItem("sp_token") || null;
let isPlaying = false;
let currentTrackId = null;
let currentAlbumId = null;
let currentMoodKey = null;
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
    const softPulse = Math.sin(wavePhase * 0.55 + i * 0.22) * 9;
    const height = Math.max(14, Math.min(82, 36 + wave1 * 0.42 + wave2 * 0.35 + softPulse));
    bar.style.height = height + "%";
  });
}, 130);


// Format Switcher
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

// Pick a gentle palette from Spotify artist metadata, with a stable fallback.
async function setMoodFromTrack(track) {
  let genres=[];
  try {
    const artistId=track.artists?.[0]?.id;
    if(artistId){
      const artist=await spotifyFetch("/artists/"+artistId);
      genres=artist?.genres||[];
    }
  } catch {}
  const text=(genres.join(" ")+" "+track.name+" "+track.artists.map(a=>a.name).join(" ")).toLowerCase();
  const palettes=[
    {key:"warm",a:"#e5a9a0",b:"#d2c58f",c:"#a9c8b9"},
    {key:"dream",a:"#c6acd9",b:"#b9c9ad",c:"#a8c7d2"},
    {key:"blue",a:"#9dbbd5",b:"#c8c5a0",c:"#a5c9c5"},
    {key:"rose",a:"#e5a6bd",b:"#c4c99a",c:"#b4b0d2"},
    {key:"earth",a:"#d0ad88",b:"#b9c39a",c:"#a4c4b5"},
    {key:"night",a:"#b4a6d2",b:"#a9c8c1",c:"#d3a9b9"}
  ];
  let idx;
  if(/ambient|dream|shoegaze|indie folk|folk|acoustic|singer/.test(text))idx=1;
  else if(/jazz|blues|soul|r&b|classical/.test(text))idx=2;
  else if(/rock|metal|punk|hardcore/.test(text))idx=4;
  else if(/pop|dance|disco|funk|electro/.test(text))idx=3;
  else if(/hip hop|rap|trap/.test(text))idx=5;
  else {
    let hash=0;for(const ch of (track.id||track.name))hash=(hash*31+ch.charCodeAt(0))|0;
    idx=Math.abs(hash)%palettes.length;
  }
  const p=palettes[idx];
  if(currentMoodKey===p.key)return;
  currentMoodKey=p.key;
  const root=document.documentElement;
  root.style.setProperty("--mood-a",p.a);root.style.setProperty("--mood-b",p.b);root.style.setProperty("--mood-c",p.c);
  root.style.setProperty("--pink",p.a);root.style.setProperty("--lime",p.b);root.style.setProperty("--teal",p.c);
  document.body.dataset.mood=p.key;
}

async function syncPlayback() {
  if (!accessToken) return;
  document.getElementById("auth-btn").style.display = "none";
  document.getElementById("logout-btn").style.display = "inline-block";

  const state = await spotifyFetch("/me/player/currently-playing");
  if (!state || !state.item) return;

  isPlaying = state.is_playing;
  currentProgressMs = state.progress_ms;
  trackDurationMs = state.item.duration_ms;

  const title = state.item.name;
  const artist = state.item.artists.map(a => a.name).join(", ");
  const art = state.item.album.images[0]?.url || "";
  const albumId = state.item.album.id;
  const albumChanged = currentAlbumId !== albumId;
  const trackChanged = currentTrackId !== state.item.id;

  ["v-title", "m-title", "w-title"].forEach(id => document.getElementById(id).textContent = title);
  const deckTitle=document.getElementById("deck-title"); if(deckTitle) deckTitle.textContent=title;
  ["v-artist", "m-artist", "w-artist"].forEach(id => document.getElementById(id).textContent = artist);
  if (trackChanged) {
    ["vinyl-art", "vinyl-label", "mp3-art", "wave-art"].forEach(id => { const el=document.getElementById(id); if(el) el.src=art; });
  }
  if (albumChanged && currentAlbumId !== null) {
    const sleeve = document.querySelector(".album-sleeve");
    sleeve.classList.remove("sleeve-swap");
    void sleeve.offsetWidth;
    sleeve.classList.add("sleeve-swap");
  }
  currentAlbumId = albumId;
  if (trackChanged) setMoodFromTrack(state.item);

  document.getElementById("vinyl-disc").classList.toggle("playing", isPlaying);
  document.getElementById("tonearm").classList.toggle("playing", isPlaying);
  document.getElementById("ascii-cat")?.classList.toggle("playing", isPlaying);
  document.getElementById("m-state").textContent = isPlaying ? "▶ PLAYING" : "⏸ PAUSED";
  ["v-play", "w-play", "deck-play"].forEach(id => {const el=document.getElementById(id);if(el)el.textContent=isPlaying?"⏸":"▶";});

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
  const seek=document.getElementById("deck-seek"); if(seek&&!seek.matches(":active")){seek.value=String(Math.round(pct*10));seek.style.setProperty("--seek-pct",pct+"%");}
  const deckTime=document.getElementById("deck-time"); if(deckTime)deckTime.textContent=formatTime(currentProgressMs)+" / "+formatTime(trackDurationMs);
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

const deckSeek=document.getElementById("deck-seek");
if(deckSeek){
  deckSeek.addEventListener("input",()=>{
    const pct=Number(deckSeek.value)/10;
    deckSeek.style.setProperty("--seek-pct",pct+"%");
    const t=document.getElementById("deck-time");
    if(t)t.textContent=formatTime(trackDurationMs*pct/100)+" / "+formatTime(trackDurationMs);
  });
  deckSeek.addEventListener("change",async()=>{
    const position=Math.round((Number(deckSeek.value)/1000)*trackDurationMs);
    if(accessToken){
      const response=await fetch("https://api.spotify.com/v1/me/player/seek?position_ms="+position,{method:"PUT",headers:{Authorization:"Bearer "+accessToken}});
      if(response.ok){currentProgressMs=position;updateProgressUI();}
    }
  });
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

/* Movable listening panels — drag anywhere on a panel and positions persist. */
(()=>{
 const key="afterhours-panel-positions";
 const panels=[
  {id:"vinyl",el:document.querySelector('[data-drag-panel="vinyl"]')},
  {id:"lyrics",el:document.querySelector(".lyrics-box")},
  {id:"next",el:document.querySelector(".next-box")},
  {id:"history",el:document.querySelector(".history-box")}
 ];
 let saved={};try{saved=JSON.parse(localStorage.getItem(key)||"{}")}catch{}
 panels.forEach(p=>{
  if(!p.el)return;
  const pos=saved[p.id];
  if(pos&&Number.isFinite(pos.x)&&Number.isFinite(pos.y))p.el.style.translate=pos.x+"px "+pos.y+"px";
  p.el.classList.add("is-draggable");
  p.el.addEventListener("pointerdown",e=>{
   if(e.button!==0||e.target.closest("button,a,input,textarea,select,[contenteditable='true']"))return;
   if(e.target.closest(".panel-heading span")&&e.target.closest(".panel-heading").contains(e.target)){}
   e.preventDefault();
   const startX=e.clientX,startY=e.clientY;
   const base=saved[p.id]||{x:0,y:0};
   const pointerId=e.pointerId;
   p.el.classList.add("is-dragging");
   p.el.setPointerCapture?.(pointerId);
   const move=ev=>{
    if(ev.pointerId!==pointerId)return;
    const next={x:base.x+ev.clientX-startX,y:base.y+ev.clientY-startY};
    p.el.style.translate=next.x+"px "+next.y+"px";
    saved[p.id]=next;
   };
   const end=ev=>{
    if(ev.pointerId!==pointerId)return;
    p.el.classList.remove("is-dragging");
    try{localStorage.setItem(key,JSON.stringify(saved))}catch{}
    p.el.removeEventListener("pointermove",move);
    p.el.removeEventListener("pointerup",end);
    p.el.removeEventListener("pointercancel",end);
   };
   p.el.addEventListener("pointermove",move);
   p.el.addEventListener("pointerup",end);
   p.el.addEventListener("pointercancel",end);
  });
 });
})();
