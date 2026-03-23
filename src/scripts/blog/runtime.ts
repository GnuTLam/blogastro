import { bindIconCopyButton, decodeHtmlEntities } from './copy';
import { bindOnce } from './dom';
import { initSearchUI } from './search';
import { setupPostToc } from './toc';

type BlogWindow = Window & {
  __blogBackToTopTick?: () => void;
  __blogBackToTopSync?: () => void;
  __blogRuntimeBound?: boolean;
};

const THEME_KEY = 'ui:bulb';
let mermaidReady: Promise<any> | null = null;
let mermaidDepBroken = false;
const MERMAID_MONO_FONT =
  '"JetBrains Mono", "Fira Code", "Cascadia Code", "SFMono-Regular", Menlo, Monaco, Consolas, "Liberation Mono", monospace';
const MERMAID_BASE_CONFIG = {
  startOnLoad: false,
  securityLevel: 'loose',
  theme: 'base',
  look: 'classic',
  fontFamily: MERMAID_MONO_FONT,
  maxTextSize: 240000,
  flowchart: {
    useMaxWidth: true,
    nodeSpacing: 40,
    rankSpacing: 50,
    padding: 14,
    curve: 'linear',
    wrappingWidth: 150,
  },
  sequence: {
    useMaxWidth: true,
    mirrorActors: false,
    actorMargin: 70,
    diagramMarginX: 30,
    diagramMarginY: 20,
    messageMargin: 22,
    noteMargin: 10,
    boxTextMargin: 6,
  },
  class: {
    useMaxWidth: true,
  },
  state: {
    useMaxWidth: true,
    dividerMargin: 12,
  },
  er: {
    useMaxWidth: true,
    diagramPadding: 12,
    minEntityWidth: 140,
    minEntityHeight: 32,
  },
  gantt: {
    useMaxWidth: true,
    leftPadding: 72,
    topPadding: 24,
    gridLineStartPadding: 28,
    barHeight: 16,
    barGap: 6,
    fontSize: 11,
  },
  journey: {
    useMaxWidth: true,
    leftMargin: 96,
    width: 132,
    height: 36,
    taskMargin: 50,
    boxMargin: 6,
    diagramMarginX: 24,
    diagramMarginY: 24,
  },
  gitGraph: {
    showBranches: true,
    showCommitLabel: false,
  },
  pie: {
    useMaxWidth: true,
  },
  themeVariables: {
    background: '#0E1D30',
    fontFamily: MERMAID_MONO_FONT,
    fontSize: '11px',
    textColor: '#E8DED1',
    titleColor: '#F6F1E9',
    lineColor: '#D9CDBF',
    mainBkg: '#2B313A',
    secondBkg: '#3B4450',
    tertiaryBkg: '#4C5866',
    primaryColor: '#2B313A',
    primaryTextColor: '#F6F1E9',
    primaryBorderColor: '#CFBFAC',
    secondaryColor: '#3B4450',
    secondaryTextColor: '#F6F1E9',
    secondaryBorderColor: '#CFBFAC',
    tertiaryColor: '#4C5866',
    tertiaryTextColor: '#F6F1E9',
    tertiaryBorderColor: '#CFBFAC',
    clusterBkg: '#545F6B',
    clusterBorder: '#CFBFAC',
    edgeLabelBackground: '#64707C',
    actorBkg: '#2B313A',
    actorBorder: '#CFBFAC',
    actorTextColor: '#F6F1E9',
    actorLineColor: '#D9CDBF',
    signalColor: '#D9CDBF',
    signalTextColor: '#F6F1E9',
    labelBoxBkgColor: '#64707C',
    labelBoxBorderColor: '#CFBFAC',
    labelTextColor: '#F6F1E9',
    loopTextColor: '#F6F1E9',
    activationBorderColor: '#CFBFAC',
    activationBkgColor: '#3B4450',
    sequenceNumberColor: '#F6F1E9',
    noteBkgColor: '#697683',
    noteBorderColor: '#CFBFAC',
    noteTextColor: '#F6F1E9',
    stateBkg: '#2B313A',
    stateBorder: '#CFBFAC',
    stateTextColor: '#F6F1E9',
    stateLabelColor: '#F6F1E9',
    classText: '#F6F1E9',
    cScale0: '#6F879F',
    cScale1: '#8B769A',
    cScale2: '#7A957D',
    cScale3: '#9E826F',
    cScale4: '#72939B',
    cScale5: '#976F80',
    cScale6: '#7F7497',
    cScale7: '#82956F',
    cScale8: '#6C918B',
    cScale9: '#946D7B',
    cScale10: '#72889B',
    cScale11: '#947F6A',
    cScaleLabel: '#F6F1E9',
    taskTextColor: '#F6F1E9',
    taskTextLightColor: '#F6F1E9',
    taskTextOutsideColor: '#E8DED1',
    taskBkgColor: '#6F879F',
    taskBorderColor: '#CFBFAC',
    sectionBkgColor: '#4A535E',
    sectionBkgColor2: '#404853',
    altSectionBkgColor: '#353E49',
    gridColor: '#606B77',
    pie1: '#6F879F',
    pie2: '#8B769A',
    pie3: '#7A957D',
    pie4: '#9E826F',
    pie5: '#72939B',
    pie6: '#976F80',
    pie7: '#7F7497',
    pie8: '#82956F',
    pie9: '#6C918B',
    pie10: '#946D7B',
    pie11: '#72889B',
    pie12: '#947F6A',
    pieOuterStrokeColor: '#1F232B',
    pieOuterStrokeWidth: '2px',
    pieOpacity: '0.98',
  },
} as const;

