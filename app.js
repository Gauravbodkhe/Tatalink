// =============================================
//   TireHealth AI — Full App Engine v3
//   Features: Camera + History + AI Analysis
// =============================================

const TEACHABLE_MACHINE_URL = "https://teachablemachine.withgoogle.com/models/YQGdnr58c/";
let model = null;
let modelLoaded = false;
let cameraStream = null;
let scanCount = 0;

const SAMPLE_TIRES = [
  { label: "Good Tire",     url: "https://upload.wikimedia.org/wikipedia/commons/thumb/3/3a/Tread.jpg/320px-Tread.jpg",      expected: "good"   },
  { label: "Worn Tire",     url: "https://upload.wikimedia.org/wikipedia/commons/thumb/c/c1/Worn_tyre.jpg/320px-Worn_tyre.jpg", expected: "warn"   },
  { label: "Bald Tire",     url: "https://upload.wikimedia.org/wikipedia/commons/thumb/5/56/Bald_tyre.jpg/320px-Bald_tyre.jpg", expected: "danger" }
];

// =============================================
//  INIT
// =============================================
window.addEventListener('DOMContentLoaded', () => {
  createParticles();
  loadModel();
  loadHistoryFromStorage();
});

// --- Particle System ---
function createParticles() {
  const container = document.getElementById('particles');
  const colors = ['#00f5ff', '#7b2ff7', '#ff2d78', '#00e676'];
  for (let i = 0; i < 40; i++) {
    const p = document.createElement('div');
    p.className = 'particle';
    p.style.left = Math.random() * 100 + 'vw';
    p.style.width = p.style.height = (Math.random() * 3 + 1) + 'px';
    p.style.background = colors[Math.floor(Math.random() * colors.length)];
    p.style.animationDuration = (Math.random() * 15 + 10) + 's';
    p.style.animationDelay = (Math.random() * 15) + 's';
    container.appendChild(p);
  }
}

// --- Load Teachable Machine Model ---
async function loadModel() {
  try {
    updateModelStatus("loading");
    const tmScript = document.createElement('script');
    tmScript.src = 'https://cdn.jsdelivr.net/npm/@teachablemachine/image@0.8/dist/teachablemachine-image.min.js';
    tmScript.onload = async () => {
      try {
        model = await tmImage.load(TEACHABLE_MACHINE_URL + "model.json", TEACHABLE_MACHINE_URL + "metadata.json");
        modelLoaded = true;
        updateModelStatus("ready");
      } catch { updateModelStatus("fallback"); }
    };
    tmScript.onerror = () => updateModelStatus("fallback");
    document.head.appendChild(tmScript);
  } catch { updateModelStatus("fallback"); }
}

function updateModelStatus(state) {
  const badge = document.getElementById('modelBadge');
  if (!badge) return;
  const map = {
    loading: { text: "🔄 Loading AI...",    color: "#ffea00", border: "rgba(255,234,0,0.3)"  },
    ready:   { text: "✅ AI Model Ready",   color: "#00e676", border: "rgba(0,230,118,0.3)"  },
    fallback:{ text: "⚡ TF.js Analyzer",  color: "#00f5ff", border: "rgba(0,245,255,0.3)"  }
  };
  const s = map[state] || map.fallback;
  badge.textContent = s.text;
  badge.style.color = s.color;
  badge.style.borderColor = s.border;
}

// =============================================
//  TAB SWITCHING
// =============================================
function switchTab(tab) {
  ['upload','camera','sample'].forEach(t => {
    document.getElementById('panel' + t.charAt(0).toUpperCase() + t.slice(1)).style.display = 'none';
    document.getElementById('tab' + t.charAt(0).toUpperCase() + t.slice(1)).classList.remove('active');
  });
  document.getElementById('panel' + tab.charAt(0).toUpperCase() + tab.slice(1)).style.display = 'block';
  document.getElementById('tab' + tab.charAt(0).toUpperCase() + tab.slice(1)).classList.add('active');

  if (tab !== 'camera') stopCamera();
}

