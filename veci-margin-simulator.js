(function () {
  var VERSION = "3.7.5";
  var TAG_NAME = "com-veci-margin-simulator-v3";

  function fmt(n, d) {
    if (n == null || isNaN(n)) return "0";
    return Number(n).toLocaleString("es-ES", {
      minimumFractionDigits: d != null ? d : 0,
      maximumFractionDigits: d != null ? d : 0
    });
  }

  function escHtml(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  var SAP_LOGO_SVG = '<svg width="64" height="32" viewBox="0 0 64 32" xmlns="http://www.w3.org/2000/svg">'
    + '<rect width="64" height="32" rx="5" fill="#005BD3"/>'
    + '<text x="32" y="22" text-anchor="middle" fill="white" font-size="16" font-weight="700" font-family="Arial,Helvetica,sans-serif" letter-spacing="1">SAP</text>'
    + '</svg>';

  var HIST_TTV = [17043,17210,22915,24892,19876,26143,32847,36012,25934,21687,16234,25403,
                  17840,17654,24180,25714,21453,27561,34238,37645,27312,22948,17089,26711];
  var OUTLIER_IDX = [10];
  var HIST_LABELS = ["Ene24","Feb24","Mar24","Abr24","May24","Jun24","Jul24","Ago24","Sep24","Oct24","Nov24","Dic24",
                     "Ene25","Feb25","Mar25","Abr25","May25","Jun25","Jul25","Ago25","Sep25","Oct25","Nov25","Dic25"];
  var FCST_LABELS = (function(){
    var months=["Ene","Feb","Mar","Abr","May","Jun","Jul","Ago","Sep","Oct","Nov","Dic"], out=[];
    for(var h=0;h<300;h++){out.push(months[h%12]+(2026+Math.floor(h/12)).toString().slice(2));}
    return out;
  })();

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

  var DEFAULT_CHANNELS = [
    { id:"CH_OFI", name:"Oficina Física",  takeRate:0.155, color:"#0a2e5c", core:true },
    { id:"CH_WEB", name:"Web / App",       takeRate:0.105, color:"#0070f2", core:true },
    { id:"CH_B2B", name:"XML / B2B",       takeRate:0.080, color:"#008282", core:false }
  ];

  var DEFAULT_BUS = [
    { id:"BU1", name:"Vacacional & Red Oficinas",  active:true, core:true, paxK:140, maxPaxK:250, asp:950, maxAsp:1600, channelMix:{ CH_OFI:75, CH_WEB:25, CH_B2B:0 } },
    { id:"BU2", name:"Viajes Corporativos",        active:true, core:true, paxK:180, maxPaxK:300, asp:420, maxAsp:800,  channelMix:{ CH_OFI:35, CH_WEB:50, CH_B2B:15 } },
    { id:"BU3", name:"Tour Operadores",            active:true, core:true, paxK:65,  maxPaxK:140, asp:780, maxAsp:1400, channelMix:{ CH_OFI:55, CH_WEB:35, CH_B2B:10 } },
    { id:"BU4", name:"Banco de Camas (XML/B2B)",   active:true, core:true, paxK:110, maxPaxK:220, asp:240, maxAsp:500,  channelMix:{ CH_OFI:8,  CH_WEB:12, CH_B2B:80 } }
  ];

  var ALGO_COLORS = { hw:"#0070f2", dh:"#008282", ols:"#d98200", wma:"#107e3e", ens:"#7b1fa2" };
  var ALGO_NAMES  = { hw:"Holt-Winters", dh:"Damped Holt", ols:"OLS Estacional", wma:"WMA Estacional", ens:"Ensemble" };
  var MONTH_NAMES = ["Ene","Feb","Mar","Abr","May","Jun","Jul","Ago","Sep","Oct","Nov","Dic"];
  var EXTRA_COLORS = ["#7b1fa2","#d98200","#107e3e","#c62828","#00695c","#283593"];

  var ALL_LABELS = HIST_LABELS.concat(FCST_LABELS);

  function mkBezier(pts) {
    if (pts.length < 2) return "";
    var d = "M " + pts[0][0].toFixed(1) + "," + pts[0][1].toFixed(1);
    for (var i = 1; i < pts.length; i++) {
      var p0 = pts[Math.max(0,i-2)], p1 = pts[i-1], p2 = pts[i], p3 = pts[Math.min(pts.length-1,i+1)];
      var cp1x = p1[0]+(p2[0]-p0[0])/6, cp1y = p1[1]+(p2[1]-p0[1])/6;
      var cp2x = p2[0]-(p3[0]-p1[0])/6, cp2y = p2[1]-(p3[1]-p1[1])/6;
      d += " C "+cp1x.toFixed(1)+","+cp1y.toFixed(1)+" "+cp2x.toFixed(1)+","+cp2y.toFixed(1)+" "+p2[0].toFixed(1)+","+p2[1].toFixed(1);
    }
    return d;
  }

  var template = document.createElement("template");
  template.innerHTML = `
    <style>
      :host { display:block; position:relative; font-family:'72','Segoe UI',Roboto,Helvetica,Arial,sans-serif; color:#1d2d3e; background:#f5f7fa; box-sizing:border-box; height:100%; overflow-y:auto; padding:16px; }
      * { box-sizing:border-box; }
      .sap-shell { background:#1b2a3b; color:#fff; border-radius:10px 10px 0 0; }
      .sap-shell-top { display:flex; align-items:center; justify-content:space-between; padding:0 16px; min-height:46px; flex-wrap:wrap; gap:8px; border-bottom:1px solid rgba(255,255,255,0.12); }
      .sap-shell-left { display:flex; align-items:center; gap:14px; }
      .sap-product-name { font-size:14px; font-weight:600; color:#fff; border-left:1px solid rgba(255,255,255,0.22); padding-left:14px; }
      .sap-product-name span { font-size:10.5px; font-weight:400; color:#8ba7c2; display:block; margin-top:1px; }
      .sap-shell-right { display:flex; gap:6px; align-items:center; flex-wrap:wrap; }
      .sap-subbar { background:linear-gradient(90deg,#0a2e5c 0%,#006666 100%); padding:7px 16px; border-radius:0 0 10px 10px; margin-bottom:10px; display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:6px; }
      .sap-subbar-title { font-size:12px; color:#c8f0ee; font-weight:500; }
      .sap-version-badge { background:rgba(255,255,255,0.16); color:#fff; font-size:10px; font-weight:700; padding:2px 8px; border-radius:10px; border:1px solid rgba(255,255,255,0.25); }
      .btn { border:none; border-radius:6px; padding:6px 11px; font-size:11px; font-weight:600; cursor:pointer; transition:all 0.15s; }
      .btn-reset { background:rgba(255,255,255,0.14); color:#fff; border:1px solid rgba(255,255,255,0.28); }
      .btn-sync  { background:#0070f2; color:#fff; }
      .btn-add   { background:#107e3e; color:#fff; }
      .btn-ghost { background:#fff; color:#0a2e5c; border:1px solid #c5d0db; }
      .btn-ghost:hover { background:#eef4fb; }
      .btn-hor-active { background:#0a2e5c !important; color:#fff !important; border-color:#0a2e5c !important; }
      .btn-danger { background:#fff; color:#bb0000; border:1px solid #f0c0c0; padding:3px 7px; font-size:10.5px; border-radius:4px; cursor:pointer; }
      .btn-danger:hover { background:#fdecec; }
      .card-box { background:#fff; border:1px solid #d9e0e8; border-radius:8px; padding:12px 14px; margin-bottom:10px; }
      .section-header { font-size:13px; font-weight:700; color:#0a2e5c; margin-bottom:8px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; }
      .params-bar { display:flex; gap:14px; align-items:center; flex-wrap:wrap; background:#fff; border:1px solid #d9e0e8; border-radius:8px; padding:9px 14px; margin-bottom:10px; font-size:12px; }
      .params-bar label { display:flex; align-items:center; gap:6px; font-weight:600; color:#3b4a5c; }
      .param-input { width:62px; padding:3px 7px; border:1px solid #b0bec5; border-radius:5px; font-weight:700; text-align:right; color:#0a2e5c; }
      .scen-controls { display:flex; gap:8px; flex-wrap:wrap; align-items:center; margin-bottom:8px; }
      .scen-controls input { padding:5px 9px; border:1px solid #b0bec5; border-radius:5px; font-size:12px; min-width:190px; }
      .data-table { width:100%; border-collapse:collapse; font-size:11.5px; margin-top:6px; }
      .data-table th { background:#f0f4f8; text-align:left; padding:6px 9px; font-weight:700; color:#3b4a5c; border-bottom:2px solid #d9e0e8; }
      .data-table td { padding:6px 9px; border-bottom:1px solid #eef2f6; }
      .pos { color:#107e3e; font-weight:700; }
      .neg { color:#bb0000; font-weight:700; }
      .inline-form { display:none; background:#f8fafc; border:1px solid #d9e0e8; border-radius:7px; padding:10px 12px; margin-top:8px; gap:10px; flex-wrap:wrap; align-items:flex-end; }
      .inline-form.open { display:flex; }
      .inline-form label { display:flex; flex-direction:column; gap:3px; font-size:11px; font-weight:600; color:#3b4a5c; }
      .inline-form input, .inline-form select { padding:5px 8px; border:1px solid #b0bec5; border-radius:5px; font-size:12px; }
      .ch-list { display:flex; gap:8px; flex-wrap:wrap; }
      .ch-pill { display:flex; align-items:center; gap:6px; background:#f8fafc; border:1px solid #d9e0e8; border-left:4px solid #0070f2; border-radius:6px; padding:5px 9px; font-size:11.5px; }
      .ch-pill input { width:52px; padding:2px 5px; border:1px solid #c5d0db; border-radius:4px; font-size:11px; text-align:right; font-weight:700; }
      .kpi-strip { display:grid; grid-template-columns:repeat(4,1fr); gap:10px; margin-bottom:10px; }
      .kpi-card { background:#fff; border:1px solid #d9e0e8; border-radius:8px; padding:11px 13px; border-top:3px solid #0070f2; }
      .kpi-card.teal { border-top-color:#008282; }
      .kpi-card.emerald { border-top-color:#107e3e; }
      .kpi-card.gold { border-top-color:#d98200; }
      .kpi-label { font-size:10.5px; text-transform:uppercase; color:#5b6b7c; font-weight:600; margin-bottom:3px; }
      .kpi-value { font-size:19px; font-weight:700; color:#0a2e5c; }
      .kpi-sub   { font-size:10.5px; color:#5b6b7c; margin-top:2px; }
      .bu-grid { display:grid; grid-template-columns:repeat(2,1fr); gap:12px; margin-bottom:10px; }
      @media (max-width:850px) { .kpi-strip { grid-template-columns:repeat(2,1fr); } .bu-grid { grid-template-columns:1fr; } }
      .bu-card { background:#fff; border:1px solid #d9e0e8; border-radius:9px; padding:13px 14px; transition:opacity 0.15s; }
      .bu-card.inactive { opacity:0.52; background:#f9fafb; }
      .bu-head { display:flex; justify-content:space-between; align-items:center; margin-bottom:9px; border-bottom:1px solid #eef2f6; padding-bottom:7px; gap:6px; }
      .bu-title { font-size:13.5px; font-weight:700; color:#0a2e5c; display:flex; align-items:center; gap:6px; }
      .bu-badge { background:#e8f2ff; color:#0070f2; font-size:10.5px; font-weight:700; padding:2px 7px; border-radius:12px; }
      .slider-row { margin-bottom:7px; }
      .slider-label { display:flex; justify-content:space-between; font-size:11.5px; margin-bottom:2px; }
      .slider-label strong { color:#0070f2; }
      input[type="range"] { width:100%; accent-color:#0070f2; cursor:pointer; }
      .ch-mix-box { background:#f8fafc; border:1px solid #e6ecf2; border-radius:6px; padding:7px 9px; margin:7px 0; }
      .ch-mix-title { font-size:10.5px; font-weight:700; color:#3b4a5c; margin-bottom:5px; display:flex; justify-content:space-between; }
      .ch-bar { display:flex; height:6px; border-radius:3px; overflow:hidden; margin-bottom:6px; background:#e0e6ed; }
      .ch-slider-row { display:grid; grid-template-columns:110px 1fr 44px; gap:6px; align-items:center; font-size:11px; margin-bottom:3px; }
      .bu-metrics { display:grid; grid-template-columns:repeat(3,1fr); gap:6px; background:#f8fafc; padding:7px; border-radius:6px; text-align:center; margin-top:6px; }
      .m-lbl { font-size:9.5px; color:#5b6b7c; text-transform:uppercase; }
      .m-val { font-size:12px; font-weight:700; color:#0a2e5c; }
      .algo-row { display:flex; flex-wrap:wrap; gap:8px; margin-bottom:10px; }
      .algo-chip { display:flex; align-items:center; gap:5px; padding:5px 10px; border-radius:16px; border:1.5px solid; cursor:pointer; font-size:11px; font-weight:600; opacity:0.5; }
      .algo-chip.active { opacity:1; }
      .algo-dot { width:8px; height:8px; border-radius:50%; display:inline-block; }
      .best-badge { background:#107e3e; color:#fff; font-size:9.5px; font-weight:700; padding:2px 7px; border-radius:10px; margin-left:6px; }
      .collapse-btn { background:none; border:1px solid #c5d0db; border-radius:4px; padding:3px 10px; font-size:11px; cursor:pointer; color:#3b4a5c; }
      .expert-panel, .calendar-panel { display:none; padding-top:12px; border-top:1px solid #eef2f6; margin-top:10px; }
      .expert-panel.open, .calendar-panel.open { display:block; }
      .param-row { display:grid; grid-template-columns:85px 1fr 48px; gap:8px; align-items:center; margin-bottom:8px; font-size:11.5px; }
      .param-row label { font-weight:600; color:#3b4a5c; }
      .param-row .pval { font-weight:700; color:#0070f2; text-align:right; font-size:12px; }
      .goal-row { display:flex; gap:10px; flex-wrap:wrap; align-items:flex-end; margin-bottom:8px; }
      .goal-row label { font-size:11.5px; font-weight:600; color:#3b4a5c; display:flex; flex-direction:column; gap:4px; }
      .goal-row input, .goal-row select { padding:5px 8px; border:1px solid #b0bec5; border-radius:5px; font-size:12px; }
      .goal-result { background:#e8f2ff; border:1px solid #c0d8f5; border-radius:6px; padding:8px 12px; font-size:12px; color:#0a2e5c; font-weight:600; margin-top:8px; display:none; }
      .goal-result.show { display:block; }
      .decomp-row { display:grid; grid-template-columns:1fr 1fr; gap:12px; margin-top:10px; }
      .toggle-btn { padding:4px 12px; border:1px solid #c5d0db; border-radius:12px; background:#f8fafc; font-size:11px; cursor:pointer; font-weight:600; }
      .toggle-btn.active { background:#0070f2; color:#fff; border-color:#0070f2; }
      .apply-btn { padding:4px 10px; border:1px solid #0070f2; border-radius:4px; background:#fff; color:#0070f2; font-size:11px; cursor:pointer; font-weight:600; }
      .apply-btn:hover { background:#0070f2; color:#fff; }
      .btn-auto { background:#005BD3; color:#fff; border:none; border-radius:5px; padding:5px 12px; font-size:11px; font-weight:600; cursor:pointer; }
      .toast { position:absolute; bottom:16px; right:16px; background:#0a2e5c; color:#fff; padding:9px 15px; border-radius:6px; font-size:12px; opacity:0; transition:opacity 0.25s; pointer-events:none; z-index:999; }
      .toast.show { opacity:1; }
      .btn-help { background:rgba(255,255,255,0.14); color:#fff; border:1px solid rgba(255,255,255,0.28); border-radius:50%; width:28px; height:28px; display:flex; align-items:center; justify-content:center; font-size:14px; font-weight:700; cursor:pointer; padding:0; }
      .btn-help:hover { background:rgba(255,255,255,0.3); }
      .help-overlay { display:none; position:fixed; inset:0; background:rgba(10,46,92,0.72); z-index:9999; overflow-y:auto; padding:30px 20px; }
      .help-overlay.open { display:block; }
      .help-panel { background:#fff; border-radius:12px; max-width:720px; margin:0 auto; padding:24px 28px; }
      .help-panel h2 { font-size:16px; color:#0a2e5c; margin:0 0 16px; border-bottom:2px solid #0070f2; padding-bottom:8px; display:flex; justify-content:space-between; align-items:center; }
      .help-section { margin-bottom:16px; }
      .help-section h3 { font-size:12.5px; color:#005BD3; font-weight:700; margin:0 0 6px; }
      .help-section p, .help-section li { font-size:11.5px; color:#3b4a5c; margin:0 0 4px; line-height:1.6; }
      .help-section ul { padding-left:18px; margin:4px 0; }
      .date-nav-bar { display:flex; gap:12px; align-items:center; flex-wrap:wrap; margin-bottom:8px; padding:5px 0; font-size:11.5px; }
      .date-nav-bar label { font-weight:600; color:#3b4a5c; display:flex; align-items:center; gap:5px; }
      .date-nav-bar select { padding:3px 8px; border:1px solid #b0bec5; border-radius:4px; font-size:11.5px; background:#fff; }
      .scen-rename-form { display:none; background:#fffde7; border:1px solid #ffe082; border-radius:6px; padding:7px 10px; margin-top:6px; gap:8px; align-items:center; flex-wrap:wrap; font-size:11.5px; }
      .scen-rename-form.open { display:flex; }
      .obj-grid { display:grid; grid-template-columns:repeat(3,1fr); gap:10px; margin-bottom:4px; }
      @media (max-width:700px) { .obj-grid { grid-template-columns:repeat(2,1fr); } }
      .obj-card { background:#fff; border:1px solid #d9e0e8; border-radius:8px; padding:11px 13px; }
      .obj-name { font-size:10.5px; color:#5b6b7c; font-weight:600; text-transform:uppercase; margin-bottom:4px; display:flex; align-items:center; gap:5px; }
      .obj-current { font-size:16px; font-weight:700; color:#0a2e5c; }
      .obj-target { font-size:11px; color:#5b6b7c; margin-top:2px; }
      .obj-semaphore { display:inline-block; width:9px; height:9px; border-radius:50%; flex-shrink:0; }
      .obj-semaphore.green { background:#107e3e; }
      .obj-semaphore.amber { background:#d98200; }
      .obj-semaphore.red   { background:#bb0000; }
      .obj-controls { display:flex; gap:8px; flex-wrap:wrap; align-items:flex-end; margin-top:8px; }
      .obj-controls label { font-size:11px; font-weight:600; color:#3b4a5c; display:flex; flex-direction:column; gap:3px; }
      .obj-controls input, .obj-controls select { padding:4px 7px; border:1px solid #b0bec5; border-radius:4px; font-size:11.5px; }
      .section-desc { font-size:11px; color:#6b7c8e; margin:-4px 0 10px; line-height:1.55; }
      .scen-table { width:100%; border-collapse:collapse; font-size:11.5px; margin-top:6px; }
      .scen-table th { background:#f0f4f8; text-align:left; padding:6px 9px; font-weight:700; color:#3b4a5c; border-bottom:2px solid #d9e0e8; font-size:11px; }
      .scen-table td { padding:7px 9px; border-bottom:1px solid #eef2f6; vertical-align:middle; }
      .scen-table tr.scen-current td { background:#f0f7ff; font-weight:700; }
      .scen-table tr.scen-editing td { background:#fff9e6; outline:2px solid #d98200; }
      .scen-table tr:not(.scen-current):hover td { background:#f8fafc; cursor:pointer; }
      .scen-action-row { display:flex; gap:4px; }
      .scen-editing-banner { background:#fff3cd; border:1px solid #ffc107; border-radius:6px; padding:7px 12px; margin-bottom:8px; display:none; font-size:12px; font-weight:600; color:#856404; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap; }
      .scen-editing-banner.show { display:flex; }
      .kpi-allcmp { margin-top:6px; overflow-x:auto; }
      .kpi-allcmp table { width:100%; border-collapse:collapse; font-size:11px; }
      .kpi-allcmp th { background:#f0f4f8; padding:5px 8px; font-weight:700; color:#3b4a5c; border-bottom:1px solid #d9e0e8; text-align:right; }
      .kpi-allcmp th:first-child { text-align:left; }
      .kpi-allcmp td { padding:4px 8px; border-bottom:1px solid #f0f4f8; text-align:right; }
      .kpi-allcmp td:first-child { text-align:left; font-weight:600; color:#0a2e5c; }
      .campaign-card { background:#f8fafc; border:1px solid #d9e0e8; border-radius:7px; padding:10px 12px; margin-bottom:8px; }
      .campaign-card-head { display:flex; justify-content:space-between; align-items:center; margin-bottom:7px; }
      .campaign-card-head strong { font-size:12px; color:#0a2e5c; }
      .campaign-fields { display:grid; grid-template-columns:repeat(2,1fr); gap:8px; font-size:11px; }
      .campaign-fields label { font-weight:600; color:#3b4a5c; display:flex; flex-direction:column; gap:3px; }
      .campaign-fields input, .campaign-fields select { padding:4px 7px; border:1px solid #b0bec5; border-radius:4px; font-size:11.5px; }
      .expert-param-desc { font-size:10.5px; color:#6b7c8e; font-style:italic; margin-top:-5px; margin-bottom:8px; padding-left:4px; }
      .expert-param-group { background:#f8fafc; border:1px solid #e6ecf2; border-radius:6px; padding:10px 12px; margin-bottom:10px; }
      .expert-param-group h4 { font-size:12px; font-weight:700; color:#0a2e5c; margin:0 0 8px; border-bottom:1px solid #d9e0e8; padding-bottom:5px; }
      .cvar-list { display:flex; flex-direction:column; gap:7px; margin-bottom:8px; }
      .cvar-row { display:grid; grid-template-columns:18px 1fr 90px 72px 72px auto; gap:8px; align-items:center; background:#f8fafc; border:1px solid #d9e0e8; border-radius:6px; padding:7px 10px; font-size:11.5px; }
      .cvar-impact { font-weight:700; text-align:right; font-size:11px; white-space:nowrap; }
      .cvar-empty { font-size:11.5px; color:#8899aa; padding:6px 0; }
      .joule-btn { background:linear-gradient(135deg,#7c3aed 0%,#06b6d4 100%); color:#fff; border:none; border-radius:7px; padding:5px 11px; font-size:12px; font-weight:700; cursor:pointer; display:inline-flex; align-items:center; gap:5px; letter-spacing:0.3px; transition:opacity 0.15s,transform 0.1s; }
      .joule-btn:hover { opacity:0.88; transform:scale(1.03); }
      .joule-diamond { font-size:15px; line-height:1; }
      .joule-panel { position:absolute; top:54px; right:16px; width:340px; background:#fff; border:1px solid #c5d0db; border-radius:12px; box-shadow:0 10px 36px rgba(10,46,92,0.2); display:flex; flex-direction:column; z-index:9999; overflow:hidden; }
      .joule-panel.j-hidden { display:none; }
      .joule-header { background:linear-gradient(135deg,#7c3aed 0%,#06b6d4 100%); color:#fff; padding:11px 14px; display:flex; justify-content:space-between; align-items:center; }
      .joule-header-title { font-size:13px; font-weight:700; display:flex; align-items:center; gap:7px; }
      .joule-close-btn { background:rgba(255,255,255,0.18); border:none; color:#fff; font-size:14px; cursor:pointer; border-radius:5px; width:24px; height:24px; display:flex; align-items:center; justify-content:center; }
      .joule-close-btn:hover { background:rgba(255,255,255,0.32); }
      .joule-history { overflow-y:auto; padding:10px 12px; display:flex; flex-direction:column; gap:7px; min-height:60px; max-height:330px; }
      .joule-msg { max-width:90%; padding:8px 11px; border-radius:10px; font-size:11.5px; line-height:1.52; }
      .joule-msg-user { align-self:flex-end; background:#0070f2; color:#fff; border-bottom-right-radius:3px; }
      .joule-msg-bot  { align-self:flex-start; background:#f0f4f8; color:#1d2d3e; border-bottom-left-radius:3px; }
      .joule-msg-bot strong { color:#0a2e5c; }
      .joule-input-row { display:flex; padding:9px 12px; gap:7px; border-top:1px solid #eef2f6; background:#fafbfc; }
      .joule-input { flex:1; padding:7px 10px; border:1px solid #b0bec5; border-radius:7px; font-size:12px; outline:none; font-family:inherit; }
      .joule-input:focus { border-color:#7c3aed; box-shadow:0 0 0 2px rgba(124,58,237,0.12); }
      .joule-send-btn { background:linear-gradient(135deg,#7c3aed,#06b6d4); color:#fff; border:none; border-radius:7px; padding:7px 12px; font-size:14px; cursor:pointer; }
      .joule-send-btn:hover { opacity:0.88; }
      .joule-gear-btn { background:rgba(255,255,255,0.14); border:none; color:#fff; font-size:13px; cursor:pointer; border-radius:5px; width:24px; height:24px; display:flex; align-items:center; justify-content:center; }
      .joule-gear-btn:hover { background:rgba(255,255,255,0.32); }
      .joule-ai-badge { font-size:9.5px; padding:2px 7px; border-radius:8px; font-weight:700; margin-left:5px; vertical-align:middle; }
      .joule-ai-badge.on  { background:#dcfce7; color:#166534; }
      .joule-ai-badge.off { background:rgba(255,255,255,0.15); color:rgba(255,255,255,0.75); }
      .joule-cfg-pane { display:none; background:#f8fafc; border-bottom:1px solid #eef2f6; padding:10px 12px; flex-direction:column; gap:7px; }
      .joule-cfg-pane.open { display:flex; }
      .joule-cfg-pane label { font-size:11px; font-weight:600; color:#3b4a5c; display:flex; flex-direction:column; gap:3px; }
      .joule-cfg-pane input, .joule-cfg-pane select { padding:5px 8px; border:1px solid #b0bec5; border-radius:5px; font-size:12px; }
      .joule-cfg-note { font-size:10px; color:#6b7c8e; font-style:italic; }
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
          <button class="joule-btn" id="btnJoule"><span class="joule-diamond">&#9670;</span> Joule</button>
          <button class="btn-help" id="btnHelp" title="Ayuda — c&oacute;mo usar este widget">?</button>
          <button class="btn btn-reset" id="btnReset">Restaurar Base</button>
          <button class="btn btn-sync" id="btnSync">Sincronizar VECI_FIN_PNL</button>
        </div>
      </div>
      <div class="sap-subbar">
        <span class="sap-subbar-title">Escenarios Din&aacute;micos &middot; Multicanal &middot; Nuevas BUs &middot; Forecast Predictivo</span>
        <span class="sap-version-badge" id="vBadge">v3.0.0</span>
      </div>
    </div>

    <div class="joule-panel j-hidden" id="joulePanel">
      <div class="joule-header">
        <div class="joule-header-title"><span style="font-size:18px;line-height:1;">&#9670;</span> Joule<span class="joule-ai-badge off" id="jouleAiBadge">Base</span></div>
        <div style="display:flex;gap:4px;align-items:center;">
          <button class="joule-gear-btn" id="jouleCfgBtn" title="Configurar modelo IA">&#9881;</button>
          <button class="joule-close-btn" id="jouleClose">&#10005;</button>
        </div>
      </div>
      <div class="joule-cfg-pane" id="jouleCfgPane">
        <div style="font-size:11px;font-weight:700;color:#0a2e5c;margin-bottom:2px;">&#9679; SAP BTP AI Core</div>
        <label>Client ID:
          <input type="text" id="jouleAiClientId" placeholder="sb-xxxx...!bXXX|aicore!bXXX" style="font-size:10px;"/>
        </label>
        <label>Client Secret:
          <input type="password" id="jouleAiKeyIn" placeholder="xxxx-xxxx-xxxx...$xxxx"/>
        </label>
        <label>Auth URL:
          <input type="text" id="jouleAiAuthUrl" placeholder="https://xxxx.authentication.eu10.hana.ondemand.com" style="font-size:10px;"/>
        </label>
        <label>Deployment ID:
          <input type="text" id="jouleAiDeployId" placeholder="d0xxxxxxxxxxxxxxxx"/>
        </label>
        <div class="joule-cfg-note">&#128274; Guardado solo en memoria de sesi&oacute;n &mdash; nunca persiste ni se env&iacute;a a terceros.</div>
        <div style="display:flex;gap:7px;align-items:center;margin-top:2px;">
          <button class="btn btn-add" id="btnJouleAiSave">Activar IA SAP</button>
          <button class="btn btn-ghost" id="btnJouleAiOff" style="font-size:11px;">Desactivar</button>
        </div>
      </div>
      <div class="joule-history" id="jouleHistory"></div>
      <div class="joule-input-row">
        <input type="text" class="joule-input" id="jouleInput" placeholder="Pregunta o da una orden&hellip;"/>
        <button class="joule-send-btn" id="jouleSend">&#9658;</button>
      </div>
    </div>

    <div class="params-bar">
      <label>Inflaci&oacute;n COGS: <input type="number" id="cogsInflationInput" class="param-input" value="0" min="-15" max="30" step="0.5"/>%</label>
      <label>Pass-Through: <input type="number" id="passThroughInput" class="param-input" value="50" min="0" max="100" step="5"/>%</label>
      <label>Comisi&oacute;n Variable: <input type="number" id="commRateInput" class="param-input" value="3.5" min="0" max="15" step="0.5"/>%</label>
    </div>
    <p class="section-desc" style="padding:0 4px;margin-top:-6px;margin-bottom:10px;"><strong>Inflaci&oacute;n COGS:</strong> sube el coste de proveedores y reduce el margen. &nbsp;<strong>Pass-Through:</strong> fracción de esa subida que se traslada a tarifa (mitiga el impacto). &nbsp;<strong>Comisi&oacute;n Variable:</strong> porcentaje del TTV que va a comisiones de agencia/B2B.</p>

    <div class="card-box">
      <div class="section-header">
        <span>&#10010; Variables del Modelo</span>
        <button class="btn btn-ghost" id="btnToggleCvarForm">+ Nueva variable</button>
      </div>
      <p class="section-desc">A&ntilde;ade costes o ingresos personalizados al c&aacute;lculo de MC&nbsp;I: gastos de marketing, costes de estructura, rappeles de proveedores, overhead, etc. Cada variable activa modifica el MC&nbsp;I final y aparece como barra extra en la cascada. El tipo define la base de c&aacute;lculo del impacto.</p>
      <div class="cvar-list" id="cvarList"></div>
      <div class="inline-form" id="cvarForm">
        <label>Nombre: <input type="text" id="cvarName" style="width:180px;" placeholder="Ej. Marketing digital"/></label>
        <label>Tipo:
          <select id="cvarType">
            <option value="fixed_ke">Coste fijo (k&euro;)</option>
            <option value="pct_ttv">% sobre TTV</option>
            <option value="pct_vn">% sobre Venta Neta</option>
            <option value="pct_mc1">% sobre MC I base</option>
            <option value="income_ke">Ingreso fijo (k&euro;)</option>
          </select>
        </label>
        <label>Valor: <input type="number" id="cvarValue" value="0" min="0" max="100000" step="0.1" style="width:90px;"/></label>
        <button class="btn btn-add" id="btnAddCvar">A&ntilde;adir</button>
      </div>
    </div>

    <div class="card-box">
      <div class="section-header">
        <span>&#127919; Objetivos Comerciales</span>
        <button class="btn btn-ghost" id="btnToggleObjForm">+ Nuevo objetivo</button>
      </div>
      <p class="section-desc">Define KPIs objetivo con valor umbral. El sem&aacute;foro indica el nivel de cumplimiento actual en tiempo real: verde (≥90%), &aacute;mbar (70-90%), rojo (&lt;70%). &Uacute;til para el seguimiento de plan de negocio.</p>
      <div class="obj-grid" id="objGrid"></div>
      <div class="inline-form" id="objForm">
        <label>Nombre: <input type="text" id="objName" style="width:160px;" placeholder="ej. MC I Presupuesto"/></label>
        <label>M&eacute;trica: <select id="objMetric"><option value="mc1">MC I (k&euro;)</option><option value="ttv">TTV (k&euro;)</option><option value="pax">Pax (k)</option></select></label>
        <label>Objetivo: <input type="number" id="objValue" value="30000" min="0" step="100" style="width:100px;"/></label>
        <button class="btn btn-add" id="btnAddObj">A&ntilde;adir</button>
      </div>
    </div>

    <div class="card-box">
      <div class="section-header">
        <span>&#128203; Gestor de Escenarios</span>
        <div style="display:flex;gap:6px;align-items:center;">
          <input type="text" id="scenNameInput" placeholder="Nombre del escenario" style="padding:5px 9px;border:1px solid #b0bec5;border-radius:5px;font-size:12px;min-width:190px;"/>
          <button class="btn btn-add" id="btnSaveScenario">+ Guardar actual</button>
        </div>
      </div>
      <p class="section-desc">Captura el estado actual como un escenario con nombre. <strong>Haz clic en cualquier fila</strong> de la tabla para cargar ese escenario en los sliders y editarlo. Cuando termines de ajustar, usa <strong>&#8679; Actualizar</strong> para guardar los cambios, o <strong>Restaurar Base</strong> (barra superior) para volver al presupuesto inicial.</p>
      <div class="scen-editing-banner" id="scenEditBanner">
        <span>✏ Editando escenario: <strong id="scenEditName">—</strong> &mdash; ajusta los sliders y par&aacute;metros, luego actualiza el escenario.</span>
        <button class="btn btn-ghost" id="btnEditCancel" style="font-size:11px;">✕ Descartar</button>
      </div>
      <div class="scen-rename-form" id="scenRenForm">
        <span style="font-weight:700;color:#3b4a5c;">Renombrar:</span>
        <input type="text" id="scenRenInput" style="width:200px;" placeholder="Nuevo nombre"/>
        <button class="btn btn-add" id="btnRenConfirm">&#10003; Guardar</button>
        <button class="btn btn-ghost" id="btnRenCancel">Cancelar</button>
      </div>
      <div id="scenCompareTable"></div>
    </div>

    <div class="kpi-strip">
      <div class="kpi-card"><div class="kpi-label">TTV Bruto</div><div class="kpi-value" id="kpiTtv">0 k&euro;</div><div class="kpi-sub" id="kpiTtvDelta"></div></div>
      <div class="kpi-card teal"><div class="kpi-label">Venta Neta</div><div class="kpi-value" id="kpiNetSales">0 k&euro;</div><div class="kpi-sub" id="kpiTakeRate"></div></div>
      <div class="kpi-card emerald"><div class="kpi-label">MC I</div><div class="kpi-value" id="kpiMc1">0 k&euro;</div><div class="kpi-sub" id="kpiMc1Pct"></div></div>
      <div class="kpi-card gold"><div class="kpi-label">Pasajeros</div><div class="kpi-value" id="kpiPax">0 k</div><div class="kpi-sub" id="kpiAspAvg"></div></div>
    </div>
    <div class="card-box" id="kpiAllCmpBox" style="display:none;padding:10px 14px;">
      <div style="font-size:11.5px;font-weight:700;color:#0a2e5c;margin-bottom:4px;">Comparativa vs todos los escenarios</div>
      <p class="section-desc" style="margin-bottom:8px;">Diferencia del estado actual respecto a cada escenario guardado. Verde = mejora, rojo = deterioro.</p>
      <div class="kpi-allcmp" id="kpiAllCmp"></div>
    </div>

    <div class="card-box">
      <div class="section-header"><span>Waterfall TTV &rarr; MC I (k&euro;)</span><span style="font-size:10.5px;color:#5b6b7c;" id="wfCompareLabel"></span></div>
      <p class="section-desc">Cascada de c&oacute;mo el TTV Bruto se convierte en Margen de Contribuci&oacute;n I: se restan los costes de proveedores (COGS) para obtener la Venta Neta, y luego las comisiones de agencia para obtener el MC I final. Permite identificar de un vistazo d&oacute;nde se consume el margen.</p>
      <svg id="waterfallChart" viewBox="0 0 700 205" preserveAspectRatio="xMidYMid meet" style="width:100%;height:auto;display:block;"></svg>
    </div>

    <div class="card-box" id="pvmSection" style="display:none;">
      <div class="section-header">
        <span>PVM Bridge (&Delta;MC I)</span>
        <label style="font-size:11px;font-weight:600;color:#3b4a5c;">vs: <select id="pvmRefSelect" style="padding:3px 7px;border:1px solid #b0bec5;border-radius:4px;font-size:11px;"></select></label>
      </div>
      <p class="section-desc">Descomposici&oacute;n Precio-Volumen-Mix: explica por qu&eacute; ha cambiado el MC I respecto al escenario de referencia. <strong>Efecto Volumen</strong> = m&aacute;s/menos pasajeros. <strong>Precio</strong> = variaci&oacute;n de tarifa ASP. <strong>Mix Canal</strong> = cambio en el reparto entre canales con distinto Take-Rate. <strong>Nuevas BUs</strong> = aportaci&oacute;n de unidades de negocio nuevas. <strong>COGS</strong> = impacto de inflaci&oacute;n y comisiones. Los cinco efectos suman exactamente el &Delta;MC I total.</p>
      <svg id="pvmChart" viewBox="0 0 700 160" preserveAspectRatio="xMidYMid meet" style="width:100%;height:auto;display:block;"></svg>
    </div>

    <div class="card-box">
      <div class="section-header"><span>&#128256; Canales</span><button class="btn btn-ghost" id="btnToggleNewChannel">+ Nuevo Canal</button></div>
      <p class="section-desc">Cada canal de venta tiene un <strong>Take-Rate</strong>: porcentaje del TTV que retiene VECI como margen bruto (el resto va al proveedor como coste). El Take-Rate efectivo de cada BU se calcula como el promedio ponderado por su mix de canales.</p>
      <div class="ch-list" id="channelList"></div>
      <div class="inline-form" id="newChannelForm">
        <label>Nombre: <input type="text" id="newChName" style="width:180px;"/></label>
        <label>Take-Rate %: <input type="number" id="newChRate" value="12.5" min="1" max="40" step="0.5" style="width:80px;"/></label>
        <button class="btn btn-add" id="btnCreateChannel">A&ntilde;adir</button>
      </div>
    </div>

    <div class="card-box" style="padding:10px 14px;">
      <div class="section-header" style="margin-bottom:0;"><span>&#127970; Unidades de Negocio</span><button class="btn btn-add" id="btnToggleNewBu">+ Nueva BU</button></div>
      <p class="section-desc" style="margin-top:8px;">Cada Unidad de Negocio genera TTV = Pax × ASP. Ajusta el <strong>Pax</strong> (n&uacute;mero de pasajeros/reservas en miles) y la <strong>ASP</strong> (tarifa media por operaci&oacute;n en €). El mix de canales se auto-normaliza al 100%: cambiar un canal ajusta los dem&aacute;s proporcionalmente. Desactiva una BU con el checkbox para excluirla de todos los c&aacute;lculos.</p>
      <div class="inline-form" id="newBuForm">
        <label>Nombre: <input type="text" id="newBuName" style="width:170px;"/></label>
        <label>Pax base (k): <input type="number" id="newBuPax" value="40" min="5" max="300" step="5" style="width:85px;"/></label>
        <label>ASP (&euro;): <input type="number" id="newBuAsp" value="1100" min="50" max="4000" step="50" style="width:90px;"/></label>
        <button class="btn btn-add" id="btnCreateBu">Crear BU</button>
      </div>
    </div>

    <div class="bu-grid" id="buGrid"></div>

    <div class="card-box" style="background:#f8fafc;">
      <div class="section-header"><span>&#128269; Goal Seek Comercial</span></div>
      <p class="section-desc">¿Cu&aacute;nto necesitas subir el volumen o la tarifa para alcanzar un MC I objetivo? El motor de b&uacute;squeda binaria itera hasta encontrar el factor de ajuste exacto. Elige la <strong>palanca</strong> (Volumen Pax o Tarifa ASP) e introduce el <strong>objetivo de MC I</strong> en k€. Si hay soluci&oacute;n, pu&eacute;des aplicarla directamente a los sliders.</p>
      <div class="goal-row">
        <label>Objetivo MC I (k&euro;): <input type="number" id="goalTarget" value="38000" min="0" max="300000" step="100" style="width:110px;"/></label>
        <label>Palanca: <select id="goalLever"><option value="vol">Volumen Pax</option><option value="asp">Tarifa ASP</option></select></label>
        <button class="btn btn-sync" id="btnGoalSeek">Calcular</button>
      </div>
      <div class="goal-result" id="goalResult"></div>
      <button class="apply-btn" id="btnGoalApply" style="display:none;margin-top:6px;">Aplicar al Simulador</button>
    </div>

    <div class="card-box" id="fcstSection">
      <div class="section-header">
        <span>&#128200; Forecast &amp; Predictive Planning</span>
        <div style="display:flex;gap:8px;">
          <button class="toggle-btn" id="smoothToggle">Suavizar At&iacute;picos</button>
          <button class="toggle-btn" id="easterToggle">Sem.Santa: Off</button>
        </div>
      </div>
      <p class="section-desc">Proyecci&oacute;n mensual de TTV basada en datos hist&oacute;ricos de 24 meses. Activa uno o m&uacute;ltiples <strong>algoritmos</strong> para ver sus proyecciones superpuestas &mdash; la l&iacute;nea continua gruesa indica el que mejor ajuste tiene (menor MAPE). <strong>Suavizar At&iacute;picos</strong> reemplaza valores anómalos por interpolaci&oacute;n. <strong>Sem.Santa M&oacute;vil</strong> traslada el efecto estacional de Semana Santa entre marzo y abril seg&uacute;n el a&ntilde;o.</p>
      <div class="algo-row" id="algoRow">
        <div class="algo-chip active" data-algo="hw" style="border-color:#0070f2;color:#0070f2;"><span class="algo-dot" style="background:#0070f2;"></span>Holt-Winters</div>
        <div class="algo-chip" data-algo="dh" style="border-color:#008282;color:#008282;"><span class="algo-dot" style="background:#008282;"></span>Damped Holt</div>
        <div class="algo-chip" data-algo="ols" style="border-color:#d98200;color:#d98200;"><span class="algo-dot" style="background:#d98200;"></span>OLS Estacional</div>
        <div class="algo-chip" data-algo="wma" style="border-color:#107e3e;color:#107e3e;"><span class="algo-dot" style="background:#107e3e;"></span>WMA Estacional</div>
        <div class="algo-chip" data-algo="ens" style="border-color:#7b1fa2;color:#7b1fa2;"><span class="algo-dot" style="background:#7b1fa2;"></span>Ensemble</div>
      </div>
      <div class="date-nav-bar">
        <span style="font-weight:700;color:#0a2e5c;">Periodo:</span>
        <label>Desde: <select id="yearFrom"></select></label>
        <label>Hasta: <select id="yearTo"></select></label>
        <button class="btn btn-ghost btn-hor-active" id="btnHor1" style="font-size:11px;padding:4px 9px;">1A</button>
        <button class="btn btn-ghost" id="btnHor3" style="font-size:11px;padding:4px 9px;">3A</button>
        <button class="btn btn-ghost" id="btnHor5" style="font-size:11px;padding:4px 9px;">5A</button>
        <button class="btn btn-ghost" id="btnHor10" style="font-size:11px;padding:4px 9px;">10A</button>
        <button class="btn btn-ghost" id="btnDateReset" style="font-size:11px;padding:4px 9px;">Todo</button>
      </div>
      <svg id="fcstChart" viewBox="0 0 700 260" preserveAspectRatio="xMidYMid meet" style="width:100%;height:auto;display:block;"></svg>
      <div style="margin-top:12px;">
        <div class="section-header" style="font-size:11.5px;">Backtesting &mdash; holdout 6 meses</div>
        <div id="btestTable"></div>
      </div>
      <div class="decomp-row">
        <div><div style="font-size:11.5px;font-weight:700;color:#0a2e5c;margin-bottom:3px;">&Iacute;ndices Estacionales</div><p style="font-size:10px;color:#6b7c8e;margin:0 0 5px;line-height:1.45;">Factor mensual sobre la media anual (1,0 = neutral). Azul = mes alto, naranja = mes bajo.</p><svg id="decompSeasonChart" viewBox="0 0 320 120" preserveAspectRatio="xMidYMid meet" style="width:100%;height:auto;display:block;"></svg></div>
        <div><div style="font-size:11.5px;font-weight:700;color:#0a2e5c;margin-bottom:3px;">Tendencia Desestacionalizada</div><p style="font-size:10px;color:#6b7c8e;margin:0 0 5px;line-height:1.45;">Azul = TTV sin efecto estacional. Verde = regresi&oacute;n lineal (tendencia estructural de fondo).</p><svg id="decompTrendChart" viewBox="0 0 320 155" preserveAspectRatio="xMidYMid meet" style="width:100%;height:auto;display:block;"></svg></div>
      </div>
      <div style="margin-top:10px;border-top:1px solid #eef2f6;padding-top:10px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
          <span style="font-size:12px;font-weight:700;color:#0a2e5c;">&#128197; Campa&ntilde;as y Eventos Especiales</span>
          <button class="collapse-btn" id="btnCalendar">Mostrar</button>
        </div>
        <p class="section-desc">Ajusta el forecast mensual para periodos concretos: Semana Santa, verano, Black Friday, etc. Cada campa&ntilde;a define un rango de meses del horizonte de forecast (Ene26-Dic26) y un porcentaje de variaci&oacute;n sobre la proyecci&oacute;n base del algoritmo activo. Valor positivo = mayor actividad; negativo = menor actividad. El efecto se acumula si hay campa&ntilde;as solapadas.</p>
        <div class="calendar-panel" id="calendarPanel">
          <div id="campaignSlots"></div>
          <button class="apply-btn" id="btnAddCampaign" style="margin-top:4px;">+ A&ntilde;adir campa&ntilde;a</button>
        </div>
      </div>
      <div style="margin-top:10px;border-top:1px solid #eef2f6;padding-top:10px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
          <span style="font-size:12px;font-weight:700;color:#0a2e5c;">&#9881;&#65039; Modo Experto &mdash; Par&aacute;metros de Suavizado</span>
          <button class="collapse-btn" id="btnExpert">Mostrar</button>
        </div>
        <p class="section-desc">Ajusta manualmente los par&aacute;metros internos de los algoritmos. Todos van de 0 a 1 (o de 0,5 a 1 para φ). Mayor valor = el algoritmo reacciona m&aacute;s r&aacute;pido a los cambios recientes; menor valor = m&aacute;s estable y suavizado.</p>
        <div class="expert-panel" id="expertPanel">
          <div class="expert-param-group">
            <h4>Holt-Winters Multiplicativo — captura nivel + tendencia + estacionalidad</h4>
            <div class="param-row"><label>&alpha; &mdash; Nivel</label><input type="range" id="hwAlpha" min="0.05" max="0.95" step="0.05" value="0.4"/><span class="pval" id="hwAlphaVal">0,40</span></div>
            <p class="expert-param-desc">Controla cu&aacute;nto peso se da al dato m&aacute;s reciente para actualizar el nivel base. &alpha; alto = m&aacute;s reactivo a cambios de demanda; &alpha; bajo = m&aacute;s inerte. Rango recomendado: 0,20–0,60.</p>
            <div class="param-row"><label>&beta; &mdash; Tendencia</label><input type="range" id="hwBeta" min="0.05" max="0.5" step="0.05" value="0.1"/><span class="pval" id="hwBetaVal">0,10</span></div>
            <p class="expert-param-desc">Velocidad a la que cambia la pendiente de la tendencia. Valor bajo = tendencia estable (recomendado para series con crecimiento gradual). Rango: 0,05–0,20.</p>
            <div class="param-row"><label>&gamma; &mdash; Estacionalidad</label><input type="range" id="hwGamma" min="0.05" max="0.95" step="0.05" value="0.3"/><span class="pval" id="hwGammaVal">0,30</span></div>
            <p class="expert-param-desc">Actualiza los &iacute;ndices estacionales de cada mes (verano alto, invierno bajo). &gamma; alto = estacionalidad m&aacute;s din&aacute;mica. Rango: 0,10–0,50.</p>
          </div>
          <div class="expert-param-group">
            <h4>Damped Holt &mdash; tendencia que se amortig&uuml;a a largo plazo (sin estacionalidad)</h4>
            <div class="param-row"><label>&alpha; &mdash; Nivel</label><input type="range" id="dhAlpha" min="0.05" max="0.95" step="0.05" value="0.5"/><span class="pval" id="dhAlphaVal">0,50</span></div>
            <p class="expert-param-desc">Id&eacute;ntico al &alpha; de Holt-Winters pero sin componente estacional. Ajusta la velocidad de reacci&oacute;n al nivel actual de la serie.</p>
            <div class="param-row"><label>&beta; &mdash; Tendencia</label><input type="range" id="dhBeta" min="0.05" max="0.5" step="0.05" value="0.2"/><span class="pval" id="dhBetaVal">0,20</span></div>
            <p class="expert-param-desc">Controla si la tendencia es r&aacute;pida (&beta; alto) o gradual (&beta; bajo). Para series de viajes, 0,10–0,25 suele dar mejor MAPE.</p>
            <div class="param-row"><label>&phi; &mdash; Amortiguaci&oacute;n</label><input type="range" id="dhPhi" min="0.5" max="0.99" step="0.01" value="0.85"/><span class="pval" id="dhPhiVal">0,85</span></div>
            <p class="expert-param-desc">Factor de frenado de la tendencia. &phi;=1,0 → la tendencia se proyecta sin l&iacute;mite (igual que Holt simple); &phi;=0,80 → la tendencia se apaga a medio plazo y el forecast se estabiliza. Rango recomendado: 0,80–0,95.</p>
          </div>
          <div style="font-size:11px;color:#5b6b7c;margin-top:6px;" id="expertMape">MAPE HW: <strong>&mdash;</strong></div>
          <div style="margin-top:10px;"><button class="btn-auto" id="btnAutoCalibrate">Auto-calibrar HW</button><span id="autoCalResult" style="font-size:11px;color:#107e3e;margin-left:10px;"></span>
            <p class="expert-param-desc" style="margin-top:6px;">Prueba 48 combinaciones de &alpha;/&beta;/&gamma; con backtesting de 6 meses y selecciona la que minimiza el MAPE. Aplica autom&aacute;ticamente los mejores par&aacute;metros.</p>
          </div>
        </div>
      </div>
    </div>

    <div class="help-overlay" id="helpOverlay">
      <div class="help-panel">
        <h2>Gu&iacute;a de uso &mdash; Simulador Comercial P&times;Q &amp; Margen <button class="btn btn-ghost" id="btnHelpClose" style="font-size:12px;padding:4px 12px;">&times; Cerrar</button></h2>
        <div class="help-section" style="background:#e8f4ff;border-radius:8px;padding:10px 14px;margin-bottom:16px;border-left:4px solid #005BD3;">
          <h3 style="color:#005BD3;margin-top:0;">&#128994; Novedades &mdash; v3.7 (Diciembre 2026)</h3>
          <ul style="margin:4px 0 0 0;">
            <li><strong>Joule IA conectada a SAP BTP AI Core</strong>: las respuestas en lenguaje libre ya no dependen de proveedores externos. Backend &uacute;nico en la plataforma SAP.</li>
            <li>Flujo <strong>OAuth2 autom&aacute;tico</strong>: el widget obtiene y renueva el Bearer token sin intervenci&oacute;n manual. El token caduca con la sesi&oacute;n.</li>
            <li>Las credenciales se guardan <strong>solo en memoria de sesi&oacute;n</strong> y no se escriben en ning&uacute;n sitio.</li>
            <li>Creaci&oacute;n de BUs mejorada: la palabra &ldquo;pax&rdquo; es opcional y los art&iacute;culos/preposiciones iniciales se eliminan autom&aacute;ticamente del nombre.</li>
          </ul>
        </div>
        <div class="help-section"><h3>&#127919; Objetivos Comerciales</h3><p>Define KPIs objetivo con nombre y valor. El sem&aacute;foro indica el cumplimiento: verde ≥ 90%, &aacute;mbar 70-90%, rojo &lt; 70%. Pulsa <strong>+ Nuevo objetivo</strong> para a&ntilde;adir m&eacute;tricas personalizadas (MC I, TTV, Pax).</p></div>
        <div class="help-section"><h3>&#128203; Escenarios</h3><ul><li><strong>+ Guardar:</strong> captura el estado actual con un nombre libre.</li><li><strong>&#8635; Cargar:</strong> restaura los sliders y par&aacute;metros de ese snapshot.</li><li><strong>&#8679; Actualizar:</strong> sobreescribe el snapshot con el estado actual (si lo has modificado).</li><li><strong>&#9998; Renombrar:</strong> cambia el nombre sin tocar los datos guardados.</li><li><strong>&times;:</strong> elimina el escenario (el primero, Budget Base, es permanente).</li></ul><p>La tabla de comparativa muestra TTV, Venta Neta, MC I, % Margen, Pax y &Delta;MC I de cada escenario.</p></div>
        <div class="help-section"><h3>&#128200; KPIs y comparativa</h3><p>La tabla <strong>Comparativa vs todos los escenarios</strong> se muestra autom&aacute;ticamente cuando hay escenarios guardados. Muestra el delta absoluto y porcentual del estado actual vs cada escenario: verde = mejora, rojo = deterioro.</p></div>
        <div class="help-section"><h3>&#128256; Par&aacute;metros Globales</h3><ul><li><strong>Inflaci&oacute;n COGS:</strong> sube el coste de proveedores (impacta en Venta Neta y MC I).</li><li><strong>Pass-Through:</strong> fracción de la subida de COGS que se traslada a tarifa.</li><li><strong>Comisi&oacute;n Variable:</strong> porcentaje sobre TTV que va a comisiones de agencia.</li></ul></div>
        <div class="help-section"><h3>&#127970; Unidades de Negocio</h3><p>Cada BU tiene sliders de <strong>Pax</strong> (volumen en miles) y <strong>ASP</strong> (tarifa media en €). El mix de canales se auto-normaliza al 100%. Activa o desactiva BUs con el checkbox. A&ntilde;ade nuevas BUs con el bot&oacute;n <strong>+ Nueva BU</strong>.</p></div>
        <div class="help-section"><h3>&#128256; Canales</h3><p>Edita el <strong>Take-Rate</strong> de cada canal (% que retiene VECI del TTV). El Take-Rate efectivo de cada BU es el promedio ponderado por su mix. A&ntilde;ade canales personalizados con <strong>+ Nuevo Canal</strong>.</p></div>
        <div class="help-section"><h3>&#128204; Waterfall TTV &rarr; MC I</h3><p>Descompone el TTV en barras: TTV Bruto &rarr; Proveedores &rarr; Venta Neta &rarr; Comisiones &rarr; MC I. Cuando hay <strong>Variables del Modelo</strong> activas, la cascada se extiende autom&aacute;ticamente: MC I Base &rarr; barras de ajuste &rarr; MC I Final.</p></div>
        <div class="help-section"><h3>&#10010; Variables del Modelo</h3><p>A&ntilde;ade costes o ingresos personalizados al c&aacute;lculo de MC&nbsp;I: marketing, overhead, rappeles de proveedores, fees&hellip; Tipos: coste fijo (k&euro;), % sobre TTV, % sobre Venta Neta, % sobre MC&nbsp;I base, ingreso fijo (k&euro;). El valor de cada variable es editable en la misma fila. Las variables se guardan en cada snapshot de escenario. El tile <strong>MC I</strong> muestra el valor ajustado cuando hay variables activas.</p></div>
        <div class="help-section"><h3>&#128200; Forecast &amp; Planning</h3><ul><li>Selecciona el <strong>periodo</strong> con los desplegables Desde/Hasta (36 puntos de datos: 24m hist&oacute;ricos + 12m forecast).</li><li>Activa m&uacute;ltiples <strong>algoritmos</strong> para ver sus proyecciones superpuestas. El mejor ajuste (menor MAPE) se muestra en l&iacute;nea continua.</li><li><strong>Suavizar At&iacute;picos:</strong> reemplaza valores at&iacute;picos por interpolaci&oacute;n.</li><li><strong>Sem. Santa M&oacute;vil:</strong> aplica un factor estacional de ±8% en marzo o abril.</li><li><strong>Backtesting:</strong> eval&uacute;a cada algoritmo contra los &uacute;ltimos 6 meses reales. Pulsa <strong>Aplicar</strong> en el mejor.</li><li><strong>Modo Experto:</strong> ajusta manualmente α/β/γ/φ de Holt-Winters y Damped Holt, o usa <strong>Auto-calibrar</strong> (48 combinaciones).</li><li><strong>Campa&ntilde;as:</strong> define rangos de meses con un % de variaci&oacute;n sobre el forecast base (ej. &ldquo;Black Friday Nov +15%&rdquo;).</li></ul></div>
        <div class="help-section"><h3>&#128269; Goal Seek</h3><p>Calcula qu&eacute; % de ajuste en Volumen Pax o Tarifa ASP se necesita para alcanzar un MC I objetivo. Pulsa <strong>Aplicar al Simulador</strong> para trasladar la soluci&oacute;n a los sliders.</p></div>
        <div class="help-section"><h3>&#127861; PVM Bridge</h3><p>Descompone la variaci&oacute;n de MC I frente al escenario de referencia en 5 efectos: Volumen, Precio, Mix Canal, Nuevas BUs y COGS/Comisiones. La suma de los 5 efectos es igual al &Delta;MC I exacto.</p></div>
        <div class="help-section"><h3>&#9670; Joule &mdash; Asistente IA (SAP BTP AI Core)</h3>
        <p>Pulsa el bot&oacute;n morado <strong>Joule</strong> (barra superior). Sin configuraci&oacute;n extra puedes ejecutar <strong>comandos locales</strong> (crear BUs, escenarios, variables). Para respuestas en <strong>lenguaje libre</strong> activa SAP BTP AI Core pulsando <strong>&#9881;</strong>.</p>
        <div style="background:#f0f8e8;border-radius:6px;padding:8px 12px;margin:8px 0;border-left:3px solid #107e3e;">
          <strong style="font-size:11.5px;color:#107e3e;">&#9881; C&oacute;mo configurar SAP BTP AI Core</strong>
          <ol style="margin:4px 0 0 0;padding-left:18px;font-size:11.5px;">
            <li>En el panel &#9881; introduce tu <strong>Client ID</strong> (empieza por <code>sb-</code>).</li>
            <li>Introduce el <strong>Client Secret</strong> de tu instancia BTP.</li>
            <li>Introduce el <strong>Auth URL</strong>: <code>https://xxxx.authentication.eu10.hana.ondemand.com</code></li>
            <li>Introduce el <strong>Deployment ID</strong> de tu despliegue de modelo (p.ej. <code>d91e28ad…</code>).</li>
            <li>Pulsa <strong>Activar IA SAP</strong>. El badge cambia a <em>IA SAP</em> (verde).</li>
          </ol>
          <p style="margin:4px 0 0 0;font-size:11px;color:#555;">Las credenciales viven solo en memoria de sesi&oacute;n. Se descartan al recargar la p&aacute;gina.</p>
        </div>
        <table style="width:100%;border-collapse:collapse;font-size:11.5px;margin-top:8px;">
          <thead><tr style="background:#e8f0fe;"><th style="padding:5px 8px;text-align:left;">Comando (escríbelo tal cual)</th><th style="padding:5px 8px;text-align:left;">Qué hace</th></tr></thead>
          <tbody>
            <tr><td style="padding:4px 8px;border-bottom:1px solid #eef2f6;"><code>Crea BU Cruceros 40 pax 1200</code></td><td style="padding:4px 8px;border-bottom:1px solid #eef2f6;">Nueva BU con 40k pax y ASP 1200€ (&ldquo;pax&rdquo; es opcional)</td></tr>
            <tr style="background:#fafbfc;"><td style="padding:4px 8px;border-bottom:1px solid #eef2f6;"><code>Crea campaña Semana Santa mar-abr +15%</code></td><td style="padding:4px 8px;border-bottom:1px solid #eef2f6;">Campaña de forecast mar–abr +15%</td></tr>
            <tr><td style="padding:4px 8px;border-bottom:1px solid #eef2f6;"><code>Añade variable Marketing 500 ke</code></td><td style="padding:4px 8px;border-bottom:1px solid #eef2f6;">Coste fijo 500 k€ en Variables del Modelo</td></tr>
            <tr style="background:#fafbfc;"><td style="padding:4px 8px;border-bottom:1px solid #eef2f6;"><code>Añade variable Rappel 2% ttv</code></td><td style="padding:4px 8px;border-bottom:1px solid #eef2f6;">Coste variable 2% sobre TTV</td></tr>
            <tr><td style="padding:4px 8px;border-bottom:1px solid #eef2f6;"><code>Añade objetivo MC I 5000</code></td><td style="padding:4px 8px;border-bottom:1px solid #eef2f6;">KPI objetivo MC I ≥ 5.000 k€</td></tr>
            <tr style="background:#fafbfc;"><td style="padding:4px 8px;border-bottom:1px solid #eef2f6;"><code>Inflación al 3%</code></td><td style="padding:4px 8px;border-bottom:1px solid #eef2f6;">Ajusta inflación COGS al 3%</td></tr>
            <tr><td style="padding:4px 8px;border-bottom:1px solid #eef2f6;"><code>Comisión al 4%</code></td><td style="padding:4px 8px;border-bottom:1px solid #eef2f6;">Ajusta comisión variable al 4%</td></tr>
            <tr style="background:#fafbfc;"><td style="padding:4px 8px;border-bottom:1px solid #eef2f6;"><code>Guarda escenario como Plan A</code></td><td style="padding:4px 8px;border-bottom:1px solid #eef2f6;">Guarda snapshot del estado actual</td></tr>
            <tr><td style="padding:4px 8px;"><code>Carga el escenario Budget Base</code></td><td style="padding:4px 8px;">Restaura ese escenario en los sliders</td></tr>
          </tbody>
        </table></div>
      </div>
    </div>

    <div class="toast" id="toastMsg"></div>
  `;

  class VeciMarginSimulatorV3 extends HTMLElement {
    constructor() {
      super();
      this._shadowRoot = this.attachShadow({ mode: "open" });
      this._shadowRoot.appendChild(template.content.cloneNode(true));
      this._props = { cogsInflation: 0, passThrough: 0.5, commRate: 0.035 };
      this._channels = JSON.parse(JSON.stringify(DEFAULT_CHANNELS));
      this._bus = JSON.parse(JSON.stringify(DEFAULT_BUS));
      this._scenarios = [];
      this._pvmRefId = null;
      this._lastChangedBu = "BU1";
      this._nextBuNum = 5;
      this._nextChNum = 4;
      this._hwParams = { alpha:0.4, beta:0.1, gamma:0.3 };
      this._dhParams = { alpha:0.5, beta:0.2, phi:0.85 };
      this._activeAlgos = { hw:true, dh:false, ols:false, wma:false, ens:false };
      this._smoothOutliers = false;
      this._easterState = 0;
      this._fcstTimer = null;
      this._calendarOverrides = {};
      this._campaignSlots = [];
      this._zoomRange = [0, 35]; // kept for backward compat; use _dateFrom/_dateTo instead
      this._bestAlgo = "hw";
      this._lastGoalSolution = null;
      this._objectives = [];
      this._customVars = [];
      this._renameTargetId = null;
      this._editingScenId = null;
      this._dateFrom = 0;
      this._dateTo = 35;   // 24 hist + 12 fcst por defecto (1A)
      this._jouleHistory = [{text:'&#9670; Hola, soy <strong>Joule</strong>. Puedo responder preguntas sobre el portfolio y ejecutar acciones directamente en el simulador.<br/>Escribe <strong>ayuda</strong> para ver todo lo que puedo hacer. Pulsa <strong>&#9881;</strong> para activar <strong>SAP BTP AI Core</strong>.',role:"bot"}];
      this._jouleAiKey=""; this._jouleAiClientId=""; this._jouleAiAuthUrl=""; this._jouleAiDeployId=""; this._jouleAiPending=false; this._sapToken=null;
      this._shadowRoot.getElementById("sapLogo").innerHTML = SAP_LOGO_SVG;
      this._shadowRoot.getElementById("vBadge").textContent = "v" + VERSION;
      this._initDateSelectors();
      this._saveScenario("Budget Base", true);
      this._bindEvents();
      this._renderAll();
    }

    _$(id) { return this._shadowRoot.getElementById(id); }
    onCustomWidgetBeforeUpdate(c) { this._props = Object.assign({}, this._props, c); }
    onCustomWidgetAfterUpdate() {
      this._$("cogsInflationInput").value = (this._props.cogsInflation * 100).toFixed(1);
      this._$("passThroughInput").value   = Math.round(this._props.passThrough * 100);
      this._$("commRateInput").value      = (this._props.commRate * 100).toFixed(1);
      this._recalculate();
    }

    _bindEvents() {
      var self = this;
      var $ = function(id){ return self._$(id); };
      $("cogsInflationInput").addEventListener("input", function(e){ self._props.cogsInflation=(Number(e.target.value)||0)/100; self._recalculate(); });
      $("passThroughInput").addEventListener("input",   function(e){ self._props.passThrough=(Number(e.target.value)||0)/100; self._recalculate(); });
      $("commRateInput").addEventListener("input",      function(e){ self._props.commRate=(Number(e.target.value)||0)/100; self._recalculate(); });
      $("btnReset").addEventListener("click", function(){
        self._props={cogsInflation:0,passThrough:0.5,commRate:0.035};
        self._channels=JSON.parse(JSON.stringify(DEFAULT_CHANNELS));
        self._bus=JSON.parse(JSON.stringify(DEFAULT_BUS));
        self._editingScenId=null; self._customVars=[];
        $("cogsInflationInput").value="0"; $("passThroughInput").value="50"; $("commRateInput").value="3.5";
        self._renderAll(); self._showToast("Restaurado a Budget Base"); self._dispatch("onChange");
      });
      $("btnSync").addEventListener("click", function(){ self._showToast("Sincronizando con VECI_FIN_PNL..."); self._dispatch("onSyncToSac"); });
      $("btnJoule").addEventListener("click", function(){ var p=$("joulePanel"); p.classList.toggle("j-hidden"); if(!p.classList.contains("j-hidden")){ self._jouleRender(); $("jouleInput").focus(); } });
      $("jouleClose").addEventListener("click", function(){ $("joulePanel").classList.add("j-hidden"); });
      $("jouleSend").addEventListener("click", function(){ self._jouleSubmit(); });
      $("jouleInput").addEventListener("keydown", function(e){ if(e.key==="Enter") self._jouleSubmit(); });
      $("jouleCfgBtn").addEventListener("click",function(){ $("jouleCfgPane").classList.toggle("open"); });
      $("btnJouleAiSave").addEventListener("click",function(){
        var clientId=$("jouleAiClientId").value.trim();
        var secret=$("jouleAiKeyIn").value.trim();
        var authUrl=$("jouleAiAuthUrl").value.trim();
        var deployId=$("jouleAiDeployId").value.trim();
        if(!secret){ self._showToast("Introduce el Client Secret"); return; }
        if(!authUrl){ self._showToast("Introduce el Auth URL"); return; }
        if(!deployId){ self._showToast("Introduce el Deployment ID"); return; }
        self._jouleAiClientId=clientId;
        self._jouleAiKey=secret;
        self._jouleAiAuthUrl=authUrl;
        self._jouleAiDeployId=deployId;
        self._sapToken=null;
        self._$("jouleAiBadge").className="joule-ai-badge on"; self._$("jouleAiBadge").textContent="IA SAP";
        $("jouleCfgPane").classList.remove("open");
        self._showToast("Joule IA SAP activada");
      });
      $("btnJouleAiOff").addEventListener("click",function(){
        self._jouleAiKey=""; self._jouleAiClientId=""; self._jouleAiDeployId=""; self._sapToken=null; self._jouleAiPending=false;
        self._$("jouleAiBadge").className="joule-ai-badge off"; self._$("jouleAiBadge").textContent="Base";
        $("jouleAiKeyIn").value=""; $("jouleAiDeployId").value=""; $("jouleCfgPane").classList.remove("open");
        self._showToast("Joule IA desactivada");
      });
      $("btnHelp").addEventListener("click", function(){ $("helpOverlay").classList.add("open"); });
      $("btnHelpClose").addEventListener("click", function(){ $("helpOverlay").classList.remove("open"); });
      $("helpOverlay").addEventListener("click", function(e){ if(e.target===$("helpOverlay")) $("helpOverlay").classList.remove("open"); });
      $("btnToggleObjForm").addEventListener("click", function(){ $("objForm").classList.toggle("open"); });
      $("btnAddObj").addEventListener("click", function(){
        var name=$("objName").value.trim(), metric=$("objMetric").value, value=Number($("objValue").value)||0;
        if(!name){ self._showToast("Introduce un nombre para el objetivo"); return; }
        self._objectives.push({id:"OBJ_"+Date.now(),name:name,metric:metric,target:value});
        $("objName").value=""; $("objForm").classList.remove("open");
        self._renderObjectives(self._calcTotals()); self._showToast("Objetivo '"+name+"' añadido");
      });
      $("btnSaveScenario").addEventListener("click", function(){
        var name=$("scenNameInput").value.trim()||("Escenario "+(self._scenarios.length+1));
        self._saveScenario(name,false); $("scenNameInput").value=""; self._renderScenarios(); self._recalculate();
      });
      $("btnEditCancel").addEventListener("click", function(){ self._editingScenId=null; self._renderScenarios(self._calcTotals()); });
      $("btnToggleCvarForm").addEventListener("click", function(){ $("cvarForm").classList.toggle("open"); });
      $("btnAddCvar").addEventListener("click", function(){
        var name=$("cvarName").value.trim(), type=$("cvarType").value, value=parseFloat($("cvarValue").value)||0;
        if(!name){ self._showToast("Introduce un nombre para la variable"); return; }
        self._customVars.push({id:"CV_"+Date.now(),name:name,type:type,value:value,active:true});
        $("cvarName").value=""; $("cvarValue").value="0"; $("cvarForm").classList.remove("open");
        self._recalculate(); self._showToast("Variable '"+name+"' añadida");
      });
      $("pvmRefSelect").addEventListener("change", function(e){ self._pvmRefId=e.target.value; self._renderPvmBridge(self._calcTotals()); });
      $("btnToggleNewChannel").addEventListener("click", function(){ $("newChannelForm").classList.toggle("open"); });
      $("btnCreateChannel").addEventListener("click", function(){
        var name=$("newChName").value.trim(), rate=(Number($("newChRate").value)||10)/100;
        if (!name){ self._showToast("Introduce un nombre"); return; }
        var chId="CH_"+(self._nextChNum++), color=EXTRA_COLORS[self._channels.length%EXTRA_COLORS.length];
        self._channels.push({id:chId,name:name,takeRate:rate,color:color,core:false});
        self._bus.forEach(function(b){ b.channelMix[chId]=0; });
        $("newChName").value=""; $("newChannelForm").classList.remove("open");
        self._renderAll(); self._showToast("Canal '"+name+"' añadido"); self._dispatch("onChange");
      });
      $("btnToggleNewBu").addEventListener("click", function(){ $("newBuForm").classList.toggle("open"); });
      $("btnCreateBu").addEventListener("click", function(){
        var name=$("newBuName").value.trim(), pax=Math.max(5,Number($("newBuPax").value)||40), asp=Math.max(50,Number($("newBuAsp").value)||800);
        if (!name){ self._showToast("Introduce un nombre"); return; }
        var buId="BU"+(self._nextBuNum++), mix={};
        var eq=Math.floor(100/self._channels.length);
        self._channels.forEach(function(c,i){ mix[c.id]=i===0?(100-eq*(self._channels.length-1)):eq; });
        self._bus.push({id:buId,name:name,active:true,core:false,paxK:pax,maxPaxK:Math.max(200,Math.round(pax*2.5)),asp:asp,maxAsp:Math.max(1500,Math.round(asp*2)),channelMix:mix});
        $("newBuName").value=""; $("newBuForm").classList.remove("open");
        self._renderAll(); self._showToast("BU '"+name+"' creada"); self._dispatch("onChange");
      });
      $("algoRow").querySelectorAll(".algo-chip").forEach(function(chip){
        chip.addEventListener("click", function(){
          var algo=chip.dataset.algo; self._activeAlgos[algo]=!self._activeAlgos[algo];
          chip.classList.toggle("active",self._activeAlgos[algo]); self._renderForecast();
        });
      });
      function yToIdx(year,end){ var i=(year-2024)*12; return end?(i+11):i; }
      function setYearRange(fromY,toY){
        var f=yToIdx(fromY,false), t=yToIdx(toY,true);
        f=Math.max(0,Math.min(f,ALL_LABELS.length-1)); t=Math.max(f,Math.min(t,ALL_LABELS.length-1));
        self._dateFrom=f; self._dateTo=t;
        self._$("yearFrom").value=fromY; self._$("yearTo").value=toY;
        self._renderForecast();
      }
      function markHorBtn(id){ ["btnHor1","btnHor3","btnHor5","btnHor10","btnDateReset"].forEach(function(b){ var el=self._$(b); if(el){el.classList.remove("btn-hor-active");} }); var a=self._$(id); if(a)a.classList.add("btn-hor-active"); }
      $("yearFrom").addEventListener("change",function(e){ var fy=Number(e.target.value),ty=Number(self._$("yearTo").value); if(ty<fy)ty=fy; setYearRange(fy,ty); markHorBtn(""); });
      $("yearTo").addEventListener("change",function(e){ var ty=Number(e.target.value),fy=Number(self._$("yearFrom").value); if(fy>ty)fy=ty; setYearRange(fy,ty); markHorBtn(""); });
      $("btnHor1").addEventListener("click",function(){ setYearRange(2024,2026); markHorBtn("btnHor1"); });
      $("btnHor3").addEventListener("click",function(){ setYearRange(2024,2028); markHorBtn("btnHor3"); });
      $("btnHor5").addEventListener("click",function(){ setYearRange(2024,2030); markHorBtn("btnHor5"); });
      $("btnHor10").addEventListener("click",function(){ setYearRange(2024,2035); markHorBtn("btnHor10"); });
      $("btnDateReset").addEventListener("click",function(){ setYearRange(2024,2050); markHorBtn("btnDateReset"); });
      $("smoothToggle").addEventListener("click", function(){ self._smoothOutliers=!self._smoothOutliers; $("smoothToggle").classList.toggle("active",self._smoothOutliers); self._renderForecast(); });
      $("easterToggle").addEventListener("click", function(){
        self._easterState=(self._easterState+1)%3;
        delete self._calendarOverrides[2]; delete self._calendarOverrides[3];
        if (self._easterState===1){ self._calendarOverrides[3]=1.08; self._calendarOverrides[2]=0.92; }
        if (self._easterState===2){ self._calendarOverrides[2]=1.08; self._calendarOverrides[3]=0.92; }
        var eLabels=["Sem.Santa: Off","Sem.Santa: Abril","Sem.Santa: Marzo"];
        $("easterToggle").textContent=eLabels[self._easterState]; $("easterToggle").classList.toggle("active",self._easterState>0);
        self._renderForecast();
      });
      $("btnCalendar").addEventListener("click", function(){ var o=$("calendarPanel").classList.toggle("open"); $("btnCalendar").textContent=o?"Ocultar":"Mostrar"; });
      $("btnAddCampaign").addEventListener("click", function(){ self._campaignSlots.push({id:"CP_"+Date.now(),name:"Nueva campaña",monthStart:0,monthEnd:1,pct:10}); self._renderCampaignSlots(); });
      $("btnExpert").addEventListener("click", function(){ var o=$("expertPanel").classList.toggle("open"); $("btnExpert").textContent=o?"Ocultar":"Mostrar"; if(o) self._updateExpertMape(); });
      ["hwAlpha","hwBeta","hwGamma"].forEach(function(id){
        $(id).addEventListener("input", function(e){ self._hwParams[id.replace("hw","").toLowerCase()]=parseFloat(e.target.value); $(id+"Val").textContent=parseFloat(e.target.value).toFixed(2).replace(".",","); self._updateExpertMape(); self._renderForecast(); });
      });
      ["dhAlpha","dhBeta","dhPhi"].forEach(function(id){
        $(id).addEventListener("input", function(e){ self._dhParams[id.replace("dh","").toLowerCase()]=parseFloat(e.target.value); $(id+"Val").textContent=parseFloat(e.target.value).toFixed(2).replace(".",","); self._updateExpertMape(); self._renderForecast(); });
      });
      $("btnAutoCalibrate").addEventListener("click", function(){ self._autoCalibrate(); });
      $("btnGoalSeek").addEventListener("click", function(){ self._runGoalSeek(); });
      $("btnGoalApply").addEventListener("click", function(){ self._applyGoalSolution(); });
      $("btnRenConfirm").addEventListener("click", function(){
        var newName=$("scenRenInput").value.trim();
        if(!newName||!self._renameTargetId){return;}
        var sc=self._scenarios.find(function(s){return s.id===self._renameTargetId;});
        if(sc){ sc.name=newName; self._showToast("Escenario renombrado a '"+newName+"'"); }
        self._renameTargetId=null; $("scenRenForm").classList.remove("open"); self._renderScenarios(self._calcTotals());
      });
      $("btnRenCancel").addEventListener("click", function(){ self._renameTargetId=null; $("scenRenForm").classList.remove("open"); });
    }

    _jouleSubmit() {
      var inp=this._$("jouleInput"), msg=inp.value.trim(); if(!msg)return;
      inp.value="";
      this._jouleHistory.push({text:escHtml(msg),role:"user"});
      this._jouleRender();
      this._jouleProcess(msg);
    }

    _jouleRender() {
      var box=this._$("jouleHistory"); if(!box)return;
      box.innerHTML=this._jouleHistory.map(function(m){ return '<div class="joule-msg joule-msg-'+m.role+'">'+m.text+'</div>'; }).join("");
      box.scrollTop=box.scrollHeight;
    }

    _jouleProcess(msg) {
      var self=this, t=this._calcTotals(), m=msg.toLowerCase().trim();
      var respond=function(html){ self._jouleHistory.push({text:html,role:"bot"}); self._jouleRender(); };

      // Saludos y conversación local — no necesitan LLM
      if(/^(hola|hol[ai]|hey|hi|hello|buenos?\s*(d[ií]as?|tardes?|noches?)|qu[eé]\s+tal|cómo\s+est[aá]s?|saludos?|buenas?)/.test(m)){
        respond('Hola! Soy <strong>Joule</strong>, asistente del Simulador Comercial.<br/>Escribe <strong>ayuda</strong> para ver todo lo que puedo hacer, o haz una pregunta sobre el portfolio.');
        return;
      }
      if(/^(gracias|thank|genial|perfecto|ok|vale|bien|entendido|de acuerdo|confirmo|listo|correcto|exacto|muy bien)/.test(m)){
        respond('De nada. Escribe <strong>ayuda</strong> si necesitas la lista de comandos.');
        return;
      }

      if(/ayuda|help|qu[eé] (puedes|sabes|haces)|comandos/.test(m)){
        respond('&#9670; <strong>Consultas</strong><br/>• "Resumen del portfolio"<br/>• "¿Cuál es el MC I / TTV?"<br/>• "¿Cuál es la mejor BU?"<br/>• "Lista los escenarios"<br/>• "Variables del modelo"<br/><br/>&#9670; <strong>Parámetros</strong><br/>• <em>Inflación al 3%</em><br/>• <em>Comisión al 4%</em><br/>• <em>Pass-through al 60%</em><br/><br/>&#9670; <strong>Escenarios</strong><br/>• <em>Guarda escenario como Plan A</em><br/>• <em>Carga el escenario Budget Base</em><br/><br/>&#9670; <strong>Crear elementos</strong><br/>• <em>Crea BU Cruceros 40 pax 1200</em><br/>• <em>Crea campaña Semana Santa mar-abr +15%</em><br/>• <em>Añade variable Marketing 500 ke</em><br/>• <em>Añade variable Rappel 2% ttv</em><br/>• <em>Añade objetivo MC I 5000</em><br/><br/><span style="font-size:10px;opacity:0.75;">Activa SAP AI Core (⚙) para lenguaje libre</span>');
        return;
      }

      if(/resumen|summary|situaci[oó]n|estado\s+actual/.test(m)){
        var bestBu=null,bestMc=-Infinity;
        t.perBu.forEach(function(b){if(b.mc1>bestMc){bestMc=b.mc1;bestBu=b;}});
        respond('<strong>Resumen del portfolio actual:</strong><br/>'
          +'• TTV Bruto: <strong>'+fmt(t.totTtv,0)+' k€</strong><br/>'
          +'• Venta Neta: <strong>'+fmt(t.totNetSales,0)+' k€</strong><br/>'
          +'• MC I: <strong>'+fmt(t.totMc1,0)+' k€</strong> ('+(t.totTtv>0?fmt((t.totMc1/t.totTtv)*100,1):"0,0")+'% sobre TTV)<br/>'
          +'• Pax totales: <strong>'+fmt(t.totPax,0)+' k</strong><br/>'
          +'• Mejor BU: <strong>'+(bestBu?escHtml(bestBu.id):'—')+'</strong>'+(bestBu?' — '+fmt(bestBu.mc1,0)+' k€ MC I':'')+' <br/>'
          +'• Escenarios guardados: <strong>'+this._scenarios.length+'</strong>');
        return;
      }

      if(/\bmc.?i\b|margen.*contribu/.test(m)&&!/crea|nueva|a[ñn]ade/.test(m)){
        respond('MC I total: <strong>'+fmt(t.totMc1,0)+' k€</strong> ('+(t.totTtv>0?fmt((t.totMc1/t.totTtv)*100,1):"0,0")+'% sobre TTV)');
        return;
      }
      if(/\bttv\b|ingresos|facturaci[oó]n/.test(m)&&!/crea|nueva|a[ñn]ade/.test(m)){
        respond('TTV Bruto: <strong>'+fmt(t.totTtv,0)+' k€</strong> · Venta Neta: <strong>'+fmt(t.totNetSales,0)+' k€</strong>');
        return;
      }
      if(/\bpax\b|pasajeros|reservas/.test(m)&&!/crea|nueva|a[ñn]ade/.test(m)){
        respond('Pasajeros totales: <strong>'+fmt(t.totPax,0)+' k pax</strong>');
        return;
      }
      if(/variables?\s*(adicional|modelo|custom|extra)?|ajuste.*modelo|costes.*extra|ingresos.*extra/.test(m)&&!/crea|nueva|a[ñn]ade/.test(m)){
        if(!self._customVars.length){respond('No hay variables adicionales en el modelo. Usa el panel <strong>Variables del Modelo</strong> para a&ntilde;adir costes o ingresos personalizados.');return;}
        var vLines=self._customVars.map(function(v){
          var types={fixed_ke:'k€ coste',pct_ttv:'% TTV',pct_vn:'% V.Neta',pct_mc1:'% MC I',income_ke:'k€ ingreso'};
          return '&bull; '+(v.active?'✓':'✗')+' <strong>'+escHtml(v.name)+'</strong> — '+v.value+' ('+types[v.type]+')';
        }).join('<br/>');
        respond('<strong>Variables adicionales ('+self._customVars.length+'):</strong><br/>'+vLines+(t.customVarLines&&t.customVarLines.length?'<br/>MC I Ajustado: <strong>'+fmt(t.totMc1,0)+' k€</strong>':''));
        return;
      }
      if(/(mejor|top|l[ií]der|mayor).*(bu|unidad)|(bu|unidad).*(mejor|top)/.test(m)){
        var sorted=t.perBu.slice().sort(function(a,b){return b.mc1-a.mc1;});
        respond('<strong>Ranking BUs por MC I:</strong><br/>'+sorted.map(function(b,i){return (i+1)+'. <strong>'+escHtml(b.id)+'</strong>: '+fmt(b.mc1,0)+' k€ ('+(t.totMc1>0?fmt((b.mc1/t.totMc1)*100,1):"0")+'%)';}).join('<br/>'));
        return;
      }
      if(/forecast|predicci[oó]n|proyecci[oó]n/.test(m)){
        respond('Mejor algoritmo activo: <strong>'+this._bestAlgo.toUpperCase()+'</strong>. El forecast se calcula sobre los 24 meses históricos de TTV escalados al portfolio actual. Consulta el gráfico de forecast para los valores mensuales proyectados.');
        return;
      }
      if(/escenarios?/.test(m)&&!/guarda|carga|crea|nuevo/.test(m)){
        if(!this._scenarios.length){respond('No hay escenarios guardados aún.');return;}
        respond('<strong>Escenarios guardados ('+this._scenarios.length+'):</strong><br/>'+this._scenarios.map(function(s,i){return (i+1)+'. <strong>'+escHtml(s.name)+'</strong> — MC I: '+fmt(s.totals.totMc1,0)+' k€';}).join('<br/>'));
        return;
      }

      var mGrd=msg.match(/(?:guarda|salva|crea)\s+(?:un\s+)?(?:nuevo\s+)?escenario\s+(?:como\s+)?["']?(.+?)["']?\s*$/i);
      if(mGrd){
        var gName=mGrd[1].trim();
        this._saveScenario(gName,false); this._renderScenarios(); this._recalculate();
        respond('&#10003; Escenario <strong>"'+escHtml(gName)+'"</strong> guardado con el estado actual.');
        return;
      }

      var mLd=msg.match(/(?:carga|activa|usa)\s+(?:el\s+)?(?:escenario\s+)?["']?(.+?)["']?\s*$/i);
      if(mLd&&/carga|activa|usa/.test(m)){
        var lSearch=mLd[1].trim().toLowerCase();
        var lFound=this._scenarios.find(function(s){return s.name.toLowerCase().indexOf(lSearch)!==-1;});
        if(lFound){this._loadScenario(lFound.id); respond('&#10003; Escenario <strong>"'+escHtml(lFound.name)+'"</strong> cargado.');}
        else respond('No encontré escenario con "'+escHtml(mLd[1])+'". Disponibles: '+this._scenarios.map(function(s){return s.name;}).join(', '));
        return;
      }

      // Parámetros globales — regex tolerantes a typos (inflaci\w* cubre "inflación","inflació","inflacion"...)
      var mInfl=m.match(/inflaci\w*\s+(?:a(?:l)?\s+)?(-?\d+(?:[.,]\d+)?)\s*%?/);
      if(mInfl){
        var pInfl=parseFloat(mInfl[1].replace(",","."));
        this._props.cogsInflation=pInfl/100; this._$("cogsInflationInput").value=pInfl.toFixed(1); this._recalculate();
        respond('&#10003; Inflación COGS ajustada a <strong>'+fmt(pInfl,1)+'%</strong>.');
        return;
      }
      var mComm=m.match(/comisi\w*\s+(?:a(?:l)?\s+)?(-?\d+(?:[.,]\d+)?)\s*%?/);
      if(mComm){
        var pComm=parseFloat(mComm[1].replace(",","."));
        this._props.commRate=pComm/100; this._$("commRateInput").value=pComm.toFixed(1); this._recalculate();
        respond('&#10003; Comisión variable ajustada a <strong>'+fmt(pComm,1)+'%</strong>.');
        return;
      }
      var mPT=m.match(/pass.?through\s+(?:a(?:l)?\s+)?(\d+(?:[.,]\d+)?)\s*%?/);
      if(mPT){
        var pPT=parseFloat(mPT[1].replace(",","."));
        this._props.passThrough=pPT/100; this._$("passThroughInput").value=Math.round(pPT); this._recalculate();
        respond('&#10003; Pass-Through ajustado a <strong>'+fmt(pPT,0)+'%</strong>.');
        return;
      }
      // Near-miss parámetros: "inflación" sin valor, "comisión" sin número, etc.
      if(/inflaci\w+/.test(m)&&!/\d/.test(m)){ respond('Escribe: <em>Inflación al [N]%</em> — ej. <em>Inflación al 3%</em>'); return; }
      if(/comisi\w+/.test(m)&&!/\d/.test(m)){ respond('Escribe: <em>Comisión al [N]%</em> — ej. <em>Comisión al 4%</em>'); return; }
      if(/pass.?through/.test(m)&&!/\d/.test(m)){ respond('Escribe: <em>Pass-through al [N]%</em> — ej. <em>Pass-through al 60%</em>'); return; }

      // BU creation — acepta cualquier palabra opcional antes de "bu": "crea una nueva/neuva/otra bu..."
      // Formato: Crea [una/...] BU [nombre] [N] [pax] [ASP]  — "pax" es opcional
      var mBu=msg.match(/(?:crea|nueva|a[ñn]ade)\s+(?:una?\s+)?(?:\w+\s+)?bu\s+(?:llamada?\s+)?["']?([^0-9"'\n]+?)["']?[,\s]+(?:con\s+)?(\d+)\s*k?\s*(?:pax)?[\s,]+(?:y\s*)?(?:asp\s*)?(\d+)/i);
      if(mBu){
        var buNm=mBu[1].trim().replace(/,$/,'').replace(/^(de\s+el|del|de\s+las?|de\s+los|de|la|el|los|las|un|una)\s+/i,'');
        var buPax=parseInt(mBu[2],10), buAsp=parseInt(mBu[3],10);
        var buId2="BU_"+Date.now(), mix2={};
        var eq2=Math.floor(100/this._channels.length);
        this._channels.forEach(function(c,i){mix2[c.id]=i===0?(100-eq2*(self._channels.length-1)):eq2;});
        this._bus.push({id:buId2,name:buNm,active:true,core:false,paxK:buPax,maxPaxK:Math.max(200,Math.round(buPax*2.5)),asp:buAsp,maxAsp:Math.max(1500,Math.round(buAsp*2)),channelMix:mix2});
        this._renderAll();
        respond('&#10003; BU <strong>"'+escHtml(buNm)+'"</strong> creada ('+buId2+') — '+buPax+'k pax · '+buAsp+'€ ASP.');
        return;
      }

      // Campaña — acepta: "Crea campaña Semana Santa mar-abr +15%" / "crea una campaña de Black Friday nov +20%" / "nueva campaña Verano jun ago +10"
      var mCamp=m.match(/(?:crea|nueva|a[ñn]ade)\s+(?:una?\s+)?campa[ñn]a\s+(?:de\s+)?["']?(.+?)["']?\s+(ene|feb|mar|abr|may|jun|jul|ago|sep|oct|nov|dic)\w*\s*[-\s]\s*(ene|feb|mar|abr|may|jun|jul|ago|sep|oct|nov|dic)\w*\s*([+-]?\d+(?:[.,]\d+)?)\s*%?$/);
      if(mCamp){
        var cNm=mCamp[1].trim().replace(/\s*[-,]?\s*$/,'');
        var cMs=MONTH_NAMES.indexOf(mCamp[2].charAt(0).toUpperCase()+mCamp[2].slice(1,3).toLowerCase());
        var cMe=MONTH_NAMES.indexOf(mCamp[3].charAt(0).toUpperCase()+mCamp[3].slice(1,3).toLowerCase());
        if(cMs<0)cMs=0; if(cMe<0)cMe=cMs;
        var cPct=parseFloat(mCamp[4].replace(',','.'));
        this._campaignSlots.push({id:"CP_"+Date.now(),name:cNm,monthStart:cMs,monthEnd:cMe,pct:cPct});
        this._renderCampaignSlots(); this._renderForecast();
        respond('&#10003; Campaña <strong>"'+escHtml(cNm)+'"</strong>: '+MONTH_NAMES[cMs]+'–'+MONTH_NAMES[cMe]+' · '+(cPct>0?'+':'')+cPct+'%.');
        return;
      }

      // Variable del modelo — "añade variable Marketing 500 ke" / "variable Rappel 2% ttv" / "variable Subvención ingreso 300"
      var mCvar=msg.match(/(?:a[ñn]ade|crea|nueva)\s+(?:una?\s+)?variable(?:\s+(?:del\s+modelo|adicional))?\s+["']?([^,\n]+?)["']?[,\s]+(\d+(?:[.,]\d+)?)\s*(k€|ke|k|%)/i);
      if(mCvar){
        var cvNm=mCvar[1].trim(), cvVal=parseFloat(mCvar[2].replace(',','.')), cvUnit=(mCvar[3]||'').toLowerCase();
        var cvType='fixed_ke';
        if(cvUnit==='%'){
          if(/vn|venta\s*neta/.test(m)) cvType='pct_vn';
          else if(/mc\s*i|mci|margen/.test(m)) cvType='pct_mc1';
          else cvType='pct_ttv';
        } else if(/ingreso|income|subvenci[oó]n|rappel/.test(m)) {
          cvType='income_ke';
        }
        this._customVars.push({id:"CV_"+Date.now(),name:cvNm,type:cvType,value:cvVal,active:true});
        this._recalculate();
        var typeLabel={fixed_ke:'coste fijo',pct_ttv:'% TTV',pct_vn:'% V.Neta',pct_mc1:'% MC I',income_ke:'ingreso fijo'}[cvType];
        respond('&#10003; Variable <strong>"'+escHtml(cvNm)+'"</strong> añadida — '+cvVal+(cvUnit==='%'?'%':' k€')+' ('+typeLabel+').');
        return;
      }

      // Objetivo — "añade objetivo MC I 5000" / "nuevo objetivo TTV 90000" / "crea objetivo pax 200"
      var mObj=msg.match(/(?:a[ñn]ade|nuevo|crea)\s+objetivo\s+(?:de\s+)?([^0-9\n]+?)\s+(?:de\s+)?(\d[\d.,]*)/i);
      if(mObj){
        var oRaw=mObj[1].trim().toLowerCase();
        var oMet=/mc.?i|margen/.test(oRaw)?"mc1":/ttv|ingreso/.test(oRaw)?"ttv":"pax";
        var oLbl={mc1:"MC I",ttv:"TTV",pax:"Pax"}[oMet], oVal=parseFloat(mObj[2].replace(',','.'));
        this._objectives.push({id:"OBJ_"+Date.now(),name:oLbl+" obj.",metric:oMet,target:oVal});
        this._renderObjectives(this._calcTotals());
        respond('&#10003; Objetivo añadido: <strong>'+oLbl+' ≥ '+fmt(oVal,0)+'</strong>.');
        return;
      }

      // Near-miss: detecta intención y muestra formato correcto
      if(/campa[ñn]a/.test(m)&&/crea|nueva|a[ñn]ade/.test(m)){
        respond('&#9888; No entendí el formato de campaña.<br/>Usa: <em>Crea campaña [nombre] [mes1]-[mes2] ±X%</em><br/>Ejemplos:<br/>• <em>Crea campaña Semana Santa mar-abr +15%</em><br/>• <em>Crea campaña Black Friday nov +20%</em><br/>• <em>Nueva campaña Verano jun ago +10</em>');
        return;
      }
      if(/\bbu\b/.test(m)&&/crea|nueva|a[ñn]ade/.test(m)){
        respond('&#9888; No entendí el formato de BU.<br/>Usa: <em>Crea BU [nombre] [N] pax [ASP]</em><br/>Ejemplos:<br/>• <em>Crea BU Cruceros 40 pax 1200</em><br/>• <em>Nueva BU MICE 30 pax y 950</em>');
        return;
      }
      if(/variable/.test(m)&&/crea|nueva|a[ñn]ade/.test(m)){
        respond('&#9888; No entendí el formato de variable.<br/>Usa: <em>Añade variable [nombre] [valor] ke</em> o <em>[X]% [base]</em><br/>Ejemplos:<br/>• <em>Añade variable Marketing 500 ke</em><br/>• <em>Añade variable Rappel 2% ttv</em><br/>• <em>Añade variable Overhead 3% vn</em><br/>• <em>Añade variable Subvención ingreso 300 ke</em>');
        return;
      }
      if(/objetivo/.test(m)&&/crea|nueva|a[ñn]ade/.test(m)){
        respond('&#9888; No entendí el formato de objetivo.<br/>Usa: <em>Añade objetivo [MC I / TTV / Pax] [valor]</em><br/>Ejemplo: <em>Añade objetivo MC I 5000</em>');
        return;
      }
      if(/escenario/.test(m)&&/guarda|salva|crea/.test(m)){
        respond('&#9888; No entendí el nombre del escenario.<br/>Usa: <em>Guarda escenario como [nombre]</em><br/>Ejemplo: <em>Guarda escenario como Plan Optimista</em>');
        return;
      }

      if(this._jouleAiKey){
        this._jouleCallAI(msg,respond); return;
      }
      respond('No he entendido esa consulta.<br/>Escribe <strong>ayuda</strong> para ver todos los comandos disponibles.<br/>Activa un modelo de IA (⚙) para respuestas en lenguaje libre.');
    }

    _initDateSelectors() {
      var df=this._$("yearFrom"), dt=this._$("yearTo");
      for(var y=2024;y<=2050;y++){
        var of=document.createElement("option"); of.value=y; of.textContent=y; df.appendChild(of);
        var ot=document.createElement("option"); ot.value=y; ot.textContent=y; dt.appendChild(ot);
      }
      df.value=2024; dt.value=2026;
    }

    _saveScenario(name, silent) {
      var id="SC_"+Date.now()+"_"+Math.floor(Math.random()*1000);
      var snap={id:id,name:name,props:JSON.parse(JSON.stringify(this._props)),channels:JSON.parse(JSON.stringify(this._channels)),bus:JSON.parse(JSON.stringify(this._bus)),customVars:JSON.parse(JSON.stringify(this._customVars)),totals:this._calcTotals()};
      this._scenarios.push(snap);
      if (!this._pvmRefId) this._pvmRefId=id;
      if (!silent) this._showToast("Escenario '"+name+"' guardado");
    }

    _loadScenario(id) {
      var sc=this._scenarios.find(function(s){return s.id===id;});
      if (!sc) return;
      this._props=JSON.parse(JSON.stringify(sc.props)); this._channels=JSON.parse(JSON.stringify(sc.channels)); this._bus=JSON.parse(JSON.stringify(sc.bus)); this._customVars=sc.customVars?JSON.parse(JSON.stringify(sc.customVars)):[];
      this._$("cogsInflationInput").value=(this._props.cogsInflation*100).toFixed(1);
      this._$("passThroughInput").value=Math.round(this._props.passThrough*100);
      this._$("commRateInput").value=(this._props.commRate*100).toFixed(1);
      this._renderAll(); this._showToast("Escenario '"+sc.name+"' cargado"); this._dispatch("onChange");
    }

    _deleteScenario(id) {
      this._scenarios=this._scenarios.filter(function(s){return s.id!==id;});
      if (this._pvmRefId===id) this._pvmRefId=this._scenarios.length?this._scenarios[0].id:null;
      this._renderScenarios(); this._recalculate();
    }

    _renderAll() { this._renderChannels(); this._renderBus(); this._recalculate(); }

    _renderChannels() {
      var self=this, box=this._$("channelList");
      box.innerHTML="";
      this._channels.forEach(function(ch,idx){
        var pill=document.createElement("div"); pill.className="ch-pill"; pill.style.borderLeftColor=ch.color;
        pill.innerHTML='<strong>'+escHtml(ch.name)+'</strong><span>Take-Rate:</span>'
          +'<input type="number" class="ch-rate-in" data-cidx="'+idx+'" value="'+(ch.takeRate*100).toFixed(1)+'" min="1" max="40" step="0.5"/>%'
          +(ch.core?'':'<button class="btn-danger ch-del" data-cid="'+ch.id+'">&times;</button>');
        box.appendChild(pill);
      });
      box.querySelectorAll(".ch-rate-in").forEach(function(inp){ inp.addEventListener("input",function(){ self._channels[Number(inp.dataset.cidx)].takeRate=(Number(inp.value)||0)/100; self._recalculate(); }); });
      box.querySelectorAll(".ch-del").forEach(function(btn){ btn.addEventListener("click",function(){ var cid=btn.dataset.cid; self._channels=self._channels.filter(function(c){return c.id!==cid;}); self._bus.forEach(function(b){delete b.channelMix[cid];}); self._renderAll(); self._showToast("Canal eliminado"); }); });
    }

    _getNormalizedMix(b) {
      var sum=0; this._channels.forEach(function(c){ sum+=Math.max(0,Number(b.channelMix[c.id])||0); });
      var norm={}; this._channels.forEach(function(c,idx){ var raw=Math.max(0,Number(b.channelMix[c.id])||0); norm[c.id]=sum>0?(raw/sum):(idx===0?1:0); });
      return norm;
    }

    _renderBus() {
      var self=this, grid=this._$("buGrid");
      grid.innerHTML="";
      this._bus.forEach(function(b,idx){
        var norm=self._getNormalizedMix(b), card=document.createElement("div");
        card.className="bu-card"+(b.active?"":" inactive");
        var chBarHtml=self._channels.map(function(c){ return '<div style="width:'+(norm[c.id]*100).toFixed(1)+'%;background:'+c.color+';"></div>'; }).join("");
        var chSlidersHtml=self._channels.map(function(c){
          var rawVal=Number(b.channelMix[c.id])||0, normPct=Math.round(norm[c.id]*100);
          return '<div class="ch-slider-row"><span style="color:'+c.color+';font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">'+escHtml(c.name)+'</span>'
            +'<input type="range" min="0" max="100" step="5" value="'+rawVal+'" data-idx="'+idx+'" data-type="ch" data-cid="'+c.id+'"/>'
            +'<strong id="lblCh_'+idx+'_'+c.id+'" style="text-align:right;color:'+c.color+';">'+normPct+'%</strong></div>';
        }).join("");
        card.innerHTML='<div class="bu-head"><div class="bu-title"><input type="checkbox" class="bu-toggle" data-idx="'+idx+'" '+(b.active?'checked':'')+'/><span>'+escHtml(b.name)+'</span></div>'
          +'<div style="display:flex;align-items:center;gap:6px;"><span class="bu-badge">'+b.id+'</span>'+(b.core?'':'<button class="btn-danger bu-del" data-idx="'+idx+'">&times;</button>')+'</div></div>'
          +'<div class="slider-row"><div class="slider-label"><span>Pax / Reservas:</span><strong id="lblPax_'+idx+'">'+fmt(b.paxK)+'k pax</strong></div><input type="range" min="5" max="'+b.maxPaxK+'" step="5" value="'+b.paxK+'" data-idx="'+idx+'" data-type="pax"/></div>'
          +'<div class="slider-row"><div class="slider-label"><span>ASP base:</span><strong id="lblAsp_'+idx+'">'+fmt(b.asp)+' &euro;</strong></div><input type="range" min="50" max="'+b.maxAsp+'" step="10" value="'+b.asp+'" data-idx="'+idx+'" data-type="asp"/></div>'
          +'<div class="ch-mix-box"><div class="ch-mix-title"><span>Mix Canales (auto-norm.)</span><span id="lblTr_'+idx+'" style="color:#0070f2;">TR: 0,0%</span></div>'
          +'<div class="ch-bar" id="chBar_'+idx+'">'+chBarHtml+'</div>'+chSlidersHtml+'</div>'
          +'<div class="bu-metrics"><div><div class="m-lbl">TTV</div><div class="m-val" id="mTtv_'+idx+'">0 k&euro;</div></div><div><div class="m-lbl">MC I</div><div class="m-val" id="mMc_'+idx+'">0 k&euro;</div></div><div><div class="m-lbl">%Mg/TTV</div><div class="m-val" id="mPct_'+idx+'">0,0%</div></div></div>';
        grid.appendChild(card);
      });
      grid.querySelectorAll(".bu-toggle").forEach(function(cb){ cb.addEventListener("change",function(){ self._bus[Number(cb.dataset.idx)].active=cb.checked; self._renderBus(); self._recalculate(); self._dispatch("onChange"); }); });
      grid.querySelectorAll(".bu-del").forEach(function(btn){ btn.addEventListener("click",function(){ var idx=Number(btn.dataset.idx), removed=self._bus.splice(idx,1)[0]; self._renderBus(); self._recalculate(); self._showToast("BU '"+removed.name+"' eliminada"); self._dispatch("onChange"); }); });
      grid.querySelectorAll('input[type="range"]').forEach(function(sl){
        sl.addEventListener("input",function(e){
          var idx=Number(e.target.dataset.idx), t=e.target.dataset.type, val=Number(e.target.value), b=self._bus[idx];
          if (t==="pax"){ b.paxK=val; self._$("lblPax_"+idx).textContent=fmt(val)+"k pax"; }
          if (t==="asp") { b.asp=val;  self._$("lblAsp_"+idx).textContent=fmt(val)+" €"; }
          if (t==="ch") {
            b.channelMix[e.target.dataset.cid]=val;
            var norm=self._getNormalizedMix(b);
            self._channels.forEach(function(c){ var lbl=self._$("lblCh_"+idx+"_"+c.id); if(lbl) lbl.textContent=Math.round(norm[c.id]*100)+"%"; });
            var bar=self._$("chBar_"+idx);
            if (bar) bar.innerHTML=self._channels.map(function(c){ return '<div style="width:'+(norm[c.id]*100).toFixed(1)+'%;background:'+c.color+';"></div>'; }).join("");
          }
          self._lastChangedBu=b.id; self._recalculate();
        });
        sl.addEventListener("change",function(){ self._dispatch("onChange"); });
      });
    }

    _calcTotals() {
      var self=this, totTtv=0,totCogs=0,totNetSales=0,totComm=0,totMc1=0,totPax=0, perBu=[];
      this._bus.forEach(function(b){
        var norm=self._getNormalizedMix(b), baseTakeRate=0;
        self._channels.forEach(function(c){ baseTakeRate+=(norm[c.id]||0)*c.takeRate; });
        var effectiveAsp=b.asp*(1+self._props.cogsInflation*self._props.passThrough);
        var activePax=b.active?b.paxK:0, ttv=activePax*effectiveAsp;
        var cogs=activePax*b.asp*(1-baseTakeRate)*(1+self._props.cogsInflation);
        var netSales=ttv-cogs, comm=ttv*self._props.commRate, mc1=netSales-comm;
        totTtv+=ttv; totCogs+=cogs; totNetSales+=netSales; totComm+=comm; totMc1+=mc1; totPax+=activePax;
        perBu.push({id:b.id,name:b.name,active:b.active,ttv:ttv,mc1:mc1,paxK:activePax,asp:effectiveAsp,baseTakeRate:baseTakeRate});
      });
      var totMc1Base=totMc1, customVarLines=[];
      this._customVars.filter(function(v){return v.active;}).forEach(function(v){
        var adj=0;
        if(v.type==="fixed_ke") adj=-v.value;
        else if(v.type==="pct_ttv") adj=-(totTtv*v.value/100);
        else if(v.type==="pct_vn") adj=-(totNetSales*v.value/100);
        else if(v.type==="pct_mc1") adj=-(totMc1Base*v.value/100);
        else if(v.type==="income_ke") adj=v.value;
        totMc1+=adj; customVarLines.push({name:v.name,adj:adj});
      });
      return {totTtv:totTtv,totCogs:totCogs,totNetSales:totNetSales,totComm:totComm,totMc1:totMc1,totMc1Base:totMc1Base,customVarLines:customVarLines,totPax:totPax,perBu:perBu};
    }

    _recalculate() {
      var t=this._calcTotals();
      t.perBu.forEach(function(b,idx){
        var el=this._$("mTtv_"+idx); if(!el) return;
        el.textContent=fmt(b.ttv,0)+" k€";
        this._$("mMc_"+idx).textContent=fmt(b.mc1,0)+" k€";
        this._$("mPct_"+idx).textContent=(b.ttv>0?fmt((b.mc1/b.ttv)*100,1):"0,0")+"%";
        var trEl=this._$("lblTr_"+idx); if(trEl) trEl.textContent="TR: "+fmt(b.baseTakeRate*100,1)+"%";
      },this);
      this._$("kpiTtv").textContent=fmt(t.totTtv,0)+" k€";
      this._$("kpiNetSales").textContent=fmt(t.totNetSales,0)+" k€";
      this._$("kpiTakeRate").textContent="Take-Rate: "+(t.totTtv>0?fmt((t.totNetSales/t.totTtv)*100,1):"0,0")+"%";
      this._$("kpiMc1").textContent=fmt(t.totMc1,0)+" k€";
      if(t.customVarLines&&t.customVarLines.length){
        this._$("kpiMc1Pct").textContent="Base: "+fmt(t.totMc1Base,0)+" k€ · "+(t.totTtv>0?fmt((t.totMc1/t.totTtv)*100,1):"0,0")+"% TTV";
      }else{
        this._$("kpiMc1Pct").textContent="% Neto/TTV: "+(t.totTtv>0?fmt((t.totMc1/t.totTtv)*100,1):"0,0")+"%";
      }
      this._$("kpiPax").textContent=fmt(t.totPax,0)+" k";
      this._$("kpiAspAvg").textContent="ASP pond.: "+(t.totPax>0?fmt(t.totTtv/t.totPax,0):"0")+" €";
      if (this._scenarios.length){
        var ref=this._scenarios.find(function(s){return s.id===this._pvmRefId;},this)||this._scenarios[0];
        var dMc=t.totMc1-ref.totals.totMc1;
        this._$("wfCompareLabel").textContent="vs "+ref.name+": "+(dMc>=0?"+":"")+fmt(dMc,0)+" k€";
        var dTtv=t.totTtv-ref.totals.totTtv;
        this._$("kpiTtvDelta").textContent="vs "+ref.name+": "+(dTtv>=0?"+":"")+fmt(dTtv,0)+" k€";
      }
      this._renderScenarios(t); this._renderWaterfall(t); this._renderPvmBridge(t); this._renderObjectives(t); this._renderCustomVars(t); this._renderKpiAllComparison(t); this._debouncedForecast();
    }

    _renderScenarios(curTotals) {
      var self=this, t=curTotals||this._calcTotals();
      var editBanner=this._$("scenEditBanner"), editName=this._$("scenEditName");
      var editing=this._editingScenId?this._scenarios.find(function(s){return s.id===self._editingScenId;}):null;
      if (editing&&editBanner){ editBanner.classList.add("show"); editName.textContent=editing.name; }
      else if (editBanner) { editBanner.classList.remove("show"); }
      var sel=this._$("pvmRefSelect");
      if (sel) sel.innerHTML=this._scenarios.map(function(s){ return '<option value="'+s.id+'"'+(s.id===self._pvmRefId?' selected':'')+'>'+escHtml(s.name)+'</option>'; }).join("");
      var baseRef=this._scenarios.length?this._scenarios[0].totals:t;
      var thead='<thead><tr><th>Escenario</th><th style="text-align:right;">TTV</th><th style="text-align:right;">Venta Neta</th><th style="text-align:right;">MC I</th><th style="text-align:right;">%Mg</th><th style="text-align:right;">Pax</th><th style="text-align:right;">&Delta;MC I</th><th></th></tr></thead>';
      var rows='<tr class="scen-current"><td>&#9654; Actual</td><td style="text-align:right;">'+fmt(t.totTtv,0)+'</td><td style="text-align:right;">'+fmt(t.totNetSales,0)+'</td><td style="text-align:right;">'+fmt(t.totMc1,0)+'</td><td style="text-align:right;">'+(t.totTtv>0?fmt((t.totMc1/t.totTtv)*100,1):"0,0")+'%</td><td style="text-align:right;">'+fmt(t.totPax,0)+'k</td><td style="text-align:right;" class="'+(t.totMc1>=baseRef.totMc1?'pos':'neg')+'">'+(t.totMc1>=baseRef.totMc1?'+':'')+fmt(t.totMc1-baseRef.totMc1,0)+'</td><td></td></tr>';
      this._scenarios.forEach(function(sc,idx){
        var st=sc.totals, diff=st.totMc1-baseRef.totMc1;
        var isEditing=sc.id===self._editingScenId;
        var updBtn='<button class="btn btn-ghost" data-id="'+sc.id+'" title="Actualizar snapshot con estado actual" style="font-size:10px;padding:2px 5px;">&#8679;</button>';
        var renBtn='<button class="btn btn-ghost" data-id="'+sc.id+'" title="Renombrar" style="font-size:10px;padding:2px 5px;">&#9998;</button>';
        var delBtn=idx===0?'':'<button class="btn-danger" data-id="'+sc.id+'" style="font-size:10px;padding:2px 5px;">&times;</button>';
        rows+='<tr class="scen-row'+(isEditing?' scen-editing':'')+'" data-id="'+sc.id+'" title="Clic para cargar este escenario y editarlo" style="cursor:pointer;">'
          +'<td>'+escHtml(sc.name)+'</td>'
          +'<td style="text-align:right;">'+fmt(st.totTtv,0)+'</td>'
          +'<td style="text-align:right;">'+fmt(st.totNetSales,0)+'</td>'
          +'<td style="text-align:right;">'+fmt(st.totMc1,0)+'</td>'
          +'<td style="text-align:right;">'+(st.totTtv>0?fmt((st.totMc1/st.totTtv)*100,1):"0,0")+'%</td>'
          +'<td style="text-align:right;">'+fmt(st.totPax,0)+'k</td>'
          +'<td style="text-align:right;" class="'+(diff>=0?'pos':'neg')+'">'+(diff>=0?'+':'')+fmt(diff,0)+'</td>'
          +'<td><div class="scen-action-row">'+updBtn+renBtn+delBtn+'</div></td>'
          +'</tr>';
      });
      var tableHtml='<table class="scen-table">'+thead+'<tbody>'+rows+'</tbody></table>';
      this._$("scenCompareTable").innerHTML=tableHtml;
      this._$("scenCompareTable").querySelectorAll("tr.scen-row").forEach(function(row){
        row.addEventListener("click",function(e){
          if(e.target.closest("button"))return;
          var id=row.dataset.id; self._editingScenId=id; self._loadScenario(id);
        });
      });
      this._$("scenCompareTable").querySelectorAll("button[title='Actualizar snapshot con estado actual']").forEach(function(b){
        b.addEventListener("click",function(e){
          e.stopPropagation();
          var sc=self._scenarios.find(function(s){return s.id===b.dataset.id;}); if(!sc)return;
          sc.props=JSON.parse(JSON.stringify(self._props)); sc.channels=JSON.parse(JSON.stringify(self._channels)); sc.bus=JSON.parse(JSON.stringify(self._bus)); sc.customVars=JSON.parse(JSON.stringify(self._customVars)); sc.totals=self._calcTotals();
          self._showToast("Escenario '"+sc.name+"' actualizado"); self._renderScenarios(self._calcTotals());
        });
      });
      this._$("scenCompareTable").querySelectorAll("button[title='Renombrar']").forEach(function(b){
        b.addEventListener("click",function(e){
          e.stopPropagation();
          self._renameTargetId=b.dataset.id;
          var sc=self._scenarios.find(function(s){return s.id===b.dataset.id;}); if(sc) self._$("scenRenInput").value=sc.name;
          self._$("scenRenForm").classList.add("open");
        });
      });
      this._$("scenCompareTable").querySelectorAll("button.btn-danger").forEach(function(b){
        b.addEventListener("click",function(e){ e.stopPropagation(); self._deleteScenario(b.dataset.id); });
      });
    }

    _renderObjectives(t) {
      var grid=this._$("objGrid"); if(!grid)return;
      if(!this._objectives.length){ grid.innerHTML='<div style="font-size:11.5px;color:#8899aa;grid-column:1/-1;padding:6px 0;">Sin objetivos definidos. Pulsa <strong>+ Nuevo objetivo</strong> para añadir.</div>'; return; }
      var metricVal={ mc1:t.totMc1, ttv:t.totTtv, pax:t.totPax };
      var metricUnit={ mc1:"k€", ttv:"k€", pax:"k" };
      var metricLabel={ mc1:"MC I", ttv:"TTV", pax:"Pax" };
      var html=""; var self=this;
      this._objectives.forEach(function(obj){
        var cur=metricVal[obj.metric]||0, pct=obj.target>0?(cur/obj.target)*100:0;
        var sem=pct>=90?"green":pct>=70?"amber":"red";
        var semLabel=pct>=90?"▲ En objetivo":pct>=70?"≈ Próximo":"▼ Bajo objetivo";
        html+='<div class="obj-card"><div class="obj-name"><span class="obj-semaphore '+sem+'"></span>'+escHtml(obj.name)+'</div>'
          +'<div class="obj-current">'+fmt(cur,0)+' '+metricUnit[obj.metric]+'</div>'
          +'<div class="obj-target">Objetivo: '+fmt(obj.target,0)+' '+metricUnit[obj.metric]+' ('+fmt(pct,1)+'%) &nbsp;'+semLabel+'</div>'
          +'<button class="btn-danger" data-objid="'+obj.id+'" style="margin-top:5px;font-size:10px;">&times;</button></div>';
      });
      grid.innerHTML=html;
      grid.querySelectorAll(".btn-danger[data-objid]").forEach(function(b){ b.addEventListener("click",function(){ self._objectives=self._objectives.filter(function(o){return o.id!==b.dataset.objid;}); self._renderObjectives(self._calcTotals()); }); });
    }

    _renderCustomVars(t) {
      var self=this, box=this._$("cvarList");
      if(!box) return;
      if(!this._customVars.length){
        box.innerHTML='<div class="cvar-empty">Sin variables adicionales. Usa <strong>+ Nueva variable</strong> para a&ntilde;adir costes o ingresos al c&aacute;lculo de MC&nbsp;I.</div>';
        return;
      }
      var TYPE_LABEL={fixed_ke:"k€ coste",pct_ttv:"% TTV",pct_vn:"% V.Neta",pct_mc1:"% MC I",income_ke:"k€ ingreso"};
      var rows="";
      this._customVars.forEach(function(v){
        var adj=0;
        if(v.type==="fixed_ke") adj=-v.value;
        else if(v.type==="pct_ttv") adj=-(t.totTtv*v.value/100);
        else if(v.type==="pct_vn") adj=-(t.totNetSales*v.value/100);
        else if(v.type==="pct_mc1") adj=-(t.totMc1Base*v.value/100);
        else if(v.type==="income_ke") adj=v.value;
        var impCls=adj>=0?"pos":"neg";
        var impTxt=(adj>=0?"+":"")+fmt(adj,0)+" k€";
        rows+='<div class="cvar-row">'
          +'<input type="checkbox" class="cvar-active" data-id="'+v.id+'"'+(v.active?' checked':'')+' style="cursor:pointer;"/>'
          +'<strong style="font-size:11.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="'+escHtml(v.name)+'">'+escHtml(v.name)+'</strong>'
          +'<span style="background:#e8f2ff;color:#0070f2;border-radius:10px;padding:2px 7px;font-size:10px;font-weight:700;text-align:center;">'+TYPE_LABEL[v.type]+'</span>'
          +'<input type="number" class="cvar-val-in" data-id="'+v.id+'" value="'+v.value+'" min="0" max="100000" step="0.1" style="padding:3px 6px;border:1px solid #b0bec5;border-radius:4px;font-size:11.5px;width:68px;"/>'
          +'<span class="cvar-impact '+impCls+'">'+impTxt+'</span>'
          +'<button class="btn-danger cvar-del" data-id="'+v.id+'" style="font-size:10px;padding:2px 6px;">×</button>'
          +'</div>';
      });
      box.innerHTML=rows;
      box.querySelectorAll(".cvar-active").forEach(function(el){
        el.addEventListener("change",function(){
          var v=self._customVars.find(function(x){return x.id===el.dataset.id;});
          if(v){ v.active=el.checked; self._recalculate(); }
        });
      });
      box.querySelectorAll(".cvar-val-in").forEach(function(el){
        el.addEventListener("change",function(){
          var v=self._customVars.find(function(x){return x.id===el.dataset.id;});
          if(v){ v.value=parseFloat(el.value)||0; self._recalculate(); }
        });
      });
      box.querySelectorAll(".cvar-del").forEach(function(el){
        el.addEventListener("click",function(){
          self._customVars=self._customVars.filter(function(x){return x.id!==el.dataset.id;});
          self._recalculate();
        });
      });
    }

    _renderKpiAllComparison(t) {
      var box=this._$("kpiAllCmpBox"), tbl=this._$("kpiAllCmp");
      if (!box||!tbl) return;
      if (!this._scenarios.length){ box.style.display="none"; return; }
      box.style.display="block";
      var metrics=[{key:"TTV",cur:t.totTtv,fn:function(s){return s.totals.totTtv;}},{key:"Venta Neta",cur:t.totNetSales,fn:function(s){return s.totals.totNetSales;}},{key:"MC I",cur:t.totMc1,fn:function(s){return s.totals.totMc1;}},{key:"Pax",cur:t.totPax,fn:function(s){return s.totals.totPax;}}];
      var thead='<tr><th>M&eacute;trica</th>'+this._scenarios.map(function(s){return '<th>'+escHtml(s.name)+'</th>';}).join("")+'</tr>';
      var rows=metrics.map(function(m){
        var cells=this._scenarios.map(function(s){
          var ref=m.fn(s), delta=m.cur-ref, pct=ref!==0?((delta/ref)*100):0, pos=delta>=0;
          return '<td class="'+(pos?"pos":"neg")+'">'+(pos?"+":"")+fmt(delta,0)+'<br/><span style="font-size:9.5px;opacity:.8;">'+(pos?"+":"")+fmt(pct,1)+'%</span></td>';
        },this).join("");
        return '<tr><td>'+m.key+'</td>'+cells+'</tr>';
      },this).join("");
      tbl.innerHTML='<table><thead>'+thead+'</thead><tbody>'+rows+'</tbody></table>';
    }

    _debouncedForecast() { var self=this; clearTimeout(self._fcstTimer); self._fcstTimer=setTimeout(function(){ self._renderForecast(); },150); }

    _renderWaterfall(t) {
      var svg=this._$("waterfallChart"), W=700,H=205,padL=60,padR=20,padT=20,padB=34, cW=W-padL-padR,cH=H-padT-padB;
      var hasCvars=t.customVarLines&&t.customVarLines.length>0;
      var minV=Math.min(0,t.totMc1,t.totNetSales);
      if(hasCvars){var rv=t.totMc1Base;t.customVarLines.forEach(function(cv){rv+=cv.adj;minV=Math.min(minV,rv);});}
      var maxV=Math.max(t.totTtv,1000)*1.12, rangeV=maxV-minV;
      function yP(v){ return padT+cH-((v-minV)/rangeV)*cH; }
      var yZero=yP(0), cmbBase=hasCvars?t.totMc1Base:t.totMc1;
      var steps=[
        {label:"TTV Bruto",start:0,end:t.totTtv,val:t.totTtv,color:"#14488a"},
        {label:"Proveedores",start:t.totNetSales,end:t.totTtv,val:-t.totCogs,color:"#bb0000"},
        {label:"Venta Neta",start:0,end:t.totNetSales,val:t.totNetSales,color:"#008282"},
        {label:"Comis.",start:cmbBase,end:t.totNetSales,val:-t.totComm,color:"#d98200"}
      ];
      if(hasCvars){
        steps.push({label:"MC I Base",start:0,end:t.totMc1Base,val:t.totMc1Base,color:"#107e3e"});
        var runMc=t.totMc1Base;
        t.customVarLines.forEach(function(cv){
          var sl=cv.name.length>8?cv.name.slice(0,7)+'…':cv.name;
          if(cv.adj<0){steps.push({label:sl,start:runMc+cv.adj,end:runMc,val:cv.adj,color:"#bb0000"});}
          else{steps.push({label:sl,start:runMc,end:runMc+cv.adj,val:cv.adj,color:"#107e3e"});}
          runMc+=cv.adj;
        });
        steps.push({label:"MC I Final",start:0,end:t.totMc1,val:t.totMc1,color:"#005BD3"});
      }else{
        steps.push({label:"Margen MC I",start:0,end:t.totMc1,val:t.totMc1,color:"#107e3e"});
      }
      var colW=cW/steps.length, barW=Math.min(colW*0.52,55), out=[];
      for (var g=0;g<=4;g++){var gv=minV+(rangeV/4)*g,gy=yP(gv);out.push('<line x1="'+padL+'" y1="'+gy+'" x2="'+(W-padR)+'" y2="'+gy+'" stroke="#e9eef3" stroke-dasharray="3,3"/><text x="'+(padL-6)+'" y="'+(gy+3)+'" text-anchor="end" font-size="9" fill="#8899aa">'+fmt(gv/1000,0)+'M</text>');}
      if (minV<0) out.push('<line x1="'+padL+'" y1="'+yZero+'" x2="'+(W-padR)+'" y2="'+yZero+'" stroke="#bb0000" stroke-width="1" stroke-dasharray="4,2"/>');
      steps.forEach(function(st,i){ var x=padL+i*colW+(colW-barW)/2, yTop=yP(Math.max(st.start,st.end)), yBot=yP(Math.min(st.start,st.end)), h=Math.max(2,yBot-yTop); out.push('<rect x="'+x+'" y="'+yTop+'" width="'+barW+'" height="'+h+'" rx="4" fill="'+st.color+'"/><text x="'+(x+barW/2)+'" y="'+(yTop-5)+'" text-anchor="middle" font-size="10" font-weight="700" fill="'+st.color+'">'+fmt(st.val,0)+'</text><text x="'+(x+barW/2)+'" y="'+(H-12)+'" text-anchor="middle" font-size="10" font-weight="600" fill="#3b4a5c">'+st.label+'</text>'); });
      svg.innerHTML=out.join("");
    }

    _renderPvmBridge(t) {
      var pvmSec=this._$("pvmSection"), refScen=this._scenarios.find(function(s){return s.id===this._pvmRefId;},this)||this._scenarios[0];
      if (!refScen){pvmSec.style.display="none";return;} pvmSec.style.display="block";
      var refMap={},actMap={};
      refScen.totals.perBu.forEach(function(rb){refMap[rb.id]=rb;}); t.perBu.forEach(function(ab){actMap[ab.id]=ab;});
      var allIds=Object.keys(Object.assign({},refMap,actMap)), volEff=0,priceEff=0,mixEff=0,newBuEff=0;
      allIds.forEach(function(id){ var rb=refMap[id],ab=actMap[id]; if(rb&&ab){volEff+=(ab.paxK-rb.paxK)*rb.asp*rb.baseTakeRate;priceEff+=ab.paxK*(ab.asp-rb.asp)*rb.baseTakeRate;mixEff+=ab.paxK*ab.asp*(ab.baseTakeRate-rb.baseTakeRate);}else if(ab&&!rb){newBuEff+=ab.mc1;}else if(rb&&!ab){newBuEff-=rb.mc1;} });
      var deltaMc=t.totMc1-refScen.totals.totMc1, cogsEff=deltaMc-volEff-priceEff-mixEff-newBuEff;
      var effects=[{label:"Volumen",val:volEff},{label:"Precio",val:priceEff},{label:"Mix",val:mixEff},{label:"Nuevas BUs",val:newBuEff},{label:"COGS",val:cogsEff}];
      var W=700,H=160,padL=60,padR=20,padT=20,padB=34,cW=W-padL-padR,cH=H-padT-padB;
      var allVals=effects.map(function(e){return e.val;}).concat([0,deltaMc]);
      var minV=Math.min.apply(null,allVals)*1.15,maxV=Math.max.apply(null,allVals)*1.15;
      if (minV===maxV){minV-=100;maxV+=100;} var rangeV=maxV-minV;
      function yP(v){return padT+cH-((v-minV)/rangeV)*cH;} var yZero=yP(0), colW=cW/effects.length, barW=colW*0.52, out=[];
      out.push('<line x1="'+padL+'" y1="'+yZero+'" x2="'+(W-padR)+'" y2="'+yZero+'" stroke="#aaa" stroke-dasharray="3,3"/>');
      effects.forEach(function(ef,i){ var x=padL+i*colW+(colW-barW)/2, color=ef.val>=0?"#107e3e":"#bb0000", yTop=yP(Math.max(0,ef.val)), yBot=yP(Math.min(0,ef.val)), h=Math.max(2,yBot-yTop); out.push('<rect x="'+x+'" y="'+yTop+'" width="'+barW+'" height="'+h+'" rx="3" fill="'+color+'"/><text x="'+(x+barW/2)+'" y="'+(yTop-4)+'" text-anchor="middle" font-size="9.5" font-weight="700" fill="'+color+'">'+(ef.val>=0?"+":"")+fmt(ef.val,0)+'</text><text x="'+(x+barW/2)+'" y="'+(H-12)+'" text-anchor="middle" font-size="9" fill="#3b4a5c">'+ef.label+'</text>'); });
      this._$("pvmChart").innerHTML=out.join("");
    }

    _getWorkingData() {
      var data=HIST_TTV.slice();
      if (this._smoothOutliers) OUTLIER_IDX.forEach(function(idx){ var prev=idx>0?data[idx-1]:data[idx+1],next=idx<data.length-1?data[idx+1]:data[idx-1]; data[idx]=(prev+next)/2; });
      return data;
    }

    _applyCalendarOverrides(fc) {
      var self=this, result=fc.slice();
      this._campaignSlots.forEach(function(slot){
        var factor=1+(Number(slot.pct)||0)/100;
        var start=Math.max(0,Math.min(Number(slot.monthStart)||0,result.length-1));
        var end=Math.max(start,Math.min(Number(slot.monthEnd)||start,result.length-1));
        for(var m=start;m<=end;m++) result[m]*=factor;
      });
      Object.keys(self._calendarOverrides).forEach(function(mKey){ var idx=parseInt(mKey,10); if(idx>=0&&idx<result.length) result[idx]*=self._calendarOverrides[mKey]; });
      return result;
    }

    _renderForecast() {
      var data=this._getWorkingData(), hwP=this._hwParams, dhP=this._dhParams;
      var horizon=Math.max(12, this._dateTo-23);
      var rawForecasts={hw:hwMultiplicative(data,hwP.alpha,hwP.beta,hwP.gamma,horizon),dh:dampedHolt(data,dhP.alpha,dhP.beta,dhP.phi,horizon),ols:olsSeasonal(data,horizon),wma:wmaSeasonal(data,horizon)};
      var activeForEns=[]; ["hw","dh","ols","wma"].forEach(function(k){if(rawForecasts[k])activeForEns.push(rawForecasts[k]);}); rawForecasts.ens=ensembleForecast(activeForEns);
      var baseTtv=this._calcTotals().totTtv, histAvg=data.reduce(function(s,v){return s+v;},0)/data.length, scaleFactor=histAvg>0?baseTtv/(histAvg*12):1;
      var forecasts={}, self=this;
      ["hw","dh","ols","wma","ens"].forEach(function(k){ if(rawForecasts[k]) forecasts[k]=self._applyCalendarOverrides(rawForecasts[k].map(function(v){return v*scaleFactor;})); });
      var bt=runBacktest(data,6,hwP,dhP); this._updateBacktestTable(bt);
      var bestKey="hw",bestMape=Infinity; Object.keys(bt).forEach(function(k){if(bt[k]&&bt[k].mape<bestMape){bestMape=bt[k].mape;bestKey=k;}}); this._bestAlgo=bestKey;
      this._renderForecastChart(data,forecasts); this._renderDecomposition(data);
    }

    _renderForecastChart(data,forecasts) {
      var allLabels=ALL_LABELS, z=[this._dateFrom,this._dateTo], W=700,H=260,padL=55,padR=20,padT=24,padB=36, cW=W-padL-padR,cH=H-padT-padB;
      var allVals=[]; for(var i=z[0];i<=z[1];i++){if(i<data.length)allVals.push(data[i]);Object.keys(forecasts).forEach(function(k){if(forecasts[k]&&i>=24&&(i-24)<forecasts[k].length)allVals.push(forecasts[k][i-24]);});}
      if(!allVals.length)return;
      var minV=Math.min.apply(null,allVals)*0.9,maxV=Math.max.apply(null,allVals)*1.1,rangeV=maxV-minV||1,totalPts=z[1]-z[0]+1;
      function xP(idx){return padL+((idx-z[0])/(totalPts-1))*cW;} function yP(v){return padT+cH-((v-minV)/rangeV)*cH;}
      var rangeMonths=z[1]-z[0]+1, xStep=rangeMonths<=24?3:rangeMonths<=60?6:12;
      function xLbl(i){ if(rangeMonths>60&&i%12===0){return 2024+Math.floor(i/12);}return allLabels[i]; }
      var out=[], defIds=[];
      for(var g=0;g<=4;g++){var gy=padT+(cH/4)*g,gv=maxV-(rangeV/4)*g;out.push('<line x1="'+padL+'" y1="'+gy+'" x2="'+(W-padR)+'" y2="'+gy+'" stroke="#eef2f6" stroke-dasharray="3,2"/><text x="'+(padL-5)+'" y="'+(gy+3)+'" text-anchor="end" font-size="9" fill="#8899aa">'+fmt(gv/1000,0)+'M</text>');}
      for(var i=z[0];i<=z[1];i++){if(i===z[0]||i===z[1]||(i%xStep===0))out.push('<text x="'+xP(i)+'" y="'+(H-8)+'" text-anchor="middle" font-size="8.5" fill="#8899aa">'+xLbl(i)+'</text>');}
      var bestFcst=forecasts[this._bestAlgo];
      if(bestFcst){
        var aColor=ALGO_COLORS[this._bestAlgo];
        var gradId="fcstGrad_"+this._bestAlgo; defIds.push('<linearGradient id="'+gradId+'" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="'+aColor+'" stop-opacity="0.25"/><stop offset="100%" stop-color="'+aColor+'" stop-opacity="0.03"/></linearGradient>');
        var areaTop=[], i95u=[],i95l=[],i80u=[],i80l=[];
        for(var i=Math.max(z[0],24);i<=Math.min(z[1],24+bestFcst.length-1);i++){var v=bestFcst[i-24];i95u.push([xP(i),yP(v*1.16)]);i95l.push([xP(i),yP(v*0.84)]);i80u.push([xP(i),yP(v*1.08)]);i80l.push([xP(i),yP(v*0.92)]);areaTop.push([xP(i),yP(v)]);}
        if(areaTop.length){
          var polyPts95=i95u.map(function(p){return p[0]+","+p[1];}).concat(i95l.slice().reverse().map(function(p){return p[0]+","+p[1];})).join(" ");
          var polyPts80=i80u.map(function(p){return p[0]+","+p[1];}).concat(i80l.slice().reverse().map(function(p){return p[0]+","+p[1];})).join(" ");
          out.push('<polygon points="'+polyPts95+'" fill="'+aColor+'" opacity="0.07"/>');
          out.push('<polygon points="'+polyPts80+'" fill="'+aColor+'" opacity="0.12"/>');
          var bottomY=padT+cH, floorX=areaTop[0][0];
          var areaFillPts=areaTop.map(function(p){return p[0]+","+p[1];}).concat([[areaTop[areaTop.length-1][0],bottomY],[floorX,bottomY]]);
          out.push('<polygon points="'+areaFillPts.map(function(p){return p[0]+","+p[1];}).join(" ")+'" fill="url(#'+gradId+')" />');
        }
      }
      if(z[0]<=23&&z[1]>=24){var xDiv=xP(23.5);out.push('<line x1="'+xDiv+'" y1="'+padT+'" x2="'+xDiv+'" y2="'+(H-padB)+'" stroke="#aaa" stroke-dasharray="4,3"/><text x="'+(xDiv-3)+'" y="'+(padT+10)+'" text-anchor="end" font-size="8.5" fill="#888">Hist.</text><text x="'+(xDiv+3)+'" y="'+(padT+10)+'" text-anchor="start" font-size="8.5" fill="#888">Fcst.</text>');}
      var actPts=[]; for(var i=z[0];i<=Math.min(z[1],23);i++) actPts.push([xP(i),yP(data[i])]);
      if(actPts.length>1){ var dHist=mkBezier(actPts); out.push('<path d="'+dHist+'" fill="none" stroke="#14488a" stroke-width="2.2"/>'); }
      if(!this._smoothOutliers) OUTLIER_IDX.forEach(function(oi){if(oi>=z[0]&&oi<=z[1])out.push('<circle cx="'+xP(oi)+'" cy="'+yP(data[oi])+'" r="4" fill="#bb0000" opacity="0.8"/>');});
      var self=this;
      ["hw","dh","ols","wma","ens"].forEach(function(k){ if(!self._activeAlgos[k]||!forecasts[k])return;
        var pts=[]; if(z[0]<=23&&z[1]>=24&&actPts.length) pts.push(actPts[actPts.length-1]);
        for(var i=Math.max(z[0],24);i<=Math.min(z[1],24+forecasts[k].length-1);i++) pts.push([xP(i),yP(forecasts[k][i-24])]);
        if(pts.length<2)return;
        var isBest=(k===self._bestAlgo);
        var dFcst=mkBezier(pts); out.push('<path d="'+dFcst+'" fill="none" stroke="'+ALGO_COLORS[k]+'" stroke-width="'+(isBest?"2":"1.5")+'" stroke-dasharray="'+(isBest?"none":"6,3")+'"/>');
        if(isBest){ out.push('<path d="'+dFcst+'" fill="none" stroke="'+ALGO_COLORS[k]+'" stroke-width="6" opacity="0.15"/>'); }
      });
      var defs=defIds.length?'<defs>'+defIds.join("")+'</defs>':"";
      this._$("fcstChart").innerHTML=defs+out.join("");
    }

    _updateBacktestTable(bt) {
      var self=this,bestKey="hw",bestMape=Infinity;
      Object.keys(bt).forEach(function(k){if(bt[k]&&bt[k].mape<bestMape){bestMape=bt[k].mape;bestKey=k;}});
      var rows="";
      ["hw","dh","ols","wma"].forEach(function(k){ if(!bt[k])return; var badge=k===bestKey?'<span class="best-badge">&#9733; Mejor Ajuste</span>':''; rows+='<tr><td style="color:'+ALGO_COLORS[k]+';font-weight:700;">'+ALGO_NAMES[k]+badge+'</td><td>'+fmt(bt[k].mape,1)+'%</td><td>'+fmt(bt[k].rmse,0)+'</td><td style="color:'+(bt[k].bias>0?"#107e3e":"#bb0000")+';">'+(bt[k].bias>0?"+":"")+fmt(bt[k].bias,1)+'%</td><td>'+fmt(bt[k].totalFcst,0)+'</td><td><button class="apply-btn" data-algo="'+k+'">Aplicar</button></td></tr>'; });
      this._$("btestTable").innerHTML='<table class="data-table"><thead><tr><th>Algoritmo</th><th>MAPE%</th><th>RMSE</th><th>Sesgo%</th><th>Fcst</th><th></th></tr></thead><tbody>'+rows+'</tbody></table>';
      this._$("btestTable").querySelectorAll(".apply-btn").forEach(function(btn){ btn.addEventListener("click",function(){ var algo=btn.dataset.algo; self._bestAlgo=algo; Object.keys(self._activeAlgos).forEach(function(k){self._activeAlgos[k]=(k===algo);}); self._shadowRoot.querySelectorAll(".algo-chip").forEach(function(chip){chip.classList.toggle("active",chip.dataset.algo===algo);}); self._renderForecast(); self._showToast("Algoritmo "+ALGO_NAMES[algo]+" activado"); }); });
    }

    _renderDecomposition(data) {
      var sf=getSeasonalFactors(data), W=320,H=120,padL=22,padR=8,padT=28,padB=20,cW=W-padL-padR,cH=H-padT-padB;
      var colW=cW/12,barW=colW*0.65,maxSF=Math.max.apply(null,sf),minSF=Math.min.apply(null,sf),sfRange=maxSF-minSF||0.1;
      function sfY(v){return padT+cH-((v-minSF)/sfRange)*cH;} var out=[];
      sf.forEach(function(v,i){ var color=v>=1?"#0070f2":"#d98200",x=padL+i*colW+(colW-barW)/2,yTop=sfY(Math.max(1,v)),yBot=sfY(Math.min(1,v)); out.push('<rect x="'+x+'" y="'+yTop+'" width="'+barW+'" height="'+Math.max(2,yBot-yTop)+'" rx="2" fill="'+color+'" opacity="0.8"/><text x="'+(x+barW/2)+'" y="'+(yTop-3)+'" text-anchor="middle" font-size="7.5" fill="'+color+'" font-weight="700">'+v.toFixed(2).replace(".",",")+'x</text><text x="'+(x+barW/2)+'" y="'+(H-4)+'" text-anchor="middle" font-size="7.5" fill="#8899aa">'+MONTH_NAMES[i]+'</text>'); });
      out.push('<line x1="'+padL+'" y1="'+sfY(1)+'" x2="'+(W-padR)+'" y2="'+sfY(1)+'" stroke="#aaa" stroke-dasharray="2,2" stroke-width="0.8"/>');
      this._$("decompSeasonChart").innerHTML=out.join("");
      var des=data.map(function(v,i){return v/sf[i%12];}), n=des.length;
      var W2=320,H2=155,padL2=42,padR2=12,padT2=16,padB2=42,cW2=W2-padL2-padR2,cH2=H2-padT2-padB2;
      var minD=Math.min.apply(null,des)*0.96,maxD=Math.max.apply(null,des)*1.04,rangeD=maxD-minD||1;
      function dY(v){return padT2+cH2-((v-minD)/rangeD)*cH2;}
      function dX(i){return padL2+(i/(n-1))*cW2;}
      var sx=0,sy=0,sxy=0,sx2=0; for(var i=0;i<n;i++){sx+=i;sy+=des[i];sxy+=i*des[i];sx2+=i*i;}
      var b=(n*sxy-sx*sy)/(n*sx2-sx*sx), a=(sy-b*sx)/n;
      var out2=[];
      for(var g=0;g<=3;g++){
        var gv=minD+(rangeD/3)*g, gy=dY(gv);
        out2.push('<line x1="'+padL2+'" y1="'+gy+'" x2="'+(W2-padR2)+'" y2="'+gy+'" stroke="#e9eef3" stroke-dasharray="3,2" stroke-width="0.8"/>');
        out2.push('<text x="'+(padL2-4)+'" y="'+(gy+3)+'" text-anchor="end" font-size="8" fill="#8899aa">'+fmt(gv/1000,0)+'M</text>');
      }
      out2.push('<line x1="'+padL2+'" y1="'+padT2+'" x2="'+padL2+'" y2="'+(padT2+cH2)+'" stroke="#c0cdd8" stroke-width="0.8"/>');
      out2.push('<line x1="'+padL2+'" y1="'+(padT2+cH2)+'" x2="'+(W2-padR2)+'" y2="'+(padT2+cH2)+'" stroke="#c0cdd8" stroke-width="0.8"/>');
      [[0,HIST_LABELS[0]],[6,HIST_LABELS[6]],[12,HIST_LABELS[12]],[18,HIST_LABELS[18]],[n-1,HIST_LABELS[n-1]]].forEach(function(p){
        out2.push('<line x1="'+dX(p[0])+'" y1="'+(padT2+cH2)+'" x2="'+dX(p[0])+'" y2="'+(padT2+cH2+3)+'" stroke="#c0cdd8" stroke-width="0.8"/>');
        out2.push('<text x="'+dX(p[0])+'" y="'+(padT2+cH2+11)+'" text-anchor="middle" font-size="7.5" fill="#8899aa">'+p[1]+'</text>');
      });
      out2.push('<polyline points="'+des.map(function(v,i){return dX(i)+","+dY(v);}).join(" ")+'" fill="none" stroke="#14488a" stroke-width="1.5" opacity="0.55"/>');
      out2.push('<line x1="'+dX(0)+'" y1="'+dY(a)+'" x2="'+dX(n-1)+'" y2="'+dY(a+b*(n-1))+'" stroke="#107e3e" stroke-width="2.2"/>');
      var slopeSign=b>=0?'+':''; var badgeX=W2-padR2-74;
      out2.push('<rect x="'+badgeX+'" y="'+(padT2+2)+'" width="72" height="13" rx="3" fill="#e8f5ee"/>');
      out2.push('<text x="'+(badgeX+36)+'" y="'+(padT2+11)+'" text-anchor="middle" font-size="8" fill="#107e3e" font-weight="700">Tendencia '+slopeSign+fmt(b,0)+' k€/mes</text>');
      var legY=H2-10;
      out2.push('<line x1="'+padL2+'" y1="'+legY+'" x2="'+(padL2+14)+'" y2="'+legY+'" stroke="#14488a" stroke-width="1.5" opacity="0.6"/>');
      out2.push('<text x="'+(padL2+17)+'" y="'+(legY+3.5)+'" font-size="8" fill="#3b4a5c">Serie desestacionalizada</text>');
      out2.push('<line x1="'+(padL2+114)+'" y1="'+legY+'" x2="'+(padL2+128)+'" y2="'+legY+'" stroke="#107e3e" stroke-width="2"/>');
      out2.push('<text x="'+(padL2+131)+'" y="'+(legY+3.5)+'" font-size="8" fill="#3b4a5c">Tendencia lineal</text>');
      var svg=this._$("decompTrendChart"); svg.setAttribute("viewBox","0 0 320 155"); svg.innerHTML=out2.join("");
    }

    _renderCampaignSlots() {
      var self=this, container=this._$("campaignSlots"); container.innerHTML="";
      var monthOpts=MONTH_NAMES.map(function(m,i){return '<option value="'+i+'">'+m+'</option>';}).join("");
      var varOpts='<option value="ttv">TTV (ingresos)</option><option value="pax">Pasajeros</option><option value="asp">Tarifa ASP</option>';
      this._campaignSlots.forEach(function(slot,idx){
        var card=document.createElement("div"); card.className="campaign-card";
        var msOpts=MONTH_NAMES.map(function(m,i){return '<option value="'+i+'"'+(i===slot.monthStart?' selected':'')+'>'+m+'</option>';}).join("");
        var meOpts=MONTH_NAMES.map(function(m,i){return '<option value="'+i+'"'+(i===slot.monthEnd?' selected':'')+'>'+m+'</option>';}).join("");
        card.innerHTML='<div class="campaign-card-head">'
          +'<strong>&#127930; '+escHtml(slot.name||"Nueva campaña")+'</strong>'
          +'<button class="btn-danger cs-del" data-sidx="'+idx+'" style="font-size:11px;padding:2px 7px;">&times; Eliminar</button>'
          +'</div>'
          +'<div class="campaign-fields">'
          +'<label>Nombre<input type="text" class="cs-name" data-sidx="'+idx+'" value="'+escHtml(slot.name||"")+'" placeholder="Ej: Semana Santa"/></label>'
          +'<label>Variable<select class="cs-var" data-sidx="'+idx+'">'+varOpts+'</select></label>'
          +'<label>Mes inicio<select class="cs-ms" data-sidx="'+idx+'">'+msOpts+'</select></label>'
          +'<label>Mes fin<select class="cs-me" data-sidx="'+idx+'">'+meOpts+'</select></label>'
          +'<label style="grid-column:1/-1;">Variaci&oacute;n (%)<input type="number" class="cs-pct" data-sidx="'+idx+'" value="'+slot.pct+'" min="-50" max="100" step="1" style="width:120px;"/> <small style="color:#6b7c8e;">Positivo = aumento, negativo = reducci&oacute;n</small></label>'
          +'</div>';
        container.appendChild(card);
      });
      container.querySelectorAll(".cs-name").forEach(function(el){ el.addEventListener("input",function(){self._campaignSlots[Number(el.dataset.sidx)].name=el.value;}); el.addEventListener("blur",function(){self._renderCampaignSlots();}); });
      container.querySelectorAll(".cs-var").forEach(function(el){ el.addEventListener("change",function(){self._campaignSlots[Number(el.dataset.sidx)].variable=el.value; self._renderForecast();}); });
      container.querySelectorAll(".cs-ms").forEach(function(el){ el.addEventListener("change",function(){self._campaignSlots[Number(el.dataset.sidx)].monthStart=Number(el.value); self._renderForecast();}); });
      container.querySelectorAll(".cs-me").forEach(function(el){ el.addEventListener("change",function(){self._campaignSlots[Number(el.dataset.sidx)].monthEnd=Number(el.value); self._renderForecast();}); });
      container.querySelectorAll(".cs-pct").forEach(function(el){ el.addEventListener("input",function(){self._campaignSlots[Number(el.dataset.sidx)].pct=Number(el.value); self._renderForecast();}); });
      container.querySelectorAll(".cs-del").forEach(function(el){ el.addEventListener("click",function(){self._campaignSlots.splice(Number(el.dataset.sidx),1); self._renderCampaignSlots(); self._renderForecast();}); });
    }

    _updateExpertMape() {
      var bt=runBacktest(this._getWorkingData(),6,this._hwParams,this._dhParams);
      if(bt.hw) this._$("expertMape").innerHTML='MAPE HW: <strong>'+fmt(bt.hw.mape,1)+'%</strong> &nbsp;|&nbsp; DH: <strong>'+(bt.dh?fmt(bt.dh.mape,1)+'%':'&mdash;')+'</strong>';
    }

    _autoCalibrate() {
      var data=this._getWorkingData(), alphas=[0.1,0.2,0.3,0.4,0.5,0.6], betas=[0.05,0.1,0.15,0.2], gammas=[0.1,0.2,0.3,0.4];
      var bestMape=Infinity,bestA=0.4,bestB=0.1,bestG=0.3, holdout=6, train=data.slice(0,data.length-holdout), actual=data.slice(data.length-holdout);
      for(var ai=0;ai<alphas.length;ai++) for(var bi=0;bi<betas.length;bi++) for(var gi=0;gi<gammas.length;gi++){
        var fc=hwMultiplicative(train,alphas[ai],betas[bi],gammas[gi],holdout); if(!fc)continue;
        var mape=0; for(var h=0;h<holdout;h++) mape+=Math.abs((actual[h]-fc[h])/actual[h]); mape/=holdout;
        if(mape<bestMape){bestMape=mape;bestA=alphas[ai];bestB=betas[bi];bestG=gammas[gi];}
      }
      this._hwParams={alpha:bestA,beta:bestB,gamma:bestG};
      this._$("hwAlpha").value=bestA; this._$("hwAlphaVal").textContent=bestA.toFixed(2).replace(".",",");
      this._$("hwBeta").value=bestB;  this._$("hwBetaVal").textContent=bestB.toFixed(2).replace(".",",");
      this._$("hwGamma").value=bestG; this._$("hwGammaVal").textContent=bestG.toFixed(2).replace(".",",");
      this._$("autoCalResult").textContent="α="+bestA+" β="+bestB+" γ="+bestG+" → MAPE "+fmt(bestMape*100,1)+"%";
      this._renderForecast(); this._showToast("Auto-calibración HW completada — MAPE "+fmt(bestMape*100,1)+"%");
    }

    _jouleSystemPrompt(t) {
      var busStr=t.perBu.map(function(b){return escHtml(b.name)+' ('+(b.active?'activa':'inactiva')+'): TTV '+fmt(b.ttv,0)+' k€ MC I '+fmt(b.mc1,0)+' k€';}).join('; ');
      var cvStr=this._customVars.length?this._customVars.map(function(v){return v.name+(v.active?' ✓':' ✗')+' '+v.value+' '+v.type;}).join('; '):'ninguna';
      var scStr=this._scenarios.map(function(s){return s.name+': MC I '+fmt(s.totals.totMc1,0)+' k€';}).join('; ');
      return 'Eres Joule, asistente IA del Simulador Comercial P×Q & Margen para VECI, agencia de viajes española.\n\n'
        +'ESTADO ACTUAL DEL SIMULADOR:\n'
        +'TTV: '+fmt(t.totTtv,0)+' k€ | Venta Neta: '+fmt(t.totNetSales,0)+' k€ | MC I: '+fmt(t.totMc1,0)+' k€ ('+(t.totTtv>0?fmt((t.totMc1/t.totTtv)*100,1):'0,0')+'% sobre TTV) | Pax: '+fmt(t.totPax,0)+' k\n'
        +'BUs: '+busStr+'\n'
        +'Variables del modelo: '+cvStr+'\n'
        +'Escenarios: '+scStr+'\n'
        +'Parámetros: inflación COGS '+fmt(this._props.cogsInflation*100,1)+'% · pass-through '+fmt(this._props.passThrough*100,0)+'% · comisión '+fmt(this._props.commRate*100,1)+'%\n\n'
        +'INSTRUCCIONES: Responde SIEMPRE en español. Máx 150 palabras. Usa HTML simple: <strong> para énfasis, <br/> para saltos. Básate en los datos del simulador. Para cambiar parámetros indica qué control usar en la UI.';
    }

    _jouleCallAI(msg, respond) {
      if(this._jouleAiPending){respond('&#9670; Ya hay una consulta en curso, espera un momento.');return;}
      if(!this._jouleAiDeployId){ respond('&#9888; Falta el Deployment ID. Configura en &#9881;.'); return; }
      var self=this, t=this._calcTotals();
      var history=this._jouleHistory.slice(-6).filter(function(m){return !m._pending;}).map(function(m){return {role:m.role==='user'?'user':'assistant',content:m.text.replace(/<[^>]*>/g,'')};});
      this._jouleAiPending=true;
      var pendingIdx=this._jouleHistory.length;
      this._jouleHistory.push({text:'<em style="opacity:.65">&#9670; Consultando SAP AI&hellip;</em>',role:'bot',_pending:true});
      this._jouleRender();
      var aiApiUrl='https://api.ai.prod.eu-central-1.aws.ml.hana.ondemand.com';
      var deployId=this._jouleAiDeployId;
      var messages=[{role:'system',content:this._jouleSystemPrompt(t)}].concat(history).concat([{role:'user',content:msg}]);
      function callAI(token){
        return fetch(aiApiUrl+'/v2/inference/deployments/'+deployId+'/chat/completions',{
          method:'POST',
          headers:{'Content-Type':'application/json','Authorization':'Bearer '+token,'AI-Resource-Group':'default'},
          body:JSON.stringify({messages:messages,temperature:0.4,max_tokens:400,stream:false})
        });
      }
      function getToken(){
        if(self._sapToken&&self._sapToken.expires_at>Date.now()+60000){
          return Promise.resolve(self._sapToken.access_token);
        }
        var authUrl=self._jouleAiAuthUrl;
        if(!authUrl) return Promise.reject(new Error('Falta Auth URL. Configura en ⚙'));
        var creds=btoa(self._jouleAiClientId+':'+self._jouleAiKey);
        return fetch(authUrl+'/oauth/token',{
          method:'POST',
          headers:{'Authorization':'Basic '+creds,'Content-Type':'application/x-www-form-urlencoded'},
          body:'grant_type=client_credentials'
        })
        .then(function(r){return r.json();})
        .then(function(td){
          if(!td.access_token) throw new Error('OAuth: no se recibió access_token');
          self._sapToken={access_token:td.access_token,expires_at:Date.now()+(td.expires_in||3600)*1000};
          return td.access_token;
        });
      }
      getToken()
      .then(function(token){return callAI(token);})
      .then(function(r){if(!r.ok)return r.json().then(function(e){throw new Error(r.status+': '+(e.message||(e.error&&e.error.message)||JSON.stringify(e)));});return r.json();})
      .then(function(data){
        self._jouleAiPending=false;
        self._jouleHistory.splice(pendingIdx,1);
        var txt=data.choices&&data.choices[0]&&data.choices[0].message&&data.choices[0].message.content;
        if(!txt){respond('Respuesta vac&iacute;a. Verifica el Deployment ID en &#9881;.');return;}
        respond(txt.replace(/\n/g,'<br/>'));
      })
      .catch(function(err){
        self._jouleAiPending=false;
        self._jouleHistory.splice(pendingIdx,1);
        self._sapToken=null;
        var e=String(err.message||err);
        if(/401|unauthorized/i.test(e)) respond('&#9888; Client Secret inv&aacute;lido o expirado. Verifica en &#9881;.');
        else if(/403/.test(e)) respond('&#9888; Sin permisos. Verifica Client ID y Deployment ID en &#9881;.');
        else if(/404/.test(e)) respond('&#9888; Deployment ID no encontrado (404). Verifica en &#9881;.');
        else if(/429/.test(e)) respond('&#9888; L&iacute;mite de peticiones. Espera unos segundos.');
        else if(/fetch|network|Failed|blocked|CORS|CSP|Content Security/i.test(e)) respond('&#9888; <strong>Llamada bloqueada (CORS/red).</strong> SAP AI Core puede no permitir llamadas desde este dominio.<br/>Verifica la configuraci&oacute;n CORS en BTP.');
        else respond('&#9888; Error: '+escHtml(e));
      });
    }

    _runGoalSeek() {
      var target=Number(this._$("goalTarget").value)||0, lever=this._$("goalLever").value;
      var origBus=JSON.parse(JSON.stringify(this._bus)), self=this;
      function evalFactor(f){ self._bus.forEach(function(b,i){ if(!b.active)return; if(lever==="vol")b.paxK=Math.min(origBus[i].paxK*f,origBus[i].maxPaxK); if(lever==="asp")b.asp=Math.min(origBus[i].asp*f,origBus[i].maxAsp); }); return self._calcTotals().totMc1; }
      var lo=0.5,hi=2.0,result=null;
      for(var iter=0;iter<60;iter++){var mid=(lo+hi)/2,val=evalFactor(mid); if(Math.abs(val-target)<10){result=mid;break;} if(val<target)lo=mid;else hi=mid;}
      this._bus=JSON.parse(JSON.stringify(origBus));
      var resultEl=this._$("goalResult"), applyBtn=this._$("btnGoalApply");
      if(result===null){resultEl.textContent="Sin solución en [0,5×–2,0×]. Ajusta el objetivo.";resultEl.classList.add("show");applyBtn.style.display="none";this._lastGoalSolution=null;return;}
      this._lastGoalSolution={factor:result,lever:lever,origBus:origBus};
      var mc1Final=evalFactor(result); this._bus=JSON.parse(JSON.stringify(origBus));
      var pct=((result-1)*100).toFixed(1),sign=result>=1?"+":"", leverLabel=lever==="vol"?"Volumen Pax":"Tarifa ASP";
      resultEl.innerHTML="Necesitas <strong>"+sign+pct+"% en "+leverLabel+"</strong> &rarr; MC I: "+fmt(mc1Final,0)+" k&euro;";
      resultEl.classList.add("show"); applyBtn.style.display="inline-block";
    }

    _applyGoalSolution() {
      if(!this._lastGoalSolution)return; var sol=this._lastGoalSolution;
      this._bus.forEach(function(b,i){ if(!b.active)return; if(sol.lever==="vol")b.paxK=Math.min(sol.origBus[i].paxK*sol.factor,sol.origBus[i].maxPaxK); if(sol.lever==="asp")b.asp=Math.min(sol.origBus[i].asp*sol.factor,sol.origBus[i].maxAsp); });
      this._renderAll(); this._showToast("Goal Seek aplicado"); this._dispatch("onChange");
    }

    _showToast(m){ var t=this._$("toastMsg"); t.textContent=m; t.classList.add("show"); setTimeout(function(){t.classList.remove("show");},2600); }
    _dispatch(name){ this.dispatchEvent(new CustomEvent(name,{detail:{bu:this._lastChangedBu}})); }

    getBuVolume(buId)   { var b=this._bus.find(function(x){return x.id===buId;}); return (b&&b.active)?b.paxK*1000:0; }
    getBuAsp(buId)      { var b=this._bus.find(function(x){return x.id===buId;}); return b?Math.round(b.asp*(1+this._props.cogsInflation*this._props.passThrough)):0; }
    getBuMc1(buId)      { var t=this._calcTotals().perBu.find(function(x){return x.id===buId;}); return t?Math.round(t.mc1):0; }
    getTotalMc1()       { return Math.round(this._calcTotals().totMc1); }
    getBuIds()          { return JSON.stringify(this._bus.filter(function(b){return b.active;}).map(function(b){return b.id;})); }
    getScenarioNames()  { return JSON.stringify(this._scenarios.map(function(s){return s.name;})); }
    getForecastTotal12m(){ var data=this._getWorkingData(),fc=hwMultiplicative(data,this._hwParams.alpha,this._hwParams.beta,this._hwParams.gamma,12); if(!fc)return 0; var baseTtv=this._calcTotals().totTtv,histAvg=data.reduce(function(s,v){return s+v;},0)/data.length,sf=histAvg>0?baseTtv/(histAvg*12):1; return Math.round(fc.reduce(function(s,v){return s+v*sf;},0)); }
    getBestAlgorithm()  { return this._bestAlgo; }
    getBestMAPE()       { var bt=runBacktest(this._getWorkingData(),6,this._hwParams,this._dhParams); return bt[this._bestAlgo]?parseFloat(bt[this._bestAlgo].mape.toFixed(2)):0; }
    getSeasonalIndex(monthIdx){ var sf=getSeasonalFactors(this._getWorkingData()); return parseFloat((sf[monthIdx%12]||1).toFixed(4)); }
  }

  if (!customElements.get(TAG_NAME)) {
    customElements.define(TAG_NAME, VeciMarginSimulatorV3);
  }
})();
