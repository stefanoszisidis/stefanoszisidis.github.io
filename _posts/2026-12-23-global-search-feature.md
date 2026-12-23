---
layout: post
title: "Building a Zero-Maintenance Global Search for Music & Tech"
date: 2026-12-23
category: Web Dev
tags: [JavaScript, Jekyll, JSON, UI/UX]
excerpt_separator: <!--more-->
---

🔍 As the site grew—with quarterly YouTube playlists, genre collections, compilations, and tech notes—finding a specific track, artist, or tool meant clicking through multiple pages. To fix that, I added a fast, site-wide command-palette search (`Ctrl+K` or `/`).

<!--more-->

Instead of maintaining a separate search index file that could easily go stale, the search bar builds its index directly from the site's existing sources of truth.

**1. One Modal Everywhere (`assets/search.js`)**
Inspired by the search modal on my CS Hub, a single vanilla JavaScript module injects a dark-themed command palette across `index.html`, `music.html`, `tech.html`, and every blog post. It supports:
- Keyboard shortcuts (`Ctrl+K` / `Cmd+K` and `/`) plus `↑` / `↓` / `Enter` / `Esc` navigation.
- Category filter pills (`All`, `Tracks`, `Genres & Playlists`, `Tech`).
- Multi-token weighted scoring with highlighted matches.

**2. Zero-Maintenance Indexing**
When you open the search modal, it fetches and caches three JSON sources in parallel:
- `data/playlists.json` and `data/compilations.json` for every track, artist, quarterly collection, genre, and compilation—meaning the hourly `sync-playlists.yml` GitHub Action keeps music search automatically up to date.
- `search-tech.json`, a tiny Jekyll Liquid template that compiles all `_posts` (titles, categories, tags, excerpts, and URLs) at build time whenever the site is deployed.

**3. Deep-Linking Into Music & Tech**
Search results don't just drop you at the top of a page:
- **Music results** open `music.html` with URL parameters (`?type=...&track=...`) that automatically select the matching year, genre, or compilation and scroll straight to the chosen track.
- **Technology & tag results** open `tech.html?q=<tag>`, pre-filtering the tech blog to matching articles.

✨ No external search service, no extra build steps, and everything stays in sync automatically.
