/* หน้าสาธารณะ: ค้นหาเขต (#/) และหน้าเขต (#/area/<รหัสเขต>) */
(function () {
  const U = window.U;
  const { esc, n, sum, pct, fmtPhone, thDate, thShort, thDateTime, GRADES, GRADE_FULL, STAGE, stageOf, stageDetail, badge,
    daysBetween, shortage, finalAlloc, books, provinceOf, ic } = U;
  const $app = document.getElementById('app');
  const App = window.App;
  const GROUP = {
    todo: { label: 'ยังไม่ยืนยันรายชื่อ', icon: 'list', cls: 'overdue', stages: ['v_none', 'v_overdue', 'v_returned'] },
    review: { label: 'รอมูลนิธิฯ พิจารณา', icon: 'inbox', cls: 'review', stages: ['v_review'] },
    ready: { label: 'อนุมัติแล้ว · รอตรวจรับ', icon: 'box', cls: 'ready', stages: ['r_wait', 'r_overdue'] },
    done: { label: 'ตรวจรับแล้ว', icon: 'check', cls: 'ontime', stages: ['ontime', 'late'] }
  };
  const groupOf = s => Object.keys(GROUP).find(k => GROUP[k].stages.indexOf(s) >= 0);
  const ADD_ST = { draft: ['ยังไม่ส่ง', 'pending'], pending: ['รอพิจารณา', 'review'], approved: ['อนุมัติ', 'ontime'], rejected: ['ไม่อนุมัติ', 'overdue'] };
  const REASONS = ['ไม่อยู่ในรายชื่อ (ตกหล่น)', 'เริ่มจัดการเรียนรู้ด้วย DLTV', 'จำนวนนักเรียนลดลงจนไม่เกิน 60 คน', 'ย้ายสังกัด / เปลี่ยนเขตพื้นที่'];

  function phaseChips(st) {
    return `<div class="hero-actions">
      <span class="eyebrow">${ic(st.verifyOpen ? 'list' : 'lock')} ตรวจสอบรายชื่อ: ${st.verifyOpen ? 'เปิด ถึง ' + thDate(st.verifyDue) : 'ปิดแล้ว'}</span>
      <span class="eyebrow">${ic(st.receiveOpen ? 'box' : 'lock')} ตรวจรับ: ${st.receiveOpen ? 'เปิด · กำหนดส่งมอบ ' + thDate(st.receiveDue) : 'ยังไม่เปิด (เปิดเมื่อเริ่มจัดส่ง)'}</span></div>`;
  }

  /* ================================ HOME ================================ */
  async function home() {
    const { areas, today, settings: st } = await App.loadInit(false);
    if (st.title) document.getElementById('app-title').textContent = st.title;
    if (st.term) document.getElementById('foot-term').textContent = st.term;
    const c = { todo: 0, review: 0, ready: 0, done: 0 };
    areas.forEach(a => c[groupOf(stageOf(a, today, st))]++);
    const stat = (k, val, sub) => `<button class="stat ${k ? GROUP[k].cls : ''} ${App.state.stage === k ? 'active' : ''}" data-g="${k}">
      <div class="k"><span class="dot">${ic(k ? GROUP[k].icon : 'school')}</span>${k ? GROUP[k].label : 'เขตพื้นที่ทั้งหมด'}</div><div class="v">${n(val)}</div><div class="s">${sub}</div></button>`;
    $app.innerHTML = `
      <section class="hero"><div class="wrap hero-in">
        <span class="eyebrow">${ic('calendar')} ${esc(st.term)}</span>
        <h1>ตรวจสอบรายชื่อโรงเรียนและตรวจรับสมุดใบงาน</h1>
        <p>สำหรับสำนักงานเขตพื้นที่การศึกษาประถมศึกษา: ตรวจสอบว่าโรงเรียนในสังกัดที่ได้รับจัดสรรครบถ้วน แจ้งโรงเรียนที่ตกหล่น แล้วตรวจรับสมุดใบงานในระบบเดียวกัน</p>
        ${phaseChips(st)}
        <div class="hero-search">${ic('search')}
          <input type="search" id="q" placeholder="พิมพ์ชื่อเขตพื้นที่หรือจังหวัด เช่น เชียงราย เขต 3" value="${esc(App.state.q)}" aria-label="ค้นหาเขตพื้นที่" autocomplete="off"></div>
      </div></section>
      <div class="wrap lift">
        <div class="stats">
          ${stat('', areas.length, n(sum(areas.map(a => a.school_count))) + ' โรงเรียน')}
          ${stat('todo', c.todo, 'เขต')}${stat('review', c.review, 'เขต')}${stat('ready', c.ready, 'เขต')}${stat('done', c.done, 'เขต')}
        </div>
        ${App.state.stage ? `<div class="toolbar"><span class="chip">แสดงเฉพาะ: ${GROUP[App.state.stage].label} <a href="#" id="clear-g" aria-label="ล้างตัวกรอง">✕</a></span></div>` : ''}
        <div id="list"></div>
      </div>`;
    $app.querySelectorAll('.stat').forEach(b => b.onclick = () => { App.state.stage = b.dataset.g; home(); });
    const cg = $app.querySelector('#clear-g');
    if (cg) cg.onclick = e => { e.preventDefault(); App.state.stage = ''; home(); };
    const q = $app.querySelector('#q');
    q.oninput = () => { App.state.q = q.value; cards(); };
    if (App.state.q) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); }
    cards();
  }

  function cards() {
    const { areas, today, settings: st } = App.state.init;
    const q = App.state.q.trim().toLowerCase();
    const rows = areas.filter(a => (!App.state.stage || groupOf(stageOf(a, today, st)) === App.state.stage) &&
      (!q || (a.name + ' ' + a.address + ' ' + a.area_id).toLowerCase().includes(q)));
    document.getElementById('list').innerHTML = rows.length ? `<div class="area-grid">${rows.map(a => {
      const s = stageOf(a, today, st);
      return `<a class="area-card" href="#/area/${encodeURIComponent(a.area_id)}">
        <div class="t"><b>${esc(a.name)}</b>${ic('chevron')}</div>
        <div class="m"><span>${ic('pin')}${esc(provinceOf(a))}</span><span>${ic('school')}${n(a.school_count)} โรงเรียน</span><span>${ic('users')}${n(sum(a.s))} คน</span></div>
        <div class="f">${badge(s)}<span>${stageDetail(a, today, st)}</span></div></a>`;
    }).join('')}</div><div class="count-note">แสดง ${n(rows.length)} เขตพื้นที่</div>` : `<div class="card empty">${ic('search')} ไม่พบเขตพื้นที่ที่ค้นหา</div>`;
  }

  /* ================================ AREA ================================ */
  async function area(id, keepView) {
    if (!keepView) $app.innerHTML = '<div class="loading">กำลังโหลดข้อมูลเขตพื้นที่…</div>';
    const d = await Api.area(id);
    const view = Object.assign({ d, editVerify: false, editReceive: false, q: '' }, keepView || {}, { d });
    prepArea(d);
    const vs = d.area.verify.status;
    if (!keepView) view.editVerify = (vs === 'none' || vs === 'returned') && d.settings.verifyOpen;
    if (!keepView) view.editReceive = !d.receipt;
    // ฉบับร่าง: รายการแจ้งเพิ่มที่ยังแก้ได้ (ทุกสถานะยกเว้นอนุมัติแล้ว)
    view.draft = loadDraft(id) || d.additions.filter(x => x.status !== 'approved').map(x => Object.assign({}, x));
    draw(view);
  }

  const draftKey = id => 'dltv-verify-draft-' + id;
  function loadDraft(id) { try { const v = JSON.parse(localStorage.getItem(draftKey(id)) || 'null'); return Array.isArray(v) ? v : null; } catch (_) { return null; } }
  function saveDraft(id, list) { try { localStorage.setItem(draftKey(id), JSON.stringify(list)); } catch (_) {} }
  function clearDraft(id) { try { localStorage.removeItem(draftKey(id)); } catch (_) {} }

  function draw(view) {
    const { d } = view;
    const { area: a, schools, additions, verification: v, receipt: r, settings: st, today, history } = d;
    const s = stageOf(a, today, st);
    const step = STAGE[s].step;
    const approvedAdds = additions.filter(x => x.status === 'approved');
    const fin = finalAlloc(a);
    const sp = (no, title, sub, cls) => `<div class="sp ${cls}"><span class="no">${cls === 'done' ? ic('check') : no}</span><div><b>${title}</b><span>${sub}</span></div></div>`;
    const vStatus = (v && v.status) || 'none';

    $app.innerHTML = `
      <section class="hero area-hero"><div class="wrap hero-in">
        <a href="#/" class="back">${ic('arrow')} กลับไปหน้าค้นหา</a>
        <h1>${esc(a.name)}</h1>
        <div class="meta"><span>${ic('pin')}${esc(a.address || '–')}</span>${a.phone ? `<span>${ic('phone')}${esc(fmtPhone(a.phone))}</span>` : ''}<span>รหัสเขต ${esc(a.area_id)}</span></div>
        <div class="status-line">${badge(s)}<span class="muted">${stageDetail(a, today, st)}</span><span class="spacer"></span>
          <button class="btn white" id="pdf-v">${ic('download')} แบบยืนยันรายชื่อ (PDF)</button>
          ${step >= 3 ? `<button class="btn gold" id="pdf-r">${ic('download')} ${r ? 'ใบตรวจรับ (PDF)' : 'ใบรายการตรวจรับ (PDF)'}</button>` : ''}</div>
      </div></section>
      <div class="wrap lift">
        <div class="stepper">
          ${sp(1, 'ตรวจสอบรายชื่อโรงเรียน', vStatus === 'none' ? 'ยังไม่ยืนยัน' : vStatus === 'returned' ? 'มูลนิธิฯ ส่งกลับให้แก้ไข' : 'ยืนยันแล้ว ' + thShort(v.confirmed_at), vStatus === 'returned' ? 'warn' : step === 1 ? 'now' : 'done')}
          ${sp(2, 'มูลนิธิฯ พิจารณา', step < 2 ? 'หลังเขตยืนยันรายชื่อ' : step === 2 ? 'รอพิจารณา ' + n(a.verify.pending) + ' รายการ' : 'อนุมัติแล้ว ' + thShort(v.reviewed_at), step === 2 ? 'now' : step > 2 ? 'done' : '')}
          ${sp(3, 'ตรวจรับสมุดใบงาน', r ? 'รับแล้ว ' + thShort(r.receive_date) : step === 3 ? (st.receiveOpen ? 'พร้อมบันทึกตรวจรับ' : 'รอเปิดตรวจรับ') : 'หลังมูลนิธิฯ อนุมัติ', r ? 'done' : step === 3 ? 'now' : '')}
        </div>
        <div class="stats four">
          <div class="stat"><div class="k"><span class="dot">${ic('school')}</span>โรงเรียนที่ได้รับจัดสรร</div><div class="v">${n(schools.length + approvedAdds.length)}</div>
            <div class="s">${approvedAdds.length ? `รายชื่อเดิม ${n(schools.length)} + แจ้งเพิ่ม ${n(approvedAdds.length)}` : 'โรงเรียน'}</div></div>
          <div class="stat"><div class="k"><span class="dot">${ic('users')}</span>ยอดจัดสรร</div><div class="v">${n(sum(fin))}</div><div class="s">ชุด (1 ชุด / นักเรียน 1 คน)</div></div>
          <div class="stat"><div class="k"><span class="dot">${ic('file')}</span>จำนวนเล่ม</div><div class="v">${n(sum(books(fin, st.booksPerSet)))}</div><div class="s">ชุดละ ${esc(st.booksPerSet.join('/'))} เล่ม (ป.1–6)</div></div>
          <div class="stat"><div class="k"><span class="dot">${ic('plus')}</span>โรงเรียนที่แจ้งเพิ่ม</div><div class="v">${n(additions.length)}</div>
            <div class="s">${additions.length ? `อนุมัติ ${n(approvedAdds.length)} · รอ ${n(a.verify.pending)} · ไม่อนุมัติ ${n(additions.filter(x => x.status === 'rejected').length)}` : 'ไม่มี'}</div></div>
        </div>
        ${verifySection(view)}
        ${step >= 3 ? receiveSection(view) : ''}
        ${history.length ? `<div class="card"><div class="card-h"><h2>ประวัติการดำเนินการ</h2></div><ul class="timeline">
          ${history.map((h, i) => `<li><span class="dot ${i === 0 ? 'on' : ''}"></span><div><b>${esc(h.action)}</b> · ${esc(h.actor)}${h.detail ? ` <span class="muted">· ${esc(h.detail).replace(/\d{4}-\d{2}-\d{2}/g, m => thShort(m))}</span>` : ''}
            <div class="muted small">${thDateTime(h.logged_at)}</div></div></li>`).join('')}</ul></div>` : ''}
      </div>`;

    $app.querySelector('#pdf-v').onclick = e => App.busy(e.currentTarget, 'กำลังสร้าง PDF…', () => Pdf.verifyDoc(d));
    const pr = $app.querySelector('#pdf-r');
    if (pr) pr.onclick = e => App.busy(e.currentTarget, 'กำลังสร้าง PDF…', () => Pdf.receiptDoc(d));
    bindVerify(view);
    if (step >= 3) bindReceive(view);
  }

  /* ---------------------------- ขั้นที่ 1: ตรวจสอบรายชื่อ ---------------------------- */
  function schoolsTable(rows, opts) {
    opts = opts || {};
    const tot = GRADES.map((_, i) => sum(rows.map(x => x.s[i])));
    return `<div class="table-wrap scroll-y"><table class="data" id="${opts.id || 'sch'}">
      <thead><tr>${opts.check ? '<th><input type="checkbox" class="chk" id="chk-all" checked aria-label="เลือกทั้งหมด"></th>' : ''}<th>ที่</th><th>รหัส</th><th>โรงเรียน</th><th>อำเภอ</th>
        ${GRADES.map(g => `<th class="num">${g}</th>`).join('')}<th class="num">รวม</th>${opts.result ? '<th>ตรวจรับ</th>' : ''}</tr></thead>
      <tbody>${rows.map((x, i) => `<tr data-q="${esc((x.code + ' ' + x.name + ' ' + x.amphoe + ' ' + (x.tambon || '')).toLowerCase())}" class="${opts.missing && opts.missing.has(x.code) ? 'missing' : ''}">
        ${opts.check ? `<td><input type="checkbox" class="chk sc" value="${esc(x.code)}" ${opts.missing && opts.missing.has(x.code) ? '' : 'checked'} aria-label="ได้รับครบ ${esc(x.name)}"></td>` : ''}
        <td class="muted">${i + 1}</td><td class="muted">${esc(x.code)}</td>
        <td><b style="font-weight:600">${esc(x.name)}</b>${x.added ? ' <span class="badge st-ontime" style="font-size:12px;padding:0 8px">แจ้งเพิ่ม</span>' : ''}
          <span class="sub">${esc([x.tambon && 'ต.' + x.tambon, x.group, x.note].filter(Boolean).join(' · '))}</span></td>
        <td>${esc(x.amphoe)}</td>${x.s.map(v => `<td class="num">${n(v)}</td>`).join('')}<td class="num"><b>${n(sum(x.s))}</b></td>
        ${opts.result ? `<td>${opts.missing.has(x.code) ? '<span class="badge st-overdue">ไม่ครบ</span>' : '<span class="badge st-ontime">ครบ</span>'}</td>` : ''}</tr>`).join('')}</tbody>
      <tfoot><tr>${opts.check ? '<td></td>' : ''}<td colspan="4">รวม ${n(rows.length)} โรงเรียน</td>${tot.map(v => `<td class="num">${n(v)}</td>`).join('')}<td class="num">${n(sum(tot))}</td>${opts.result ? '<td></td>' : ''}</tr></tfoot>
    </table></div>`;
  }

  function addItem(x, i, editable) {
    const [lab, cls] = ADD_ST[x.status] || ADD_ST.draft;
    return `<div class="add-item ${x.status}">
      <div class="t"><b>${esc(x.name)}</b> <span class="muted">รหัส ${esc(x.code)}</span>
        <div class="meta">${esc([x.tambon && 'ต.' + x.tambon, x.amphoe && 'อ.' + x.amphoe, x.province && 'จ.' + x.province, x.phone && 'โทร. ' + fmtPhone(x.phone)].filter(Boolean).join(' '))}</div>
        <div class="grades">${GRADES.map((g, k) => `<span>${g} ${n(x.s[k])}</span>`).join('')}<span><b>รวม ${n(sum(x.s))} คน</b></span></div>
        ${x.reason ? `<div class="reason">เหตุผล: ${esc(x.reason)}</div>` : ''}
        ${x.admin_note ? `<div class="anote">มูลนิธิฯ: ${esc(x.admin_note)}</div>` : ''}</div>
      <div class="side"><span class="badge st-${cls}">${lab}</span>
        ${editable && x.status !== 'approved' ? `<button class="act" type="button" data-edit="${i}">${ic('edit')} แก้ไข</button><button class="act danger" type="button" data-del="${i}">${ic('trash')} ลบ</button>` : ''}</div>
    </div>`;
  }

  function verifySection(view) {
    const { d } = view;
    const { area: a, schools, additions, verification: v, settings: st } = d;
    const vStatus = (v && v.status) || 'none';
    const editing = view.editVerify;
    const approved = additions.filter(x => x.status === 'approved');
    const list = editing ? approved.concat(view.draft) : additions;
    let notice = '';
    if (!st.verifyOpen && vStatus !== 'approved') notice = `<div class="notice lock">${ic('lock')}<div><b>ปิดการตรวจสอบรายชื่อแล้ว</b><p>หากต้องการแก้ไข กรุณาติดต่อมูลนิธิฯ</p></div></div>`;
    else if (vStatus === 'none') notice = `<div class="notice info">${ic('list')}<div><b>กรุณาตรวจสอบรายชื่อโรงเรียนในสังกัดด้านล่าง ภายในวันที่ ${thDate(st.verifyDue)}</b>
      <p>หากมีโรงเรียนที่จัดการเรียนรู้ด้วย DLTV แต่ไม่อยู่ในรายชื่อ ให้กด "แจ้งโรงเรียนที่ตกหล่น" แล้วกรอกจำนวนนักเรียนรายชั้น จากนั้นกดยืนยันรายชื่อที่ด้านล่าง</p></div></div>`;
    else if (vStatus === 'returned') notice = `<div class="notice warn">${ic('alert')}<div><b>มูลนิธิฯ ส่งกลับให้ตรวจสอบอีกครั้ง</b><p>${esc(v.review_note || '')}</p></div></div>`;
    else if (vStatus === 'confirmed') notice = `<div class="notice rev">${ic('inbox')}<div><b>ยืนยันรายชื่อแล้ว · รอมูลนิธิฯ พิจารณาโรงเรียนที่แจ้งเพิ่ม</b>
      <p>ยืนยันโดย ${esc(v.name)} (${esc(v.position)}) เมื่อ ${thDateTime(v.confirmed_at)} · ระหว่างนี้ยังแก้ไขได้</p></div>
      ${st.verifyOpen && !editing ? `<span class="spacer"></span><button class="btn ghost sm" id="v-edit" type="button">${ic('edit')} แก้ไขการยืนยัน</button>` : ''}</div>`;
    else notice = `<div class="notice ok">${ic('check')}<div><b>มูลนิธิฯ อนุมัติรายชื่อแล้ว</b>
      <p>ยืนยันโดย ${esc(v.name)} (${esc(v.position)}) เมื่อ ${thDateTime(v.confirmed_at)} · อนุมัติเมื่อ ${thDateTime(v.reviewed_at)}${v.review_note ? ' · ' + esc(v.review_note) : ''}</p></div></div>`;

    return `<div class="card" id="verify-card">
      <div class="card-h"><h2>ขั้นที่ 1 · ตรวจสอบรายชื่อโรงเรียน</h2><span class="sub">${n(schools.length)} โรงเรียนในรายชื่อจัดสรร</span></div>
      ${notice}
      <div class="row" style="margin-bottom:10px"><div class="search-box">${ic('search')}<input type="search" class="input" id="sq" placeholder="ค้นหาชื่อโรงเรียน / รหัส / อำเภอ / ตำบล" value="${esc(view.q)}"></div></div>
      ${schoolsTable(schools)}
      <div class="card-h" style="margin:22px 0 12px"><h3>โรงเรียนที่แจ้งเพิ่ม (ตกหล่น)</h3><span class="sub">${n(list.length)} โรงเรียน</span><span class="spacer"></span>
        ${editing ? `<button class="btn gold" type="button" id="add-btn">${ic('plus')} แจ้งโรงเรียนที่ตกหล่น</button>` : ''}</div>
      <div class="add-list" id="add-list">${list.length ? list.map((x, i) => addItem(x, i - approved.length, editing && i >= approved.length)).join('')
        : `<div class="empty-add">${editing ? 'ไม่มีโรงเรียนตกหล่น ถ้ารายชื่อครบถ้วนแล้ว กดยืนยันรายชื่อด้านล่างได้เลย' : 'ไม่มีโรงเรียนที่แจ้งเพิ่ม'}</div>`}</div>
      ${editing ? verifyForm(view) : ''}
    </div>`;
  }

  function verifyForm(view) {
    const { d } = view;
    const v = d.verification || {};
    return `<form id="v-form" novalidate style="margin-top:22px;border-top:1px solid var(--line);padding-top:20px">
      <h3 style="margin-bottom:12px">ยืนยันรายชื่อโรงเรียน</h3>
      <label class="check-line"><input type="checkbox" class="chk" id="v-ok"> <span>ข้าพเจ้าได้ตรวจสอบรายชื่อโรงเรียนในสังกัดที่ได้รับจัดสรรสมุดใบงานแล้ว และได้แจ้งโรงเรียนที่ตกหล่น (ถ้ามี) ครบถ้วน</span></label>
      <div class="form-grid" style="margin-top:14px">
        <div class="field"><label for="v-name">ชื่อ–นามสกุล ผู้ตรวจสอบ <span class="req">*</span></label><input class="input" id="v-name" autocomplete="name" value="${esc(v.name || '')}"></div>
        <div class="field"><label for="v-pos">ตำแหน่ง <span class="req">*</span></label><input class="input" id="v-pos" placeholder="เช่น ศึกษานิเทศก์" value="${esc(v.position || '')}"></div>
        <div class="field"><label for="v-phone">เบอร์โทรศัพท์ <span class="req">*</span></label><input class="input" id="v-phone" type="tel" inputmode="tel" placeholder="08x-xxx-xxxx" value="${esc(v.phone || '')}"></div>
        ${d.settings.requirePin ? `<div class="field"><label for="v-pin">รหัสยืนยันของเขตพื้นที่ <span class="req">*</span></label><input class="input" id="v-pin" type="password" inputmode="numeric" autocomplete="off">
          <span class="hint">${ic('lock')} รหัส 6 หลักที่มูลนิธิฯ แจ้งให้แต่ละเขต</span></div>` : ''}
        <div class="field full"><label for="v-note">หมายเหตุถึงมูลนิธิฯ</label><input class="input" id="v-note" maxlength="500" value="${esc(v.note || '')}"></div>
      </div>
      <div class="row" style="margin-top:16px"><button class="btn gold lg" type="submit">${ic('check')} ยืนยันรายชื่อโรงเรียน</button>
        ${d.verification && d.verification.status === 'confirmed' ? '<button class="btn ghost" type="button" id="v-cancel">ยกเลิกการแก้ไข</button>' : ''}</div>
    </form>`;
  }

  function addForm(x, d) {
    x = x || { s: [0, 0, 0, 0, 0, 0], province: U.provinceOf(d.area) };
    const reasonOther = x.reason && REASONS.indexOf(x.reason) < 0;
    return `<div class="form-grid">
      <div class="field"><label for="f-code">รหัสโรงเรียน (10 หลัก) <span class="req">*</span></label><input class="input" id="f-code" inputmode="numeric" maxlength="10" value="${esc(x.code || '')}" placeholder="เช่น 1057120160"></div>
      <div class="field"><label for="f-name">ชื่อโรงเรียน <span class="req">*</span></label><input class="input" id="f-name" value="${esc(x.name || '')}" placeholder="ไม่ต้องพิมพ์คำว่า โรงเรียน"></div>
      <div class="field"><label for="f-tambon">ตำบล</label><input class="input" id="f-tambon" value="${esc(x.tambon || '')}"></div>
      <div class="field"><label for="f-amphoe">อำเภอ <span class="req">*</span></label><input class="input" id="f-amphoe" value="${esc(x.amphoe || '')}"></div>
      <div class="field"><label for="f-prov">จังหวัด</label><input class="input" id="f-prov" value="${esc(x.province || '')}"></div>
      <div class="field"><label for="f-phone">เบอร์โทรโรงเรียน</label><input class="input" id="f-phone" type="tel" value="${esc(x.phone || '')}"></div>
      <div class="field full"><label>จำนวนนักเรียนรายชั้น (คน) <span class="req">*</span></label>
        <div class="grade-inputs">${GRADES.map((g, i) => `<label>${g}<input class="input" type="number" min="0" max="500" inputmode="numeric" data-g="${i}" value="${x.s[i] || 0}"></label>`).join('')}</div>
        <span class="hint" id="f-total">รวม ${n(sum(x.s))} คน</span></div>
      <div class="field full"><label for="f-reason">เหตุผลที่แจ้งเพิ่ม</label>
        <select class="input" id="f-reason">${REASONS.map(r => `<option ${x.reason === r ? 'selected' : ''}>${r}</option>`).join('')}<option value="__other" ${reasonOther ? 'selected' : ''}>อื่น ๆ (ระบุ)</option></select>
        <input class="input" id="f-reason2" placeholder="ระบุเหตุผล" value="${reasonOther ? esc(x.reason) : ''}" style="margin-top:6px;${reasonOther ? '' : 'display:none'}"></div>
      <div class="error" id="f-err" hidden style="grid-column:1/-1;margin:0"></div>
    </div>`;
  }

  function openAddModal(view, idx) {
    const { d } = view;
    const editing = idx != null;
    const x = editing ? view.draft[idx] : null;
    const m = App.modal({
      tone: 'ask', icon: 'plus', wide: true, title: editing ? 'แก้ไขโรงเรียนที่แจ้งเพิ่ม' : 'แจ้งโรงเรียนที่ตกหล่น',
      lead: 'กรอกข้อมูลโรงเรียนที่จัดการเรียนรู้ด้วย DLTV แต่ไม่อยู่ในรายชื่อจัดสรรของ ' + esc(d.area.name),
      body: addForm(x, d),
      actions: [{ label: 'ยกเลิก', cls: 'ghost' }, { label: ic('check') + (editing ? ' บันทึกการแก้ไข' : ' เพิ่มในรายการ'), cls: 'gold', keepOpen: true, onClick: (b, back) => submit(back) }]
    });
    const sel = m.querySelector('#f-reason'), r2 = m.querySelector('#f-reason2');
    sel.onchange = () => { r2.style.display = sel.value === '__other' ? '' : 'none'; if (sel.value === '__other') r2.focus(); };
    const gi = [...m.querySelectorAll('[data-g]')];
    const tot = () => { m.querySelector('#f-total').textContent = 'รวม ' + n(sum(gi.map(i => Number(i.value) || 0))) + ' คน'; };
    gi.forEach(i => { i.oninput = tot; i.onfocus = () => i.select(); });
    m.querySelector('#f-code').oninput = e => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 10); };
    m.querySelector('.modal-body').addEventListener('input', () => { m.querySelector('#f-err').hidden = true; });

    function submit(back) {
      const val = id => back.querySelector(id).value.trim();
      const o = {
        code: val('#f-code'), name: val('#f-name').replace(/^โรงเรียน\s*/, ''), tambon: val('#f-tambon'), amphoe: val('#f-amphoe'),
        province: val('#f-prov'), phone: val('#f-phone'), s: gi.map(i => Math.floor(Number(i.value) || 0)),
        reason: sel.value === '__other' ? val('#f-reason2') : sel.value, status: x ? x.status : 'draft', add_id: x ? x.add_id : ''
      };
      const p = [];
      if (!/^\d{10}$/.test(o.code)) p.push('รหัสโรงเรียนต้องเป็นตัวเลข 10 หลัก');
      else if (d.schools.some(s => s.code === o.code)) p.push('โรงเรียนรหัสนี้อยู่ในรายชื่อจัดสรรของเขตแล้ว');
      else if (d.additions.some(s => s.status === 'approved' && s.code === o.code) || view.draft.some((s, i) => s.code === o.code && i !== idx)) p.push('รหัสนี้ถูกแจ้งเพิ่มไว้แล้ว');
      if (!o.name) p.push('กรุณากรอกชื่อโรงเรียน');
      if (!o.amphoe) p.push('กรุณากรอกอำเภอ');
      if (o.s.some(v => v < 0 || v > 500)) p.push('จำนวนนักเรียนต้องอยู่ระหว่าง 0–500');
      if (!sum(o.s)) p.push('กรุณากรอกจำนวนนักเรียนอย่างน้อย 1 ชั้น');
      const err = back.querySelector('#f-err');
      if (p.length) { err.hidden = false; err.innerHTML = p.map(esc).join('<br>'); return; }
      if (editing) { if (x.status !== 'draft') o.status = 'draft'; view.draft[idx] = o; } else view.draft.push(o);
      saveDraft(d.area.area_id, view.draft);
      App.closeModal();
      redrawVerify(view);
      App.toast(editing ? 'แก้ไขรายการแล้ว อย่าลืมกดยืนยันรายชื่อ' : 'เพิ่มโรงเรียนในรายการแล้ว อย่าลืมกดยืนยันรายชื่อ', true);
    }
  }

  function redrawVerify(view) {
    const card = document.getElementById('verify-card');
    const keep = {};
    ['v-name', 'v-pos', 'v-phone', 'v-note'].forEach(k => { const el = document.getElementById(k); if (el) keep[k] = el.value; });
    const ok = document.getElementById('v-ok');
    card.outerHTML = verifySection(view);
    Object.keys(keep).forEach(k => { const el = document.getElementById(k); if (el) el.value = keep[k]; });
    if (ok && document.getElementById('v-ok')) document.getElementById('v-ok').checked = ok.checked;
    bindVerify(view);
  }

  function bindVerify(view) {
    const { d } = view;
    const sq = $app.querySelector('#sq');
    if (sq) {
      const apply = () => { const q = sq.value.trim().toLowerCase(); view.q = sq.value; $app.querySelectorAll('#sch tbody tr').forEach(tr => { tr.hidden = q && !tr.dataset.q.includes(q); }); };
      sq.oninput = apply;
      if (view.q) apply();
    }
    const ve = $app.querySelector('#v-edit');
    if (ve) ve.onclick = () => { view.editVerify = true; redrawVerify(view); };
    const vc = $app.querySelector('#v-cancel');
    if (vc) vc.onclick = () => { view.editVerify = false; clearDraft(d.area.area_id); view.draft = d.additions.filter(x => x.status !== 'approved').map(x => Object.assign({}, x)); redrawVerify(view); };
    const ab = $app.querySelector('#add-btn');
    if (ab) ab.onclick = () => openAddModal(view);
    $app.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => openAddModal(view, Number(b.dataset.edit)));
    $app.querySelectorAll('[data-del]').forEach(b => b.onclick = () => {
      const i = Number(b.dataset.del), x = view.draft[i];
      App.modal({ tone: 'err', icon: 'trash', title: 'ลบโรงเรียนออกจากรายการแจ้งเพิ่ม?', lead: esc(x.name) + ' (' + esc(x.code) + ')',
        actions: [{ label: 'ไม่ลบ', cls: 'ghost' }, { label: 'ลบรายการ', cls: 'danger', onClick: () => { view.draft.splice(i, 1); saveDraft(d.area.area_id, view.draft); redrawVerify(view); } }] });
    });
    const f = $app.querySelector('#v-form');
    if (f) f.onsubmit = e => { e.preventDefault(); submitVerify(view, f); };
  }

  function submitVerify(view, f) {
    const { d } = view;
    const val = id => (f.querySelector(id) || {}).value || '';
    const b = {
      areaId: d.area.area_id, name: val('#v-name').trim(), position: val('#v-pos').trim(), phone: val('#v-phone').trim(),
      pin: val('#v-pin').trim(), note: val('#v-note').trim(),
      additions: view.draft.map(x => ({ code: x.code, name: x.name, tambon: x.tambon, amphoe: x.amphoe, province: x.province, phone: x.phone, s: x.s, reason: x.reason }))
    };
    const p = [];
    if (!f.querySelector('#v-ok').checked) p.push('ติ๊กยืนยันว่าได้ตรวจสอบรายชื่อแล้ว');
    if (!b.name) p.push('ชื่อ–นามสกุล');
    if (!b.position) p.push('ตำแหน่ง');
    if (!/^0\d{8,9}$/.test(b.phone.replace(/[\s-]/g, ''))) p.push('เบอร์โทรศัพท์ (ขึ้นต้นด้วย 0 จำนวน 9–10 หลัก)');
    if (d.settings.requirePin && !b.pin) p.push('รหัสยืนยันของเขตพื้นที่');
    if (p.length) return App.modal({ tone: 'err', icon: 'alert', title: 'ข้อมูลยังไม่ครบถ้วน', lead: 'กรุณาตรวจสอบรายการต่อไปนี้', body: `<ul class="errs">${p.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`, actions: [{ label: 'กลับไปแก้ไข' }] });
    const addSets = sum(view.draft.map(x => sum(x.s)));
    const approved = d.additions.filter(x => x.status === 'approved');
    App.modal({
      tone: 'ask', icon: 'list', title: 'ยืนยันรายชื่อโรงเรียน',
      lead: d.verification ? 'ข้อมูลนี้จะบันทึกแทนการยืนยันครั้งก่อน' : 'กรุณาตรวจสอบให้ถูกต้องก่อนส่ง',
      body: `<div class="sum-list">
        <div><span>เขตพื้นที่</span><b>${esc(d.area.name)}</b></div>
        <div><span>โรงเรียนในรายชื่อจัดสรร</span><b>${n(d.schools.length)} โรงเรียน · ${n(sum(d.area.s))} ชุด</b></div>
        <div><span>แจ้งโรงเรียนตกหล่น</span><b class="${view.draft.length ? 't-late' : 't-ok'}">${view.draft.length ? `${n(view.draft.length)} โรงเรียน · ${n(addSets)} ชุด` : 'ไม่มี (รายชื่อครบถ้วน)'}</b></div>
        ${approved.length ? `<div><span>อนุมัติแล้วก่อนหน้า</span><b>${n(approved.length)} โรงเรียน</b></div>` : ''}
        <div><span>ผู้ตรวจสอบ</span><b>${esc(b.name)}<br><span style="font-weight:400">${esc(b.position)} · ${esc(fmtPhone(b.phone))}</span></b></div>
      </div>
      <p class="muted small" style="text-align:center;margin:12px 0 0">${view.draft.length ? 'หลังยืนยัน มูลนิธิฯ จะพิจารณาโรงเรียนที่แจ้งเพิ่ม แล้วจึงเปิดให้ตรวจรับ' : 'ไม่มีโรงเรียนแจ้งเพิ่ม ระบบจะอนุมัติรายชื่อให้ทันที'}</p>`,
      actions: [{ label: 'กลับไปแก้ไข', cls: 'ghost' }, { label: ic('send') + ' ยืนยันและส่ง', cls: 'gold', onClick: () => save() }]
    });
    async function save() {
      App.wait('กำลังส่งข้อมูล…');
      try {
        const res = await Api.verify(b);
        clearDraft(d.area.area_id);
        App.state.init = null;
        const st = res.verification.status;
        await area(d.area.area_id);
        window.scrollTo({ top: 0 });
        App.modal({
          tone: 'ok', icon: 'check', title: 'ยืนยันรายชื่อเรียบร้อยแล้ว', lead: esc(d.area.name),
          body: `<div class="big-status">${badge(st === 'approved' ? 'r_wait' : 'v_review')}</div>
            <p class="muted" style="text-align:center;margin:8px 0 0">${st === 'approved'
              ? 'รายชื่อได้รับการอนุมัติแล้ว เมื่อมูลนิธิฯ เปิดตรวจรับ ท่านจะบันทึกตรวจรับในหน้านี้ได้ทันที'
              : `มูลนิธิฯ จะพิจารณาโรงเรียนที่แจ้งเพิ่ม ${n(res.additions.filter(x => x.status === 'pending').length)} โรงเรียน ติดตามผลได้ที่หน้านี้`}</p>`,
          actions: [{ label: 'ปิด', cls: 'ghost' }, { label: ic('download') + ' ดาวน์โหลดแบบยืนยัน (PDF)', cls: 'gold', keepOpen: true,
            onClick: bt => App.busy(bt, 'กำลังสร้าง PDF…', async () => { await Pdf.verifyDoc(prepArea(res)); App.closeModal(); }) }]
        });
      } catch (e) { App.error(e, 'ส่งข้อมูลไม่สำเร็จ'); }
    }
  }

  /* ---------------------------- ขั้นที่ 3: ตรวจรับ ---------------------------- */
  function finalSchools(d) {
    return d.schools.map(x => Object.assign({ added: false }, x))
      .concat(d.additions.filter(x => x.status === 'approved').map(x => Object.assign({ added: true }, x)));
  }

  function setsTable(alloc, recv, bps, input) {
    const sh = recv ? shortage(alloc, recv) : null;
    const cell = v => v == null ? '<td class="num zero">–</td>' : v > 0 ? `<td class="num short">${n(v)}</td>` : v < 0 ? `<td class="num over">เกิน ${n(-v)}</td>` : '<td class="num zero">–</td>';
    const bk = books(alloc, bps);
    return `<div class="table-wrap"><table class="data grade-tbl" id="sets">
      <thead><tr><th>ลำดับ</th><th>ระดับชั้น</th><th class="num">ได้รับจัดสรร / ชุด</th><th class="num">จำนวนเล่ม</th><th class="num">ได้รับจริง / ชุด</th><th class="num">ขาด / ชุด</th></tr></thead>
      <tbody>${GRADES.map((g, i) => `<tr><td>${i + 1}</td><td>${GRADE_FULL[i]}</td><td class="num">${n(alloc[i])}</td><td class="num muted">${n(bk[i])}</td>
        <td class="num">${input ? `<input type="number" min="0" inputmode="numeric" class="recv" data-i="${i}" value="${recv ? recv[i] : alloc[i]}" aria-label="ได้รับจริง ${GRADE_FULL[i]}">` : `<b>${recv ? n(recv[i]) : '–'}</b>`}</td>
        ${input ? `<td class="num zero" data-short="${i}">–</td>` : cell(sh ? sh[i] : null)}</tr>`).join('')}</tbody>
      <tfoot><tr><td></td><td>รวม</td><td class="num">${n(sum(alloc))}</td><td class="num">${n(sum(bk))}</td><td class="num" id="recv-total">${recv && !input ? n(sum(recv)) : '–'}</td>
        <td class="num" id="short-total">${sh && !input && sum(sh.map(v => Math.max(v, 0))) ? `<span style="color:var(--over)">${n(sum(sh.map(v => Math.max(v, 0))))}</span>` : '–'}</td></tr></tfoot>
    </table></div>`;
  }

  function receiveSection(view) {
    const { d } = view;
    const { area: a, receipt: r, settings: st, verification: v, today } = d;
    const fin = finalAlloc(a);
    const list = finalSchools(d);
    if (!st.receiveOpen && !r) {
      return `<div class="card"><div class="card-h"><h2>ขั้นที่ 3 · ตรวจรับสมุดใบงาน</h2></div>
        <div class="notice lock" style="margin:0">${ic('lock')}<div><b>ยังไม่เปิดให้บันทึกตรวจรับ</b>
        <p>มูลนิธิฯ จะเปิดให้บันทึกเมื่อเริ่มจัดส่งสมุดใบงาน (กำหนดส่งมอบถึงเขตภายใน ${thDate(a.receive_due_date)}) ยอดที่จะตรวจรับคือ ${n(sum(fin))} ชุด ${n(list.length)} โรงเรียน</p></div></div></div>`;
    }
    if (r && !view.editReceive) {
      const late = r.timing === 'ล่าช้า';
      const missing = new Set(r.missing_codes);
      return `<div class="result ${late ? 'late' : ''}">
        <div class="result-h"><div class="big">${ic(late ? 'clock' : 'check')}</div>
          <div><h2>ขั้นที่ 3 · ตรวจรับแล้ว ${late ? '(ล่าช้า)' : '(ตามกำหนด)'}</h2>
            <div class="muted">รับเมื่อ ${thDate(r.receive_date)}${late ? ` · ช้ากว่ากำหนด ${daysBetween(r.due_date || a.receive_due_date, r.receive_date)} วัน` : ''} · เลขอ้างอิง ${esc(r.receipt_id)}${r.edit_count ? ` · แก้ไขแล้ว ${r.edit_count} ครั้ง` : ''}</div></div>
          <span class="spacer"></span>${st.receiveOpen ? `<button class="btn ghost" id="r-edit">${ic('edit')} แก้ไข / บันทึกใหม่</button>` : ''}</div>
        <div class="kv">
          <div><span>ผู้ตรวจรับ</span><b>${esc(r.receiver_name)}</b></div><div><span>ตำแหน่ง</span><b>${esc(r.position)}</b></div>
          <div><span>โทรศัพท์</span><b>${esc(fmtPhone(r.phone))}</b></div>
          <div><span>ผลการตรวจนับ</span><b style="color:${r.complete === 'ครบ' ? 'var(--ok)' : 'var(--over)'}">${esc(r.complete)}${r.short_total ? ` · ขาด ${n(r.short_total)} ชุด` : ''}${r.missing_codes.length ? ` · ${r.missing_codes.length} โรงเรียนไม่ครบ` : ''}</b></div>
          <div><span>หมายเหตุ</span><b>${esc(r.note || '–')}</b></div><div><span>${r.edit_count ? 'แก้ไขล่าสุด' : 'บันทึกในระบบ'}</span><b style="font-weight:400">${thDateTime(r.submitted_at)}</b></div>
        </div>
        ${setsTable(fin, r.received, st.booksPerSet, false)}
        ${missing.size ? `<details class="fold" style="margin-top:14px"><summary>${ic('chevron', 'chev')} โรงเรียนที่ได้รับไม่ครบ ${n(missing.size)} แห่ง</summary><div class="fold-body">${schoolsTable(list.filter(x => missing.has(x.code)), { id: 'sch-miss', result: true, missing })}</div></details>` : ''}
      </div>`;
    }
    const prev = r || {};
    const signer = r || (v ? { receiver_name: v.name, position: v.position, phone: v.phone } : {});
    const missing = new Set(prev.missing_codes || []);
    return `<form class="card" id="r-form" novalidate>
      <div class="card-h"><h2>ขั้นที่ 3 · บันทึกการตรวจรับสมุดใบงาน</h2><span class="spacer"></span>${r ? '<button class="btn ghost sm" type="button" id="r-cancel">ยกเลิกการแก้ไข</button>' : ''}</div>
      <div class="steps">
        <div class="step"><h3>ตรวจนับจำนวนชุดที่ได้รับจริงรายชั้น</h3>
          <p class="hint">ยอดจัดสรร = รายชื่อเดิม${sum(a.approved_s) ? ' + โรงเรียนแจ้งเพิ่มที่อนุมัติ' : ''} ระบบใส่จำนวนตามจัดสรรไว้ให้ หากชั้นใดไม่ครบให้แก้เป็นจำนวนที่นับได้จริง</p>
          ${setsTable(fin, prev.received, st.booksPerSet, true)}
          <div class="row" style="margin-top:10px"><button type="button" class="btn ghost sm" id="fill-all">${ic('check')} ได้รับครบตามจัดสรรทุกชั้น</button></div></div>
        <div class="step"><h3>ระบุโรงเรียนที่ได้รับไม่ครบ <span class="muted" style="font-weight:400">(ถ้ามี)</span></h3>
          <p class="hint">ถ้าทุกโรงเรียนได้รับครบให้ข้ามขั้นนี้ ถ้ามีโรงเรียนที่ไม่ครบ ให้เอาเครื่องหมาย ✓ ออก</p>
          <details class="fold" ${missing.size ? 'open' : ''}><summary>${ic('chevron', 'chev')} รายชื่อโรงเรียน ${n(list.length)} แห่ง <span class="muted" id="miss-label" style="font-weight:400"></span></summary>
            <div class="fold-body">${schoolsTable(list, { id: 'sch-r', check: true, missing })}</div></details></div>
        <div class="step"><h3>ข้อมูลผู้ตรวจรับ</h3>
          <div class="form-grid">
            <div class="field"><label for="r-name">ชื่อ–นามสกุล <span class="req">*</span></label><input class="input" id="r-name" value="${esc(signer.receiver_name || '')}"></div>
            <div class="field"><label for="r-pos">ตำแหน่ง <span class="req">*</span></label><input class="input" id="r-pos" value="${esc(signer.position || '')}"></div>
            <div class="field"><label for="r-phone">เบอร์โทรศัพท์ <span class="req">*</span></label><input class="input" id="r-phone" type="tel" value="${esc(signer.phone || '')}"></div>
            <div class="field"><label for="r-date">วันที่รับ <span class="req">*</span></label><input class="input" id="r-date" type="date" max="${today}" value="${esc(prev.receive_date || today)}"></div>
            ${st.requirePin ? `<div class="field"><label for="r-pin">รหัสยืนยันของเขตพื้นที่ <span class="req">*</span></label><input class="input" id="r-pin" type="password" inputmode="numeric" autocomplete="off"></div>` : ''}
            <div class="field ${st.requirePin ? '' : 'full'}"><label for="r-note">หมายเหตุ</label><input class="input" id="r-note" maxlength="500" value="${esc(prev.note || '')}" placeholder="เช่น กล่องชำรุด 2 กล่อง"></div>
          </div></div>
      </div>
      <div class="submit-bar"><div class="sum" id="r-preview"></div><button class="btn gold lg" type="submit">${ic('check')} ยืนยันการตรวจรับ</button></div>
    </form>`;
  }

  function bindReceive(view) {
    const { d } = view;
    const a = d.area;
    const re = $app.querySelector('#r-edit');
    if (re) re.onclick = () => { view.editReceive = true; draw(view); document.getElementById('r-form').scrollIntoView(); };
    const f = $app.querySelector('#r-form');
    if (!f) return;
    const rc = f.querySelector('#r-cancel');
    if (rc) rc.onclick = () => { view.editReceive = false; draw(view); };
    const alloc = finalAlloc(a);
    const inputs = [...f.querySelectorAll('input.recv')];
    const boxes = () => [...f.querySelectorAll('input.sc')];
    const all = f.querySelector('#chk-all');
    const vals = () => inputs.map(i => i.value === '' ? '' : Math.floor(Number(i.value)));
    const update = () => {
      const rv = vals();
      let shortT = 0;
      rv.forEach((v, i) => {
        const td = f.querySelector(`[data-short="${i}"]`);
        const bad = v === '' || isNaN(v) || v < 0;
        inputs[i].classList.toggle('bad', bad);
        const s = bad ? null : alloc[i] - v;
        td.className = 'num ' + (s == null || s === 0 ? 'zero' : s > 0 ? 'short' : 'over');
        td.textContent = s == null ? '?' : s > 0 ? n(s) : s < 0 ? 'เกิน ' + n(-s) : '–';
        if (s > 0) shortT += s;
      });
      f.querySelector('#recv-total').textContent = rv.some(v => v === '' || isNaN(v)) ? '–' : n(sum(rv));
      f.querySelector('#short-total').innerHTML = shortT ? `<span style="color:var(--over)">${n(shortT)}</span>` : '–';
      const miss = boxes().filter(b => !b.checked).length;
      all.checked = miss === 0;
      all.indeterminate = miss > 0 && miss < boxes().length;
      boxes().forEach(b => b.closest('tr').classList.toggle('missing', !b.checked));
      f.querySelector('#miss-label').textContent = miss ? `· ไม่ครบ ${miss} แห่ง` : '· ครบทุกแห่ง';
      const date = f.querySelector('#r-date').value;
      const timing = !date ? '–' : date <= a.receive_due_date ? '<b class="t-ok">ตามกำหนด</b>' : `<b class="t-late">ล่าช้า ${daysBetween(a.receive_due_date, date)} วัน</b>`;
      f.querySelector('#r-preview').innerHTML = `<span>การส่งมอบ: ${timing}</span><span>ได้รับจริง: <b>${n(sum(rv.map(v => Number(v) || 0)))}</b> / ${n(sum(alloc))} ชุด</span>
        <span>ผลตรวจนับ: ${shortT || miss ? `<b class="t-short">ไม่ครบ${shortT ? ' · ขาด ' + n(shortT) + ' ชุด' : ''}${miss ? ' · ' + miss + ' โรงเรียน' : ''}</b>` : '<b class="t-ok">ครบ</b>'}</span>`;
      return { shortT, miss };
    };
    inputs.forEach(i => { i.oninput = update; i.onfocus = () => i.select(); });
    f.querySelector('#fill-all').onclick = () => { inputs.forEach((i, k) => { i.value = alloc[k]; }); update(); };
    all.onchange = () => { boxes().forEach(b => { b.checked = all.checked; }); update(); };
    boxes().forEach(b => { b.onchange = update; });
    f.querySelector('#r-date').oninput = update;
    update();

    f.onsubmit = e => {
      e.preventDefault();
      const val = id => (f.querySelector(id) || {}).value || '';
      const b = {
        areaId: a.area_id, name: val('#r-name').trim(), position: val('#r-pos').trim(), phone: val('#r-phone').trim(),
        pin: val('#r-pin').trim(), note: val('#r-note').trim(), receiveDate: val('#r-date'),
        received: vals(), missingCodes: boxes().filter(x => !x.checked).map(x => x.value)
      };
      const p = [];
      if (b.received.some(x => x === '' || isNaN(x) || x < 0)) p.push('จำนวนชุดที่ได้รับจริงให้ครบทุกชั้น');
      if (!b.name) p.push('ชื่อ–นามสกุล');
      if (!b.position) p.push('ตำแหน่ง');
      if (!/^0\d{8,9}$/.test(b.phone.replace(/[\s-]/g, ''))) p.push('เบอร์โทรศัพท์ (ขึ้นต้นด้วย 0 จำนวน 9–10 หลัก)');
      if (!b.receiveDate) p.push('วันที่รับ'); else if (b.receiveDate > d.today) p.push('วันที่รับต้องไม่เกินวันนี้');
      if (d.settings.requirePin && !b.pin) p.push('รหัสยืนยันของเขตพื้นที่');
      if (p.length) return App.modal({ tone: 'err', icon: 'alert', title: 'ข้อมูลยังไม่ครบถ้วน', lead: 'กรุณาตรวจสอบรายการต่อไปนี้', body: `<ul class="errs">${p.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`, actions: [{ label: 'กลับไปแก้ไข' }] });
      const { shortT, miss } = update();
      const lateDays = b.receiveDate > a.receive_due_date ? daysBetween(a.receive_due_date, b.receiveDate) : 0;
      App.modal({
        tone: 'ask', icon: 'file', title: d.receipt ? 'ยืนยันการแก้ไขการตรวจรับ' : 'ยืนยันการตรวจรับ',
        lead: d.receipt ? 'ข้อมูลนี้จะบันทึกทับข้อมูลเดิม (ประวัติเดิมยังเก็บไว้)' : 'กรุณาตรวจสอบข้อมูลให้ถูกต้องก่อนบันทึก',
        body: `<div class="sum-list">
          <div><span>เขตพื้นที่</span><b>${esc(a.name)}</b></div><div><span>วันที่รับ</span><b>${thDate(b.receiveDate)}</b></div>
          <div><span>การส่งมอบ</span>${lateDays ? `<b class="t-late">ล่าช้า ${lateDays} วัน</b>` : '<b class="t-ok">ตามกำหนด</b>'}</div>
          <div><span>ได้รับจริง</span><b>${n(sum(b.received))} / ${n(sum(alloc))} ชุด</b></div>
          <div><span>ผลการตรวจนับ</span>${!shortT && !miss ? '<b class="t-ok">ครบ</b>' : `<b class="t-bad">ไม่ครบ${shortT ? ' · ขาด ' + n(shortT) + ' ชุด' : ''}${miss ? ' · ' + miss + ' โรงเรียน' : ''}</b>`}</div>
          <div><span>ผู้ตรวจรับ</span><b>${esc(b.name)}<br><span style="font-weight:400">${esc(b.position)} · ${esc(fmtPhone(b.phone))}</span></b></div></div>`,
        actions: [{ label: 'กลับไปแก้ไข', cls: 'ghost' }, { label: ic('check') + ' ยืนยันบันทึก', cls: 'gold', onClick: () => save() }]
      });
      async function save() {
        App.wait('กำลังบันทึกข้อมูล…');
        try {
          const res = await Api.receive(b);
          const r = res.receipt;
          App.state.init = null;
          await area(a.area_id);
          window.scrollTo({ top: 0 });
          const late = r.timing === 'ล่าช้า';
          App.modal({
            tone: late ? 'late' : 'ok', icon: late ? 'clock' : 'check', title: res.edited ? 'แก้ไขการตรวจรับเรียบร้อยแล้ว' : 'บันทึกการตรวจรับเรียบร้อยแล้ว',
            lead: `${esc(a.name)} · เลขอ้างอิง <b>${esc(r.receipt_id)}</b>`,
            body: `<div class="big-status">${badge(late ? 'late' : 'ontime')}</div>
              <p class="muted" style="text-align:center;margin:6px 0 0">${late ? `รับช้ากว่ากำหนด ${daysBetween(r.due_date, r.receive_date)} วัน (กำหนด ${thDate(r.due_date)})` : `รับภายในกำหนด ${thDate(r.due_date)}`}</p>
              <div class="sum-list"><div><span>วันที่รับ</span><b>${thDate(r.receive_date)}</b></div>
              <div><span>ผลการตรวจนับ</span><b class="${r.complete === 'ครบ' ? 't-ok' : 't-bad'}">${esc(r.complete)}${r.short_total ? ' · ขาด ' + n(r.short_total) + ' ชุด' : ''}</b></div>
              <div><span>บันทึกเมื่อ</span><b style="font-weight:400">${thDateTime(r.submitted_at)}</b></div></div>`,
            actions: [{ label: 'ปิด', cls: 'ghost' }, { label: ic('download') + ' ดาวน์โหลดใบตรวจรับ', cls: 'gold', keepOpen: true,
              onClick: bt => App.busy(bt, 'กำลังสร้าง PDF…', async () => { const dd = await Api.area(a.area_id); prepArea(dd); await Pdf.receiptDoc(dd); App.closeModal(); }) }]
          });
        } catch (e2) { App.error(e2, 'บันทึกไม่สำเร็จ'); }
      }
    };
  }

  /** เติมข้อมูลสรุป (verify/approved_s/receipt) ให้ผลจาก Api.area ใช้กับ PDF ได้ */
  function prepArea(d) {
    const adds = d.additions;
    d.area.verify = d.verification ? { status: d.verification.status, added: adds.length, pending: adds.filter(x => x.status === 'pending').length, approved: adds.filter(x => x.status === 'approved').length } : { status: 'none', added: 0, pending: 0, approved: 0 };
    d.area.approved_s = GRADES.map((_, i) => sum(adds.filter(x => x.status === 'approved').map(x => x.s[i])));
    d.area.receipt = d.receipt;
    return d;
  }

  window.Views = { home, area };
  window.AreaUtil = { prepArea };
})();