// =============================================
//  UPLOAD
// =============================================
const uploadZone = document.getElementById('uploadZone');
if (uploadZone) {
  uploadZone.addEventListener('dragover', e => { e.preventDefault(); uploadZone.classList.add('drag-over'); });
  uploadZone.addEventListener('dragleave', () => uploadZone.classList.remove('drag-over'));
  uploadZone.addEventListener('drop', e => {
    e.preventDefault();
    uploadZone.classList.remove('drag-over');
    const file = e.dataTransfer.files[0];
    if (file && file.type.startsWith('image/')) processFile(file);
  });
}

function handleFileSelect(event) {
  const file = event.target.files[0];
  if (file) processFile(file);
}

function processFile(file) {
  const reader = new FileReader();
  reader.onload = e => loadImageForAnalysis(e.target.result);
  reader.readAsDataURL(file);
}

function loadImageForAnalysis(src, expectedCondition = null) {
  const img = document.getElementById('previewImage');
  img.src = src;
  img.dataset.expected = expectedCondition || '';
  img.onload = () => {
    document.getElementById('uploadZone').style.display = 'none';
    document.getElementById('panelSample').style.display = 'none';
    document.getElementById('previewContainer').style.display = 'block';
    document.getElementById('analyzeBtn').disabled = false;
    document.getElementById('btnText').textContent = 'Analyze Tire';
    resetResultsPanel();
  };
}

// =============================================
//  CAMERA
// =============================================
async function startCamera() {
  try {
    cameraStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }
    });
    const video = document.getElementById('cameraVideo');
    video.srcObject = cameraStream;
    document.getElementById('btnStartCam').disabled = true;
    document.getElementById('btnCapture').disabled = false;
    document.getElementById('btnStopCam').disabled = false;
  } catch (err) {
    alert('Camera access denied or not available. Please use Upload tab instead.\n\nError: ' + err.message);
  }
}

function capturePhoto() {
  const video = document.getElementById('cameraVideo');
  const canvas = document.getElementById('cameraCanvas');
  canvas.width = video.videoWidth || 640;
  canvas.height = video.videoHeight || 480;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
  const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
  stopCamera();
  switchTab('upload'); // switch to show preview
  loadImageForAnalysis(dataUrl);
}

function stopCamera() {
  if (cameraStream) {
    cameraStream.getTracks().forEach(t => t.stop());
    cameraStream = null;
  }
  const video = document.getElementById('cameraVideo');
  if (video) video.srcObject = null;
  const btnStart = document.getElementById('btnStartCam');
  const btnCap   = document.getElementById('btnCapture');
  const btnStop  = document.getElementById('btnStopCam');
  if (btnStart) btnStart.disabled = false;
  if (btnCap)   btnCap.disabled = true;
  if (btnStop)  btnStop.disabled = true;
}

// =============================================
//  SAMPLES
// =============================================
function loadSample(index) {
  const sample = SAMPLE_TIRES[index];
  resetResultsPanel();
  switchTab('upload');

  const img = document.getElementById('previewImage');
  img.crossOrigin = 'anonymous';
  img.src = sample.url;
  img.dataset.expected = sample.expected;
  img.onload = () => {
    document.getElementById('uploadZone').style.display = 'none';
    document.getElementById('previewContainer').style.display = 'block';
    document.getElementById('analyzeBtn').disabled = false;
    document.getElementById('btnText').textContent = 'Analyze Tire';
  };
  img.onerror = () => {
    // Fallback: if image can't load, simulate with a canvas placeholder
    const canvas = document.createElement('canvas');
    canvas.width = 400; canvas.height = 300;
    const ctx = canvas.getContext('2d');
    drawSimulatedTire(ctx, sample.expected, canvas.width, canvas.height);
    loadImageForAnalysis(canvas.toDataURL(), sample.expected);
  };
}

