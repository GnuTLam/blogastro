export const bindOnce = <T extends HTMLElement>(
  el: T | null,
  key: string,
  fn: (el: T) => void
) => {
  if (!el) return;
  if (el.dataset[key]) return;
  el.dataset[key] = '1';
  fn(el);
};
