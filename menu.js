/* Shared header menu (every page except /new-year, which has the same behaviour built in).
   - keeps aria-expanded on the menu button in step with the panel, whatever opens or closes it
   - on small screens the panel sits right after the button, so Tab goes straight into it
   - Esc closes it and puts focus back on the button; tabbing out of it closes it too
   The button's inline onclick is only a fallback until this file has loaded. */
(function () {
  var burger = document.querySelector('body > nav .burger'), links = document.getElementById('links');
  if (!burger || !links || burger.id === 'burger') return;
  var actions = burger.parentNode, small = matchMedia('(max-width:960px)'); // same width as the header CSS
  function isOpen() { return links.classList.contains('open'); }
  function menu(open, refocus) {
    links.classList.toggle('open', open);
    if (refocus) burger.focus();
  }
  function sync() { burger.setAttribute('aria-expanded', isOpen() ? 'true' : 'false'); }
  function place() { if (small.matches) actions.after(links); else { menu(false); actions.before(links); } }
  burger.setAttribute('aria-controls', 'links');
  burger.onclick = function () { menu(!isOpen()); };
  new MutationObserver(sync).observe(links, { attributes: true, attributeFilter: ['class'] });
  links.addEventListener('focusout', function (e) {
    if (e.relatedTarget && e.relatedTarget !== burger && !links.contains(e.relatedTarget)) menu(false);
  });
  // defaultPrevented: the holiday pop-up was on top and has used this Esc to close itself
  addEventListener('keydown', function (e) { if (e.key === 'Escape' && isOpen() && !e.defaultPrevented) menu(false, true); });
  place(); sync();
  if (small.addEventListener) small.addEventListener('change', place);
})();
