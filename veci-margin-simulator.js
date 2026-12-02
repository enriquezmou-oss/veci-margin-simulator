(function () {
  var VERSION = "1.0.1";

  function fmt(n, d) {
    return n.toLocaleString("es-ES", {
      minimumFractionDigits: d != null ? d : 0,
      maximumFractionDigits: d != null ? d : 0
    });
  }

  /* SAP official logotype — blue rounded rect + white wordmark */
  var SAP_LOGO_SVG = '<svg width="64" height="32" viewBox="0 0 64 32" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="SAP">'
    + '<rect width="64" height="32" rx="5" fill="#005BD3"/>'
    + '<path d="M10.4 21.6c1.1.6 2.4.9 3.5.9 1.2 0 1.9-.4 1.9-1.1 0-.6-.4-1-1.7-1.5l-1-.4c-1.9-.7-2.9-1.8-2.9-3.4 0-2 1.6-3.3 4.1-3.3 1.2 0 2.4.3 3.3.7l-.7 2c-.9-.4-1.8-.6-2.6-.6-1 0-1.6.4-1.6 1 0 .6.5.9 1.6 1.3l1 .4c2 .7 3 1.8 3 3.5 0 2.1-1.6 3.5-4.4 3.5-1.4 0-2.8-.3-3.9-.9l1.4-2.1z" fill="white"/>'
    + '<path d="M21 13h4.5c3 0 4.7 1.4 4.7 3.9 0 2.6-1.8 4-4.9 4H23.5v3.7H21V13zm2.5 5.9h1.7c1.5 0 2.3-.6 2.3-1.9 0-1.2-.8-1.8-2.2-1.8h-1.8v3.7z" fill="white"/>'
    + '<path d="M35.5 13h2.8l4.3 11.6h-2.7l-.9-2.6H35l-.9 2.6h-2.6L35.5 13zm1.3 3.1l-1.2 3.6h2.5l-1.3-3.6z" fill="white"/>'
    + '</svg>';

  var template = document.createElement("template");
  template.innerHTML = `
    <style>
      :host { display:block; position:relative; font-family:'72','Segoe UI',Roboto,Helvetica,Arial,sans-serif; color:#1d2d3e; background:#f5f7fa; box-sizing:border-box; height:100%; overflow-y:auto; padding:16px; }
      * { box-sizing:border-box; }
      /* SAP Fiori Shell Bar */
      .sap-shell { background:#1b2a3b; color:#fff; border-radius:10px 10px 0 0; margin-bottom:0; }
      .sap-shell-top { display:flex; align-items:center; justify-content:space-between; padding:0 16px; height:44px; border-bottom:1px solid rgba(255,255,255,0.12); }
      .sap-shell-left { display:flex; align-items:center; gap:14px; }
      .sap-product-name { font-size:14px; font-weight:600; letter-spacing:0.01em; color:#fff; border-left:1px solid rgba(255,255,255,0.22); padding-left:14px; }
      .sap-product-name span { font-size:10.5px; font-weight:400; color:#8ba7c2; display:block; margin-top:1px; }
      .sap-shell-right { display:flex; gap:6px; align-items:center; }
      .sap-subbar { background:linear-gradient(90deg,#0a2e5c 0%,#006666 100%); padding:7px 16px; border-radius:0 0 10px 10px; margin-bottom:10px; display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:6px; }
      .sap-subbar-title { font-size:12px; color:#c8f0ee; font-weight:500; }
      .sap-version-badge { background:rgba(255,255,255,0.12); color:#c8f0ee; font-size:10px; font-weight:700; padding:2px 8px; border-radius:10px; border:1px solid rgba(255,255,255,0.18); }

      /* legacy alias kept for button styles */
      .header-bar { display:none; }
      .header-left { display:flex; align-items:center; gap:12px; }
      .header-title h2 { margin:0; font-size:16px; font-weight:700; }
      .header-title p  { margin:2px 0 0; font-size:11px; color:#c8f0ee; }
      .header-right { display:flex; gap:6px; align-items:center; flex-wrap:wrap; }
      .btn { border:none; border-radius:6px; padding:7px 12px; font-size:11px; font-weight:600; cursor:pointer; transition:all 0.15s; }
      .btn-reset { background:rgba(255,255,255,0.14); color:#fff; border:1px solid rgba(255,255,255,0.28); }
      .btn-sync  { background:#0070f2; color:#fff; }
      .btn-slot  { min-width:28px; height:28px; border-radius:5px; font-size:11px; font-weight:700; border:1px solid rgba(255,255,255,0.3); background:rgba(255,255,255,0.1); color:#fff; cursor:pointer; }
      .btn-slot.saved { background:#107e3e; border-color:#107e3e; }

      .params-bar { display:flex; gap:14px; align-items:center; flex-wrap:wrap; background:#fff; border:1px solid #d9e0e8; border-radius:8px; padding:9px 14px; margin-bottom:10px; font-size:12px; }
      .params-bar label { display:flex; align-items:center; gap:6px; font-weight:600; color:#3b4a5c; }
      .param-input { width:62px; padding:3px 7px; border:1px solid #b0bec5; border-radius:5px; font-weight:700; text-align:right; color:#0a2e5c; }

      .kpi-strip { display:grid; grid-template-columns:repeat(4,1fr); gap:10px; margin-bottom:10px; }
      .kpi-card { background:#fff; border:1px solid #d9e0e8; border-radius:8px; padding:11px 13px; border-top:3px solid #0070f2; }
      .kpi-card.teal { border-top-color:#008282; }
      .kpi-card.emerald { border-top-color:#107e3e; }
      .kpi-card.gold { border-top-color:#d98200; }
      .kpi-label { font-size:10.5px; text-transform:uppercase; color:#5b6b7c; font-weight:600; margin-bottom:3px; }
      .kpi-value { font-size:19px; font-weight:700; color:#0a2e5c; }
      .kpi-sub   { font-size:10.5px; color:#5b6b7c; margin-top:2px; }

      .chart-section { background:#fff; border:1px solid #d9e0e8; border-radius:8px; padding:12px 14px; margin-bottom:10px; }
      .chart-title { font-size:12px; font-weight:700; color:#0a2e5c; margin-bottom:8px; display:flex; justify-content:space-between; }

      .bu-grid { display:grid; grid-template-columns:repeat(2,1fr); gap:12px; margin-bottom:10px; }
      @media (max-width:850px) { .kpi-strip { grid-template-columns:repeat(2,1fr); } .bu-grid { grid-template-columns:1fr; } }
      .bu-card { background:#fff; border:1px solid #d9e0e8; border-radius:9px; padding:13px 14px; }
      .bu-head { display:flex; justify-content:space-between; align-items:center; margin-bottom:9px; border-bottom:1px solid #eef2f6; padding-bottom:7px; }
      .bu-title { font-size:13.5px; font-weight:700; color:#0a2e5c; }
      .bu-badge { background:#e8f2ff; color:#0070f2; font-size:10.5px; font-weight:700; padding:3px 8px; border-radius:12px; }
      .slider-row { margin-bottom:8px; }
      .slider-label { display:flex; justify-content:space-between; font-size:11.5px; margin-bottom:2px; }
      .slider-label strong { color:#0070f2; }
      input[type="range"] { width:100%; accent-color:#0070f2; cursor:pointer; }
      .bu-metrics { display:grid; grid-template-columns:repeat(3,1fr); gap:6px; background:#f8fafc; padding:7px; border-radius:6px; text-align:center; margin-top:6px; }
      .m-lbl { font-size:9.5px; color:#5b6b7c; text-transform:uppercase; }
      .m-val { font-size:12px; font-weight:700; color:#0a2e5c; }

      /* position:absolute (not fixed) so toast stays inside the widget in SAC iframes */
      .toast { position:absolute; bottom:16px; right:16px; background:#0a2e5c; color:#fff; padding:9px 15px; border-radius:6px; font-size:12px; opacity:0; transition:opacity 0.25s; pointer-events:none; z-index:999; }
      .toast.show { opacity:1; }
    </style>

    <div class="sap-shell">
      <div class="sap-shell-top">
        <div class="sap-shell-left">
          <span id="sapLogo"></span>
          <div class="sap-product-name">
            Simulador Comercial P&times;Q &amp; Margen
            <span>Analytics Cloud &mdash; VECI_FIN_PNL</span>
          </div>
        </div>
        <div class="sap-shell-right">
          <button class="btn-slot" id="btnSlotA" title="Guardar Escenario A">A</button>
          <button class="btn-slot" id="btnSlotB" title="Guardar Escenario B">B</button>
          <button class="btn btn-reset" id="btnReset">Restaurar Base</button>
          <button class="btn btn-sync" id="btnSync">Sincronizar VECI_FIN_PNL</button>
        </div>
      </div>
      <div class="sap-subbar">
        <span class="sap-subbar-title">Elasticidad Volumen &middot; Tarifa Media &middot; Mix Digital &middot; Proveedores &mdash; Viajes El Corte Ingl&#233;s</span>
        <span class="sap-version-badge">v1.0.0</span>

    <div class="header-bar">
      <div class="header-left">
        <span></span>
        <div class="header-title">
          <h2></h2>
          <p></p>
        </div>
      </div>
      <div class="header-right"></div>
    </div>

    <div class="params-bar">
      <label>Inflaci&#243;n Proveedores (COGS):
        <input type="number" id="cogsInflationInput" class="param-input" value="0" min="-15" max="30" step="0.5"/>%
      </label>
      <label>Traspaso a Tarifa (Pass-Through):
        <input type="number" id="passThroughInput" class="param-input" value="50" min="0" max="100" step="5"/>%
      </label>
      <label>Comisi&#243;n Variable Ventas:
        <input type="number" id="commRateInput" class="param-input" value="3.5" min="0" max="15" step="0.5"/>%
      </label>
    </div>

    <div class="kpi-strip">
      <div class="kpi-card">
        <div class="kpi-label">TTV Bruto Anual</div>
        <div class="kpi-value" id="kpiTtv">0 k&#8364;</div>
        <div class="kpi-sub" id="kpiTtvDelta">Base: 285.000 k&#8364;</div>
      </div>
      <div class="kpi-card teal">
        <div class="kpi-label">Venta Neta (Comisi&#243;n Bruta)</div>
        <div class="kpi-value" id="kpiNetSales">0 k&#8364;</div>
        <div class="kpi-sub" id="kpiTakeRate">Take-Rate Bruto: 0,0%</div>
      </div>
      <div class="kpi-card emerald">
        <div class="kpi-label">Margen Contribuci&#243;n I (MC I)</div>
        <div class="kpi-value" id="kpiMc1">0 k&#8364;</div>
        <div class="kpi-sub" id="kpiMc1Pct">% Margen Neto / TTV: 0,0%</div>
      </div>
      <div class="kpi-card gold">
        <div class="kpi-label">Pasajeros / Reservas Totales</div>
        <div class="kpi-value" id="kpiPax">0 k</div>
        <div class="kpi-sub" id="kpiAspAvg">Tarifa Media Ponderada: 0 &#8364;</div>
      </div>
    </div>

    <div class="chart-section">
      <div class="chart-title">
        <span>Cascada de Rentabilidad Comercial (Waterfall TTV &rarr; MC I en k&#8364;)</span>
        <span style="font-size:10.5px;color:#5b6b7c;" id="wfCompareLabel"></span>
      </div>
      <svg id="waterfallChart" viewBox="0 0 700 205" preserveAspectRatio="xMidYMid meet" style="width:100%;height:auto;display:block;"></svg>
    </div>

    <div class="bu-grid" id="buGrid"></div>
    <div class="toast" id="toastMsg"></div>
  `;

  var DEFAULT_BUS = [
    { id:"BU1", name:"Vacacional &amp; Red Oficinas",     paxK:140, maxPaxK:250, asp:950, maxAsp:1600, digitalShare:25, baseMarginPhysical:0.155, baseMarginDigital:0.105 },
    { id:"BU2", name:"Viajes Corporativos (Empresas)",    paxK:180, maxPaxK:300, asp:420, maxAsp:800,  digitalShare:65, baseMarginPhysical:0.115, baseMarginDigital:0.085 },
    { id:"BU3", name:"Tour Operadores",                   paxK:65,  maxPaxK:140, asp:780, maxAsp:1400, digitalShare:45, baseMarginPhysical:0.165, baseMarginDigital:0.120 },
    { id:"BU4", name:"Banco de Camas (XML/B2B)",          paxK:110, maxPaxK:220, asp:240, maxAsp:500,  digitalShare:92, baseMarginPhysical:0.100, baseMarginDigital:0.075 }
  ];

  class VeciMarginSimulator extends HTMLElement {
    constructor() {
      super();
      this._shadowRoot = this.attachShadow({ mode:"open" });
      this._shadowRoot.appendChild(template.content.cloneNode(true));
      this._props = { cogsInflation:0, passThrough:0.5, commRate:0.035 };
      this._bus = JSON.parse(JSON.stringify(DEFAULT_BUS));
      this._scenarios = [null, null];
      this._lastChangedBu = "BU1";
      this._shadowRoot.getElementById("sapLogo").innerHTML = SAP_LOGO_SVG;
      /* drive version badge from VERSION constant — update only VERSION to bump everywhere */
      this._shadowRoot.querySelector(".sap-version-badge").textContent = "v" + VERSION;
      this._bindEvents();
      this._render();
    }

    onCustomWidgetBeforeUpdate(c) { this._props = Object.assign({}, this._props, c); }
    onCustomWidgetAfterUpdate() { this._recalculate(); }

    _bindEvents() {
      var self = this;
      var $ = function(id){ return self._shadowRoot.getElementById(id); };
      $("cogsInflationInput").addEventListener("input", function(e){ self._props.cogsInflation = (Number(e.target.value)||0)/100; self._recalculate(); });
      $("passThroughInput").addEventListener("input",   function(e){ self._props.passThrough = (Number(e.target.value)||0)/100; self._recalculate(); });
      $("commRateInput").addEventListener("input",      function(e){ self._props.commRate = (Number(e.target.value)||0)/100; self._recalculate(); });

      $("btnReset").addEventListener("click", function(){
        self._bus = JSON.parse(JSON.stringify(DEFAULT_BUS));
        self._render();
        self._showToast("Escenario comercial restaurado a Budget Base");
        self._dispatch("onChange");
      });
      $("btnSync").addEventListener("click", function(){
        self._showToast("Sincronizando PxQ y Margen Neto con VECI_FIN_PNL...");
        self._dispatch("onSyncToSac");
      });
      $("btnSlotA").addEventListener("click", function(){ self._saveSlot(0, "A"); });
      $("btnSlotB").addEventListener("click", function(){ self._saveSlot(1, "B"); });
    }

    _saveSlot(idx, name) {
      this._scenarios[idx] = this._calcTotals();
      var btn = this._shadowRoot.getElementById("btnSlot"+name);
      btn.classList.add("saved");
      btn.textContent = "✓" + name;
      this._recalculate();
      this._showToast("Escenario " + name + " guardado para comparativa");
    }

    _render() {
      var self = this;
      var grid = this._shadowRoot.getElementById("buGrid");
      grid.innerHTML = "";
      this._bus.forEach(function(b, idx){
        var card = document.createElement("div");
        card.className = "bu-card";
        card.innerHTML = '<div class="bu-head"><span class="bu-title">' + b.name + '</span><span class="bu-badge">' + b.id + '</span></div>'
          + '<div class="slider-row"><div class="slider-label"><span>Volumen Pasajeros / Reservas:</span><strong id="lblPax_'+idx+'">'+fmt(b.paxK)+'k pax</strong></div>'
          + '<input type="range" min="10" max="'+b.maxPaxK+'" step="5" value="'+b.paxK+'" data-idx="'+idx+'" data-type="pax"/></div>'
          + '<div class="slider-row"><div class="slider-label"><span>Tarifa Media Base (ASP):</span><strong id="lblAsp_'+idx+'">'+fmt(b.asp)+' €</strong></div>'
          + '<input type="range" min="100" max="'+b.maxAsp+'" step="10" value="'+b.asp+'" data-idx="'+idx+'" data-type="asp"/></div>'
          + '<div class="slider-row"><div class="slider-label"><span>Mix Canal Digital (Web/App/XML):</span><strong id="lblDig_'+idx+'">'+b.digitalShare+'% Digital</strong></div>'
          + '<input type="range" min="0" max="100" step="5" value="'+b.digitalShare+'" data-idx="'+idx+'" data-type="dig"/></div>'
          + '<div class="bu-metrics">'
          + '<div><div class="m-lbl">TTV Bruto</div><div class="m-val" id="mTtv_'+idx+'">0 k€</div></div>'
          + '<div><div class="m-lbl">Margen MC I</div><div class="m-val" id="mMc_'+idx+'">0 k€</div></div>'
          + '<div><div class="m-lbl">% Margen/TTV</div><div class="m-val" id="mPct_'+idx+'">0,0%</div></div>'
          + '</div>';
        grid.appendChild(card);
      });

      grid.querySelectorAll('input[type="range"]').forEach(function(sl){
        sl.addEventListener("input", function(e){
          var idx = Number(e.target.dataset.idx), t = e.target.dataset.type, val = Number(e.target.value);
          if (t === "pax") { self._bus[idx].paxK = val; self._shadowRoot.getElementById("lblPax_"+idx).textContent = fmt(val)+"k pax"; }
          if (t === "asp") { self._bus[idx].asp = val;  self._shadowRoot.getElementById("lblAsp_"+idx).textContent = fmt(val)+" €"; }
          if (t === "dig") { self._bus[idx].digitalShare = val; self._shadowRoot.getElementById("lblDig_"+idx).textContent = val+"% Digital"; }
          self._lastChangedBu = self._bus[idx].id;
          self._recalculate();
        });
        sl.addEventListener("change", function(){ self._dispatch("onChange"); });
      });
      this._recalculate();
    }

    _calcTotals() {
      var self = this;
      var totTtv = 0, totCogs = 0, totNetSales = 0, totComm = 0, totMc1 = 0, totPax = 0;
      var perBu = [];
      this._bus.forEach(function(b){
        var digRatio = b.digitalShare / 100;
        var baseTakeRate = b.baseMarginPhysical * (1 - digRatio) + b.baseMarginDigital * digRatio;
        var effectiveAsp = b.asp * (1 + self._props.cogsInflation * self._props.passThrough);
        var ttv = b.paxK * effectiveAsp;
        var baseCogsRate = 1 - baseTakeRate;
        var cogs = b.paxK * b.asp * baseCogsRate * (1 + self._props.cogsInflation);
        var netSales = ttv - cogs;
        var comm = ttv * self._props.commRate;
        var mc1 = netSales - comm;
        totTtv += ttv; totCogs += cogs; totNetSales += netSales; totComm += comm; totMc1 += mc1; totPax += b.paxK;
        perBu.push({ id:b.id, ttv:ttv, mc1:mc1, paxK:b.paxK, asp:effectiveAsp });
      });
      return { totTtv:totTtv, totCogs:totCogs, totNetSales:totNetSales, totComm:totComm, totMc1:totMc1, totPax:totPax, perBu:perBu };
    }

    _recalculate() {
      var t = this._calcTotals();
      t.perBu.forEach(function(b, idx){
        this._shadowRoot.getElementById("mTtv_"+idx).textContent = fmt(b.ttv, 0) + " k€";
        this._shadowRoot.getElementById("mMc_"+idx).textContent  = fmt(b.mc1, 0) + " k€";
        this._shadowRoot.getElementById("mPct_"+idx).textContent = (b.ttv > 0 ? fmt((b.mc1/b.ttv)*100, 1) : "0,0") + "%";
      }, this);

      this._shadowRoot.getElementById("kpiTtv").textContent = fmt(t.totTtv, 0) + " k€";
      this._shadowRoot.getElementById("kpiNetSales").textContent = fmt(t.totNetSales, 0) + " k€";
      this._shadowRoot.getElementById("kpiTakeRate").textContent = "Take-Rate Bruto: " + (t.totTtv > 0 ? fmt((t.totNetSales/t.totTtv)*100, 1) : "0,0") + "%";
      this._shadowRoot.getElementById("kpiMc1").textContent = fmt(t.totMc1, 0) + " k€";
      this._shadowRoot.getElementById("kpiMc1Pct").textContent = "% Margen Neto / TTV: " + (t.totTtv > 0 ? fmt((t.totMc1/t.totTtv)*100, 1) : "0,0") + "%";
      this._shadowRoot.getElementById("kpiPax").textContent = fmt(t.totPax, 0) + " k";
      this._shadowRoot.getElementById("kpiAspAvg").textContent = "Tarifa Media Ponderada: " + (t.totPax > 0 ? fmt(t.totTtv / t.totPax, 0) : "0") + " €";

      if (this._scenarios[0] || this._scenarios[1]) {
        var ref = this._scenarios[1] || this._scenarios[0];
        var refLabel = this._scenarios[1] ? "Escenario B" : "Escenario A";
        var dMc = t.totMc1 - ref.totMc1;
        this._shadowRoot.getElementById("wfCompareLabel").textContent = "vs " + refLabel + ": " + (dMc >= 0 ? "+" : "") + fmt(dMc, 0) + " k€ en MC I";
      }
      this._renderWaterfall(t);
    }

    _renderWaterfall(t) {
      var svg = this._shadowRoot.getElementById("waterfallChart");
      var W = 700, H = 205, padL = 60, padR = 20, padT = 20, padB = 34;
      var cW = W - padL - padR, cH = H - padT - padB;
      var minV = Math.min(0, t.totMc1, t.totNetSales);
      var maxV = Math.max(t.totTtv, 1000) * 1.12;
      var rangeV = maxV - minV;
      function yP(v) { return padT + cH - ((v - minV) / rangeV) * cH; }
      /* zero line for negative-value reference */
      var yZero = yP(0);

      var steps = [
        { label:"TTV Bruto",        start:0,             end:t.totTtv,      val:t.totTtv,      color:"#14488a" },
        { label:"Proveedores",      start:t.totNetSales, end:t.totTtv,      val:-t.totCogs,    color:"#bb0000" },
        { label:"Venta Neta",       start:0,             end:t.totNetSales, val:t.totNetSales, color:"#008282" },
        { label:"Comis. Comercial", start:t.totMc1,      end:t.totNetSales, val:-t.totComm,    color:"#d98200" },
        { label:"Margen MC I",      start:0,             end:t.totMc1,      val:t.totMc1,      color:"#107e3e" }
      ];

      var colW = cW / steps.length, barW = colW * 0.52, out = [];
      /* grid lines — always include zero line */
      for (var g = 0; g <= 4; g++) {
        var gv = minV + (rangeV / 4) * g, gy = yP(gv);
        out.push('<line x1="'+padL+'" y1="'+gy+'" x2="'+(W-padR)+'" y2="'+gy+'" stroke="#e9eef3" stroke-dasharray="3,3"/>');
        out.push('<text x="'+(padL-6)+'" y="'+(gy+3)+'" text-anchor="end" font-size="9" fill="#8899aa">'+fmt(gv/1000,0)+'M</text>');
      }
      /* explicit zero line when range spans negative */
      if (minV < 0) {
        out.push('<line x1="'+padL+'" y1="'+yZero+'" x2="'+(W-padR)+'" y2="'+yZero+'" stroke="#bb0000" stroke-width="1" stroke-dasharray="4,2"/>');
      }

      steps.forEach(function(st, i){
        var x = padL + i * colW + (colW - barW) / 2;
        var yTop = yP(Math.max(st.start, st.end));
        var yBot = yP(Math.min(st.start, st.end));
        var h = Math.max(2, yBot - yTop);
        out.push('<rect x="'+x+'" y="'+yTop+'" width="'+barW+'" height="'+h+'" rx="4" fill="'+st.color+'"/>');
        out.push('<text x="'+(x+barW/2)+'" y="'+(yTop-5)+'" text-anchor="middle" font-size="10" font-weight="700" fill="'+st.color+'">'+fmt(st.val,0)+'</text>');
        out.push('<text x="'+(x+barW/2)+'" y="'+(H-12)+'" text-anchor="middle" font-size="10" font-weight="600" fill="#3b4a5c">'+st.label+'</text>');
      });
      svg.innerHTML = out.join("");
    }

    _showToast(m) {
      var t = this._shadowRoot.getElementById("toastMsg");
      t.textContent = m; t.classList.add("show");
      setTimeout(function(){ t.classList.remove("show"); }, 2600);
    }
    _dispatch(name) { this.dispatchEvent(new CustomEvent(name, { detail:{ bu:this._lastChangedBu } })); }

    getBuVolume(buId) { var b = this._bus.find(function(x){return x.id===buId;}); return b ? b.paxK * 1000 : 0; }
    getBuAsp(buId)    { var b = this._bus.find(function(x){return x.id===buId;}); return b ? Math.round(b.asp * (1 + this._props.cogsInflation * this._props.passThrough)) : 0; }
    getBuMc1(buId)    { var t = this._calcTotals().perBu.find(function(x){return x.id===buId;}); return t ? Math.round(t.mc1) : 0; }
    getTotalMc1()     { return Math.round(this._calcTotals().totMc1); }
  }

  customElements.define("com-veci-margin-simulator", VeciMarginSimulator);
})();
