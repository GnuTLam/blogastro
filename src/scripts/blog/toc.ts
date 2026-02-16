type BlogWindow = Window & {
  __blogTocCleanup?: (() => void) | null;
};

export const setupPostToc = () => {
  const tocSection = document.querySelector('[data-post-toc]') as HTMLElement | null;
  const tocList = document.querySelector('[data-post-toc-list]') as HTMLOListElement | null;
  const win = window as BlogWindow;
  const path = window.location.pathname || '/';
  const isPostDetail = /^\/posts\/[^/]+\/?$/.test(path);

  const clearToc = () => {
    if (tocList) tocList.innerHTML = '';
    if (tocSection) tocSection.hidden = true;
    if (typeof win.__blogTocCleanup === 'function') {
      win.__blogTocCleanup();
      win.__blogTocCleanup = null;
    }
  };

  if (!isPostDetail) {
    clearToc();
    return;
  }

  if (!tocSection || !tocList) {
    clearToc();
    return;
  }

  const prose = document.querySelector('.post-prose') as HTMLElement | null;
  if (!prose) {
    clearToc();
    return;
  }

  const headings = Array.from(prose.querySelectorAll('h2[id], h3[id]')).filter(
    (el) => !el.closest('.footnotes')
  ) as HTMLElement[];

  if (!headings.length) {
    clearToc();
    return;
  }

  const getHeadingText = (heading: HTMLElement) => {
    const copy = heading.cloneNode(true) as HTMLElement;
    copy.querySelectorAll('a[href^="#"]').forEach((a) => a.remove());
    return (copy.textContent ?? '').trim();
  };

  const minDepth = Math.min(...headings.map((h) => Number(h.tagName[1])));
  tocList.innerHTML = '';

  type TocEntry = {
    id: string;
    depth: number;
    parentH2Id: string;
    item: HTMLLIElement;
    link: HTMLAnchorElement;
  };

  const tocEntries: TocEntry[] = [];
  let currentH2Id = '';

  headings.forEach((heading) => {
    const label = getHeadingText(heading);
    if (!label) return;

    const depthLevel = Number(heading.tagName[1]);
    if (depthLevel === 2) currentH2Id = heading.id;
    if (depthLevel === 3 && !currentH2Id) return;

    const depth = depthLevel - minDepth;
    const item = document.createElement('li');
    item.className = `toc-item toc-depth-${Math.max(0, depth)}`;

    const link = document.createElement('a');
    link.href = `#${heading.id}`;
    link.textContent = label;
    link.dataset.tocLink = '1';

    item.appendChild(link);
    tocList.appendChild(item);
    const parentH2Id = depthLevel === 2 ? heading.id : currentH2Id;
    if (depthLevel === 3) item.hidden = true;
    tocEntries.push({
      id: heading.id,
      depth: depthLevel,
      parentH2Id,
      item,
      link,
    });
  });

  if (!tocList.children.length) {
    clearToc();
    return;
  }

  tocSection.hidden = false;

  const links = Array.from(tocList.querySelectorAll('a[data-toc-link]')) as HTMLAnchorElement[];
  const tocEntryMap = new Map(tocEntries.map((entry) => [entry.id, entry]));

  const getScrollOffset = () => {
    const topbar = document.querySelector('.topbar') as HTMLElement | null;
    const topbarHeight = topbar ? Math.ceil(topbar.getBoundingClientRect().height) : 0;
    return Math.max(72, topbarHeight + 14);
  };

  let lastActiveId = '';
  const getLinkId = (link: HTMLAnchorElement) => decodeURIComponent(link.hash.replace(/^#/, ''));

  const getExpandedH2Id = (activeId: string) => {
    if (!activeId) return '';
    const active = tocEntryMap.get(activeId);
    if (!active) return '';
    return active.depth === 2 ? active.id : active.parentH2Id;
  };

  const syncVisibleSubItems = (expandedH2Id: string) => {
    tocEntries.forEach((entry) => {
      if (entry.depth !== 3) return;
      entry.item.hidden = !(expandedH2Id && entry.parentH2Id === expandedH2Id);
    });
  };

  const setActive = (id: string, autoReveal = false) => {
    if (id === lastActiveId) return;
    lastActiveId = id;
    const expandedH2Id = getExpandedH2Id(id);
    syncVisibleSubItems(expandedH2Id);
    links.forEach((link) => link.classList.toggle('active', getLinkId(link) === id));
    if (!autoReveal || !id) return;
    const activeLink = links.find((link) => getLinkId(link) === id);
    activeLink?.scrollIntoView({ block: 'nearest' });
  };

  links.forEach((link) => {
    link.addEventListener('click', (event) => {
      const rawId = link.hash.replace(/^#/, '');
      const id = decodeURIComponent(rawId);
      const target = document.getElementById(id);
      if (!target) return;
      event.preventDefault();
      const top = Math.max(0, window.scrollY + target.getBoundingClientRect().top - getScrollOffset());
      window.scrollTo({ top, behavior: 'smooth' });
      history.replaceState(null, '', `#${encodeURIComponent(id)}`);
      setActive(id, true);
    });
  });

  const updateActive = () => {
    if (!headings.length) return;
    const doc = document.documentElement;
    const scrollY = window.scrollY;
    const viewportHeight = window.innerHeight;
    const scrollBottom = scrollY + viewportHeight;
    const docHeight = Math.max(doc.scrollHeight, document.body.scrollHeight);

    const baseOffset = getScrollOffset();
    const topMarker = scrollY + baseOffset;
    const bottomMarker = scrollBottom - 24;
    const remaining = Math.max(0, docHeight - scrollBottom);
    const nearBottomRange = Math.max(120, Math.floor(viewportHeight * 0.2));
    const nearBottomProgress = remaining >= nearBottomRange ? 0 : 1 - remaining / nearBottomRange;
    const activationY =
      topMarker + (bottomMarker - topMarker) * Math.min(1, Math.max(0, nearBottomProgress));

    let activeId = '';
    for (const heading of headings) {
      const top = scrollY + heading.getBoundingClientRect().top;
      if (top <= activationY) activeId = heading.id;
      else break;
    }
    setActive(activeId, true);
  };

  if (typeof win.__blogTocCleanup === 'function') {
    win.__blogTocCleanup();
    win.__blogTocCleanup = null;
  }

  let ticking = false;
  const onViewportChange = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      updateActive();
      ticking = false;
    });
  };

  window.addEventListener('scroll', onViewportChange, { passive: true });
  window.addEventListener('resize', onViewportChange);
  win.__blogTocCleanup = () => {
    window.removeEventListener('scroll', onViewportChange);
    window.removeEventListener('resize', onViewportChange);
  };

  updateActive();
};
