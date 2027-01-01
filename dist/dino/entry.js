// Keep the 3D runtime and its CSS out of practice and the other games.
export function enterMuseum({ app, params, go, sync, chime }) {
  const host = document.createElement('section');
  host.setAttribute('aria-label', '恐龙考古馆');
  host.dataset.museum = '';
  app.replaceChildren(host);
  const root = host.attachShadow({ mode: 'open' });
  const controller = new AbortController();
  const { signal } = controller;
  const styles = document.createElement('link');
  styles.rel = 'stylesheet';
  styles.href = new URL('./museum.css', import.meta.url).href;
  const ready = new Promise((resolve, reject) => {
    styles.onload = resolve;
    styles.onerror = reject;
  });
  root.innerHTML = '<p role="status">正在布置恐龙展台…</p>';
  root.prepend(styles);
  Promise.all([ready, import('./museum.js')])
    .then(([, module]) => {
      if (!signal.aborted) module.mount({ root, params, go, sync, signal, chime });
    })
    .catch((error) => {
      if (signal.aborted) return;
      console.error(error);
      root.innerHTML =
        '<p role="alert">暂时无法打开考古馆，请检查网络和存档后重试。</p><button>重新加载</button>';
      root.querySelector('button').onclick = () => go('museum', params);
    });
  return () => controller.abort();
}
