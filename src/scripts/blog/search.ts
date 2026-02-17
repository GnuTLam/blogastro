import { bindOnce } from './dom';

type SearchIndexItem = {
  id: string;
  url: string;
  title: string;
  description: string;
  content: string;
  category: string;
  tags: string[];
  date: string;
  updated: string;
};

type IndexedSearchItem = SearchIndexItem & {
  updatedTs: number;
  titleNorm: string;
  descNorm: string;
  contentNorm: string;
  tagsNorm: string;
  categoryNorm: string;
  searchNorm: string;
};

type SearchResult = {
  item: IndexedSearchItem;
  score: number;
};

type SearchWindow = Window & {
  __blogSearchData?: IndexedSearchItem[];
  __blogSearchDataPromise?: Promise<IndexedSearchItem[]>;
  __blogSearchHotkeyBound?: boolean;
};

const INDEX_URL = '/search-index.json';
const MAX_RESULTS = 10;
const DEBOUNCE_MS = 130;
const MIN_QUERY_LEN = 1;
const DATE_FMT = new Intl.DateTimeFormat('en-US', {
  month: '2-digit',
  day: '2-digit',
  year: '2-digit',
});

const normalizeText = (value: string) =>
  value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const toIndexedItems = (items: SearchIndexItem[]): IndexedSearchItem[] =>
  items.map((item) => {
    const titleNorm = normalizeText(item.title);
    const descNorm = normalizeText(item.description);
    const contentNorm = normalizeText(item.content);
    const tagsNorm = normalizeText(item.tags.join(' '));
    const categoryNorm = normalizeText(item.category);
    const searchNorm = `${titleNorm} ${descNorm} ${contentNorm} ${tagsNorm} ${categoryNorm}`.trim();
    return {
      ...item,
      updatedTs: Number(new Date(item.updated)) || Number(new Date(item.date)) || 0,
      titleNorm,
      descNorm,
      contentNorm,
      tagsNorm,
      categoryNorm,
      searchNorm,
    };
  });

const loadSearchIndex = async (): Promise<IndexedSearchItem[]> => {
  const win = window as SearchWindow;
  if (win.__blogSearchData) return win.__blogSearchData;

  if (!win.__blogSearchDataPromise) {
    win.__blogSearchDataPromise = fetch(INDEX_URL)
      .then((res) => {
        if (!res.ok) throw new Error(`Search index request failed: ${res.status}`);
        return res.json() as Promise<SearchIndexItem[]>;
      })
      .then((items) => {
        win.__blogSearchData = toIndexedItems(items);
        return win.__blogSearchData;
      })
      .catch((err) => {
        console.error('Search index load failed', err);
        win.__blogSearchData = [];
        return win.__blogSearchData;
      });
  }

  return win.__blogSearchDataPromise;
};

const scoreItem = (item: IndexedSearchItem, tokens: string[]): number => {
  let score = 0;
  for (const token of tokens) {
    if (!item.searchNorm.includes(token)) return 0;

    if (item.titleNorm.startsWith(token)) score += 10;
    else if (item.titleNorm.includes(token)) score += 6;

    if (item.tagsNorm.includes(token)) score += 4;
    if (item.categoryNorm.includes(token)) score += 3;
    if (item.descNorm.includes(token)) score += 2;
    if (item.contentNorm.includes(token)) score += 1;
  }
  return score;
};

const runSearch = (items: IndexedSearchItem[], rawQuery: string): SearchResult[] => {
  const query = normalizeText(rawQuery);
  if (!query || query.length < MIN_QUERY_LEN) return [];

  const tokens = query.split(' ').filter(Boolean);
  const scored: SearchResult[] = [];
  for (const item of items) {
    const score = scoreItem(item, tokens);
    if (score <= 0) continue;
    scored.push({ item, score });
  }

  scored.sort((a, b) => b.score - a.score || b.item.updatedTs - a.item.updatedTs || a.item.title.localeCompare(b.item.title));
  return scored.slice(0, MAX_RESULTS);
};

