// Import the functions you need from the SDKs you need
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getDatabase, ref, runTransaction, onValue } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-database.js";

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyD6FvRcQGf29BEvuTlzTB8qBZL1OYu5r_4",
  authDomain: "runthecode-web.firebaseapp.com",
  projectId: "runthecode-web",
  storageBucket: "runthecode-web.firebasestorage.app",
  messagingSenderId: "280047508385",
  appId: "1:280047508385:web:78828a08c2e2f7b75789e0",
  databaseURL: "https://runthecode-web-default-rtdb.europe-west1.firebasedatabase.app"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const db = getDatabase(app);
let playlistPlaysUnsubscribe = null;
let playlistPlaysWatchId = 0;
let selectedPlaylistStatsName = null;
let selectedPlaylistStatsCount = null;
let topPlaylistStats = [];
let allPlaylistStats = [];
let allPlaylistStatsAvailable = false;
let validPlaylistNames = new Set(
  Array.isArray(window.musicPlaylistStatsNames)
    ? window.musicPlaylistStatsNames.filter((name) => typeof name === 'string')
    : []
);
let allPlaylistStatsExpanded = false;

function getPlaylistStatsKey(playlistName) {
  return String(playlistName).slice(0, 120).replace(/[.#$\/[\]]/g, '_');
}

/**
 * Increment global visitor counter
 * Should be called once per session (or page load)
 */
export function initVisitorCounter(elementId) {
  const visitorsRef = ref(db, 'stats/visitors');

  // Listen for updates
  onValue(visitorsRef, (snapshot) => {
    const el = document.getElementById(elementId);
    const line = document.getElementById('visitor-line');
    if (!el || !snapshot.exists()) return;
    el.innerText = Number(snapshot.val() || 0).toLocaleString();
    if (line) line.hidden = false;
  });

  // Increment counter (simple implementation, increments on every load)
  // In a real app, you might check localStorage to only increment unique sessions
  const sessionKey = 'rtc_visited';
  if (!sessionStorage.getItem(sessionKey)) {
    runTransaction(visitorsRef, (currentScore) => {
      return (currentScore || 0) + 1;
    });
    sessionStorage.setItem(sessionKey, 'true');
  }
}

/**
 * Increment play counter for a specific playlist
 * @param {string} playlistName 
 */
export function trackPlay(playlistName) {
  if (!playlistName) return;

  const name = String(playlistName).slice(0, 120);
  const safeName = getPlaylistStatsKey(playlistName);

  // Increment total plays
  const totalPlaysRef = ref(db, 'stats/total_plays');
  runTransaction(totalPlaysRef, (count) => (count || 0) + 1)
    .catch(console.error);

  // Increment playlist specific plays
  const playlistRef = ref(db, `stats/playlists/${safeName}`);
  runTransaction(playlistRef, (data) => {
    if (!data) return { name: name, plays: 1 };   // changed here
    data.plays = (data.plays || 0) + 1;
    data.name = data.name || name;                // and here
    return data;
  }).catch(console.error);
}

/**
 * Watch and display the play count for the selected playlist.
 * @param {string} playlistName
 */
export function watchPlaylistPlays(playlistName) {
  if (playlistPlaysUnsubscribe) {
    playlistPlaysUnsubscribe();
    playlistPlaysUnsubscribe = null;
  }

  const watchId = ++playlistPlaysWatchId;
  selectedPlaylistStatsName = playlistName
    ? String(playlistName).slice(0, 120)
    : null;
  selectedPlaylistStatsCount = null;
  if (allPlaylistStatsExpanded) {
    renderTopPlaylistStats();
  } else {
    renderCurrentPlaylistPosition();
  }

  const countElement = document.getElementById('selected-playlist-plays');
  if (!countElement) return;

  countElement.textContent = '0 plays';
  if (!playlistName) return;

  const playsRef = ref(db, `stats/playlists/${getPlaylistStatsKey(playlistName)}/plays`);
  playlistPlaysUnsubscribe = onValue(
    playsRef,
    (snapshot) => {
      if (watchId !== playlistPlaysWatchId) return;

      const count = Number(snapshot.val()) || 0;
      selectedPlaylistStatsCount = count;
      countElement.textContent = `${count} ${count === 1 ? 'play' : 'plays'}`;
      if (allPlaylistStatsExpanded) {
        renderTopPlaylistStats();
      } else {
        renderCurrentPlaylistPosition();
      }
    },
    (error) => {
      if (watchId !== playlistPlaysWatchId) return;

      console.error('Unable to read playlist play count:', error);
      selectedPlaylistStatsCount = null;
      countElement.textContent = 'Plays unavailable';
      if (allPlaylistStatsExpanded) {
        renderTopPlaylistStats();
      } else {
        renderCurrentPlaylistPosition();
      }
    }
  );
}

export function setValidPlaylistNames(names) {
  validPlaylistNames = new Set(
    Array.isArray(names) ? names.filter((name) => typeof name === 'string') : []
  );
  renderTopPlaylistStats();
}

function rankPlaylistStats(playlists) {
  playlists.sort((a, b) =>
    (Number(b.plays) || 0) - (Number(a.plays) || 0) ||
    (String(b.key) < String(a.key) ? -1 : String(b.key) > String(a.key) ? 1 : 0)
  );

  let position = 0;
  let previousPlays = null;
  return playlists.map((playlist, index) => {
    if (playlist.plays <= 0) {
      return { ...playlist, position: null };
    }

    if (index === 0 || playlist.plays !== previousPlays) {
      position = index + 1;
    }
    previousPlays = playlist.plays;
    return { ...playlist, position };
  });
}

function getRankedPlaylistStats() {
  const rankedPlaylists = allPlaylistStats
    .filter((playlist) => validPlaylistNames.has(playlist.name))
    .map((playlist) => ({ ...playlist, plays: Math.max(0, Number(playlist.plays) || 0) }));
  const selectedPlaylist = rankedPlaylists.find(
    (playlist) => playlist.name === selectedPlaylistStatsName
  );

  if (selectedPlaylist && selectedPlaylistStatsCount !== null) {
    selectedPlaylist.plays = selectedPlaylistStatsCount;
  } else if (
    allPlaylistStatsAvailable &&
    selectedPlaylistStatsName &&
    validPlaylistNames.has(selectedPlaylistStatsName) &&
    selectedPlaylistStatsCount > 0 &&
    !selectedPlaylist
  ) {
    rankedPlaylists.push({
      key: getPlaylistStatsKey(selectedPlaylistStatsName),
      name: selectedPlaylistStatsName,
      plays: selectedPlaylistStatsCount
    });
  }

  return rankPlaylistStats(rankedPlaylists).filter((playlist) => playlist.plays > 0);
}

function getAllPlaylistStats() {
  const statsByName = new Map(
    allPlaylistStats
      .filter((playlist) => validPlaylistNames.has(playlist.name))
      .map((playlist) => [playlist.name, playlist])
  );
  const playlists = [...validPlaylistNames].map((name) => {
    const stats = statsByName.get(name);
    let plays = Math.max(0, Number(stats?.plays) || 0);
    if (name === selectedPlaylistStatsName && selectedPlaylistStatsCount !== null) {
      plays = Math.max(0, selectedPlaylistStatsCount);
    }

    return {
      key: stats?.key ?? getPlaylistStatsKey(name),
      name,
      plays
    };
  });

  return rankPlaylistStats(playlists);
}

function renderTopPlaylistStats() {
  const container = document.getElementById('top-playlists-list');
  if (!container) return;

  topPlaylistStats = getRankedPlaylistStats().slice(0, 3);
  const visiblePlaylists = allPlaylistStatsExpanded
    ? getAllPlaylistStats()
    : topPlaylistStats;
  container.textContent = '';

  visiblePlaylists.forEach((playlist) => {
    const item = document.createElement('li');
    item.className = 'stat-item clickable';
    item.dataset.playlistName = playlist.name;
    item.addEventListener('click', () => {
      if (typeof window.playPlaylistByName === 'function') {
        window.playPlaylistByName(playlist.name);
      }
    });

    const rank = document.createElement('span');
    rank.className = 'stat-rank';
    rank.textContent = playlist.position === null ? '–' : `#${playlist.position}`;

    const name = document.createElement('span');
    name.className = 'stat-name';
    name.textContent = playlist.name;

    const value = document.createElement('span');
    value.className = 'stat-value';
    value.textContent = `${playlist.plays} ${playlist.plays === 1 ? 'play' : 'plays'}`;

    item.append(rank, name, value);
    container.appendChild(item);
  });

  renderCurrentPlaylistPosition();
}

function renderCurrentPlaylistPosition() {
  const container = document.getElementById('top-playlists-list');
  if (!container) return;

  container.querySelector('#current-playlist-divider')?.remove();
  container.querySelector('#current-playlist-position')?.remove();

  container.querySelectorAll('.stat-item.clickable').forEach((item) => {
    const isSelected = validPlaylistNames.has(selectedPlaylistStatsName) &&
      item.dataset.playlistName === selectedPlaylistStatsName;
    const name = item.querySelector('.stat-name');
    const badge = name?.querySelector('.current-playlist-tag');

    if (isSelected) {
      item.setAttribute('aria-current', 'true');
      item.classList.add('selected');
      if (name && !badge) {
        const currentTag = document.createElement('span');
        currentTag.className = 'current-playlist-tag';
        currentTag.textContent = 'Current';
        name.appendChild(currentTag);
      }
    } else {
      item.removeAttribute('aria-current');
      item.classList.remove('selected');
      badge?.remove();
    }
  });

  if (allPlaylistStatsExpanded) return;

  if (!selectedPlaylistStatsName || !validPlaylistNames.has(selectedPlaylistStatsName) || topPlaylistStats.some(
    (playlist) => playlist.name === selectedPlaylistStatsName
  )) {
    return;
  }

  const rankedPlaylists = getRankedPlaylistStats();
  const selectedPlaylist = rankedPlaylists.find(
    (playlist) => playlist.name === selectedPlaylistStatsName
  );
  const rank = selectedPlaylist?.position ?? null;

  if (rank !== null && rank >= 5) {
    const divider = document.createElement('li');
    divider.id = 'current-playlist-divider';
    divider.className = 'stat-divider';
    divider.textContent = '…';
    divider.setAttribute('aria-hidden', 'true');
    container.appendChild(divider);
  }

  const item = document.createElement('li');
  item.id = 'current-playlist-position';
  item.className = 'stat-item selected';
  item.setAttribute('aria-current', 'true');

  const rankSpan = document.createElement('span');
  rankSpan.className = 'stat-rank';
  rankSpan.textContent = rank === null ? '–' : `#${rank}`;

  const nameSpan = document.createElement('span');
  nameSpan.className = 'stat-name';
  nameSpan.textContent = selectedPlaylistStatsName;

  const currentTag = document.createElement('span');
  currentTag.className = 'current-playlist-tag';
  currentTag.textContent = 'Current';
  nameSpan.appendChild(currentTag);

  const valueSpan = document.createElement('span');
  valueSpan.className = 'stat-value';
  const playsCount = selectedPlaylistStatsCount ??
    (selectedPlaylist ? Number(selectedPlaylist.plays) || 0 : 0);
  valueSpan.textContent = `${playsCount} ${playsCount === 1 ? 'play' : 'plays'}`;

  item.append(rankSpan, nameSpan, valueSpan);
  container.appendChild(item);
}

/**
 * Initialize Music Stats UI
 */
export function initMusicStats() {
  if (Array.isArray(window.musicPlaylistStatsNames)) {
    setValidPlaylistNames(window.musicPlaylistStatsNames);
  }

  const toggle = document.getElementById('toggle-all-playlists');
  if (toggle) {
    toggle.addEventListener('click', () => {
      allPlaylistStatsExpanded = !allPlaylistStatsExpanded;
      toggle.setAttribute('aria-expanded', String(allPlaylistStatsExpanded));
      toggle.textContent = allPlaylistStatsExpanded ? '☰ Show less' : '☰ Show all';
      renderTopPlaylistStats();
    });
  }

  // Total Plays Listener
  const totalPlaysRef = ref(db, 'stats/total_plays');
  onValue(totalPlaysRef, (snapshot) => {
    const count = Number(snapshot.val()) || 0;
    const el = document.getElementById('total-plays-count');
    if (el) {
      el.textContent = `${count.toLocaleString()} track ${count === 1 ? 'play' : 'plays'}`;
    }
  });

  onValue(ref(db, 'stats/playlists'), (snapshot) => {
    allPlaylistStats = [];
    snapshot.forEach((child) => {
      const item = child.val();
      if (!item || typeof item.name !== 'string') return;

      allPlaylistStats.push({
        key: child.key,
        name: item.name,
        plays: Number(item.plays) || 0
      });
    });
    allPlaylistStatsAvailable = true;
    renderTopPlaylistStats();
  }, (error) => {
    allPlaylistStatsAvailable = false;
    console.error('Unable to read playlist rankings:', error);
    renderTopPlaylistStats();
  });
}

window.setValidPlaylistNames = setValidPlaylistNames;
