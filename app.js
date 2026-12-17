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


// ================= DETAILED GENERATIVE ASCII BUTTERFLY =================
const butterflyCanvas = document.getElementById("ascii-butterfly");
const butterflyCtx = butterflyCanvas?.getContext("2d");
const asciiGlyphs = " .,:;+=*ox%#@&░▒▓";
let butterflyCells = [];
function makeButterflyCells() {
  // A smooth parametric butterfly outline, rasterized into a dense character field.
  const points = [];
  for (let i = 0; i <= 900; i++) {
    const t = (i / 900) * Math.PI * 12;
    const r = Math.exp(Math.cos(t)) - 2 * Math.cos(4 * t) + Math.pow(Math.sin(t / 12), 5);
    points.push({x: Math.sin(t) * r, y: Math.cos(t) * r});
  }
  const bounds=points.reduce((b,p)=>({minX:Math.min(b.minX,p.x),maxX:Math.max(b.maxX,p.x),minY:Math.min(b.minY,p.y),maxY:Math.max(b.maxY,p.y)}),{minX:Infinity,maxX:-Infinity,minY:Infinity,maxY:-Infinity});
  const midX=(bounds.minX+bounds.maxX)/2,midY=(bounds.minY+bounds.maxY)/2;
  const halfX=(bounds.maxX-bounds.minX)/2,halfY=(bounds.maxY-bounds.minY)/2;
  points.forEach(p=>{p.x=((p.x-midX)/halfX)*1.48;p.y=((p.y-midY)/halfY)*1.27;});
  const inside = (x,y) => {
    let hit = false;
    for (let i=0,j=points.length-1;i<points.length;j=i++) {
      const a=points[i],b=points[j];
      if (((a.y>y)!==(b.y>y)) && x < (b.x-a.x)*(y-a.y)/(b.y-a.y)+a.x) hit=!hit;
    }
    return hit;
  };
  const cells=[];
  for(let y=-1.42;y<=1.42;y+=.075){
    for(let x=-1.65;x<=1.65;x+=.052){
      if(inside(x*1.02,y*1.02)){
        const wing=Math.abs(x);
        const edge=Math.min(1,Math.max(0,(1.5-Math.abs(y))/1.5));
        cells.push({x,y,wing,edge,seed:Math.random(),glyph:asciiGlyphs[Math.floor(Math.random()*asciiGlyphs.length)]});
      }
    }
  }
  butterflyCells=cells;
}
makeButterflyCells();
let artFrame=0;
function drawAsciiButterfly(now) {
  if(!butterflyCanvas||!butterflyCtx)return;
  const rect=butterflyCanvas.getBoundingClientRect();
  if(!rect.width||!rect.height){requestAnimationFrame(drawAsciiButterfly);return;}
  const dpr=Math.min(window.devicePixelRatio||1,2);
  if(butterflyCanvas.width!==Math.round(rect.width*dpr)||butterflyCanvas.height!==Math.round(rect.height*dpr)){
    butterflyCanvas.width=Math.round(rect.width*dpr);butterflyCanvas.height=Math.round(rect.height*dpr);
  }
  const ctx=butterflyCtx;ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,rect.width,rect.height);
  const root=getComputedStyle(document.documentElement);
  const colors=[root.getPropertyValue("--mood-a").trim()||"#dca5bb",root.getPropertyValue("--mood-b").trim()||"#b5c89a",root.getPropertyValue("--mood-c").trim()||"#9dc5c0"];
  const layouts=[
    {x:.08,y:.17,s:.17,a:.92},{x:.91,y:.16,s:.16,a:.88},{x:.08,y:.83,s:.18,a:.9},{x:.92,y:.82,s:.17,a:.9},
    {x:.34,y:.08,s:.11,a:.7},{x:.68,y:.09,s:.12,a:.75},{x:.34,y:.91,s:.12,a:.72},{x:.68,y:.91,s:.12,a:.72},
    {x:.5,y:.28,s:.075,a:.48},{x:.5,y:.73,s:.08,a:.52},{x:.22,y:.49,s:.08,a:.6},{x:.79,y:.49,s:.08,a:.6}
  ];
  ctx.textAlign="center";ctx.textBaseline="middle";
  for(let n=0;n<layouts.length;n++){
    const l=layouts[n],scale=Math.min(rect.width,rect.height)*l.s;
    const cx=rect.width*l.x+Math.sin(now*.00018+n*2)*12,cy=rect.height*l.y+Math.cos(now*.0002+n*1.7)*9;
    const pulse=isPlaying?1:.4,breathe=1+Math.sin(now*.00075+n)*.025*pulse;
    for(const p of butterflyCells){
      const flutter=Math.sin(now*.0011+p.wing*3+p.seed*5+n)*.025*pulse;
      const x=cx+p.x*scale*breathe,y=cy+p.y*scale*(1+flutter);
      const shimmer=(Math.sin(now*.0018+p.seed*14+p.wing*5+n)+1)*.5;
      const body=Math.abs(p.x)<.11,vein=Math.abs(Math.abs(p.x)-(.32+Math.abs(p.y)*.23))<.025;
      ctx.globalAlpha=l.a*(.22+shimmer*.42);
      ctx.fillStyle=body?"#e9dfc8":vein?colors[2]:(p.wing>.9?(shimmer>.7?colors[1]:colors[0]):(shimmer>.55?colors[0]:colors[2]));
      ctx.font=Math.max(5,Math.min(10,scale*.035))+"px 'DM Mono',monospace";
      ctx.fillText(p.glyph===" "?(shimmer>.92?"·":" "):p.glyph,x,y);
    }
    for(let i=0;i<12;i++){
      const a=i*2.399+now*.00008+n,r=scale*(1.12+(i%5)*.11);
      ctx.globalAlpha=.12+.14*Math.sin(now*.001+i+n);ctx.fillStyle=i%2?colors[0]:colors[2];
      ctx.font="9px 'DM Mono',monospace";ctx.fillText(i%3?"·":"✧",cx+Math.cos(a)*r,cy+Math.sin(a)*r);
    }
  }
  ctx.globalAlpha=1;requestAnimationFrame(drawAsciiButterfly);
}
if(butterflyCtx)requestAnimationFrame(drawAsciiButterfly);

