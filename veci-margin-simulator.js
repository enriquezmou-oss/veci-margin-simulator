(function () {
  var VERSION = "2.0.0";

  function fmt(n, d) {
    return n.toLocaleString("es-ES", {
      minimumFractionDigits: d != null ? d : 0,
      maximumFractionDigits: d != null ? d : 0
    });
  }

  var SAP_LOGO_SVG = '<svg width="64" height="32" viewBox="0 0 64 32" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="SAP">'
    + '<rect width="64" height="32" rx="5" fill="#005BD3"/>'
    + '<path d="M10.4 21.6c1.1.6 2.4.9 3.5.9 1.2 0 1.9-.4 1.9-1.1 0-.6-.4-1-1.7-1.5l-1-.4c-1.9-.7-2.9-1.8-2.9-3.4 0-2 1.6-3.3 4.1-3.3 1.2 0 2.4.3 3.3.7l-.7 2c-.9-.4-1.8-.6-2.6-.6-1 0-1.6.4-1.6 1 0 .6.5.9 1.6 1.3l1 .4c2 .7 3 1.8 3 3.5 0 2.1-1.6 3.5-4.4 3.5-1.4 0-2.8-.3-3.9-.9l1.4-2.1z" fill="white"/>'
    + '<path d="M21 13h4.5c3 0 4.7 1.4 4.7 3.9 0 2.6-1.8 4-4.9 4H23.5v3.7H21V13zm2.5 5.9h1.7c1.5 0 2.3-.6 2.3-1.9 0-1.2-.8-1.8-2.2-1.8h-1.8v3.7z" fill="white"/>'
    + '<path d="M35.5 13h2.8l4.3 11.6h-2.7l-.9-2.6H35l-.9 2.6h-2.6L35.5 13zm1.3 3.1l-1.2 3.6h2.5l-1.3-3.6z" fill="white"/>'
    + '</svg>';

  // ─── Historical data ───────────────────────────────────────────────────────
  var HIST_TTV = [17043,17210,22915,24892,19876,26143,32847,36012,25934,21687,16234,25403,
                  17840,17654,24180,25714,21453,27561,34238,37645,27312,22948,17089,26711];
  var OUTLIER_IDX = [10];
  var HIST_LABELS = ["Ene24","Feb24","Mar24","Abr24","May24","Jun24","Jul24","Ago24","Sep24","Oct24","Nov24","Dic24",
                     "Ene25","Feb25","Mar25","Abr25","May25","Jun25","Jul25","Ago25","Sep25","Oct25","Nov25","Dic25"];
  var FCST_LABELS = ["Ene26","Feb26","Mar26","Abr26","May26","Jun26","Jul26","Ago26","Sep26","Oct26","Nov26","Dic26"];

  // ─── Forecast algorithms ───────────────────────────────────────────────────
  function hwMultiplicative(data, alpha, beta, gamma, horizon) {
    var m = 12, n = data.length;
    if (n < 2 * m) return null;
    var L = new Array(n), T = new Array(n), S = new Array(n + horizon);
    var sum1 = 0, sum2 = 0;
    for (var i = 0; i < m; i++) { sum1 += data[i]; sum2 += data[i + m]; }
    L[m-1] = sum1/m; T[m-1] = (sum2/m - sum1/m)/m;
    for (var j = 0; j < m; j++) S[j] = data[j] / (sum1/m);
    for (var t = m; t < n; t++) {
      var Lp=L[t-1], Tp=T[t-1], Sp=S[t-m];
      L[t] = alpha*(data[t]/Sp) + (1-alpha)*(Lp+Tp);
      T[t] = beta*(L[t]-Lp) + (1-beta)*Tp;
      S[t] = gamma*(data[t]/L[t]) + (1-gamma)*Sp;
    }
    var out = [];
    for (var h=1; h<=horizon; h++) out.push((L[n-1]+h*T[n-1])*S[n-m+((h-1)%m)]);
    return out;
  }

  function dampedHolt(data, alpha, beta, phi, horizon) {
    var n = data.length;
    if (n < 3) return null;
    var L = data[0], T = data[1]-data[0];
    for (var t=1; t<n; t++) {
      var Lp=L, Tp=T;
      L = alpha*data[t] + (1-alpha)*(Lp+phi*Tp);
      T = beta*(L-Lp) + (1-beta)*phi*Tp;
    }
    var out=[], phiCum=0;
    for (var h=1; h<=horizon; h++) { phiCum+=Math.pow(phi,h); out.push(L+phiCum*T); }
    return out;
  }

  function olsSeasonal(data, horizon) {
    var m=12, n=data.length;
    if (n < m+1) return null;
    var sfS=new Array(m).fill(0), sfC=new Array(m).fill(0), mu=0;
    for (var i=0;i<n;i++) mu+=data[i]; mu/=n;
    for (var i=0;i<n;i++) { sfS[i%m]+=data[i]; sfC[i%m]++; }
    var sf=sfS.map(function(s,j){ return (s/sfC[j])/mu; });
    var d=data.map(function(v,i){ return v/sf[i%m]; });
    var sx=0,sy=0,sxy=0,sx2=0;
    for (var t=0;t<n;t++) { sx+=t; sy+=d[t]; sxy+=t*d[t]; sx2+=t*t; }
    var b=(n*sxy-sx*sy)/(n*sx2-sx*sx), a=(sy-b*sx)/n;
    var out=[];
    for (var h=1;h<=horizon;h++) out.push((a+b*(n+h-1))*sf[(n+h-1)%m]);
    return out;
  }

  function wmaSeasonal(data, horizon) {
    var m=12, n=data.length;
    if (n < m+1) return null;
    var sfS=new Array(m).fill(0), sfC=new Array(m).fill(0), mu=0;
    for (var i=0;i<n;i++) mu+=data[i]; mu/=n;
    for (var i=0;i<n;i++) { sfS[i%m]+=data[i]; sfC[i%m]++; }
    var sf=sfS.map(function(s,j){ return (s/sfC[j])/mu; });
    var d=data.map(function(v,i){ return v/sf[i%m]; });
    var wLen=Math.min(n,6), ws=0, wBase=0;
    for (var k=0;k<wLen;k++) { var w=k+1; ws+=w; wBase+=w*d[n-wLen+k]; }
    wBase/=ws;
    var out=[];
    for (var h=1;h<=horizon;h++) out.push(wBase*sf[(n+h-1)%m]);
    return out;
  }

  function ensembleForecast(forecasts) {
    var valid=forecasts.filter(function(f){ return f!=null; });
    if (!valid.length) return null;
    var out=[];
    for (var h=0;h<valid[0].length;h++) { var s=0; valid.forEach(function(f){s+=f[h];}); out.push(s/valid.length); }
    return out;
  }

  function runBacktest(data, holdout, hwP, dhP) {
    var train=data.slice(0,data.length-holdout), actual=data.slice(data.length-holdout);
    var res={};
    function ev(key,fc) {
      if (!fc) return;
      var pred=fc.slice(0,holdout), mape=0, rmse=0, bias=0;
      for (var i=0;i<holdout;i++) {
        mape+=Math.abs((actual[i]-pred[i])/actual[i]);
        rmse+=(actual[i]-pred[i])*(actual[i]-pred[i]);
        bias+=(pred[i]-actual[i])/actual[i];
      }
      res[key]={mape:(mape/holdout)*100, rmse:Math.sqrt(rmse/holdout), bias:(bias/holdout)*100,
                totalFcst:fc.reduce(function(s,v){return s+v;},0)};
    }
    ev("hw",  hwMultiplicative(train,hwP.alpha,hwP.beta,hwP.gamma,holdout));
    ev("dh",  dampedHolt(train,dhP.alpha,dhP.beta,dhP.phi,holdout));
    ev("ols", olsSeasonal(train,holdout));
    ev("wma", wmaSeasonal(train,holdout));
    return res;
  }

  function getSeasonalFactors(data) {
    var m=12, n=data.length, mu=0;
    for (var i=0;i<n;i++) mu+=data[i]; mu/=n;
    var sfS=new Array(m).fill(0), sfC=new Array(m).fill(0);
    for (var i=0;i<n;i++) { sfS[i%m]+=data[i]; sfC[i%m]++; }
    return sfS.map(function(s,j){ return (s/sfC[j])/mu; });
  }

  // ─── Template ───────────────────────────────────────────────────────────────
  var template = document.createElement("template");
  template.innerHTML = `
    <style>
      :host { display:block; position:relative; font-family:'72','Segoe UI',Roboto,Helvetica,Arial,sans-serif; color:#1d2d3e; background:#f5f7fa; box-sizing:border-box; height:100%; overflow-y:auto; padding:16px; }
      * { box-sizing:border-box; }
      .sap-shell { background:#1b2a3b; color:#fff; border-radius:10px 10px 0 0; margin-bottom:0; }
      .sap-shell-top { display:flex; align-items:center; justify-content:space-between; padding:0 16px; height:44px; border-bottom:1px solid rgba(255,255,255,0.12); }
      .sap-shell-left { display:flex; align-items:center; gap:14px; }
      .sap-product-name { font-size:14px; font-weight:600; letter-spacing:0.01em; color:#fff; border-left:1px solid rgba(255,255,255,0.22); padding-left:14px; }
      .sap-product-name span { font-size:10.5px; font-weight:400; color:#8ba7c2; display:block; margin-top:1px; }
      .sap-shell-right { display:flex; gap:6px; align-items:center; }
      .sap-subbar { background:linear-gradient(90deg,#0a2e5c 0%,#006666 100%); padding:7px 16px; border-radius:0 0 10px 10px; margin-bottom:10px; display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:6px; }
      .sap-subbar-title { font-size:12px; color:#c8f0ee; font-weight:500; }
      .sap-version-badge { background:rgba(255,255,255,0.12); color:#c8f0ee; font-size:10px; font-weight:700; padding:2px 8px; border-radius:10px; border:1px solid rgba(255,255,255,0.18); }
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
      .toast { position:absolute; bottom:16px; right:16px; background:#0a2e5c; color:#fff; padding:9px 15px; border-radius:6px; font-size:12px; opacity:0; transition:opacity 0.25s; pointer-events:none; z-index:999; }
      .toast.show { opacity:1; }

      /* ── New v2.0.0 styles ── */
      .forecast-section { background:#fff; border:1px solid #d9e0e8; border-radius:8px; padding:12px 14px; margin-bottom:10px; }
      .section-header { font-size:13px; font-weight:700; color:#0a2e5c; margin-bottom:10px; display:flex; justify-content:space-between; align-items:center; }
      .algo-row { display:flex; flex-wrap:wrap; gap:8px; margin-bottom:10px; }
      .algo-chip { display:flex; align-items:center; gap:5px; padding:5px 10px; border-radius:16px; border:1.5px solid; cursor:pointer; font-size:11px; font-weight:600; transition:0.15s; opacity:0.5; }
      .algo-chip.active { opacity:1; }
      .algo-dot { width:8px; height:8px; border-radius:50%; display:inline-block; }
      .zoom-row { display:flex; gap:4px; flex-wrap:wrap; margin-bottom:8px; }
      .btn-zoom { padding:4px 10px; border:1px solid #c5d0db; border-radius:4px; background:#f8fafc; font-size:11px; cursor:pointer; }
      .btn-zoom.active { background:#0070f2; color:#fff; border-color:#0070f2; }
      .backtest-table { width:100%; border-collapse:collapse; font-size:11.5px; margin-top:8px; }
      .backtest-table th { background:#f0f4f8; text-align:left; padding:6px 10px; font-weight:700; color:#3b4a5c; border-bottom:2px solid #d9e0e8; }
      .backtest-table td { padding:6px 10px; border-bottom:1px solid #eef2f6; }
      .backtest-table tr:hover td { background:#f8fafc; }
      .best-badge { background:#107e3e; color:#fff; font-size:9.5px; font-weight:700; padding:2px 7px; border-radius:10px; margin-left:6px; }
      .pvm-section { background:#fff; border:1px solid #d9e0e8; border-radius:8px; padding:12px 14px; margin-bottom:10px; }
      .collapse-btn { background:none; border:1px solid #c5d0db; border-radius:4px; padding:3px 10px; font-size:11px; cursor:pointer; color:#3b4a5c; }
      .collapse-btn:hover { background:#f0f4f8; }
      .expert-panel { display:none; padding-top:12px; border-top:1px solid #eef2f6; margin-top:10px; }
      .expert-panel.open { display:block; }
      .calendar-panel { display:none; padding-top:12px; border-top:1px solid #eef2f6; margin-top:10px; }
      .calendar-panel.open { display:block; }
      .param-row { display:grid; grid-template-columns:60px 1fr 48px; gap:8px; align-items:center; margin-bottom:8px; font-size:11.5px; }
      .param-row label { font-weight:600; color:#3b4a5c; }
      .param-row .pval { font-weight:700; color:#0070f2; text-align:right; font-size:12px; }
      .param-row input[type="range"] { accent-color:#0070f2; }
      .goal-seek-panel { background:#f8fafc; border:1px solid #d9e0e8; border-radius:8px; padding:12px 14px; margin-bottom:10px; }
      .goal-row { display:flex; gap:10px; flex-wrap:wrap; align-items:flex-end; margin-bottom:8px; }
      .goal-row label { font-size:11.5px; font-weight:600; color:#3b4a5c; display:flex; flex-direction:column; gap:4px; }
      .goal-row input, .goal-row select { padding:5px 8px; border:1px solid #b0bec5; border-radius:5px; font-size:12px; }
      .goal-result { background:#e8f2ff; border:1px solid #c0d8f5; border-radius:6px; padding:8px 12px; font-size:12px; color:#0a2e5c; font-weight:600; margin-top:8px; display:none; }
      .goal-result.show { display:block; }
      .campaign-slot { display:flex; gap:8px; align-items:center; margin-bottom:6px; font-size:11.5px; }
      .campaign-slot select, .campaign-slot input { padding:4px 7px; border:1px solid #b0bec5; border-radius:4px; font-size:11.5px; }
      .campaign-slot button { background:none; border:none; cursor:pointer; color:#bb0000; font-size:14px; line-height:1; }
      .decomp-row { display:grid; grid-template-columns:1fr 1fr; gap:12px; margin-top:10px; }
      .algo-mape-live { font-size:11px; color:#5b6b7c; margin-top:6px; }
      .algo-mape-live strong { color:#0070f2; }
      .toggle-row { display:flex; gap:12px; flex-wrap:wrap; margin-bottom:10px; align-items:center; font-size:11.5px; }
      .toggle-btn { padding:4px 12px; border:1px solid #c5d0db; border-radius:12px; background:#f8fafc; font-size:11px; cursor:pointer; font-weight:600; }
      .toggle-btn.active { background:#0070f2; color:#fff; border-color:#0070f2; }
      .apply-btn { padding:4px 10px; border:1px solid #0070f2; border-radius:4px; background:#fff; color:#0070f2; font-size:11px; cursor:pointer; font-weight:600; }
      .apply-btn:hover { background:#0070f2; color:#fff; }
      .btn-auto { background:#005BD3; color:#fff; border:none; border-radius:5px; padding:5px 12px; font-size:11px; font-weight:600; cursor:pointer; }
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
        <span class="sap-version-badge">v2.0.0</span>
      </div>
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

    <!-- PVM Bridge — shown only when scenario A exists -->
    <div class="pvm-section" id="pvmSection" style="display:none;">
      <div class="section-header">
        <span>Descomposici&#243;n Precio&ndash;Volumen&ndash;Mix (PVM Bridge vs Escenario A)</span>
      </div>
      <svg id="pvmChart" viewBox="0 0 700 160" preserveAspectRatio="xMidYMid meet" style="width:100%;height:auto;display:block;"></svg>
    </div>

    <div class="bu-grid" id="buGrid"></div>

    <!-- Goal Seek -->
    <div class="goal-seek-panel" id="goalSeekPanel">
      <div class="section-header">
        <span>&#128269; Buscador de Objetivo Inverso (Goal Seek Comercial)</span>
      </div>
      <div class="goal-row">
        <label>Objetivo MC I anual (k&#8364;):
          <input type="number" id="goalTarget" value="38000" min="0" max="200000" step="100" style="width:110px;"/>
        </label>
        <label>Palanca:
          <select id="goalLever">
            <option value="vol">Volumen Pax (todas las BUs)</option>
            <option value="asp">Tarifa Media ASP (todas las BUs)</option>
            <option value="dig">Mix Digital &rarr; 100%</option>
          </select>
        </label>
        <button class="btn btn-sync" id="btnGoalSeek" style="margin-bottom:0;">Calcular Soluci&#243;n</button>
      </div>
      <div class="goal-result" id="goalResult"></div>
      <button class="apply-btn" id="btnGoalApply" style="display:none;margin-top:6px;">Aplicar al Simulador</button>
    </div>

    <!-- Forecast & Predictive Planning -->
    <div class="forecast-section" id="fcstSection">
      <div class="section-header">
        <span>&#128200; Forecast &amp; Predictive Planning (TTV Bruto k&#8364;)</span>
        <div style="display:flex;gap:8px;">
          <button class="toggle-btn" id="smoothToggle">Suavizar At&#237;picos</button>
          <button class="toggle-btn" id="easterToggle">Semana Santa: Abril</button>
        </div>
      </div>

      <div class="algo-row" id="algoRow">
        <div class="algo-chip active" data-algo="hw" style="border-color:#0070f2;color:#0070f2;">
          <span class="algo-dot" style="background:#0070f2;"></span>Holt-Winters
        </div>
        <div class="algo-chip" data-algo="dh" style="border-color:#008282;color:#008282;">
          <span class="algo-dot" style="background:#008282;"></span>Damped Holt
        </div>
        <div class="algo-chip" data-algo="ols" style="border-color:#d98200;color:#d98200;">
          <span class="algo-dot" style="background:#d98200;"></span>OLS Estacional
        </div>
        <div class="algo-chip" data-algo="wma" style="border-color:#107e3e;color:#107e3e;">
          <span class="algo-dot" style="background:#107e3e;"></span>WMA Estacional
        </div>
        <div class="algo-chip" data-algo="ens" style="border-color:#7b1fa2;color:#7b1fa2;">
          <span class="algo-dot" style="background:#7b1fa2;"></span>Ensemble
        </div>
      </div>

      <div class="zoom-row">
        <button class="btn-zoom active" id="fcstZoomAll">Todo 36m</button>
        <button class="btn-zoom" id="fcstZoomHist">Hist&#243;rico 24m</button>
        <button class="btn-zoom" id="fcstZoom6">Pr&#243;x. 6m</button>
        <button class="btn-zoom" id="fcstZoom12">Forecast 12m</button>
      </div>

      <svg id="fcstChart" viewBox="0 0 700 260" preserveAspectRatio="xMidYMid meet" style="width:100%;height:auto;display:block;"></svg>

      <!-- Backtest table -->
      <div style="margin-top:12px;">
        <div class="section-header" style="font-size:11.5px;">Comparativa de Precisi&#243;n (Backtesting — holdout 6 meses)</div>
        <div id="btestTable"></div>
      </div>

      <!-- Decomposition charts -->
      <div class="decomp-row" id="decompSection">
        <div>
          <div style="font-size:11.5px;font-weight:700;color:#0a2e5c;margin-bottom:6px;">&#205;ndices Estacionales</div>
          <svg id="decompSeasonChart" viewBox="0 0 320 120" preserveAspectRatio="xMidYMid meet" style="width:100%;height:auto;display:block;"></svg>
        </div>
        <div>
          <div style="font-size:11.5px;font-weight:700;color:#0a2e5c;margin-bottom:6px;">Tendencia Desestacionalizada</div>
          <svg id="decompTrendChart" viewBox="0 0 320 120" preserveAspectRatio="xMidYMid meet" style="width:100%;height:auto;display:block;"></svg>
        </div>
      </div>

      <!-- Calendar Overrides -->
      <div style="margin-top:10px;border-top:1px solid #eef2f6;padding-top:10px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
          <span style="font-size:12px;font-weight:700;color:#0a2e5c;">&#128197; Marcadores de Eventos (Calendar Overrides)</span>
          <button class="collapse-btn" id="btnCalendar">Mostrar</button>
        </div>
        <div class="calendar-panel" id="calendarPanel">
          <div id="campaignSlots"></div>
          <button class="apply-btn" id="btnAddCampaign" style="margin-top:4px;">+ A&#241;adir slot de campa&#241;a</button>
        </div>
      </div>

      <!-- Expert panel -->
      <div style="margin-top:10px;border-top:1px solid #eef2f6;padding-top:10px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
          <span style="font-size:12px;font-weight:700;color:#0a2e5c;">&#9881;&#65039; Ajuste de Hiperpar&#225;metros (Modo Experto)</span>
          <button class="collapse-btn" id="btnExpert">Mostrar</button>
        </div>
        <div class="expert-panel" id="expertPanel">
          <div style="font-size:11.5px;font-weight:700;color:#0a2e5c;margin-bottom:8px;">Holt-Winters Multiplicativo</div>
          <div class="param-row">
            <label>&alpha; (nivel)</label>
            <input type="range" id="hwAlpha" min="0.05" max="0.95" step="0.05" value="0.4"/>
            <span class="pval" id="hwAlphaVal">0,40</span>
          </div>
          <div class="param-row">
            <label>&beta; (tendencia)</label>
            <input type="range" id="hwBeta" min="0.05" max="0.5" step="0.05" value="0.1"/>
            <span class="pval" id="hwBetaVal">0,10</span>
          </div>
          <div class="param-row">
            <label>&gamma; (estacionalidad)</label>
            <input type="range" id="hwGamma" min="0.05" max="0.95" step="0.05" value="0.3"/>
            <span class="pval" id="hwGammaVal">0,30</span>
          </div>
          <div style="font-size:11.5px;font-weight:700;color:#0a2e5c;margin:10px 0 8px;">Damped Holt</div>
          <div class="param-row">
            <label>&alpha; (nivel)</label>
            <input type="range" id="dhAlpha" min="0.05" max="0.95" step="0.05" value="0.5"/>
            <span class="pval" id="dhAlphaVal">0,50</span>
          </div>
          <div class="param-row">
            <label>&beta; (tendencia)</label>
            <input type="range" id="dhBeta" min="0.05" max="0.5" step="0.05" value="0.2"/>
            <span class="pval" id="dhBetaVal">0,20</span>
          </div>
          <div class="param-row">
            <label>&phi; (amortiguaci&#243;n)</label>
            <input type="range" id="dhPhi" min="0.5" max="0.99" step="0.01" value="0.85"/>
            <span class="pval" id="dhPhiVal">0,85</span>
          </div>
          <div class="algo-mape-live" id="expertMape">MAPE HW en backtest: <strong>—</strong></div>
          <div style="margin-top:10px;">
            <button class="btn-auto" id="btnAutoCalibrate">Auto-calibrar HW (Grid Search)</button>
            <span id="autoCalResult" style="font-size:11px;color:#107e3e;margin-left:10px;"></span>
          </div>
        </div>
      </div>
    </div>

    <div class="toast" id="toastMsg"></div>
  `;

  var DEFAULT_BUS = [
    { id:"BU1", name:"Vacacional &amp; Red Oficinas",     paxK:140, maxPaxK:250, asp:950, maxAsp:1600, digitalShare:25, baseMarginPhysical:0.155, baseMarginDigital:0.105 },
    { id:"BU2", name:"Viajes Corporativos (Empresas)",    paxK:180, maxPaxK:300, asp:420, maxAsp:800,  digitalShare:65, baseMarginPhysical:0.115, baseMarginDigital:0.085 },
    { id:"BU3", name:"Tour Operadores",                   paxK:65,  maxPaxK:140, asp:780, maxAsp:1400, digitalShare:45, baseMarginPhysical:0.165, baseMarginDigital:0.120 },
    { id:"BU4", name:"Banco de Camas (XML/B2B)",          paxK:110, maxPaxK:220, asp:240, maxAsp:500,  digitalShare:92, baseMarginPhysical:0.100, baseMarginDigital:0.075 }
  ];

  var ALGO_COLORS = { hw:"#0070f2", dh:"#008282", ols:"#d98200", wma:"#107e3e", ens:"#7b1fa2" };
  var ALGO_NAMES  = { hw:"Holt-Winters", dh:"Damped Holt", ols:"OLS Estacional", wma:"WMA Estacional", ens:"Ensemble" };
  var MONTH_NAMES = ["Ene","Feb","Mar","Abr","May","Jun","Jul","Ago","Sep","Oct","Nov","Dic"];

  class VeciMarginSimulator extends HTMLElement {
    constructor() {
      super();
      this._shadowRoot = this.attachShadow({ mode:"open" });
      this._shadowRoot.appendChild(template.content.cloneNode(true));
      this._props = { cogsInflation:0, passThrough:0.5, commRate:0.035 };
      this._bus = JSON.parse(JSON.stringify(DEFAULT_BUS));
      this._scenarios = [null, null];
      this._lastChangedBu = "BU1";
      // v2.0.0 state
      this._hwParams = { alpha:0.4, beta:0.1, gamma:0.3 };
      this._dhParams = { alpha:0.5, beta:0.2, phi:0.85 };
      this._activeAlgos = { hw:true, dh:false, ols:false, wma:false, ens:false };
      this._smoothOutliers = false;
      this._easterState = 0;        // 0=off  1=Abril  2=Marzo
      this._fcstTimer = null;
      this._calendarOverrides = {};
      this._campaignSlots = [];
      this._zoomRange = [0, 35];
      this._bestAlgo = "hw";
      this._lastGoalSolution = null;
      this._shadowRoot.getElementById("sapLogo").innerHTML = SAP_LOGO_SVG;
      this._shadowRoot.querySelector(".sap-version-badge").textContent = "v" + VERSION;
      this._bindEvents();
      this._render();
    }

    onCustomWidgetBeforeUpdate(c) { this._props = Object.assign({}, this._props, c); }
    onCustomWidgetAfterUpdate() {
      this._$("cogsInflationInput").value = (this._props.cogsInflation * 100).toFixed(1);
      this._$("passThroughInput").value   = Math.round(this._props.passThrough * 100);
      this._$("commRateInput").value      = (this._props.commRate * 100).toFixed(1);
      this._recalculate();
    }

    _$(id) { return this._shadowRoot.getElementById(id); }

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

      // Algo chips
      $("algoRow").querySelectorAll(".algo-chip").forEach(function(chip){
        chip.addEventListener("click", function(){
          var algo = chip.dataset.algo;
          self._activeAlgos[algo] = !self._activeAlgos[algo];
          chip.classList.toggle("active", self._activeAlgos[algo]);
          self._renderForecast();
        });
      });

      // Zoom buttons
      ["fcstZoomAll","fcstZoomHist","fcstZoom6","fcstZoom12"].forEach(function(id){
        $(id).addEventListener("click", function(){
          $("fcstZoomAll").classList.remove("active");
          $("fcstZoomHist").classList.remove("active");
          $("fcstZoom6").classList.remove("active");
          $("fcstZoom12").classList.remove("active");
          $(id).classList.add("active");
          if (id === "fcstZoomAll")  self._zoomRange = [0, 35];
          if (id === "fcstZoomHist") self._zoomRange = [0, 23];
          if (id === "fcstZoom6")    self._zoomRange = [18, 29];
          if (id === "fcstZoom12")   self._zoomRange = [24, 35];
          self._renderForecast();
        });
      });

      // Smooth toggle
      $("smoothToggle").addEventListener("click", function(){
        self._smoothOutliers = !self._smoothOutliers;
        $("smoothToggle").classList.toggle("active", self._smoothOutliers);
        self._renderForecast();
      });

      // Easter toggle — cycles: Off → Abril → Marzo → Off
      $("easterToggle").addEventListener("click", function(){
        self._easterState = (self._easterState + 1) % 3;
        delete self._calendarOverrides[2]; delete self._calendarOverrides[3];
        if (self._easterState === 1) { self._calendarOverrides[3]=1.08; self._calendarOverrides[2]=0.92; }
        if (self._easterState === 2) { self._calendarOverrides[2]=1.08; self._calendarOverrides[3]=0.92; }
        var eLabels = ["Sem.Santa: Off", "Sem.Santa: Abril", "Sem.Santa: Marzo"];
        $("easterToggle").textContent = eLabels[self._easterState];
        $("easterToggle").classList.toggle("active", self._easterState > 0);
        self._renderForecast();
      });

      // Calendar panel toggle
      $("btnCalendar").addEventListener("click", function(){
        var panel = $("calendarPanel");
        var open = panel.classList.toggle("open");
        $("btnCalendar").textContent = open ? "Ocultar" : "Mostrar";
      });
      $("btnAddCampaign").addEventListener("click", function(){
        self._campaignSlots.push({ month:0, factor:1.1 });
        self._renderCampaignSlots();
      });

      // Expert panel toggle
      $("btnExpert").addEventListener("click", function(){
        var panel = $("expertPanel");
        var open = panel.classList.toggle("open");
        $("btnExpert").textContent = open ? "Ocultar" : "Mostrar";
        if (open) self._updateExpertMape();
      });

      // HW sliders
      ["hwAlpha","hwBeta","hwGamma"].forEach(function(id){
        $(id).addEventListener("input", function(e){
          var key = id.replace("hw","").toLowerCase();
          self._hwParams[key] = parseFloat(e.target.value);
          $(id+"Val").textContent = parseFloat(e.target.value).toFixed(2).replace(".",",");
          self._updateExpertMape();
          self._renderForecast();
        });
      });

      // DH sliders
      ["dhAlpha","dhBeta","dhPhi"].forEach(function(id){
        $(id).addEventListener("input", function(e){
          var key = id.replace("dh","").toLowerCase();
          self._dhParams[key] = parseFloat(e.target.value);
          $(id+"Val").textContent = parseFloat(e.target.value).toFixed(2).replace(".",",");
          self._updateExpertMape();
          self._renderForecast();
        });
      });

      // Auto-calibrate
      $("btnAutoCalibrate").addEventListener("click", function(){ self._autoCalibrate(); });

      // Goal Seek
      $("btnGoalSeek").addEventListener("click", function(){ self._runGoalSeek(); });
      $("btnGoalApply").addEventListener("click", function(){ self._applyGoalSolution(); });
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
        perBu.push({ id:b.id, ttv:ttv, mc1:mc1, paxK:b.paxK, asp:effectiveAsp,
                     baseTakeRate:baseTakeRate });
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
      this._renderPvmBridge(t);
      this._debouncedForecast();
    }

    _debouncedForecast() {
      var self = this;
      clearTimeout(self._fcstTimer);
      self._fcstTimer = setTimeout(function(){ self._renderForecast(); }, 150);
    }

    _renderWaterfall(t) {
      var svg = this._shadowRoot.getElementById("waterfallChart");
      var W = 700, H = 205, padL = 60, padR = 20, padT = 20, padB = 34;
      var cW = W - padL - padR, cH = H - padT - padB;
      var minV = Math.min(0, t.totMc1, t.totNetSales);
      var maxV = Math.max(t.totTtv, 1000) * 1.12;
      var rangeV = maxV - minV;
      function yP(v) { return padT + cH - ((v - minV) / rangeV) * cH; }
      var yZero = yP(0);

      var steps = [
        { label:"TTV Bruto",        start:0,             end:t.totTtv,      val:t.totTtv,      color:"#14488a" },
        { label:"Proveedores",      start:t.totNetSales, end:t.totTtv,      val:-t.totCogs,    color:"#bb0000" },
        { label:"Venta Neta",       start:0,             end:t.totNetSales, val:t.totNetSales, color:"#008282" },
        { label:"Comis. Comercial", start:t.totMc1,      end:t.totNetSales, val:-t.totComm,    color:"#d98200" },
        { label:"Margen MC I",      start:0,             end:t.totMc1,      val:t.totMc1,      color:"#107e3e" }
      ];

      var colW = cW / steps.length, barW = colW * 0.52, out = [];
      for (var g = 0; g <= 4; g++) {
        var gv = minV + (rangeV / 4) * g, gy = yP(gv);
        out.push('<line x1="'+padL+'" y1="'+gy+'" x2="'+(W-padR)+'" y2="'+gy+'" stroke="#e9eef3" stroke-dasharray="3,3"/>');
        out.push('<text x="'+(padL-6)+'" y="'+(gy+3)+'" text-anchor="end" font-size="9" fill="#8899aa">'+fmt(gv/1000,0)+'M</text>');
      }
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

    _renderPvmBridge(t) {
      var ref = this._scenarios[0];
      var pvmSec = this._shadowRoot.getElementById("pvmSection");
      if (!ref) { pvmSec.style.display = "none"; return; }
      pvmSec.style.display = "block";

      // Compute PVM effects
      var volEff=0, priceEff=0, mixEff=0;
      var actBus = t.perBu, refTotals = ref;
      // We need per-BU reference data — stored in _scenarios[0].perBu
      if (!ref.perBu) { pvmSec.style.display="none"; return; }
      ref.perBu.forEach(function(rb, i){
        var ab = actBus[i];
        var mcRateRef = rb.baseTakeRate * (1 - 0); // commRate ignored for decomp purity
        var mcRateAct = ab.baseTakeRate * (1 - 0);
        volEff   += (ab.paxK - rb.paxK) * rb.asp * mcRateRef;
        priceEff += ab.paxK * (ab.asp - rb.asp) * mcRateRef;
        mixEff   += ab.paxK * ab.asp * (mcRateAct - mcRateRef);
      });
      var deltaMc = t.totMc1 - ref.totMc1;
      var cogsEff = deltaMc - volEff - priceEff - mixEff;

      var effects = [
        { label:"Efecto Volumen", val:volEff },
        { label:"Efecto Precio",  val:priceEff },
        { label:"Efecto Mix Canal", val:mixEff },
        { label:"Efecto COGS",    val:cogsEff }
      ];

      var W=700, H=160, padL=60, padR=20, padT=20, padB=34;
      var cW=W-padL-padR, cH=H-padT-padB;
      var allVals = effects.map(function(e){return e.val;}).concat([0, deltaMc]);
      var minV = Math.min.apply(null, allVals) * 1.1;
      var maxV = Math.max.apply(null, allVals) * 1.1;
      if (minV === maxV) { minV -= 100; maxV += 100; }
      var rangeV = maxV - minV;
      function yP(v){ return padT + cH - ((v-minV)/rangeV)*cH; }
      var yZero = yP(0);
      var colW = cW/effects.length, barW = colW*0.52, out=[];

      out.push('<line x1="'+padL+'" y1="'+yZero+'" x2="'+(W-padR)+'" y2="'+yZero+'" stroke="#aaa" stroke-dasharray="3,3"/>');
      effects.forEach(function(ef, i){
        var x = padL + i*colW + (colW-barW)/2;
        var color = ef.val >= 0 ? "#107e3e" : "#bb0000";
        var yTop = yP(Math.max(0, ef.val)), yBot = yP(Math.min(0, ef.val));
        var h = Math.max(2, yBot-yTop);
        out.push('<rect x="'+x+'" y="'+yTop+'" width="'+barW+'" height="'+h+'" rx="3" fill="'+color+'"/>');
        out.push('<text x="'+(x+barW/2)+'" y="'+(yTop-4)+'" text-anchor="middle" font-size="9.5" font-weight="700" fill="'+color+'">'+(ef.val>=0?"+":"")+fmt(ef.val,0)+'</text>');
        out.push('<text x="'+(x+barW/2)+'" y="'+(H-12)+'" text-anchor="middle" font-size="9" fill="#3b4a5c">'+ef.label+'</text>');
      });
      out.push('<text x="'+(padL-6)+'" y="'+(yZero+3)+'" text-anchor="end" font-size="9" fill="#8899aa">0</text>');
      this._shadowRoot.getElementById("pvmChart").innerHTML = out.join("");
    }

    _getWorkingData() {
      var data = HIST_TTV.slice();
      if (this._smoothOutliers) {
        OUTLIER_IDX.forEach(function(idx){
          var prev = idx > 0 ? data[idx-1] : data[idx+1];
          var next = idx < data.length-1 ? data[idx+1] : data[idx-1];
          data[idx] = (prev + next) / 2;
        });
      }
      return data;
    }

    _applyCalendarOverrides(fc) {
      var self = this;
      var result = fc.slice();
      // Campaign slots affect forecast months (0-based index in fc array)
      this._campaignSlots.forEach(function(slot){
        var idx = slot.month; // 0-11 → maps to fc index 0-11
        if (idx >= 0 && idx < result.length) result[idx] *= slot.factor;
      });
      // Calendar overrides (Easter etc)
      Object.keys(self._calendarOverrides).forEach(function(mKey){
        var idx = parseInt(mKey);
        if (idx >= 0 && idx < result.length) result[idx] *= self._calendarOverrides[mKey];
      });
      return result;
    }

    _renderForecast() {
      var data = this._getWorkingData();
      var hwP = this._hwParams, dhP = this._dhParams;
      var horizon = 12;

      // Compute all forecasts
      var rawForecasts = {
        hw:  hwMultiplicative(data, hwP.alpha, hwP.beta, hwP.gamma, horizon),
        dh:  dampedHolt(data, dhP.alpha, dhP.beta, dhP.phi, horizon),
        ols: olsSeasonal(data, horizon),
        wma: wmaSeasonal(data, horizon)
      };

      // Ensemble from active non-ensemble algos
      var activeForEns = [];
      ["hw","dh","ols","wma"].forEach(function(k){ if (rawForecasts[k]) activeForEns.push(rawForecasts[k]); });
      rawForecasts.ens = ensembleForecast(activeForEns);

      // Business override scale
      var baseTtv = this._calcTotals().totTtv;
      var histAvg = data.reduce(function(s,v){return s+v;},0) / data.length;
      var scaleFactor = histAvg > 0 ? baseTtv / (histAvg * 12) : 1;

      var forecasts = {};
      var self = this;
      ["hw","dh","ols","wma","ens"].forEach(function(k){
        if (rawForecasts[k]) {
          var scaled = rawForecasts[k].map(function(v){ return v * scaleFactor; });
          forecasts[k] = self._applyCalendarOverrides(scaled);
        }
      });

      // Backtest
      var bt = runBacktest(data, 6, hwP, dhP);
      this._updateBacktestTable(bt, forecasts);

      // Find best algo
      var bestKey = "hw", bestMape = Infinity;
      Object.keys(bt).forEach(function(k){ if (bt[k].mape < bestMape) { bestMape = bt[k].mape; bestKey = k; } });
      this._bestAlgo = bestKey;

      // Render SVG chart
      this._renderForecastChart(data, forecasts, scaleFactor);
      this._renderDecomposition(data);
    }

    _renderForecastChart(data, forecasts, scaleFactor) {
      var allLabels = HIST_LABELS.concat(FCST_LABELS);
      var z = this._zoomRange;
      var W=700, H=260, padL=55, padR=20, padT=24, padB=36;
      var cW=W-padL-padR, cH=H-padT-padB;

      // Build all series values in zoom range
      var allVals = [];
      for (var i=z[0]; i<=z[1]; i++) {
        if (i < data.length) allVals.push(data[i]);
        Object.keys(forecasts).forEach(function(k){
          if (forecasts[k] && i >= 24 && (i-24) < forecasts[k].length) allVals.push(forecasts[k][i-24]);
        });
      }
      if (!allVals.length) return;
      var minV = Math.min.apply(null, allVals) * 0.9;
      var maxV = Math.max.apply(null, allVals) * 1.1;
      var rangeV = maxV - minV || 1;
      var totalPts = z[1] - z[0] + 1;

      function xP(idx){ return padL + ((idx - z[0]) / (totalPts - 1)) * cW; }
      function yP(v){ return padT + cH - ((v - minV) / rangeV) * cH; }

      var out = [];

      // Grid
      for (var g=0; g<=4; g++){
        var gy = padT + (cH/4)*g;
        var gv = maxV - (rangeV/4)*g;
        out.push('<line x1="'+padL+'" y1="'+gy+'" x2="'+(W-padR)+'" y2="'+gy+'" stroke="#eef2f6" stroke-dasharray="3,2"/>');
        out.push('<text x="'+(padL-5)+'" y="'+(gy+3)+'" text-anchor="end" font-size="9" fill="#8899aa">'+fmt(gv/1000,0)+'M</text>');
      }

      // X labels
      for (var i=z[0]; i<=z[1]; i++){
        if ((i % 3 === 0) || i === z[0] || i === z[1]){
          out.push('<text x="'+xP(i)+'" y="'+(H-8)+'" text-anchor="middle" font-size="8.5" fill="#8899aa">'+allLabels[i]+'</text>');
        }
      }

      // Confidence band for best algo (±10% and ±20%)
      var bestFcst = forecasts[this._bestAlgo];
      if (bestFcst) {
        var bandPts80u=[], bandPts80l=[], bandPts95u=[], bandPts95l=[];
        for (var i=24; i<=35; i++){
          if (i>=z[0] && i<=z[1]){
            var v = bestFcst[i-24];
            bandPts80u.push(xP(i)+","+yP(v*1.08));
            bandPts80l.unshift(xP(i)+","+yP(v*0.92));
            bandPts95u.push(xP(i)+","+yP(v*1.16));
            bandPts95l.unshift(xP(i)+","+yP(v*0.84));
          }
        }
        if (bandPts95u.length){
          var poly95 = bandPts95u.concat(bandPts95l).join(" ");
          out.push('<polygon points="'+poly95+'" fill="'+ALGO_COLORS[this._bestAlgo]+'" opacity="0.07"/>');
          var poly80 = bandPts80u.concat(bandPts80l).join(" ");
          out.push('<polygon points="'+poly80+'" fill="'+ALGO_COLORS[this._bestAlgo]+'" opacity="0.12"/>');
        }
      }

      // Divider line at hist/fcst boundary
      if (z[0] <= 23 && z[1] >= 24){
        var xDiv = xP(23.5);
        out.push('<line x1="'+xDiv+'" y1="'+padT+'" x2="'+xDiv+'" y2="'+(H-padB)+'" stroke="#aaa" stroke-dasharray="4,3" stroke-width="1"/>');
        out.push('<text x="'+(xDiv-3)+'" y="'+(padT+10)+'" text-anchor="end" font-size="8.5" fill="#888">Hist.</text>');
        out.push('<text x="'+(xDiv+3)+'" y="'+(padT+10)+'" text-anchor="start" font-size="8.5" fill="#888">Fcst.</text>');
      }

      // Actuals line
      var actPts = [];
      for (var i=z[0]; i<=Math.min(z[1],23); i++) actPts.push(xP(i)+","+yP(data[i]));
      if (actPts.length > 1) out.push('<polyline points="'+actPts.join(" ")+'" fill="none" stroke="#14488a" stroke-width="2"/>');

      // Outlier dots
      if (!this._smoothOutliers){
        OUTLIER_IDX.forEach(function(oi){
          if (oi>=z[0] && oi<=z[1]){
            out.push('<circle cx="'+xP(oi)+'" cy="'+yP(data[oi])+'" r="4" fill="#bb0000" opacity="0.8"/>');
          }
        });
      }

      // Forecast lines
      var self = this;
      ["hw","dh","ols","wma","ens"].forEach(function(k){
        if (!self._activeAlgos[k] || !forecasts[k]) return;
        var color = ALGO_COLORS[k];
        var pts = [];
        for (var i=24; i<=35; i++){
          if (i>=z[0] && i<=z[1]) pts.push(xP(i)+","+yP(forecasts[k][i-24]));
        }
        if (pts.length > 0){
          // Connect to last actual if visible
          if (z[0] <= 23 && z[1] >= 24){
            var joinX = xP(23), joinY = yP(data[23]);
            out.push('<polyline points="'+joinX+","+joinY+" "+pts.join(" ")+'" fill="none" stroke="'+color+'" stroke-width="1.5" stroke-dasharray="6,3"/>');
          } else {
            out.push('<polyline points="'+pts.join(" ")+'" fill="none" stroke="'+color+'" stroke-width="1.5" stroke-dasharray="6,3"/>');
          }
        }
      });

      this._shadowRoot.getElementById("fcstChart").innerHTML = out.join("");
    }

    _updateBacktestTable(bt, forecasts) {
      var self = this;
      var bestKey = "hw", bestMape = Infinity;
      Object.keys(bt).forEach(function(k){ if (bt[k] && bt[k].mape < bestMape){ bestMape=bt[k].mape; bestKey=k; } });

      var rows = "";
      ["hw","dh","ols","wma"].forEach(function(k){
        if (!bt[k]) return;
        var isBest = k === bestKey;
        var badge = isBest ? '<span class="best-badge">★ Mejor Ajuste</span>' : '';
        rows += '<tr>'
          + '<td style="color:'+ALGO_COLORS[k]+';font-weight:700;">'+ALGO_NAMES[k]+badge+'</td>'
          + '<td>'+fmt(bt[k].mape, 1)+'%</td>'
          + '<td>'+fmt(bt[k].rmse, 0)+'</td>'
          + '<td style="color:'+(bt[k].bias>0?"#107e3e":"#bb0000")+';">'+(bt[k].bias>0?"+":"")+fmt(bt[k].bias,1)+'%</td>'
          + '<td>'+fmt(bt[k].totalFcst, 0)+'</td>'
          + '<td><button class="apply-btn" data-algo="'+k+'">Aplicar</button></td>'
          + '</tr>';
      });

      var html = '<table class="backtest-table"><thead><tr>'
        + '<th>Algoritmo</th><th>MAPE%</th><th>RMSE k€</th><th>Sesgo%</th><th>Fcst Anual k€</th><th></th>'
        + '</tr></thead><tbody>'+rows+'</tbody></table>';
      this._shadowRoot.getElementById("btestTable").innerHTML = html;

      // Bind apply buttons
      this._shadowRoot.getElementById("btestTable").querySelectorAll(".apply-btn").forEach(function(btn){
        btn.addEventListener("click", function(){
          var algo = btn.dataset.algo;
          self._bestAlgo = algo;
          // Activate that algo
          Object.keys(self._activeAlgos).forEach(function(k){ self._activeAlgos[k] = false; });
          self._activeAlgos[algo] = true;
          self._shadowRoot.querySelectorAll(".algo-chip").forEach(function(chip){
            chip.classList.toggle("active", chip.dataset.algo === algo);
          });
          self._renderForecast();
          self._showToast("Algoritmo " + ALGO_NAMES[algo] + " activado como principal");
        });
      });
    }

    _renderDecomposition(data) {
      var sf = getSeasonalFactors(data);

      // Seasonal bar chart
      var W=320, H=120, padL=22, padR=8, padT=28, padB=20;
      var cW=W-padL-padR, cH=H-padT-padB;
      var colW=cW/12, barW=colW*0.65;
      var maxSF=Math.max.apply(null,sf), minSF=Math.min.apply(null,sf);
      var sfRange=maxSF-minSF || 0.1;
      function sfY(v){ return padT+cH-((v-minSF)/sfRange)*cH; }
      var baseline = sfY(1.0);

      var out=[];
      sf.forEach(function(v, i){
        var color = v >= 1 ? "#0070f2" : "#d98200";
        var x = padL+i*colW+(colW-barW)/2;
        var yTop=sfY(Math.max(1,v)), yBot=sfY(Math.min(1,v));
        var h=Math.max(2,yBot-yTop);
        out.push('<rect x="'+x+'" y="'+yTop+'" width="'+barW+'" height="'+h+'" rx="2" fill="'+color+'" opacity="0.8"/>');
        out.push('<text x="'+(x+barW/2)+'" y="'+(yTop-3)+'" text-anchor="middle" font-size="7.5" fill="'+color+'" font-weight="700">'+v.toFixed(2).replace(".",",")+'x</text>');
        out.push('<text x="'+(x+barW/2)+'" y="'+(H-4)+'" text-anchor="middle" font-size="7.5" fill="#8899aa">'+MONTH_NAMES[i]+'</text>');
      });
      out.push('<line x1="'+padL+'" y1="'+baseline+'" x2="'+(W-padR)+'" y2="'+baseline+'" stroke="#aaa" stroke-dasharray="2,2" stroke-width="0.8"/>');
      this._shadowRoot.getElementById("decompSeasonChart").innerHTML = out.join("");

      // Trend (deseasoned data)
      var deseasoned = data.map(function(v,i){ return v/sf[i%12]; });
      var W2=320, H2=120, padL2=30, padR2=8, padT2=16, padB2=20;
      var cW2=W2-padL2-padR2, cH2=H2-padT2-padB2;
      var minD=Math.min.apply(null,deseasoned)*0.95, maxD=Math.max.apply(null,deseasoned)*1.05;
      var rangeD=maxD-minD||1;
      function dY(v){ return padT2+cH2-((v-minD)/rangeD)*cH2; }
      function dX(i){ return padL2+(i/(deseasoned.length-1))*cW2; }

      // OLS trend line
      var n=deseasoned.length,sx=0,sy=0,sxy=0,sx2=0;
      for (var i=0;i<n;i++){sx+=i;sy+=deseasoned[i];sxy+=i*deseasoned[i];sx2+=i*i;}
      var b=(n*sxy-sx*sy)/(n*sx2-sx*sx), a=(sy-b*sx)/n;

      var pts2=deseasoned.map(function(v,i){ return dX(i)+","+dY(v); }).join(" ");
      var trendPts=[dX(0)+","+dY(a), dX(n-1)+","+dY(a+b*(n-1))].join(" ");

      var out2=[];
      out2.push('<polyline points="'+pts2+'" fill="none" stroke="#14488a" stroke-width="1.2" opacity="0.5"/>');
      out2.push('<polyline points="'+trendPts+'" fill="none" stroke="#107e3e" stroke-width="2"/>');
      this._shadowRoot.getElementById("decompTrendChart").innerHTML = out2.join("");
    }

    _renderCampaignSlots() {
      var self = this;
      var container = this._shadowRoot.getElementById("campaignSlots");
      container.innerHTML = "";
      this._campaignSlots.forEach(function(slot, idx){
        var row = document.createElement("div");
        row.className = "campaign-slot";
        var monthOpts = MONTH_NAMES.map(function(m,i){
          return '<option value="'+i+'"'+(i===slot.month?' selected':'')+'>'+m+'</option>';
        }).join("");
        row.innerHTML = '<select data-sidx="'+idx+'" class="cs-month">'+monthOpts+'</select>'
          + '<input type="number" class="cs-pct" data-sidx="'+idx+'" value="'+Math.round((slot.factor-1)*100)+'" min="-30" max="30" step="1" style="width:70px;"/> %'
          + '<button class="cs-del" data-sidx="'+idx+'">&#215;</button>';
        container.appendChild(row);
      });
      container.querySelectorAll(".cs-month").forEach(function(el){
        el.addEventListener("change", function(){ self._campaignSlots[Number(el.dataset.sidx)].month = Number(el.value); self._renderForecast(); });
      });
      container.querySelectorAll(".cs-pct").forEach(function(el){
        el.addEventListener("input", function(){ self._campaignSlots[Number(el.dataset.sidx)].factor = 1 + Number(el.value)/100; self._renderForecast(); });
      });
      container.querySelectorAll(".cs-del").forEach(function(el){
        el.addEventListener("click", function(){ self._campaignSlots.splice(Number(el.dataset.sidx),1); self._renderCampaignSlots(); self._renderForecast(); });
      });
    }

    _updateExpertMape() {
      var data = this._getWorkingData();
      var bt = runBacktest(data, 6, this._hwParams, this._dhParams);
      var el = this._shadowRoot.getElementById("expertMape");
      if (bt.hw) {
        el.innerHTML = 'MAPE HW en backtest: <strong>'+fmt(bt.hw.mape,1)+'%</strong> &nbsp;|&nbsp; DH: <strong>'+(bt.dh?fmt(bt.dh.mape,1)+'%':'—')+'</strong>';
      }
    }

    _autoCalibrate() {
      var data = this._getWorkingData();
      var alphas=[0.1,0.2,0.3,0.4,0.5,0.6], betas=[0.05,0.1,0.15,0.2], gammas=[0.1,0.2,0.3,0.4];
      var bestMape=Infinity, bestA=0.4, bestB=0.1, bestG=0.3;
      var holdout=6, train=data.slice(0,data.length-holdout), actual=data.slice(data.length-holdout);
      for (var ai=0;ai<alphas.length;ai++){
        for (var bi=0;bi<betas.length;bi++){
          for (var gi=0;gi<gammas.length;gi++){
            var fc = hwMultiplicative(train,alphas[ai],betas[bi],gammas[gi],holdout);
            if (!fc) continue;
            var mape=0;
            for (var h=0;h<holdout;h++) mape+=Math.abs((actual[h]-fc[h])/actual[h]);
            mape/=holdout;
            if (mape<bestMape){bestMape=mape;bestA=alphas[ai];bestB=betas[bi];bestG=gammas[gi];}
          }
        }
      }
      this._hwParams = { alpha:bestA, beta:bestB, gamma:bestG };
      this._shadowRoot.getElementById("hwAlpha").value = bestA;
      this._shadowRoot.getElementById("hwAlphaVal").textContent = bestA.toFixed(2).replace(".",",");
      this._shadowRoot.getElementById("hwBeta").value = bestB;
      this._shadowRoot.getElementById("hwBetaVal").textContent = bestB.toFixed(2).replace(".",",");
      this._shadowRoot.getElementById("hwGamma").value = bestG;
      this._shadowRoot.getElementById("hwGammaVal").textContent = bestG.toFixed(2).replace(".",",");
      this._shadowRoot.getElementById("autoCalResult").textContent = "Óptimo: α="+bestA+" β="+bestB+" γ="+bestG+" → MAPE "+fmt(bestMape*100,1)+"%";
      this._renderForecast();
      this._showToast("Auto-calibración HW completada — MAPE óptimo: "+fmt(bestMape*100,1)+"%");
    }

    _runGoalSeek() {
      var target = Number(this._shadowRoot.getElementById("goalTarget").value) || 0;
      var lever = this._shadowRoot.getElementById("goalLever").value;
      var origBus = JSON.parse(JSON.stringify(this._bus));
      var self = this;

      function evalFactor(f){
        self._bus.forEach(function(b, i){
          if (lever === "vol") b.paxK = Math.min(origBus[i].paxK * f, origBus[i].maxPaxK);
          if (lever === "asp") b.asp  = Math.min(origBus[i].asp  * f, origBus[i].maxAsp);
          if (lever === "dig") b.digitalShare = Math.min(origBus[i].digitalShare + (100 - origBus[i].digitalShare) * f, 100);
        });
        return self._calcTotals().totMc1;
      }

      var lo=0.5, hi=2.0;
      if (lever === "dig") { lo=0; hi=1; }
      var result = null;
      for (var iter=0; iter<60; iter++){
        var mid=(lo+hi)/2, val=evalFactor(mid);
        if (Math.abs(val-target) < 10) { result=mid; break; }
        // For digital: higher f → more digital → lower MC I (inverse relationship)
        if (lever === "dig") { if (val < target) hi=mid; else lo=mid; }
        else { if (val < target) lo=mid; else hi=mid; }
      }
      this._bus = JSON.parse(JSON.stringify(origBus));

      var resultEl = this._shadowRoot.getElementById("goalResult");
      var applyBtn = this._shadowRoot.getElementById("btnGoalApply");
      if (result === null) {
        var rangeMsg = lever === "dig" ? "para ningún nivel de digitalización" : "en el rango [0,5×–2,0×]";
        resultEl.textContent = "No se encontró solución " + rangeMsg + ". Ajusta el objetivo.";
        resultEl.classList.add("show");
        applyBtn.style.display = "none";
        this._lastGoalSolution = null;
        return;
      }

      this._lastGoalSolution = { factor:result, lever:lever, origBus:origBus };
      var mc1Final = evalFactor(result);
      this._bus = JSON.parse(JSON.stringify(origBus)); // restore again

      var pct = lever === "dig" ? (result*100).toFixed(0) : ((result-1)*100).toFixed(1);
      var sign = (result >= 1) ? "+" : "";
      var leverLabel = lever==="vol" ? "Volumen Pax" : lever==="asp" ? "Tarifa Media ASP" : "Mix Digital";
      var totPax = this._bus.reduce(function(s,b){ return s + Math.min(b.paxK * (lever==="vol"?result:1), b.maxPaxK); }, 0);

      resultEl.innerHTML = "Necesitas <strong>"+(lever==="dig"?pct+"% digital promedio":sign+pct+"% en "+leverLabel)
        +"</strong> → "+fmt(totPax,0)+"k pax totales / MC I: "+fmt(mc1Final,0)+" k€";
      resultEl.classList.add("show");
      applyBtn.style.display = "inline-block";
    }

    _applyGoalSolution() {
      if (!this._lastGoalSolution) return;
      var sol = this._lastGoalSolution;
      var f = sol.factor, lever = sol.lever, orig = sol.origBus;
      var self = this;
      this._bus.forEach(function(b, i){
        if (lever === "vol") b.paxK = Math.min(orig[i].paxK * f, orig[i].maxPaxK);
        if (lever === "asp") b.asp  = Math.min(orig[i].asp  * f, orig[i].maxAsp);
        if (lever === "dig") b.digitalShare = Math.min(orig[i].digitalShare + (100-orig[i].digitalShare)*f, 100);
      });
      this._render();
      this._showToast("Solución Goal Seek aplicada al simulador");
      this._dispatch("onChange");
    }

    _showToast(m) {
      var t = this._shadowRoot.getElementById("toastMsg");
      t.textContent = m; t.classList.add("show");
      setTimeout(function(){ t.classList.remove("show"); }, 2600);
    }
    _dispatch(name) { this.dispatchEvent(new CustomEvent(name, { detail:{ bu:this._lastChangedBu } })); }

    getBuVolume(buId)       { var b = this._bus.find(function(x){return x.id===buId;}); return b ? b.paxK * 1000 : 0; }
    getBuAsp(buId)          { var b = this._bus.find(function(x){return x.id===buId;}); return b ? Math.round(b.asp * (1 + this._props.cogsInflation * this._props.passThrough)) : 0; }
    getBuMc1(buId)          { var t = this._calcTotals().perBu.find(function(x){return x.id===buId;}); return t ? Math.round(t.mc1) : 0; }
    getTotalMc1()           { return Math.round(this._calcTotals().totMc1); }
    getForecastTotal12m()   {
      var data = this._getWorkingData();
      var fc = hwMultiplicative(data, this._hwParams.alpha, this._hwParams.beta, this._hwParams.gamma, 12);
      if (!fc) return 0;
      var baseTtv = this._calcTotals().totTtv;
      var histAvg = data.reduce(function(s,v){return s+v;},0) / data.length;
      var sf = histAvg > 0 ? baseTtv / (histAvg * 12) : 1;
      return Math.round(fc.reduce(function(s,v){return s+v*sf;},0));
    }
    getBestAlgorithm()      { return this._bestAlgo; }
    getBestMAPE()           {
      var data = this._getWorkingData();
      var bt = runBacktest(data, 6, this._hwParams, this._dhParams);
      return bt[this._bestAlgo] ? parseFloat(bt[this._bestAlgo].mape.toFixed(2)) : 0;
    }
    getSeasonalIndex(monthIdx) {
      var sf = getSeasonalFactors(this._getWorkingData());
      return parseFloat((sf[monthIdx % 12] || 1).toFixed(4));
    }
  }

  if (!customElements.get("com-veci-margin-simulator-2-x")) {
    customElements.define("com-veci-margin-simulator-2-x", VeciMarginSimulator);
  }
})();
