/* v0.7: round flag images instead of emoji flags (emoji flags don't show on Windows).
   Watches the page and swaps every flag emoji in text for flags/<iso2>.svg (flag-icons, MIT).
   Text inside <option> and <title> stays as it is (an image can't go there). */
(() => {
  const RE = /([\u{1F1E6}-\u{1F1FF}]{2})/u;
  const RE_G = /([\u{1F1E6}-\u{1F1FF}]{2})/gu;
  const iso = f => [...f].map(ch => String.fromCharCode(ch.codePointAt(0) - 0x1F1E6 + 97)).join("");
  const SKIP = new Set(["OPTION", "TITLE", "SCRIPT", "STYLE", "TEXTAREA", "INPUT", "SELECT"]);
  function swap(node) {
    const p = node.parentNode;
    if (!p || SKIP.has(p.nodeName) || p.closest?.("svg") || !RE.test(node.nodeValue)) return;
    const frag = document.createDocumentFragment();
    for (const part of node.nodeValue.split(RE_G)) {
      if (!part) continue;
      if (RE.test(part) && [...part].length === 2) {
        const img = document.createElement("img");
        img.className = "flag"; img.alt = ""; img.src = `flags/${iso(part)}.svg`;
        img.onerror = () => img.replaceWith(document.createTextNode(part));
        frag.appendChild(img);
      } else frag.appendChild(document.createTextNode(part));
    }
    p.replaceChild(frag, node);
  }
  function walk(root) {
    if (root.nodeType === 3) return swap(root);
    if (root.nodeType !== 1 || SKIP.has(root.nodeName)) return;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const list = []; while (w.nextNode()) list.push(w.currentNode);
    list.forEach(swap);
  }
  new MutationObserver(ms => { for (const m of ms) { m.addedNodes.forEach(walk); if (m.type === "characterData") swap(m.target); } })
    .observe(document.documentElement, { childList: true, subtree: true, characterData: true });
  document.addEventListener("DOMContentLoaded", () => walk(document.body));
})();
