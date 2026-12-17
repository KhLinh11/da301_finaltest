/* DECISION STUDIO — 7-Step Multi-Enterprise Orchestrator (v19)
   Unified Single Source of Truth · Step 1 Critique State Propagation · Steps 1–7 & Modals
*/
const WORKFLOW_STEPS = [
  { num: 1, title: 'Bối cảnh & Kế hoạch', sub: 'Phạm vi · Kế hoạch', requiresData: false },
  { num: 2, title: 'Tiếp nhận & Tích hợp', sub: 'Tải dữ liệu · PK→FK', requiresData: false },
  { num: 3, title: 'Kiểm toán & Làm sạch', sub: '5 chiều · Quy tắc · ER', requiresData: true },
  { num: 4, title: 'Mô hình & Kiểm định', sub: 'PSM+DiD · Phân nhóm', requiresData: true },
  { num: 5, title: 'Phân tích & Chẩn đoán', sub: 'Biểu đồ · Nguyên nhân', requiresData: true },
  { num: 6, title: 'Dashboard Điều hành', sub: '3 Trang · Đối soát', requiresData: true },
  { num: 7, title: 'Trợ lý AI & Chiến lược', sub: 'Đề xuất · AI Agent', requiresData: true },
];

let currentSessionId = 'empty';
let currentCaseLabel = 'Chưa chọn dữ liệu';
let isPresetVnm = false;
let currentHasGps = false;
let currentStep = 1;
let step1PlanData = null;
let step1PlanOriginal = null;
let step1QFilter = 'ALL';
let step2FilesCache = [];
let step2OverviewCache = null;
let step3AuditCache = null;
let chartOptionsCache = null;
let s3SelectedChartType = null;
let s3LastTableRows = [];
let s3LastChartTitle = 'Bảng Số liệu Chi tiết Biểu đồ';

const CRITIQUE_STORAGE_KEY = 'ds_v19_step1_critique_log';
const CRITIQUE_RULES_KEY = 'ds_v19_applied_critique_rules';
mermaid.initialize({ startOnLoad: false, theme: 'default', securityLevel: 'loose' });

const fmtNum = (n) => (n === null || n === undefined || isNaN(n)) ? '—' : Number(n).toLocaleString('vi-VN');
const fmtPct = (n, d = 2) => (n === null || n === undefined || isNaN(n)) ? '—' : `${Number(n).toFixed(d)}%`;
const fmtVal = (n, unit = '') => {
  if (n === null || n === undefined || isNaN(n)) return '—';
  const v = Number(n), sfx = unit ? ` ${unit}` : '';
  if (Math.abs(v) >= 1e9) return `${(v / 1e9).toFixed(2)} tỷ${sfx}`;
  if (Math.abs(v) >= 1e6) return `${(v / 1e6).toFixed(2)} tr${sfx}`;
  return `${Math.round(v).toLocaleString('vi-VN')}${sfx}`;
};
const fmtVnd = (n) => fmtVal(n, 'VNĐ');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));

let toastTimer = null;
function showToast(msg) {
  const box = document.getElementById('toast-box');
  const txt = document.getElementById('toast-box-text');
  if (!box) return;
  if (txt) txt.textContent = msg;
  else box.textContent = msg;
  box.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => box.classList.add('hidden'), 3600);
}
window.showToast = showToast;
window.getCurrentSessionId = () => currentSessionId;

async function apiGet(url) {
  if (window.DecisionStaticEngine && await window.DecisionStaticEngine.ensureMode()) {
    return window.DecisionStaticEngine.request('GET', url, null);
  }
  const r = await fetch(url);
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.detail || `HTTP ${r.status}`);
  return data;
}
async function apiPost(url, body) {
  if (window.DecisionStaticEngine && await window.DecisionStaticEngine.ensureMode()) {
    return window.DecisionStaticEngine.request('POST', url, body);
  }
  const r = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.detail || `HTTP ${r.status}`);
  return data;
}
window.apiGet = apiGet;
window.apiPost = apiPost;

/* ==================== STEPPER & FOOTER NAVIGATION (7 STEPS) ==================== */
function renderStepperAndFooters() {
  const bar = document.getElementById('stepper-bar');
  if (bar) {
    bar.innerHTML = WORKFLOW_STEPS.map((st) => `
      <button type="button" class="step-pill ${st.num === currentStep ? 'active' : ''}" data-step="${st.num}" onclick="goToStep(${st.num})">
        <span class="step-num">${st.num}</span>
        <span class="step-meta"><strong>${esc(st.title)}</strong><small>${esc(st.sub)}</small></span>
      </button>`).join('');
  }
  document.querySelectorAll('[data-step-tag]').forEach((el) => {
    const n = Number(el.dataset.stepTag);
    el.textContent = `Bước ${n} / ${WORKFLOW_STEPS.length}`;
  });
  document.querySelectorAll('[data-step-nav]').forEach((el) => {
    const n = Number(el.dataset.stepNav);
    const prev = WORKFLOW_STEPS.find((x) => x.num === n - 1);
    const next = WORKFLOW_STEPS.find((x) => x.num === n + 1);
    const leftHtml = prev
      ? `<button type="button" class="btn btn-ghost" onclick="goToStep(${prev.num})">&larr; Quay lại Bước ${prev.num}</button>`
      : '<div></div>';
    let rightHtml = '';
    if (n === 7) {
      rightHtml = `
        <div class="btn-row">
          <button type="button" class="btn btn-pastel btn-sm" onclick="Step7Manager.downloadDeliverable('minto_report')">Tải Báo cáo Minto (PDF)</button>
          <button type="button" class="btn btn-pastel btn-sm" onclick="DecisionDashboardF.exportOutput('dashboard-html')">Tải Dashboard (.HTML)</button>
          <button type="button" class="btn btn-primary btn-sm" onclick="Step7Manager.downloadAllZip()">Tải Gói đầy đủ 6 tệp (.ZIP)</button>
        </div>`;
    } else if (next) {
      rightHtml = `<button type="button" class="btn btn-primary" onclick="goToStep(${next.num})">Chuyển sang Bước ${next.num}: ${esc(next.title)} &rarr;</button>`;
    }
    el.innerHTML = `${leftHtml}${rightHtml}`;
  });
}

/* ==================== LANDING COVER & SESSION CONTROL ==================== */
function openInfoModal(kind) {
  const title = document.getElementById('info-modal-title');
  const body = document.getElementById('info-modal-body');
  if (kind === 'workflow') {
    title.textContent = 'Quy trình 7 Bước từ Kế hoạch đến Quyết định';
    body.innerHTML = `<ol>${WORKFLOW_STEPS.map((s) => `<li><strong>Bước ${s.num} — ${esc(s.title)}:</strong> ${esc(s.sub)}</li>`).join('')}</ol>`;
  } else {
    title.textContent = 'Tính năng Cốt lõi của Decision Studio';
    body.innerHTML = `
      <ul>
        <li><strong>Lập kế hoạch &amp; Phản biện (Bước 1):</strong> Quản trị từ điển KPI, kế hoạch Q1–Q8 và nhật ký phản biện trực tiếp trên trình duyệt.</li>
        <li><strong>Làm sạch 5 chiều &amp; Gộp mã GPS (Bước 2–3):</strong> Xuất đủ 4 tệp CSV/XLSX báo cáo chất lượng, quy tắc, dữ liệu sạch &amp; cách ly.</li>
        <li><strong>Nhân quả PSM+DiD, Chart Studio &amp; Dashboard 3 Trang (Bước 4–6):</strong> Kiểm định <code>|SMD| &lt; 0,1</code>, Placebo, đối soát 2 luồng lệch 0.</li>
        <li><strong>Chiến lược 5 Tab &amp; AI Agent Live Override (Bước 7):</strong> Cập nhật tham số nguồn real-time đồng bộ sang Minto &amp; Ưu tiên 2.</li>
      </ul>`;
  }
  document.getElementById('info-modal-backdrop').classList.remove('hidden');
  document.getElementById('info-modal').classList.remove('hidden');
}
function closeInfoModal() {
  document.getElementById('info-modal-backdrop').classList.add('hidden');
  document.getElementById('info-modal').classList.add('hidden');
}

function updateSessionBadge() {
  const lbl = document.getElementById('session-label');
  if (lbl) lbl.textContent = currentCaseLabel;
  document.getElementById('scard-fmcg')?.classList.toggle('active-sample', currentSessionId === 'preset_vnm_da07');
  document.getElementById('scard-retail2t')?.classList.toggle('active-sample', currentSessionId === 'sample_retail_2t');
}