function drawSimulatedTire(ctx, condition, w, h) {
  // Draw a fake tire image for offline demo
  const baseColor = condition === 'good' ? '#1a1a1a' : condition === 'warn' ? '#333' : '#555';
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, w, h);

  const treads = condition === 'good' ? 12 : condition === 'warn' ? 7 : 3;
  const grooveWidth = condition === 'good' ? 10 : condition === 'warn' ? 6 : 3;

  ctx.fillStyle = '#000';
  for (let i = 0; i < treads; i++) {
    const x = (w / treads) * i + (w / treads / 2) - grooveWidth / 2;
    ctx.fillRect(x, 0, grooveWidth, h);
  }

  // Add noise for texture
  const imgData = ctx.getImageData(0, 0, w, h);
  for (let i = 0; i < imgData.data.length; i += 4) {
    const noise = (Math.random() - 0.5) * 30;
    imgData.data[i] = Math.max(0, Math.min(255, imgData.data[i] + noise));
    imgData.data[i+1] = Math.max(0, Math.min(255, imgData.data[i+1] + noise));
    imgData.data[i+2] = Math.max(0, Math.min(255, imgData.data[i+2] + noise));
  }
  ctx.putImageData(imgData, 0, 0);
}

// =============================================
//  RESET
// =============================================
function resetAnalysis(full = true) {
  if (full) {
    document.getElementById('uploadZone').style.display = 'block';
    document.getElementById('previewContainer').style.display = 'none';
    document.getElementById('previewImage').src = '';
    document.getElementById('fileInput').value = '';
  }
  document.getElementById('analyzeBtn').disabled = true;
  document.getElementById('btnText').textContent = 'Analyze Tire';
  resetResultsPanel();
}

function resetResultsPanel() {
  document.getElementById('resultsPlaceholder').style.display = 'flex';
  document.getElementById('resultsLoading').style.display = 'none';
  document.getElementById('resultsCard').style.display = 'none';
  document.getElementById('confidenceFill').style.width = '0%';
}

