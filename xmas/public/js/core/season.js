/* season.js: sets <html data-season> before the page paints. Classic script (not a module), inlined in <head> by the
   build, so the colours never flash. The build writes the mode and dates from xmas/data/site.json onto <html>:
     data-season-mode="auto|christmas|newyear|default"  data-season-dates="11-01,12-26,01-15"
   and a page-level season (data-season-page) always wins. "auto" switches at 00:00 India time (IST, UTC+5:30):
   christmas from 1 Nov, newyear from 26 Dec until the end of 15 Jan, default otherwise. */
(function (d) {
  var h = d.documentElement, page = h.getAttribute('data-season-page'), mode = h.getAttribute('data-season-mode') || 'auto';
  var s = page || mode;
  if (s === 'auto') {
    var p = (h.getAttribute('data-season-dates') || '11-01,12-26,01-15').split(',').map(function (x) {
      var a = x.split('-'); return +a[0] * 100 + +a[1];
    });
    var ist = new Date(Date.now() + 5.5 * 3600e3), md = (ist.getUTCMonth() + 1) * 100 + ist.getUTCDate();
    s = (md >= p[1] || md <= p[2]) ? 'newyear' : md >= p[0] ? 'christmas' : 'default';
  }
  try { var q = new URLSearchParams(location.search).get('season'); if (/^(christmas|newyear|default)$/.test(q)) s = q; } catch (e) {}
  h.setAttribute('data-season', s);
  h.classList.add('js');   // before the first paint: script-only layouts (the folded intro) never jump
})(document);
