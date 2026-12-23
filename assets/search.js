(() => {
  'use strict';

  const CATEGORIES = ['All', 'Tracks', 'Genres & Playlists', 'Tech'];
  const BADGE_STYLES = {
    'Track': { bg: 'rgba(56, 189, 248, 0.14)', text: '#38bdf8', border: 'rgba(56, 189, 248, 0.35)' },
    'Genre': { bg: 'rgba(16, 185, 129, 0.14)', text: '#34d399', border: 'rgba(16, 185, 129, 0.35)' },
    'Playlist': { bg: 'rgba(56, 189, 248, 0.14)', text: '#7dd3fc', border: 'rgba(56, 189, 248, 0.35)' },
    'Compilation': { bg: 'rgba(168, 85, 247, 0.14)', text: '#c084fc', border: 'rgba(168, 85, 247, 0.35)' },
    'Technology': { bg: 'rgba(167, 139, 250, 0.14)', text: '#a78bfa', border: 'rgba(167, 139, 250, 0.35)' },
    'Tech': { bg: 'rgba(56, 189, 248, 0.14)', text: '#38bdf8', border: 'rgba(56, 189, 248, 0.35)' },
  };

  let indexPromise = null;
  let indexData = [];
  let activeCategory = 'All';
  let activeIndex = 0;
  let currentResults = [];
  let lastFocusedEl = null;

  const currentScript = document.currentScript;

  function resolveBasePrefix() {
    if (currentScript && currentScript.src) {
      return currentScript.src.replace(/assets\/search\.js(?:\?.*)?$/, '');
    }
    return './';
  }

  function safeFetchJson(url, fallback) {
    return fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .catch((err) => {
        console.warn(`[Site Search] Could not load ${url}:`, err.message);
        return fallback;
      });
  }

  function buildMusicItems(playlistsData, compilationsData, basePrefix) {
    const items = [];
    const musicPage = `${basePrefix}music.html`;

    // 1. Quarterly playlists & their tracks
    const quarterly = (playlistsData && playlistsData.quarterly) || {};
    Object.entries(quarterly).forEach(([year, quarters]) => {
      Object.entries(quarters || {}).forEach(([quarter, pl]) => {
        if (!pl) return;
        const plName = pl.name || `${year} ${quarter}`;
        const tracks = Array.isArray(pl.tracks) ? pl.tracks : [];
        const plUrl = `${musicPage}?type=quarterly&year=${encodeURIComponent(year)}&quarter=${encodeURIComponent(quarter)}`;

        items.push({
          title: plName,
          url: plUrl,
          category: 'Genres & Playlists',
          badge: 'Playlist',
          description: `Quarterly collection (${year} • ${quarter}) — ${tracks.length} tracks`,
          headings: [year, quarter, 'Quarterly'],
          keywords: `${plName} ${year} ${quarter} quarterly playlist music`,
          priority: 2,
        });

        tracks.forEach((trackTitle, idx) => {
          if (!trackTitle || trackTitle === '[Unavailable Video]') return;
          items.push({
            title: trackTitle,
            url: `${plUrl}&track=${idx}`,
            category: 'Tracks',
            badge: 'Track',
            description: `${plName} • Quarterly Playlist`,
            headings: [plName, year, quarter],
            keywords: `${trackTitle} ${plName} ${year} ${quarter}`,
            priority: 1,
          });
        });
      });
    });

    // 2. Genre playlists & their tracks
    const genres = (playlistsData && playlistsData.genres) || {};
    Object.entries(genres).forEach(([genre, years]) => {
      const yearKeys = Object.keys(years || {}).sort((a, b) => b - a);
      if (yearKeys.length > 0) {
        const latestYear = yearKeys[0];
        items.push({
          title: `${genre} (Genre)`,
          url: `${musicPage}?type=genre&genre=${encodeURIComponent(genre)}&year=${encodeURIComponent(latestYear)}`,
          category: 'Genres & Playlists',
          badge: 'Genre',
          description: `Genre collection across ${yearKeys.join(', ')}`,
          headings: [genre, ...yearKeys],
          keywords: `${genre} genre music ${yearKeys.join(' ')}`,
          priority: 3,
        });
      }

      Object.entries(years || {}).forEach(([year, pl]) => {
        if (!pl) return;
        const plName = pl.name || `${genre} ${year}`;
        const tracks = Array.isArray(pl.tracks) ? pl.tracks : [];
        const genreUrl = `${musicPage}?type=genre&genre=${encodeURIComponent(genre)}&year=${encodeURIComponent(year)}`;

        tracks.forEach((trackTitle, idx) => {
          if (!trackTitle || trackTitle === '[Unavailable Video]') return;
          items.push({
            title: trackTitle,
            url: `${genreUrl}&track=${idx}`,
            category: 'Tracks',
            badge: 'Track',
            description: `${genre} (${year}) • Genre Playlist`,
            headings: [genre, year, plName],
            keywords: `${trackTitle} ${genre} ${year} ${plName}`,
            priority: 1,
          });
        });
      });
    });

    // 3. Compilations & their tracks
    const compilations = (compilationsData && compilationsData.compilations) || {};
    Object.entries(compilations).forEach(([compKey, pl]) => {
      if (!pl) return;
      const compName = pl.name || compKey;
      const tracks = Array.isArray(pl.tracks) ? pl.tracks : [];
      const compUrl = `${musicPage}?type=compilation&name=${encodeURIComponent(compKey)}`;

      items.push({
        title: compName,
        url: compUrl,
        category: 'Genres & Playlists',
        badge: 'Compilation',
        description: `Themed compilation — ${tracks.length} tracks`,
        headings: ['Compilation', compKey],
        keywords: `${compName} ${compKey} compilation playlist`,
        priority: 2,
      });

      tracks.forEach((trackTitle, idx) => {
        if (!trackTitle || trackTitle === '[Unavailable Video]') return;
        items.push({
          title: trackTitle,
          url: `${compUrl}&track=${idx}`,
          category: 'Tracks',
          badge: 'Track',
          description: `${compName} • Compilation`,
          headings: [compName, compKey],
          keywords: `${trackTitle} ${compName} ${compKey}`,
          priority: 1,
        });
      });
    });

    return items;
  }

  function buildTechItems(techPosts, basePrefix) {
    const items = [];
    const techPage = `${basePrefix}tech.html`;
    const tagSet = new Set();

    // Main section shortcuts
    items.push(
      {
        title: 'Tech Blog & Projects',
        url: techPage,
        category: 'Tech',
        badge: 'Tech',
        description: 'Technical articles, mini projects, automation scripts, and tools.',
        headings: ['Tech', 'Blog', 'Projects'],
        keywords: 'tech blog projects automation tools coding',
        priority: 3,
      },
      {
        title: 'Music Hub',
        url: `${basePrefix}music.html`,
        category: 'Genres & Playlists',
        badge: 'Playlist',
        description: 'Quarterly playlists, genre deep dives, and themed compilations.',
        headings: ['Music', 'Playlists', 'Genres', 'Compilations'],
        keywords: 'music playlists genres compilations youtube',
        priority: 3,
      }
    );

    if (!Array.isArray(techPosts)) return items;

    techPosts.forEach((post) => {
      if (!post || !post.title) return;
      const tags = Array.isArray(post.headings) ? post.headings : [];
      tags.forEach((t) => tagSet.add(t));
      if (post.badge) tagSet.add(post.badge);

      items.push({
        title: post.title,
        url: post.url,
        category: 'Tech',
        badge: post.badge || 'Tech',
        description: post.description || '',
        headings: tags,
        keywords: `${post.keywords || ''} ${tags.join(' ')} ${post.badge || ''} ${post.date || ''}`,
        priority: 3,
      });
    });

    // Index individual technologies/tags so searching a tool pre-filters tech.html
    Array.from(tagSet)
      .sort((a, b) => a.localeCompare(b))
      .forEach((tag) => {
        items.push({
          title: tag,
          url: `${techPage}?q=${encodeURIComponent(tag)}`,
          category: 'Tech',
          badge: 'Technology',
          description: `Filter Tech Blog posts tagged with "${tag}"`,
          headings: [tag],
          keywords: `${tag} technology tool topic filter`,
          priority: 2,
        });
      });

    return items;
  }

  function loadIndex() {
    if (!indexPromise) {
      const basePrefix = resolveBasePrefix();
      indexPromise = Promise.all([
        safeFetchJson(`${basePrefix}search-tech.json`, []),
        safeFetchJson(`${basePrefix}data/playlists.json`, {}),
        safeFetchJson(`${basePrefix}data/compilations.json`, {}),
      ])
        .then(([techPosts, playlistsData, compilationsData]) => {
          const techItems = buildTechItems(techPosts, basePrefix);
          const musicItems = buildMusicItems(playlistsData, compilationsData, basePrefix);
          indexData = [...techItems, ...musicItems];
          return indexData;
        })
        .catch((err) => {
          console.error('[Site Search] Failed to build search index:', err);
          indexData = [];
          return indexData;
        });
    }
    return indexPromise;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function highlightTerms(text, tokens) {
    if (!text) return '';
    const safe = escapeHtml(text);
    if (!tokens.length) return safe;
    const pattern = tokens
      .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
      .filter(Boolean)
      .join('|');
    if (!pattern) return safe;
    return safe.replace(new RegExp(`(${pattern})`, 'gi'), '<mark class="rtc-search-mark">$1</mark>');
  }

  function scoreItem(item, queryLower, tokens) {
    if (activeCategory !== 'All' && item.category !== activeCategory) {
      return 0;
    }
    if (!tokens.length) {
      return item.priority || 1;
    }

    const title = (item.title || '').toLowerCase();
    const headings = Array.isArray(item.headings) ? item.headings.join(' ').toLowerCase() : '';
    const desc = (item.description || '').toLowerCase();
    const category = (item.category || '').toLowerCase();
    const badge = (item.badge || '').toLowerCase();
    const keywords = (item.keywords || '').toLowerCase();
    const combined = `${title} ${headings} ${desc} ${category} ${badge} ${keywords}`;

    for (const token of tokens) {
      if (!combined.includes(token)) {
        return 0;
      }
    }

    let score = (item.priority || 1);
    if (title.includes(queryLower)) score += 25;
    if (headings.includes(queryLower)) score += 12;
    if (desc.includes(queryLower)) score += 6;

    for (const token of tokens) {
      if (title.includes(token)) score += 10;
      if (headings.includes(token)) score += 6;
      if (badge.includes(token)) score += 5;
      if (desc.includes(token)) score += 3;
      if (keywords.includes(token)) score += 1;
    }

    return score;
  }

  function injectStyles() {
    if (document.getElementById('rtc-search-styles')) return;
    const style = document.createElement('style');
    style.id = 'rtc-search-styles';
    style.textContent = `
      .rtc-search-backdrop {
        position: fixed;
        inset: 0;
        z-index: 9999;
        background: rgba(2, 6, 23, 0.72);
        backdrop-filter: blur(6px);
        display: none;
        align-items: flex-start;
        justify-content: center;
        padding: 6vh 16px 16px;
        font-family: 'Inter', system-ui, -apple-system, sans-serif;
      }
      .rtc-search-backdrop.is-open {
        display: flex;
      }
      .rtc-search-dialog {
        width: 100%;
        max-width: 700px;
        background: #1e293b;
        color: #f1f5f9;
        border-radius: 16px;
        border: 1px solid #334155;
        box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.65);
        overflow: hidden;
        display: flex;
        flex-direction: column;
        max-height: 82vh;
      }
      .rtc-search-input-row {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 14px 18px;
        border-bottom: 1px solid #334155;
        background: #0f172a;
      }
      .rtc-search-icon {
        width: 20px;
        height: 20px;
        color: #38bdf8;
        flex-shrink: 0;
      }
      .rtc-search-input {
        flex: 1;
        border: none;
        outline: none;
        font-size: 16px;
        color: #f1f5f9;
        background: transparent;
        font-family: inherit;
      }
      .rtc-search-input::placeholder {
        color: #64748b;
      }
      .rtc-search-esc {
        font-size: 11px;
        font-weight: 600;
        color: #94a3b8;
        background: #1e293b;
        border: 1px solid #334155;
        border-radius: 6px;
        padding: 3px 8px;
        cursor: pointer;
        font-family: inherit;
      }
      .rtc-search-esc:hover {
        color: #f1f5f9;
        border-color: #38bdf8;
      }
      .rtc-search-filters {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        padding: 10px 18px;
        background: rgba(15, 23, 42, 0.6);
        border-bottom: 1px solid #334155;
      }
      .rtc-search-pill {
        border: 1px solid #334155;
        background: #0f172a;
        color: #94a3b8;
        border-radius: 9999px;
        padding: 4px 12px;
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
        transition: all 0.15s ease;
        font-family: inherit;
      }
      .rtc-search-pill:hover {
        border-color: #38bdf8;
        color: #f1f5f9;
      }
      .rtc-search-pill.is-active {
        background: #38bdf8;
        border-color: #38bdf8;
        color: #0f172a;
      }
      .rtc-search-results {
        overflow-y: auto;
        padding: 8px;
        flex: 1;
      }
      .rtc-search-item {
        display: block;
        text-decoration: none;
        padding: 12px 14px;
        border-radius: 10px;
        border: 1px solid transparent;
        transition: background 0.12s ease, border-color 0.12s ease;
        color: inherit;
      }
      .rtc-search-item:hover,
      .rtc-search-item.is-selected {
        background: rgba(56, 189, 248, 0.08);
        border-color: rgba(56, 189, 248, 0.35);
      }
      .rtc-search-item-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        margin-bottom: 4px;
      }
      .rtc-search-item-title {
        font-size: 15px;
        font-weight: 600;
        color: #f1f5f9;
      }
      .rtc-search-badge {
        font-size: 11px;
        font-weight: 600;
        padding: 2px 9px;
        border-radius: 9999px;
        border: 1px solid;
        flex-shrink: 0;
      }
      .rtc-search-item-desc {
        font-size: 13px;
        color: #94a3b8;
        line-height: 1.45;
      }
      .rtc-search-item-meta {
        margin-top: 5px;
        font-size: 11px;
        color: #64748b;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .rtc-search-mark {
        background: rgba(56, 189, 248, 0.28);
        color: #f8fafc;
        border-radius: 3px;
        padding: 0 3px;
      }
      .rtc-search-empty {
        text-align: center;
        padding: 36px 16px;
        color: #94a3b8;
        font-size: 14px;
      }
      .rtc-search-footer {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 8px 18px;
        font-size: 11px;
        color: #64748b;
        background: #0f172a;
        border-top: 1px solid #334155;
      }
      .rtc-search-header-btn {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        padding: 0.42rem 0.85rem;
        border-radius: 8px;
        border: 1px solid #334155;
        background: rgba(30, 41, 59, 0.8);
        color: #94a3b8;
        font-size: 0.85rem;
        font-weight: 600;
        cursor: pointer;
        font-family: inherit;
        transition: all 0.2s ease;
      }
      .rtc-search-header-btn:hover {
        border-color: #38bdf8;
        color: #f1f5f9;
      }
      .rtc-search-header-btn kbd {
        font-size: 0.72rem;
        padding: 0.1rem 0.4rem;
        border-radius: 4px;
        background: #0f172a;
        border: 1px solid #334155;
        color: #94a3b8;
        font-family: inherit;
      }
      .rtc-search-hero-wrap {
        max-width: 560px;
        margin: 1.5rem auto 0;
      }
      .rtc-search-hero-btn {
        width: 100%;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 0.85rem 1.1rem;
        background: #1e293b;
        border: 1px solid #334155;
        border-radius: 12px;
        color: #94a3b8;
        font-size: 0.95rem;
        font-family: inherit;
        cursor: pointer;
        transition: border-color 0.2s ease, box-shadow 0.2s ease;
        text-align: left;
      }
      .rtc-search-hero-btn:hover {
        border-color: #38bdf8;
        box-shadow: 0 0 0 3px rgba(56, 189, 248, 0.12);
        color: #f1f5f9;
      }
      .rtc-search-hero-left {
        display: inline-flex;
        align-items: center;
        gap: 10px;
      }
      .rtc-search-hero-btn kbd {
        font-size: 0.75rem;
        font-weight: 600;
        padding: 0.2rem 0.55rem;
        border-radius: 6px;
        background: #0f172a;
        border: 1px solid #334155;
        color: #94a3b8;
        font-family: inherit;
      }
      .rtc-search-floating-btn {
        position: fixed;
        bottom: 24px;
        left: 24px;
        z-index: 9990;
        display: inline-flex;
        align-items: center;
        gap: 8px;
        background: #1e293b;
        color: #f1f5f9;
        border: 1px solid #334155;
        border-radius: 9999px;
        padding: 10px 16px;
        font-size: 13px;
        font-weight: 600;
        box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.5);
        cursor: pointer;
        font-family: 'Inter', system-ui, -apple-system, sans-serif;
        transition: transform 0.15s ease, border-color 0.15s ease;
      }
      .rtc-search-floating-btn:hover {
        transform: translateY(-2px);
        border-color: #38bdf8;
      }
      @media (max-width: 600px) {
        .rtc-search-header-btn kbd,
        .rtc-search-hero-btn kbd {
          display: none;
        }
      }
    `;
    document.head.appendChild(style);
  }

  function createModal() {
    if (document.getElementById('rtc-search-backdrop')) return;
    injectStyles();

    const backdrop = document.createElement('div');
    backdrop.id = 'rtc-search-backdrop';
    backdrop.className = 'rtc-search-backdrop';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.setAttribute('aria-label', 'Search RunTheCode.gr');

    backdrop.innerHTML = `
      <div class="rtc-search-dialog">
        <div class="rtc-search-input-row">
          <svg class="rtc-search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <circle cx="11" cy="11" r="8"></circle>
            <path d="m21 21-4.3-4.3"></path>
          </svg>
          <input id="rtc-search-input" class="rtc-search-input" type="search" placeholder="Search tracks, artists, genres, playlists, tech & tools..." autocomplete="off" />
          <button type="button" id="rtc-search-close" class="rtc-search-esc" aria-label="Close search">ESC</button>
        </div>
        <div id="rtc-search-filters" class="rtc-search-filters" role="tablist" aria-label="Filter results"></div>
        <div id="rtc-search-results" class="rtc-search-results" role="listbox"></div>
        <div class="rtc-search-footer">
          <span>↑↓ Navigate &nbsp;•&nbsp; ↵ Open &nbsp;•&nbsp; ESC Close</span>
          <span id="rtc-search-count"></span>
        </div>
      </div>
    `;

    document.body.appendChild(backdrop);

    const input = document.getElementById('rtc-search-input');
    const closeBtn = document.getElementById('rtc-search-close');
    const filtersEl = document.getElementById('rtc-search-filters');

    CATEGORIES.forEach((cat) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `rtc-search-pill${cat === activeCategory ? ' is-active' : ''}`;
      btn.textContent = cat;
      btn.addEventListener('click', () => {
        activeCategory = cat;
        activeIndex = 0;
        filtersEl.querySelectorAll('.rtc-search-pill').forEach((p) => {
          p.classList.toggle('is-active', p.textContent === activeCategory);
        });
        renderResults();
        input.focus();
      });
      filtersEl.appendChild(btn);
    });

    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closeModal();
    });
    closeBtn.addEventListener('click', closeModal);
    input.addEventListener('input', () => {
      activeIndex = 0;
      renderResults();
    });
    input.addEventListener('keydown', handleModalKeydown);
  }

  function renderResults() {
    const input = document.getElementById('rtc-search-input');
    const resultsEl = document.getElementById('rtc-search-results');
    const countEl = document.getElementById('rtc-search-count');
    if (!input || !resultsEl || !countEl) return;

    const queryRaw = input.value.trim();
    const queryLower = queryRaw.toLowerCase();
    const tokens = queryLower.split(/\s+/).filter(Boolean);

    const scored = indexData
      .map((item) => ({ item, score: scoreItem(item, queryLower, tokens) }))
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score || a.item.title.localeCompare(b.item.title));

    currentResults = scored.slice(0, 25).map((entry) => entry.item);
    if (activeIndex >= currentResults.length) {
      activeIndex = Math.max(0, currentResults.length - 1);
    }

    countEl.textContent = `${scored.length} result${scored.length === 1 ? '' : 's'}`;

    if (!currentResults.length) {
      resultsEl.innerHTML = `<div class="rtc-search-empty">No matching items found${queryRaw ? ` for "<strong>${escapeHtml(queryRaw)}</strong>"` : ''}.</div>`;
      return;
    }

    resultsEl.innerHTML = currentResults
      .map((item, idx) => {
        const badgeKey = item.badge && BADGE_STYLES[item.badge] ? item.badge : 'Tech';
        const badge = BADGE_STYLES[badgeKey];
        const tagsText = Array.isArray(item.headings) && item.headings.length
          ? item.headings.slice(0, 5).join(' • ')
          : item.category;

        return `
          <a href="${escapeHtml(item.url)}" class="rtc-search-item${idx === activeIndex ? ' is-selected' : ''}" role="option" aria-selected="${idx === activeIndex}">
            <div class="rtc-search-item-top">
              <span class="rtc-search-item-title">${highlightTerms(item.title, tokens)}</span>
              <span class="rtc-search-badge" style="background:${badge.bg};color:${badge.text};border-color:${badge.border};">${escapeHtml(item.badge || item.category)}</span>
            </div>
            <div class="rtc-search-item-desc">${highlightTerms(item.description, tokens)}</div>
            <div class="rtc-search-item-meta">${escapeHtml(tagsText)}</div>
          </a>
        `;
      })
      .join('');
  }

  function updateSelection() {
    const resultsEl = document.getElementById('rtc-search-results');
    if (!resultsEl) return;
    const items = resultsEl.querySelectorAll('.rtc-search-item');
    items.forEach((el, idx) => {
      const selected = idx === activeIndex;
      el.classList.toggle('is-selected', selected);
      el.setAttribute('aria-selected', String(selected));
      if (selected) {
        el.scrollIntoView({ block: 'nearest' });
      }
    });
  }

  function handleModalKeydown(e) {
    if (e.key === 'Escape') {
      e.preventDefault();
      closeModal();
      return;
    }
    if (!currentResults.length) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      activeIndex = (activeIndex + 1) % currentResults.length;
      updateSelection();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      activeIndex = (activeIndex - 1 + currentResults.length) % currentResults.length;
      updateSelection();
    } else if (e.key === 'Enter') {
      const target = currentResults[activeIndex];
      if (target && target.url) {
        e.preventDefault();
        window.location.href = target.url;
      }
    }
  }

  function openModal(initialQuery) {
    createModal();
    lastFocusedEl = document.activeElement;
    const backdrop = document.getElementById('rtc-search-backdrop');
    const input = document.getElementById('rtc-search-input');
    backdrop.classList.add('is-open');
    if (typeof initialQuery === 'string') {
      input.value = initialQuery;
    }
    activeIndex = 0;
    loadIndex().then(() => {
      renderResults();
      input.focus();
    });
  }

  function closeModal() {
    const backdrop = document.getElementById('rtc-search-backdrop');
    if (backdrop) {
      backdrop.classList.remove('is-open');
    }
    if (lastFocusedEl && typeof lastFocusedEl.focus === 'function') {
      lastFocusedEl.focus();
    }
  }

  function initTriggers() {
    injectStyles();
    const triggers = document.querySelectorAll('[data-rtc-search-trigger]');
    triggers.forEach((el) => {
      el.addEventListener('click', (e) => {
        e.preventDefault();
        openModal();
      });
    });

    if (triggers.length === 0) {
      const floatingBtn = document.createElement('button');
      floatingBtn.type = 'button';
      floatingBtn.className = 'rtc-search-floating-btn';
      floatingBtn.setAttribute('aria-label', 'Search RunTheCode.gr');
      floatingBtn.innerHTML = `
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
          <circle cx="11" cy="11" r="8"></circle>
          <path d="m21 21-4.3-4.3"></path>
        </svg>
        <span>Search (Ctrl+K)</span>
      `;
      floatingBtn.addEventListener('click', () => openModal());
      document.body.appendChild(floatingBtn);
    }
  }

  document.addEventListener('keydown', (e) => {
    const isK = (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k';
    const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
    const isTyping = tag === 'input' || tag === 'textarea' || (e.target && e.target.isContentEditable);
    const isSlash = e.key === '/' && !isTyping && !e.ctrlKey && !e.metaKey && !e.altKey;

    if (isK || isSlash) {
      e.preventDefault();
      openModal();
    }
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initTriggers);
  } else {
    initTriggers();
  }
})();