const getErrorMessage = (err: unknown) => {
  if (!err) return '';
  if (typeof err === 'string') return err;
  if (typeof err === 'object' && 'message' in err) {
    return String((err as { message?: unknown }).message ?? '');
  }
  return String(err);
};

const isOutdatedOptimizeDepError = (err: unknown) => {
  const message = getErrorMessage(err);
  return /Outdated Optimize Dep|Failed to fetch dynamically imported module|ERR_ABORTED 504/i.test(message);
};

const recoverOutdatedMermaidDeps = (err: unknown) => {
  if (!isOutdatedOptimizeDepError(err)) return false;
  mermaidReady = null;
  if (mermaidDepBroken) return true;
  mermaidDepBroken = true;
  if (import.meta.env.DEV) {
    console.error(
      'Mermaid optimized deps are stale. Stop dev server and run: rm -rf node_modules/.vite .astro && npm run dev -- --force'
    );
  } else {
    console.error('Mermaid dependencies failed to load. Please refresh and check browser cache/network.');
  }
  return true;
};

const getPathname = () => window.location.pathname || '/';

const syncTopbar = () => {
  const el = document.querySelector('[data-topbar-branding]');
  if (!el) return;
  const crumb =
    document.querySelector('meta[name="topbar-breadcrumb"]')?.getAttribute('content') ||
    document.title;
  el.textContent = crumb || '';
};