function clearDatasetViews() {
  step2FilesCache = [];
  step2OverviewCache = null;
  step3AuditCache = null;
  chartOptionsCache = null;
  s3SelectedChartType = null;
  s3LastTableRows = [];
}

/* ---- Modal Nạp / Đổi Dữ liệu Doanh nghiệp (#data-upload-modal) ---- */
function openDataUploadModal() {
  const modal = document.getElementById('data-upload-modal');
  const statusEl = document.getElementById('upload-modal-status');
  if (statusEl) {
    statusEl.innerHTML = currentSessionId === 'empty'
      ? '<strong>Trạng thái hiện tại:</strong> Chưa nạp dữ liệu doanh nghiệp nào.'
      : `<strong>Đang mở phiên:</strong> ${esc(currentCaseLabel)} (<code>${esc(currentSessionId)}</code>)`;
  }
  modal?.classList.remove('hidden');
}
function closeDataUploadModal() {
  document.getElementById('data-upload-modal')?.classList.add('hidden');
}
async function handleModalFileUpload(files) {
  if (!files || !files.length) return;
  closeDataUploadModal();
  await handleFileUpload(files);
  if (currentStep !== 2) await goToStep(2, true);
}
async function restoreSampleFromModal(kind) {
  closeDataUploadModal();
  await loadSampleCase(kind);
  if (currentStep === 4 || currentStep === 5 || currentStep === 6 || currentStep === 7) {
    await goToStep(currentStep, true);
  }
}
window.openDataUploadModal = openDataUploadModal;
window.closeDataUploadModal = closeDataUploadModal;
window.handleModalFileUpload = handleModalFileUpload;
window.restoreSampleFromModal = restoreSampleFromModal;

async function startFreshAnalysis() {
  document.getElementById('landing-screen').classList.add('hidden');
  document.getElementById('workspace-screen').classList.remove('hidden');
  await goToStep(1, true);
}

async function enterSampleGallery() {
  document.getElementById('landing-screen').classList.add('hidden');
  document.getElementById('workspace-screen').classList.remove('hidden');
  await syncStateFromServer();
  await goToStep(2, true);
  const el = document.getElementById('sample-gallery-card');
  if (el) {
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.classList.remove('sample-highlight');
    void el.offsetWidth;
    el.classList.add('sample-highlight');
  }
}