// A tiny ASCII companion: two hand-composed poses alternate while playback is active.
const catEl=document.getElementById("ascii-cat");
const catFrames=[
String.raw` /\_/\\
( o.o )
 / >🎵`,
String.raw` /\_/\\
( -.- )
 < \  ♪`,
String.raw` /\_/\\
( o.o )
 / >♫`
];
let catFrameIndex=0;
setInterval(()=>{
  if(!catEl)return;
  if(isPlaying){catFrameIndex=(catFrameIndex+1)%catFrames.length;catEl.textContent=catFrames[catFrameIndex];}
  else {catEl.textContent=catFrames[0];}
},260);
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

/* ASCII Animals-inspired generative layer. Animal silhouettes are sampled as text sprites. */
(()=>{
 const canvas=document.getElementById("ascii-butterfly"),ctx=canvas?.getContext("2d");
 if(!canvas||!ctx)return;
 const defaults={density:12,speed:34,size:100,cell:10,opacity:68,sway:55,trails:28,depth:62,detail:4,glow:32,color:78,cats:3};
 let settings={...defaults};try{settings={...settings,...JSON.parse(localStorage.getItem("ah-ascii-settings")||"{}")}}catch{}
 const sprites=[
 {name:"butterfly",art:[" .-._.-. ","(  / \\  )"," \\  |  / ","  \\ | /  ","   \\|/   ","    *    "]},
 {name:"jellyfish",art:["  .----.  "," / .--. \\ ","| (    ) |"," \\ '--' / ","  | || |  "," .| || |. "]},
 {name:"koi",art:["       ><(((º>","   ><(((º>   "," ><(((º>      "]},
 {name:"moth",art:["  .     .  "," / \\___/ \\ ","(  (o) (o)  )"," \\   ^   / ","  '-----'  "]},
 {name:"cat",art:[" /\_/\\ ","( o.o )"," > ^ < "]},
 {name:"dragonfly",art:[" \\  |  / ","  \\ | /  ","---(o)---","  / | \\  "," /  |  \\ "]}
 ];
 let actors=[];
 const palette=["#e9a9c8","#a9c9bb","#d9bd8e","#a9b7e4","#d7a4a0"];
 const rand=(a,b)=>a+Math.random()*(b-a);
 function build(){actors=[];const n=settings.density;for(let i=0;i<n;i++){const type=i<settings.cats?"cat":sprites[Math.floor(rand(0,sprites.length-1))].name;actors.push({type,x:rand(-.05,1.05),y:rand(-.05,1.05),phase:rand(0,7),speed:rand(.45,1.5),scale:rand(.7,1.25),color:palette[i%palette.length]})}}
 function resize(){const d=Math.min(devicePixelRatio||1,2);canvas.width=innerWidth*d;canvas.height=innerHeight*d;canvas.style.width=innerWidth+"px";canvas.style.height=innerHeight+"px";ctx.setTransform(d,0,0,d,0,0)}
 function draw(t){const w=innerWidth,h=innerHeight;ctx.clearRect(0,0,w,h);const step=settings.cell,font=Math.max(6,step);
  actors.forEach((a,i)=>{const drift=settings.speed/100*.000018*a.speed,sw=settings.sway/100;
   a.x+=Math.sin(t*.00016+a.phase)*drift*.15;a.y+=Math.cos(t*.00013+a.phase)*drift*.1;
   if(a.x<-.16)a.x=1.12;if(a.x>1.16)a.x=-.12;if(a.y<-.16)a.y=1.12;if(a.y>1.16)a.y=-.12;
   const sprite=sprites.find(s=>s.name===a.type)||sprites[0],art=sprite.art;
   const scale=settings.size/100*a.scale*(.72+settings.depth/250*(.5+a.y));
   const x=a.x*w+Math.sin(t*.0005+a.phase)*sw*16,y=a.y*h+Math.cos(t*.0004+a.phase)*sw*12;
   ctx.font=font+"px 'DM Mono',monospace";ctx.textAlign="center";ctx.textBaseline="middle";
   ctx.shadowBlur=settings.glow/100*14;ctx.shadowColor=a.color;
   ctx.fillStyle=a.color;ctx.globalAlpha=settings.opacity/100*(.58+settings.color/240);
   art.forEach((line,row)=>{const wave=a.type==="cat"?Math.sin(t*.006+a.phase)*1.5:Math.sin(t*.002+a.phase+row*.6)*sw*1.5;
    const chars=line.split("");chars.forEach((ch,col)=>{if(ch===" ")return;if(settings.detail<3&&Math.random()>.8)return;
      ctx.globalAlpha=settings.opacity/100*(.48+settings.color/190)*(.75+.25*Math.sin(t*.002+i+row));
      ctx.fillText(ch,x+(col-(line.length-1)/2)*font*.62*scale+wave,y+(row-(art.length-1)/2)*font*scale);
    });
   });
   if(settings.trails>0){ctx.globalAlpha=settings.trails/500;ctx.fillText(a.type==="cat"?"·":"✧",x-18,y+22)}
  });
  ctx.globalAlpha=1;ctx.shadowBlur=0;requestAnimationFrame(draw)
 }
 const panel=document.getElementById("tweak-panel"),wrap=document.getElementById("tweak-controls");
 const defs=[["density","Density",4,24,1,12],["speed","Drift speed",0,100,1,34],["size","Animal size",35,180,1,100],["cell","Character size",6,18,1,10],["opacity","Opacity",10,100,1,68],["sway","Sway",0,100,1,55],["trails","Trail length",0,100,1,28],["depth","Depth variation",0,100,1,62],["detail","Detail",1,5,1,4],["glow","Glow",0,100,1,32],["color","Color intensity",0,100,1,78],["cats","Bopping cats",0,8,1,3]];
 defs.forEach(([key,label,min,max,step])=>{const row=document.createElement("div");row.className="tweak-row";const lab=document.createElement("label");lab.textContent=label;lab.htmlFor="tweak-"+key;const out=document.createElement("output");out.id="out-"+key;out.textContent=settings[key];const input=document.createElement("input");input.type="range";input.id="tweak-"+key;input.min=min;input.max=max;input.step=step;input.value=settings[key];input.addEventListener("input",()=>{settings[key]=Number(input.value);out.textContent=input.value;localStorage.setItem("ah-ascii-settings",JSON.stringify(settings));if(key==="density"||key==="cats")build()});row.append(lab,out,input);wrap.append(row)});
 document.getElementById("tweak-toggle").onclick=()=>panel.hidden=!panel.hidden;
 document.getElementById("tweak-close").onclick=()=>panel.hidden=true;
 document.getElementById("tweak-reset").onclick=()=>{settings={...defaults};localStorage.removeItem("ah-ascii-settings");wrap.querySelectorAll("input").forEach(el=>{el.value=settings[el.id.replace("tweak-","")];document.getElementById("out-"+el.id.replace("tweak-","")).textContent=el.value});build()};
 document.addEventListener("keydown",e=>{if(e.key==="Escape")panel.hidden=true});
 build();resize();addEventListener("resize",resize);requestAnimationFrame(draw);
})();