const syncSidebarActive = () => {
  const path = getPathname();
  const nav = document.querySelector('.sidebar .nav');
  if (!nav) return;

  const links = Array.from(nav.querySelectorAll('a')) as HTMLAnchorElement[];
  links.forEach((a) => {
    let hrefPath = '/';
    try {
      hrefPath = new URL(a.getAttribute('href') || '/', window.location.origin).pathname;
    } catch {
      hrefPath = '/';
    }

    const isActive = path === hrefPath || (hrefPath !== '/' && path.startsWith(hrefPath));
    a.classList.toggle('active', isActive);
    if (isActive) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
};

const getBulb = () => {
  try {
    return localStorage.getItem(THEME_KEY) === 'on' ? 'on' : 'off';
  } catch {
    return 'off';
  }
};

const setBulb = (v: 'on' | 'off') => {
  try {
    localStorage.setItem(THEME_KEY, v);
  } catch {
    // Ignore localStorage failures
  }
};

const applyBulbUI = () => {
  const btn = document.querySelector('.theme-toggle');
  const icon = document.querySelector('[data-theme-icon]');
  const root = document.documentElement;
  if (!btn || !icon) return;

  const isOn = getBulb() === 'on';
  root.dataset.theme = isOn ? 'light' : 'dark';
  icon.classList.toggle('fa-regular', !isOn);
  icon.classList.toggle('fa-solid', isOn);
  btn.setAttribute('aria-pressed', isOn ? 'true' : 'false');
  btn.setAttribute('aria-label', isOn ? 'Turn lights off (dark mode)' : 'Turn lights on (light mode)');
  btn.title = isOn ? 'Light mode' : 'Dark mode';
};

const loadMermaidModule = async () => {
  // In dev, prefer direct module URL to avoid stale /node_modules/.vite/deps chunks.
  if (import.meta.env.DEV) {
    try {
      return await import(/* @vite-ignore */ `/node_modules/mermaid/dist/mermaid.esm.min.mjs?t=${Date.now()}`);
    } catch {
      // Fall through to standard imports.
    }
  }

  try {
    return await import('mermaid/dist/mermaid.esm.min.mjs');
  } catch {
    return await import('mermaid');
  }
};

const ensureMermaid = async () => {
  if (!mermaidReady) {
    mermaidReady = loadMermaidModule()
      .then((m) => {
        const api = m.default ?? m;
        api.initialize(MERMAID_BASE_CONFIG);
        mermaidDepBroken = false;
        return api;
      })
      .catch((err) => {
        mermaidReady = null;
        throw err;
      });
  }
  return mermaidReady;
};

const normalizeMermaidSource = (value: string) =>
  decodeHtmlEntities(value)
    .replace(/\u007f/g, '\n')
    .replace(/\u00a0/g, ' ')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\r\n?/g, '\n')
    .trim();

const encodeMermaidSource = (value: string) => encodeURIComponent(value);
const decodeMermaidSource = (value: string) => {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
};

const ensureMermaidToolbar = (wrap: HTMLElement, container: HTMLElement) => {
  let toolbar = wrap.querySelector('.mermaid-toolbar') as HTMLElement | null;
  if (!toolbar) {
    toolbar = document.createElement('div');
    toolbar.className = 'code-block-top mermaid-toolbar';
    wrap.insertBefore(toolbar, container);
  } else {
    toolbar.classList.add('code-block-top');
  }

  toolbar.querySelectorAll('.code-lang').forEach((node) => node.remove());

  let copyBtn = toolbar.querySelector('button.code-copy-btn') as HTMLButtonElement | null;
  if (!copyBtn) {
    copyBtn = document.createElement('button');
    toolbar.appendChild(copyBtn);
  }

  copyBtn.type = 'button';
  copyBtn.className = 'code-copy-btn copy-icon-btn mermaid-copy-btn';
  if (copyBtn.dataset.iconBound !== '1') {
    bindIconCopyButton(
      copyBtn,
      () => {
        const encoded = wrap.dataset.mermaidSource ?? '';
        return decodeMermaidSource(encoded).trim();
      },
      'Copy mermaid source'
    );
  }
};

const renderMermaid = async () => {
  if (mermaidDepBroken) return;
  const mermaidPres = Array.from(
    document.querySelectorAll(
      'pre[data-language="mermaid"], pre.language-mermaid, pre.astro-code.language-mermaid, pre.astro-code[data-language="mermaid"]'
    )
  ) as HTMLElement[];
  const classicCodes = Array.from(
    document.querySelectorAll('pre code.language-mermaid, code.language-mermaid')
  ) as HTMLElement[];
  const failedMermaidBlocks = Array.from(
    document.querySelectorAll('.mermaid.mermaid-error')
  ) as HTMLElement[];

  if (!mermaidPres.length && !classicCodes.length && !failedMermaidBlocks.length) return;

  let mermaid: any;
  try {
    mermaid = await ensureMermaid();
  } catch (err) {
    if (recoverOutdatedMermaidDeps(err)) return;
    throw err;
  }

  const freshPres = new Set<HTMLElement>();
  mermaidPres.forEach((pre) => freshPres.add(pre));
  classicCodes.forEach((code) => {
    const pre = code.closest('pre');
    if (pre) freshPres.add(pre as HTMLElement);
  });

  const jobs: Array<{ target: HTMLElement; candidates: string[]; isRetry?: boolean }> = [];

  freshPres.forEach((pre) => {
    const expressiveRoot = pre.closest('.expressive-code') as HTMLElement | null;
    const replaceTarget = expressiveRoot ?? pre;
    if (replaceTarget.dataset.mermaidProcessed === '1') return;

    const expressiveCopyBtn = expressiveRoot?.querySelector('.copy button') as HTMLButtonElement | null;
    const fromCopyAttr = expressiveCopyBtn?.getAttribute('data-code') ?? '';
    const fromCopy = fromCopyAttr ? normalizeMermaidSource(fromCopyAttr) : '';
    const fromLines = expressiveRoot
      ? Array.from(expressiveRoot.querySelectorAll('.ec-line .code'))
          .map((el) => (el.textContent ?? '').replace(/\u00a0/g, ' '))
          .join('\n')
      : '';
    const fromPre = pre.textContent ?? '';

    const candidates = Array.from(
      new Set(
        [fromCopy, fromLines, fromPre]
          .map((value) => normalizeMermaidSource(value))
          .filter(Boolean)
      )
    );

    if (!candidates.length) return;
    jobs.push({ target: replaceTarget, candidates });
  });

  failedMermaidBlocks.forEach((node) => {
    const source = normalizeMermaidSource(node.textContent ?? '');
    if (!source) return;
    jobs.push({ target: node, candidates: [source], isRetry: true });
  });

  for (const job of jobs) {
    let source = '';
    let lastParseError: unknown = null;
    for (const candidate of job.candidates) {
      try {
        await mermaid.parse(candidate);
        source = candidate;
        break;
      } catch (err) {
        lastParseError = err;
        if (recoverOutdatedMermaidDeps(err)) return;
        // Try next candidate
      }
    }

    if (!source) {
      console.error('Mermaid parse failed for all candidates', {
        candidates: job.candidates,
        error: getErrorMessage(lastParseError),
      });
      continue;
    }

    let container: HTMLElement;
    let wrap: HTMLElement | null = null;

    if (job.isRetry && job.target.matches('.mermaid')) {
      container = job.target;
      container.classList.remove('mermaid-error');
      container.textContent = source;
      wrap = container.closest('.mermaid-wrap');
    } else {
      wrap = document.createElement('div');
      wrap.className = 'mermaid-wrap';

      container = document.createElement('div');
      container.className = 'mermaid';
      container.textContent = source;
      wrap.appendChild(container);
      job.target.dataset.mermaidProcessed = '1';
      job.target.replaceWith(wrap);
    }

    if (wrap) {
      wrap.dataset.mermaidSource = encodeMermaidSource(source);
      ensureMermaidToolbar(wrap, container);
    }

    try {
      await mermaid.run({ nodes: [container] });
      container.dataset.mermaidDone = '1';
    } catch (err) {
      if (recoverOutdatedMermaidDeps(err)) return;
      console.error('Mermaid render failed', { err, source });
      container.classList.add('mermaid-error');
      container.textContent = source;
    }
  }
};

const setupCodeCopy = () => {
  const expressiveButtons = Array.from(
    document.querySelectorAll('.expressive-code .copy button')
  ) as HTMLButtonElement[];

  expressiveButtons.forEach((btn) => {
    btn.type = 'button';
    btn.className = 'code-copy-btn copy-icon-btn mermaid-copy-btn';
    btn.removeAttribute('data-copied');

    const rawDataCode = btn.getAttribute('data-code') ?? '';
    const frame = btn.closest('.frame') as HTMLElement | null;
    const header = frame?.querySelector('.header') as HTMLElement | null;
    const pre = frame?.querySelector('pre') as HTMLElement | null;
    const copyWrap = btn.closest('.copy') as HTMLElement | null;
    const dataLang = pre?.getAttribute('data-language') ?? '';
    const classLang = pre?.className.match(/\blanguage-([a-z0-9_+-]+)/i)?.[1] ?? '';
    const language = (dataLang || classLang || 'text').toUpperCase();

    if (header && !header.querySelector('.code-lang')) {
      const lang = document.createElement('span');
      lang.className = 'code-lang';
      lang.textContent = language;
      header.prepend(lang);
    }

    if (header && copyWrap && copyWrap.parentElement !== header) {
      header.appendChild(copyWrap);
    }
    if (copyWrap) copyWrap.classList.add('in-header-copy');

    bindIconCopyButton(
      btn,
      () => {
        const fromDataCode = decodeHtmlEntities(rawDataCode).replace(/\u007f/g, '\n');
        if (fromDataCode.trim()) return fromDataCode;

        if (frame) {
          const fromLines = Array.from(frame.querySelectorAll('.ec-line .code'))
            .map((el) => (el.textContent ?? '').replace(/\u00a0/g, ' '))
            .join('\n');
          if (fromLines.trim()) return fromLines;
        }

        return (pre?.textContent ?? '').replace(/\u00a0/g, ' ');
      },
      'Copy code'
    );
  });

  const blocks = Array.from(document.querySelectorAll('pre, pre.astro-code')) as HTMLElement[];
  blocks.forEach((pre) => {
    if (pre.dataset.copyBound === '1') return;
    if (pre.closest('.expressive-code')) return;
    if (pre.matches('[data-language="mermaid"], .language-mermaid') || pre.querySelector('code.language-mermaid')) {
      return;
    }

    const parent = pre.parentElement;
    let wrapper: HTMLElement | null = null;
    if (parent?.classList.contains('code-block-wrap')) wrapper = parent;
    else {
      wrapper = document.createElement('div');
      wrapper.className = 'code-block-wrap';
      pre.before(wrapper);
      wrapper.appendChild(pre);
    }

    let top = wrapper.querySelector('.code-block-top') as HTMLDivElement | null;
    if (!top) {
      top = document.createElement('div');
      top.className = 'code-block-top';
      wrapper.prepend(top);
    }

    let lang = top.querySelector('.code-lang') as HTMLSpanElement | null;
    if (!lang) {
      lang = document.createElement('span');
      lang.className = 'code-lang';
      top.appendChild(lang);
    }

    const dataLang = pre.getAttribute('data-language');
    const classLang =
      pre.className.match(/\blanguage-([a-z0-9_-]+)/i)?.[1] ||
      pre.querySelector('code')?.className.match(/\blanguage-([a-z0-9_-]+)/i)?.[1];
    const language = (dataLang || classLang || 'text').toUpperCase();
    lang.textContent = language;

    let btn = top.querySelector('.code-copy-btn') as HTMLButtonElement | null;
    if (!btn) {
      btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'code-copy-btn copy-icon-btn mermaid-copy-btn';
      top.appendChild(btn);
    }

    if (btn.dataset.copyBound !== '1') {
      btn.dataset.copyBound = '1';
      bindIconCopyButton(
        btn,
        () => {
          const code = pre.querySelector('code');
          return code?.textContent ?? pre.textContent ?? '';
        },
        'Copy code'
      );
    }

    pre.dataset.copyBound = '1';
  });
};

const setupAdmonitions = () => {
  const titleMap: Record<string, string> = {
    note: 'Note',
    tip: 'Tip',
    important: 'Important',
    warning: 'Warning',
    caution: 'Caution',
  };

  const blocks = Array.from(document.querySelectorAll('.post-prose blockquote')) as HTMLElement[];
  blocks.forEach((block) => {
    if (block.dataset.admonitionBound === '1') return;
    const first = block.querySelector('p');
    const lead = (first?.textContent ?? '').trim();
    const match = lead.match(/^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*(.*)$/i);
    if (!match) return;

    const tone = match[1].toLowerCase();
    const rest = match[2] ?? '';

    block.classList.add('admonition', `admonition-${tone}`);
    const heading = document.createElement('p');
    heading.className = 'admonition-title';
    heading.textContent = titleMap[tone] ?? 'Note';
    block.prepend(heading);

    if (first) {
      if (rest) first.textContent = rest;
      else first.remove();
    }
    block.dataset.admonitionBound = '1';
  });
};

const setupPostTables = () => {
  const tables = Array.from(document.querySelectorAll('.post-prose table')) as HTMLTableElement[];
  tables.forEach((table) => {
    if (table.closest('.table-scroll')) return;
    const wrap = document.createElement('div');
    wrap.className = 'table-scroll';
    table.before(wrap);
    wrap.appendChild(table);
  });
};

const setupPostImages = () => {
  const images = Array.from(document.querySelectorAll('.post-prose img')) as HTMLImageElement[];
  images.forEach((img) => {
    if (img.dataset.captionBound === '1') return;
    if (img.closest('figure')) {
      img.dataset.captionBound = '1';
      return;
    }

    const caption = (img.getAttribute('alt') || '').trim();
    const parent = img.parentElement;
    const parentIsSingleImageParagraph = Boolean(
      parent &&
        parent.tagName === 'P' &&
        parent.firstElementChild === img &&
        parent.childElementCount === 1 &&
        (parent.textContent ?? '').trim() === ''
    );

    if (!caption) {
      if (parentIsSingleImageParagraph && parent) parent.classList.add('image-only');
      img.dataset.captionBound = '1';
      return;
    }

    const figure = document.createElement('figure');
    figure.className = 'post-image';
    const figcaption = document.createElement('figcaption');
    figcaption.textContent = caption;

    if (parentIsSingleImageParagraph && parent) {
      parent.replaceWith(figure);
    } else {
      img.before(figure);
    }

    figure.appendChild(img);
    figure.appendChild(figcaption);
    img.dataset.captionBound = '1';
  });
};

const setupBackToTop = () => {
  const btn = document.querySelector('[data-back-to-top]') as HTMLButtonElement | null;
  if (!btn) return;

  const win = window as BlogWindow;

  const sync = () => {
    btn.classList.toggle('show', window.scrollY > 420);
  };

  if (!win.__blogBackToTopTick) {
    win.__blogBackToTopTick = () => {
      if (typeof win.__blogBackToTopSync === 'function') win.__blogBackToTopSync();
    };
    window.addEventListener('scroll', win.__blogBackToTopTick, { passive: true });
    window.addEventListener('resize', win.__blogBackToTopTick);
  }

  win.__blogBackToTopSync = sync;
  sync();

  bindOnce(btn, 'boundBackToTop', (el) => {
    el.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });
};

const setupChrome = () => {
  const body = document.body;
  const sidebar = document.querySelector('.sidebar');
  const toggle = document.querySelector('.sidebar-toggle');
  const backdrop = document.querySelector('.sidebar-backdrop');
  const icon = toggle?.querySelector('i');
  const searchToggle = document.querySelector('.search-toggle');
  const searchInput = document.querySelector('.search') as HTMLInputElement | null;
  const themeToggle = document.querySelector('.theme-toggle');

  const closeSidebar = () => {
    body.classList.remove('sidebar-open');
    icon?.classList.remove('fa-xmark');
    icon?.classList.add('fa-bars');
  };

  const closeSearch = () => {
    body.classList.remove('search-open');
  };

  bindOnce(toggle as HTMLElement | null, 'boundToggle', (btn) => {
    btn.addEventListener('click', () => {
      const next = !document.body.classList.contains('sidebar-open');
      document.body.classList.toggle('sidebar-open', next);
      if (next) {
        icon?.classList.remove('fa-bars');
        icon?.classList.add('fa-xmark');
      } else {
        icon?.classList.remove('fa-xmark');
        icon?.classList.add('fa-bars');
      }
      if (next) closeSearch();
    });
  });

  bindOnce(searchToggle as HTMLElement | null, 'boundSearchToggle', (btn) => {
    btn.addEventListener('click', () => {
      const next = !document.body.classList.contains('search-open');
      document.body.classList.toggle('search-open', next);
      if (next) {
        closeSidebar();
        searchInput?.focus();
      }
    });
  });

  bindOnce(backdrop as HTMLElement | null, 'boundBackdrop', (el) => {
    el.addEventListener('click', () => {
      closeSidebar();
      closeSearch();
    });
  });

  if (sidebar) {
    const links = Array.from(sidebar.querySelectorAll('a'));
    links.forEach((a) => {
      bindOnce(a as HTMLElement, 'boundSidebarLink', (link) => {
        link.addEventListener('click', () => closeSidebar());
      });
    });
  }

  bindOnce(themeToggle as HTMLElement | null, 'boundThemeToggle', (btn) => {
    btn.addEventListener('click', () => {
      const next = getBulb() === 'on' ? 'off' : 'on';
      setBulb(next);
      applyBulbUI();
    });
  });
};

const onPage = async () => {
  setupChrome();
  syncTopbar();
  syncSidebarActive();
  applyBulbUI();
  initSearchUI();
  setupPostTables();
  setupPostImages();
  setupPostToc();
  setupAdmonitions();
  setupBackToTop();
  try {
    await renderMermaid();
  } catch (err) {
    console.error('renderMermaid failed', err);
  }
  setupCodeCopy();
};

export const initBlogRuntime = () => {
  if (typeof window === 'undefined') return;

  const win = window as BlogWindow;
  if (!win.__blogRuntimeBound) {
    document.addEventListener('astro:page-load', onPage);
    document.addEventListener('astro:after-swap', onPage);
    win.__blogRuntimeBound = true;
  }

  void onPage();
};