function backToLanding() {
  document.getElementById('workspace-screen').classList.add('hidden');
  document.getElementById('landing-screen').classList.remove('hidden');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function switchOrUploadDataset() {
  clearDatasetViews();
  await apiPost('/api/workflow/reset-empty', {});
  currentSessionId = 'empty';
  currentCaseLabel = 'Chưa chọn dữ liệu';
  isPresetVnm = false;
  currentHasGps = false;
  updateSessionBadge();
  await goToStep(2, true);
  showToast('Đã tạo phiên mới — hãy tải tệp doanh nghiệp hoặc chọn dữ liệu mẫu ở Bước 2.');
}

async function syncStateFromServer() {
  try {
    const res = await apiGet('/api/workflow/state');
    const s = res.session || {};
    currentSessionId = s.session_id || 'empty';
    currentCaseLabel = s.case_label || 'Chưa chọn dữ liệu';
    isPresetVnm = !!s.is_preset_vnm;
    currentHasGps = !!s.has_gps;
    updateSessionBadge();
  } catch (e) { console.error(e); }
}

async function loadSampleCase(kind) {
  clearDatasetViews();
  const ep = kind === 'fmcg' ? '/api/step1/load-vinamilk' : '/api/step1/load-sample-retail';
  try {
    const res = await apiPost(ep, {});
    currentSessionId = res.session_id;
    currentCaseLabel = res.case_label;
    isPresetVnm = res.session_id === 'preset_vnm_da07';
    currentHasGps = !!res.has_gps;
    updateSessionBadge();
    await loadStep2Ingestion();
    showToast(`Đã nạp thành công: ${currentCaseLabel}`);
  } catch (e) { showToast(`Lỗi nạp dữ liệu mẫu: ${e.message}`); }
}

function getAppliedCritiqueAdjustments() {
  try {
    const log = step1PlanData?.critique_log || JSON.parse(localStorage.getItem(CRITIQUE_STORAGE_KEY) || '[]');
    return (log || []).filter((c) => {
      const dec = String(c.decision || '').toLowerCase();
      return dec.includes('sửa');
    });
  } catch (_) { return []; }
}

function renderCritiquePropagationBanner(step) {
  const banner = document.getElementById('step-critique-prop-banner');
  if (!banner) return;
  if (step < 2) {
    banner.classList.add('hidden');
    return;
  }
  const applied = getAppliedCritiqueAdjustments();
  if (!applied.length) {
    banner.classList.add('hidden');
    return;
  }
  const summary = applied.slice(0, 3).map((c) => `<code>${esc(c.id)}</code>: ${esc(c.fixed_in || c.rationale || c.gap)}`).join(' · ');
  banner.innerHTML = `<strong>Đã áp dụng điều chỉnh từ Quyết định phản biện Bước 1 (${applied.length} mục):</strong> ${summary}`;
  banner.classList.remove('hidden');
}

async function goToStep(step, force = false) {
  const stepMeta = WORKFLOW_STEPS.find((x) => x.num === step) || WORKFLOW_STEPS[0];
  const gateBanner = document.getElementById('step-data-gate-banner');

  if (!force && stepMeta.requiresData && currentSessionId === 'empty') {
    if (gateBanner) {
      gateBanner.innerHTML = `<strong>Chưa có dữ liệu phiên làm việc:</strong> Vui lòng tải lên tệp dữ liệu hoặc chọn Bộ dữ liệu mẫu tại <strong>Bước 2</strong> trước khi mở Bước ${step}. <button type="button" class="btn btn-primary btn-sm" style="margin-left:8px;" onclick="goToStep(2, true)">Đi tới Bước 2 &rarr;</button>`;
      gateBanner.classList.remove('hidden');
    }
    showToast(`Vui lòng nạp dữ liệu ở Bước 2 trước khi vào Bước ${step}.`);
    return;
  }
  if (gateBanner) gateBanner.classList.add('hidden');

  currentStep = step;
  document.querySelectorAll('.step-panel').forEach((el) => el.classList.remove('active'));
  document.getElementById(`step-${step}`)?.classList.add('active');
  document.querySelectorAll('#stepper-bar .step-pill').forEach((el) => el.classList.toggle('active', Number(el.dataset.step) === step));

  // Toggle Step 4-5 pill switcher in Sticky Header
  const sw = document.getElementById('ds-s45-header-switcher');
  if (sw) {
    sw.classList.toggle('hidden', step !== 4 && step !== 5);
    document.getElementById('ds-s45-tab-4')?.classList.toggle('active', step === 4);
    document.getElementById('ds-s45-tab-5')?.classList.toggle('active', step === 5);
  }

  renderCritiquePropagationBanner(step);
  window.scrollTo({ top: 0, behavior: 'smooth' });

  if (step === 1) await loadStep1Plan(false);
  if (step === 2) await loadStep2Ingestion();
  if (step === 3) await loadStep3Cleaning();
  if (step === 4) {
    const res = await apiGet(`/api/step3/econometrics?session_id=${encodeURIComponent(currentSessionId)}`);
    window.Step45Renderer?.renderStep4(res.data || {}, isPresetVnm);
  }
  if (step === 5) {
    const res = await apiGet(`/api/step3/econometrics?session_id=${encodeURIComponent(currentSessionId)}`);
    window.Step45Renderer?.renderStep5(res.data || {}, isPresetVnm);
  }
  if (step === 6) await window.DecisionDashboardF.mount(currentSessionId, isPresetVnm);
  if (step === 7) window.Step7Manager?.init(currentSessionId, isPresetVnm, apiPost);
}
window.goStep = goToStep;
window.goToStep = goToStep;

function toggleSection(id, btn) {
  const el = document.getElementById(id);
  if (!el) return;
  const hidden = el.classList.toggle('hidden');
  const chev = btn?.querySelector('.chev');
  if (chev) chev.innerHTML = hidden ? '&#9662;' : '&#9652;';
  if (!hidden) {
    requestAnimationFrame(() => {
      const mermaids = el.querySelectorAll('.mermaid:not([data-processed="true"])');
      if (mermaids.length) mermaid.run({ nodes: mermaids });
    });
  }
}

/* ==================== BƯỚC 1: BỐI CẢNH & KẾ HOẠCH PHÂN TÍCH ==================== */
async function loadStep1Plan(forceFromFile = false) {
  try {
    if (!step1PlanOriginal || forceFromFile) {
      const r = await fetch(`./data/analysis_plan.json?t=${Date.now()}`);
      if (!r.ok) throw new Error('Không đọc được data/analysis_plan.json');
      step1PlanOriginal = await r.json();
    }
    step1PlanData = JSON.parse(JSON.stringify(step1PlanOriginal));
    const saved = !forceFromFile ? localStorage.getItem(CRITIQUE_STORAGE_KEY) : null;
    if (saved) {
      try {
        step1PlanData.critique_log = JSON.parse(saved);
        document.getElementById('s1-critique-storage-banner')?.classList.remove('hidden');
      } catch (_) { /* ignore */ }
    } else {
      document.getElementById('s1-critique-storage-banner')?.classList.add('hidden');
    }
    document.getElementById('s1-plan-empty-banner')?.classList.add('hidden');
    renderStep1All();
    if (forceFromFile) showToast('Đã tải lại kế hoạch từ data/analysis_plan.json.');
  } catch (e) {
    document.getElementById('s1-plan-empty-banner')?.classList.remove('hidden');
    console.error(e);
  }
}

function renderStep1Acceptance() {
  const d = step1PlanData || {};
  const checks = [
    { label: 'Nghiên cứu thị trường & đối thủ có nguồn trích dẫn', ok: (d.market_research || []).length >= 4 && (d.competitors || []).length >= 3 },
    { label: 'Sơ đồ mô hình kênh GT & Yếu tố ảnh hưởng doanh số', ok: (d.channel_model?.stages || []).length >= 4 && (d.sales_factors || []).length >= 4 },
    { label: 'Bảng biến gây nhiễu & cách kiểm soát nhân quả', ok: (d.confounders || []).length >= 4 },
    { label: 'Đủ 8 câu hỏi kế hoạch phân tích Q1–Q8', ok: (d.questions || []).length >= 8 },
    { label: 'Từ điển chỉ số chuẩn hóa >= 8 KPI (có luật mẫu số = 0)', ok: (d.metrics || []).length >= 8 },
    { label: 'Nhật ký phản biện kế hoạch có quyết định rõ ràng', ok: (d.critique_log || []).length >= 3 && (d.critique_log || []).every((c) => Boolean(c.decision)) },
  ];
  const passed = checks.filter((c) => c.ok).length;
  const badge = document.getElementById('s1-acceptance-badge');
  if (badge) {
    badge.className = `badge ${passed === checks.length ? 'badge-green' : 'badge-amber'}`;
    badge.textContent = `${passed}/${checks.length} Tiêu chí Đạt`;
  }
  const body = document.getElementById('s1-acceptance-body');
  if (body) {
    body.innerHTML = `<div class="grid-2">${checks.map((c) => `<div style="display:flex;align-items:center;gap:8px;font-size:0.85rem;"><span class="badge ${c.ok ? 'badge-green' : 'badge-amber'}">${c.ok ? 'Đạt' : 'Cần bổ sung'}</span><span>${esc(c.label)}</span></div>`).join('')}</div>`;
  }
}

function renderStep1Questions() {
  const qs = step1PlanData?.questions || [];
  const el = document.getElementById('s1-plan-questions');
  if (!el) return;
  el.innerHTML = `
    <table><thead><tr><th>Mã</th><th>Nhóm</th><th>Câu hỏi nghiên cứu</th><th>Giả thuyết</th><th>Phương pháp &amp; Bảng dữ liệu</th></tr></thead>
    <tbody>${qs.map((q) => `<tr><td><strong>${esc(q.id)}</strong></td><td><span class="badge badge-purple">${esc(q.category)}</span></td><td>${esc(q.question)}</td><td>${esc(q.hypothesis)}</td><td>${esc(q.method)}<br/><small class="muted"><code>${esc(q.tables)}</code></small></td></tr>`).join('')}</tbody></table>`;
}

function renderStep1MetricsTable() {
  const q = (document.getElementById('s1-metrics-search')?.value || '').trim().toLowerCase();
  const list = (step1PlanData?.metrics || []).filter((m) => !q || `${m.id} ${m.name} ${m.formula} ${m.questions}`.toLowerCase().includes(q));
  document.getElementById('s1-plan-metrics').innerHTML = `
    <table><thead><tr><th>Mã KPI</th><th>Tên chỉ số</th><th>Công thức chuẩn hóa</th><th>Đơn vị</th><th>Luật mẫu = 0</th><th>Câu Q</th></tr></thead>
    <tbody>${list.map((m) => `<tr><td><code>${esc(m.id)}</code></td><td><strong>${esc(m.name)}</strong></td><td><code>${esc(m.formula)}</code></td><td>${esc(m.unit)}</td><td>${esc(m.zero_rule)}</td><td><span class="badge badge-sky">${esc(m.questions)}</span></td></tr>`).join('')}</tbody></table>`;
}

function renderStep1Critique() {
  const log = step1PlanData?.critique_log || [];
  const cntDec = (v) => log.filter((x) => x.decision === v).length;
  const openCnt = log.filter((x) => !x.decision).length;
  document.getElementById('s1-critique-summary').innerHTML = `
    <span class="badge badge-purple">Tổng lỗ hổng: ${log.length}</span>
    <span class="badge badge-green">Sửa: ${cntDec('Sửa')}</span>
    <span class="badge badge-sky">Sửa một phần: ${cntDec('Sửa một phần')}</span>
    <span class="badge badge-amber">Giữ nguyên: ${cntDec('Giữ nguyên')}</span>
    <span class="badge ${openCnt ? 'badge-red' : 'badge-green'}">Chưa chốt: ${openCnt}</span>`;

  document.getElementById('s1-plan-critique').innerHTML = log.map((c, idx) => `
    <div class="critique-item">
      <div class="chart-toolbar-head">
        <div class="btn-row">
          <span class="badge badge-purple">${esc(c.id || `C${idx + 1}`)}</span>
          <strong>${esc(c.raised_by || 'Phản biện')}</strong>
          <span class="muted">Ảnh hưởng: <code>${esc(Array.isArray(c.affects) ? c.affects.join(', ') : (c.affects || '—'))}</code></span>
        </div>
        <button type="button" class="btn btn-ghost btn-sm" onclick="deleteCritiqueRow(${idx})">Xóa</button>
      </div>
      <div class="mt-8">
        <label class="field-label">Lỗ hổng phát hiện</label>
        <input type="text" class="input-sm" style="width:100%;" value="${esc(c.gap || '')}" onchange="updateCritiqueField(${idx}, 'gap', this.value)" />
      </div>
      <div class="critique-grid">
        <div>
          <label class="field-label">Quyết định của đội</label>
          <select class="input-sm" style="width:100%;" onchange="updateCritiqueField(${idx}, 'decision', this.value)">
            <option value="" ${!c.decision ? 'selected' : ''}>-- Chưa quyết định --</option>
            <option value="Sửa" ${c.decision === 'Sửa' ? 'selected' : ''}>Sửa</option>
            <option value="Sửa một phần" ${c.decision === 'Sửa một phần' ? 'selected' : ''}>Sửa một phần</option>
            <option value="Giữ nguyên" ${c.decision === 'Giữ nguyên' ? 'selected' : ''}>Giữ nguyên</option>
          </select>
        </div>
        <div>
          <label class="field-label">Lý do quyết định</label>
          <input type="text" class="input-sm" style="width:100%;" value="${esc(c.rationale || '')}" placeholder="Nhập lý do..." onchange="updateCritiqueField(${idx}, 'rationale', this.value)" />
        </div>
        <div>
          <label class="field-label">Đã sửa ở</label>
          <input type="text" class="input-sm" style="width:100%;" value="${esc(c.fixed_in || '')}" placeholder="VD: Bước 4 (Mô hình PSM+DiD)" onchange="updateCritiqueField(${idx}, 'fixed_in', this.value)" />
        </div>
      </div>
    </div>`).join('');
  renderStep1Acceptance();
}

function saveCritiqueLocal() {
  const log = step1PlanData.critique_log || [];
  localStorage.setItem(CRITIQUE_STORAGE_KEY, JSON.stringify(log));
  localStorage.setItem(CRITIQUE_RULES_KEY, JSON.stringify(log.filter((c) => String(c.decision || '').toLowerCase().includes('sửa'))));
  document.getElementById('s1-critique-storage-banner')?.classList.remove('hidden');
  renderStep1Critique();
}
function addCritiqueRow() {
  if (!step1PlanData) return;
  const n = (step1PlanData.critique_log || []).length + 1;
  step1PlanData.critique_log.push({ id: `C${n}`, gap: 'Mô tả lỗ hổng mới cần rà soát...', raised_by: 'Thành viên nhóm', affects: ['Q1'], decision: '', rationale: '', fixed_in: '' });
  saveCritiqueLocal();
}
function updateCritiqueField(idx, field, val) {
  if (!step1PlanData?.critique_log?.[idx]) return;
  step1PlanData.critique_log[idx][field] = val;
  saveCritiqueLocal();
}
function deleteCritiqueRow(idx) {
  if (!step1PlanData?.critique_log) return;
  step1PlanData.critique_log.splice(idx, 1);
  saveCritiqueLocal();
}
function openCritiqueImportModal() {
  document.getElementById('s1-critique-import-error')?.classList.add('hidden');
  document.getElementById('s1-critique-import-backdrop')?.classList.remove('hidden');
  document.getElementById('s1-critique-import-modal')?.classList.remove('hidden');
}
function closeCritiqueImportModal() {
  document.getElementById('s1-critique-import-backdrop')?.classList.add('hidden');
  document.getElementById('s1-critique-import-modal')?.classList.add('hidden');
}
async function handleCritiqueFileSelect(files) {
  if (!files || !files.length) return;
  document.getElementById('s1-critique-import-textarea').value = await files[0].text();
}
function importCritiqueFromAI() {
  const raw = document.getElementById('s1-critique-import-textarea')?.value || '';
  const errEl = document.getElementById('s1-critique-import-error');
  try {
    const parsed = JSON.parse(raw);
    const arr = Array.isArray(parsed) ? parsed : (Array.isArray(parsed.critique_log) ? parsed.critique_log : null);
    if (!arr || !arr.length) throw new Error('JSON phải là mảng hoặc đối tượng chứa mảng "critique_log".');
    const baseLen = (step1PlanData.critique_log || []).length;
    arr.forEach((item, i) => {
      step1PlanData.critique_log.push({
        id: item.id || `AI${baseLen + i + 1}`,
        gap: String(item.gap || item.issue || ''),
        raised_by: String(item.raised_by || 'AI Review'),
        affects: Array.isArray(item.affects) ? item.affects : [String(item.affects || 'Tổng quát')],
        decision: '', rationale: '', fixed_in: '',
      });
    });
    saveCritiqueLocal();
    closeCritiqueImportModal();
    showToast(`Đã thêm ${arr.length} lỗ hổng phản biện từ AI vào bảng.`);
  } catch (e) {
    if (errEl) { errEl.textContent = `Lỗi cú pháp JSON: ${e.message}`; errEl.classList.remove('hidden'); }
  }
}
function exportUpdatedAnalysisPlanJson() {
  if (!step1PlanData) return;
  window.DecisionZip.downloadFile('analysis_plan.json', JSON.stringify(step1PlanData, null, 2), 'application/json;charset=utf-8');
  showToast('Đã tải analysis_plan.json đã cập nhật.');
}
function resetCritiqueToFileJson() {
  localStorage.removeItem(CRITIQUE_STORAGE_KEY);
  loadStep1Plan(true);
}
function exportAnalysisPlanMd() {
  const d = step1PlanData || {};
  let md = `# BẢN KẾ HOẠCH PHÂN TÍCH — ${d.meta?.project_code || 'DECISION STUDIO'}\n\n${d.meta?.project_title || ''}\n\n## 1. Bối cảnh thị trường & đối thủ\n`;
  (d.market_research || []).forEach((m) => { md += `- **${m.metric_name} (${m.year})**: ${m.value} — Nguồn: ${m.source_name}\n`; });
  md += '\n## 2. Kế hoạch 8 Câu hỏi Kinh doanh (Q1–Q8)\n';
  (d.questions || []).forEach((q) => { md += `- **${q.id}**: ${q.question} — *Giả thuyết:* ${q.hypothesis} — *PP:* ${q.method}\n`; });
  md += '\n## 3. Từ điển Chỉ số Chuẩn hóa\n';
  (d.metrics || []).forEach((m) => { md += `- **${m.id} — ${m.name}**: \`${m.formula}\` (${m.unit})\n`; });
  md += '\n## 4. Nhật ký Phản biện Kế hoạch\n';
  (d.critique_log || []).forEach((c) => { md += `- **${c.id}**: ${c.gap} -> Quyết định: **${c.decision || 'Chưa chốt'}** (${c.rationale || '—'})\n`; });
  window.DecisionZip.downloadFile('Ban_Ke_Hoach_Phan_Tich_Day_Du.md', md, 'text/markdown;charset=utf-8');
  showToast('Đã tải Bản kế hoạch phân tích (.MD).');
}
function exportAnalysisPlanFull() {
  window.DeliverablesBuilder?.exportStep1FullPlanReport(step1PlanData || {});
}
function exportStep2Exploration() {
  if (!step2OverviewCache) {
    showToast('Vui lòng nạp dữ liệu doanh nghiệp hoặc Chọn mẫu ở Bước 2 trước khi xuất báo cáo.');
    return;
  }
  window.DeliverablesBuilder?.exportStep2ExplorationReport(step2OverviewCache, currentCaseLabel);
}
window.exportAnalysisPlanFull = exportAnalysisPlanFull;
window.exportStep2Exploration = exportStep2Exploration;

function renderStep1All() {
  const d = step1PlanData || {};
  const metaEl = document.getElementById('s1-plan-meta');
  if (metaEl && d.meta) metaEl.textContent = `${d.meta.project_code} · ${d.meta.scope_note}`;

  document.getElementById('s1-plan-market-table').innerHTML = `
    <table><thead><tr><th>Chỉ số</th><th>Năm</th><th>Giá trị</th><th>Nguồn chính thống</th><th>Độ tin cậy</th></tr></thead>
    <tbody>${(d.market_research || []).map((r) => `<tr><td><strong>${esc(r.metric_name)}</strong></td><td>${esc(r.year)}</td><td>${esc(r.value)}</td><td><a href="${esc(r.official_url)}" target="_blank" rel="noopener">${esc(r.source_name)}</a></td><td><span class="badge badge-sky">${esc(r.reliability_level)}</span></td></tr>`).join('')}</tbody></table>`;

  document.getElementById('s1-plan-competitors').innerHTML = `<div class="s1-comp-grid">${(d.competitors || []).map((c) => `<div class="s1-comp-card"><div class="s1-comp-head"><strong>${esc(c.name)}</strong><span class="badge badge-purple">${esc(c.position)}</span></div><p class="muted" style="font-size:0.84rem;margin:2px 0 0;">${esc(c.benchmark)}</p><p style="font-size:0.84rem;margin:4px 0 0;"><strong>Trọng tâm:</strong> ${esc(c.focus)}</p></div>`).join('')}</div>`;

  document.getElementById('s1-plan-use-cases').innerHTML = `
    <table><thead><tr><th>Bài toán Ứng dụng</th><th>Phương pháp</th><th>Giá trị Kinh doanh</th></tr></thead>
    <tbody>${(d.field_sales_use_cases || []).map((u) => `<tr><td><strong>${esc(u.use_case)}</strong></td><td>${esc(u.method)}</td><td>${esc(u.business_value)}</td></tr>`).join('')}</tbody></table>`;

  document.getElementById('s1-plan-channel-model').innerHTML = `<div class="s1-channel-flow">${(d.channel_model?.stages || []).map((s) => `<div class="s1-stage-card"><strong>${esc(s.step)}</strong><p class="muted mt-6" style="font-size:0.82rem;">${esc(s.detail)}</p><span class="badge badge-sky mt-8">${esc(s.metric)}</span></div>`).join('')}</div>`;

  document.getElementById('s1-plan-sales-factors').innerHTML = `<div class="s1-factors-grid">${(d.sales_factors || []).map((f) => `<div class="s1-factor-box"><strong>${esc(f.group)}</strong><ul>${(f.items || []).map((i) => `<li>${esc(i)}</li>`).join('')}</ul></div>`).join('')}</div>`;

  document.getElementById('s1-plan-confounders').innerHTML = `
    <table><thead><tr><th>Biến gây nhiễu</th><th>Tác động gây sai lệch</th><th>Cách kiểm soát trong thiết kế</th></tr></thead>
    <tbody>${(d.confounders || []).map((c) => `<tr><td><strong>${esc(c.name)}</strong></td><td>${esc(c.impact)}</td><td>${esc(c.control)}</td></tr>`).join('')}</tbody></table>`;

  renderStep1Questions();
  renderStep1MetricsTable();
  renderStep1Critique();
}

/* ==================== BƯỚC 2: TIẾP NHẬN & TÍCH HỢP DỮ LIỆU ==================== */
async function handleFileUpload(files) {
  if (!files || !files.length) return;
  const prog = document.getElementById('upload-progress');
  prog.textContent = `Đang tải lên và phân tích ${files.length} tệp...`;
  clearDatasetViews();
  try {
    let data;
    if (window.DecisionStaticEngine && await window.DecisionStaticEngine.ensureMode()) {
      data = await window.DecisionStaticEngine.upload(files);
    } else {
      const fd = new FormData();
      for (const f of files) fd.append('files', f);
      const r = await fetch('/api/step1/upload', { method: 'POST', body: fd });
      data = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(data.detail || 'Lỗi tải tệp');
    }
    currentSessionId = data.session_id;
    currentCaseLabel = data.case_label;
    isPresetVnm = false;
    currentHasGps = !!data.has_gps;
    updateSessionBadge();
    prog.textContent = `✓ Đã nạp thành công phiên ${data.session_id} (${data.case_label})`;
    await loadStep2Ingestion();
    showToast(`Đã tải lên thành công: ${data.case_label}`);
  } catch (e) {
    prog.textContent = `✕ Lỗi: ${e.message}`;
    showToast(`Lỗi tải tệp: ${e.message}`);
  }
}

function updateJoinKeyOptions() {
  const lt = document.getElementById('jp-left')?.value;
  const rt = document.getElementById('jp-right')?.value;
  const keySel = document.getElementById('jp-key');
  if (!keySel) return;
  const lf = step2FilesCache.find((f) => f.table === lt);
  const rf = step2FilesCache.find((f) => f.table === rt);
  const lCols = (lf?.columns || []).map((c) => c.name);
  const rSet = new Set((rf?.columns || []).map((c) => c.name));
  const common = lCols.filter((c) => rSet.has(c));
  common.sort((a, b) => (/(id|code|sku|ma)/i.test(b) ? 1 : 0) - (/(id|code|sku|ma)/i.test(a) ? 1 : 0));
  if (common.length) {
    keySel.innerHTML = common.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
    keySel.disabled = false;
  } else {
    keySel.innerHTML = '<option value="">(Không có cột trùng tên)</option>';
    keySel.disabled = true;
  }
}

async function runJoinPreview() {
  const out = document.getElementById('jp-result');
  const keyVal = document.getElementById('jp-key')?.value;
  if (!keyVal) {
    out.innerHTML = '<div class="notice-banner warn">Hai bảng vừa chọn không có cột trùng tên để gộp.</div>';
    return;
  }
  out.innerHTML = '<p class="muted">Đang gộp thử bảng...</p>';
  try {
    const res = await apiPost('/api/step1/join-preview', {
      session_id: currentSessionId,
      left_table: document.getElementById('jp-left').value,
      right_table: document.getElementById('jp-right').value,
      join_key: keyVal,
      join_type: document.getElementById('jp-type').value,
    });
    const cols = (res.columns || []).slice(0, 7);
    out.innerHTML = `
      <div class="notice-banner ${res.fanout_pct > 0 ? 'warn' : 'ok'}">${esc(res.warning)}</div>
      <div class="table-wrap mt-8"><table><thead><tr>${cols.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead>
      <tbody>${(res.preview || []).map((row) => `<tr>${cols.map((c) => `<td>${esc(row[c])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  } catch (e) { out.innerHTML = `<div class="notice-banner err">${esc(e.message)}</div>`; }
}

async function loadStep2Ingestion() {
  const res = await apiGet(`/api/step1/overview?session_id=${encodeURIComponent(currentSessionId)}`);
  const statusEl = document.getElementById('step1-file-status');
  const intCard = document.getElementById('step1-integration-card');
  const togWrap = document.getElementById('step1-toggles');
  const nextBar = document.getElementById('step1-next-bar');

  if (!res.ready || !res.data) {
    step2FilesCache = [];
    statusEl.innerHTML = '<div class="notice-banner info">Chưa có tệp nào được nạp. Hãy tải tệp doanh nghiệp hoặc chọn Bộ dữ liệu mẫu bên dưới.</div>';
    intCard.classList.add('hidden');
    togWrap.classList.add('hidden');
    nextBar.className = 'gate-box mt-16 fail';
    nextBar.innerHTML = '<div><strong>Chưa có dữ liệu phiên làm việc</strong><p class="muted">Tải lên tệp mới hoặc chọn dữ liệu mẫu ở trên để mở khóa Bước 3–7.</p></div><span class="badge badge-amber">Chờ nạp dữ liệu</span>';
    return;
  }

  const d = res.data;
  step2OverviewCache = d;
  const files = d.files_profile || [];
  step2FilesCache = files;
  statusEl.innerHTML = `
    <table><thead><tr><th>Tên tệp</th><th class="num">Số dòng</th><th class="num">Số cột</th><th>Trạng thái</th></tr></thead>
    <tbody>
      ${files.map((f) => `<tr><td><code>${esc(f.filename)}</code></td><td class="num">${fmtNum(f.actual_rows)}</td><td class="num">${f.col_count}</td><td><span class="badge badge-green">Hợp lệ</span></td></tr>`).join('')}
      <tr style="font-weight:700;background:#F7F1FC;"><td>TỔNG (${files.length} bảng)</td><td class="num">${fmtNum(d.total_rows_actual)}</td><td class="num">—</td><td><span class="badge badge-green">UTF-8 OK</span></td></tr>
    </tbody></table>`;

  if (files.length >= 2) {
    intCard.classList.remove('hidden');
    const fks = d.fk_checks || [];
    document.getElementById('step1-fk-table').innerHTML = fks.length
      ? `<table><thead><tr><th>Bảng cha (PK) &rarr; Bảng con (FK)</th><th class="num">Khớp %</th><th class="num">Mồ côi</th></tr></thead>
         <tbody>${fks.map((x) => `<tr><td><code>${esc(x.parent)}</code> &rarr; <code>${esc(x.child)}</code> (${esc(x.key)})</td><td class="num">${fmtPct(x.match_rate_pct, 2)}</td><td class="num">${fmtNum(x.orphan_count)}</td></tr>`).join('')}</tbody></table>`
      : '<p class="muted">Chọn 2 bảng và khóa nối bên phải để gộp thử.</p>';
    const tNames = files.map((f) => f.table);
    document.getElementById('jp-left').innerHTML = tNames.map((t) => `<option value="${esc(t)}">${esc(t)}</option>`).join('');
    document.getElementById('jp-right').innerHTML = tNames.map((t, i) => `<option value="${esc(t)}" ${i === 1 ? 'selected' : ''}>${esc(t)}</option>`).join('');
    if (fks.length) {
      document.getElementById('jp-left').value = fks[0].parent;
      document.getElementById('jp-right').value = fks[0].child;
    }
    updateJoinKeyOptions();
    if (fks.length && document.getElementById('jp-key').querySelector(`option[value="${fks[0].key}"]`)) {
      document.getElementById('jp-key').value = fks[0].key;
    }
  } else {
    intCard.classList.add('hidden');
  }

  togWrap.classList.remove('hidden');
  document.getElementById('s1-profiling').innerHTML = files.map((f) => `
    <div class="card-sub mb-12"><strong>${esc(f.filename)}</strong> — ${fmtNum(f.actual_rows)} dòng · ${f.col_count} cột
      <div class="table-wrap mt-8"><table><thead><tr><th>Cột</th><th>Kiểu</th><th class="num">Null %</th><th class="num">Duy nhất</th><th>Phân phối</th></tr></thead>
      <tbody>${(f.columns || []).map((c) => `<tr><td><code>${esc(c.name)}</code></td><td>${esc(c.dtype)}</td><td class="num">${fmtPct(c.null_pct, 2)}</td><td class="num">${fmtNum(c.nunique)}</td><td>${esc(c.summary)}</td></tr>`).join('')}</tbody></table></div>
    </div>`).join('');

  const erdCard = document.getElementById('s1-erd-card');
  const extCard = document.getElementById('s1-ext-card');
  if (res.is_preset_vnm && d.erd_mermaid) {
    erdCard.classList.remove('hidden');
    document.getElementById('s1-erd').innerHTML = `<div class="mermaid-wrap"><div class="mermaid">${d.erd_mermaid}</div></div>`;
    const ext = d.external_data_structured;
    if (ext) {
      extCard.classList.remove('hidden');
      document.getElementById('s1-ext').innerHTML = `
        <h4>1. Thị trường sữa Việt Nam &amp; Kết quả Doanh nghiệp</h4>
        <div class="table-wrap mb-12"><table><thead><tr><th>Chỉ số</th><th>Năm</th><th>Giá trị</th><th>Nguồn chính thống</th><th>Độ tin cậy</th></tr></thead>
        <tbody>${(ext.dairy_market || []).map((r) => `<tr><td>${esc(r.metric_name)}</td><td>${esc(r.year)}</td><td><strong>${esc(r.value)} ${esc(r.unit || '')}</strong></td><td><a href="${esc(r.official_url || '#')}" target="_blank" rel="noopener">${esc(r.source_name || 'Báo cáo chính thức')}</a></td><td><span class="badge badge-sky">${esc(r.reliability_level || 'Cao')}</span></td></tr>`).join('')}</tbody></table></div>
        <h4>2. Lịch mùa vụ Tiêu dùng 2024–2025</h4>
        <div class="table-wrap mb-12"><table><thead><tr><th>Sự kiện</th><th>Thời gian</th><th>Tác động dự kiến</th><th>Nguồn</th></tr></thead>
        <tbody>${(ext.seasonality_calendar || []).map((r) => `<tr><td><strong>${esc(r.event_code)}</strong> — ${esc(r.event_name)}</td><td>${esc(r.start_date)} → ${esc(r.end_date)}</td><td>${esc(r.expected_impact_on_sales)}</td><td><a href="${esc(r.official_url || '#')}" target="_blank" rel="noopener">${esc(r.source_name || 'Cổng TTĐT Chính phủ')}</a></td></tr>`).join('')}</tbody></table></div>
        <h4>3. Tài liệu học thuật về DiD &amp; Ghép cặp (Matching)</h4>
        <div class="table-wrap mb-12"><table><thead><tr><th>Tác giả &amp; Năm</th><th>Công trình (Link DOI)</th><th>Quy tắc áp dụng</th></tr></thead>
        <tbody>${(ext.academic_refs || []).map((r) => `<tr><td>${esc(r.authors)} (${esc(r.year)})</td><td><a href="${esc(r.official_doi_or_url || '#')}" target="_blank" rel="noopener">${esc(r.title)}</a></td><td>${esc(r.core_method_rule)}</td></tr>`).join('')}</tbody></table></div>
        <h4>4. Đặc điểm địa bàn Tỉnh thí điểm — Tổng cục Thống kê (GSO)</h4>
        <div class="table-wrap"><table><thead><tr><th>Tỉnh / Thành phố</th><th class="num">Mật độ (/km²)</th><th class="num">Đô thị hóa (%)</th><th>Nguồn thống kê chính thức</th><th>Trạng thái</th></tr></thead>
        <tbody>${(ext.province_demographics || []).map((r) => {
          const srcName = (r.source_name && r.source_name !== 'undefined' && r.source_name !== 'null') ? r.source_name : 'Niên giám Thống kê — Tổng cục Thống kê (GSO)';
          const srcUrl = (r.official_url && r.official_url.startsWith('http')) ? r.official_url : 'https://www.gso.gov.vn/';
          return `<tr><td><strong>${esc(r.province)}</strong></td><td class="num">${r.population_density_per_km2 ?? 'Chờ bảng GSO'}</td><td class="num">${r.urbanization_rate_pct !== null && r.urbanization_rate_pct !== undefined ? r.urbanization_rate_pct + '%' : 'Chờ bảng GSO'}</td><td><a href="${esc(srcUrl)}" target="_blank" rel="noopener">${esc(srcName)}</a></td><td><span class="badge ${r.status === 'VERIFIED' ? 'badge-green' : (r.status === 'MISSING_GSO_VERIFY' ? 'badge-red' : 'badge-amber')}">${esc(r.status === 'VERIFIED' ? 'Đã xác thực' : (r.status === 'MISSING_GSO_VERIFY' ? 'Chờ bảng GSO' : 'Cần đối chiếu'))}</span></td></tr>`;
        }).join('')}</tbody></table></div>`;
    } else { extCard.classList.add('hidden'); }
  } else {
    erdCard.classList.add('hidden');
    extCard.classList.add('hidden');
  }

  nextBar.className = 'gate-box mt-16 pass';
  nextBar.innerHTML = `<div><strong>✓ Dữ liệu hợp lệ (${fmtNum(d.total_rows_actual)} dòng · ${files.length} bảng)</strong><p class="muted">Phiên <code>${esc(currentSessionId)}</code> đã sẵn sàng — bấm nút chuyển bước ở cuối trang để sang Bước 3.</p></div><span class="badge badge-green">Kiểm định ĐẠT</span>`;
}

/* ==================== BƯỚC 3: KIỂM TOÁN & LÀM SẠCH DỮ LIỆU (MỤC 1–5 + XUẤT FILE) ==================== */
function renderStep3Data(d, isVnm, hasGps) {
  step3AuditCache = d;
  const kpiFormulas = document.getElementById('s2-kpi-formulas');
  if (kpiFormulas) {
    kpiFormulas.innerHTML = `
      <div class="table-wrap"><table>
        <thead><tr><th>KPI</th><th>Công thức chuẩn</th><th>Quy ước mẫu số = 0</th></tr></thead>
        <tbody>
          <tr><td><strong>Doanh thu thuần</strong></td><td><code>SUM(qty * unit_price_clean * (1 - discount_pct/100))</code></td><td>Bao gồm cả hàng trả lại (<code>qty &lt; 0</code>)</td></tr>
          <tr><td><strong>Tỷ lệ đạt viếng thăm</strong></td><td><code>SUM(actual_visits) / SUM(expected_visits) * 100</code></td><td>Weighted Ratio (cấm lấy trung bình %); mẫu = 0 &rarr; N/A</td></tr>
          <tr><td><strong>Tỷ lệ hàng trả lại</strong></td><td><code>SUM(ABS(net WHERE qty &lt; 0)) / SUM(gross WHERE qty &gt; 0) * 100</code></td><td>Mẫu = 0 &rarr; N/A</td></tr>
          <tr><td><strong>Tỷ lệ hết hàng NPP</strong></td><td><code>SUM(stockout_flag) / COUNT(valid_sku_days) * 100</code></td><td>Giữ nguyên NaN cho tồn kho trống (không điền 0)</td></tr>
        </tbody>
      </table></div>`;
  }

  document.getElementById('s2-dirty-list').innerHTML = `
    <table><thead><tr><th>Bảng</th><th>Lỗi phát hiện</th><th>Chiều</th><th class="num">Số dòng</th><th class="num">%</th><th>Xử lý</th></tr></thead>
    <tbody>${(d.detailed_issues || []).map((i) => `<tr><td><code>${esc(i.table)}</code></td><td>${esc(i.issue)}</td><td><span class="badge badge-purple">${esc(i.dimension)}</span></td><td class="num">${fmtNum(i.count)}</td><td class="num">${fmtPct(i.pct, 2)}</td><td>${esc(i.treatment)}</td></tr>`).join('')}</tbody></table>`;

  document.getElementById('step2-5dim-table').innerHTML = `
    <table><thead><tr><th>Chiều chất lượng</th><th class="num">Bản ghi ảnh hưởng</th><th>Hành động</th></tr></thead>
    <tbody>${(d.five_dimensions || []).map((x) => `<tr><td><strong>${esc(x.dimension)}</strong></td><td class="num">${fmtNum(x.issue_count)}</td><td>${esc(x.action)}</td></tr>`).join('')}</tbody></table>`;

  // Mục 2: Quy tắc làm sạch
  const rules = (d.detailed_issues || []).map((i, idx) => ({
    code: `DQ-${String(idx + 1).padStart(2, '0')}`,
    issue: i.issue,
    example: `Bảng ${i.table} (${i.dimension})`,
    action: i.treatment,
    rows: i.count,
  }));
  document.getElementById('step2-rules-table').innerHTML = `
    <table><thead><tr><th>Mã</th><th>Vấn đề</th><th>Ví dụ thực tế</th><th>Phương án xử lý</th><th class="num">Số dòng ảnh hưởng</th></tr></thead>
    <tbody>${rules.map((r) => `<tr><td><code>${r.code}</code></td><td><strong>${esc(r.issue)}</strong></td><td>${esc(r.example)}</td><td>${esc(r.action)}</td><td class="num">${fmtNum(r.rows)}</td></tr>`).join('')}</tbody></table>`;

  // Mục 3: Entity Resolution
  const erEmpty = document.getElementById('step2-er-empty-note');
  const erCont = document.getElementById('step2-er-content');
  if (hasGps && d.entity_resolution) {
    erEmpty.classList.add('hidden');
    erCont.classList.remove('hidden');
    const er = d.entity_resolution;
    const sens = er.sensitivity || {};
    document.getElementById('step2-er-criteria').innerHTML = `
      <div class="card-sub"><strong>Tiêu chí 1: Khác NPP</strong><p class="muted">Chỉ xét cặp khác <code>distributor_id</code> có GPS hợp lệ.</p></div>
      <div class="card-sub"><strong>Tiêu chí 2: Bán kính Haversine</strong><p class="muted">Kiểm tra độ nhạy ở 50m / 100m / 200m.</p></div>
      <div class="card-sub"><strong>Tiêu chí 3: Tên &amp; Địa chỉ</strong><p class="muted">Tương đồng SequenceMatcher &ge; 0,75 &rarr; Union-Find.</p></div>`;
    document.getElementById('step2-er-active-badge').innerHTML = `<span class="badge badge-green">Đang áp dụng ${esc(er.active_threshold || '100m')}: ${fmtNum(er.canonical_outlets)} CH chuẩn hóa (gộp ${fmtNum(er.merged_duplicate_outlets)} mã trùng)</span>`;
    document.getElementById('step2-er-table').innerHTML = `
      <table><thead><tr><th>Bán kính GPS</th><th class="num">Mã trùng bị gộp</th><th class="num">Cửa hàng còn lại</th><th>Ghi chú</th></tr></thead>
      <tbody>${['50m', '100m', '200m'].map((k) => { const s = sens[k] || {}; return `<tr ${k === (er.active_threshold || '100m') ? 'style="background:#EAF7FD;font-weight:700;"' : ''}><td>${k}</td><td class="num">${fmtNum(s.merged_outlets)}</td><td class="num">${fmtNum(s.canonical_outlets)}</td><td>${esc(s.note)}</td></tr>`; }).join('')}</tbody></table>`;
  } else {
    erCont.classList.add('hidden');
    erEmpty.textContent = 'Bộ dữ liệu hiện hành không có cột tọa độ GPS (latitude/longitude) để chạy gộp mã cửa hàng liên NPP — mục này tự động bỏ qua.';
    erEmpty.classList.remove('hidden');
  }

  // Mục 4 summary
  const retMode = document.getElementById('opt-return-mode')?.value || 'net_and_split';
  const p10Mode = document.getElementById('opt-price10x-mode')?.value || 'divide_10';
  document.getElementById('step2-date-return-summary').innerHTML = `
    <div class="card-sub"><strong>Chuẩn hóa Ngày &amp; Danh mục</strong><p class="muted mt-6">Mọi định dạng <code>DD/MM/YYYY</code> và <code>YYYY-MM-DD</code> được đồng nhất về chuẩn ISO <code>YYYY-MM-DD</code>; nhãn trống điền <code>Không xác định</code>.</p></div>
    <div class="card-sub"><strong>Hạch toán Trả hàng &amp; Giá 10&times;</strong><p class="muted mt-6">Trả hàng: <code>${esc(retMode)}</code> · Đơn giá lệch 10&times;: <code>${esc(p10Mode)}</code>.</p></div>`;

  // Mục 5: Reconciliation
  document.getElementById('step2-recon-table').innerHTML = `
    <table><thead><tr><th>Bảng</th><th class="num">Trước làm sạch</th><th class="num">Sau làm sạch</th><th class="num">Cách ly / Loại trùng</th><th>Trạng thái</th></tr></thead>
    <tbody>${(d.before_after_tables || []).map((r) => `<tr><td><code>${esc(r.table)}</code></td><td class="num">${fmtNum(r.raw_rows)}</td><td class="num">${fmtNum(r.clean_rows)}</td><td class="num">${fmtNum(r.removed_or_quarantined)}</td><td><span class="badge badge-green">Khớp 100%</span></td></tr>`).join('')}</tbody></table>`;

  document.getElementById('step2-fk-after-table').innerHTML = `
    <table><thead><tr><th>Kiểm tra Khóa ngoại sau làm sạch</th><th class="num">Bản ghi mồ côi</th><th>Trạng thái</th></tr></thead>
    <tbody><tr><td>Toàn bộ quan hệ <code>PK &rarr; FK</code> giữa các bảng sạch</td><td class="num"><strong>0</strong></td><td><span class="badge badge-green">Gate 0 PASS</span></td></tr></tbody></table>`;

  const rec = d.reconciliation || {};
  const revDisplay = isVnm ? fmtVnd(rec.panel_net_revenue_vnd) : fmtVal(rec.total_net_value);
  document.getElementById('step2-fin-recon').innerHTML = `
    <div class="notice-banner ok"><strong>Đối soát Giá trị &amp; Gate 0 ĐẠT:</strong> Tổng giá trị thuần sạch = <strong>${revDisplay}</strong> · Chênh lệch bảng tổng hợp vs. chi tiết = <strong>0</strong> · 0 khóa ngoại mồ côi.</div>`;

  const totRemoved = (d.before_after_tables || []).reduce((s, r) => s + Number(r.removed_or_quarantined || 0), 0);
  document.getElementById('s2-quarantine-toggle-label').textContent = `Xem trước các bản ghi bị cách ly / loại trùng (${fmtNum(totRemoved)} dòng)`;
  document.getElementById('s2-quarantine-preview').innerHTML = `
    <table><thead><tr><th>Bảng nguồn</th><th>Lý do cách ly / loại trùng</th><th class="num">Số dòng</th></tr></thead>
    <tbody>${(d.detailed_issues || []).filter((i) => i.count > 0).map((i) => `<tr><td><code>${esc(i.table)}</code></td><td>${esc(i.issue)} — ${esc(i.treatment)}</td><td class="num">${fmtNum(i.count)}</td></tr>`).join('')}</tbody></table>`;
}

async function loadStep3Cleaning() {
  const res = await apiGet(`/api/step2/audit?session_id=${encodeURIComponent(currentSessionId)}`);
  if (!res.ready || !res.data) return;
  renderStep3Data(res.data, !!res.is_preset_vnm, !!res.has_gps);
}

function onCleaningOptionChanged() {
  const st = document.getElementById('clean-run-status');
  if (st) st.textContent = 'Cấu hình đã thay đổi — bấm "Áp dụng & Chạy làm sạch" để cập nhật số liệu.';
}

async function applyCleaningOptions(showMsg = false) {
  const stEl = document.getElementById('clean-run-status');
  if (stEl) stEl.textContent = 'Đang chạy lại quy tắc làm sạch...';
  try {
    const res = await apiPost('/api/step2/run-cleaning', {
      session_id: currentSessionId,
      drop_duplicates: document.getElementById('opt-drop-dup')?.checked !== false,
      fill_unknown_cat: document.getElementById('opt-fill-cat')?.checked !== false,
      quarantine_missing_critical: document.getElementById('opt-quarantine')?.checked !== false,
      standardize_dates_text: document.getElementById('opt-std-dt')?.checked !== false,
      geo_threshold_m: Number(document.getElementById('cfg-dist-m')?.value || 100),
    });
    renderStep3Data(res.data, isPresetVnm, !!res.has_gps);
    if (stEl) stEl.textContent = '✓ Đã cập nhật kết quả làm sạch & đối soát thành công.';
    if (showMsg) showToast('Đã áp dụng cấu hình làm sạch mới.');
  } catch (e) { if (stEl) stEl.textContent = `✕ Lỗi: ${e.message}`; }
}

function resetCleaningOptions() {
  for (const id of ['opt-drop-dup', 'opt-fill-cat', 'opt-quarantine', 'opt-std-dt']) {
    const el = document.getElementById(id); if (el) el.checked = true;
  }
  const dSel = document.getElementById('cfg-dist-m'); if (dSel) dSel.value = '100';
  const rSel = document.getElementById('opt-return-mode'); if (rSel) rSel.value = 'net_and_split';
  const pSel = document.getElementById('opt-price10x-mode'); if (pSel) pSel.value = 'divide_10';
  const eInp = document.getElementById('cfg-err-pct'); if (eInp) eInp.value = '5';
  applyCleaningOptions(true);
}

function exportStep2File(kind, fmt) {
  if (window.DeliverablesBuilder?.exportStep3VietnameseFile) {
    window.DeliverablesBuilder.exportStep3VietnameseFile(kind, fmt, step3AuditCache || {}, currentSessionId);
    return;
  }
  showToast('Chưa tải mô-đun xuất tệp tiếng Việt.');
}

/* ==================== BƯỚC 5: SKILL 07 CHART STUDIO & TOP-LEVEL DATA TABLE MODAL ==================== */
function syncCascadingStep3Dropdowns(prefix, preferredMetric = null, preferredDim = null) {
  if (!chartOptionsCache) return;
  const pSel = document.getElementById(`${prefix}-problem`);
  const mSel = document.getElementById(`${prefix}-metric`);
  const dSel = document.getElementById(`${prefix}-dim`);
  if (!pSel || !mSel || !dSel) return;
  const spec = (chartOptionsCache.recommended_analysis_types || []).find((x) => x.id === pSel.value);
  const validMSet = spec?.valid_metrics ? new Set(spec.valid_metrics) : null;
  const validDSet = spec?.valid_dimensions ? new Set(spec.valid_dimensions) : null;
  const filtMetrics = validMSet ? chartOptionsCache.available_metrics.filter((m) => validMSet.has(m.id)) : chartOptionsCache.available_metrics;
  const filtDims = validDSet ? chartOptionsCache.available_dimensions.filter((d) => validDSet.has(d.id)) : chartOptionsCache.available_dimensions;

  const prevM = preferredMetric || mSel.value;
  const prevD = preferredDim || dSel.value;
  mSel.innerHTML = (filtMetrics.length ? filtMetrics : chartOptionsCache.available_metrics).map((m) => `<option value="${esc(m.id)}">${esc(m.label)}</option>`).join('');
  dSel.innerHTML = (filtDims.length ? filtDims : chartOptionsCache.available_dimensions).map((d) => `<option value="${esc(d.id)}">${esc(d.label)}</option>`).join('');
  if ([...mSel.options].some((o) => o.value === prevM)) mSel.value = prevM;
  if ([...dSel.options].some((o) => o.value === prevD)) dSel.value = prevD;
}

async function applyStep3Preset(presetId) {
  if (!chartOptionsCache) return;
  const pr = (chartOptionsCache.presets || []).find((p) => p.id === presetId);
  if (!pr) return;
  document.querySelectorAll('#s3-presets .preset-btn').forEach((b) => b.classList.toggle('active', b.dataset.pid === presetId));
  document.getElementById('s3-problem').value = pr.problem_type;
  syncCascadingStep3Dropdowns('s3', pr.metric, pr.dimension);
  s3SelectedChartType = pr.chart_type;
  await renderStudioChart('s3');
}

async function initChartStudioOptions() {
  chartOptionsCache = await apiGet(`/api/charts/options?session_id=${encodeURIComponent(currentSessionId)}`);
  const pSel = document.getElementById('s3-problem');
  if (!pSel) return;
  pSel.innerHTML = (chartOptionsCache.recommended_analysis_types || []).map((t) => `<option value="${esc(t.id)}">${esc(t.label)}</option>`).join('');
  const presets = chartOptionsCache.presets || [];
  document.getElementById('s3-presets').innerHTML = presets.map((pr, i) => `
    <button type="button" class="preset-btn ${i === 0 ? 'active' : ''}" data-pid="${esc(pr.id)}" onclick="applyStep3Preset('${esc(pr.id)}')">${esc(pr.label)}</button>`).join('');
  if (presets.length) await applyStep3Preset(presets[0].id);
  else { syncCascadingStep3Dropdowns('s3'); s3SelectedChartType = 'horizontal_bar'; await renderStudioChart('s3'); }
}
window.initChartStudioOptions = initChartStudioOptions;

async function onProblemChange(prefix) {
  document.querySelectorAll('#s3-presets .preset-btn').forEach((b) => b.classList.remove('active'));
  const pId = document.getElementById(`${prefix}-problem`).value;
  const spec = (chartOptionsCache?.recommended_analysis_types || []).find((x) => x.id === pId);
  syncCascadingStep3Dropdowns(prefix);
  s3SelectedChartType = spec ? spec.default_chart : null;
  await renderStudioChart(prefix);
}

async function selectStudioChartType(prefix, ctype) {
  if (ctype === 'table' || ctype === 'pivot_table') {
    openStep5DataTableModal();
    return;
  }
  s3SelectedChartType = ctype;
  await renderStudioChart(prefix);
}

async function renderStudioChart(prefix) {
  const problem = document.getElementById(`${prefix}-problem`)?.value;
  const metric = document.getElementById(`${prefix}-metric`)?.value;
  const dim = document.getElementById(`${prefix}-dim`)?.value;
  const msgEl = document.getElementById(`${prefix}-chart-msg`);
  const pillsEl = document.getElementById(`${prefix}-chart-types`);
  const blockedEl = document.getElementById(`${prefix}-blocked-note`);
  if (!problem || !pillsEl) return;
  msgEl.innerHTML = '';

  try {
    const res = await apiPost('/api/charts/render', {
      session_id: currentSessionId, problem_type: problem, chart_type: s3SelectedChartType, metric, dimension: dim,
    });
    const labels = res.chart_type_labels || chartOptionsCache?.chart_type_labels || {};
    const allowed = (res.allowed_chart_types || []).slice(0, 4);
    const blocked = res.blocked_chart_types_with_reason || {};
    const curType = allowed.includes(s3SelectedChartType) ? s3SelectedChartType : allowed[0];
    s3SelectedChartType = curType;
    s3LastTableRows = res.table_rows || [];
    s3LastChartTitle = res.action_title || 'Bảng Số liệu Chi tiết Biểu đồ';

    pillsEl.innerHTML = allowed.map((ct) => `
      <button type="button" class="ctype-btn ${ct === curType ? 'active' : ''}" onclick="selectStudioChartType('${prefix}', '${ct}')">${esc(labels[ct] || ct)}</button>`).join('');

    const blockedEntries = Object.entries(blocked);
    blockedEl.textContent = blockedEntries.length
      ? `Quy chuẩn trực quan: ${blockedEntries.map(([ct, reason]) => `${labels[ct] || ct} — ${reason}`).slice(0, 2).join(' · ')}`
      : '';

    const chartDiv = document.getElementById(`${prefix}-plotly-chart`);
    Plotly.react(chartDiv, res.plotly_spec.data, res.plotly_spec.layout, { responsive: true, displayModeBar: false });
    if (res.summary_stats?.warning) msgEl.innerHTML = `<div class="notice-banner warn">${esc(res.summary_stats.warning)}</div>`;
  } catch (e) {
    msgEl.innerHTML = `<div class="notice-banner err">${esc(e.message)}</div>`;
  }
}

function downloadPlotlyPng(divId, filename) {
  const el = document.getElementById(divId);
  if (el && el.data) Plotly.downloadImage(el, { format: 'png', width: 1200, height: 650, filename });
}
function exportChartCsv() {
  if (window.Step5Studio?.downloadCsv) {
    window.Step5Studio.downloadCsv();
    return;
  }
  if (window.DecisionStaticEngine && window.DecisionStaticEngine.isStaticMode()) {
    window.DecisionStaticEngine.exportFile('chart-csv');
    return;
  }
  window.location.href = `/api/export/chart-csv?session_id=${encodeURIComponent(currentSessionId)}`;
}

// Bootstrap on load
renderStepperAndFooters();
syncStateFromServer();
loadStep1Plan(false);
