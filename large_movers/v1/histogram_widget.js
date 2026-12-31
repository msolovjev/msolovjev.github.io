// Reusable diverging-histogram widget -- used standalone on pct5.html /
// pct20.html and embedded twice (5-day + 20-day) on the Overview page.
// Needs sector_theme_filter.js loaded first.
//
// Sector/Theme filtering: pass either `sectorSelId`/`themeSelId` (the widget
// creates its own dropdown-based createSectorThemeFilter -- standalone page
// use) or a pre-built `stFilter` object with a matches(row) method (Overview
// page use, where one shared button/dropdown control drives all three
// widgets at once -- see createSectorThemeControl).
function createHistogramWidget(opts){
  const DATA = opts.data; // already sorted by |value| descending
  const chart = document.getElementById(opts.chartId);
  const tip = document.getElementById(opts.tipId);
  const tipVal = document.getElementById(opts.tipValId);
  const tipMeta = document.getElementById(opts.tipMetaId);
  const topN = document.getElementById(opts.topNId);
  const rowCount = document.getElementById(opts.rowCountId);
  const stFilter = opts.stFilter || createSectorThemeFilter(DATA, opts.sectorSelId, opts.themeSelId);
  const sectorColors = opts.sectorColors || {};
  // "DV and RVOL filter" checkbox (optional): hides rows the publisher marked thin (the day's dollar
  // volume at or below the market-cap tier's floor, RVOL <= 1 from 100B up; last_day_movers.py LIQUID_*).
  const liquidOnly = opts.liquidId ? document.getElementById(opts.liquidId) : null;
  // "Show ETFs" checkbox (optional, on by default): unticked, rows the publisher marked etf are hidden.
  const showEtf = opts.etfId ? document.getElementById(opts.etfId) : null;

  // RS Rating column (optional, 20-day charts): the published 'rs_rating', 1-99 against all stocks (an ETF: the place
  // it would take among them); symbols with less than a year of bars have none.
  const showRs = !!opts.showRs;
  const RS_TITLE = "RS Rating: 12-month price performance, the newest quarter counted double, ranked against " +
    "all US stocks. 99 = strongest, 1 = weakest. ETFs: their place among the stocks. None when listed less than a year";

  // Color already carries the sign, so the "+" is dropped when showPlus is
  // false (Overview page) -- a plain space keeps the digits aligned in the
  // monospace value column instead of "−" hanging one column further right.
  const showPlus = opts.showPlus !== false;
  const fmtPct = v => (v >= 0 ? (showPlus ? "+" : " ") : "−") + Math.abs(v).toFixed(2) + "%";
  function fmtCap(v){
    if (v == null || isNaN(v)) return "n/a mkt cap";
    const a = Math.abs(v);
    if (a >= 1e12) return (v/1e12).toFixed(2) + "T mkt cap";
    if (a >= 1e9)  return (v/1e9).toFixed(2) + "B mkt cap";
    if (a >= 1e6)  return (v/1e6).toFixed(2) + "M mkt cap";
    if (a >= 1e3)  return (v/1e3).toFixed(2) + "K mkt cap";
    return v.toFixed(0) + " mkt cap";
  }

  // Ticker tooltip line: the day's dollar volume and RVOL (published 'dv' / 'rvol').
  function fmtDvRvol(d){
    const dv = d.dv == null || isNaN(d.dv) ? "n/a"
      : d.dv >= 1e9 ? (d.dv/1e9).toFixed(2) + "B" : d.dv >= 1e6 ? (d.dv/1e6).toFixed(1) + "M" : (d.dv/1e3).toFixed(0) + "K";
    const rv = d.rvol == null || isNaN(d.rvol) ? "n/a" : d.rvol.toFixed(2);
    return "DV " + dv + " · RVOL " + rv;
  }

  function showTip(el, d){
    const r = el.getBoundingClientRect();
    tip.style.left = (r.left + r.width / 2) + "px";
    tip.style.top = r.top + "px";
    tipVal.textContent = fmtPct(d.value);
    tipMeta.textContent = d.symbol + " — " + fmtCap(d.marketCap) + "\n" + fmtDvRvol(d);
    tip.classList.add("show");
  }
  function hideTip(){ tip.classList.remove("show"); }

  function render(){
    const hideThin = liquidOnly && liquidOnly.checked;
    const hideEtf = showEtf && !showEtf.checked;
    const filtered = DATA.filter(d => !(hideThin && d.thin) && !(hideEtf && d.etf) && stFilter.matches(d));
    const n = topN.value === "all" ? filtered.length : parseInt(topN.value, 10);
    const shown = filtered.slice(0, n).sort((a, b) => b.value - a.value);
    const maxAbs = Math.max(...shown.map(d => Math.abs(d.value))) * 1.08;

    chart.innerHTML = "";
    chart.classList.toggle("has-rs", showRs);
    if (showRs){
      const head = document.createElement("div");
      head.className = "rs-row rs-colhead";
      head.innerHTML = `<div>Symbol</div><div class="rs-rating" title="${RS_TITLE}">RS</div><div class="rs-colhead-val">% change</div>`;
      chart.appendChild(head);
    }
    shown.forEach(d => {
      const pct = (Math.abs(d.value) / maxAbs * 100).toFixed(2);
      const isPos = d.value >= 0;

      const row = document.createElement("div");
      row.className = "rs-row";
      row.setAttribute("role", "listitem");
      row.tabIndex = 0;

      const label = document.createElement("div");
      label.className = "rs-label";
      const symEl = document.createElement("span");
      symEl.className = "rs-theme";
      symEl.innerHTML = `<span class="sym-text">${d.symbol}</span>` + etfTagHTML(d) + sectorDotsHTML(d.themes, sectorColors);
      label.append(symEl);

      const track = document.createElement("div");
      track.className = "rs-track";
      const negHalf = document.createElement("div");
      negHalf.className = "rs-half neg";
      const posHalf = document.createElement("div");
      posHalf.className = "rs-half pos";

      const bar = document.createElement("div");
      bar.className = "rs-bar";
      bar.style.width = pct + "%";
      const val = document.createElement("span");
      val.className = "rs-value";
      val.textContent = fmtPct(d.value);

      if (isPos){
        posHalf.append(bar, val);
      } else {
        negHalf.append(val, bar);
      }
      track.append(negHalf, posHalf);
      row.append(label);
      if (showRs){
        const rs = document.createElement("div");
        rs.className = "rs-rating";
        rs.textContent = d.rs_rating == null ? "–" : d.rs_rating;
        row.append(rs);
      }
      row.append(track);
      chart.appendChild(row);

      const onEnter = () => { row.classList.add("is-active"); showTip(bar, d); };
      const onLeave = () => { row.classList.remove("is-active"); hideTip(); };
      row.addEventListener("pointerenter", onEnter);
      row.addEventListener("pointerleave", onLeave);
      row.addEventListener("focus", onEnter);
      row.addEventListener("blur", onLeave);
    });

    rowCount.textContent = shown.length + " / " + filtered.length + " shown";
  }

  topN.addEventListener("change", render);
  if (liquidOnly) liquidOnly.addEventListener("change", render);
  if (showEtf) showEtf.addEventListener("change", render);
  if (opts.stFilter){
    opts.stFilter.onChange(render);
  } else {
    document.getElementById(opts.sectorSelId).addEventListener("change", render);
    document.getElementById(opts.themeSelId).addEventListener("change", render);
  }
  render();

  return { render };
}
