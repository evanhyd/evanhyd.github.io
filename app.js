/**
 * Evan He Blog & Engineering Notes
 * Clean, Editorial, Single Page Architecture
 */

(function () {
  'use strict';

  // State
  let articles = [];
  let filteredArticles = [];
  let currentArticle = null;
  let activeTag = 'all';
  let searchQuery = '';
  let currentSort = 'date-desc';

  // DOM Elements
  const viewHome = document.getElementById('view-home');
  const viewArticle = document.getElementById('view-article');
  const viewAbout = document.getElementById('view-about');
  const navArticles = document.getElementById('nav-articles');
  const navAbout = document.getElementById('nav-about');
  const siteContainer = document.querySelector('.site-container.main-content');

  const articlesGrid = document.getElementById('articles-grid');
  const resultsCount = document.getElementById('results-count');
  const searchInput = document.getElementById('article-search');
  const searchClearBtn = document.getElementById('search-clear');
  const tagsFilterContainer = document.getElementById('tags-filter');
  const sortSelect = document.getElementById('sort-select');

  const articleTitle = document.getElementById('article-title');
  const articleDate = document.getElementById('article-date');
  const articleReadingTime = document.getElementById('article-reading-time');
  const articleViewsDot = document.getElementById('article-views-dot');
  const articleViewsWrap = document.getElementById('article-views-wrap');
  const articleViewsImg = document.getElementById('article-views-img');
  const articleTags = document.getElementById('article-tags');
  const articleBody = document.getElementById('article-body');
  const tocNav = document.getElementById('table-of-contents');
  const readingProgressBar = document.getElementById('reading-progress-bar');
  const copyLinkBtn = document.getElementById('copy-article-link-btn');
  const copyLinkText = document.getElementById('copy-link-text');

  const prevArticleCard = document.getElementById('prev-article-card');
  const nextArticleCard = document.getElementById('next-article-card');

  const themeToggleBtn = document.getElementById('theme-toggle-btn');
  const themeLabel = document.getElementById('theme-label');
  const currentYearSpan = document.getElementById('current-year');

  if (currentYearSpan) {
    currentYearSpan.textContent = new Date().getFullYear();
  }

  /* ==========================================================================
     1. Theme Switcher (Default: Dark -> Light -> System)
     ========================================================================== */
  function initTheme() {
    const meta = document.querySelector('meta[name="color-scheme"]');
    const stored = localStorage.getItem('color-scheme');

    function normalizeTheme(val) {
      if (val === 'light') return 'light';
      if (val === 'system' || val === 'light dark') return 'system';
      return 'dark';
    }

    function applyTheme(theme) {
      const normalized = normalizeTheme(theme);
      if (normalized === 'light') {
        meta.content = 'light';
        document.documentElement.setAttribute('data-theme-active', 'light');
        if (themeLabel) themeLabel.textContent = 'Light';
        if (themeToggleBtn) themeToggleBtn.title = 'Theme: Light (click for System)';
      } else if (normalized === 'system') {
        meta.content = 'light dark';
        document.documentElement.setAttribute('data-theme-active', 'system');
        if (themeLabel) themeLabel.textContent = 'System';
        if (themeToggleBtn) themeToggleBtn.title = 'Theme: System (click for Dark)';
      } else {
        meta.content = 'dark';
        document.documentElement.setAttribute('data-theme-active', 'dark');
        if (themeLabel) themeLabel.textContent = 'Dark';
        if (themeToggleBtn) themeToggleBtn.title = 'Theme: Dark (click for Light)';
      }
      if (viewAbout && !viewAbout.hidden) {
        loadLichessGame();
      }
      updateGiscusTheme();
    }

    applyTheme(stored || 'dark');

    if (themeToggleBtn) {
      themeToggleBtn.addEventListener('click', () => {
        const current = normalizeTheme(localStorage.getItem('color-scheme') || 'dark');
        let next;
        if (current === 'dark') {
          next = 'light';
        } else if (current === 'light') {
          next = 'system';
        } else {
          next = 'dark';
        }

        localStorage.setItem('color-scheme', next);
        applyTheme(next);
      });
    }

    // Cross-tab sync
    window.addEventListener('storage', (e) => {
      if (e.key === 'color-scheme') {
        applyTheme(e.newValue || 'dark');
      }
    });

    // OS matchMedia listener
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
      if (normalizeTheme(localStorage.getItem('color-scheme') || 'dark') === 'system') {
        applyTheme('system');
      }
    });
  }

  /* ==========================================================================
     2. Articles Fetch & Filtering
     ========================================================================== */
  async function loadArticles() {
    try {
      const res = await fetch(`articles.json?t=${Date.now()}`, { cache: 'no-cache' });
      if (!res.ok) throw new Error('Failed to load articles index');
      articles = await res.json();
      buildTagFilters();
      applyFiltersAndSort();
      handleRoute();
    } catch (err) {
      console.error(err);
      if (resultsCount) resultsCount.textContent = 'Unable to load articles index.';
      articlesGrid.innerHTML = `
        <div class="empty-state">
          <h3>Failed to load articles</h3>
          <p>Please ensure <code>articles.json</code> is generated.</p>
        </div>
      `;
    }
  }

  function buildTagFilters() {
    if (!tagsFilterContainer) return;
    const tagCounts = {};
    articles.forEach(art => {
      (art.tags || []).forEach(t => {
        tagCounts[t] = (tagCounts[t] || 0) + 1;
      });
    });

    const tags = Object.keys(tagCounts).sort();
    let html = `<button class="tag-btn ${activeTag === 'all' ? 'active' : ''}" data-tag="all">all (${articles.length})</button>`;
    tags.forEach(tag => {
      const isActive = activeTag.toLowerCase() === tag.toLowerCase();
      html += `<button class="tag-btn ${isActive ? 'active' : ''}" data-tag="${escapeHtml(tag)}">${escapeHtml(tag)}</button>`;
    });
    tagsFilterContainer.innerHTML = html;

    tagsFilterContainer.querySelectorAll('.tag-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        activeTag = btn.dataset.tag;
        tagsFilterContainer.querySelectorAll('.tag-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        applyFiltersAndSort();
      });
    });
  }

  function applyFiltersAndSort() {
    filteredArticles = articles.filter(art => {
      const matchesTag = activeTag === 'all' || 
        (art.tags && art.tags.some(t => t.toLowerCase() === activeTag.toLowerCase()));
      
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch = !q || 
        art.title.toLowerCase().includes(q) || 
        (art.summary && art.summary.toLowerCase().includes(q)) ||
        (art.tags && art.tags.some(t => t.toLowerCase().includes(q)));

      return matchesTag && matchesSearch;
    });

    // Sort: newest first
    filteredArticles.sort((a, b) => new Date(b.date) - new Date(a.date));

    renderArticlesList();
  }

  function renderArticlesList() {
    const isFiltered = searchQuery.trim() !== '' || activeTag !== 'all';
    
    if (resultsCount) {
      if (isFiltered) {
        resultsCount.textContent = `Showing ${filteredArticles.length} of ${articles.length} posts`;
      } else {
        resultsCount.textContent = '';
      }
    }

    if (filteredArticles.length === 0) {
      articlesGrid.innerHTML = `
        <div class="empty-state">
          <h3>No articles found</h3>
          <p>No posts match the current filter. Try clearing the search or tag.</p>
        </div>
      `;
      return;
    }

    // Group posts by Year
    const groups = {};
    filteredArticles.forEach(art => {
      let year = 'Recent';
      if (art.date) {
        const match = art.date.match(/^(\d{4})/);
        if (match) year = match[1];
      }
      if (!groups[year]) groups[year] = [];
      groups[year].push(art);
    });

    const years = Object.keys(groups).sort((a, b) => {
      if (a === 'Recent') return -1;
      if (b === 'Recent') return 1;
      return b.localeCompare(a);
    });

    let html = '';
    years.forEach(year => {
      const postsInYear = groups[year];
      html += `
        <section class="year-group">
          <h2 class="year-heading">${escapeHtml(year)}</h2>
          <div class="posts-group">
            ${postsInYear.map(art => {
              const tagsHtml = (art.tags || [])
                .map(t => `<span class="post-tag-badge">${escapeHtml(t)}</span>`)
                .join(' ');

              return `
                <article class="post-row" data-slug="${escapeHtml(art.slug)}" onclick="location.hash='#/article/${encodeURIComponent(art.slug)}'">
                  <div class="post-header-line">
                    <a href="#/article/${encodeURIComponent(art.slug)}" class="post-title-link" onclick="event.stopPropagation()">${escapeHtml(art.title)}</a>
                    <time class="post-date-tag" datetime="${art.date}">${formatListDate(art.date)}</time>
                  </div>
                  ${art.summary ? `<p class="post-summary-text">${escapeHtml(art.summary)}</p>` : ''}
                  <div class="post-meta-sub">
                    ${tagsHtml}
                    ${art.readingTime ? `<span class="post-reading-indicator">&bull; ${escapeHtml(art.readingTime)}</span>` : ''}
                  </div>
                </article>
              `;
            }).join('')}
          </div>
        </section>
      `;
    });

    articlesGrid.innerHTML = html;
  }

  /* ==========================================================================
     3. Article Reader & Markdown Parser
     ========================================================================== */
  async function openArticle(slug) {
    const article = articles.find(a => a.slug === slug);
    if (!article) {
      currentArticle = { slug, title: slug, file: `articles/${slug}.md` };
    } else {
      currentArticle = article;
    }

    // Switch views
    viewHome.hidden = true;
    viewAbout.hidden = true;
    viewArticle.hidden = false;
    if (siteContainer) siteContainer.classList.add('wide-container');
    navArticles.classList.remove('active');
    navAbout.classList.remove('active');
    window.scrollTo({ top: 0, behavior: 'instant' });

    // Set Header Info
    articleTitle.textContent = currentArticle.title || 'Loading...';
    articleDate.textContent = currentArticle.date ? formatFullDate(currentArticle.date) : 'Recently';
    articleReadingTime.textContent = currentArticle.readingTime || '2 min read';

    if (articleViewsWrap && articleViewsImg) {
      articleViewsWrap.hidden = true;
      if (articleViewsDot) articleViewsDot.hidden = true;
      articleViewsImg.onload = () => {
        articleViewsWrap.hidden = false;
        if (articleViewsDot) articleViewsDot.hidden = false;
      };
      articleViewsImg.onerror = () => {
        articleViewsWrap.hidden = true;
        if (articleViewsDot) articleViewsDot.hidden = true;
      };
      const pagePath = encodeURIComponent(`https://evanhyd.github.io/articles/${slug}`);
      articleViewsImg.src = `https://api.visitorbadge.io/api/visitors?path=${pagePath}&label=views&labelColor=%2352525b&countColor=%232563eb`;
    }

    articleTags.innerHTML = (currentArticle.tags || [])
      .map(t => `<span class="badge-tag">${escapeHtml(t)}</span>`)
      .join('');

    articleBody.innerHTML = '<div class="loading-state">Loading article...</div>';
    tocNav.innerHTML = '';

    try {
      const filePath = currentArticle.file || `articles/${slug}.md`;
      const res = await fetch(`${filePath}?t=${Date.now()}`, { cache: 'no-cache' });
      if (!res.ok) throw new Error(`Could not load ${filePath}`);
      const rawMarkdown = await res.text();

      // Strip YAML frontmatter
      const cleanMarkdown = rawMarkdown.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '');

      // Parse with Marked
      const html = marked.parse(cleanMarkdown);
      articleBody.innerHTML = html;

      // Code blocks, zoomable images, TOC & comments
      enhanceCodeBlocks();
      enhanceImages();
      buildTableOfContents();
      setupNextPrevNavigation(slug);
      loadGiscusComments(slug);

    } catch (err) {
      console.error(err);
      articleBody.innerHTML = `
        <div class="empty-state">
          <h3>Failed to load article content</h3>
          <p>File path: <code>${escapeHtml(currentArticle.file || slug)}</code></p>
          <p>${escapeHtml(err.message)}</p>
        </div>
      `;
    }
  }

  function enhanceCodeBlocks() {
    const pres = articleBody.querySelectorAll('pre');
    pres.forEach(pre => {
      const code = pre.querySelector('code');
      if (!code) return;

      let lang = 'code';
      for (const cls of code.classList) {
        if (cls.startsWith('language-')) {
          lang = cls.replace('language-', '');
          break;
        }
      }

      const wrapper = document.createElement('div');
      wrapper.className = 'code-block-wrapper';

      const header = document.createElement('div');
      header.className = 'code-header';
      header.innerHTML = `
        <span class="code-lang">${lang.toUpperCase()}</span>
        <button class="copy-code-btn" type="button">Copy</button>
      `;

      pre.parentNode.insertBefore(wrapper, pre);
      wrapper.appendChild(header);
      wrapper.appendChild(pre);

      const copyBtn = header.querySelector('.copy-code-btn');
      copyBtn.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(code.innerText);
          copyBtn.textContent = 'Copied!';
          setTimeout(() => { copyBtn.textContent = 'Copy'; }, 2000);
        } catch (e) {
          copyBtn.textContent = 'Failed';
        }
      });
    });

    if (window.Prism) {
      Prism.highlightAllUnder(articleBody);
    }
  }

  function buildTableOfContents() {
    const tocSidebar = document.getElementById('article-toc-sidebar');
    const headings = articleBody.querySelectorAll('h2, h3');
    if (headings.length === 0) {
      if (tocSidebar) tocSidebar.style.display = 'none';
      return;
    }
    if (tocSidebar) tocSidebar.style.display = 'block';

    let tocHtml = '';
    headings.forEach((h, index) => {
      if (!h.id) {
        h.id = 'heading-' + index + '-' + h.textContent.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      }
      const isH3 = h.tagName.toLowerCase() === 'h3';
      tocHtml += `
        <a href="#${h.id}" class="toc-item ${isH3 ? 'indent-1' : ''}" data-heading-id="${h.id}">
          ${escapeHtml(h.textContent)}
        </a>
      `;
    });
    tocNav.innerHTML = tocHtml;

    tocNav.querySelectorAll('.toc-item').forEach(link => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        const targetId = link.getAttribute('data-heading-id');
        const targetEl = document.getElementById(targetId);
        if (targetEl) {
          targetEl.scrollIntoView({ behavior: 'smooth' });
          history.replaceState(null, '', `#/article/${currentArticle.slug}`);
        }
      });
    });
  }

  function setupNextPrevNavigation(slug) {
    const currentIndex = articles.findIndex(a => a.slug === slug);
    if (currentIndex === -1) {
      prevArticleCard.style.display = 'none';
      nextArticleCard.style.display = 'none';
      return;
    }

    const prevArticle = articles[currentIndex + 1]; // Older
    const nextArticle = articles[currentIndex - 1]; // Newer

    if (prevArticle) {
      prevArticleCard.style.display = 'block';
      prevArticleCard.innerHTML = `
        <div class="nav-dir-label">&larr; Older Post</div>
        <div class="nav-entry-title">${escapeHtml(prevArticle.title)}</div>
      `;
      prevArticleCard.onclick = () => {
        location.hash = `#/article/${encodeURIComponent(prevArticle.slug)}`;
      };
    } else {
      prevArticleCard.style.display = 'none';
    }

    if (nextArticle) {
      nextArticleCard.style.display = 'block';
      nextArticleCard.innerHTML = `
        <div class="nav-dir-label" style="text-align: right;">Newer Post &rarr;</div>
        <div class="nav-entry-title" style="text-align: right;">${escapeHtml(nextArticle.title)}</div>
      `;
      nextArticleCard.onclick = () => {
        location.hash = `#/article/${encodeURIComponent(nextArticle.slug)}`;
      };
    } else {
      nextArticleCard.style.display = 'none';
    }
  }

  /* ==========================================================================
     Lichess Live Engine Embed
     ========================================================================== */
  async function loadLichessGame() {
    const container = document.getElementById('lichess-board-container');
    const badge = document.getElementById('lichess-status-badge');
    const matchInfo = document.getElementById('lichess-match-info');
    if (!container) return;

    try {
      const res = await fetch('https://lichess.org/api/user/KittyEngineV5/current-game', {
        headers: { 'Accept': 'application/json' }
      });
      if (!res.ok) throw new Error('Could not fetch current game');
      const data = await res.json();

      const isLive = data.status === 'started' || data.status === 'created' || (!data.winner && data.status !== 'mate' && data.status !== 'draw' && data.status !== 'resign');
      const isDark = document.documentElement.getAttribute('data-theme-active') === 'dark' || 
        (document.documentElement.getAttribute('data-theme-active') === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
      const bgParam = isDark ? 'dark' : 'light';

      if (badge) {
        if (isLive) {
          badge.className = 'lichess-status-badge status-live';
          badge.innerHTML = '<span class="live-dot"></span> Live Now';
        } else {
          badge.className = 'lichess-status-badge status-idle';
          badge.textContent = 'Last Match';
        }
      }

      const white = data.players?.white?.user?.name || 'White';
      const whiteRating = data.players?.white?.rating ? `(${data.players.white.rating})` : '';
      const black = data.players?.black?.user?.name || 'Black';
      const blackRating = data.players?.black?.rating ? `(${data.players.black.rating})` : '';
      const speed = data.speed ? data.speed.toUpperCase() : 'CHESS';
      const resultText = data.winner ? ` • ${data.winner.toUpperCase()} won (${data.status})` : (isLive ? ' • In Progress' : '');

      if (matchInfo) {
        matchInfo.textContent = `${white} ${whiteRating} vs ${black} ${blackRating} [${speed}${resultText}]`;
      }

      const existingIframe = container.querySelector('iframe');
      const targetSrc = `https://lichess.org/embed/game/${encodeURIComponent(data.id)}?theme=brown&bg=${bgParam}`;
      if (!existingIframe || existingIframe.dataset.gameId !== data.id) {
        container.innerHTML = `
          <iframe 
            src="${targetSrc}" 
            data-game-id="${encodeURIComponent(data.id)}"
            width="100%" 
            height="390" 
            frameborder="0" 
            allowtransparency="true"
            title="KittyEngineV5 Lichess Game"
            loading="lazy">
          </iframe>
        `;
      }
    } catch (err) {
      console.warn('Lichess live widget error:', err);
      if (badge) badge.textContent = 'Offline';
      if (container && !container.querySelector('iframe')) {
        container.innerHTML = `
          <div class="empty-state" style="padding: 2rem;">
            <p>Could not reach Lichess API. Check <a href="https://lichess.org/@/KittyEngineV5" target="_blank" rel="noopener noreferrer">@KittyEngineV5</a> on Lichess.</p>
          </div>
        `;
      }
    }
  }

  /* ==========================================================================
     4. Routing & View Controller
     ========================================================================== */
  function handleRoute() {
    const hash = window.location.hash || '#/';

    if (hash === '#/about') {
      viewHome.hidden = true;
      viewArticle.hidden = true;
      viewAbout.hidden = false;
      if (siteContainer) siteContainer.classList.remove('wide-container');
      navArticles.classList.remove('active');
      navAbout.classList.add('active');
      readingProgressBar.style.width = '0%';
      window.scrollTo({ top: 0, behavior: 'instant' });
      loadLichessGame();
    } else if (hash.startsWith('#/article/')) {
      const slug = decodeURIComponent(hash.slice('#/article/'.length));
      openArticle(slug);
    } else {
      // Home
      viewHome.hidden = false;
      viewArticle.hidden = true;
      viewAbout.hidden = true;
      if (siteContainer) siteContainer.classList.remove('wide-container');
      navArticles.classList.add('active');
      navAbout.classList.remove('active');
      readingProgressBar.style.width = '0%';
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  }

  /* ==========================================================================
     5. Reading Progress Bar & Event Listeners
     ========================================================================== */
  window.addEventListener('scroll', () => {
    if (viewArticle.hidden) {
      readingProgressBar.style.width = '0%';
      return;
    }
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    if (docHeight > 0) {
      const progress = Math.min(100, Math.max(0, (window.scrollY / docHeight) * 100));
      readingProgressBar.style.width = progress + '%';
    }
  });

  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      searchQuery = e.target.value;
      if (searchClearBtn) searchClearBtn.hidden = !searchQuery;
      applyFiltersAndSort();
    });
  }

  if (searchClearBtn) {
    searchClearBtn.addEventListener('click', () => {
      searchInput.value = '';
      searchQuery = '';
      searchClearBtn.hidden = true;
      searchInput.focus();
      applyFiltersAndSort();
    });
  }

  if (copyLinkBtn) {
    copyLinkBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(window.location.href);
        copyLinkText.textContent = 'Copied!';
        setTimeout(() => { copyLinkText.textContent = 'Share'; }, 2000);
      } catch (e) {
        copyLinkText.textContent = 'Failed';
      }
    });
  }

  window.addEventListener('hashchange', handleRoute);

  /* Helper utilities */
  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function formatListDate(dateStr) {
    if (!dateStr) return '';
    try {
      const parts = dateStr.split('-');
      if (parts.length === 3) {
        const d = new Date(parts[0], parts[1] - 1, parts[2]);
        return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      }
      return dateStr;
    } catch (e) {
      return dateStr;
    }
  }

  function formatFullDate(dateStr) {
    if (!dateStr) return '';
    try {
      const parts = dateStr.split('-');
      if (parts.length === 3) {
        const d = new Date(parts[0], parts[1] - 1, parts[2]);
        return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
      }
      return dateStr;
    } catch (e) {
      return dateStr;
    }
  }

  /* ==========================================================================
     Giscus Comments (GitHub Discussions)
     ========================================================================== */
  function getGiscusTheme() {
    const active = document.documentElement.getAttribute('data-theme-active') || 'dark';
    if (active === 'light') return 'noborder_light';
    if (active === 'dark') return 'noborder_dark';
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'noborder_dark' : 'noborder_light';
  }

  function updateGiscusTheme() {
    const iframe = document.querySelector('iframe.giscus-frame');
    if (!iframe || !iframe.contentWindow) return;
    iframe.contentWindow.postMessage(
      { giscus: { setConfig: { theme: getGiscusTheme() } } },
      'https://giscus.app'
    );
  }

  function loadGiscusComments(slug) {
    const container = document.getElementById('article-comments');
    if (!container) return;

    container.innerHTML = '';
    const script = document.createElement('script');
    script.src = 'https://giscus.app/client.js';
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.setAttribute('data-repo', 'evanhyd/evanhyd.github.io');
    script.setAttribute('data-repo-id', 'R_kgDOVdyaKA');
    script.setAttribute('data-category', 'General');
    script.setAttribute('data-category-id', 'DIC_kwDOVdyaKM4DNaXS');
    script.setAttribute('data-mapping', 'specific');
    script.setAttribute('data-term', slug);
    script.setAttribute('data-strict', '1');
    script.setAttribute('data-reactions-enabled', '1');
    script.setAttribute('data-emit-metadata', '0');
    script.setAttribute('data-input-position', 'top');
    script.setAttribute('data-theme', getGiscusTheme());
    script.setAttribute('data-lang', 'en');
    script.setAttribute('data-loading', 'lazy');
    container.appendChild(script);
  }

  /* ==========================================================================
     Image Zoom Lightbox
     ========================================================================== */
  const lightboxDialog = document.getElementById('image-lightbox');
  const lightboxImg = document.getElementById('lightbox-img');
  const lightboxCaption = document.getElementById('lightbox-caption');

  function openLightbox(img) {
    if (!lightboxDialog || !lightboxImg) return;
    lightboxImg.src = img.currentSrc || img.src;
    lightboxImg.alt = img.alt || '';
    if (lightboxCaption) {
      if (img.alt && img.alt.trim()) {
        lightboxCaption.textContent = img.alt.trim();
        lightboxCaption.hidden = false;
      } else {
        lightboxCaption.textContent = '';
        lightboxCaption.hidden = true;
      }
    }
    lightboxDialog.showModal();
  }

  function initImageLightbox() {
    if (!lightboxDialog) return;

    if (lightboxImg) {
      lightboxImg.addEventListener('click', () => lightboxDialog.close());
    }

    // Fallback light-dismiss for browsers without native closedby="any" support (e.g. Safari)
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      lightboxDialog.addEventListener('click', (event) => {
        if (event.target !== lightboxDialog) return;
        const rect = lightboxDialog.getBoundingClientRect();
        const isDialogContent = (
          rect.top <= event.clientY &&
          event.clientY <= rect.top + rect.height &&
          rect.left <= event.clientX &&
          event.clientX <= rect.left + rect.width
        );
        if (!isDialogContent) {
          lightboxDialog.close();
        }
      });
    }
  }

  function enhanceImages() {
    const imgs = articleBody.querySelectorAll('img');
    imgs.forEach(img => {
      if (img.closest('a')) return;
      img.classList.add('zoomable-img');
      img.tabIndex = 0;
      img.setAttribute('role', 'button');
      img.setAttribute('aria-label', img.alt ? `Zoom image: ${img.alt}` : 'Zoom image');
      img.addEventListener('click', () => openLightbox(img));
      img.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openLightbox(img);
        }
      });
    });
  }

  // Initialize
  initTheme();
  initImageLightbox();
  loadArticles();
})();
