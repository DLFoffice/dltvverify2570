/* สร้างเอกสาร PDF (A4) ด้วย html2pdf: ประกอบหน้าทีละหน้า แล้วแปลงเป็น PDF */
(function () {
  const { esc, n, sum, fmtPhone, thDate, thDateTime, GRADES, GRADE_FULL, STAGE, stageOf, daysBetween, shortage, finalAlloc, books } = window.U;
  const dmy = v => thDate(v, { day: 'numeric', month: 'short', year: '2-digit' });
  let SUBTITLE = 'สมุดใบงาน ระดับประถมศึกษาปีที่ 1–6 ภาคเรียนที่ 1 ปีการศึกษา 2570';
  const COLORS = {
    ontime: 'background:#e4f5ea;color:#157f3b', late: 'background:#fdf0dc;color:#b45309',
    pending: 'background:#eef1f5;color:#475569', overdue: 'background:#fde8e6;color:#b42318',
    review: 'background:#efeafe;color:#5b3fc4', ready: 'background:#e0f5f7;color:#0b7d8c'
  };
  const pill = (st, short) => `<span class="pdf-status" style="${COLORS[STAGE[st].cls]}">${short ? STAGE[st].short : STAGE[st].label}</span>`;
  const setTerm = t => { if (t) SUBTITLE = 'สมุดใบงาน ระดับประถมศึกษาปีที่ 1–6 ' + t; };
  const ADD_ST = { pending: 'รอพิจารณา', approved: 'อนุมัติ', rejected: 'ไม่อนุมัติ', draft: 'ยังไม่ส่ง' };

  function bigHead(title, sub) {
    return `<div class="pdf-head">
      <img class="l1" src="assets/logo-dlf.png" alt=""><img class="l2" src="assets/logo-dltv.png" alt="">
      <div class="t"><b>${esc(title)}</b><span>${esc(sub)}</span></div></div>`;
  }
  const miniHead = (l, r) => `<div class="pdf-mini"><span>${esc(l)}</span><span>${esc(r)}</span></div>`;

  /** จัดหน้า: เติมแถวตารางลงหน้าจนเต็ม แล้วขึ้นหน้าใหม่ (หัวตารางซ้ำทุกหน้า) */
  function paginate(spec) {
    const stage = document.getElementById('pdf-stage');
    stage.innerHTML = '';
    const pages = [];
    const newPage = (head, withTable) => {
      const p = document.createElement('div');
      p.className = 'pdf-page' + (spec.landscape ? ' landscape' : '');
      p.innerHTML = `<div class="pdf-content">${head}${withTable ? `<table class="pdf-t pdf-main" style="table-layout:fixed">${spec.colgroup || ''}<thead>${spec.thead}</thead><tbody></tbody></table>` : ''}</div>
        <div class="pdf-foot"><span>${esc(spec.footLeft || '')}</span><span class="pg"></span></div>`;
      stage.appendChild(p);
      pages.push(p);
      return p;
    };
    const over = p => { const c = p.querySelector('.pdf-content'); return c.scrollHeight > c.clientHeight + 1; };

    let p = newPage(spec.first, true);
    spec.rows.forEach(row => {
      let tb = p.querySelector('.pdf-main tbody');
      tb.insertAdjacentHTML('beforeend', row);
      if (over(p) && tb.rows.length > 1) {
        tb.lastElementChild.remove();
        p = newPage(spec.next, true);
        p.querySelector('.pdf-main tbody').insertAdjacentHTML('beforeend', row);
      }
    });
    if (spec.tail) {
      const box = document.createElement('div');
      box.innerHTML = spec.tail;
      p.querySelector('.pdf-content').appendChild(box);
      if (over(p)) {
        box.remove();
        p = newPage(spec.next, false);
        p.querySelector('.pdf-content').appendChild(box);
      }
    }
    pages.forEach((pg, i) => { pg.querySelector('.pg').textContent = `หน้า ${i + 1} / ${pages.length}`; });
    return pages;
  }

  async function waitAssets() {
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    const imgs = [...document.querySelectorAll('#pdf-stage img')];
    await Promise.all(imgs.map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; })));
  }

  /** ลิงก์ในหน้า PDF: องค์ประกอบที่มี data-href จะกลายเป็นลิงก์กดได้ */
  function addLinks(pdf, page, pageNo, landscape) {
    const els = page.querySelectorAll('[data-href]');
    if (!els.length) return;
    const pr = page.getBoundingClientRect();
    const k = (landscape ? 297 : 210) / pr.width;
    pdf.setPage(pageNo);
    els.forEach(el => {
      const r = el.getBoundingClientRect();
      pdf.link((r.left - pr.left) * k, (r.top - pr.top) * k, r.width * k, r.height * k, { url: el.dataset.href });
    });
  }

  /**
   * สร้าง PDF จากเอกสารหลายชุด (เช่น ใบตรวจรับหลายหน่วย) รวมเป็นไฟล์เดียว
   * ประกอบและแปลงทีละชุด เพื่อไม่ให้หน่วยความจำของเบราว์เซอร์เต็ม
   */
  async function renderMany(specs, filename, opts) {
    if (!window.html2pdf) throw new Error('ไลบรารีสร้าง PDF ยังโหลดไม่เสร็จ ลองใหม่อีกครั้ง');
    opts = opts || {};
    const landscape = !!specs[0].landscape;
    const opt = {
      margin: 0, filename, enableLinks: false,
      image: { type: 'jpeg', quality: opts.quality || 0.94 },
      html2canvas: { scale: opts.scale || 2, useCORS: true, backgroundColor: '#ffffff', logging: false },
      jsPDF: { unit: 'mm', format: 'a4', orientation: landscape ? 'landscape' : 'portrait', compress: true }
    };
    let w = null, pageNo = 0;
    try {
      for (let si = 0; si < specs.length; si++) {
        const pages = paginate(specs[si]);
        await waitAssets();
        pages.forEach(pg => {
          w = !w ? window.html2pdf().set(opt).from(pg).toPdf()
            : w.get('pdf').then(pdf => { pdf.addPage(); }).from(pg).toContainer().toCanvas().toPdf();
          const no = ++pageNo;
          w = w.get('pdf').then(pdf => addLinks(pdf, pg, no, landscape));
        });
        await w;
        if (opts.onProgress) opts.onProgress(si + 1, specs.length, pageNo);
      }
      await w.save();
    } finally {
      document.getElementById('pdf-stage').innerHTML = '';
    }
    return pageNo;
  }
  const render = (spec, filename, opts) => renderMany([spec], filename, opts);
  const areaUrl = id => location.href.split('#')[0] + '#/area/' + encodeURIComponent(id);

  const printedAt = () => 'พิมพ์จากระบบเมื่อ ' + thDateTime(new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 19));
  const safeName = s => String(s).replace(/[^฀-๿a-zA-Z0-9 ._-]+/g, '').replace(/\s+/g, '_');

  /* ---------------- ใบตรวจรับรายหน่วย ---------------- */

  const dots = '.......................................................';
  const gradeCols = w => GRADES.map(() => `<col style="width:${w}mm">`).join('');

  /** ตารางสรุปรายชั้น (จัดสรรเดิม / แจ้งเพิ่มที่อนุมัติ / รวม) */
  function gradeSummary(area, bps) {
    const base = area.s, add = area.approved_s || [0, 0, 0, 0, 0, 0], fin = finalAlloc(area);
    const row = (label, arr, bold) => `<tr class="${bold ? 'tot' : ''}"><td>${label}</td>${arr.map(v => `<td class="n">${n(v)}</td>`).join('')}<td class="n"><b>${n(sum(arr))}</b></td></tr>`;
    return `<table class="pdf-t pdf-grade" style="table-layout:fixed"><colgroup><col style="width:52mm">${gradeCols(15)}<col></colgroup>
      <thead><tr><th>รายการ (ชุด = นักเรียน 1 คน)</th>${GRADES.map(g => `<th>${g}</th>`).join('')}<th>รวม</th></tr></thead><tbody>
      ${row('ยอดจัดสรรเดิม (ชุด)', base)}
      ${sum(add) ? row('โรงเรียนแจ้งเพิ่มที่อนุมัติ (ชุด)', add) : ''}
      ${row('ยอดจัดสรรรวม (ชุด)', fin, true)}
      ${row('จำนวนเล่ม', books(fin, bps))}
      </tbody></table>`;
  }

  /* ---------------- แบบยืนยันรายชื่อโรงเรียน ---------------- */
  function verifySpec(d) {
    const { area, schools, additions, verification: v, today, settings } = d;
    setTerm(settings.term);
    const st = stageOf(area, today, settings);
    const first = bigHead('แบบยืนยันรายชื่อโรงเรียนที่ได้รับจัดสรรสมุดใบงาน DLTV', SUBTITLE) + `
      <div class="pdf-info">
        <div class="full"><span>เขตพื้นที่การศึกษา:</span> <b class="lnk" data-href="${esc(areaUrl(area.area_id))}">${esc(area.name)}</b> <span>(รหัส ${esc(area.area_id)})</span></div>
        <div class="full"><span>ที่อยู่:</span> ${esc(area.address || '–')}${area.phone ? ` &nbsp; <span style="white-space:nowrap"><span>โทร.</span> ${esc(fmtPhone(area.phone))}</span>` : ''}</div>
        <div><span>โรงเรียนในรายชื่อจัดสรร:</span> <b>${n(schools.length)}</b> โรงเรียน</div>
        <div><span>โรงเรียนแจ้งเพิ่ม:</span> <b>${n(additions.length)}</b> โรงเรียน${additions.length ? ` (อนุมัติ ${n(additions.filter(x => x.status === 'approved').length)})` : ''}</div>
        <div class="full"><span>สถานะ:</span> ${pill(st)}</div>
      </div>
      ${gradeSummary(area, settings.booksPerSet)}
      <div class="pdf-h">รายชื่อโรงเรียนที่ได้รับจัดสรร (จำนวนชุด = จำนวนนักเรียน)</div>`;
    const colgroup = `<colgroup><col style="width:8mm"><col style="width:21mm"><col><col style="width:30mm">${gradeCols(10)}<col style="width:13mm"></colgroup>`;
    const thead = `<tr><th>ที่</th><th>รหัส</th><th>โรงเรียน</th><th>อำเภอ</th>${GRADES.map(g => `<th>${g}</th>`).join('')}<th>รวม</th></tr>`;
    const rows = schools.map((s, i) => `<tr><td class="c">${i + 1}</td><td class="c">${esc(s.code)}</td><td>${esc(s.name)}</td><td>${esc(s.amphoe)}</td>
      ${s.s.map(x => `<td class="n">${n(x)}</td>`).join('')}<td class="n"><b>${n(sum(s.s))}</b></td></tr>`);
    const tot = GRADES.map((_, i) => sum(schools.map(s => s.s[i])));
    rows.push(`<tr class="tot"><td colspan="4" class="c">รวม ${n(schools.length)} โรงเรียน</td>${tot.map(x => `<td class="n">${n(x)}</td>`).join('')}<td class="n">${n(sum(tot))}</td></tr>`);
    if (additions.length) {
      rows.push(`<tr><td colspan="11" style="border:0;height:5mm"></td></tr>`);
      rows.push(`<tr><th colspan="11" style="text-align:left;background:#fff5d6">โรงเรียนที่เขตแจ้งเพิ่ม (ตกหล่น) ${n(additions.length)} โรงเรียน</th></tr>`);
      additions.forEach((x, i) => rows.push(`<tr class="${x.status === 'rejected' ? 'miss' : ''}"><td class="c">${i + 1}</td><td class="c">${esc(x.code)}</td>
        <td>${esc(x.name)} <span style="color:#555">[${ADD_ST[x.status] || x.status}]</span></td><td>${esc(x.amphoe)}</td>
        ${x.s.map(y => `<td class="n">${n(y)}</td>`).join('')}<td class="n"><b>${n(sum(x.s))}</b></td></tr>`));
    }
    const tail = `<div class="pdf-sign">
      <div class="box"><h4>ผู้ตรวจสอบและยืนยันรายชื่อ (เขตพื้นที่)</h4>
        ${v ? `<div class="sig">ลงชื่อ ${dots}<br>( ${esc(v.name)} )<br>ตำแหน่ง ${esc(v.position)}<br>โทร. ${esc(fmtPhone(v.phone))}<br>ยืนยันเมื่อ ${thDateTime(v.confirmed_at)}</div>`
          : `<div class="sig">ลงชื่อ ${dots}<br>( ${dots} )<br>ตำแหน่ง ${dots}<br>โทร. ${dots}<br>วันที่ ${dots}</div>`}
      </div>
      <div class="box"><h4>ผลการพิจารณาของมูลนิธิฯ</h4>
        <div style="line-height:1.9">${v && v.status === 'approved' ? `อนุมัติรายชื่อแล้ว เมื่อ ${thDateTime(v.reviewed_at)}` : v && v.status === 'returned' ? 'ส่งกลับให้เขตแก้ไข' : v ? 'อยู่ระหว่างพิจารณา' : 'ยังไม่ได้ยืนยันรายชื่อ'}
        ${v && v.review_note ? `<br>หมายเหตุ: ${esc(v.review_note)}` : ''}</div></div></div>`;
    return { first, colgroup, thead, rows, tail, next: miniHead('แบบยืนยันรายชื่อโรงเรียน · ' + area.name, '(ต่อ)'), footLeft: printedAt() + ' · ' + area.name };
  }
  const verifyDoc = d => render(verifySpec(d), `ยืนยันรายชื่อ_${safeName(d.area.name)}.pdf`);
  const verifyBundle = (list, filename, onProgress) => renderMany(list.map(verifySpec), filename, { onProgress, scale: list.length > 20 ? 1.6 : 2, quality: list.length > 20 ? 0.85 : 0.92 });

  /* ---------------- ใบตรวจรับ ---------------- */
  function receiptSpec(d) {
    const { area, schools, additions, receipt, today, settings } = d;
    setTerm(settings.term);
    const st = stageOf(area, today, settings);
    const list = schools.map(s => Object.assign({ added: false }, s)).concat(additions.filter(x => x.status === 'approved').map(x => Object.assign({ added: true }, x)));
    const alloc = finalAlloc(area), bps = settings.booksPerSet;
    const recv = receipt && receipt.received;
    const sh = recv ? shortage(alloc, recv) : null;
    const shortT = sh ? sum(sh.map(v => Math.max(v, 0))) : 0;
    const missing = new Set(receipt ? receipt.missing_codes : []);
    const first = bigHead('ใบตรวจรับสมุดใบงาน DLTV', SUBTITLE) + `
      <div class="pdf-info">
        <div class="full"><span>เขตพื้นที่การศึกษา:</span> <b class="lnk" data-href="${esc(areaUrl(area.area_id))}">${esc(area.name)}</b></div>
        <div class="full"><span>ที่อยู่:</span> ${esc(area.address || '–')}${area.phone ? ` &nbsp; <span style="white-space:nowrap"><span>โทร.</span> ${esc(fmtPhone(area.phone))}</span>` : ''}</div>
        <div><span>จำนวนโรงเรียน:</span> <b>${n(list.length)}</b> โรงเรียน</div>
        <div><span>กำหนดส่งมอบภายใน:</span> <b>${thDate(area.receive_due_date)}</b></div>
        <div class="full"><span>สถานะ:</span> ${pill(st)}</div>
      </div>
      <div class="pdf-h">ผลการตรวจนับจำนวนชุดรายชั้น</div>
      <table class="pdf-t pdf-grade pdf-sets" style="table-layout:fixed"><colgroup><col style="width:13mm"><col><col style="width:31mm"><col style="width:24mm"><col style="width:31mm"><col style="width:27mm"></colgroup>
        <thead><tr><th>ลำดับ</th><th>ระดับชั้น</th><th>ได้รับจัดสรร / ชุด</th><th>จำนวนเล่ม</th><th>ได้รับจริง / ชุด</th><th>ขาด / ชุด</th></tr></thead>
        <tbody>${GRADES.map((g, i) => `<tr><td class="c">${i + 1}</td><td>${GRADE_FULL[i]}</td><td class="n">${n(alloc[i])} ชุด</td><td class="n">${n(books(alloc, bps)[i])}</td>
          <td class="n">${recv ? n(recv[i]) + ' ชุด' : ''}</td><td class="c ${sh && sh[i] > 0 ? 'red' : ''}">${!sh ? '' : sh[i] > 0 ? n(sh[i]) + ' ชุด' : sh[i] < 0 ? 'เกิน ' + n(-sh[i]) : '–'}</td></tr>`).join('')}
          <tr class="tot"><td></td><td class="c">รวม</td><td class="n">${n(sum(alloc))} ชุด</td><td class="n">${n(sum(books(alloc, bps)))}</td><td class="n">${recv ? n(sum(recv)) + ' ชุด' : ''}</td>
          <td class="c ${shortT ? 'red' : ''}">${!sh ? '' : shortT ? n(shortT) + ' ชุด' : '–'}</td></tr></tbody></table>
      <div class="pdf-h">รายชื่อโรงเรียนและจำนวนชุดที่ได้รับจัดสรร</div>`;
    const colgroup = `<colgroup><col style="width:7.5mm"><col style="width:20.5mm"><col><col style="width:27mm">${gradeCols(10)}<col style="width:13mm"><col style="width:12.5mm"></colgroup>`;
    const thead = `<tr><th>ที่</th><th>รหัส</th><th>โรงเรียน</th><th>อำเภอ</th>${GRADES.map(g => `<th>${g}</th>`).join('')}<th>รวมชุด</th><th>ตรวจรับ</th></tr>`;
    const rows = list.map((s, i) => {
      const miss = missing.has(s.code);
      return `<tr class="${miss ? 'miss' : ''}"><td class="c">${i + 1}</td><td class="c">${esc(s.code)}</td><td>${esc(s.name)}${s.added ? ' <span style="color:#555">[แจ้งเพิ่ม]</span>' : ''}</td>
        <td>${esc(s.amphoe)}</td>${s.s.map(v => `<td class="n">${n(v)}</td>`).join('')}<td class="n"><b>${n(sum(s.s))}</b></td><td class="c">${receipt ? (miss ? 'ไม่ครบ' : 'ครบ') : ''}</td></tr>`;
    });
    rows.push(`<tr class="tot"><td colspan="4" class="c">รวม ${n(list.length)} โรงเรียน</td>${alloc.map(v => `<td class="n">${n(v)}</td>`).join('')}<td class="n">${n(sum(alloc))}</td><td></td></tr>`);
    let tail;
    if (receipt) {
      const lateDays = receipt.timing === 'ล่าช้า' ? ` (ช้ากว่ากำหนด ${daysBetween(receipt.due_date || area.receive_due_date, receipt.receive_date)} วัน)` : '';
      tail = `<div class="pdf-sign">
        <div class="box"><h4>บันทึกการตรวจรับ</h4>
          <div><span style="color:#555">วันที่รับ:</span> <b>${thDate(receipt.receive_date)}</b></div>
          <div><span style="color:#555">การส่งมอบ:</span> <b>${esc(receipt.timing)}</b>${lateDays}</div>
          <div><span style="color:#555">ผลการตรวจนับ:</span> <b>${esc(receipt.complete)}</b>${shortT ? ` · ขาด ${n(shortT)} ชุด` : ''}${receipt.missing_codes.length ? ` · ${receipt.missing_codes.length} โรงเรียนไม่ครบ` : ''}</div>
          <div><span style="color:#555">หมายเหตุ:</span> ${esc(receipt.note || '–')}</div>
          <div style="margin-top:2mm;font-size:9pt;color:#555">เลขอ้างอิง ${esc(receipt.receipt_id)} · ${receipt.edit_count ? 'แก้ไขล่าสุด' : 'บันทึกในระบบ'} ${thDateTime(receipt.submitted_at)}</div></div>
        <div class="box"><h4>ผู้ตรวจรับ</h4>
          <div class="sig">ลงชื่อ ${dots}<br>( ${esc(receipt.receiver_name)} )<br>ตำแหน่ง ${esc(receipt.position)}<br>โทร. ${esc(fmtPhone(receipt.phone))}</div></div></div>`;
    } else {
      tail = `<div class="pdf-sign">
        <div class="box"><h4>บันทึกการตรวจรับ</h4><div style="line-height:2.1">วันที่รับ ${dots}<br>ผลการตรวจนับ &nbsp;☐ ครบ &nbsp; ☐ ไม่ครบ<br>หมายเหตุ ${dots}</div></div>
        <div class="box"><h4>ผู้ตรวจรับ</h4><div class="sig">ลงชื่อ ${dots}<br>( ${dots} )<br>ตำแหน่ง ${dots}<br>โทร. ${dots}</div></div></div>`;
    }
    return { first, colgroup, thead, rows, tail, next: miniHead('ใบตรวจรับสมุดใบงาน DLTV · ' + area.name, '(ต่อ)'), footLeft: printedAt() + ' · ' + area.name };
  }
  const receiptDoc = d => render(receiptSpec(d), `ใบตรวจรับ_${safeName(d.area.name)}.pdf`);
  const receiptsBundle = (list, filename, onProgress) => renderMany(list.map(receiptSpec), filename, { onProgress, scale: list.length > 20 ? 1.6 : 2, quality: list.length > 20 ? 0.85 : 0.92 });

  /* ---------------- รายงานสรุปทุกเขต (Admin) ---------------- */
  async function summaryDoc(d) {
    const { areas, today, settings, filterLabel } = d;
    setTerm(settings.term);
    const title = d.title || 'รายงานสรุปการตรวจสอบรายชื่อและการตรวจรับสมุดใบงาน DLTV';
    const g = { todo: 0, review: 0, ready: 0, done: 0 };
    areas.forEach(a => { const s = stageOf(a, today, settings); g[STAGE[s].step === 1 ? 'todo' : STAGE[s].step === 2 ? 'review' : STAGE[s].step === 3 ? 'ready' : 'done']++; });
    const first = bigHead(title, SUBTITLE + (filterLabel ? ' · ' + filterLabel : '')) + `
      <div class="pdf-kpis">
        <div><span>เขตพื้นที่ทั้งหมด</span><b>${n(areas.length)}</b></div>
        <div><span>ยังไม่ยืนยันรายชื่อ</span><b style="color:#b42318">${n(g.todo)}</b></div>
        <div><span>รอมูลนิธิฯ พิจารณา</span><b style="color:#5b3fc4">${n(g.review)}</b></div>
        <div><span>อนุมัติแล้ว รอตรวจรับ</span><b style="color:#0b7d8c">${n(g.ready)}</b></div>
        <div><span>ตรวจรับแล้ว</span><b style="color:#157f3b">${n(g.done)}</b></div>
      </div>
      <div style="font-size:9.5pt;margin-bottom:2mm;color:#333">ข้อมูล ณ วันที่ ${thDate(today)} · คลิกชื่อเขตเพื่อเปิดดูรายละเอียดในระบบ</div>`;
    const colgroup = `<colgroup><col style="width:9mm"><col style="width:50mm"><col style="width:12mm"><col style="width:17mm"><col style="width:21mm"><col style="width:17mm"><col><col style="width:20mm"><col style="width:16mm"><col style="width:14mm"><col style="width:36mm"></colgroup>`;
    const thead = `<tr><th>ที่</th><th>เขตพื้นที่</th><th>รร.</th><th>ชุด (รวม)</th><th>ยืนยันรายชื่อ</th><th>แจ้งเพิ่ม</th><th>ผู้ยืนยัน / ผู้ตรวจรับ</th><th>วันที่รับ</th><th>ได้รับจริง</th><th>ขาด</th><th>สถานะ</th></tr>`;
    const rows = areas.map((a, i) => {
      const s = stageOf(a, today, settings), v = a.verification, r = a.receipt, vs = a.verify || {};
      const who = r ? r.receiver_name + ' / ' + r.position : v ? v.name + ' / ' + v.position : '';
      return `<tr><td class="c">${i + 1}</td><td><span class="lnk" data-href="${esc(areaUrl(a.area_id))}">${esc(a.name)}</span></td>
        <td class="n">${n(a.school_count + (vs.approved || 0))}</td><td class="n">${n(sum(finalAlloc(a)))}</td>
        <td class="c">${v ? dmy(v.confirmed_at) : '–'}</td><td class="c">${vs.added ? `${n(vs.added)} (อ.${n(vs.approved)})` : '–'}</td>
        <td>${esc(who)}</td><td class="c">${r ? dmy(r.receive_date) : '–'}</td><td class="n">${r ? n(sum(r.received)) : ''}</td>
        <td class="c ${r && r.short_total ? 'red' : ''}">${r ? (r.short_total ? n(r.short_total) : '–') : ''}</td><td class="c">${pill(s, true)}</td></tr>`;
    });
    await render({ landscape: true, first, colgroup, thead, rows, next: miniHead(title, '(ต่อ)'), footLeft: printedAt() }, d.filename || `รายงานสรุป_${today}.pdf`);
  }

  /* ---------------- รายชื่อโรงเรียนแจ้งเพิ่ม (Admin) ---------------- */
  async function additionsDoc(d) {
    const { rows: items, today, settings, filterLabel } = d;
    setTerm(settings.term);
    const title = 'รายชื่อโรงเรียนที่เขตพื้นที่แจ้งเพิ่ม (ตกหล่น)';
    const first = bigHead(title, SUBTITLE + (filterLabel ? ' · ' + filterLabel : '')) +
      `<div style="font-size:9.5pt;margin-bottom:2mm;color:#333">ข้อมูล ณ วันที่ ${thDate(today)} · ทั้งหมด ${n(items.length)} โรงเรียน · ${n(sum(items.map(x => sum(x.s))))} ชุด</div>`;
    const colgroup = `<colgroup><col style="width:9mm"><col style="width:44mm"><col style="width:22mm"><col><col style="width:28mm">${gradeCols(11)}<col style="width:13mm"><col style="width:20mm"><col style="width:40mm"></colgroup>`;
    const thead = `<tr><th>ที่</th><th>เขตพื้นที่</th><th>รหัส</th><th>โรงเรียน</th><th>อำเภอ</th>${GRADES.map(g => `<th>${g}</th>`).join('')}<th>รวม</th><th>ผล</th><th>เหตุผล / หมายเหตุ</th></tr>`;
    const rows = items.map((x, i) => `<tr class="${x.status === 'rejected' ? 'miss' : ''}"><td class="c">${i + 1}</td><td>${esc(x.area_name)}</td><td class="c">${esc(x.code)}</td>
      <td>${esc(x.name)}</td><td>${esc(x.amphoe)}</td>${x.s.map(v => `<td class="n">${n(v)}</td>`).join('')}<td class="n"><b>${n(sum(x.s))}</b></td>
      <td class="c">${ADD_ST[x.status] || x.status}</td><td>${esc([x.reason, x.admin_note].filter(Boolean).join(' · '))}</td></tr>`);
    await render({ landscape: true, first, colgroup, thead, rows, next: miniHead(title, '(ต่อ)'), footLeft: printedAt() }, `โรงเรียนแจ้งเพิ่ม_${today}.pdf`);
  }

  window.Pdf = { verifyDoc, verifyBundle, receiptDoc, receiptsBundle, summaryDoc, additionsDoc };
})();
