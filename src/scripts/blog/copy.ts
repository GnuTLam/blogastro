export const decodeHtmlEntities = (value: string) => {
  if (!value || !value.includes('&')) return value;
  const textarea = document.createElement('textarea');
  textarea.innerHTML = value;
  return textarea.value;
};

export const bindIconCopyButton = (
  btn: HTMLButtonElement,
  getText?: () => string,
  label = 'Copy code'
) => {
  const makeIcon = (state: 'idle' | 'copied') => {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');

    if (state === 'copied') {
      const path = document.createElementNS(ns, 'path');
      path.setAttribute('d', 'M20 6 9 17l-5-5');
      svg.appendChild(path);
    } else {
      const rect = document.createElementNS(ns, 'rect');
      rect.setAttribute('x', '9');
      rect.setAttribute('y', '9');
      rect.setAttribute('width', '13');
      rect.setAttribute('height', '13');
      rect.setAttribute('rx', '2');
      rect.setAttribute('ry', '2');
      const path = document.createElementNS(ns, 'path');
      path.setAttribute('d', 'M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1');
      svg.append(rect, path);
    }
    return svg;
  };

  const setState = (state: 'idle' | 'copied') => {
    btn.replaceChildren();
    if (state === 'copied') {
      btn.classList.add('is-copied');
      btn.setAttribute('aria-label', 'Copied');
      btn.title = 'Copied';
    } else {
      btn.classList.remove('is-copied');
      btn.setAttribute('aria-label', label);
      btn.title = label;
    }
    btn.appendChild(makeIcon(state));
  };

  btn.classList.add('code-copy-btn', 'copy-icon-btn');
  if (btn.dataset.iconBound === '1') {
    setState(btn.classList.contains('is-copied') ? 'copied' : 'idle');
    return;
  }
  btn.dataset.iconBound = '1';
  setState('idle');

  btn.addEventListener(
    'click',
    async (event) => {
      event.preventDefault();
      event.stopImmediatePropagation();
      const text = (getText?.() ?? '').trimEnd();
      if (!text) return;
      try {
        await navigator.clipboard.writeText(text);
        setState('copied');
        window.setTimeout(() => {
          setState('idle');
        }, 1200);
      } catch (err) {
        console.error('Copy failed', err);
        setState('idle');
      }
    },
    true
  );
};
