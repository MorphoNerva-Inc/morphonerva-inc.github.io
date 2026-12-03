// The articles and their fragment targets are present in the static HTML.
(function () {
  const articles = [...document.querySelectorAll('#docs-body article')];
  if (!articles.length) return;
  const index = document.getElementById('docs-index');
  const copyArticle = document.getElementById('copy-md');
  let active;

  function selectArticle() {
    const target = document.getElementById(location.hash.slice(1));
    active = target?.closest('#docs-body article') || articles[0];
    for (const article of articles) article.hidden = article !== active;
    for (const link of index.querySelectorAll('[data-doc]')) {
      if (link.dataset.doc === active.id) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
  }

  async function copy(text, button) {
    const label = button.textContent;
    try {
      await navigator.clipboard.writeText(text);
      button.textContent = 'Copied';
    } catch {
      button.textContent = 'Copy failed';
    }
    setTimeout(() => { button.textContent = label; }, 1400);
  }

  for (const button of document.querySelectorAll('.code-copy')) {
    button.hidden = false;
    button.addEventListener('click', () => copy(button.parentElement.querySelector('code').textContent, button));
  }
  copyArticle.hidden = false;
  copyArticle.addEventListener('click', () => copy(active.dataset.source, copyArticle));
  selectArticle();
  window.addEventListener('hashchange', selectArticle);
})();
