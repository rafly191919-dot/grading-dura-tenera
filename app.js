import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js";
import { getAnalytics } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-analytics.js";
import { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";

const firebaseConfig = {
  apiKey: "AIzaSyA9hxi8keOUJG_mhdD4OSN32A1jypXrXEA",
  authDomain: "grading-dura.firebaseapp.com",
  projectId: "grading-dura",
  storageBucket: "grading-dura.firebasestorage.app",
  messagingSenderId: "455000354944",
  appId: "1:455000354944:web:69b96169f6174ec5a8b665",
  measurementId: "G-9J29KM9NHC"
};
const firebaseApp = initializeApp(firebaseConfig);
try { getAnalytics(firebaseApp); } catch (e) {}
const auth = getAuth(firebaseApp);
const LOGIN_MAP = {
  staff: { email: "staff@dura.local", label: "STAFF" },
  grading: { email: "grading@dura.local", label: "GRADING" }
};
let selectedLoginRole = "staff";


const STORAGE_KEY = "ptksd_full_complex_v1";

const defaultSuppliers = [
  { id: uid(), name: "CV LEMBAH HIJAU PERKASA", status: "active" },
  { id: uid(), name: "KOPERASI KARYA MANDIRI", status: "active" },
  { id: uid(), name: "TANI RAMPAH JAYA", status: "active" },
  { id: uid(), name: "PT PUTRA UTAMA LESTARI", status: "active" },
  { id: uid(), name: "PT MANUNGGAL ADI JAYA", status: "active" }
];

let currentRole = "grading";
const pageMeta = {
  dashboard:["Dashboard","Ringkasan operasional grading, Tenera Dura, supplier, dan sopir."],
  grading:["Input Grading","Fokus utama pada % kematangan dan total potongan."],
  td:["Input Tenera Dura","Modul terpisah dari grading."],
  rekapGrading:["Rekap Grading","Data grading lengkap per transaksi."],
  rekapTD:["Rekap Tenera Dura","Data Tenera Dura lengkap per transaksi."],
  rekapData:["Rekap Data","Kesimpulan otomatis berdasarkan filter tanggal."],
  sheetGrading:["Spreadsheet Grading","Tarikan spreadsheet detail satu kolom satu data."],
  sheetTD:["Spreadsheet Tenera Dura","Spreadsheet detail untuk Tenera Dura."],
  performance:["Performance","Ranking grading, TD, dan gabungan."],
  analytics:["Analytics","Penyebab potongan dan insight manajerial."],
  supplier:["Supplier","Kelola master supplier."]
};

const state = loadState();

function uid(){ return "id-" + Math.random().toString(36).slice(2,9) + Date.now().toString(36); }
function num(v){ return Number(v || 0); }
function fixed(v){ return Number(v || 0).toFixed(2); }
function pct(v){ return `${fixed(v)}%`; }
function escapeHtml(s){ return String(s ?? "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;"); }
function dt(iso){ const d=new Date(iso); return {date:d.toLocaleDateString("id-ID"), time:d.toLocaleTimeString("id-ID",{hour:"2-digit",minute:"2-digit"})}; }
function dateOnly(iso){ return new Date(iso).toISOString().slice(0,10); }

function loadState(){
  const raw = localStorage.getItem(STORAGE_KEY);
  if(raw){ try { return JSON.parse(raw); } catch(e){} }
  return { suppliers: defaultSuppliers, grading: [], td: [] };
}
function saveState(){ localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
function activeSuppliers(){ return state.suppliers.filter(s => s.status === "active"); }
function driverNames(){ return [...new Set([...state.grading.map(x=>x.driver), ...state.td.map(x=>x.driver)].filter(Boolean))].sort(); }

function calculateGrading(data){
  const totalBunches = num(data.totalBunches);
  const mentah=num(data.mentah), mengkal=num(data.mengkal), overripe=num(data.overripe), busuk=num(data.busuk), kosong=num(data.kosong), partheno=num(data.partheno), tikus=num(data.tikus);
  const totalCategories = mentah+mengkal+overripe+busuk+kosong+partheno+tikus;
  const masak = totalBunches-totalCategories;
  const toPct = v => totalBunches>0 ? (v/totalBunches)*100 : 0;
  const percentages = { masak:toPct(Math.max(masak,0)), mentah:toPct(mentah), mengkal:toPct(mengkal), overripe:toPct(overripe), busuk:toPct(busuk), kosong:toPct(kosong), partheno:toPct(partheno), tikus:toPct(tikus) };
  const deductions = {
    dasar:3, mentah:percentages.mentah*0.5, mengkal:percentages.mengkal*0.15,
    overripe:percentages.overripe>5 ? (percentages.overripe-5)*0.25 : 0,
    busuk:percentages.busuk, kosong:percentages.kosong, partheno:percentages.partheno*0.15, tikus:percentages.tikus*0.15
  };
  const totalDeduction = Object.values(deductions).reduce((a,b)=>a+b,0);
  let validation = {type:"info", message:"Perhitungan siap disimpan."};
  if(totalCategories>totalBunches) validation = {type:"error", message:"ERROR: Total kategori melebihi Total Janjang."};
  else if(masak<0) validation = {type:"error", message:"ERROR: Masak otomatis negatif."};
  else if(!data.driver || !data.plate || !data.supplier || totalBunches<=0) validation = {type:"warning", message:"WARNING: Lengkapi field wajib dan pastikan input logis."};
  let status="BAIK", statusClass="ok";
  if(totalDeduction>15){ status="BURUK"; statusClass="bad"; }
  else if(totalDeduction>8){ status="PERLU PERHATIAN"; statusClass="warn"; }
  return { totalBunches, mentah, mengkal, overripe, busuk, kosong, partheno, tikus, masak, percentages, deductions, totalDeduction, status, statusClass, validation };
}
function calculateTD(data){
  const tenera=num(data.tenera), dura=num(data.dura), total=tenera+dura;
  const pctTenera = total>0 ? (tenera/total)*100 : 0;
  const pctDura = total>0 ? (dura/total)*100 : 0;
  return { tenera, dura, total, pctTenera, pctDura };
}

function fillStatic(){
  document.getElementById("gradingSupplier").innerHTML = '<option value="">Pilih supplier</option>' + activeSuppliers().map(s=>`<option value="${escapeHtml(s.name)}">${escapeHtml(s.name)}</option>`).join("");
  document.getElementById("rekapGradingSupplier").innerHTML = '<option value="">Semua Supplier</option>' + state.suppliers.map(s=>`<option value="${escapeHtml(s.name)}">${escapeHtml(s.name)}</option>`).join("");
  document.getElementById("rekapDataSupplier").innerHTML = '<option value="">Semua Supplier</option>' + state.suppliers.map(s=>`<option value="${escapeHtml(s.name)}">${escapeHtml(s.name)}</option>`).join("");
  const opts = driverNames().map(n=>`<option value="${escapeHtml(n)}"></option>`).join("");
  document.getElementById("driverList").innerHTML = opts;
  document.getElementById("tdDriverList").innerHTML = opts;
}

function applyRoleUI(){
  document.getElementById("roleLabel").textContent = LOGIN_MAP[currentRole]?.label || currentRole.toUpperCase();
  document.querySelectorAll(".staff-only,.staff-only-page").forEach(el=>el.classList.toggle("hidden", currentRole!=="staff"));
  if(currentRole!=="staff"){
    const active = document.querySelector(".menu-item.active")?.dataset.page;
    if(["sheetGrading","sheetTD","performance","analytics","supplier"].includes(active)) switchPage("dashboard");
  }
}

function switchPage(page){
  document.querySelectorAll(".menu-item").forEach(b=>b.classList.remove("active"));
  const btn = document.querySelector(`.menu-item[data-page="${page}"]`);
  if(btn) btn.classList.add("active");
  document.querySelectorAll(".page").forEach(p=>p.classList.remove("active"));
  document.getElementById(`page-${page}`).classList.add("active");
  document.getElementById("pageTitle").textContent = pageMeta[page][0];
  document.getElementById("pageSubtitle").textContent = pageMeta[page][1];
  document.getElementById("summaryCards").classList.toggle("hidden", page!=="dashboard");
}

function metric(label,val){ return `<div class="metric"><span>${label}</span><strong>${val}</strong></div>`; }
function stat(title,meta,score=0){ return `<div class="stat"><strong>${escapeHtml(title)}</strong><div class="meta">${meta}</div><div class="bar"><div style="width:${Math.min(100, Math.abs(score)*4)}%"></div></div></div>`; }

function supplierStats(rows=state.grading){
  const map={};
  rows.forEach(r=>{
    if(!map[r.supplier]) map[r.supplier] = { name:r.supplier, count:0, totalJanjang:0, masakPct:0, totalDed:0, maxDed:-Infinity, minDed:Infinity };
    const x=map[r.supplier]; x.count++; x.totalJanjang+=r.totalBunches; x.masakPct+=r.percentages.masak; x.totalDed+=r.totalDeduction; x.maxDed=Math.max(x.maxDed,r.totalDeduction); x.minDed=Math.min(x.minDed,r.totalDeduction);
  });
  return Object.values(map).map(x=>({...x, avgMasak:x.count?x.masakPct/x.count:0, avgDed:x.count?x.totalDed/x.count:0})).sort((a,b)=>a.avgDed-b.avgDed);
}
function driverStats(rows=state.grading){
  const map={};
  rows.forEach(r=>{
    if(!map[r.driver]) map[r.driver] = { name:r.driver, count:0, totalJanjang:0, masakPct:0, totalDed:0, suppliers:{} };
    const x=map[r.driver]; x.count++; x.totalJanjang+=r.totalBunches; x.masakPct+=r.percentages.masak; x.totalDed+=r.totalDeduction; x.suppliers[r.supplier]=(x.suppliers[r.supplier]||0)+1;
  });
  return Object.values(map).map(x=>({...x, avgMasak:x.count?x.masakPct/x.count:0, avgDed:x.count?x.totalDed/x.count:0, topSupplier:Object.entries(x.suppliers).sort((a,b)=>b[1]-a[1])[0]?.[0]||"-"})).sort((a,b)=>b.totalJanjang-a.totalJanjang);
}
function tdDriverStats(rows=state.td){
  const map={};
  rows.forEach(r=>{
    if(!map[r.driver]) map[r.driver] = { name:r.driver, count:0, total:0, totalTenera:0, totalDura:0, plates:{} };
    const x=map[r.driver]; x.count++; x.total+=r.total; x.totalTenera+=r.pctTenera; x.totalDura+=r.pctDura; x.plates[r.plate]=(x.plates[r.plate]||0)+1;
  });
  return Object.values(map).map(x=>({...x, avgTenera:x.count?x.totalTenera/x.count:0, avgDura:x.count?x.totalDura/x.count:0, topPlate:Object.entries(x.plates).sort((a,b)=>b[1]-a[1])[0]?.[0]||"-"})).sort((a,b)=>b.total-a.total);
}
function causeTotals(rows=state.grading){
  const out={mentah:0,mengkal:0,overripe:0,busuk:0,kosong:0,partheno:0,tikus:0};
  rows.forEach(r=>Object.keys(out).forEach(k=>out[k]+=r.deductions[k]||0));
  return out;
}
function insights(rows=state.grading){
  if(!rows.length) return ["Belum ada data grading. Mulai input transaksi pertama."];
  const avgMasak = rows.reduce((a,x)=>a+x.percentages.masak,0)/rows.length;
  const avgDed = rows.reduce((a,x)=>a+x.totalDeduction,0)/rows.length;
  const worst = [...rows].sort((a,b)=>b.totalDeduction-a.totalDeduction)[0];
  const cause = Object.entries(causeTotals(rows)).sort((a,b)=>b[1]-a[1])[0];
  return [
    `Rata-rata kematangan saat ini ${pct(avgMasak)}.`,
    `Rata-rata total potongan saat ini ${pct(avgDed)}.`,
    worst ? `Potongan tertinggi berasal dari ${worst.driver} (${pct(worst.totalDeduction)}).` : "Belum ada potongan tertinggi.",
    cause ? `Penyebab potongan terbesar adalah ${cause[0]} (${pct(cause[1])}).` : "Belum ada penyebab dominan."
  ];
}

function renderSummaryCards(){
  const activePage = document.querySelector(".menu-item.active")?.dataset.page || "dashboard";
  document.getElementById("summaryCards").classList.toggle("hidden", activePage!=="dashboard");
  const g=state.grading, td=state.td;
  const totalJanjang=g.reduce((a,x)=>a+x.totalBunches,0);
  const avgMasak=g.length?g.reduce((a,x)=>a+x.percentages.masak,0)/g.length:0;
  const avgDed=g.length?g.reduce((a,x)=>a+x.totalDeduction,0)/g.length:0;
  const avgT=td.length?td.reduce((a,x)=>a+x.pctTenera,0)/td.length:0;
  document.getElementById("summaryCards").innerHTML = `
    <div class="summary-card"><span class="label">Total Janjang</span><span class="value">${totalJanjang}</span><span class="sub">Akumulasi grading</span></div>
    <div class="summary-card"><span class="label">Rata-rata % Masak</span><span class="value">${pct(avgMasak)}</span><span class="sub">Fokus kematangan</span></div>
    <div class="summary-card hot"><span class="label">Rata-rata Potongan</span><span class="value">${pct(avgDed)}</span><span class="sub">Fokus utama UI</span></div>
    <div class="summary-card"><span class="label">Rata-rata % Tenera</span><span class="value">${pct(avgT)}</span><span class="sub">Modul Tenera Dura</span></div>
  `;
}

function renderDashboard(){
  const g=state.grading, td=state.td;
  document.getElementById("dashGrading").innerHTML = [
    metric("Data Grading", g.length),
    metric("Total Janjang", g.reduce((a,x)=>a+x.totalBunches,0)),
    metric("% Masak Rata-rata", pct(g.length?g.reduce((a,x)=>a+x.percentages.masak,0)/g.length:0)),
    metric("Potongan Rata-rata", pct(g.length?g.reduce((a,x)=>a+x.totalDeduction,0)/g.length:0))
  ].join("");
  document.getElementById("dashTD").innerHTML = [
    metric("Data TD", td.length),
    metric("Total TD", td.reduce((a,x)=>a+x.total,0)),
    metric("% Tenera Rata-rata", pct(td.length?td.reduce((a,x)=>a+x.pctTenera,0)/td.length:0)),
    metric("% Dura Rata-rata", pct(td.length?td.reduce((a,x)=>a+x.pctDura,0)/td.length:0))
  ].join("");
  document.getElementById("dashInsights").innerHTML = insights().map(t=>`<div class="stat">${t}</div>`).join("");
  document.getElementById("dashSuppliers").innerHTML = supplierStats().slice(0,8).map(x=>stat(x.name, `Transaksi: ${x.count} | Total Janjang: ${x.totalJanjang} | % Masak: ${pct(x.avgMasak)} | Potongan: ${pct(x.avgDed)}`, x.avgDed)).join("") || `<div class="stat">Belum ada data supplier.</div>`;
  document.getElementById("dashDrivers").innerHTML = driverStats().slice(0,8).map(x=>stat(x.name, `Transaksi: ${x.count} | Total Janjang: ${x.totalJanjang} | % Masak: ${pct(x.avgMasak)} | Potongan: ${pct(x.avgDed)}`, x.avgDed)).join("") || `<div class="stat">Belum ada data sopir.</div>`;
}

function renderGradingLive(){
  const data = Object.fromEntries(new FormData(document.getElementById("gradingForm")).entries());
  const calc = calculateGrading(data);
  document.getElementById("gradingTotalDeduction").textContent = pct(calc.totalDeduction);
  const st = document.getElementById("gradingStatus"); st.className = `status ${calc.statusClass}`; st.textContent = calc.status;
  document.getElementById("gradingLiveCards").innerHTML = [
    metric("Total Janjang", calc.totalBunches),
    metric("Masak", calc.masak),
    metric("% Masak", pct(calc.percentages.masak)),
    metric("Potongan Dasar", pct(calc.deductions.dasar))
  ].join("");
  const rows = [
    ["Masak",calc.masak,calc.percentages.masak,0],["Mentah",calc.mentah,calc.percentages.mentah,calc.deductions.mentah],
    ["Mengkal",calc.mengkal,calc.percentages.mengkal,calc.deductions.mengkal],["Overripe",calc.overripe,calc.percentages.overripe,calc.deductions.overripe],
    ["Busuk",calc.busuk,calc.percentages.busuk,calc.deductions.busuk],["Tandan Kosong",calc.kosong,calc.percentages.kosong,calc.deductions.kosong],
    ["Parthenocarpi",calc.partheno,calc.percentages.partheno,calc.deductions.partheno],["Makan Tikus",calc.tikus,calc.percentages.tikus,calc.deductions.tikus]
  ];
  document.getElementById("gradingBreakdown").innerHTML = rows.map(r=>`<tr><td>${r[0]}</td><td>${r[1]}</td><td>${pct(r[2])}</td><td>${pct(r[3])}</td></tr>`).join("");
  const v=document.getElementById("gradingValidation"); v.className=`alert ${calc.validation.type}`; v.textContent=calc.validation.message;
}
function renderTDLive(){
  const data = Object.fromEntries(new FormData(document.getElementById("tdForm")).entries());
  const calc = calculateTD(data);
  document.getElementById("tdTotal").textContent = calc.total;
  document.getElementById("tdPctTenera").textContent = pct(calc.pctTenera);
  document.getElementById("tdPctDura").textContent = pct(calc.pctDura);
  document.getElementById("tdDominant").textContent = calc.pctTenera===calc.pctDura ? "-" : (calc.pctTenera>calc.pctDura?"Tenera":"Dura");
  document.getElementById("tdBarTenera").style.width = `${calc.pctTenera}%`;
  document.getElementById("tdBarDura").style.width = `${calc.pctDura}%`;
  document.getElementById("tdDonut").style.background = `conic-gradient(var(--primary) ${calc.pctTenera*3.6}deg,#efc56e 0deg)`;
  document.getElementById("tdDonutText").textContent = pct(calc.pctTenera);
}

function historyHint(name){
  const last = [...state.grading].filter(x=>x.driver.toLowerCase()===name.toLowerCase()).sort((a,b)=>new Date(b.createdAt)-new Date(a.createdAt))[0];
  if(!last){ document.getElementById("driverHint").textContent = "Belum ada histori sopir."; return; }
  document.getElementById("gradingPlate").value = last.plate;
  document.getElementById("gradingSupplier").value = last.supplier;
  document.getElementById("driverHint").textContent = `Histori terakhir: Plat ${last.plate} | Supplier ${last.supplier}`;
}

function filterDate(rows,start,end){
  return rows.filter(r=>{
    const d = dateOnly(r.createdAt);
    if(start && d<start) return false;
    if(end && d>end) return false;
    return true;
  });
}

function renderRekapGrading(){
  let rows = filterDate(state.grading, document.getElementById("rekapGradingStart").value, document.getElementById("rekapGradingEnd").value);
  const q=document.getElementById("rekapGradingSearch").value.toLowerCase(), s=document.getElementById("rekapGradingSupplier").value;
  rows = rows.filter(r=>(!q || `${r.driver} ${r.plate} ${r.supplier}`.toLowerCase().includes(q)) && (!s || r.supplier===s));
  document.getElementById("rekapGradingTable").innerHTML = rows.map(r=>{const n=dt(r.createdAt); return `<tr data-detail-type="grading" data-detail-id="${r.id}"><td>${n.date}</td><td>${n.time}</td><td>${escapeHtml(r.driver)}</td><td>${escapeHtml(r.plate)}</td><td>${escapeHtml(r.supplier)}</td><td>${r.totalBunches}</td><td>${pct(r.percentages.masak)}</td><td>${pct(r.totalDeduction)}</td><td>${r.revised?'Revisi':'-'}</td></tr>`;}).join("") || `<tr><td colspan="9">Tidak ada data grading.</td></tr>`;
}
function renderRekapTD(){
  let rows = filterDate(state.td, document.getElementById("rekapTDStart").value, document.getElementById("rekapTDEnd").value);
  const q=document.getElementById("rekapTDSearch").value.toLowerCase();
  rows = rows.filter(r=>!q || `${r.driver} ${r.plate}`.toLowerCase().includes(q));
  document.getElementById("rekapTDTable").innerHTML = rows.map(r=>{const n=dt(r.createdAt); return `<tr data-detail-type="td" data-detail-id="${r.id}"><td>${n.date}</td><td>${n.time}</td><td>${escapeHtml(r.driver)}</td><td>${escapeHtml(r.plate)}</td><td>${r.tenera}</td><td>${r.dura}</td><td>${pct(r.pctTenera)}</td><td>${pct(r.pctDura)}</td><td>${r.revised?'Revisi':'-'}</td></tr>`;}).join("") || `<tr><td colspan="9">Tidak ada data Tenera Dura.</td></tr>`;
}

function getRekapDataFiltered(){
  const start=document.getElementById("rekapDataStart").value, end=document.getElementById("rekapDataEnd").value, supplier=document.getElementById("rekapDataSupplier").value, driver=document.getElementById("rekapDataDriver").value.toLowerCase();
  const g = filterDate(state.grading,start,end).filter(r=>(!supplier || r.supplier===supplier) && (!driver || r.driver.toLowerCase().includes(driver)));
  const td = filterDate(state.td,start,end).filter(r=>!driver || r.driver.toLowerCase().includes(driver));
  return {start,end,g,td};
}
function renderRekapData(){
  const {start,end,g,td} = getRekapDataFiltered();
  const avgMasak = g.length?g.reduce((a,x)=>a+x.percentages.masak,0)/g.length:0;
  const avgDed = g.length?g.reduce((a,x)=>a+x.totalDeduction,0)/g.length:0;
  const avgT = td.length?td.reduce((a,x)=>a+x.pctTenera,0)/td.length:0;
  const avgD = td.length?td.reduce((a,x)=>a+x.pctDura,0)/td.length:0;
  const cause = Object.entries(causeTotals(g)).sort((a,b)=>b[1]-a[1])[0]?.[0] || "-";
  const bestSupplier = supplierStats(g)[0]?.name || "-";
  const topDriver = driverStats(g)[0]?.name || "-";
  const topTDDriver = tdDriverStats(td)[0]?.name || "-";
  document.getElementById("rekapDataGradingSummary").innerHTML = [
    stat("Periode", `${start||'-'} s/d ${end||'-'}`),
    stat("Transaksi", `${g.length} transaksi | Total Janjang: ${g.reduce((a,x)=>a+x.totalBunches,0)}`),
    stat("Kematangan", `Rata-rata % Masak: ${pct(avgMasak)}`, avgMasak),
    stat("Potongan", `Rata-rata Potongan: ${pct(avgDed)} | Penyebab: ${cause}`, avgDed),
    stat("Highlight", `Supplier terbaik: ${bestSupplier} | Sopir terbanyak: ${topDriver}`)
  ].join("");
  document.getElementById("rekapDataTDSummary").innerHTML = [
    stat("Periode", `${start||'-'} s/d ${end||'-'}`),
    stat("Transaksi TD", `${td.length} transaksi | Total TD: ${td.reduce((a,x)=>a+x.total,0)}`),
    stat("Komposisi", `Rata-rata % Tenera: ${pct(avgT)} | Rata-rata % Dura: ${pct(avgD)}`, avgT),
    stat("Highlight", `Sopir TD terbanyak: ${topTDDriver}`)
  ].join("");
  document.getElementById("rekapDataSupplierTable").innerHTML = supplierStats(g).map(x=>`<tr><td>${escapeHtml(x.name)}</td><td>${x.count}</td><td>${x.totalJanjang}</td><td>${pct(x.avgMasak)}</td><td>${pct(x.avgDed)}</td></tr>`).join("") || `<tr><td colspan="5">Tidak ada data supplier.</td></tr>`;
  const drows = driverStats(g).map(x=>({...x, tdCount: tdDriverStats(td).find(t=>t.name===x.name)?.count || 0}));
  document.getElementById("rekapDataDriverTable").innerHTML = drows.map(x=>`<tr><td>${escapeHtml(x.name)}</td><td>${x.count}</td><td>${x.totalJanjang}</td><td>${pct(x.avgMasak)}</td><td>${x.tdCount}</td></tr>`).join("") || `<tr><td colspan="5">Tidak ada data sopir.</td></tr>`;
}

function renderSheetGrading(){
  const q=document.getElementById("sheetGradingSearch").value.toLowerCase();
  const rows=state.grading.filter(r=>!q || JSON.stringify(r).toLowerCase().includes(q));
  const cols=[["date","Tanggal"],["time","Jam"],["driver","Sopir"],["plate","Plat"],["supplier","Supplier"],["totalBunches","Total Janjang"],["masak","Masak"],["pctMasak","% Masak"],["mentah","Mentah"],["pctMentah","% Mentah"],["mengkal","Mengkal"],["pctMengkal","% Mengkal"],["overripe","Overripe"],["pctOverripe","% Overripe"],["busuk","Busuk"],["pctBusuk","% Busuk"],["kosong","Tandan Kosong"],["pctKosong","% Tandan Kosong"],["partheno","Parthenocarpi"],["pctPartheno","% Parthenocarpi"],["tikus","Makan Tikus"],["pctTikus","% Makan Tikus"],["dedDasar","Potongan Dasar"],["dedMentah","Potongan Mentah"],["dedMengkal","Potongan Mengkal"],["dedOverripe","Potongan Overripe"],["dedBusuk","Potongan Busuk"],["dedKosong","Potongan Tandan Kosong"],["dedPartheno","Potongan Parthenocarpi"],["dedTikus","Potongan Makan Tikus"],["totalDeduction","Total Potongan"],["revised","Revisi"],["revisedAt","Waktu Revisi"],["actions","Aksi"]];
  document.getElementById("sheetGradingTable").innerHTML = `<thead><tr>${cols.map(c=>`<th>${c[1]}</th>`).join("")}</tr></thead><tbody>${
    rows.map(r=>{
      const n=dt(r.createdAt);
      const v={date:n.date,time:n.time,driver:r.driver,plate:r.plate,supplier:r.supplier,totalBunches:r.totalBunches,masak:r.masak,pctMasak:fixed(r.percentages.masak),mentah:r.mentah,pctMentah:fixed(r.percentages.mentah),mengkal:r.mengkal,pctMengkal:fixed(r.percentages.mengkal),overripe:r.overripe,pctOverripe:fixed(r.percentages.overripe),busuk:r.busuk,pctBusuk:fixed(r.percentages.busuk),kosong:r.kosong,pctKosong:fixed(r.percentages.kosong),partheno:r.partheno,pctPartheno:fixed(r.percentages.partheno),tikus:r.tikus,pctTikus:fixed(r.percentages.tikus),dedDasar:fixed(r.deductions.dasar),dedMentah:fixed(r.deductions.mentah),dedMengkal:fixed(r.deductions.mengkal),dedOverripe:fixed(r.deductions.overripe),dedBusuk:fixed(r.deductions.busuk),dedKosong:fixed(r.deductions.kosong),dedPartheno:fixed(r.deductions.partheno),dedTikus:fixed(r.deductions.tikus),totalDeduction:fixed(r.totalDeduction),revised:r.revised?'Ya':'-',revisedAt:r.revisedAt?dt(r.revisedAt).date+' '+dt(r.revisedAt).time:'-'};
      return `<tr data-id="${r.id}">${cols.map(([k])=>{ if(k==="actions") return `<td><div class="action-cell"><button type="button" class="danger-btn" data-delete-grading="${r.id}">Hapus</button></div></td>`; const editable=["driver","plate","supplier","totalBunches","mentah","mengkal","overripe","busuk","kosong","partheno","tikus"].includes(k); return `<td ${editable?`class="editable" contenteditable="true" data-key="${k}"`:''}>${escapeHtml(v[k])}</td>`;}).join('')}</tr>`;
    }).join('')
  }</tbody>`;
}
function renderSheetTD(){
  const q=document.getElementById("sheetTDSearch").value.toLowerCase();
  const rows=state.td.filter(r=>!q || JSON.stringify(r).toLowerCase().includes(q));
  const cols=[["date","Tanggal"],["time","Jam"],["driver","Sopir"],["plate","Plat"],["tenera","Tenera"],["dura","Dura"],["total","Total TD"],["pctTenera","% Tenera"],["pctDura","% Dura"],["revised","Revisi"],["revisedAt","Waktu Revisi"],["actions","Aksi"]];
  document.getElementById("sheetTDTable").innerHTML = `<thead><tr>${cols.map(c=>`<th>${c[1]}</th>`).join("")}</tr></thead><tbody>${
    rows.map(r=>{
      const n=dt(r.createdAt);
      const v={date:n.date,time:n.time,driver:r.driver,plate:r.plate,tenera:r.tenera,dura:r.dura,total:r.total,pctTenera:fixed(r.pctTenera),pctDura:fixed(r.pctDura),revised:r.revised?'Ya':'-',revisedAt:r.revisedAt?dt(r.revisedAt).date+' '+dt(r.revisedAt).time:'-'};
      return `<tr data-id="${r.id}">${cols.map(([k])=>{ if(k==="actions") return `<td><div class="action-cell"><button type="button" class="danger-btn" data-delete-td="${r.id}">Hapus</button></div></td>`; const editable=["driver","plate","tenera","dura"].includes(k); return `<td ${editable?`class="editable" contenteditable="true" data-key="${k}"`:''}>${escapeHtml(v[k])}</td>`;}).join('')}</tr>`;
    }).join('')
  }</tbody>`;
}

function renderPerformance(){
  const mode=document.getElementById("performanceMode").value, view=document.getElementById("performanceView").value;
  const head=document.getElementById("performanceHead"), body=document.getElementById("performanceBody");
  if(mode==="grading" && view==="supplier"){
    const rows=supplierStats();
    head.innerHTML=`<tr><th>Ranking</th><th>Supplier</th><th>Transaksi</th><th>Total Janjang</th><th>% Masak</th><th>Potongan</th><th>Max</th><th>Min</th></tr>`;
    body.innerHTML=rows.map((r,i)=>`<tr><td>${i+1}</td><td>${escapeHtml(r.name)}</td><td>${r.count}</td><td>${r.totalJanjang}</td><td>${pct(r.avgMasak)}</td><td>${pct(r.avgDed)}</td><td>${pct(r.maxDed)}</td><td>${pct(r.minDed)}</td></tr>`).join("") || `<tr><td colspan="8">Tidak ada data.</td></tr>`;
  } else if(mode==="grading" && view==="driver"){
    const rows=driverStats();
    head.innerHTML=`<tr><th>Ranking</th><th>Sopir</th><th>Transaksi</th><th>Total Janjang</th><th>% Masak</th><th>Potongan</th><th>Supplier Terbanyak</th></tr>`;
    body.innerHTML=rows.map((r,i)=>`<tr><td>${i+1}</td><td>${escapeHtml(r.name)}</td><td>${r.count}</td><td>${r.totalJanjang}</td><td>${pct(r.avgMasak)}</td><td>${pct(r.avgDed)}</td><td>${escapeHtml(r.topSupplier)}</td></tr>`).join("") || `<tr><td colspan="7">Tidak ada data.</td></tr>`;
  } else if(mode==="td" && view==="driver"){
    const rows=tdDriverStats();
    head.innerHTML=`<tr><th>Ranking</th><th>Sopir</th><th>Data TD</th><th>Total TD</th><th>% Tenera</th><th>% Dura</th><th>Plat Terbanyak</th></tr>`;
    body.innerHTML=rows.map((r,i)=>`<tr><td>${i+1}</td><td>${escapeHtml(r.name)}</td><td>${r.count}</td><td>${r.total}</td><td>${pct(r.avgTenera)}</td><td>${pct(r.avgDura)}</td><td>${escapeHtml(r.topPlate)}</td></tr>`).join("") || `<tr><td colspan="7">Tidak ada data.</td></tr>`;
  } else if(mode==="td" && view==="supplier"){
    head.innerHTML=`<tr><th>Ranking</th><th>Supplier</th><th>Data TD</th><th>Total TD</th><th>% Tenera</th><th>% Dura</th><th>Keterangan</th></tr>`;
    body.innerHTML=supplierStats().map((r,i)=>`<tr><td>${i+1}</td><td>${escapeHtml(r.name)}</td><td>-</td><td>-</td><td>-</td><td>-</td><td>TD tidak terkait langsung supplier</td></tr>`).join("") || `<tr><td colspan="7">Tidak ada data.</td></tr>`;
  } else {
    if(view==="supplier"){
      const rows=supplierStats().map(r=>({name:r.name, gradingScore:100-r.avgDed, tdScore:0, combined:100-r.avgDed})).sort((a,b)=>b.combined-a.combined);
      head.innerHTML=`<tr><th>Ranking</th><th>Supplier</th><th>Score Grading</th><th>Score TD</th><th>Score Gabungan</th><th>Ringkasan</th></tr>`;
      body.innerHTML=rows.map((r,i)=>`<tr><td>${i+1}</td><td>${escapeHtml(r.name)}</td><td>${fixed(r.gradingScore)}</td><td>-</td><td>${fixed(r.combined)}</td><td>Gabungan didominasi grading</td></tr>`).join("") || `<tr><td colspan="6">Tidak ada data.</td></tr>`;
    } else {
      const gRows=driverStats(), tdRows=tdDriverStats();
      const rows=gRows.map(g=>{const t=tdRows.find(x=>x.name===g.name); const gradingScore=100-g.avgDed; const tdScore=t?t.avgTenera:0; return {name:g.name, gradingScore, tdScore, combined:(gradingScore+tdScore)/2, count:g.count, tdCount:t?.count||0};}).sort((a,b)=>b.combined-a.combined);
      head.innerHTML=`<tr><th>Ranking</th><th>Sopir</th><th>Score Grading</th><th>Score TD</th><th>Score Gabungan</th><th>Transaksi</th><th>Data TD</th></tr>`;
      body.innerHTML=rows.map((r,i)=>`<tr><td>${i+1}</td><td>${escapeHtml(r.name)}</td><td>${fixed(r.gradingScore)}</td><td>${fixed(r.tdScore)}</td><td>${fixed(r.combined)}</td><td>${r.count}</td><td>${r.tdCount}</td></tr>`).join("") || `<tr><td colspan="7">Tidak ada data.</td></tr>`;
    }
  }
}

function renderAnalytics(){
  document.getElementById("analyticsCauses").innerHTML=Object.entries(causeTotals()).sort((a,b)=>b[1]-a[1]).map(([k,v])=>stat(k,`Akumulasi potongan: ${pct(v)}`,v)).join("") || `<div class="stat">Belum ada data.</div>`;
  document.getElementById("analyticsInsights").innerHTML=insights().map(t=>`<div class="stat">${t}</div>`).join("");
}
function renderSuppliers(){
  document.getElementById("supplierList").innerHTML=state.suppliers.map(s=>`<div class="supplier-item"><div><strong>${escapeHtml(s.name)}</strong><br><span class="mini-badge ${s.status==='inactive'?'inactive':''}">${s.status==='active'?'Aktif':'Nonaktif'}</span></div><div><button class="text-btn" data-edit-supplier="${s.id}">Edit</button><button class="text-btn" data-toggle-supplier="${s.id}">${s.status==='active'?'Nonaktifkan':'Aktifkan'}</button></div></div>`).join("");
}

function markRevised(row){ row.revised=true; row.revisedAt=new Date().toISOString(); }

function exportTable(filename, headers, rows){
  const html=`<html><head><meta charset="UTF-8"></head><body><table border="1"><tr>${headers.map(h=>`<th style="font-weight:bold;background:#ececec">${h}</th>`).join("")}</tr>${rows.map(r=>`<tr>${r.map(v=>`<td>${String(v??"")}</td>`).join("")}</tr>`).join("")}</table></body></html>`;
  const blob=new Blob([html],{type:"application/vnd.ms-excel"});
  const a=document.createElement("a"); a.href=URL.createObjectURL(blob); a.download=filename; a.click();
}
function exportGrading(){
  const rows=filterDate(state.grading, document.getElementById("rekapGradingStart").value, document.getElementById("rekapGradingEnd").value);
  const headers=["Tanggal","Jam","Sopir","Plat","Supplier","Total Janjang","Masak","% Masak","Mentah","% Mentah","Mengkal","% Mengkal","Overripe","% Overripe","Busuk","% Busuk","Tandan Kosong","% Tandan Kosong","Parthenocarpi","% Parthenocarpi","Makan Tikus","% Makan Tikus","Potongan Dasar","Potongan Mentah","Potongan Mengkal","Potongan Overripe","Potongan Busuk","Potongan Tandan Kosong","Potongan Parthenocarpi","Potongan Makan Tikus","Total Potongan","Revisi","Waktu Revisi"];
  const data=rows.map(r=>{const n=dt(r.createdAt); return [n.date,n.time,r.driver,r.plate,r.supplier,r.totalBunches,r.masak,fixed(r.percentages.masak),r.mentah,fixed(r.percentages.mentah),r.mengkal,fixed(r.percentages.mengkal),r.overripe,fixed(r.percentages.overripe),r.busuk,fixed(r.percentages.busuk),r.kosong,fixed(r.percentages.kosong),r.partheno,fixed(r.percentages.partheno),r.tikus,fixed(r.percentages.tikus),fixed(r.deductions.dasar),fixed(r.deductions.mentah),fixed(r.deductions.mengkal),fixed(r.deductions.overripe),fixed(r.deductions.busuk),fixed(r.deductions.kosong),fixed(r.deductions.partheno),fixed(r.deductions.tikus),fixed(r.totalDeduction),r.revised?'Ya':'-',r.revisedAt?dt(r.revisedAt).date+' '+dt(r.revisedAt).time:'-'];});
  exportTable("grading-pt-kedap-saayaq-dua.xls", headers, data);
}
function exportTD(){
  const rows=filterDate(state.td, document.getElementById("rekapTDStart").value, document.getElementById("rekapTDEnd").value);
  const headers=["Tanggal","Jam","Sopir","Plat","Tenera","Dura","Total TD","% Tenera","% Dura","Revisi","Waktu Revisi"];
  const data=rows.map(r=>{const n=dt(r.createdAt); return [n.date,n.time,r.driver,r.plate,r.tenera,r.dura,r.total,fixed(r.pctTenera),fixed(r.pctDura),r.revised?'Ya':'-',r.revisedAt?dt(r.revisedAt).date+' '+dt(r.revisedAt).time:'-'];});
  exportTable("tenera-dura-pt-kedap-saayaq-dua.xls", headers, data);
}

function waOpen(text){ window.open(`https://wa.me/?text=${encodeURIComponent(text)}`,"_blank"); }
function waText(type){
  if(type==="grading-summary"){
    const rows=filterDate(state.grading, document.getElementById("rekapGradingStart").value, document.getElementById("rekapGradingEnd").value);
    return `📊 REKAP GRADING\nJumlah Data: ${rows.length}\nRata-rata % Masak: ${pct(rows.length?rows.reduce((a,x)=>a+x.percentages.masak,0)/rows.length:0)}\nRata-rata Potongan: ${pct(rows.length?rows.reduce((a,x)=>a+x.totalDeduction,0)/rows.length:0)}\nSupplier Terbaik: ${supplierStats(rows)[0]?.name||'-'}`;
  }
  if(type==="grading-data"){
    return "📋 DATA GRADING\n" + filterDate(state.grading, document.getElementById("rekapGradingStart").value, document.getElementById("rekapGradingEnd").value).slice(0,15).map((r,i)=>`${i+1}. ${r.driver} | ${r.supplier} | % Masak ${pct(r.percentages.masak)} | Pot ${pct(r.totalDeduction)}`).join("\n");
  }
  if(type==="td-summary"){
    const rows=filterDate(state.td, document.getElementById("rekapTDStart").value, document.getElementById("rekapTDEnd").value);
    return `🌴 REKAP TENERA DURA\nJumlah Data: ${rows.length}\nRata-rata % Tenera: ${pct(rows.length?rows.reduce((a,x)=>a+x.pctTenera,0)/rows.length:0)}\nRata-rata % Dura: ${pct(rows.length?rows.reduce((a,x)=>a+x.pctDura,0)/rows.length:0)}`;
  }
  if(type==="td-data"){
    return "📋 DATA TENERA DURA\n" + filterDate(state.td, document.getElementById("rekapTDStart").value, document.getElementById("rekapTDEnd").value).slice(0,15).map((r,i)=>`${i+1}. ${r.driver} | ${r.plate} | % Tenera ${pct(r.pctTenera)} | % Dura ${pct(r.pctDura)}`).join("\n");
  }
  if(type==="filtered-grading"){
    const {start,end,g}=getRekapDataFiltered();
    return `📊 KESIMPULAN GRADING\nPeriode: ${start||'-'} s/d ${end||'-'}\nTransaksi: ${g.length}\nTotal Janjang: ${g.reduce((a,x)=>a+x.totalBunches,0)}\nRata-rata % Masak: ${pct(g.length?g.reduce((a,x)=>a+x.percentages.masak,0)/g.length:0)}\nRata-rata Potongan: ${pct(g.length?g.reduce((a,x)=>a+x.totalDeduction,0)/g.length:0)}`;
  }
  if(type==="filtered-td"){
    const {start,end,td}=getRekapDataFiltered();
    return `🌴 KESIMPULAN TENERA DURA\nPeriode: ${start||'-'} s/d ${end||'-'}\nTransaksi: ${td.length}\nTotal TD: ${td.reduce((a,x)=>a+x.total,0)}\nRata-rata % Tenera: ${pct(td.length?td.reduce((a,x)=>a+x.pctTenera,0)/td.length:0)}\nRata-rata % Dura: ${pct(td.length?td.reduce((a,x)=>a+x.pctDura,0)/td.length:0)}`;
  }
  if(type==="performance-summary"){ return `📈 PERFORMANCE\nMode: ${document.getElementById("performanceMode").value}\nView: ${document.getElementById("performanceView").value}`; }
  if(type==="performance-data"){ return "📋 DATA PERFORMANCE\n" + [...document.querySelectorAll("#performanceBody tr")].slice(0,10).map(r=>[...r.children].map(c=>c.textContent.trim()).join(" | ")).join("\n"); }
  return "";
}

function showDetail(type,id){
  const body=document.getElementById("detailBody");
  if(type==="grading"){
    const r=state.grading.find(x=>x.id===id); if(!r) return; const n=dt(r.createdAt);
    body.innerHTML = `
      <div class="block-title">Informasi Umum</div>
      <div class="detail-grid">
        <div class="detail-box"><span>Tanggal</span><strong>${n.date}</strong></div>
        <div class="detail-box"><span>Jam</span><strong>${n.time}</strong></div>
        <div class="detail-box"><span>Supplier</span><strong>${escapeHtml(r.supplier)}</strong></div>
        <div class="detail-box"><span>Sopir</span><strong>${escapeHtml(r.driver)}</strong></div>
        <div class="detail-box"><span>Plat</span><strong>${escapeHtml(r.plate)}</strong></div>
        <div class="detail-box"><span>Total Janjang</span><strong>${r.totalBunches}</strong></div>
        <div class="detail-box"><span>Masak</span><strong>${r.masak}</strong></div>
        <div class="detail-box"><span>% Masak</span><strong>${pct(r.percentages.masak)}</strong></div>
        <div class="detail-box"><span>Total Potongan</span><strong>${pct(r.totalDeduction)}</strong></div>
      </div>
      <div class="block-title">Komposisi & Persentase</div>
      <div class="table-wrap"><table><thead><tr><th>Kategori</th><th>Jumlah</th><th>Persen</th></tr></thead><tbody>
        <tr><td>Masak</td><td>${r.masak}</td><td>${pct(r.percentages.masak)}</td></tr>
        <tr><td>Mentah</td><td>${r.mentah}</td><td>${pct(r.percentages.mentah)}</td></tr>
        <tr><td>Mengkal</td><td>${r.mengkal}</td><td>${pct(r.percentages.mengkal)}</td></tr>
        <tr><td>Overripe</td><td>${r.overripe}</td><td>${pct(r.percentages.overripe)}</td></tr>
        <tr><td>Busuk</td><td>${r.busuk}</td><td>${pct(r.percentages.busuk)}</td></tr>
        <tr><td>Tandan Kosong</td><td>${r.kosong}</td><td>${pct(r.percentages.kosong)}</td></tr>
        <tr><td>Parthenocarpi</td><td>${r.partheno}</td><td>${pct(r.percentages.partheno)}</td></tr>
        <tr><td>Makan Tikus</td><td>${r.tikus}</td><td>${pct(r.percentages.tikus)}</td></tr>
      </tbody></table></div>
      <div class="block-title">Rincian Potongan</div>
      <div class="table-wrap"><table><thead><tr><th>Kategori</th><th>Potongan</th></tr></thead><tbody>
        <tr><td>Potongan Dasar</td><td>${pct(r.deductions.dasar)}</td></tr>
        <tr><td>Potongan Mentah</td><td>${pct(r.deductions.mentah)}</td></tr>
        <tr><td>Potongan Mengkal</td><td>${pct(r.deductions.mengkal)}</td></tr>
        <tr><td>Potongan Overripe</td><td>${pct(r.deductions.overripe)}</td></tr>
        <tr><td>Potongan Busuk</td><td>${pct(r.deductions.busuk)}</td></tr>
        <tr><td>Potongan Tandan Kosong</td><td>${pct(r.deductions.kosong)}</td></tr>
        <tr><td>Potongan Parthenocarpi</td><td>${pct(r.deductions.partheno)}</td></tr>
        <tr><td>Potongan Makan Tikus</td><td>${pct(r.deductions.tikus)}</td></tr>
        <tr><td><strong>Total Potongan</strong></td><td><strong>${pct(r.totalDeduction)}</strong></td></tr>
      </tbody></table></div>
      <div class="block-title">Status Revisi</div>
      <div class="detail-grid">
        <div class="detail-box"><span>Revisi</span><strong>${r.revised?'Ya':'-'}</strong></div>
        <div class="detail-box"><span>Waktu Revisi</span><strong>${r.revisedAt ? dt(r.revisedAt).date+' '+dt(r.revisedAt).time : '-'}</strong></div>
        <div class="detail-box"><span>Status</span><strong>${r.status}</strong></div>
      </div>`;
  } else {
    const r=state.td.find(x=>x.id===id); if(!r) return; const n=dt(r.createdAt);
    body.innerHTML = `
      <div class="block-title">Informasi Umum</div>
      <div class="detail-grid">
        <div class="detail-box"><span>Tanggal</span><strong>${n.date}</strong></div>
        <div class="detail-box"><span>Jam</span><strong>${n.time}</strong></div>
        <div class="detail-box"><span>Sopir</span><strong>${escapeHtml(r.driver)}</strong></div>
        <div class="detail-box"><span>Plat</span><strong>${escapeHtml(r.plate)}</strong></div>
        <div class="detail-box"><span>Tenera</span><strong>${r.tenera}</strong></div>
        <div class="detail-box"><span>Dura</span><strong>${r.dura}</strong></div>
        <div class="detail-box"><span>Total TD</span><strong>${r.total}</strong></div>
        <div class="detail-box"><span>% Tenera</span><strong>${pct(r.pctTenera)}</strong></div>
        <div class="detail-box"><span>% Dura</span><strong>${pct(r.pctDura)}</strong></div>
      </div>
      <div class="block-title">Status Revisi</div>
      <div class="detail-grid">
        <div class="detail-box"><span>Revisi</span><strong>${r.revised?'Ya':'-'}</strong></div>
        <div class="detail-box"><span>Waktu Revisi</span><strong>${r.revisedAt ? dt(r.revisedAt).date+' '+dt(r.revisedAt).time : '-'}</strong></div>
      </div>`;
  }
  document.getElementById("detailModal").classList.add("open");
}

function refreshAll(){
  fillStatic();
  applyRoleUI();
  renderSummaryCards();
  renderDashboard();
  renderGradingLive();
  renderTDLive();
  renderRekapGrading();
  renderRekapTD();
  renderRekapData();
  if(currentRole==="staff"){
    renderSheetGrading();
    renderSheetTD();
    renderPerformance();
    renderAnalytics();
    renderSuppliers();
  }
}

function setSelectedLoginRole(role){
  selectedLoginRole = role;
  const conf = LOGIN_MAP[role] || LOGIN_MAP.staff;
  document.getElementById("loginEmail").value = conf.email;
  document.getElementById("loginHint").textContent = `Akun aktif: ${conf.email}`;
  document.querySelectorAll(".role-choice").forEach(btn=>btn.classList.toggle("active", btn.dataset.loginRole===role));
}

document.querySelectorAll(".role-choice").forEach(btn=>btn.addEventListener("click",()=>setSelectedLoginRole(btn.dataset.loginRole)));
document.getElementById("loginForm").addEventListener("submit", async e=>{
  e.preventDefault();
  const email = document.getElementById("loginEmail").value;
  const password = document.getElementById("loginPassword").value;
  const status = document.getElementById("loginStatus");
  status.className = "alert info span-2";
  status.textContent = "Memproses login...";
  try {
    const result = await signInWithEmailAndPassword(auth, email, password);
    const mail = result.user.email || "";
    currentRole = mail === LOGIN_MAP.staff.email ? "staff" : "grading";
    document.getElementById("loginPassword").value = "";
    status.className = "alert info span-2";
    status.textContent = "Login berhasil.";
  } catch (err) {
    status.className = "alert error span-2";
    status.textContent = `Login gagal: ${err.message}`;
  }
});
document.getElementById("switchRoleBtn").addEventListener("click", async ()=>{ try { await signOut(auth); } catch (e) {} });
document.querySelectorAll(".menu-item").forEach(btn=>btn.addEventListener("click",()=>switchPage(btn.dataset.page)));

document.getElementById("gradingDriver").addEventListener("input",e=>{ historyHint(e.target.value.trim()); renderGradingLive(); });
document.getElementById("gradingForm").addEventListener("input",renderGradingLive);
document.getElementById("tdForm").addEventListener("input",renderTDLive);

document.getElementById("gradingForm").addEventListener("submit",e=>{
  e.preventDefault();
  const data=Object.fromEntries(new FormData(e.target).entries());
  const calc=calculateGrading(data);
  if(calc.validation.type==="error"){ renderGradingLive(); return; }
  state.grading.unshift({ id:uid(), createdAt:new Date().toISOString(), revised:false, revisedAt:null, ...data, ...calc });
  saveState();
  e.target.reset(); e.target.totalBunches.value=0; e.target.querySelectorAll(".cat").forEach(x=>x.value=0);
  document.getElementById("gradingDriver").focus(); document.getElementById("driverHint").textContent="Belum ada histori sopir.";
  refreshAll();
});
document.getElementById("tdForm").addEventListener("submit",e=>{
  e.preventDefault();
  const data=Object.fromEntries(new FormData(e.target).entries());
  const calc=calculateTD(data);
  state.td.unshift({ id:uid(), createdAt:new Date().toISOString(), revised:false, revisedAt:null, ...data, ...calc });
  saveState();
  e.target.reset(); e.target.tenera.value=0; e.target.dura.value=0; e.target.querySelector('[name="driver"]').focus();
  refreshAll();
});

document.getElementById("resetGradingBtn").addEventListener("click",()=>{ const f=document.getElementById("gradingForm"); f.reset(); f.totalBunches.value=0; f.querySelectorAll(".cat").forEach(x=>x.value=0); document.getElementById("driverHint").textContent="Belum ada histori sopir."; renderGradingLive(); });
document.getElementById("resetTDBtn").addEventListener("click",()=>{ const f=document.getElementById("tdForm"); f.reset(); f.tenera.value=0; f.dura.value=0; renderTDLive(); });
document.getElementById("copyLastGrading").addEventListener("click",()=>{ const last=state.grading[0]; if(!last) return; const f=document.getElementById("gradingForm"); f.driver.value=last.driver; f.plate.value=last.plate; f.supplier.value=last.supplier; ["totalBunches","mentah","mengkal","overripe","busuk","kosong","partheno","tikus"].forEach(k=>f[k].value=last[k]); historyHint(last.driver); renderGradingLive(); });
document.getElementById("copyLastTD").addEventListener("click",()=>{ const last=state.td[0]; if(!last) return; const f=document.getElementById("tdForm"); f.driver.value=last.driver; f.plate.value=last.plate; f.tenera.value=last.tenera; f.dura.value=last.dura; renderTDLive(); });

["rekapGradingSearch"].forEach(id=>document.getElementById(id).addEventListener("input",renderRekapGrading));
["rekapGradingSupplier","rekapGradingStart","rekapGradingEnd"].forEach(id=>document.getElementById(id).addEventListener("change",renderRekapGrading));
["rekapTDSearch"].forEach(id=>document.getElementById(id).addEventListener("input",renderRekapTD));
["rekapTDStart","rekapTDEnd"].forEach(id=>document.getElementById(id).addEventListener("change",renderRekapTD));
document.getElementById("rekapDataRunBtn").addEventListener("click",renderRekapData);
document.getElementById("rekapDataResetBtn").addEventListener("click",()=>{ ["rekapDataStart","rekapDataEnd","rekapDataSupplier","rekapDataDriver"].forEach(id=>document.getElementById(id).value=""); renderRekapData(); });
document.getElementById("sheetGradingSearch")?.addEventListener("input",renderSheetGrading);
document.getElementById("sheetTDSearch")?.addEventListener("input",renderSheetTD);
document.getElementById("performanceMode")?.addEventListener("change",renderPerformance);
document.getElementById("performanceView")?.addEventListener("change",renderPerformance);

document.getElementById("exportGradingBtn").addEventListener("click",exportGrading);
document.getElementById("exportTDBtn").addEventListener("click",exportTD);

document.getElementById("waGradingSummaryBtn").addEventListener("click",()=>waOpen(waText("grading-summary")));
document.getElementById("waGradingDataBtn").addEventListener("click",()=>waOpen(waText("grading-data")));
document.getElementById("waTDSummaryBtn").addEventListener("click",()=>openWAModal("summary"));
document.getElementById("waTDDataBtn").addEventListener("click",()=>openWAModal("detail"));
document.getElementById("waFilteredGradingBtn").addEventListener("click",()=>waOpen(waText("filtered-grading")));
document.getElementById("waFilteredTDBtn").addEventListener("click",()=>waOpen(waText("filtered-td")));
document.getElementById("waPerformanceSummaryBtn")?.addEventListener("click",()=>waOpen(waText("performance-summary")));
document.getElementById("waPerformanceDataBtn")?.addEventListener("click",()=>waOpen(waText("performance-data")));

document.getElementById("supplierForm").addEventListener("submit",e=>{
  e.preventDefault();
  if(currentRole!=="staff") return;
  const fd=Object.fromEntries(new FormData(e.target).entries());
  if(fd.supplierId){
    const row=state.suppliers.find(x=>x.id===fd.supplierId);
    if(row){ row.name=fd.supplierName; row.status=fd.supplierStatus; }
  } else {
    state.suppliers.unshift({ id:uid(), name:fd.supplierName, status:fd.supplierStatus });
  }
  saveState(); e.target.reset(); refreshAll(); switchPage("supplier");
});
document.getElementById("resetSupplierBtn").addEventListener("click",()=>document.getElementById("supplierForm").reset());

document.addEventListener("click",e=>{
  const row=e.target.closest("tr[data-detail-id]");
  if(row) showDetail(row.dataset.detailType,row.dataset.detailId);

  const editId=e.target.dataset.editSupplier;
  if(editId && currentRole==="staff"){
    const s=state.suppliers.find(x=>x.id===editId); if(!s) return;
    const f=document.getElementById("supplierForm"); f.supplierId.value=s.id; f.supplierName.value=s.name; f.supplierStatus.value=s.status; switchPage("supplier");
  }
  const deleteGradingId=e.target.dataset.deleteGrading;
  if(deleteGradingId && currentRole==="staff"){
    if(confirm("Hapus data grading ini?")){ state.grading = state.grading.filter(x=>x.id!==deleteGradingId); saveState(); refreshAll(); switchPage("sheetGrading"); }
    return;
  }
  const deleteTDId=e.target.dataset.deleteTd;
  if(deleteTDId && currentRole==="staff"){
    if(confirm("Hapus data Tenera Dura ini?")){ state.td = state.td.filter(x=>x.id!==deleteTDId); saveState(); refreshAll(); switchPage("sheetTD"); }
    return;
  }
  const toggleId=e.target.dataset.toggleSupplier;
  if(toggleId && currentRole==="staff"){
    const s=state.suppliers.find(x=>x.id===toggleId); if(!s) return;
    s.status=s.status==="active"?"inactive":"active"; saveState(); refreshAll(); switchPage("supplier");
  }
});

document.getElementById("sheetGradingTable").addEventListener("focusout",e=>{
  if(currentRole!=="staff") return;
  const cell=e.target.closest("td.editable"); if(!cell) return;
  const tr=cell.closest("tr"); const row=state.grading.find(x=>x.id===tr.dataset.id); if(!row) return;
  const key=cell.dataset.key, val=cell.textContent.trim();
  if(["driver","plate","supplier"].includes(key)) row[key]=val; else row[key]=Number(val||0);
  Object.assign(row, calculateGrading(row)); markRevised(row); saveState(); refreshAll(); switchPage("sheetGrading");
});
document.getElementById("sheetTDTable").addEventListener("focusout",e=>{
  if(currentRole!=="staff") return;
  const cell=e.target.closest("td.editable"); if(!cell) return;
  const tr=cell.closest("tr"); const row=state.td.find(x=>x.id===tr.dataset.id); if(!row) return;
  const key=cell.dataset.key, val=cell.textContent.trim();
  if(["driver","plate"].includes(key)) row[key]=val; else row[key]=Number(val||0);
  Object.assign(row, calculateTD(row)); markRevised(row); saveState(); refreshAll(); switchPage("sheetTD");
});

document.getElementById("closeModalBtn").addEventListener("click",()=>document.getElementById("detailModal").classList.remove("open"));
document.getElementById("detailModal").addEventListener("click",e=>{ if(e.target.id==="detailModal") document.getElementById("detailModal").classList.remove("open"); });
document.getElementById("globalSearch").addEventListener("input",e=>{
  document.getElementById("rekapGradingSearch").value=e.target.value;
  document.getElementById("rekapTDSearch").value=e.target.value;
  const sg=document.getElementById("sheetGradingSearch"); if(sg) sg.value=e.target.value;
  const st=document.getElementById("sheetTDSearch"); if(st) st.value=e.target.value;
  renderRekapGrading(); renderRekapTD(); if(currentRole==="staff"){ renderSheetGrading(); renderSheetTD(); }
});


function suppliersForTDWA(){
  return ["", ...state.suppliers.map(s=>s.name)];
}
function relatedSupplierForTD(row){
  return state.grading.find(g=>g.driver===row.driver && g.plate===row.plate)?.supplier || state.grading.find(g=>g.driver===row.driver)?.supplier || "";
}
function filteredTDForWA(start,end,supplier){
  return filterDate(state.td,start,end).filter(r=>!supplier || relatedSupplierForTD(r)===supplier);
}
function buildTDWAText(kind, detailType, start, end, supplier){
  const rows = filteredTDForWA(start,end,supplier);
  const supplierLabel = supplier || "Semua supplier";
  const lines = [
    "*REKAP TENERA DURA*",
    `Periode: ${start||'-'} s/d ${end||'-'}`,
    `Filter supplier: ${supplierLabel}`,
    `Format: ${detailType==='driver' ? 'Per sopir' : 'Keseluruhan'}`,
    ""
  ];
  if(!rows.length) return [...lines, 'Tidak ada data pada filter yang dipilih.'].join("\n");
  const avgT = rows.reduce((a,x)=>a+x.pctTenera,0)/rows.length;
  const avgD = rows.reduce((a,x)=>a+x.pctDura,0)/rows.length;
  lines.push(`Jumlah data: ${rows.length}`);
  lines.push(`Total TD: ${rows.reduce((a,x)=>a+x.total,0)}`);
  lines.push(`Rata-rata % Tenera: ${pct(avgT)}`);
  lines.push(`Rata-rata % Dura: ${pct(avgD)}`);
  if(detailType==='driver'){
    lines.push('', '*Rincian per sopir*');
    tdDriverStats(rows).forEach((r,i)=> lines.push(`${i+1}. ${r.name} | Data ${r.count} | Total ${r.total} | %T ${pct(r.avgTenera)} | %D ${pct(r.avgDura)}`));
  } else if(kind==='detail') {
    lines.push('', '*Rincian data*');
    rows.slice(0,25).forEach((r,i)=> lines.push(`${i+1}. ${r.driver} | ${r.plate} | Tenera ${r.tenera} | Dura ${r.dura} | %T ${pct(r.pctTenera)} | %D ${pct(r.pctDura)}`));
  }
  return lines.join("\n");
}
function openWAModal(kind){
  document.getElementById('waMode').value = kind;
  document.getElementById('waMessageKind').value = kind;
  document.getElementById('waStart').value = document.getElementById('rekapTDStart').value;
  document.getElementById('waEnd').value = document.getElementById('rekapTDEnd').value;
  document.getElementById('waSupplier').innerHTML = suppliersForTDWA().map(v=>`<option value="${escapeHtml(v)}">${v || 'Semua Supplier'}</option>`).join('');
  document.getElementById('waModal').classList.add('open');
}
function closeWAModal(){ document.getElementById('waModal').classList.remove('open'); }
document.getElementById('closeWaModalBtn').addEventListener('click', closeWAModal);
document.getElementById('waModal').addEventListener('click', e=>{ if(e.target.id==='waModal') closeWAModal(); });
document.getElementById('waConfigForm').addEventListener('submit', e=>{
  e.preventDefault();
  const text = buildTDWAText(
    document.getElementById('waMessageKind').value,
    document.getElementById('waDetailType').value,
    document.getElementById('waStart').value,
    document.getElementById('waEnd').value,
    document.getElementById('waSupplier').value
  );
  waOpen(text);
  closeWAModal();
});
onAuthStateChanged(auth, user=>{
  if(user){
    currentRole = user.email === LOGIN_MAP.staff.email ? 'staff' : 'grading';
    document.getElementById('loginScreen').classList.add('hidden');
    document.getElementById('app').classList.remove('hidden');
    refreshAll();
    switchPage(document.querySelector('.menu-item.active')?.dataset.page || 'dashboard');
  } else {
    document.getElementById('app').classList.add('hidden');
    document.getElementById('loginScreen').classList.remove('hidden');
    setSelectedLoginRole('staff');
    document.getElementById('loginPassword').value = '';
    document.getElementById('loginStatus').className = 'alert info span-2';
    document.getElementById('loginStatus').textContent = 'Pilih akses lalu masukkan password Firebase Anda.';
  }
});
setSelectedLoginRole('staff');
refreshAll();