/* Movable listening panels — positions persist in this browser. */
(()=>{
 const key="afterhours-panel-positions";
 const panels=[
  {id:"vinyl",el:document.querySelector('[data-drag-panel="vinyl"]'),handle:()=>document.querySelector(".vinyl-drag-grip")},
  {id:"lyrics",el:document.querySelector(".lyrics-box"),handle:()=>document.querySelector(".lyrics-box .panel-heading")},
  {id:"next",el:document.querySelector(".next-box"),handle:()=>document.querySelector(".next-box .panel-heading")},
  {id:"history",el:document.querySelector(".history-box"),handle:()=>document.querySelector(".history-box .panel-heading")}
 ];
 let saved={};try{saved=JSON.parse(localStorage.getItem(key)||"{}")}catch{}
 panels.forEach(p=>{
  if(!p.el)return;
  p.el.classList.add("is-draggable");
  const pos=saved[p.id];
  if(pos&&Number.isFinite(pos.x)&&Number.isFinite(pos.y))p.el.style.translate=pos.x+"px "+pos.y+"px";
  const handle=p.handle();if(!handle)return;
  if(p.id!=="vinyl")handle.classList.add("drag-handle");
  handle.setAttribute("title","Drag to move this panel");
  handle.addEventListener("pointerdown",e=>{
   if(e.target.closest("button,a,input"))return;
   if(e.button!==0)return;
   e.preventDefault();
   const startX=e.clientX,startY=e.clientY;
   const current=saved[p.id]||{x:0,y:0};
   const base={x:current.x||0,y:current.y||0};
   handle.setPointerCapture?.(e.pointerId);
   p.el.classList.add("is-dragging");
   const move=ev=>{
    const next={x:base.x+ev.clientX-startX,y:base.y+ev.clientY-startY};
    p.el.style.translate=next.x+"px "+next.y+"px";
    saved[p.id]=next;
   };
   const end=()=>{
    p.el.classList.remove("is-dragging");
    try{localStorage.setItem(key,JSON.stringify(saved))}catch{}
    handle.removeEventListener("pointermove",move);
    handle.removeEventListener("pointerup",end);
    handle.removeEventListener("pointercancel",end);
   };
   handle.addEventListener("pointermove",move);
   handle.addEventListener("pointerup",end);
   handle.addEventListener("pointercancel",end);
  });
 });
})();
