// Reusable xATR table widget -- Symbol / Mkt Cap / xATR only, no signal
// checkbox. Same shape as table1_widget.js (mkt-cap range + Sector/Theme +
// sortable columns) but with a "Min xATR" filter instead of "Both signals
// only" / "Min RVOL". Needs sector_theme_filter.js loaded first.
//
// Sector/Theme filtering: pass either `sectorSelId`/`themeSelId` (the widget
// creates its own dropdown-based createSectorThemeFilter -- standalone page
// use) or a pre-built `stFilter` object with a matches(row) method (Overview
// page use, where one shared button/dropdown control drives every widget at
// once -- see createSectorThemeControl).
function createXatrWidget(opts){
  const ROWS = opts.rows;
  const tableId = opts.tableId;
  const tbody = document.getElementById(opts.tbodyId);
  const capMin = document.getElementById(opts.capMinId);
  const capMax = document.getElementById(opts.capMaxId);
  const minXatr = document.getElementById(opts.minXatrId);
  const rowCount = document.getElementById(opts.rowCountId);
  const headers = document.querySelectorAll("#" + tableId + " th.sortable");
  const stFilter = opts.stFilter || createSectorThemeFilter(ROWS, opts.sectorSelId, opts.themeSelId);
  const sectorColors = opts.sectorColors || {};
  // "DV and RVOL filter" checkbox (optional): hides rows the publisher marked thin (the day's dollar
  // volume at or below the market-cap tier's floor, RVOL <= 1 from 100B up; last_day_movers.py LIQUID_*).
  const liquidOnly = opts.liquidId ? document.getElementById(opts.liquidId) : null;
  // "Show ETFs" checkbox (optional, on by default): unticked, rows the publisher marked etf are hidden.
  const showEtf = opts.etfId ? document.getElementById(opts.etfId) : null;

  function fmtCap(v){
    if (v == null || isNaN(v)) return "—";
    const a = Math.abs(v);
    if (a >= 1e12) return (v/1e12).toFixed(2) + "T";
    if (a >= 1e9)  return (v/1e9).toFixed(2) + "B";
    if (a >= 1e6)  return (v/1e6).toFixed(2) + "M";
    if (a >= 1e3)  return (v/1e3).toFixed(2) + "K";
    return v.toFixed(0);
  }

  // Ticker tooltip line: the day's dollar volume and RVOL (published 'dv' / 'rvol').
  function fmtDvRvol(d){
    const dv = d.dv == null || isNaN(d.dv) ? "n/a"
      : d.dv >= 1e9 ? (d.dv/1e9).toFixed(2) + "B" : d.dv >= 1e6 ? (d.dv/1e6).toFixed(1) + "M" : (d.dv/1e3).toFixed(0) + "K";
    const rv = d.rvol == null || isNaN(d.rvol) ? "n/a" : d.rvol.toFixed(2);
    return "DV " + dv + " · RVOL " + rv;
  }

  function parseCap(s){
    s = (s || "").trim().toUpperCase();
    if (!s) return null;
    const m = s.match(/^([\d.]+)\s*([KMBT])?$/);
    if (!m) return null;
    const n = parseFloat(m[1]);
    if (isNaN(n)) return null;
    const mult = { K: 1e3, M: 1e6, B: 1e9, T: 1e12 }[m[2]] || 1;
    return n * mult;
  }

  const sortValue = {
    symbol: r => r.symbol,
    marketCap: r => r.marketCap,
    xatr: r => r.xatr,
  };
  let sortKey = "xatr";
  let sortDir = -1; // -1 desc, 1 asc

  function compareRows(a, b){
    const va = sortValue[sortKey](a);
    const vb = sortValue[sortKey](b);
    if (va == null && vb == null) return 0;
    if (va == null) return 1; // nulls last regardless of direction
    if (vb == null) return -1;
    if (typeof va === "string") return sortDir * va.localeCompare(vb);
    return sortDir * (va - vb);
  }

  function updateHeaderArrows(){
    headers.forEach(th => {
      const arrow = th.querySelector(".sort-arrow");
      if (th.dataset.key === sortKey){
        arrow.textContent = sortDir === 1 ? " ▲" : " ▼";
      } else {
        arrow.textContent = "";
      }
    });
  }

  headers.forEach(th => {
    th.addEventListener("click", () => {
      const key = th.dataset.key;
      if (sortKey === key){
        sortDir = -sortDir;
      } else {
        sortKey = key;
        sortDir = 1;
      }
      render();
    });
  });

  function render(){
    const min = parseCap(capMin.value);
    const max = parseCap(capMax.value);
    const minXatrVal = minXatr.value.trim() === "" ? null : parseFloat(minXatr.value);

    const hideThin = liquidOnly && liquidOnly.checked;
    const hideEtf = showEtf && !showEtf.checked;
    const filtered = ROWS.filter(r => {
      if (hideThin && r.thin) return false;
      if (hideEtf && r.etf) return false;
      if (min != null && (r.marketCap == null || r.marketCap < min)) return false;
      if (max != null && (r.marketCap == null || r.marketCap > max)) return false;
      if (minXatrVal != null && !isNaN(minXatrVal) && (r.xatr == null || r.xatr <= minXatrVal)) return false;
      if (!stFilter.matches(r)) return false;
      return true;
    }).sort(compareRows);

    updateHeaderArrows();

    tbody.innerHTML = "";
    for (const r of filtered){
      const tr = document.createElement("tr");

      const tdSym = document.createElement("td");
      tdSym.className = "sym";
      tdSym.innerHTML = r.symbol + etfTagHTML(r) + sectorDotsHTML(r.themes, sectorColors);
      tdSym.title = r.symbol + " — " + fmtDvRvol(r);

      const tdCap = document.createElement("td");
      tdCap.className = "num n";
      tdCap.textContent = fmtCap(r.marketCap);

      const tdXatr = document.createElement("td");
      tdXatr.className = "num n";
      tdXatr.textContent = r.xatr != null ? r.xatr.toFixed(2) : "—";

      tr.append(tdSym, tdCap, tdXatr);
      tbody.appendChild(tr);
    }

    rowCount.textContent = filtered.length + " / " + ROWS.length + " shown";
  }

  capMin.addEventListener("input", render);
  capMax.addEventListener("input", render);
  minXatr.addEventListener("input", render);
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
