// Docs preview: renders docs/pages/<name>.md client-side, with "Copy as Markdown" and
// per-code-block copy buttons. Small, dependency-free Markdown subset: headings, paragraphs,
// lists, fenced code, inline code, bold, italic, links. All text is HTML-escaped first.
(function() {
  const body = document.getElementById('docs-body');
  const copyMd = document.getElementById('copy-md');
  if (!body) return;
  let source = '';

  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  function inline(s) {
    return esc(s)
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\*([^*]+)\*/g, '<em>$1</em>')
      .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, text, href) =>
        /^(https?:|\.\.?\/|#)/.test(href) ? `<a href="${href}">${text}</a>` : text);
  }
  function render(md) {
    const out = [];
    const lines = md.replace(/\r\n/g, '\n').split('\n');
    let i = 0;
    while (i < lines.length) {
      const line = lines[i];
      const fence = line.match(/^```\s*([\w-]*)\s*$/);
      if (fence) {
        const code = [];
        i++;
        while (i < lines.length && !/^```\s*$/.test(lines[i])) code.push(lines[i++]);
        i++;
        const lang = fence[1] ? `<span class="code-lang">${esc(fence[1])}</span>` : '';
        out.push(`<div class="code-block">${lang}<button type="button" class="code-copy">Copy</button><pre><code>${esc(code.join('\n'))}</code></pre></div>`);
        continue;
      }
      const h = line.match(/^(#{1,3})\s+(.*)$/);
      if (h) {
        const level = h[1].length;
        const id = h[2].toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
        out.push(`<h${level} id="${id}">${inline(h[2])}</h${level}>`); i++; continue;
      }
      if (/^\s*([-*]|\d+\.)\s+/.test(line)) {
        const ordered = /^\s*\d+\./.test(line);
        const items = [];
        while (i < lines.length && /^\s*([-*]|\d+\.)\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*([-*]|\d+\.)\s+/, ''));
        const tag = ordered ? 'ol' : 'ul';
        out.push(`<${tag}>${items.map((x) => `<li>${inline(x)}</li>`).join('')}</${tag}>`);
        continue;
      }
      if (!line.trim()) { i++; continue; }
      const para = [];
      while (i < lines.length && lines[i].trim() && !/^(#{1,3}\s|```|\s*([-*]|\d+\.)\s)/.test(lines[i])) para.push(lines[i++]);
      out.push(`<p>${inline(para.join(' '))}</p>`);
    }
    return out.join('\n');
  }

  async function copyText(text, btn) {
    try {
      await navigator.clipboard.writeText(text);
      const old = btn.textContent; btn.textContent = 'Copied'; setTimeout(() => { btn.textContent = old; }, 1400);
    } catch (e) {
      btn.textContent = 'Copy failed';
    }
  }

  async function load() {
    const name = (location.hash.replace('#', '') || 'welcome').replace(/[^a-z0-9-]/g, '');
    document.querySelectorAll('#docs-index a').forEach((a) => a.toggleAttribute('aria-current', a.dataset.doc === name));
    try {
      const res = await fetch(`pages/${name}.md`, { cache: 'no-cache' });
      if (!res.ok) throw new Error(res.status);
      source = await res.text();
      body.innerHTML = render(source);
      body.querySelectorAll('.code-copy').forEach((b) =>
        b.addEventListener('click', () => copyText(b.parentElement.querySelector('code').textContent, b)));
    } catch (e) {
      source = '';
      body.innerHTML = '<p>That page does not exist yet. <a href="#welcome">Back to the docs home</a>.</p>';
    }
  }
  if (copyMd) copyMd.addEventListener('click', () => copyText(source, copyMd));
  window.addEventListener('hashchange', load);
  load();
})();
