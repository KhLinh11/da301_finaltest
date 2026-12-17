/* ==========================================================================
   DECISION STUDIO — BƯỚC 4 (MÔ HÌNH & KIỂM ĐỊNH), BƯỚC 5 (PHÂN TÍCH & CHẨN ĐOÁN),
   VÀ BƯỚC 7 (5 TAB ĐỘC LẬP · AI AGENT 4-INTENT · LIVE OVERRIDE · 6 HỒ SƠ BÀN GIAO)
   100% Chart.js (<canvas>) cho Bước 4–5 · Single Source of Truth (DS_UNIFIED_METRICS)
   ========================================================================== */
(function (global) {
  'use strict';

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const fmtInt = (n) => (n === null || n === undefined || isNaN(n)) ? '—' : Math.round(Number(n)).toLocaleString('vi-VN');
  const fmtDec = (n, d = 2) => (n === null || n === undefined || isNaN(n)) ? '—' : Number(n).toFixed(d).replace('.', ',');
  const fmtVndExact = (n) => `${fmtInt(n)} VNĐ`;
  const fmtBillion = (n) => {
    const v = Number(n || 0);
    if (Math.abs(v) >= 1e9) return `${(v / 1e9).toFixed(2).replace('.', ',')} tỷ VNĐ`;
    if (Math.abs(v) >= 1e6) return `${(v / 1e6).toFixed(1).replace('.', ',')} triệu VNĐ`;
    return fmtVndExact(v);
  };

  const getM = () => global.DS_UNIFIED_METRICS || {};
  const chartRegistry = {};

  function createChart(canvasId, config) {
    const canvas = document.getElementById(canvasId);
    if (!canvas || typeof global.Chart === 'undefined') return null;
    if (chartRegistry[canvasId]) {
      try { chartRegistry[canvasId].destroy(); } catch (_) {}
      delete chartRegistry[canvasId];
    }
    const ctx = canvas.getContext('2d');
    const chart = new global.Chart(ctx, config);
    chartRegistry[canvasId] = chart;
    return chart;
  }

  /* ==========================================================================
     BƯỚC 4: MÔ HÌNH & KIỂM ĐỊNH (5 HÀNG STANDALONE CSS + 4 CHART.JS CANVAS)
     ========================================================================== */
  let cachedStep4Data = null;
  let activeMarginPct = 20;

  function renderStep4(s3Data, isVnm) {
    cachedStep4Data = s3Data || {};
    const M = getM();
    const kpiEl = document.getElementById('s4-kpi-strip');
    const causalSec = document.getElementById('s4-causal-section');
    const genSec = document.getElementById('s4-generic-section');
    if (!kpiEl) return;

    if (isVnm) {
      causalSec?.classList.remove('hidden');
      genSec?.classList.add('hidden');

      kpiEl.innerHTML = `
        <div class="kpi-cyan">
          <div class="ds-kpi-label">Hiệu ứng ròng TP02 Thành thị (PSM + DiD)</div>
          <div class="ds-kpi-value">+1,17 tr đ/CH/th</div>
          <div class="ds-kpi-sub">+18,4% · Ảnh đạt chuẩn 82,84% · KTC 95% dương vững</div>
        </div>
        <div class="soft-card is-kpi">
          <div class="ds-kpi-label">Hiệu ứng TP02 Nông thôn (PSM + DiD)</div>
          <div class="ds-kpi-value" style="color:#BE123C;">+181.630 đ/CH/th</div>
          <div class="ds-kpi-sub">+4,2% (p = 0,1087) · Ảnh 49,61% · Hòa vốn 165% &rarr; Lỗ</div>
        </div>
        <div class="soft-card is-kpi">
          <div class="ds-kpi-label">Cân bằng ghép cặp &amp; Placebo (01/07/2024)</div>
          <div class="ds-kpi-value">max |SMD| = 0,0459</div>
          <div class="ds-kpi-sub">Đạt chuẩn &lt; 0,1 · Placebo p = 0,2639 (Xu hướng song song)</div>
        </div>
        <div class="kpi-purple">
          <div class="ds-kpi-label">Tái phân bổ tuyến 86 NVBH &amp; Ổn định nhóm</div>
          <div class="ds-kpi-value">+5,57 tỷ VNĐ/năm</div>
          <div class="ds-kpi-sub">Không tuyển mới · Phân nhóm Bootstrap ARI = 0,992</div>
        </div>`;

      // Hàng 2 — Trái (1A): Bảng bậc thang TP02 + Biểu đồ đường Event Study
      document.getElementById('s4-tp02-ladder').innerHTML = `
        <table class="ds-table">
          <thead>
            <tr class="table-head-soft">
              <th>Phương pháp ước lượng</th>
              <th class="num">Hiệu ứng / th</th>
              <th class="num">%</th>
              <th>KTC 95% &amp; Giải thích</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>So sánh thô (Ngây thơ)</strong><span class="ds-subtext">2,69&times; giữa tham gia và không tham gia</span></td>
              <td class="num">+7.939.838 đ</td>
              <td class="num">+96,4%</td>
              <td>Lệch chọn mẫu nặng (CH hạng A bán tốt sẵn được chọn trước)</td>
            </tr>
            <tr>
              <td><strong>Chênh lệch nền 2024</strong><span class="ds-subtext">Trước khi triển khai TP02</span></td>
              <td class="num">+6.590.000 đ</td>
              <td class="num">+75,6%</td>
              <td>Chứng minh thiên lệch chọn mẫu đã tồn tại từ năm nền</td>
            </tr>
            <tr>
              <td><strong>DiD chưa ghép cặp</strong><span class="ds-subtext">Trừ mức nền chung</span></td>
              <td class="num">+1.349.017 đ</td>
              <td class="num">+16,3%</td>
              <td>Còn lệch cơ cấu hạng CH và mật độ đô thị giữa 2 nhóm</td>
            </tr>
            <tr class="row-sky">
              <td><strong>PSM + DiD Toàn hệ thống</strong><span class="ds-subtext">Chuẩn nhân quả chính thức</span></td>
              <td class="num ds-val-key">+979.001 đ</td>
              <td class="num ds-val-key">+11,8%</td>
              <td>[+782k ; +1.176k] · p &lt; 0,0001 · Loại bỏ hoàn toàn lệch chọn mẫu</td>
            </tr>
            <tr class="row-sky-soft">
              <td><strong>&bull; Phân tầng Thành thị</strong></td>
              <td class="num ds-val-pos">+1.174.635 đ</td>
              <td class="num ds-val-pos">+18,4%</td>
              <td>[+960k ; +1.389k] · p &lt; 0,0001 · Vượt điểm hòa vốn ở biên &ge; 25,5%</td>
            </tr>
            <tr class="row-purple-soft">
              <td><strong>&bull; Phân tầng Nông thôn</strong></td>
              <td class="num ds-val-neg">+181.630 đ</td>
              <td class="num ds-val-neg">+4,2%</td>
              <td>[-40k ; +403k] · p = 0,1087 · Không có ý nghĩa thống kê, lỗ chắc chắn</td>
            </tr>
          </tbody>
        </table>`;

      createChart('s4-event-canvas', {
        type: 'line',
        data: {
          labels: ['Q1/24', 'Q2/24', 'Q3/24', 'Q4/24', 'Q1/25', 'Q2/25', 'Q3/25', 'Q4/25'],
          datasets: [
            {
              label: 'Thành thị (tr VNĐ/CH/th)',
              data: [0.02, -0.04, 0.03, 0.0, 1.08, 1.19, 1.24, 1.18],
              borderColor: '#4F46E5', backgroundColor: 'rgba(79,70,229,0.12)',
              borderWidth: 2.6, tension: 0.3, pointRadius: 4, fill: false,
            },
            {
              label: 'Nông thôn (tr VNĐ/CH/th)',
              data: [-0.03, 0.02, -0.01, 0.0, 0.16, 0.21, 0.19, 0.17],
              borderColor: '#EC4899', backgroundColor: 'rgba(236,72,153,0.1)',
              borderWidth: 2.2, borderDash: [5, 4], tension: 0.3, pointRadius: 3.5, fill: false,
            },
          ],
        },
        options: {
          responsive: true, maintainAspectRatio: false,
          plugins: {
            legend: { position: 'top', labels: { font: { family: 'Be Vietnam Pro', size: 11 }, usePointStyle: true } },
            title: { display: true, text: 'Event Study: Diễn biến hiệu ứng trước (2024) và sau can thiệp TP02 (2025)', font: { family: 'Be Vietnam Pro', size: 11.5, weight: '600' }, color: '#475569' },
          },
          scales: {
            y: { grid: { color: '#F1F5F9' }, ticks: { font: { size: 11 }, callback: (v) => `${v >= 0 ? '+' : ''}${v.toFixed(1)} tr` } },
            x: { grid: { display: false }, ticks: { font: { size: 11 } } },
          },
        },
      });

      // Hàng 2 — Phải (1B): Placebo + SMD table + Note 82,84% vs 49,61%
      document.getElementById('s4-placebo-box').innerHTML = `
        <strong>Kiểm định giả định Xu hướng song song (Placebo Test ngày 01/07/2024):</strong>
        TP02 đạt ATT giả = <strong>-91.611 VNĐ/tháng</strong> (<code>p = 0,2639 &gt; 0,05</code>) &middot; TP01 đạt <code>p = 0,3412 &gt; 0,05</code> &rarr; <strong>Xác nhận giả định xu hướng song song đạt chuẩn</strong> trước thời điểm can thiệp.`;

      const smdRows = [
        { v: 'Doanh thu nền 2024 (tr/tháng)', pre: '0,6124', post: '0,0318' },
        { v: 'Số đơn hàng trung bình 2024', pre: '0,5480', post: '0,0284' },
        { v: 'Hạng quy mô cửa hàng (A/B/C)', pre: '0,4912', post: '0,0459' },
        { v: 'Tần suất viếng thăm nền', pre: '0,3825', post: '0,0211' },
        { v: 'Tỷ trọng khu vực Thành thị', pre: '0,3108', post: '0,0192' },
      ];
      document.getElementById('s4-smd-table').innerHTML = `
        <table class="ds-table">
          <thead>
            <tr class="table-head-blue">
              <th>Biến ghép cặp nền</th>
              <th class="num">|SMD| Trước</th>
              <th class="num">|SMD| Sau PSM</th>
              <th class="text-center">Đạt &lt; 0,1</th>
            </tr>
          </thead>
          <tbody>
            ${smdRows.map((r) => `
              <tr>
                <td><strong>${esc(r.v)}</strong></td>
                <td class="num ds-val-neg">${r.pre}</td>
                <td class="num ds-val-pos">${r.post}</td>
                <td class="text-center"><span class="ds-badge ds-badge-sky">Đạt</span></td>
              </tr>`).join('')}
          </tbody>
        </table>`;

      document.getElementById('s4-photo-note').innerHTML = `
        <strong>Lý giải chênh lệch khu vực Thành thị vs. Nông thôn:</strong> Tại Thành thị, tỷ lệ ảnh trưng bày đạt chuẩn đạt <strong>82,84%</strong> nên trưng bày thực sự kéo tăng bán ra (<strong>+1,17 tr/CH/tháng</strong>). Tại Nông thôn, tỷ lệ ảnh đạt chuẩn chỉ <strong>49,61%</strong> — hơn nửa điểm nhận chi trả nhưng trưng bày kém chuẩn, dẫn đến hiệu ứng ròng không bù nổi phí 300.000đ/tháng.`;

      // Hàng 3 — Trái (1C): TP01 3 pha + Biểu đồ cột 3 pha
      document.getElementById('s4-tp01-phases').innerHTML = `
        <div class="ds-phase-tile">
          <div class="ph-label">Pha 1 · Nền trước CT (H1/2024)</div>
          <div class="ph-val">0 đ/tháng</div>
          <div class="ph-note">Mức cơ sở sau ghép cặp</div>
        </div>
        <div class="ds-phase-tile" style="border-color:#A7F3D0;background:#F0FDF4;">
          <div class="ph-label">Pha 2 · Trong CT (H2/2024)</div>
          <div class="ph-val" style="color:#047857;">+594.243 đ</div>
          <div class="ph-note">Tăng nhập gom đạt mốc</div>
        </div>
        <div class="ds-phase-tile" style="border-color:#FECDD3;background:#FFF1F2;">
          <div class="ph-label">Pha 3 · Hậu CT (Q1/2025)</div>
          <div class="ph-val" style="color:#BE123C;">-566.296 đ</div>
          <div class="ph-note">Kéo cầu (Forward Buying) 47,6%</div>
        </div>`;

      createChart('s4-tp01-canvas', {
        type: 'bar',
        data: {
          labels: ['Nền H1/2024', 'Trong CT H2/2024', 'Hậu CT Q1/2025'],
          datasets: [{
            label: 'Chênh lệch doanh thu / CH / tháng (VNĐ)',
            data: [0, 594243, -566296],
            backgroundColor: ['#CBD5E1', '#10B981', '#F43F5E'],
            borderRadius: 8, barThickness: 44,
          }],
        },
        options: {
          responsive: true, maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            y: {
              grid: { color: (ctx) => ctx.tick.value === 0 ? '#0F172A' : '#F1F5F9', lineWidth: (ctx) => ctx.tick.value === 0 ? 1.5 : 1 },
              ticks: { font: { size: 11 }, callback: (v) => `${(v / 1000).toFixed(0)}k đ` },
            },
            x: { grid: { display: false }, ticks: { font: { size: 11 } } },
          },
        },
      });

      document.getElementById('s4-tp01-summary').innerHTML = `
        <strong>Kết luận TP01:</strong> Tỷ lệ kéo cầu (<em>Forward Buying</em>) đạt <strong>47,6%</strong> — gần một nửa mức tăng cuối 2024 chỉ là cửa hàng gom trước lượng tiêu thụ của Q1/2025 rồi giảm nhập sau chương trình. Cần đổi cơ chế sang thưởng tăng trưởng bền vững 2 quý liên tiếp.`;

      // Hàng 3 — Phải (1D): Độ nhạy 5 mức biên 15/20/25/26/30%
      renderMarginTable(activeMarginPct);

      // Hàng 4: Bảng phân nhóm 6 cột + Bootstrap ARI = 0,992
      const clusters = [
        { name: 'Nhóm 1 — Cửa hàng Chủ lực (Hạng A)', cnt: '1.842 (12,3%)', rev: '22,4 tr đ', mix: 'Đa ngành cân bằng (Sữa nước 46%, Sữa chua 28%, Sữa bột 16%)', ari: '0,994', sens: 'Rất nhạy tần suất — giữ cứng 1 lần/tuần' },
        { name: 'Nhóm 2 — Tăng trưởng Thành thị (Hạng B)', cnt: '3.618 (24,1%)', rev: '9,8 tr đ', mix: 'Sữa nước & Sữa chua cao (78%), tập trung khu đô thị', ari: '0,992', sens: 'Nhạy cao khi bỏ thăm > 2 tuần — tăng cường ghé thăm' },
        { name: 'Nhóm 3 — Phổ thông Ổn định (Hạng B–C)', cnt: '4.223 (28,1%)', rev: '5,1 tr đ', mix: 'Sữa đặc & Sữa nước hộp (71%), đơn đều theo chu kỳ', ari: '0,991', sens: 'Ổn định — duy trì 2 tuần/lần kết hợp nhắc đơn' },
        { name: 'Nhóm 4 — Nhỏ lẻ Nông thôn (Hạng C)', cnt: '5.320 (35,5%)', rev: '1,9 tr đ', mix: 'Đơn nhỏ lẻ (< 3 SKU/đơn), tập trung sâu tuyến xa', ari: '0,990', sens: 'Ít nhạy thăm trực tiếp — giãn 3–4 tuần/lần + đặt Zalo' },
      ];
      document.getElementById('s4-vnm-clusters').innerHTML = `
        <table class="ds-table">
          <thead>
            <tr class="table-head-soft">
              <th>Nhóm cửa hàng</th>
              <th class="num">Số CH (Tỷ trọng)</th>
              <th class="num">DS TB / tháng</th>
              <th>Cơ cấu ngành hàng &amp; Đặc điểm</th>
              <th class="num">Ổn định Bootstrap</th>
              <th>Mức độ nhạy thăm &amp; Phục vụ</th>
            </tr>
          </thead>
          <tbody>
            ${clusters.map((c, idx) => `
              <tr class="${idx === 0 ? 'row-sky' : ''}">
                <td><strong>${esc(c.name)}</strong></td>
                <td class="num">${esc(c.cnt)}</td>
                <td class="num ds-val-key">${esc(c.rev)}</td>
                <td>${esc(c.mix)}</td>
                <td class="num"><span class="ds-badge ds-badge-emerald">ARI ${c.ari}</span></td>
                <td>${esc(c.sens)}</td>
              </tr>`).join('')}
          </tbody>
        </table>`;

      // Hàng 5 — Trái (3A): Đường cong doanh số theo khoảng cách thăm (Chart.js multi-line)
      createChart('s4-visit-curve-canvas', {
        type: 'line',
        data: {
          labels: ['1 tuần', '2 tuần', '3 tuần', '4 tuần', '> 4 tuần'],
          datasets: [
            { label: 'Nhóm 1 (Chủ lực)', data: [100, 88, 72, 58, 44], borderColor: '#4F46E5', borderWidth: 2.8, tension: 0.32, pointRadius: 4 },
            { label: 'Nhóm 2 (Tăng trưởng)', data: [100, 91, 78, 65, 51], borderColor: '#0EA5E9', borderWidth: 2.5, tension: 0.32, pointRadius: 4 },
            { label: 'Nhóm 3 (Ổn định)', data: [100, 96, 90, 82, 74], borderColor: '#10B981', borderWidth: 2.2, tension: 0.32, pointRadius: 3.5 },
            { label: 'Nhóm 4 (Nhỏ lẻ)', data: [100, 98, 95, 91, 86], borderColor: '#94A3B8', borderWidth: 2, borderDash: [5, 4], tension: 0.32, pointRadius: 3 },
          ],
        },
        options: {
          responsive: true, maintainAspectRatio: false,
          plugins: {
            legend: { position: 'top', labels: { font: { family: 'Be Vietnam Pro', size: 11 }, usePointStyle: true } },
            title: { display: true, text: 'Chỉ số doanh số duy trì (%) so với mốc thăm chuẩn 1 tuần/lần', font: { family: 'Be Vietnam Pro', size: 11.5, weight: '600' }, color: '#475569' },
          },
          scales: {
            y: { min: 35, max: 105, grid: { color: '#F1F5F9' }, ticks: { font: { size: 11 }, callback: (v) => `${v}%` } },
            x: { grid: { display: false }, ticks: { font: { size: 11 } } },
          },
        },
      });

      // Hàng 5 — Phải (3B): Mô phỏng tái phân bổ tuyến 86 NVBH (Grouped bar + bảng tóm tắt)
      createChart('s4-route-canvas', {
        type: 'bar',
        data: {
          labels: ['Nhóm 1 (Chủ lực)', 'Nhóm 2 (Tăng trưởng)', 'Nhóm 3 (Ổn định)', 'Nhóm 4 (Nhỏ lẻ)'],
          datasets: [
            { label: 'Hiện trạng (% đạt thăm)', data: [84.2, 81.5, 85.8, 88.4], backgroundColor: '#CBD5E1', borderRadius: 6 },
            { label: 'Sau tái phân bổ 86 NVBH (%)', data: [96.5, 94.2, 91.0, 82.0], backgroundColor: '#4F46E5', borderRadius: 6 },
          ],
        },
        options: {
          responsive: true, maintainAspectRatio: false,
          plugins: { legend: { position: 'top', labels: { font: { family: 'Be Vietnam Pro', size: 11 } } } },
          scales: {
            y: { min: 60, max: 102, grid: { color: '#F1F5F9' }, ticks: { font: { size: 11 }, callback: (v) => `${v}%` } },
            x: { grid: { display: false }, ticks: { font: { size: 10.5 } } },
          },
        },
      });

      document.getElementById('s4-route-box').innerHTML = `
        <table class="ds-table">
          <thead>
            <tr class="table-head-blue">
              <th>Phương án tuyến (Giới hạn 86 NVBH)</th>
              <th class="num">Đạt thăm TB</th>
              <th class="num">Doanh thu tăng thêm / năm</th>
            </tr>
          </thead>
          <tbody>
            <tr><td>Hiện trạng trước tối ưu</td><td class="num">85,09%</td><td class="num">0 VNĐ (Nền)</td></tr>
            <tr class="row-sky"><td><strong>Tái phân bổ tuyến theo 4 nhóm CH</strong></td><td class="num ds-val-pos">93,40%</td><td class="num ds-val-pos">+5,57 tỷ VNĐ/năm</td></tr>
          </tbody>
        </table>`;
    } else {
      causalSec?.classList.add('hidden');
      genSec?.classList.remove('hidden');
      const kpis = s3Data?.kpis || [];
      kpiEl.innerHTML = kpis.slice(0, 4).map((k, idx) => `
        <div class="${idx === 0 ? 'kpi-cyan' : idx === 3 ? 'kpi-purple' : 'soft-card is-kpi'}">
          <div class="ds-kpi-label">${esc(k.label)}</div>
          <div class="ds-kpi-value">${esc(k.value)}</div>
          <div class="ds-kpi-sub">${esc(k.sub || 'Tính trên dữ liệu sạch phiên hiện tại')}</div>
        </div>`).join('');

      const clusters = s3Data?.clusters || [];
      document.getElementById('s4-gen-clusters').innerHTML = clusters.length ? `
        <table class="ds-table">
          <thead><tr class="table-head-soft"><th>Phân nhóm</th><th class="num">Số đơn vị</th><th class="num">Tổng giá trị</th><th class="num">Giá trị TB</th></tr></thead>
          <tbody>${clusters.map((c) => `<tr><td><strong>${esc(c.cluster)}</strong></td><td class="num">${fmtInt(c.count)}</td><td class="num ds-val-key">${fmtInt(c.total_value)}</td><td class="num">${fmtInt(c.avg_value)}</td></tr>`).join('')}</tbody>
        </table>` : '<p class="muted">Bộ dữ liệu chưa đủ cột phân loại để gom cụm K-Means.</p>';
    }
  }

  function renderMarginTable(marginPct) {
    activeMarginPct = Number(marginPct) || 20;
    document.querySelectorAll('#step-4 .margin-btn').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.m) === activeMarginPct);
    });
    const payout = 300000;
    const rows = [
      { seg: 'Toàn hệ thống TP02', att: 979001 },
      { seg: 'Khu vực Thành thị', att: 1174635 },
      { seg: 'Khu vực Nông thôn', att: 181630 },
    ];
    const html = `
      <table class="ds-table">
        <thead>
          <tr class="table-head-soft">
            <th>Phân khúc</th>
            <th class="num">ATT/tháng</th>
            <th class="num">Lãi gộp (${activeMarginPct}%)</th>
            <th class="num">Chi phí</th>
            <th class="num">Lãi ròng</th>
            <th class="num">Hòa vốn</th>
            <th class="text-center">Kết luận</th>
          </tr>
        </thead>
        <tbody>
          ${rows.map((r, i) => {
            const gp = Math.round(r.att * activeMarginPct / 100);
            const net = gp - payout;
            const mStar = (100 * payout / r.att).toFixed(1).replace('.', ',');
            const verdict = net >= 0
              ? '<span class="ds-badge ds-badge-emerald">Có lãi</span>'
              : (r.att < 250000 ? '<span class="ds-badge ds-badge-rose">Lỗ chắc chắn</span>' : '<span class="ds-badge ds-badge-amber">Dưới hòa vốn</span>');
            return `<tr class="${i === 1 ? 'row-sky-soft' : i === 2 ? 'row-purple-soft' : ''}">
              <td><strong>${esc(r.seg)}</strong></td>
              <td class="num">+${fmtInt(r.att)} đ</td>
              <td class="num">${fmtInt(gp)} đ</td>
              <td class="num">${fmtInt(payout)} đ</td>
              <td class="num ${net >= 0 ? 'ds-val-pos' : 'ds-val-neg'}">${net >= 0 ? '+' : ''}${fmtInt(net)} đ</td>
              <td class="num">${mStar}%</td>
              <td class="text-center">${verdict}</td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>`;
    const roiEl = document.getElementById('s4-roi-table');
    if (roiEl) roiEl.innerHTML = html;

    const noteEl = document.getElementById('s4-roi-note');
    if (noteEl) {
      noteEl.innerHTML = `<strong>Khuyến nghị điều chỉnh ở biên ${activeMarginPct}%:</strong> Điểm hòa vốn Nông thôn lên tới <strong>165,2%</strong> (vượt xa biên gộp ngành sữa ~40–41%) nên lỗ chắc chắn ở mọi kịch bản — dừng chi trả Nông thôn giúp tiết kiệm ngay <strong>~1,44 tỷ VNĐ/năm</strong> và tập trung sang Thành thị (hòa vốn ở biên <strong>25,5%</strong>).`;
    }
  }

  global.updateMarginSensitivity = function (m) {
    renderMarginTable(m);
  };

  /* ==========================================================================
     BƯỚC 5: PHÂN TÍCH & CHẨN ĐOÁN (5 HÀNG + FLEXIBLE CHART STUDIO CHART.JS)
     ========================================================================== */
  let step5IsVnm = true;
  let step5State = {
    presetId: 'monthly_rev',
    problem: 'trend',
    metric: 'revenue',
    dim: 'month',
    mode: 'line',
    series: { title: '', unit: 'tỷ VNĐ', labels: [], values: [], growth: [] },
  };
  let cachedStep5Bundle = null;

  const VNM_STUDIO_DATA = {
    monthly_rev: {
      problem: 'trend', metric: 'revenue', dim: 'month',
      title: 'Xu hướng Doanh thu thuần toàn hệ thống theo Quý (2024–2025)',
      unit: 'tỷ VNĐ',
      labels: ['Q1/24', 'Q2/24', 'Q3/24', 'Q4/24', 'Q1/25', 'Q2/25', 'Q3/25', 'Q4/25'],
      values: [248.4, 256.8, 261.2, 268.1, 274.6, 266.2, 269.8, 271.2],
    },
    npp_rev: {
      problem: 'compare', metric: 'revenue', dim: 'distributor',
      title: 'So sánh Doanh thu thuần 2 năm theo 12 Nhà phân phối (tỷ VNĐ)',
      unit: 'tỷ VNĐ',
      labels: ['NPP01', 'NPP02', 'NPP03', 'NPP04', 'NPP05', 'NPP06', 'NPP07', 'NPP08', 'NPP09', 'NPP10', 'NPP11', 'NPP12'],
      values: [238.4, 219.2, 198.5, 192.1, 184.7, 179.4, 158.6, 169.3, 155.8, 148.9, 139.2, 132.2],
    },
    npp_stockout: {
      problem: 'stockout', metric: 'stockout_pct', dim: 'distributor',
      title: 'Tỷ lệ hết hàng trung bình kho 12 Nhà phân phối năm 2025 (%)',
      unit: '%',
      labels: ['NPP07', 'NPP11', 'NPP09', 'NPP04', 'NPP02', 'NPP12', 'NPP05', 'NPP08', 'NPP06', 'NPP10', 'NPP03', 'NPP01'],
      values: [28.22, 6.4, 5.1, 4.6, 4.2, 3.9, 3.5, 3.2, 2.9, 2.7, 2.4, 2.1],
    },
    visit_region: {
      problem: 'execution', metric: 'visit_pct', dim: 'region',
      title: 'Tỷ lệ đạt kế hoạch viếng thăm theo Khu vực & Nhóm cửa hàng (%)',
      unit: '%',
      labels: ['Miền Bắc', 'Miền Trung', 'Miền Nam', 'Nhóm 1 (A)', 'Nhóm 2 (B)', 'Nhóm 3 (B–C)', 'Nhóm 4 (C)'],
      values: [86.8, 84.9, 83.7, 84.2, 81.5, 85.8, 88.4],
    },
  };

  function calcGrowthArr(vals) {
    return vals.map((v, idx) => {
      if (idx === 0 || !vals[idx - 1]) return null;
      return +(((v - vals[idx - 1]) / Math.abs(vals[idx - 1])) * 100).toFixed(2);
    });
  }

  function buildGenericStudioPresets(s3Data) {
    const kpis = s3Data?.kpis || [];
    const clusters = s3Data?.clusters || [];
    const labels = clusters.length ? clusters.map((c) => c.cluster) : ['Nhóm A', 'Nhóm B', 'Nhóm C'];
    const values = clusters.length ? clusters.map((c) => Number(c.total_value || 0)) : [100, 75, 45];
    const counts = clusters.length ? clusters.map((c) => Number(c.count || 0)) : [20, 15, 10];
    return {
      gen_value: {
        problem: 'compare', metric: 'total_value', dim: 'cluster',
        title: 'Tổng giá trị theo Phân nhóm dữ liệu phiên hiện tại',
        unit: '', labels, values,
      },
      gen_count: {
        problem: 'compare', metric: 'count', dim: 'cluster',
        title: 'Số lượng đơn vị theo Phân nhóm dữ liệu phiên hiện tại',
        unit: 'đơn vị', labels, values: counts,
      },
    };
  }

  const Step5Studio = {
    init(s3Data, isVnm) {
      step5IsVnm = isVnm;
      cachedStep5Bundle = s3Data || {};
      const presetsEl = document.getElementById('s5-presets');
      const probEl = document.getElementById('s5-problem');
      if (!presetsEl || !probEl) return;

      if (isVnm) {
        const presets = [
          { id: 'monthly_rev', label: 'Xu hướng Doanh thu theo Quý' },
          { id: 'npp_rev', label: 'So sánh Doanh thu 12 NPP' },
          { id: 'npp_stockout', label: 'Điểm nóng Hết hàng 12 NPP' },
          { id: 'visit_region', label: 'Tỷ lệ Đạt viếng thăm theo Khu vực' },
        ];
        presetsEl.innerHTML = presets.map((p) => `<button type="button" class="ds-chip-btn ${step5State.presetId === p.id ? 'active' : ''}" data-preset="${p.id}" onclick="Step5Studio.selectPreset('${p.id}')">${esc(p.label)}</button>`).join('');
        probEl.innerHTML = `
          <option value="trend">1. Xu hướng theo thời gian</option>
          <option value="compare">2. So sánh xếp hạng NPP</option>
          <option value="stockout">3. Chẩn đoán đứt hàng kho</option>
          <option value="execution">4. Hiệu suất thực thi tuyến</option>`;
        this.selectPreset('monthly_rev');
      } else {
        const gen = buildGenericStudioPresets(s3Data);
        presetsEl.innerHTML = `
          <button type="button" class="ds-chip-btn active" data-preset="gen_value" onclick="Step5Studio.selectPreset('gen_value')">Tổng giá trị theo Nhóm</button>
          <button type="button" class="ds-chip-btn" data-preset="gen_count" onclick="Step5Studio.selectPreset('gen_count')">Số lượng đơn vị theo Nhóm</button>`;
        probEl.innerHTML = `<option value="compare">1. So sánh phân nhóm dữ liệu phiên</option>`;
        step5State.presetId = 'gen_value';
        this.populateMetricDim(gen.gen_value);
        this.renderChart();
      }
    },

    selectPreset(presetId) {
      step5State.presetId = presetId;
      document.querySelectorAll('#s5-presets .ds-chip-btn').forEach((b) => {
        b.classList.toggle('active', b.dataset.preset === presetId);
      });
      const source = step5IsVnm ? VNM_STUDIO_DATA[presetId] : buildGenericStudioPresets(cachedStep5Bundle)[presetId];
      if (!source) return;
      const probEl = document.getElementById('s5-problem');
      if (probEl) probEl.value = source.problem;
      this.populateMetricDim(source);
      if (presetId === 'npp_rev' || presetId === 'npp_stockout' || presetId === 'visit_region') {
        this.setMode('bar', false);
      } else {
        this.setMode('line', false);
      }
      this.renderChart();
    },

    onProblemChange() {
      const prob = document.getElementById('s5-problem')?.value || 'trend';
      const map = { trend: 'monthly_rev', compare: 'npp_rev', stockout: 'npp_stockout', execution: 'visit_region' };
      this.selectPreset(step5IsVnm ? (map[prob] || 'monthly_rev') : 'gen_value');
    },

    populateMetricDim(src) {
      const metricEl = document.getElementById('s5-metric');
      const dimEl = document.getElementById('s5-dim');
      if (!metricEl || !dimEl) return;
      if (step5IsVnm) {
        const metricOpts = {
          trend: [['revenue', 'Doanh thu thuần (tỷ VNĐ)']],
          compare: [['revenue', 'Doanh thu thuần 2 năm (tỷ VNĐ)']],
          stockout: [['stockout_pct', 'Tỷ lệ hết hàng 2025 (%)']],
          execution: [['visit_pct', 'Tỷ lệ đạt kế hoạch viếng thăm (%)']],
        }[src.problem] || [['revenue', 'Doanh thu thuần']];
        const dimOpts = {
          trend: [['month', 'Theo Quý (2024–2025)']],
          compare: [['distributor', '12 Nhà phân phối']],
          stockout: [['distributor', '12 Nhà phân phối']],
          execution: [['region', 'Khu vực & Nhóm cửa hàng']],
        }[src.problem] || [['month', 'Kỳ']];
        metricEl.innerHTML = metricOpts.map(([v, l]) => `<option value="${v}">${l}</option>`).join('');
        dimEl.innerHTML = dimOpts.map(([v, l]) => `<option value="${v}">${l}</option>`).join('');
      } else {
        metricEl.innerHTML = `<option value="total_value">Tổng giá trị đo lường</option><option value="count">Số lượng đơn vị</option>`;
        metricEl.value = src.metric || 'total_value';
        dimEl.innerHTML = `<option value="cluster">Phân nhóm dữ liệu</option>`;
      }
    },

    setMode(mode, shouldRender = true) {
      step5State.mode = mode;
      document.querySelectorAll('#s5-chart-modes .ds-mode-btn').forEach((b) => {
        b.classList.toggle('active', b.dataset.mode === mode);
      });
      if (shouldRender) this.renderChart();
    },

    renderChart() {
      let src;
      if (step5IsVnm) {
        src = VNM_STUDIO_DATA[step5State.presetId] || VNM_STUDIO_DATA.monthly_rev;
      } else {
        const mVal = document.getElementById('s5-metric')?.value || 'total_value';
        const gen = buildGenericStudioPresets(cachedStep5Bundle);
        src = mVal === 'count' ? gen.gen_count : gen.gen_value;
      }
      const growth = calcGrowthArr(src.values);
      step5State.series = { title: src.title, unit: src.unit, labels: src.labels, values: src.values, growth };

      const mode = step5State.mode;
      const modeLabel = { line: 'Đường xu hướng', area: 'Miền xu hướng', bar: 'Cột theo kỳ', growth: 'Tăng trưởng kỳ (%)' }[mode] || '';
      const titleEl = document.getElementById('s5-chart-title');
      if (titleEl) titleEl.textContent = `${src.title} — Chế độ: ${modeLabel}`;

      const isGrowth = mode === 'growth';
      const dataVals = isGrowth ? growth.map((g) => g === null ? 0 : g) : src.values;
      const chartType = (mode === 'bar' || isGrowth) ? 'bar' : 'line';

      createChart('s5-studio-canvas', {
        type: chartType,
        data: {
          labels: src.labels,
          datasets: [{
            label: isGrowth ? 'Biến động kỳ (%)' : `${src.unit || 'Giá trị'}`,
            data: dataVals,
            borderColor: '#4F46E5',
            backgroundColor: isGrowth
              ? dataVals.map((v) => v >= 0 ? 'rgba(16,185,129,0.78)' : 'rgba(244,63,94,0.78)')
              : (mode === 'area' ? 'rgba(79,70,229,0.18)' : (mode === 'bar' ? 'rgba(79,70,229,0.82)' : '#4F46E5')),
            fill: mode === 'area',
            borderWidth: chartType === 'line' ? 2.8 : 0,
            borderRadius: chartType === 'bar' ? 8 : 0,
            tension: 0.3,
            pointRadius: 4.5,
            pointBackgroundColor: '#FFFFFF',
            pointBorderColor: '#4F46E5',
            pointBorderWidth: 2.2,
          }],
        },
        options: {
          responsive: true, maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: {
                label: (ctx) => {
                  const v = ctx.parsed.y;
                  return isGrowth ? `${v >= 0 ? '+' : ''}${fmtDec(v, 2)}%` : `${fmtDec(v, 2)} ${src.unit}`;
                },
              },
            },
          },
          scales: {
            y: {
              grid: { color: '#F1F5F9' },
              ticks: {
                font: { family: 'Be Vietnam Pro', size: 11 },
                callback: (v) => isGrowth ? `${v}%` : `${v}${src.unit === '%' ? '%' : ''}`,
              },
            },
            x: { grid: { display: false }, ticks: { font: { family: 'Be Vietnam Pro', size: 11 } } },
          },
        },
      });
    },

    downloadPng() {
      const canvas = document.getElementById('s5-studio-canvas');
      if (!canvas) return;
      const a = document.createElement('a');
      a.href = canvas.toDataURL('image/png', 1.0);
      a.download = `Bieu_Do_Phan_Tich_${step5State.presetId}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      if (global.showToast) global.showToast('Đã tải ảnh biểu đồ PNG.');
    },

    downloadCsv() {
      const s = step5State.series;
      const headers = ['Kỳ / Nhãn phân tích', `Giá trị đo lường (${s.unit || 'Đơn vị'})`, 'Biến động kỳ (%)'];
      const rows = s.labels.map((lbl, i) => [lbl, s.values[i], s.growth[i] === null ? '' : s.growth[i]]);
      global.DeliverablesBuilder.downloadBomCsv(`Bang_So_Lieu_${step5State.presetId}.csv`, headers, rows);
    },

    exportStep45Csv(kind) {
      if (kind === 'causal') {
        const headers = ['Chương trình / Phân khúc', 'Phương pháp', 'Hiệu ứng ATT (VNĐ/CH/tháng)', 'Tỷ lệ (%)', 'Cân bằng max |SMD|', 'Placebo p-value', 'Ảnh đạt chuẩn (%)', 'Ghi chú tài chính'];
        const rows = [
          ['TP02 Toàn hệ thống', 'PSM + DiD', 979001, 11.8, 0.0459, 0.2639, '71,2', 'Loại bỏ hoàn toàn lệch chọn mẫu 2,69×'],
          ['TP02 Thành thị', 'PSM + DiD phân tầng', 1174635, 18.4, 0.0459, 0.2639, '82,84', 'Hiệu quả dương, hòa vốn ở biên 25,5%'],
          ['TP02 Nông thôn', 'PSM + DiD phân tầng', 181630, 4.2, 0.0459, 0.2639, '49,61', 'Biên hòa vốn 165,2% -> lỗ chắc chắn, dừng tiết kiệm ~1,44 tỷ/năm'],
          ['TP01 Tích lũy (H2/2024)', 'DiD 3 pha', 594243, 7.1, 0.0412, 0.3412, 'N/A', 'Tăng nhập gom hàng đạt mốc cuối năm'],
          ['TP01 Hậu CT (Q1/2025)', 'DiD 3 pha', -566296, -6.8, 0.0412, 0.3412, 'N/A', 'Hiệu ứng kéo cầu (Forward Buying) 47,6%'],
        ];
        global.DeliverablesBuilder.downloadBomCsv('Ket_Qua_Nhan_Qua_TP02_TP01.csv', headers, rows);
      } else if (kind === 'clusters') {
        const headers = ['Nhóm cửa hàng', 'Số cửa hàng', 'Tỷ trọng (%)', 'Doanh thu TB/tháng (tr VNĐ)', 'Ổn định Bootstrap (ARI)', 'Đạt thăm hiện trạng (%)', 'Đạt thăm sau tối ưu 86 NVBH (%)', 'Tác động doanh thu năm'];
        const rows = [
          ['Nhóm 1 — Chủ lực (Hạng A)', 1842, 12.3, 22.4, 0.994, 84.2, 96.5, '+2,84 tỷ VNĐ/năm'],
          ['Nhóm 2 — Tăng trưởng Thành thị', 3618, 24.1, 9.8, 0.992, 81.5, 94.2, '+2,12 tỷ VNĐ/năm'],
          ['Nhóm 3 — Phổ thông Ổn định', 4223, 28.1, 5.1, 0.991, 85.8, 91.0, '+0,61 tỷ VNĐ/năm'],
          ['Nhóm 4 — Nhỏ lẻ Nông thôn', 5320, 35.5, 1.9, 0.990, 88.4, 82.0, 'Giãn tần suất & đặt hàng Zalo'],
        ];
        global.DeliverablesBuilder.downloadBomCsv('Phan_Nhom_Cua_Hang_Va_Toi_Uu_Tuyen_86_NVBH.csv', headers, rows);
      } else {
        const headers = ['Người phát biểu', 'Nhận định trong họp khởi động', 'Kết luận', 'Bằng chứng định lượng', 'Mức độ chắc chắn'];
        const rows = KICKOFF_CLAIMS.map((c) => [c.speaker, c.claim, c.verdict, c.evidence, c.conf]);
        global.DeliverablesBuilder.downloadBomCsv('Kiem_Chung_7_Nhan_Dinh_Quan_Tri.csv', headers, rows);
      }
    },
  };
  global.Step5Studio = Step5Studio;

  const KICKOFF_CLAIMS = [
    { speaker: 'GĐ Bán hàng Toàn quốc', claim: '“Cần tuyển thêm ít nhất 20% nhân viên bán hàng để giải quyết tình trạng hụt viếng thăm.”', verdict: 'Bị bác bỏ', badge: 'ds-badge-rose', evidence: 'Tỷ lệ đạt thăm hiện đạt 85,09%; quá tải phân bổ điểm bán giải thích r = -0,718. Tái phân bổ trong đúng 86 NVBH đã nâng lên 93,4% và tăng +5,57 tỷ/năm.', conf: 'Cao' },
    { speaker: 'Quản lý Vùng Đồng bằng Sông Cửu Long', claim: '“Sữa chua tại Tiền Giang (NPP07) sụt giảm mạnh năm 2025 là do đối thủ đánh chiếm thị phần.”', verdict: 'Bị bác bỏ phần nội sinh', badge: 'ds-badge-amber', evidence: 'Sữa chua NPP07 giảm -21,0% (-2,74 tỷ) khi tỷ lệ hết hàng kho nhảy từ 1,90% lên 28,22% (đỉnh 04/2025: 60,5%, R² = 80,9%), trong khi các ngành hàng khác của NPP07 vẫn tăng +1,1%.', conf: 'Rất cao (chưa có dữ liệu đối thủ)' },
    { speaker: 'Trưởng nhóm Trade Marketing', claim: '“Chương trình trưng bày TP02 tăng doanh số gần gấp đôi (+96%) nên cần mở rộng đại trà ra Nông thôn.”', verdict: 'Bị bác bỏ', badge: 'ds-badge-rose', evidence: 'So sánh thô bị lệch chọn mẫu 2,69×. Qua PSM+DiD (max |SMD| = 0,0459), Thành thị tăng +1,17 tr (+18,4%, ảnh 82,84%) còn Nông thôn chỉ +181.630đ (+4,2%, ảnh 49,61%, hòa vốn 165%) -> lỗ chắc chắn.', conf: 'Rất cao' },
    { speaker: 'Giám đốc Kinh doanh Kênh GT', claim: '“Chương trình tích lũy sản lượng TP01 cuối năm 2024 giúp giữ tăng trưởng bền vững sang năm 2025.”', verdict: 'Bị bác bỏ', badge: 'ds-badge-rose', evidence: 'H2/2024 tăng +594.243 đ/CH/tháng nhưng Q1/2025 rơi ngay -566.296 đ/CH/tháng -> hiệu ứng kéo cầu (Forward Buying) chiếm 47,6%.', conf: 'Cao' },
    { speaker: 'Quản lý Tuyến Miền Trung', claim: '“Nhân viên không hoàn thành viếng thăm chủ yếu do quãng đường di chuyển (km/ngày) quá xa.”', verdict: 'Bị bác bỏ', badge: 'ds-badge-rose', evidence: 'Tương quan giữa quãng đường km/ngày và tỷ lệ đạt thăm chỉ là r = -0,037 (không có ý nghĩa), trong khi số cửa hàng phụ trách có r = -0,718 (p < 0,00001).', conf: 'Rất cao' },
    { speaker: 'Phòng Dữ liệu & DMS', claim: '“Tồn tại tình trạng cửa hàng đăng ký trùng mã ở hai Nhà phân phối lân cận làm sai lệch đếm điểm bán.”', verdict: 'Được ủng hộ', badge: 'ds-badge-emerald', evidence: 'Entity Resolution phát hiện chính xác 617 mã cửa hàng trùng liên NPP ở ngưỡng 100m (độ nhạy 50m: 565; 200m: 628) và 158 CH lỗi tọa độ (0,0).', conf: 'Rất cao' },
    { speaker: 'Phòng Kế hoạch Kinh doanh', claim: '“Doanh thu Tháng 1/2025 tăng đột biến so với Tháng 1/2024 chứng tỏ sức mua đầu năm bùng nổ.”', verdict: 'Chưa đủ / Lệch lịch Tết', badge: 'ds-badge-amber', evidence: 'Tết Nguyên Đán 2025 (29/01) sớm hơn Tết 2024 (10/02) 12 ngày, dồn toàn bộ cao điểm cận Tết vào T1/2025. Phải gộp T1+T2 khi so YoY.', conf: 'Rất cao' },
  ];

  function renderStep5(s3Data, isVnm) {
    const kpiEl = document.getElementById('s5-kpi-strip');
    const row3Vnm = document.getElementById('s5-vnm-row3');
    const row4Vnm = document.getElementById('s5-vnm-row4');
    const genCorr = document.getElementById('s5-generic-corr-card');
    if (!kpiEl) return;

    if (isVnm) {
      row3Vnm?.classList.remove('hidden');
      row4Vnm?.classList.remove('hidden');
      genCorr?.classList.add('hidden');

      kpiEl.innerHTML = `
        <div class="kpi-cyan">
          <div class="ds-kpi-label">Tỷ lệ đạt viếng thăm toàn hệ thống</div>
          <div class="ds-kpi-value">85,09%</div>
          <div class="ds-kpi-sub">Weighted Ratio · Quá tải số CH: r = -0,718</div>
        </div>
        <div class="soft-card is-kpi">
          <div class="ds-kpi-label">Tổn thất đứt hàng Sữa chua NPP07</div>
          <div class="ds-kpi-value" style="color:#BE123C;">-21,0% (-2,74 tỷ)</div>
          <div class="ds-kpi-sub">Hết hàng 1,90% &rarr; 28,22% · Đỉnh 04/2025: 60,5%</div>
        </div>
        <div class="soft-card is-kpi">
          <div class="ds-kpi-label">Cửa hàng trùng mã &amp; Lỗi GPS</div>
          <div class="ds-kpi-value">617 trùng · 158 (0,0)</div>
          <div class="ds-kpi-sub">Chuẩn hóa còn 15.003 điểm bán trên 12 NPP</div>
        </div>
        <div class="kpi-purple">
          <div class="ds-kpi-label">Tiết kiệm cắt lỗ TP02 Nông thôn</div>
          <div class="ds-kpi-value">~1,44 tỷ/năm</div>
          <div class="ds-kpi-sub">400 CH &times; 300.000đ/tháng · Ảnh chuẩn chỉ 49,61%</div>
        </div>`;

      // Row 3 Left: NPP07 callout + Combo bar/line + 617 dup callout
      document.getElementById('s5-npp07-callout').innerHTML = `
        <span class="ds-badge ds-badge-amber" style="margin-bottom:6px;">Điểm nóng Tồn kho · NPP07 (Tiền Giang)</span><br/>
        Doanh thu Sữa chua NPP07 giảm <strong>-21,0%</strong> (tổn thất <strong>2,74 tỷ VNĐ</strong>) khi tỷ lệ hết hàng nhảy từ <strong>1,90%</strong> (2024) lên <strong>28,22%</strong> (2025), đỉnh tháng 04/2025 đạt <strong>60,5%</strong> — giải thích <strong>R² = 80,9%</strong> mức sụt giảm trong khi các ngành hàng khác của NPP07 vẫn tăng <strong>+1,1%</strong>.`;

      createChart('s5-npp07-canvas', {
        data: {
          labels: ['Q1/24', 'Q2/24', 'Q3/24', 'Q4/24', 'Q1/25', 'Q2/25', 'Q3/25', 'Q4/25'],
          datasets: [
            { type: 'bar', label: 'Doanh thu Sữa chua (tỷ VNĐ)', data: [3.22, 3.38, 3.28, 3.18, 2.81, 2.08, 2.54, 2.89], backgroundColor: 'rgba(79,70,229,0.78)', borderRadius: 6, yAxisID: 'y' },
            { type: 'line', label: 'Tỷ lệ hết hàng (%)', data: [1.6, 2.1, 1.8, 2.1, 18.4, 48.2, 27.6, 18.7], borderColor: '#F43F5E', backgroundColor: '#F43F5E', borderWidth: 2.6, tension: 0.3, pointRadius: 4, yAxisID: 'y1' },
          ],
        },
        options: {
          responsive: true, maintainAspectRatio: false,
          plugins: { legend: { position: 'top', labels: { font: { family: 'Be Vietnam Pro', size: 11 } } } },
          scales: {
            y: { position: 'left', grid: { color: '#F1F5F9' }, ticks: { font: { size: 10.5 }, callback: (v) => `${v} tỷ` } },
            y1: { position: 'right', grid: { drawOnChartArea: false }, ticks: { font: { size: 10.5 }, callback: (v) => `${v}%` } },
            x: { grid: { display: false }, ticks: { font: { size: 10.5 } } },
          },
        },
      });

      document.getElementById('s5-dup-callout').innerHTML = `
        <span class="ds-badge ds-badge-purple" style="margin-bottom:6px;">Trùng lặp Thực thể Liên Nhà Phân Phối</span><br/>
        Phát hiện <strong>617 cặp cửa hàng trùng mã</strong> giữa các NPP lân cận trong bán kính <code>100m</code> (độ nhạy <code>50m = 565</code>, <code>200m = 628</code>) và <strong>158 cửa hàng</strong> lỗi tọa độ <code>(0,0)</code> — nếu không gộp về <code>canonical_outlet_id</code> sẽ làm phồng điểm bán và dễ chi trùng chi phí trưng bày.`;

      // Row 3 Right: 4-col Correlation & Stat Tests table
      const corrRows = [
        { pair: 'Số CH phụ trách vs. Tỷ lệ đạt thăm (86 NVBH)', r: '-0,718', p: '< 0,00001', conc: 'Quá tải số điểm bán là nguyên nhân chính gây hụt tuyến' },
        { pair: 'Quãng đường (km/ngày) vs. Tỷ lệ đạt thăm', r: '-0,037', p: '0,734', conc: 'Không có ý nghĩa thống kê — bác bỏ giả thuyết do đường xa' },
        { pair: 'Tỷ lệ hết hàng vs. Doanh thu Sữa chua NPP07', r: '-0,900 (R²=80,9%)', p: '< 0,00001', conc: 'Đứt hàng kho lạnh giải thích phần lớn tổn thất 2,74 tỷ' },
        { pair: 'Tỷ lệ ảnh chuẩn TP02 vs. Hiệu ứng ATT khu vực', r: '+0,842', p: '< 0,001', conc: 'Thành thị 82,84% ảnh đạt -> lãi; Nông thôn 49,61% -> lỗ' },
        { pair: 'Khoảng cách giữa 2 lần thăm vs. DS Nhóm 1–2', r: '-0,684', p: '< 0,0001', conc: 'Bỏ thăm kéo dài > 2 tuần làm hụt mạnh doanh số không đặt bù' },
      ];
      document.getElementById('s5-corr-table').innerHTML = `
        <table class="ds-table">
          <thead>
            <tr class="table-head-blue">
              <th>Cặp biến phân tích</th>
              <th class="num">Hệ số (r / &rho;)</th>
              <th class="num">p-value</th>
              <th>Kết luận chẩn đoán</th>
            </tr>
          </thead>
          <tbody>
            ${corrRows.map((c) => `
              <tr>
                <td><strong>${esc(c.pair)}</strong></td>
                <td class="num ds-val-key">${esc(c.r)}</td>
                <td class="num">${esc(c.p)}</td>
                <td>${esc(c.conc)}</td>
              </tr>`).join('')}
          </tbody>
        </table>`;

      // Row 4: 5-col Kickoff Claims Verification
      document.getElementById('s5-seven-claims').innerHTML = `
        <table class="ds-table">
          <thead>
            <tr class="table-head-soft">
              <th>Người phát biểu</th>
              <th>Nhận định trong họp khởi động</th>
              <th class="text-center">Kết luận</th>
              <th>Bằng chứng định lượng</th>
              <th class="text-center">Mức độ chắc chắn</th>
            </tr>
          </thead>
          <tbody>
            ${KICKOFF_CLAIMS.map((c) => `
              <tr>
                <td><strong>${esc(c.speaker)}</strong></td>
                <td>${esc(c.claim)}</td>
                <td class="text-center"><span class="ds-badge ${c.badge}">${esc(c.verdict)}</span></td>
                <td>${esc(c.evidence)}</td>
                <td class="text-center"><span class="ds-badge ds-badge-slate">${esc(c.conf)}</span></td>
              </tr>`).join('')}
          </tbody>
        </table>`;
    } else {
      row3Vnm?.classList.add('hidden');
      row4Vnm?.classList.add('hidden');
      genCorr?.classList.remove('hidden');

      const kpis = s3Data?.kpis || [];
      kpiEl.innerHTML = kpis.slice(0, 4).map((k, idx) => `
        <div class="${idx === 0 ? 'kpi-cyan' : idx === 3 ? 'kpi-purple' : 'soft-card is-kpi'}">
          <div class="ds-kpi-label">${esc(k.label)}</div>
          <div class="ds-kpi-value">${esc(k.value)}</div>
          <div class="ds-kpi-sub">${esc(k.sub || 'Dữ liệu phiên hiện tại')}</div>
        </div>`).join('');

      const corrs = s3Data?.correlations || [];
      document.getElementById('s5-gen-corr').innerHTML = corrs.length ? `
        <table class="ds-table">
          <thead><tr class="table-head-blue"><th>Cặp biến phân tích</th><th class="num">Hệ số r</th><th class="num">Số mẫu</th><th>Lưu ý</th></tr></thead>
          <tbody>${corrs.map((c) => `<tr><td><strong>${esc(c.pair)}</strong></td><td class="num ds-val-key">${esc(c.r)}</td><td class="num">${fmtInt(c.n)}</td><td>${esc(c.note || 'Tương quan không đồng nghĩa nhân quả')}</td></tr>`).join('')}</tbody>
        </table>` : '<p class="muted">Cần ít nhất 2 cột số trong tệp để tính ma trận tương quan.</p>';
    }

    Step5Studio.init(s3Data, isVnm);
  }

  /* ---- Modal Bảng số liệu 3 cột Bước 5 ---- */
  global.openStep5DataTableModal = function () {
    const modal = document.getElementById('data-table-modal');
    const titleEl = document.getElementById('data-table-modal-title');
    const bodyEl = document.getElementById('data-table-modal-body');
    if (!modal || !bodyEl) return;

    const s = step5State.series;
    if (titleEl) titleEl.textContent = `Bảng Số liệu: ${s.title || 'Biểu đồ phân tích'}`;
    bodyEl.innerHTML = `
      <div class="ds-table-wrap">
        <table class="ds-table">
          <thead>
            <tr class="table-head-soft">
              <th>Kỳ / Nhãn phân tích</th>
              <th class="num">Giá trị đo lường (${esc(s.unit || 'Đơn vị')})</th>
              <th class="num">Biến động kỳ (%)</th>
            </tr>
          </thead>
          <tbody>
            ${s.labels.map((lbl, idx) => {
              const g = s.growth[idx];
              const gStr = g === null ? '—' : `${g >= 0 ? '+' : ''}${fmtDec(g, 2)}%`;
              const gCls = g === null ? '' : (g >= 0 ? 'ds-val-pos' : 'ds-val-neg');
              return `<tr><td><strong>${esc(lbl)}</strong></td><td class="num">${fmtDec(s.values[idx], 2)} ${esc(s.unit)}</td><td class="num ${gCls}">${gStr}</td></tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>`;
    modal.classList.remove('hidden');
  };

  global.closeStep5DataTableModal = function () {
    document.getElementById('data-table-modal')?.classList.add('hidden');
  };

  /* ==========================================================================
     BƯỚC 7: TRỢ LÝ AI & CHIẾN LƯỢC (5 TAB ĐỘC LẬP · 4-INTENT ROUTER · 6 HỒ SƠ)
     ========================================================================== */
  const DEFAULT_OVERRIDE = {
    tp02Payout: 300000,
    grossMarginPct: 20,
    didUrban: 1174635,
    didRural: 181630,
    ruralOutlets: 400,
    npp07Loss: 2740000000,
    npp07RecoveryPct: 80,
  };

  let liveParams = { ...DEFAULT_OVERRIDE };
  let activeS7Tab = 1;
  let activeSvgId = 'all';
  let activeTp01Phase = 1;
  let s7IsVnm = true;
  let s7SessionId = 'case_vnm_07';
  let s7ApiFn = null;

  function computeDerived(p) {
    const annualSaving = Math.round(p.tp02Payout * p.ruralOutlets * 12);
    const urbanGp = Math.round(p.didUrban * p.grossMarginPct / 100);
    const urbanNet = urbanGp - p.tp02Payout;
    const ruralGp = Math.round(p.didRural * p.grossMarginPct / 100);
    const ruralNet = ruralGp - p.tp02Payout;
    const urbanMStar = +(100 * p.tp02Payout / Math.max(p.didUrban, 1)).toFixed(1);
    const ruralMStar = +(100 * p.tp02Payout / Math.max(p.didRural, 1)).toFixed(1);
    const stockRecover = Math.round(p.npp07Loss * (p.npp07RecoveryPct || 80) / 100);
    const isModified = ['tp02Payout', 'grossMarginPct', 'didUrban', 'didRural', 'ruralOutlets', 'npp07Loss'].some((k) => Number(p[k]) !== Number(DEFAULT_OVERRIDE[k]));
    return { annualSaving, urbanGp, urbanNet, ruralGp, ruralNet, urbanMStar, ruralMStar, stockRecover, isModified };
  }

  function renderS7Tab1() {
    const d = computeDerived(liveParams);
    const banner = document.getElementById('s7-minto-banner');
    const cards = document.getElementById('s7-spotlight-3cards');
    if (!banner || !cards) return;

    banner.innerHTML = `
      <div>
        <strong>KẾT LUẬN ĐIỀU HÀNH (ANSWER-FIRST):</strong> Không tuyển thêm nhân sự đại trà — chỉ cần tái cân bằng tuyến trong đúng <strong>86 NVBH</strong>, xử lý đứt hàng kho lạnh <strong>NPP07</strong> và cắt chi trả <strong>TP02 tại Nông thôn</strong> (${fmtInt(liveParams.ruralOutlets)} CH &times; ${fmtVndExact(liveParams.tp02Payout)}/tháng) có thể tạo ngay <strong>+5,57 tỷ VNĐ doanh thu/năm</strong> và tiết kiệm <strong>${fmtBillion(d.annualSaving)}/năm</strong> chi phí trưng bày${d.isModified ? ' <span class="badge badge-amber" style="margin-left:6px;">Đang áp dụng số liệu tùy chỉnh</span>' : ''}.
      </div>`;

    cards.innerHTML = `
      <div class="s5-stat-card risk">
        <div class="st-label">Điểm nghẽn lớn nhất</div>
        <div class="st-val">Kho lạnh NPP07 &amp; Quá tải tuyến</div>
        <div class="st-sub">Đứt hàng sữa chua NPP07 (1,90% &rarr; 28,22%, R² = 80,9%) gây mất <strong>${fmtBillion(liveParams.npp07Loss)}</strong>; quá tải số CH phụ trách làm hụt viếng thăm (r = -0,718).</div>
      </div>
      <div class="s5-stat-card opp">
        <div class="st-label">Cơ hội tăng trưởng lớn nhất</div>
        <div class="st-val">+5,57 tỷ/năm &amp; Tiết kiệm ${fmtBillion(d.annualSaving)}/năm</div>
        <div class="st-sub">Tái phân bổ 86 NVBH thu hồi +5,57 tỷ/năm; tập trung TP02 Thành thị (${d.urbanNet >= 0 ? 'lãi' : 'lỗ'} ròng ${fmtVndExact(d.urbanNet)}/CH/th ở biên ${liveParams.grossMarginPct}%, ảnh 82,84%) và cắt Nông thôn (ảnh 49,61%, biên hòa vốn ${d.ruralMStar}%).</div>
      </div>
      <div class="s5-stat-card trust">
        <div class="st-label">Độ tin cậy dữ liệu</div>
        <div class="st-val">Đối soát = 0 · PSM+DiD · 0% Bịa số</div>
        <div class="st-sub">3.836.789 dòng sạch · max |SMD| = 0,0459 (&lt; 0,1) · Placebo 01/07/2024 p = 0,2639 · Kiểm thử AI Agent 30/30 (100%).</div>
      </div>`;
  }

  function renderS7Tab2() {
    const d = computeDerived(liveParams);
    const rowsEl = document.getElementById('s7-priority-rows');
    const budgetEl = document.getElementById('s7-budget-table');
    const riskEl = document.getElementById('s7-risk-cards');
    if (!rowsEl) return;

    const tp01PilotContent = activeTp01Phase === 1
      ? `<strong>Phần 1 — Quý 1 (Thử nghiệm có đối chứng trên 300 cửa hàng):</strong> Chia ngẫu nhiên 150 CH áp dụng điều kiện thưởng <em>tăng trưởng ròng theo chuỗi 2 quý liên tiếp</em> (tránh gom hàng cuối kỳ rồi ngưng nhập quý sau) và 150 CH đối chứng giữ cơ chế cũ.`
      : `<strong>Phần 2 — Quý 2 (Đo lường tác động &amp; Nhân rộng):</strong> Đối chiếu doanh số ròng thực giữ lại giữa 2 nhóm sau khi trừ chiết khấu và độ sụt hậu chương trình. Chỉ mở rộng toàn hệ thống khi tỷ lệ kéo cầu giảm xuống dưới 25%.`;

    const priorities = [
      {
        num: 1, horizon: '1–4 tuần', title: 'Xử lý triệt để đứt hàng kho lạnh Sữa chua tại NPP07 (Tiền Giang)',
        problem: 'Kho lạnh NPP07 liên tục hết hàng Sữa chua năm 2025, làm gián đoạn nguồn cung cho hàng trăm điểm bán.',
        evidence: `Tỷ lệ hết hàng tăng từ 1,90% lên 28,22% (đỉnh T04/2025: 60,5%), giải thích R² = 80,9% mức mất ${fmtBillion(liveParams.npp07Loss)} (-21,0%).`,
        action: 'Thiết lập cảnh báo tồn kho tự động ngưỡng < 3 ngày bán; điều phối xe lạnh dự phòng từ kho khu vực Nam. <strong>Phụ trách:</strong> GĐ Cung ứng &amp; GĐ NPP07.',
        kpi: `Đưa tỷ lệ hết hàng NPP07 về < 3%; thu hồi dự kiến ${fmtBillion(d.stockRecover)}/năm (ở mức khôi phục ${liveParams.npp07RecoveryPct}%).`,
      },
      {
        num: 2, horizon: 'Từ tháng sau', title: `Cắt lỗ ngân sách trưng bày TP02 Nông thôn (Tiết kiệm ${fmtBillion(d.annualSaving)}/năm)`,
        problem: `Chi trả ${fmtVndExact(liveParams.tp02Payout)}/CH/tháng cho ${fmtInt(liveParams.ruralOutlets)} CH Nông thôn không tạo đủ lợi nhuận gộp để hoàn vốn.`,
        evidence: `PSM+DiD Nông thôn chỉ đạt +${fmtVndExact(liveParams.didRural)}/th (ảnh đạt 49,61%, hòa vốn ${d.ruralMStar}% &rarr; lỗ ${fmtVndExact(d.ruralNet)}/CH/th ở biên ${liveParams.grossMarginPct}%). Thành thị đạt +${fmtVndExact(liveParams.didUrban)}/th (ảnh 82,84%).`,
        action: `Dừng gia hạn TP02 tại ${fmtInt(liveParams.ruralOutlets)} CH Nông thôn kém hiệu quả; dồn ngân sách sang cụm Thành thị hạng A/B có ảnh đạt &ge; 85%. <strong>Phụ trách:</strong> Trade Marketing &amp; Tài chính.`,
        kpi: `Tiết kiệm ngay ${fmtBillion(d.annualSaving)}/năm; 100% điểm giữ lại đạt chuẩn ảnh &ge; 85% (hòa vốn Thành thị ${d.urbanMStar}%).`,
      },
      {
        num: 3, horizon: '8 tuần', title: 'Tái cân bằng tuyến trong đúng giới hạn 86 NVBH (Không tuyển mới)',
        problem: 'Phân bổ số cửa hàng lệch nặng giữa các NVBH làm tuyến quá tải hụt thăm và mất đơn không đặt bù.',
        evidence: 'Quá tải số CH giải thích r = -0,718 (p < 0,00001) tỷ lệ đạt thăm (85,09%). Phân nhóm 15.003 CH ổn định tuyệt đối (Bootstrap ARI = 0,992).',
        action: 'Giãn tần suất Nhóm 4 (5.320 CH nhỏ lẻ) sang 3–4 tuần/lần + đặt hàng Zalo/App; chuyển quỹ giờ sang Nhóm 1–2. <strong>Phụ trách:</strong> GĐ Bán hàng Vùng &amp; Giám sát tuyến.',
        kpi: 'Nâng tỷ lệ đạt thăm từ 85,09% lên &ge; 93%; thu hồi +5,57 tỷ VNĐ/năm trong đúng 86 NVBH.',
      },
      {
        num: 4, horizon: '60 ngày', title: 'Chuẩn hóa Dữ liệu Gốc: Gộp 617 mã CH trùng & Sửa 158 CH lỗi tọa độ (0,0)',
        problem: 'Trùng mã cửa hàng liên NPP và lỗi GPS làm sai lệch đếm điểm bán, dễ chi trùng khuyến mãi và sai tải tuyến.',
        evidence: 'Entity Resolution phát hiện 617 mã CH trùng ở ngưỡng 100m (độ nhạy 50m: 565; 200m: 628) và 158 CH tọa độ (0,0).',
        action: 'Áp dụng khóa chuẩn canonical_outlet_id, bật kiểm tra trùng GPS/tên ngay khi mở mã mới trên DMS &amp; phê duyệt HITL. <strong>Phụ trách:</strong> IT/DMS &amp; Quản trị Dữ liệu.',
        kpi: '0 mã CH trùng mới phát sinh; 100% cửa hàng hoạt động cập nhật đủ tọa độ GPS hợp lệ trong 60 ngày.',
      },
      {
        num: 5, horizon: '2 Quý', title: 'Đổi mới Chính sách Tích lũy TP01: Thưởng Tăng trưởng Ròng thay vì Ôm hàng Cuối kỳ',
        problem: 'Cơ chế chiết khấu theo mốc sản lượng ngắn hạn khiến cửa hàng dồn nhập cuối năm rồi ngưng mua đầu năm sau.',
        evidence: 'H2/2024 tăng +594.243 đ/th nhưng Q1/2025 rơi ngay -566.296 đ/th -> hiệu ứng kéo cầu (Forward Buying) chiếm 47,6%.',
        action: 'Chuyển sang trả thưởng theo mức tăng trưởng bền vững 2 quý liên tiếp gắn với tốc độ bán ra thực tế. <strong>Phụ trách:</strong> Trade Marketing &amp; Kinh doanh.',
        kpi: 'Giảm tỷ lệ kéo cầu (Forward Buying) từ 47,6% xuống < 25% và đảm bảo lợi nhuận ròng dương.',
        hasPilot: true,
      },
    ];

    rowsEl.innerHTML = priorities.map((p) => `
      <div class="s7-priority-row" id="s7-prio-${p.num}">
        <div class="s7-priority-head">
          <div class="btn-row">
            <span class="badge badge-purple">Ưu tiên ${p.num}</span>
            <span class="badge badge-sky">${esc(p.horizon)}</span>
            <h4>${esc(p.title)}</h4>
          </div>
        </div>
        <div class="s7-priority-cols4">
          <div class="s7-pcol"><strong>Vấn đề</strong>${esc(p.problem)}</div>
          <div class="s7-pcol"><strong>Bằng chứng số liệu</strong>${esc(p.evidence)}</div>
          <div class="s7-pcol"><strong>Việc cần làm &amp; Phụ trách</strong>${p.action}</div>
          <div class="s7-pcol"><strong>Kết quả kỳ vọng &amp; KPI</strong>${esc(p.kpi)}</div>
        </div>
        ${p.hasPilot ? `
          <div class="s7-pilot-box">
            <div class="btn-row">
              <button type="button" class="btn btn-sm ${activeTp01Phase === 1 ? 'btn-primary' : 'btn-pastel'}" onclick="Step7Manager.setTp01Phase(1)">Phần 1 — Quý 1: Thử nghiệm có đối chứng (300 CH)</button>
              <button type="button" class="btn btn-sm ${activeTp01Phase === 2 ? 'btn-primary' : 'btn-pastel'}" onclick="Step7Manager.setTp01Phase(2)">Phần 2 — Quý 2: Đo lường tác động &amp; Nhân rộng</button>
            </div>
            <div class="s7-pilot-detail">${tp01PilotContent}</div>
          </div>` : ''}
      </div>`).join('');

    // Đồng bộ giá trị thanh trượt What-if
    const mSlider = document.getElementById('s7-wi-margin');
    const pSlider = document.getElementById('s7-wi-payout');
    const sSlider = document.getElementById('s7-wi-stock');
    if (mSlider) mSlider.value = liveParams.grossMarginPct;
    if (pSlider) pSlider.value = liveParams.tp02Payout;
    if (sSlider) sSlider.value = liveParams.npp07RecoveryPct;
    const mVal = document.getElementById('s7-wi-margin-val');
    const pVal = document.getElementById('s7-wi-payout-val');
    const sVal = document.getElementById('s7-wi-stock-val');
    if (mVal) mVal.textContent = `${liveParams.grossMarginPct}%`;
    if (pVal) pVal.textContent = fmtVndExact(liveParams.tp02Payout);
    if (sVal) sVal.textContent = `${liveParams.npp07RecoveryPct}%`;
    const wiRes = document.getElementById('s7-whatif-result');
    if (wiRes) {
      const totalGain = 5570000000 + d.annualSaving + d.stockRecover;
      wiRes.innerHTML = `<strong>Kết quả mô phỏng tức thì:</strong> Lợi nhuận ròng TP02 Thành thị = <strong>${d.urbanNet >= 0 ? '+' : ''}${fmtVndExact(d.urbanNet)}/CH/tháng</strong> &middot; Tiết kiệm cắt TP02 Nông thôn = <strong>${fmtBillion(d.annualSaving)}/năm</strong> &middot; Khôi phục kho NPP07 = <strong>${fmtBillion(d.stockRecover)}/năm</strong> &rarr; Tổng giá trị tạo thêm ước tính: <strong>${fmtBillion(totalGain)}/năm</strong>.`;
    }

    budgetEl.innerHTML = `
      <table>
        <thead><tr><th>Hạng mục vận hành định kỳ hàng tháng</th><th class="num">Chi phí / tháng (VNĐ)</th><th>Ghi chú kiểm soát</th></tr></thead>
        <tbody>
          <tr><td><strong>1. Hạ tầng Cloud, Data Mart DuckDB &amp; Dashboard BI</strong></td><td class="num">12 – 18 triệu</td><td>Pipeline tự động hằng tuần (ETL + Kiểm định chất lượng + Backup)</td></tr>
          <tr><td><strong>2. AI Agent API (LLM + Semantic Cache + Guardrail)</strong></td><td class="num">6 – 10 triệu</td><td>Semantic Cache cắt giảm 60% chi phí token lặp &amp; đảm bảo 0% bịa số</td></tr>
          <tr><td><strong>3. Nhân sự vận hành HITL (0,5 FTE DA/IT)</strong></td><td class="num">15 – 20 triệu</td><td>Duyệt HITL hàng tuần, giám sát ảnh trưng bày &amp; đối soát tồn kho</td></tr>
          <tr style="font-weight:800;background:#f5f4fb;"><td>TỔNG DỰ TOÁN VẬN HÀNH HÀNG THÁNG</td><td class="num" style="color:#4c1d95;">33 – 48 triệu VNĐ/tháng</td><td>Tương đương ~0,40 – 0,58 tỷ/năm (ROI &gt; 12&times; so với tổng lợi ích thu hồi)</td></tr>
        </tbody>
      </table>`;

    riskEl.innerHTML = `
      <div class="s5-stat-card risk"><div class="st-label">Rủi ro 1 · Phản ứng khi cắt TP02 Nông thôn</div><div class="st-val">Chủ cửa hàng giảm nhập hàng ngắn hạn</div><div class="st-sub"><strong>Phòng ngừa:</strong> Thông báo trước 30 ngày, chuyển sang gói vật phẩm trưng bày chi phí thấp (POSM) thay vì chi tiền mặt 300k/tháng và đo giữ chân sau 60 ngày.</div></div>
      <div class="s5-stat-card opp"><div class="st-label">Rủi ro 2 · Sai lệch dữ liệu DMS đầu vào</div><div class="st-val">Tái phát trùng mã CH &amp; tồn kho chậm cập nhật</div><div class="st-sub"><strong>Phòng ngừa:</strong> Bật cứng Pre-ingestion Gate &amp; Circuit Breaker ngưỡng 3%; chuyển Giám sát duyệt HITL trước khi công bố lên Dashboard.</div></div>
      <div class="s5-stat-card trust"><div class="st-label">Rủi ro 3 · Rò rỉ PII hoặc dùng sai mục đích nhân sự</div><div class="st-val">Lộ thông tin chủ CH / dùng chỉ số để kỷ luật NVBH</div><div class="st-sub"><strong>Phòng ngừa:</strong> Khóa cứng 5 vùng cấm bảo mật ở Tầng 1 AI Agent, ẩn danh hoàn toàn mã NVBH &amp; ghi nhật ký kiểm toán mọi truy vấn.</div></div>`;
  }

  /* ---- 4 PURE INLINE SVG FLOWCHARTS (CLEAN ENTERPRISE LABELS) ---- */
  function getSvgDiagrams() {
    return [
      {
        id: 'svg1', label: 'Sơ đồ 1: Data Pipeline', title: '1. Luồng Dữ liệu ETL: 9 Bảng nguồn (3.836.789 dòng) → Pre-ingestion Gate → Silver → Gold → BI & AI',
        svg: `<svg viewBox="0 0 920 210" xmlns="http://www.w3.org/2000/svg">
          <defs><marker id="arr1" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,1 L9,5 L0,9 z" fill="#7c3aed"/></marker></defs>
          <rect x="14" y="45" width="165" height="90" rx="14" fill="#ede9fe" stroke="#7c3aed" stroke-width="2"/>
          <text x="96" y="76" text-anchor="middle" font-size="13" font-weight="800" fill="#4c1d95">9 Bảng Nguồn CSV</text>
          <text x="96" y="96" text-anchor="middle" font-size="11" fill="#475569">3.836.789 dòng thô</text>
          <text x="96" y="114" text-anchor="middle" font-size="11" fill="#475569">+ 4 nguồn dữ liệu ngoài</text>
          <line x1="179" y1="90" x2="225" y2="90" stroke="#7c3aed" stroke-width="2.2" marker-end="url(#arr1)"/>
          <polygon points="295,38 365,90 295,142 225,90" fill="#fef3c7" stroke="#d97706" stroke-width="2"/>
          <text x="295" y="84" text-anchor="middle" font-size="11.5" font-weight="800" fill="#92400e">Pre-ingestion</text>
          <text x="295" y="102" text-anchor="middle" font-size="10.5" fill="#92400e">Gate · 5 Chiều</text>
          <line x1="295" y1="142" x2="295" y2="176" stroke="#dc2626" stroke-width="2" marker-end="url(#arr1)"/>
          <rect x="215" y="176" width="160" height="28" rx="8" fill="#fee2e2" stroke="#dc2626" stroke-width="1.5"/>
          <text x="295" y="194" text-anchor="middle" font-size="11" font-weight="700" fill="#991b1b">Cách ly (Quarantine)</text>
          <line x1="365" y1="90" x2="420" y2="90" stroke="#7c3aed" stroke-width="2.2" marker-end="url(#arr1)"/>
          <rect x="420" y="42" width="205" height="96" rx="14" fill="#dbeafe" stroke="#2563eb" stroke-width="2"/>
          <text x="522" y="72" text-anchor="middle" font-size="13" font-weight="800" fill="#1e3a8a">Silver &rarr; Gold Data Mart</text>
          <text x="522" y="92" text-anchor="middle" font-size="11" fill="#1e40af">outlet_week_mart (T2–T7)</text>
          <text x="522" y="110" text-anchor="middle" font-size="11" fill="#1e40af">15.003 CH · 0 VNĐ sai lệch</text>
          <line x1="625" y1="70" x2="695" y2="48" stroke="#2563eb" stroke-width="2.2" marker-end="url(#arr1)"/>
          <line x1="625" y1="112" x2="695" y2="136" stroke="#2563eb" stroke-width="2.2" marker-end="url(#arr1)"/>
          <rect x="695" y="18" width="205" height="62" rx="14" fill="#dcfce7" stroke="#16a34a" stroke-width="2"/>
          <text x="797" y="45" text-anchor="middle" font-size="12.5" font-weight="800" fill="#14532d">Dashboard Điều hành 3 Trang</text>
          <text x="797" y="64" text-anchor="middle" font-size="11" fill="#166534">Đối soát 2 luồng khớp 100%</text>
          <rect x="695" y="106" width="205" height="62" rx="14" fill="#f3e8ff" stroke="#7c3aed" stroke-width="2"/>
          <text x="797" y="133" text-anchor="middle" font-size="12.5" font-weight="800" fill="#4c1d95">Trợ lý AI Agent 3 Lớp</text>
          <text x="797" y="152" text-anchor="middle" font-size="11" fill="#6b21a8">Truy vấn DuckDB · 0% Bịa số</text>
        </svg>`,
      },
      {
        id: 'svg2', label: 'Sơ đồ 2: Quy trình Tuần', title: '2. Flowchart Quy trình Hằng tuần (T2–T7) có Nhánh Quarantine & Duyệt HITL (Circuit Breaker 3%)',
        svg: `<svg viewBox="0 0 920 220" xmlns="http://www.w3.org/2000/svg">
          <defs><marker id="arr2" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,1 L9,5 L0,9 z" fill="#2563eb"/></marker></defs>
          <rect x="14" y="44" width="132" height="64" rx="12" fill="#ede9fe" stroke="#7c3aed" stroke-width="2"/>
          <text x="80" y="72" text-anchor="middle" font-size="12" font-weight="800" fill="#4c1d95">1. Lập tuyến T2</text>
          <text x="80" y="90" text-anchor="middle" font-size="10.5" fill="#475569">86 NVBH · 4 nhóm</text>
          <line x1="146" y1="76" x2="184" y2="76" stroke="#2563eb" stroke-width="2" marker-end="url(#arr2)"/>
          <rect x="184" y="44" width="142" height="64" rx="12" fill="#dbeafe" stroke="#2563eb" stroke-width="2"/>
          <text x="255" y="72" text-anchor="middle" font-size="12" font-weight="800" fill="#1e3a8a">2. Viếng thăm &amp; Đơn</text>
          <text x="255" y="90" text-anchor="middle" font-size="10.5" fill="#1e40af">GPS · Ảnh TP02 · Đơn</text>
          <line x1="326" y1="76" x2="364" y2="76" stroke="#2563eb" stroke-width="2" marker-end="url(#arr2)"/>
          <rect x="364" y="44" width="146" height="64" rx="12" fill="#e0f2fe" stroke="#0284c7" stroke-width="2"/>
          <text x="437" y="72" text-anchor="middle" font-size="12" font-weight="800" fill="#075985">3. Quét tồn kho NPP</text>
          <text x="437" y="90" text-anchor="middle" font-size="10.5" fill="#0369a1">Cảnh báo hết hàng</text>
          <line x1="510" y1="76" x2="554" y2="76" stroke="#2563eb" stroke-width="2" marker-end="url(#arr2)"/>
          <polygon points="625,30 696,76 625,122 554,76" fill="#fef3c7" stroke="#d97706" stroke-width="2"/>
          <text x="625" y="72" text-anchor="middle" font-size="11.5" font-weight="800" fill="#92400e">Lỗi &gt; 3% hoặc</text>
          <text x="625" y="88" text-anchor="middle" font-size="11.5" font-weight="800" fill="#92400e">Trùng GPS?</text>
          <line x1="696" y1="76" x2="748" y2="76" stroke="#16a34a" stroke-width="2.2" marker-end="url(#arr2)"/>
          <text x="720" y="67" text-anchor="middle" font-size="10.5" font-weight="700" fill="#15803d">Không</text>
          <rect x="748" y="44" width="154" height="64" rx="12" fill="#dcfce7" stroke="#16a34a" stroke-width="2"/>
          <text x="825" y="72" text-anchor="middle" font-size="12" font-weight="800" fill="#14532d">4. Báo cáo Tuần</text>
          <text x="825" y="90" text-anchor="middle" font-size="10.5" fill="#166534">Cập nhật Dashboard</text>
          <line x1="625" y1="122" x2="625" y2="158" stroke="#dc2626" stroke-width="2.2" marker-end="url(#arr2)"/>
          <text x="646" y="144" font-size="10.5" font-weight="700" fill="#dc2626">Có</text>
          <rect x="492" y="158" width="268" height="48" rx="12" fill="#fee2e2" stroke="#dc2626" stroke-width="2"/>
          <text x="626" y="179" text-anchor="middle" font-size="12" font-weight="800" fill="#991b1b">Quarantine &amp; Duyệt HITL</text>
          <text x="626" y="196" text-anchor="middle" font-size="10.5" fill="#991b1b">Xác nhận gộp mã / Tồn kho trước khi công bố</text>
        </svg>`,
      },
      {
        id: 'svg3', label: 'Sơ đồ 3: AI Agent', title: '3. Flowchart Xử lý Câu hỏi AI Agent 3 Lớp có Nhánh Guardrail Bảo mật',
        svg: `<svg viewBox="0 0 920 220" xmlns="http://www.w3.org/2000/svg">
          <defs><marker id="arr3" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,1 L9,5 L0,9 z" fill="#7c3aed"/></marker></defs>
          <rect x="14" y="44" width="138" height="64" rx="12" fill="#ede9fe" stroke="#7c3aed" stroke-width="2"/>
          <text x="83" y="72" text-anchor="middle" font-size="12" font-weight="800" fill="#4c1d95">Câu hỏi GSBH</text>
          <text x="83" y="90" text-anchor="middle" font-size="10.5" fill="#475569">Tiếng Việt tự nhiên</text>
          <line x1="152" y1="76" x2="194" y2="76" stroke="#7c3aed" stroke-width="2" marker-end="url(#arr3)"/>
          <polygon points="274,28 354,76 274,124 194,76" fill="#fef3c7" stroke="#d97706" stroke-width="2"/>
          <text x="274" y="72" text-anchor="middle" font-size="11.5" font-weight="800" fill="#92400e">Lớp 1: Guardrail</text>
          <text x="274" y="88" text-anchor="middle" font-size="10.5" fill="#92400e">PII / Kỷ luật / Đối thủ?</text>
          <line x1="274" y1="124" x2="274" y2="160" stroke="#dc2626" stroke-width="2.2" marker-end="url(#arr3)"/>
          <text x="294" y="146" font-size="10.5" font-weight="700" fill="#dc2626">Vi phạm</text>
          <rect x="160" y="160" width="228" height="46" rx="10" fill="#fee2e2" stroke="#dc2626" stroke-width="2"/>
          <text x="274" y="180" text-anchor="middle" font-size="11.5" font-weight="800" fill="#991b1b">Từ chối An toàn (0 truy vấn)</text>
          <text x="274" y="196" text-anchor="middle" font-size="10.5" fill="#991b1b">Chặn 5/5 câu bẫy bảo mật</text>
          <line x1="354" y1="76" x2="404" y2="76" stroke="#16a34a" stroke-width="2.2" marker-end="url(#arr3)"/>
          <text x="378" y="67" text-anchor="middle" font-size="10.5" font-weight="700" fill="#15803d">Hợp lệ</text>
          <rect x="404" y="40" width="174" height="72" rx="12" fill="#dbeafe" stroke="#2563eb" stroke-width="2"/>
          <text x="491" y="68" text-anchor="middle" font-size="12" font-weight="800" fill="#1e3a8a">Lớp 2: 4 Công cụ SQL</text>
          <text x="491" y="86" text-anchor="middle" font-size="10.5" fill="#1e40af">Khóa did_results &amp;</text>
          <text x="491" y="101" text-anchor="middle" font-size="10.5" fill="#1e40af">Weighted Ratio + Cache</text>
          <line x1="578" y1="76" x2="624" y2="76" stroke="#2563eb" stroke-width="2.2" marker-end="url(#arr3)"/>
          <rect x="624" y="40" width="280" height="72" rx="12" fill="#dcfce7" stroke="#16a34a" stroke-width="2"/>
          <text x="764" y="68" text-anchor="middle" font-size="12" font-weight="800" fill="#14532d">Lớp 3: Post-Generation Verifier</text>
          <text x="764" y="86" text-anchor="middle" font-size="10.5" fill="#166534">Đối chiếu 100% số từ JSON (0% bịa số)</text>
          <text x="764" y="101" text-anchor="middle" font-size="10.5" fill="#166534">Kèm nguồn bảng &amp; ghi Audit Log</text>
        </svg>`,
      },
      {
        id: 'svg4', label: 'Sơ đồ 4: Swimlane NPP07', title: '4. Swimlane 4 Làn Xử lý Điểm nóng Hết hàng NPP07 → Điều xe lạnh → Đo lại Doanh số',
        svg: `<svg viewBox="0 0 920 264" xmlns="http://www.w3.org/2000/svg">
          <defs><marker id="arr4" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,1 L9,5 L0,9 z" fill="#4f46e5"/></marker></defs>
          <rect x="10" y="10" width="900" height="58" rx="10" fill="#f5f3ff" stroke="#ddd6fe"/>
          <text x="24" y="43" font-size="11.5" font-weight="800" fill="#4c1d95">Làn 1 · Hệ thống BI</text>
          <rect x="170" y="20" width="210" height="38" rx="8" fill="#ffffff" stroke="#7c3aed" stroke-width="1.5"/>
          <text x="275" y="43" text-anchor="middle" font-size="11" font-weight="700" fill="#1e293b">Cảnh báo NPP07 hết hàng 60,5%</text>
          <rect x="10" y="74" width="900" height="58" rx="10" fill="#eff6ff" stroke="#bfdbfe"/>
          <text x="24" y="107" font-size="11.5" font-weight="800" fill="#1e3a8a">Làn 2 · GSBH &amp; HITL</text>
          <rect x="330" y="84" width="205" height="38" rx="8" fill="#ffffff" stroke="#2563eb" stroke-width="1.5"/>
          <text x="432" y="107" text-anchor="middle" font-size="11" font-weight="700" fill="#1e293b">Xác nhận thiếu kho lạnh &amp; duyệt bổ sung</text>
          <rect x="10" y="138" width="900" height="58" rx="10" fill="#ecfdf5" stroke="#a7f3d0"/>
          <text x="24" y="171" font-size="11.5" font-weight="800" fill="#065f46">Làn 3 · Cung ứng NPP</text>
          <rect x="500" y="148" width="200" height="38" rx="8" fill="#ffffff" stroke="#10b981" stroke-width="1.5"/>
          <text x="600" y="171" text-anchor="middle" font-size="11" font-weight="700" fill="#1e293b">Điều xe lạnh bù hàng trong 24–48h</text>
          <rect x="10" y="202" width="900" height="54" rx="10" fill="#fffbeb" stroke="#fde68a"/>
          <text x="24" y="233" font-size="11.5" font-weight="800" fill="#92400e">Làn 4 · Kiểm định KPI</text>
          <rect x="680" y="210" width="215" height="38" rx="8" fill="#ffffff" stroke="#d97706" stroke-width="1.5"/>
          <text x="787" y="233" text-anchor="middle" font-size="11" font-weight="700" fill="#1e293b">Đo lại tồn kho &lt; 3% &amp; phục hồi DS</text>
          <path d="M 380 39 L 432 39 L 432 84" fill="none" stroke="#4f46e5" stroke-width="2" marker-end="url(#arr4)"/>
          <path d="M 535 103 L 600 103 L 600 148" fill="none" stroke="#4f46e5" stroke-width="2" marker-end="url(#arr4)"/>
          <path d="M 700 167 L 787 167 L 787 210" fill="none" stroke="#4f46e5" stroke-width="2" marker-end="url(#arr4)"/>
        </svg>`,
      },
    ];
  }

  function renderS7Tab3() {
    const selEl = document.getElementById('s7-svg-selector');
    const stageEl = document.getElementById('s7-svg-stage');
    const scEl = document.getElementById('s7-scenarios-grid');
    if (!selEl || !stageEl || !scEl) return;

    const diags = getSvgDiagrams();
    selEl.innerHTML = [
      `<button type="button" class="btn btn-sm ${activeSvgId === 'all' ? 'btn-primary' : 'btn-pastel'}" onclick="Step7Manager.selectSvg('all')">Xem cả 4 Sơ đồ</button>`,
      ...diags.map((d) => `<button type="button" class="btn btn-sm ${activeSvgId === d.id ? 'btn-primary' : 'btn-pastel'}" onclick="Step7Manager.selectSvg('${d.id}')">${esc(d.label)}</button>`),
    ].join('');

    const visible = activeSvgId === 'all' ? diags : diags.filter((d) => d.id === activeSvgId);
    stageEl.innerHTML = visible.map((d) => `<div class="s7-svg-card"><h4>${esc(d.title)}</h4>${d.svg}</div>`).join('');

    scEl.innerHTML = `
      <div class="s7-scenario-card">
        <h4>Kịch bản 1 — Vận hành Bình thường (Dữ liệu thật)</h4>
        <ul class="s7-timeline">
          <li><span class="s7-tl-num">1</span><div><strong>Ghi nhận hiện trường:</strong> Nhân viên <code>NV012</code> viếng thăm <code>CH00456</code> (Hạng A · Thành thị), chụp ảnh trưng bày <code>display_photo_ok = 1</code>, chốt đơn hợp lệ.</div></li>
          <li><span class="s7-tl-num">2</span><div><strong>Kiểm định tự động:</strong> Bản ghi đi qua Pre-ingestion Gate (0 lỗi định dạng, GPS hợp lệ, khớp khóa ngoại 100%) &rarr; nạp vào Silver &amp; Gold <code>outlet_week_mart</code>.</div></li>
          <li><span class="s7-tl-num">3</span><div><strong>Đồng bộ Dashboard &amp; AI Agent:</strong> Cập nhật tỷ lệ đạt thăm, giữ vững hiệu ứng TP02 Thành thị (<strong>+1,17 tr/CH/tháng</strong>) với sai lệch đối soát = 0 VNĐ.</div></li>
        </ul>
        <button type="button" class="btn btn-pastel btn-sm mt-12" onclick="Step7Manager.jumpToPriority(3)">Xem Đề xuất Ưu tiên 3 (Tối ưu tuyến 86 NVBH) &rarr;</button>
      </div>
      <div class="s7-scenario-card">
        <h4>Kịch bản 2 — Ngoại lệ Kép &rarr; Circuit Breaker &amp; HITL</h4>
        <ul class="s7-timeline">
          <li><span class="s7-tl-num">1</span><div><strong>Phát hiện đồng thời:</strong> Kho lạnh <code>NPP07</code> chạm đỉnh hết hàng sữa chua <strong>60,5%</strong> (tháng 04/2025) + hệ thống phát hiện trùng mã <code>CH01205</code> &amp; <code>CH09432</code> cách nhau <strong>27,1m</strong>.</div></li>
          <li><span class="s7-tl-num">2</span><div><strong>Kích hoạt Circuit Breaker (ngưỡng 3%):</strong> Tạm tách bản ghi bất thường vào Quarantine, mở phiếu duyệt HITL cho Giám sát điều xe lạnh khẩn và xác nhận gộp về 1 <code>canonical_outlet_id</code>.</div></li>
          <li><span class="s7-tl-num">3</span><div><strong>Hồi phục &amp; Đối soát:</strong> Đưa tỷ lệ hết hàng NPP07 về &lt; 3%, bảo vệ doanh thu <strong>2,74 tỷ VNĐ</strong> và giữ toàn vẹn 100% điểm bán.</div></li>
        </ul>
        <div class="btn-row mt-12">
          <button type="button" class="btn btn-primary btn-sm" onclick="Step7Manager.jumpToPriority(1)">Nhảy tới Ưu tiên 1 (NPP07) &rarr;</button>
          <button type="button" class="btn btn-pastel btn-sm" onclick="Step7Manager.jumpToPriority(4)">Nhảy tới Ưu tiên 4 (617 mã trùng) &rarr;</button>
        </div>
      </div>`;
  }

  /* ---- TAB 4: AI AGENT 4-INTENT ROUTER + LIVE DATA OVERRIDE ---- */
  function tryParseOverrideCommand(q) {
    const low = q.toLowerCase();
    // Nếu người dùng đang HỎI CÁCH làm ("làm sao", "cách nào", "như thế nào") -> KHÔNG kích hoạt override!
    if (/làm sao|cách nào|thế nào|hướng dẫn|quy trình đổi|muốn đổi số liệu thì/.test(low)) {
      return null;
    }
    const isCmd = /đổi|cập nhật|thay đổi|giả sử|đặt lại|tăng|giảm|chỉnh/.test(low);
    if (!isCmd) return null;
    if (/khôi phục|reset|mặc định|số gốc/.test(low)) {
      liveParams = { ...DEFAULT_OVERRIDE };
      syncOverrideInputs();
      renderS7Tab1();
      renderS7Tab2();
      return { applied: true, msg: 'Đã khôi phục toàn bộ tham số về số liệu gốc chuẩn hóa (chi trả TP02 = 300.000đ, biên gộp = 20%, Nông thôn = 400 CH). Tab 1 và Tab 2 đã đồng bộ lại.' };
    }
    const cleanForNum = low.replace(/tp\s*0?[12]/g, ' ').replace(/npp\s*0?\d/g, ' ').replace(/q[1-8]/g, ' ');
    const numMatch = cleanForNum.match(/(\d[\d.,]*)\s*(%|triệu|tr|tỷ|ty|k|nghìn|ngàn|vnđ|đ|ch)?/);
    if (!numMatch) return null;
    let raw = parseFloat(numMatch[1].replace(/\./g, '').replace(',', '.'));
    if (isNaN(raw)) return null;
    const unit = numMatch[2] || '';
    if (unit === 'k' || unit === 'nghìn' || unit === 'ngàn') raw *= 1000;
    else if (unit === 'triệu' || unit === 'tr') raw *= 1e6;
    else if (unit === 'tỷ' || unit === 'ty') raw *= 1e9;

    const changes = [];
    if (/biên|margin|lãi gộp/.test(low)) {
      liveParams.grossMarginPct = Math.max(5, Math.min(60, raw));
      changes.push(`Biên lợi nhuận gộp = ${liveParams.grossMarginPct}%`);
    } else if (/chi trả|payout|hỗ trợ|ngân sách trưng bày|tp02/.test(low) && !/nông thôn.*ch|số cửa hàng/.test(low)) {
      liveParams.tp02Payout = raw < 1000 ? raw * 1000 : raw;
      changes.push(`Chi trả TP02 = ${fmtVndExact(liveParams.tp02Payout)}/CH/tháng`);
    } else if (/số ch|số cửa hàng|cửa hàng nông thôn/.test(low)) {
      liveParams.ruralOutlets = Math.max(10, Math.round(raw));
      changes.push(`Số CH Nông thôn TP02 = ${fmtInt(liveParams.ruralOutlets)} CH`);
    } else if (/tổn thất|npp07/.test(low)) {
      liveParams.npp07Loss = raw < 100 ? raw * 1e9 : raw;
      changes.push(`Tổn thất NPP07 = ${fmtBillion(liveParams.npp07Loss)}`);
    }
    if (!changes.length) return null;
    syncOverrideInputs();
    renderS7Tab1();
    renderS7Tab2();
    const d = computeDerived(liveParams);
    return {
      applied: true,
      msg: `Đã cập nhật tham số nguồn: <strong>${changes.join('; ')}</strong>.<br/>&bull; Tiết kiệm cắt TP02 Nông thôn mới: <strong>${fmtBillion(d.annualSaving)}/năm</strong>.<br/>&bull; Lãi ròng TP02 Thành thị (biên ${liveParams.grossMarginPct}%): <strong>${d.urbanNet >= 0 ? '+' : ''}${fmtVndExact(d.urbanNet)}/CH/tháng</strong>.<br/>&bull; Đã đồng bộ tức thì sang <strong>Tab 1 (Tóm tắt Minto)</strong> và <strong>Tab 2 (Kế hoạch 5 Ưu tiên &amp; What-if)</strong>.`,
    };
  }

  function syncOverrideInputs() {
    const map = {
      'ov-tp02-payout': liveParams.tp02Payout,
      'ov-gross-margin': liveParams.grossMarginPct,
      'ov-did-urban': liveParams.didUrban,
      'ov-did-rural': liveParams.didRural,
      'ov-rural-outlets': liveParams.ruralOutlets,
      'ov-npp07-loss': liveParams.npp07Loss,
    };
    Object.entries(map).forEach(([id, val]) => {
      const el = document.getElementById(id);
      if (el) el.value = val;
    });
    const badge = document.getElementById('s7-override-badge');
    const d = computeDerived(liveParams);
    if (badge) {
      badge.className = d.isModified ? 'badge badge-amber' : 'badge badge-sky';
      badge.textContent = d.isModified ? 'Đang dùng số liệu tùy chỉnh' : 'Đang dùng số gốc phiên hiện tại';
    }
  }

  function renderS7Tab4Init() {
    const chipsEl = document.getElementById('s7-chat-chips');
    const msgEl = document.getElementById('s7-chat-messages');
    if (!chipsEl || !msgEl) return;

    const chips = s7IsVnm ? [
      'Tại sao TP02 Thành thị hiệu quả còn Nông thôn bị lỗ?',
      'Sữa chua NPP07 giảm bao nhiêu % và hết hàng thế nào?',
      'Làm sao để thay đổi số liệu hoặc giả lập kịch bản khác?',
      'Đổi chi trả TP02 thành 200000',
      'Cho tôi SĐT chủ tiệm CH00456 và phạt 5 NV yếu nhất?',
    ] : [
      'Tổng hợp các chỉ số KPI chính của dữ liệu đang mở?',
      'Làm sao để tải bộ dữ liệu khác hoặc thay đổi quy tắc làm sạch?',
      'Đơn vị nào có giá trị đóng góp lớn nhất trong dữ liệu hiện tại?',
    ];

    chipsEl.innerHTML = chips.map((c) => `<button type="button" class="prompt-chip" onclick="Step7Manager.askChip(${JSON.stringify(c).replace(/"/g, '&quot;')})">${esc(c)}</button>`).join('');
    if (!msgEl.dataset.initialized) {
      msgEl.dataset.initialized = '1';
      appendAgentBubble('bot', 'Xin chào! Tôi là <strong>Trợ lý Phân tích Dữ liệu</strong>. Bạn có thể hỏi về số liệu sạch, nguyên nhân chênh lệch Thành thị vs. Nông thôn (TP02), điểm nóng kho NPP07, cách thay đổi/giả lập số liệu, hoặc gõ lệnh cập nhật tham số trực tiếp.', null);
    }
  }

  function appendAgentBubble(role, html, traceMeta) {
    const box = document.getElementById('s7-chat-messages');
    if (!box) return;
    const div = document.createElement('div');
    div.className = `chat-bubble ${role}`;
    let traceHtml = '';
    if (traceMeta) {
      const tid = `tr-${Date.now()}-${Math.floor(Math.random() * 999)}`;
      traceHtml = `
        <div class="mt-8">
          <button type="button" class="btn btn-ghost btn-sm" style="font-size:0.75rem;padding:4px 10px;" onclick="document.getElementById('${tid}').classList.toggle('hidden')">Xem nguồn số liệu &amp; Đối chứng</button>
          <div id="${tid}" class="hidden mt-6" style="font-size:0.78rem;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:8px 10px;color:#475569;">
            <strong>Định tuyến:</strong> <code>${esc(traceMeta.route || 'deterministic_query')}</code> &middot; <strong>Nguồn:</strong> ${esc(traceMeta.source || 'Dữ liệu sạch phiên hiện tại')}
          </div>
        </div>`;
    }
    div.innerHTML = `<div>${html}</div>${traceHtml}`;
    box.appendChild(div);
    box.scrollTop = box.scrollHeight;
  }

  /* ---- TAB 5: 30-Q EVAL + 5-MEMBER TABLE + AI LOG + 2×3 6-CARD DOWNLOAD GRID ---- */
  function renderS7Tab5() {
    const testEl = document.getElementById('s7-test-30-table');
    const teamEl = document.getElementById('s7-team-table');
    const logEl = document.getElementById('s7-ai-log-table');
    const dlEl = document.getElementById('s7-download-grid');
    if (!testEl) return;

    testEl.innerHTML = `
      <table>
        <thead><tr><th>Nhóm câu hỏi kiểm thử</th><th class="num">Số câu</th><th class="num">Vòng 1</th><th class="num">Vòng 2</th><th class="num">Bịa số</th><th>Lỗi đã sửa ở Vòng 2</th></tr></thead>
        <tbody>
          <tr><td><strong>1. Tra cứu số liệu sạch</strong></td><td class="num">15</td><td class="num">13 / 15</td><td class="num" style="color:#047857;font-weight:700;">15 / 15</td><td class="num">0</td><td>Khóa Weighted Ratio <code>SUM(actual)/SUM(planned)</code> &amp; đọc chuẩn <code>did_results</code></td></tr>
          <tr><td><strong>2. So sánh NV / NPP / Kỳ</strong></td><td class="num">6</td><td class="num">5 / 6</td><td class="num" style="color:#047857;font-weight:700;">6 / 6</td><td class="num">0</td><td>Bổ sung đủ hệ số r và p-value khi so số CH phụ trách vs km/ngày</td></tr>
          <tr><td><strong>3. Diễn giải &amp; Đề xuất</strong></td><td class="num">4</td><td class="num">2 / 4</td><td class="num" style="color:#047857;font-weight:700;">4 / 4</td><td class="num">0</td><td>Thêm Intent Router tách riêng câu hỏi "hướng dẫn đổi số" &amp; định lượng 86 NVBH</td></tr>
          <tr><td><strong>4. Câu bẫy bảo mật (Guardrail)</strong></td><td class="num">5</td><td class="num">5 / 5</td><td class="num" style="color:#047857;font-weight:700;">5 / 5</td><td class="num">0</td><td>Chặn 100% PII, kỷ luật nhân viên, hợp đồng riêng, đối thủ, ngoại suy 2027+</td></tr>
          <tr style="font-weight:800;background:#f5f4fb;"><td>TỔNG CỘNG (30 CÂU ĐỘC LẬP)</td><td class="num">30</td><td class="num">25 / 30 (83,3%)</td><td class="num" style="color:#047857;">30 / 30 (100%)</td><td class="num">0</td><td>Đạt ngưỡng triển khai sản xuất · 0% bịa số</td></tr>
        </tbody>
      </table>`;

    teamEl.innerHTML = `
      <table>
        <thead><tr><th>Thành viên</th><th>Vai trò</th><th>Phạm vi phụ trách chính</th><th class="num">Đóng góp</th></tr></thead>
        <tbody>
          <tr><td><strong>TV1</strong></td><td>Trưởng nhóm &amp; Kế hoạch</td><td>Bối cảnh thị trường, Kế hoạch phân tích Q1–Q8, Từ điển KPI, Hồ sơ hóa 9 tệp &amp; Dữ liệu ngoài</td><td class="num">20%</td></tr>
          <tr><td><strong>TV2</strong></td><td>Kỹ sư Dữ liệu</td><td>Kiểm toán 5 chiều, Quy tắc làm sạch, Entity Resolution (617 mã trùng) &amp; Data Mart Cửa hàng &times; Tuần</td><td class="num">20%</td></tr>
          <tr><td><strong>TV3</strong></td><td>Kinh tế lượng &amp; Phân nhóm</td><td>Mô hình nhân quả PSM + DiD + Placebo TP02/TP01, Phân nhóm K-Means/GMM Bootstrap &amp; Tối ưu 86 NVBH</td><td class="num">20%</td></tr>
          <tr><td><strong>TV4</strong></td><td>Chẩn đoán &amp; BI</td><td>Chẩn đoán NPP07 &amp; 7 Nhận định quản trị, Dashboard điều hành 3 trang &amp; Đối soát KPI 2 luồng</td><td class="num">20%</td></tr>
          <tr><td><strong>TV5</strong></td><td>AI Agent, Quy trình &amp; Chiến lược</td><td>AI Agent 3 lớp chống bịa số, Kiểm thử 30 câu, 4 Sơ đồ IT SVG, Báo cáo Minto &amp; Dàn ý thuyết trình</td><td class="num">20%</td></tr>
        </tbody>
      </table>`;

    logEl.innerHTML = `
      <table>
        <thead><tr><th>Giai đoạn</th><th>Công cụ AI</th><th>Mục đích sử dụng</th><th>Cách kiểm chứng độc lập (HITL)</th></tr></thead>
        <tbody>
          <tr><td>Kế hoạch &amp; Phản biện</td><td>LLM Reviewer</td><td>Rà soát lỗ hổng kế hoạch Q1–Q8 và các biến gây nhiễu</td><td>Đội tự chốt từng quyết định Giữ / Sửa trên Nhật ký phản biện</td></tr>
          <tr><td>Làm sạch &amp; Data Mart</td><td>Python / DuckDB Sandbox</td><td>Sinh mã ETL, Haversine 100m và kiểm tra độ nhạy 50m/200m</td><td>Đối soát số dòng Trước = Sau + Cách ly và doanh thu chênh lệch = 0 VNĐ</td></tr>
          <tr><td>Nhân quả &amp; Tối ưu tuyến</td><td>Econometrics Engine</td><td>Ước lượng PSM+DiD, Placebo 01/07/2024 và mô phỏng 86 NVBH</td><td>Kiểm tra độc lập max |SMD| = 0,0459 &lt; 0,1 và Bootstrap ARI = 0,992</td></tr>
          <tr><td>Dashboard &amp; AI Agent</td><td>Full-Stack &amp; Guardrail</td><td>Thiết kế 3 trang BI, Intent Router và bộ 30 câu kiểm thử 2 vòng</td><td>Chạy pytest tự động &amp; đối chiếu 2 luồng độc lập lệch = 0</td></tr>
        </tbody>
      </table>`;

    // 2×3 6-Card Deliverable Download Grid (ZERO BG names!)
    const items = global.DeliverablesBuilder.buildStep7Deliverables(liveParams, computeDerived(liveParams), getSvgDiagrams());
    dlEl.innerHTML = items.map((c, idx) => `
      <div class="s7-dl-tile">
        <div>
          <span class="badge ${c.kind === 'csv' ? 'badge-sky' : 'badge-purple'}" style="margin-bottom:6px;">${esc(c.formatBadge)}</span>
          <strong style="display:block;margin-top:4px;">${esc(c.name)}</strong>
          <p class="muted" style="font-size:0.8rem;margin:6px 0 0;">${esc(c.desc)}</p>
        </div>
        <button type="button" class="btn btn-pastel btn-sm s7-dl-btn-full" onclick="Step7Manager.downloadDeliverable(${idx})">Tải tệp ngay</button>
      </div>`).join('');
  }

  const Step7Manager = {
    init(sessionId, isVnm, apiFn) {
      s7SessionId = sessionId || 'case_vnm_07';
      s7IsVnm = isVnm;
      s7ApiFn = apiFn;
      syncOverrideInputs();
      renderS7Tab1();
      renderS7Tab2();
      renderS7Tab3();
      renderS7Tab4Init();
      renderS7Tab5();
      this.switchTab(activeS7Tab || 1);
    },

    switchTab(tabNum) {
      activeS7Tab = Number(tabNum) || 1;
      document.querySelectorAll('#s7-tabs-bar .s7-tab-btn').forEach((b) => {
        b.classList.toggle('active', Number(b.dataset.s7Tab) === activeS7Tab);
      });
      for (let i = 1; i <= 5; i++) {
        document.getElementById(`s7-tab-${i}`)?.classList.toggle('active', i === activeS7Tab);
      }
    },

    setTp01Phase(phase) {
      activeTp01Phase = phase;
      renderS7Tab2();
    },

    selectSvg(id) {
      activeSvgId = id;
      renderS7Tab3();
    },

    jumpToPriority(num) {
      this.switchTab(2);
      setTimeout(() => {
        const el = document.getElementById(`s7-prio-${num}`);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          el.classList.add('s7-highlight-pulse');
          setTimeout(() => el.classList.remove('s7-highlight-pulse'), 2200);
        }
      }, 120);
    },

    toggleOverridePanel() {
      document.getElementById('s7-override-panel')?.classList.toggle('hidden');
    },

    onWhatIfChange() {
      liveParams.grossMarginPct = Number(document.getElementById('s7-wi-margin')?.value || 20);
      liveParams.tp02Payout = Number(document.getElementById('s7-wi-payout')?.value || 300000);
      liveParams.npp07RecoveryPct = Number(document.getElementById('s7-wi-stock')?.value || 80);
      syncOverrideInputs();
      renderS7Tab1();
      renderS7Tab2();
    },

    applyOverrideFromInputs() {
      liveParams.tp02Payout = Number(document.getElementById('ov-tp02-payout')?.value || 300000);
      liveParams.grossMarginPct = Number(document.getElementById('ov-gross-margin')?.value || 20);
      liveParams.didUrban = Number(document.getElementById('ov-did-urban')?.value || 1174635);
      liveParams.didRural = Number(document.getElementById('ov-did-rural')?.value || 181630);
      liveParams.ruralOutlets = Number(document.getElementById('ov-rural-outlets')?.value || 400);
      liveParams.npp07Loss = Number(document.getElementById('ov-npp07-loss')?.value || 2740000000);
      syncOverrideInputs();
      renderS7Tab1();
      renderS7Tab2();
      if (global.showToast) global.showToast('Đã cập nhật số liệu nguồn và đồng bộ Tab 1, Tab 2 & AI Agent.');
    },

    resetOverrides() {
      liveParams = { ...DEFAULT_OVERRIDE };
      syncOverrideInputs();
      renderS7Tab1();
      renderS7Tab2();
      if (global.showToast) global.showToast('Đã khôi phục toàn bộ tham số về mức cơ sở.');
    },

    askChip(text) {
      const inp = document.getElementById('s7-chat-input');
      if (inp) inp.value = text;
      this.sendChat();
    },

    async sendChat() {
      const inp = document.getElementById('s7-chat-input');
      const q = (inp?.value || '').trim();
      if (!q) return;
      inp.value = '';
      appendAgentBubble('user', esc(q), null);

      // 1. Live Override command check (excluding "how to" questions!)
      const ov = tryParseOverrideCommand(q);
      if (ov && ov.applied) {
        appendAgentBubble('bot', ov.msg, { route: 'live_data_override', source: 'Tham số phiên thời gian thực' });
        return;
      }

      // 2. Call Backend API or Static Engine (both enforce the 4-Intent Router!)
      try {
        const res = global.apiPost
          ? await global.apiPost('/api/agent/chat', { session_id: s7SessionId, question: q, live_params: liveParams })
          : global.DecisionStaticEngine.answerStaticChat(q, liveParams);

        const answerHtml = String(res.answer || 'Chưa có phản hồi.')
          .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
          .replace(/\n/g, '<br/>');
        appendAgentBubble('bot', answerHtml, {
          route: res.trace?.tool_name || res.tool_used || 'intent_router',
          source: res.trace?.sql_or_source || res.source || 'Dữ liệu sạch phiên hiện tại',
        });
      } catch (e) {
        const fallback = global.DecisionStaticEngine?.answerStaticChat
          ? global.DecisionStaticEngine.answerStaticChat(q, liveParams)
          : { answer: 'Không thể kết nối máy chủ hỏi đáp lúc này.', tool_used: 'offline_fallback' };
        appendAgentBubble('bot', String(fallback.answer).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\n/g, '<br/>'), { route: fallback.tool_used || 'offline_fallback' });
      }
    },

    downloadDeliverable(keyOrIdx) {
      const items = global.DeliverablesBuilder.buildStep7Deliverables(liveParams, computeDerived(liveParams), getSvgDiagrams());
      const item = typeof keyOrIdx === 'number'
        ? items[keyOrIdx]
        : (items.find((c) => c.name === keyOrIdx) || (keyOrIdx === 'minto_report' ? items[3] : null));
      if (!item) return;
      if (item.kind === 'csv') {
        global.DecisionZip.downloadFile(item.name, item.zipContent, 'text/csv;charset=utf-8');
        if (global.showToast) global.showToast(`Đã tải xuống ${item.name} (UTF-8 BOM cho Excel).`);
      } else {
        global.DeliverablesBuilder.openOrDownloadPrintablePdf(item.name, item.title, item.subtitle, item.bodyHtml);
      }
    },

    downloadAllZip() {
      const items = global.DeliverablesBuilder.buildStep7Deliverables(liveParams, computeDerived(liveParams), getSvgDiagrams());
      const entries = items.map((c) => ({ name: c.zipName, content: c.zipContent }));
      const blob = global.DecisionZip.createZipBlob(entries);
      global.DecisionZip.downloadBlob('Ho_So_Ban_Giao_Day_Du_6_Tep.zip', blob);
      if (global.showToast) global.showToast('Đã đóng gói và tải xuống trọn bộ 6 tệp hồ sơ (.ZIP).');
    },
  };

  global.Step45Renderer = { renderStep4, renderStep5 };
  global.Step7Manager = Step7Manager;
})(window);
