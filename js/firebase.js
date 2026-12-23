// Import the functions you need from the SDKs you need
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getDatabase, ref, runTransaction, onValue, query, orderByChild, limitToLast } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-database.js";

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
      countElement.textContent = `${count} ${count === 1 ? 'play' : 'plays'}`;
    },
    (error) => {
      if (watchId !== playlistPlaysWatchId) return;

      console.error('Unable to read playlist play count:', error);
      countElement.textContent = 'Plays unavailable';
    }
  );
}

/**
 * Initialize Music Stats UI
 */
export function initMusicStats() {
  // Total Plays Listener
  const totalPlaysRef = ref(db, 'stats/total_plays');
  onValue(totalPlaysRef, (snapshot) => {
    const count = snapshot.val() || 0;
    const el = document.getElementById('total-plays-count');
    if (el) el.innerText = count.toLocaleString();
  });

  // Top Playlists Listener
  const playlistsRef = query(ref(db, 'stats/playlists'), orderByChild('plays'), limitToLast(3));
  onValue(playlistsRef, (snapshot) => {
    const topList = [];
    snapshot.forEach((child) => {
      topList.push(child.val());
    });

    // Firebase returns ascending order, so reverse it
    topList.reverse();

    const container = document.getElementById('top-playlists-list');
    if (container) {
      container.textContent = '';
      topList.forEach((item, index) => {
        if (!item || typeof item.name !== 'string') return;

        const li = document.createElement('li');
        li.className = 'stat-item clickable';
        li.addEventListener('click', () => {
          if (typeof window.playPlaylistByName === 'function') {
            window.playPlaylistByName(item.name);
          }
        });

        const rankSpan = document.createElement('span');
        rankSpan.className = 'stat-rank';
        rankSpan.textContent = `#${index + 1}`;

        const nameSpan = document.createElement('span');
        nameSpan.className = 'stat-name';
        nameSpan.textContent = item.name;

        const valueSpan = document.createElement('span');
        valueSpan.className = 'stat-value';
        const playsCount = Number(item.plays) || 0;
        valueSpan.textContent = `${playsCount} plays`;

        li.append(rankSpan, nameSpan, valueSpan);
        container.appendChild(li);
      });
    }
  });
}