export const initSearchUI = () => {
  const searchBox = document.querySelector('.search-box') as HTMLElement | null;
  const input = document.querySelector('.search') as HTMLInputElement | null;
  const panel = document.querySelector('[data-search-panel]') as HTMLElement | null;
  const summary = document.querySelector('[data-search-summary]') as HTMLElement | null;
  const list = document.querySelector('[data-search-results]') as HTMLUListElement | null;
  const toggle = document.querySelector('.search-toggle') as HTMLButtonElement | null;
  if (!searchBox || !input || !panel || !summary || !list) return;

  let debounceTimer: number | null = null;
  let activeIndex = -1;
  let currentResults: SearchResult[] = [];

  const openPanel = () => {
    panel.hidden = false;
    panel.classList.add('open');
  };

  const closePanel = () => {
    panel.hidden = true;
    panel.classList.remove('open');
    activeIndex = -1;
  };

  const renderStatus = (message: string) => {
    list.innerHTML = '';
    const li = document.createElement('li');
    li.className = 'search-result-empty';
    li.textContent = message;
    list.appendChild(li);
  };

  const applyActive = () => {
    const anchors = Array.from(list.querySelectorAll<HTMLAnchorElement>('a[data-search-hit="1"]'));
    anchors.forEach((a, index) => {
      a.classList.toggle('active', index === activeIndex);
    });
  };

  const renderResults = (results: SearchResult[], query: string) => {
    currentResults = results;
    activeIndex = -1;
    list.innerHTML = '';

    if (!query.trim()) {
      summary.textContent = 'Type to search posts';
      renderStatus('Start typing to search.');
      return;
    }

    if (!results.length) {
      summary.textContent = `0 results for “${query}”`;
      renderStatus('No matching posts.');
      return;
    }

    summary.textContent = `${results.length} result${results.length > 1 ? 's' : ''} for “${query}”`;

    for (const result of results) {
      const item = result.item;
      const li = document.createElement('li');
      li.className = 'search-result-item';

      const link = document.createElement('a');
      link.href = item.url;
      link.dataset.searchHit = '1';

      const title = document.createElement('span');
      title.className = 'search-result-title';
      title.textContent = item.title;

      const meta = document.createElement('span');
      meta.className = 'search-result-meta';
      const date = DATE_FMT.format(new Date(item.updated || item.date));
      meta.textContent = item.category ? `${date} • ${item.category}` : date;

      link.appendChild(title);
      link.appendChild(meta);
      li.appendChild(link);
      list.appendChild(li);
    }
  };

  const executeSearch = async () => {
    const query = input.value ?? '';
    openPanel();

    if (!query.trim()) {
      renderResults([], '');
      return;
    }

    const index = await loadSearchIndex();
    renderResults(runSearch(index, query), query);
  };

  const scheduleSearch = () => {
    if (debounceTimer) window.clearTimeout(debounceTimer);
    debounceTimer = window.setTimeout(() => {
      void executeSearch();
    }, DEBOUNCE_MS);
  };

  const focusAndReveal = () => {
    document.body.classList.add('search-open');
    input.focus();
    input.select();
    openPanel();
    if (!input.value.trim()) renderResults([], '');
    else scheduleSearch();
  };

  bindOnce(input, 'boundSearchInput', (el) => {
    el.addEventListener('focus', () => {
      openPanel();
      if (!el.value.trim()) renderResults([], '');
      else scheduleSearch();
      void loadSearchIndex();
    });
    el.addEventListener('input', scheduleSearch);
    el.addEventListener('keydown', (event) => {
      const anchors = Array.from(list.querySelectorAll<HTMLAnchorElement>('a[data-search-hit="1"]'));
      if (!anchors.length) {
        if (event.key === 'Escape') {
          closePanel();
          el.blur();
        }
        return;
      }

      if (event.key === 'ArrowDown') {
        event.preventDefault();
        activeIndex = Math.min(activeIndex + 1, anchors.length - 1);
        applyActive();
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        activeIndex = Math.max(activeIndex - 1, 0);
        applyActive();
      } else if (event.key === 'Enter') {
        const index = activeIndex >= 0 ? activeIndex : 0;
        const href = anchors[index]?.getAttribute('href');
        if (href) {
          event.preventDefault();
          document.body.classList.remove('search-open');
          closePanel();
          window.location.href = href;
        }
      } else if (event.key === 'Escape') {
        event.preventDefault();
        closePanel();
        el.blur();
      }
    });
  });

  bindOnce(searchBox, 'boundSearchOutside', () => {
    document.addEventListener('pointerdown', (event) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (searchBox.contains(target)) return;
      if (toggle && toggle.contains(target)) return;
      closePanel();
    });
  });

  bindOnce(list, 'boundSearchListClick', () => {
    list.addEventListener('click', (event) => {
      const target = event.target as HTMLElement | null;
      const hit = target?.closest('a[data-search-hit="1"]');
      if (!hit) return;
      document.body.classList.remove('search-open');
      closePanel();
    });
  });

  const win = window as SearchWindow;
  if (!win.__blogSearchHotkeyBound) {
    document.addEventListener('keydown', (event) => {
      const key = event.key.toLowerCase();
      if ((event.metaKey || event.ctrlKey) && key === 'k') {
        event.preventDefault();
        focusAndReveal();
        return;
      }

      if (key === 'escape') {
        closePanel();
      }
    });
    win.__blogSearchHotkeyBound = true;
  }

  closePanel();
};