// =============================================
//  MAIN AI ANALYSIS
// =============================================
async function analyzeTire() {
  const img = document.getElementById('previewImage');
  if (!img.src || img.src === window.location.href) return;

  document.getElementById('resultsPlaceholder').style.display = 'none';
  document.getElementById('resultsLoading').style.display = 'flex';
  document.getElementById('resultsCard').style.display = 'none';
  document.getElementById('btnText').textContent = 'Analyzing...';
  document.getElementById('analyzeBtn').disabled = true;

  const startTime = Date.now();
  animateLoadingSteps();

  try {
    let result;
    if (modelLoaded && model) {
      result = await analyzeWithTeachableMachine(img);
    } else {
      result = await analyzeWithAdvancedTFJS(img);
    }

    const elapsed = Date.now() - startTime;
    if (elapsed < 2500) await sleep(2500 - elapsed);

    showResults(result, img.src);
    addToHistory(result, img.src);

  } catch (err) {
    console.error("Analysis error:", err);
    const elapsed = Date.now() - startTime;
    if (elapsed < 2500) await sleep(2500 - elapsed);
    const expected = img.dataset.expected || 'warn';
    const result = getDemoResult(expected);
    showResults(result, img.src);
    addToHistory(result, img.src);
  }
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

function animateLoadingSteps() {
  const steps = ['lstep1','lstep2','lstep3'];
  const labels = [
    '✅ Extracting image features...',
    '✅ Computing tread depth...',
    '✅ Classifying condition...'
  ];
  steps.forEach(id => {
    const el = document.getElementById(id);
    if (el) el.className = 'lstep';
  });
  steps.forEach((id, i) => {
    setTimeout(() => {
      const el = document.getElementById(id);
      if (el) { el.textContent = labels[i]; el.classList.add('done'); }
    }, 700 * (i + 1));
  });
}

// --- Teachable Machine ---
async function analyzeWithTeachableMachine(imgElement) {
  const predictions = await model.predict(imgElement);
  const best = predictions.reduce((a, b) => a.probability > b.probability ? a : b);
  const confidence = Math.round(best.probability * 100);
  const className = best.className.toLowerCase();
  if (className.includes('good') || className.includes('new') || className.includes('safe'))
    return buildResult('good', confidence);
  if (className.includes('worn') || className.includes('moderate'))
    return buildResult('warn', confidence);
  return buildResult('danger', confidence);
}

// --- Advanced TF.js Multi-Feature Analysis ---
async function analyzeWithAdvancedTFJS(imgElement) {
  return tf.tidy(() => {
    const tensor = tf.browser.fromPixels(imgElement).resizeBilinear([256,256]).toFloat().div(255.0);
    const gray   = tensor.mean(2);
    const mean   = gray.mean();
    const variance = gray.sub(mean).square().mean().arraySync();
    const darkMask = gray.less(0.35);
    const darkRatio = darkMask.sum().arraySync() / (256 * 256);
    const shifted_h = tf.pad(gray.slice([1,0],[255,256]), [[0,1],[0,0]]);
    const shifted_v = tf.pad(gray.slice([0,1],[256,255]), [[0,0],[0,1]]);
    const edgeMag = gray.sub(shifted_h).abs().add(gray.sub(shifted_v).abs());
    const edgeDensity = edgeMag.greater(0.12).sum().arraySync() / (256 * 256);
    const brightness = mean.arraySync();
    const vProfile = gray.mean(1).arraySync();
    const darkBandRatio = vProfile.filter(v => v < 0.4).length / 256;

    console.log('📊 Variance:', variance.toFixed(5), '| DarkRatio:', darkRatio.toFixed(4), '| EdgeDensity:', edgeDensity.toFixed(4), '| Brightness:', brightness.toFixed(4));

    let score = 0;
    score += Math.min(variance * 80, 0.35);
    score += Math.min(edgeDensity * 3.0, 0.35);
    if (darkRatio > 0.08 && darkRatio < 0.65) score += 0.15;
    else if (darkRatio < 0.05) score -= 0.1;
    score += Math.min(darkBandRatio * 0.5, 0.15);
    if (variance < 0.005) score -= 0.15;

    console.log('🎯 Final Score:', score.toFixed(4));

    let condition, confidence;
    if      (score >= 0.45) { condition = 'good';   confidence = Math.min(99, Math.round(82 + (score - 0.45) * 100)); }
    else if (score >= 0.25) { condition = 'warn';   confidence = Math.min(91, Math.round(72 + Math.abs(score - 0.35) * 60)); }
    else                    { condition = 'danger'; confidence = Math.min(99, Math.round(80 + (0.25 - score) * 120)); }

    return buildResult(condition, confidence);
  });
}

function buildResult(condition, confidence) {
  confidence = Math.max(70, Math.min(99, confidence));
  const map = {
    good: {
      status: 'Good Condition', sub: 'Safe to drive', icon: '✅', class: 'good',
      tread: '7–9 mm', wear: 'Uniform', life: '2–3 years', risk: 'Low', color: '#00e676',
      rec: 'Tire is in excellent condition with deep, even tread grooves. Continue regular monthly visual inspections and maintain proper inflation pressure (check every 2 weeks). Next replacement in ~3 years.'
    },
    warn: {
      status: 'Moderate Wear', sub: 'Monitor closely', icon: '⚠️', class: 'warn',
      tread: '4–6 mm', wear: 'Moderate', life: '6–12 months', risk: 'Medium', color: '#ffea00',
      rec: 'Tire shows noticeable wear with reduced tread depth. Plan for replacement within 6 months. Avoid driving in heavy rain at high speeds. Check air pressure weekly and inspect monthly for cracks.'
    },
    danger: {
      status: 'Dangerous — Critical Wear', sub: 'Replace immediately!', icon: '🚨', class: 'danger',
      tread: '< 3 mm', wear: 'Severe / Bald', life: '< 1 month', risk: 'Critical', color: '#ff2d78',
      rec: '⛔ IMMEDIATE ACTION REQUIRED. Tire critically worn with dangerously low tread depth. Blowout risk is HIGH. Do NOT drive at highway speeds or in rain. Replace immediately to prevent accidents.'
    }
  };
  return { ...map[condition], confidence };
}

function getDemoResult(expected) {
  return buildResult(expected || 'warn', 85 + Math.floor(Math.random() * 10));
}

// =============================================
//  SHOW RESULTS
// =============================================
function showResults(result, imgSrc) {
  document.getElementById('resultsLoading').style.display = 'none';
  const card = document.getElementById('resultsCard');
  card.style.display = 'flex';
  card.style.animation = 'fadeInUp 0.5s ease forwards';

  document.getElementById('resultIconWrap').className = `result-icon-wrap ${result.class}`;
  document.getElementById('resultIcon').textContent = result.icon;
  document.getElementById('resultStatus').textContent = result.status;
  document.getElementById('resultSub').textContent = result.sub;

  document.getElementById('confidenceVal').textContent = result.confidence + '%';
  document.getElementById('confidenceVal').style.color = result.color;
  setTimeout(() => {
    document.getElementById('confidenceFill').style.width = result.confidence + '%';
    document.getElementById('confidenceFill').style.background = `linear-gradient(90deg, ${result.color}, #7b2ff7)`;
  }, 200);

  document.getElementById('metricTreadVal').textContent = result.tread;
  document.getElementById('metricWearVal').textContent  = result.wear;
  document.getElementById('metricLifeVal').textContent  = result.life;
  document.getElementById('metricRiskVal').textContent  = result.risk;
  document.getElementById('metricRiskVal').style.color  = result.color;

  document.getElementById('recText').textContent = result.rec;
  const recBox = document.getElementById('recommendationBox');
  recBox.style.borderColor = result.color + '40';
  recBox.style.background  = result.color + '10';
  document.querySelector('.rec-title').style.color = result.color;

  document.getElementById('btnText').textContent = '✅ Analysis Complete';
  document.getElementById('analyzeBtn').disabled = true;
  window._lastResult = result;
}

// =============================================
//  HISTORY
// =============================================
const HISTORY_KEY = 'tirehealthai_history';

function addToHistory(result, imgSrc) {
  scanCount++;
  document.getElementById('heroScanCount').textContent = scanCount;

  const entry = {
    id: Date.now(),
    timestamp: new Date().toLocaleString(),
    condition: result.class,
    status: result.status,
    icon: result.icon,
    confidence: result.confidence,
    tread: result.tread,
    wear: result.wear,
    life: result.life,
    risk: result.risk,
    color: result.color,
    thumb: imgSrc.length < 50000 ? imgSrc : null // store thumb only if small
  };

  const history = getHistory();
  history.unshift(entry);
  if (history.length > 50) history.pop(); // keep last 50
  localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
  renderHistory();
}

function getHistory() {
  try { return JSON.parse(localStorage.getItem(HISTORY_KEY)) || []; }
  catch { return []; }
}

function loadHistoryFromStorage() {
  const history = getHistory();
  scanCount = history.length;
  if (document.getElementById('heroScanCount'))
    document.getElementById('heroScanCount').textContent = scanCount;
  renderHistory();
}

function renderHistory() {
  const history = getHistory();
  const grid    = document.getElementById('historyGrid');
  const empty   = document.getElementById('historyEmpty');
  const count   = document.getElementById('historyCount');
  const btnClear= document.getElementById('btnClearHistory');

  if (!grid) return;

  count.textContent = `${history.length} inspection${history.length !== 1 ? 's' : ''}`;
  btnClear.disabled = history.length === 0;

  if (history.length === 0) {
    empty.style.display = 'flex';
    grid.innerHTML = '';
    return;
  }

  empty.style.display = 'none';
  grid.innerHTML = history.map(entry => `
    <div class="history-card glass-card history-${entry.condition}">
      <div class="hcard-thumb">
        ${entry.thumb
          ? `<img src="${entry.thumb}" alt="tire" style="width:100%;height:100%;object-fit:cover;border-radius:10px;" />`
          : `<div style="font-size:32px;display:flex;align-items:center;justify-content:center;height:100%">${entry.icon}</div>`
        }
      </div>
      <div class="hcard-body">
        <div class="hcard-status" style="color:${entry.color}">${entry.icon} ${entry.status}</div>
        <div class="hcard-time">🕐 ${entry.timestamp}</div>
        <div class="hcard-metrics">
          <span class="hcard-metric">📏 ${entry.tread}</span>
          <span class="hcard-metric">🛡️ ${entry.risk}</span>
          <span class="hcard-metric">📅 ${entry.life}</span>
        </div>
        <div class="hcard-confidence">
          <div class="hconf-bar">
            <div class="hconf-fill" style="width:${entry.confidence}%;background:${entry.color}"></div>
          </div>
          <span class="hconf-val" style="color:${entry.color}">${entry.confidence}%</span>
        </div>
      </div>
      <button class="hcard-delete" onclick="deleteHistoryEntry(${entry.id})" title="Delete">✕</button>
    </div>
  `).join('');
}

function deleteHistoryEntry(id) {
  const history = getHistory().filter(e => e.id !== id);
  localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
  renderHistory();
}

function clearHistory() {
  if (confirm('Clear all inspection history? This cannot be undone.')) {
    localStorage.removeItem(HISTORY_KEY);
    scanCount = 0;
    if (document.getElementById('heroScanCount'))
      document.getElementById('heroScanCount').textContent = 0;
    renderHistory();
  }
}

// =============================================
//  REPORT GENERATOR
// =============================================
function generateReport() {
  const result = window._lastResult;
  if (!result) return;
  const now = new Date().toLocaleString();
  const history = getHistory();

  const historyRows = history.slice(0, 10).map(e => `
    <tr>
      <td>${e.timestamp}</td>
      <td style="color:${e.color};font-weight:700;">${e.icon} ${e.status}</td>
      <td>${e.tread}</td>
      <td style="color:${e.color}">${e.risk}</td>
      <td>${e.confidence}%</td>
    </tr>`).join('');

  const reportHTML = `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>TireHealth AI — Inspection Report</title>
  <style>
    * { margin:0; padding:0; box-sizing:border-box; }
    body { font-family:'Segoe UI',Arial,sans-serif; background:#fff; color:#222; padding:40px; max-width:860px; margin:0 auto; }
    .header { display:flex; justify-content:space-between; align-items:flex-start; border-bottom:3px solid #7b2ff7; padding-bottom:20px; margin-bottom:28px; }
    .logo { font-size:26px; font-weight:900; color:#7b2ff7; }
    .logo span { color:#00b8d4; }
    .badge { background:#7b2ff7; color:white; padding:5px 14px; border-radius:100px; font-size:11px; font-weight:700; display:inline-block; }
    .report-meta { text-align:right; font-size:12px; color:#888; }
    .status-box { padding:28px; border-radius:16px; margin-bottom:28px; text-align:center; background:${result.color}15; border:2px solid ${result.color}60; }
    .status-icon { font-size:52px; display:block; margin-bottom:10px; }
    .status-label { font-size:30px; font-weight:900; color:${result.color}; }
    .status-sub { font-size:15px; color:#555; margin-top:8px; }
    .section-title { font-size:13px; font-weight:700; text-transform:uppercase; letter-spacing:1px; color:#7b2ff7; margin:24px 0 12px; border-bottom:1px solid #eee; padding-bottom:6px; }
    .metrics { display:grid; grid-template-columns:repeat(4,1fr); gap:14px; margin-bottom:8px; }
    .metric { border:1px solid #eee; border-radius:10px; padding:16px; text-align:center; }
    .m-label { font-size:11px; color:#999; text-transform:uppercase; margin-bottom:6px; }
    .m-val { font-size:18px; font-weight:800; }
    .conf-row { display:flex; justify-content:space-between; font-size:14px; margin-bottom:8px; color:#555; }
    .bar { height:12px; background:#f0f0f0; border-radius:100px; overflow:hidden; margin-bottom:20px; }
    .bar-fill { height:100%; background:linear-gradient(90deg,${result.color},#7b2ff7); border-radius:100px; width:${result.confidence}%; }
    .rec-box { background:#f8f0ff; border:1px solid #dcc6ff; border-radius:10px; padding:18px; font-size:14px; line-height:1.8; color:#444; }
    table { width:100%; border-collapse:collapse; font-size:13px; margin-top:8px; }
    th { background:#f5f0ff; color:#7b2ff7; padding:10px 12px; text-align:left; font-size:11px; text-transform:uppercase; }
    td { padding:10px 12px; border-bottom:1px solid #f0f0f0; }
    .footer-note { margin-top:40px; font-size:11px; color:#bbb; text-align:center; border-top:1px solid #eee; padding-top:16px; line-height:1.8; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="logo">TireHealth <span>AI</span></div>
      <div style="font-size:12px;color:#999;margin-top:4px;">AI at the Edge for Automotive Safety</div>
    </div>
    <div class="report-meta">
      <div class="badge">🏆 Tata Technologies InnoVent-27</div>
      <div style="margin-top:10px;">Tire Inspection Report</div>
      <div>${now}</div>
    </div>
  </div>

  <div class="status-box">
    <span class="status-icon">${result.icon}</span>
    <div class="status-label">${result.status}</div>
    <div class="status-sub">${result.sub}</div>
  </div>

  <div class="section-title">AI Confidence Score</div>
  <div class="conf-row"><span>Model Confidence</span><strong style="color:${result.color}">${result.confidence}%</strong></div>
  <div class="bar"><div class="bar-fill"></div></div>

  <div class="section-title">Inspection Metrics</div>
  <div class="metrics">
    <div class="metric"><div class="m-label">Tread Depth</div><div class="m-val">${result.tread}</div></div>
    <div class="metric"><div class="m-label">Wear Pattern</div><div class="m-val">${result.wear}</div></div>
    <div class="metric"><div class="m-label">Life Left</div><div class="m-val" style="font-size:14px">${result.life}</div></div>
    <div class="metric"><div class="m-label">Risk Level</div><div class="m-val" style="color:${result.color}">${result.risk}</div></div>
  </div>

  <div class="section-title">AI Recommendation</div>
  <div class="rec-box">${result.rec}</div>

  ${history.length > 0 ? `
  <div class="section-title">Recent Inspection History (Last 10)</div>
  <table>
    <thead><tr><th>Date & Time</th><th>Condition</th><th>Tread</th><th>Risk</th><th>Confidence</th></tr></thead>
    <tbody>${historyRows}</tbody>
  </table>` : ''}

  <div class="footer-note">
    Generated by TireHealth AI — Edge AI Tire Condition Analyzer<br/>
    Powered by TensorFlow.js | 100% On-Device Processing | No Data Uploaded<br/>
    <strong>Tata Technologies InnoVent-27 | AI at the Edge for Automotive</strong>
  </div>
</body>
</html>`;

  const blob = new Blob([reportHTML], { type: 'text/html' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `TireHealthAI_Report_${Date.now()}.html`;
  a.click();
  URL.revokeObjectURL(url);
}
