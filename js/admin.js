/* หน้าผู้ดูแลระบบ (#/admin): ภาพรวม · พิจารณาโรงเรียนแจ้งเพิ่ม · ทุกเขต · ตั้งค่า */
(function () {
  const U = window.U;
  const { esc, n, sum, pct, fmtPhone, thDate, thShort, thDateTime, GRADES, STAGE, REGIONS, stageOf, stageDetail, badge, finalAlloc, books,
    provinceOf, regionOf, daysBetween, ic } = U;
  const App = window.App;
  const $app = document.getElementById('app');
  const SKEY = 'dltv-verify-admin';
  const st = { data: null, tab: 'overview', q: '', region: '', stage: '', showPin: false, reviewFilter: 'pending', dec: {} };
  const GROUPS = {
    todo: { label: 'ยังไม่ยืนยันรายชื่อ', icon: 'list', cls: 'overdue', stages: ['v_none', 'v_overdue', 'v_returned'] },
    review: { label: 'รอมูลนิธิฯ พิจารณา', icon: 'inbox', cls: 'review', stages: ['v_review'] },
    ready: { label: 'อนุมัติแล้ว · รอตรวจรับ', icon: 'box', cls: 'ready', stages: ['r_wait', 'r_overdue'] },
    done: { label: 'ตรวจรับแล้ว', icon: 'check', cls: 'ontime', stages: ['ontime', 'late'] }
  };
  const groupOf = s => Object.keys(GROUPS).find(k => GROUPS[k].stages.indexOf(s) >= 0);
  const getKey = () => { try { return sessionStorage.getItem(SKEY) || ''; } catch (_) { return ''; } };
  const setKey = k => { try { k ? sessionStorage.setItem(SKEY, k) : sessionStorage.removeItem(SKEY); } catch (_) {} };

  async function admin() {
    const key = getKey();
    if (!key) return login();
    if (!st.data) {
      $app.innerHTML = '<div class="loading">กำลังโหลดข้อมูลผู้ดูแลระบบ…</div>';
      try { st.data = await Api.admin(key); } catch (e) { setKey(''); return login(e.message); }
      return draw();
    }
    // มีข้อมูลเดิม: แสดงทันที แล้วดึงข้อมูลล่าสุดมาแทน (กันข้อมูลค้างเมื่อกลับจากหน้าเขต)
    draw();
    try {
      const fresh = await Api.admin(key);
      if (location.hash.startsWith('#/admin') && !document.querySelector('.modal-back')) { st.data = fresh; draw(); }
    } catch (_) {}
  }

  function login(msg) {
    $app.innerHTML = `<div class="wrap"><div class="card login">
      <div class="lock">${ic('lock')}</div><h2>เข้าสู่ระบบผู้ดูแล</h2>
      <p class="muted" style="margin:6px 0 0">ติดตามการตรวจสอบรายชื่อ พิจารณาโรงเรียนที่แจ้งเพิ่ม และการตรวจรับ</p>
      <form id="login-form"><div class="field"><label for="admin-pass">รหัสผ่าน</label>
        <input class="input" type="password" id="admin-pass" autocomplete="current-password" required autofocus></div>
        ${msg ? `<div class="error" style="margin:0">${esc(msg)}</div>` : ''}
        <button class="btn lg" type="submit">${ic('shield')} เข้าสู่ระบบ</button></form></div></div>`;
    const f = $app.querySelector('#login-form');
    f.onsubmit = async e => {
      e.preventDefault();
      const k = f.querySelector('#admin-pass').value;
      const b = f.querySelector('button');
      b.disabled = true; b.textContent = 'กำลังตรวจสอบ…';
      try { st.data = await Api.admin(k); setKey(k); draw(); } catch (ex) { login(ex.message); }
    };
  }

  function enrich() {
    const { areas, today, settings } = st.data;
    areas.forEach(a => {
      a._st = stageOf(a, today, settings);
      a._g = groupOf(a._st);
      a._prov = provinceOf(a);
      a._reg = regionOf(a);
      a._fin = sum(finalAlloc(a));
    });
  }
  const pending = () => st.data.areas.reduce((t, a) => t + (a.verify.pending || 0), 0);

  /* ================================ โครงหน้า ================================ */
  function draw() {
    enrich();
    const { areas, today, settings } = st.data;
    const pend = pending();
    const tab = (k, icon, label, cnt) => `<button class="${st.tab === k ? 'on' : ''}" data-tab="${k}">${ic(icon)} ${label}${cnt ? ` <span class="cnt">${n(cnt)}</span>` : ''}</button>`;
    $app.innerHTML = `
      <section class="hero"><div class="wrap hero-in">
        <span class="eyebrow">${ic('shield')} ผู้ดูแลระบบ · ข้อมูล ณ ${thDate(today)}</span>
        <h1>ติดตามการตรวจสอบรายชื่อและการตรวจรับ</h1>
        <p>${esc(settings.term)} · ${n(areas.length)} เขตพื้นที่ · ${n(sum(areas.map(a => a.school_count)))} โรงเรียนในรายชื่อจัดสรร</p>
        <div class="hero-actions">
          <button class="btn white" id="a-refresh">${ic('refresh')} รีเฟรชข้อมูล</button>
          <button class="btn gold" id="a-export">${ic('download')} ส่งออกรายงาน</button>
          <span class="spacer"></span><button class="btn glass" id="a-logout">${ic('logout')} ออกจากระบบ</button>
        </div>
      </div></section>
      <div class="wrap lift"><div class="card" style="padding-top:8px">
        <div class="tabs" role="tablist">
          ${tab('overview', 'eye', 'ภาพรวม')}${tab('review', 'inbox', 'พิจารณาโรงเรียนแจ้งเพิ่ม', pend)}${tab('areas', 'list', 'ทุกเขตพื้นที่')}${tab('settings', 'settings', 'ตั้งค่ารอบ')}
        </div>
        <div id="tab-body"></div></div></div>`;
    $app.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { st.tab = b.dataset.tab; draw(); });
    $app.querySelector('#a-refresh').onclick = e => App.busy(e.currentTarget, 'กำลังโหลด…', async () => { await reload(); App.toast('อัปเดตข้อมูลล่าสุดแล้ว', true); });
    $app.querySelector('#a-logout').onclick = () => { setKey(''); st.data = null; login(); };
    $app.querySelector('#a-export').onclick = exportMenu;
    ({ overview, review, areas: areasTab, settings: settingsTab })[st.tab]();
  }
  async function reload() { st.data = await Api.admin(getKey()); App.state.init = null; draw(); }
  const body = () => document.getElementById('tab-body');

  /* ================================ ภาพรวม ================================ */
  function overview() {
    const { areas, today, settings } = st.data;
    const total = areas.length;
    const c = { todo: 0, review: 0, ready: 0, done: 0 };
    areas.forEach(a => c[a._g]++);
    const confirmed = areas.filter(a => a.verify.status !== 'none').length;
    const approved = areas.filter(a => a.verify.status === 'approved').length;
    const received = areas.filter(a => a.receipt).length;
    const adds = areas.flatMap(a => a.additions);
    const ac = { pending: 0, approved: 0, rejected: 0 };
    adds.forEach(x => ac[x.status]++);
    const addSets = sum(adds.filter(x => x.status === 'approved').map(x => sum(x.s)));
    const stat = (k, val, sub) => `<button class="stat ${GROUPS[k].cls}" data-g="${k}"><div class="k"><span class="dot">${ic(GROUPS[k].icon)}</span>${GROUPS[k].label}</div><div class="v">${n(val)}</div><div class="s">${sub}</div></button>`;
    const fn = (label, v, sub, color) => `<div><span>${label}</span><b>${n(v)}</b><span> / ${n(total)} เขต</span><div class="bar"><i style="width:${pct(v, total)}%;background:${color}"></i></div><span>${sub}</span></div>`;
    const regions = Object.keys(REGIONS).filter(r => areas.some(a => a._reg === r));
    const follow = areas.filter(a => a._st === 'v_overdue' || a._st === 'v_returned' || a._st === 'r_overdue' || (a.receipt && a.receipt.complete === 'ไม่ครบ'));
    body().innerHTML = `
      <div class="stats" style="grid-template-columns:repeat(4,minmax(0,1fr))">
        ${stat('todo', c.todo, settings.verifyOpen ? 'กำหนดตรวจสอบ ' + thShort(settings.verifyDue) : 'ปิดการตรวจสอบแล้ว')}
        ${stat('review', c.review, n(ac.pending) + ' โรงเรียนรอพิจารณา')}
        ${stat('ready', c.ready, settings.receiveOpen ? 'เปิดตรวจรับแล้ว' : 'ยังไม่เปิดตรวจรับ')}
        ${stat('done', c.done, pct(c.done, total).toFixed(0) + '% ของทั้งหมด')}
      </div>
      <div class="card-h"><h2>ความคืบหน้าแต่ละขั้น</h2></div>
      <div class="funnel" style="margin-bottom:22px">
        ${fn('1. เขตยืนยันรายชื่อแล้ว', confirmed, pct(confirmed, total).toFixed(0) + '%', 'var(--navy)')}
        ${fn('2. มูลนิธิฯ อนุมัติรายชื่อแล้ว', approved, pct(approved, total).toFixed(0) + '%', 'var(--rev)')}
        ${fn('3. ตรวจรับแล้ว', received, pct(received, total).toFixed(0) + '%', 'var(--ok)')}
        <div><span>โรงเรียนที่เขตแจ้งเพิ่ม</span><b>${n(adds.length)}</b><span> โรงเรียน</span>
          <div class="legend" style="margin-top:8px"><span><i style="background:var(--ok)"></i>อนุมัติ ${n(ac.approved)}</span><span><i style="background:var(--rev)"></i>รอ ${n(ac.pending)}</span><span><i style="background:var(--over)"></i>ไม่อนุมัติ ${n(ac.rejected)}</span></div>
          <span>ยอดจัดสรรเพิ่ม ${n(addSets)} ชุด</span></div>
      </div>
      <div class="grid-2">
        <div><div class="card-h"><h3>แยกตามภูมิภาค</h3><span class="sub">ยืนยันรายชื่อแล้ว / ทั้งหมด</span></div>
          ${regions.map(r => { const xs = areas.filter(a => a._reg === r); const cf = xs.filter(a => a.verify.status !== 'none').length; const rc = xs.filter(a => a.receipt).length;
            return `<div class="rbar"><div class="lab"><b>${esc(r)}</b><span>${n(xs.length)} เขต · ตรวจรับแล้ว ${n(rc)}</span></div>
              <div class="bar"><i class="b-ok" style="width:${pct(cf, xs.length)}%"></i></div><div class="val">${n(cf)}/${n(xs.length)}</div></div>`; }).join('')}</div>
        <div class="follow"><div class="card-h"><h3>ต้องติดตาม</h3><span class="sub">${n(follow.length)} เขต</span></div>
          ${follow.length ? `<ul>${follow.slice(0, 10).map(a => `<li><div class="nm"><a href="#/area/${encodeURIComponent(a.area_id)}">${esc(a.name)}</a><span>${stageDetail(a, today, settings)}${a.receipt && a.receipt.complete === 'ไม่ครบ' ? ' · ตรวจรับไม่ครบ' : ''}</span></div>
            ${a.phone ? `<a class="btn ghost sm" href="tel:${esc(a.phone)}">${ic('phone')} ${esc(fmtPhone(a.phone))}</a>` : ''}${badge(a._st, true)}</li>`).join('')}</ul>
            ${follow.length > 10 ? `<div class="count-note">และอีก ${n(follow.length - 10)} เขต · ดูทั้งหมดในแท็บ "ทุกเขตพื้นที่"</div>` : ''}` : `<div class="empty">${ic('check')} ไม่มีเขตที่ต้องติดตาม</div>`}</div>
      </div>`;
    body().querySelectorAll('[data-g]').forEach(b => b.onclick = () => { st.tab = 'areas'; st.stage = b.dataset.g; draw(); });
  }

  /* ================================ พิจารณาโรงเรียนแจ้งเพิ่ม ================================ */
  function review() {
    const { areas } = st.data;
    const list = areas.filter(a => a.additions.length && (st.reviewFilter === 'all' || a.verify.status === 'confirmed' || a.verify.pending));
    body().innerHTML = `
      <div class="toolbar"><div class="seg">
        <button class="${st.reviewFilter === 'pending' ? 'on' : ''}" data-rf="pending">รอพิจารณา (${n(areas.filter(a => a.additions.length && (a.verify.status === 'confirmed' || a.verify.pending)).length)} เขต)</button>
        <button class="${st.reviewFilter === 'all' ? 'on' : ''}" data-rf="all">ทุกเขตที่แจ้งเพิ่ม (${n(areas.filter(a => a.additions.length).length)})</button></div>
        <span class="spacer"></span><span class="muted small">เลือกผลทีละโรงเรียน แล้วกด "อนุมัติรายชื่อ" เพื่อเปิดให้เขตตรวจรับ</span></div>
      ${list.length ? list.map(reviewArea).join('') : `<div class="empty">${ic('check')} ไม่มีรายการที่รอพิจารณา</div>`}`;
    body().querySelectorAll('[data-rf]').forEach(b => b.onclick = () => { st.reviewFilter = b.dataset.rf; review(); });
    list.forEach(a => bindReviewArea(a));
  }

  function decOf(a, x) { return (st.dec[a.area_id] || {})[x.add_id] || { status: x.status, note: x.admin_note || '' }; }

  function reviewArea(a) {
    const v = a.verification || {};
    const items = a.additions.map(x => {
      const dd = decOf(a, x);
      return `<div class="add-item ${dd.status}" data-add="${esc(x.add_id)}">
        <div class="t"><b>${esc(x.name)}</b> <span class="muted">รหัส ${esc(x.code)}</span>
          <div class="meta">${esc([x.tambon && 'ต.' + x.tambon, x.amphoe && 'อ.' + x.amphoe, x.province && 'จ.' + x.province, x.phone && 'โทร. ' + fmtPhone(x.phone)].filter(Boolean).join(' '))} · แจ้งเมื่อ ${thDateTime(x.created_at)}</div>
          <div class="grades">${GRADES.map((g, k) => `<span>${g} ${n(x.s[k])}</span>`).join('')}<span><b>รวม ${n(sum(x.s))} คน</b></span></div>
          ${x.reason ? `<div class="reason">เหตุผล: ${esc(x.reason)}</div>` : ''}
          <input class="input note-in" data-note placeholder="หมายเหตุถึงเขต (ถ้ามี)" value="${esc(dd.note)}"></div>
        <div class="side"><div class="decide">
          <button type="button" data-d="approved" class="ap ${dd.status === 'approved' ? 'on' : ''}">${ic('check')} อนุมัติ</button>
          <button type="button" data-d="rejected" class="rj ${dd.status === 'rejected' ? 'on' : ''}">${ic('x')} ไม่อนุมัติ</button>
          <button type="button" data-d="pending" class="pd ${dd.status === 'pending' ? 'on' : ''}">รอ</button></div></div>
      </div>`;
    }).join('');
    const sv = a.verify.status;
    return `<section class="review-area" data-area="${esc(a.area_id)}">
      <header><b>${esc(a.name)}</b>${badge(a._st, true)}<span class="muted small">ยืนยันโดย ${esc(v.name || '–')} (${esc(v.position || '')}) · ${esc(fmtPhone(v.phone))} · ${thDateTime(v.confirmed_at)}</span>
        <span class="spacer"></span><a class="act" href="#/area/${encodeURIComponent(a.area_id)}">${ic('eye')} ดูหน้าเขต</a></header>
      ${v.note ? `<div class="notice info" style="margin:12px 16px 0">${ic('inbox')}<div><b>หมายเหตุจากเขต</b><p>${esc(v.note)}</p></div></div>` : ''}
      <div class="rbody">${items}</div>
      <footer><button class="btn ghost sm" type="button" data-all="approved">${ic('check')} อนุมัติทุกรายการ</button>
        <input class="input" data-anote placeholder="ข้อความถึงเขต (ใช้เมื่อส่งกลับหรืออนุมัติ)" style="flex:1;min-width:220px" value="${esc(sv === 'returned' ? v.review_note || '' : '')}">
        <button class="btn ghost" type="button" data-mode="save">บันทึกผล</button>
        <button class="btn ghost" type="button" data-mode="return">${ic('send')} ส่งกลับให้เขตแก้ไข</button>
        <button class="btn gold" type="button" data-mode="finalize">${ic('check')} อนุมัติรายชื่อ</button></footer>
    </section>`;
  }

  function bindReviewArea(a) {
    const sec = body().querySelector(`[data-area="${a.area_id}"]`);
    if (!sec) return;
    const map = st.dec[a.area_id] = st.dec[a.area_id] || {};
    a.additions.forEach(x => { if (!map[x.add_id]) map[x.add_id] = { status: x.status, note: x.admin_note || '' }; });
    const paint = () => {
      sec.querySelectorAll('[data-add]').forEach(el => {
        const dd = map[el.dataset.add];
        el.className = 'add-item ' + dd.status;
        el.querySelectorAll('[data-d]').forEach(b => b.classList.toggle('on', b.dataset.d === dd.status));
      });
      const left = Object.values(map).filter(d => d.status === 'pending').length;
      const fin = sec.querySelector('[data-mode="finalize"]');
      fin.disabled = left > 0;
      fin.title = left ? `ยังมี ${left} รายการที่ยังไม่ได้พิจารณา` : '';
    };
    sec.querySelectorAll('[data-add]').forEach(el => {
      el.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { map[el.dataset.add].status = b.dataset.d; paint(); });
      el.querySelector('[data-note]').oninput = e => { map[el.dataset.add].note = e.target.value; };
    });
    sec.querySelector('[data-all]').onclick = () => { Object.values(map).forEach(d => { d.status = 'approved'; }); paint(); };
    sec.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => {
      const mode = b.dataset.mode;
      const note = sec.querySelector('[data-anote]').value.trim();
      const decisions = Object.keys(map).map(id => ({ add_id: id, status: map[id].status, note: map[id].note }));
      const ap = decisions.filter(x => x.status === 'approved').length, rj = decisions.filter(x => x.status === 'rejected').length;
      const run = async () => {
        App.wait('กำลังบันทึกผลพิจารณา…');
        try {
          st.data = await Api.review(getKey(), { areaId: a.area_id, mode, decisions, note });
          delete st.dec[a.area_id];
          App.state.init = null;
          App.closeModal();
          draw();
          App.toast({ save: 'บันทึกผลแล้ว', return: 'ส่งกลับให้เขตแก้ไขแล้ว', finalize: 'อนุมัติรายชื่อแล้ว เขตตรวจรับได้' }[mode], true);
        } catch (e) { App.error(e); }
      };
      if (mode === 'save') return run();
      App.modal({
        tone: mode === 'finalize' ? 'ok' : 'late', icon: mode === 'finalize' ? 'check' : 'send',
        title: mode === 'finalize' ? 'อนุมัติรายชื่อของ ' + esc(a.name) + '?' : 'ส่งกลับให้ ' + esc(a.name) + ' แก้ไข?',
        lead: mode === 'finalize' ? `อนุมัติ ${n(ap)} โรงเรียน · ไม่อนุมัติ ${n(rj)} โรงเรียน · หลังอนุมัติ ยอดตรวจรับของเขตจะรวมโรงเรียนที่อนุมัติ` : 'เขตจะแก้ไขรายการแจ้งเพิ่มแล้วยืนยันใหม่ได้',
        body: note ? `<div class="sum-list"><div><span>ข้อความถึงเขต</span><b>${esc(note)}</b></div></div>` : '',
        actions: [{ label: 'ยกเลิก', cls: 'ghost' }, { label: mode === 'finalize' ? 'อนุมัติรายชื่อ' : 'ส่งกลับ', cls: 'gold', onClick: run }]
      });
    });
    paint();
  }

  /* ================================ ทุกเขต ================================ */
  function filtered() {
    const q = st.q.trim().toLowerCase();
    return st.data.areas.filter(a => (!st.region || a._reg === st.region) && (!st.stage || a._g === st.stage) &&
      (!q || [a.name, a._prov, a.area_id, a.verification && a.verification.name, a.receipt && a.receipt.receiver_name].join(' ').toLowerCase().includes(q)));
  }

  function areasTab() {
    const regions = Object.keys(REGIONS).filter(r => st.data.areas.some(a => a._reg === r));
    body().innerHTML = `
      <div class="toolbar">
        <div class="search-box">${ic('search')}<input type="search" class="input" id="a-q" placeholder="ค้นหาเขต / จังหวัด / ชื่อผู้ยืนยัน" value="${esc(st.q)}"></div>
        <select id="a-region" aria-label="ภูมิภาค"><option value="">ทุกภูมิภาค</option>${regions.map(r => `<option ${st.region === r ? 'selected' : ''}>${esc(r)}</option>`).join('')}</select>
        <select id="a-stage" aria-label="ขั้นตอน"><option value="">ทุกขั้นตอน</option>${Object.keys(GROUPS).map(k => `<option value="${k}" ${st.stage === k ? 'selected' : ''}>${GROUPS[k].label}</option>`).join('')}</select>
        <label class="small row" style="gap:6px;cursor:pointer"><input type="checkbox" class="chk" id="a-pin" ${st.showPin ? 'checked' : ''}> แสดงรหัสยืนยัน</label>
      </div><div id="a-list"></div>`;
    const q = body().querySelector('#a-q');
    q.oninput = () => { st.q = q.value; list(); };
    body().querySelector('#a-region').onchange = e => { st.region = e.target.value; list(); };
    body().querySelector('#a-stage').onchange = e => { st.stage = e.target.value; list(); };
    body().querySelector('#a-pin').onchange = e => { st.showPin = e.target.checked; list(); };
    list();
  }

  function list() {
    const { today, settings } = st.data;
    const rows = filtered();
    const el = document.getElementById('a-list');
    el.innerHTML = `<div class="table-wrap scroll-y" style="max-height:720px"><table class="data">
      <thead><tr><th>ที่</th><th>เขตพื้นที่</th><th class="num">รร.</th><th class="num">ชุด</th><th>ยืนยันรายชื่อ</th><th class="num">แจ้งเพิ่ม</th><th>ตรวจรับ</th><th>สถานะ</th>${st.showPin ? '<th>รหัส</th>' : ''}</tr></thead>
      <tbody>${rows.map((a, i) => {
        const v = a.verification, r = a.receipt, vs = a.verify;
        return `<tr><td class="muted">${i + 1}</td>
          <td><a href="#/area/${encodeURIComponent(a.area_id)}" style="font-weight:600;text-decoration:none;white-space:nowrap">${esc(a.name)}</a><span class="sub">${esc(a._reg)} · ${esc(a.area_id)}</span>
            <div class="acts"><a class="act" href="#/area/${encodeURIComponent(a.area_id)}">${ic('eye')} ดู</a>
              <button class="act" data-pv="${esc(a.area_id)}">${ic('download')} แบบยืนยัน</button>
              ${vs.status === 'approved' ? `<button class="act" data-pr="${esc(a.area_id)}">${ic('download')} ใบตรวจรับ</button>` : ''}
              ${vs.status === 'approved' && !r ? `<button class="act danger" data-reopen="${esc(a.area_id)}">${ic('edit')} เปิดให้แก้ไขรายชื่อ</button>` : ''}
              ${r ? `<button class="act danger" data-cancel="${esc(a.area_id)}">${ic('x')} ยกเลิกการตรวจรับ</button>` : ''}</div></td>
          <td class="num">${n(a.school_count + (vs.approved || 0))}</td><td class="num">${n(a._fin)}</td>
          <td class="nw">${v ? `${thShort(v.confirmed_at)}<span class="sub">${esc(v.name)}</span><span class="sub nw">${ic('phone')} ${esc(fmtPhone(v.phone))}</span>` : (a.phone ? `<span class="sub nw">สำนักงาน ${esc(fmtPhone(a.phone))}</span>` : '–')}</td>
          <td class="num">${vs.added ? `${n(vs.added)}<span class="sub">อ.${n(vs.approved)} · รอ ${n(vs.pending)}</span>` : '–'}</td>
          <td class="nw">${r ? `${thShort(r.receive_date)}<span class="sub">${esc(r.receiver_name)}</span>${r.short_total ? `<span class="sub" style="color:var(--over)">ขาด ${n(r.short_total)} ชุด</span>` : ''}` : '–'}</td>
          <td>${badge(a._st)}<span class="sub">${stageDetail(a, today, settings)}</span></td>
          ${st.showPin ? `<td><span class="pin">${esc(a.pin)}</span></td>` : ''}</tr>`;
      }).join('') || '<tr><td colspan="9" class="empty">ไม่พบรายการ</td></tr>'}</tbody></table></div>
      <div class="count-note">แสดง ${n(rows.length)} เขต · ${n(sum(rows.map(a => a._fin)))} ชุด</div>`;
    const areaData = async id => AreaUtil.prepArea(await Api.area(id));
    el.querySelectorAll('[data-pv]').forEach(b => b.onclick = () => App.busy(b, '…', async () => Pdf.verifyDoc(await areaData(b.dataset.pv))));
    el.querySelectorAll('[data-pr]').forEach(b => b.onclick = () => App.busy(b, '…', async () => Pdf.receiptDoc(await areaData(b.dataset.pr))));
    el.querySelectorAll('[data-cancel]').forEach(b => b.onclick = () => confirmAct('ยกเลิกการตรวจรับ?', b.dataset.cancel, 'ข้อมูลการตรวจรับจะถูกลบ (ยังมีบันทึกในประวัติ)', () => Api.cancelReceipt(getKey(), b.dataset.cancel)));
    el.querySelectorAll('[data-reopen]').forEach(b => b.onclick = () => confirmAct('เปิดให้เขตแก้ไขรายชื่อ?', b.dataset.reopen, 'สถานะจะกลับเป็น "ส่งกลับให้แก้ไข" เขตต้องยืนยันรายชื่อใหม่', () => Api.review(getKey(), { areaId: b.dataset.reopen, mode: 'reopen' })));
  }

  function confirmAct(title, id, lead, fn) {
    const a = st.data.areas.find(x => x.area_id === id);
    App.modal({ tone: 'late', icon: 'alert', title, lead: esc(a.name) + ' · ' + lead, actions: [{ label: 'ไม่ใช่', cls: 'ghost' }, { label: 'ยืนยัน', cls: 'danger', onClick: async () => {
      App.wait('กำลังดำเนินการ…');
      try { st.data = await fn(); App.state.init = null; App.closeModal(); draw(); App.toast('ดำเนินการแล้ว', true); } catch (e) { App.error(e); }
    } }] });
  }

  /* ================================ ตั้งค่ารอบ ================================ */
  function settingsTab() {
    const s = st.data.settings;
    body().innerHTML = `
      <p class="muted" style="margin-top:0">การเปลี่ยนแปลงมีผลทันทีกับทุกเขต ค่าอื่น ๆ (ชื่อระบบ รหัสผ่าน จำนวนเล่มต่อชุด) แก้ได้ในแผ่น Settings ของ Google Sheet</p>
      <div class="set-grid">
        <div class="box"><h3>${ic('list')} ขั้นที่ 1 · ตรวจสอบรายชื่อ</h3>
          <label class="switch"><input type="checkbox" id="s-vopen" ${s.verifyOpen ? 'checked' : ''}><i></i> เปิดให้เขตตรวจสอบรายชื่อ / แจ้งโรงเรียนตกหล่น</label>
          <div class="field"><label for="s-vdue">วันสุดท้ายของการตรวจสอบ</label><input class="input" type="date" id="s-vdue" value="${esc(s.verifyDue)}"></div></div>
        <div class="box"><h3>${ic('box')} ขั้นที่ 3 · ตรวจรับสมุดใบงาน</h3>
          <label class="switch"><input type="checkbox" id="s-ropen" ${s.receiveOpen ? 'checked' : ''}><i></i> เปิดให้เขตบันทึกตรวจรับ (เปิดเมื่อเริ่มจัดส่ง)</label>
          <div class="field"><label for="s-rdue">กำหนดส่งมอบถึงเขต (ใช้ตัดสินตามกำหนด / ล่าช้า)</label><input class="input" type="date" id="s-rdue" value="${esc(s.receiveDue)}"></div></div>
        <div class="box"><h3>${ic('lock')} ความปลอดภัย</h3>
          <label class="switch"><input type="checkbox" id="s-pin" ${s.requirePin ? 'checked' : ''}><i></i> เขตต้องใส่รหัสยืนยัน 6 หลัก</label>
          <span class="muted small">ดูรหัสของแต่ละเขตได้ที่แท็บ "ทุกเขตพื้นที่" → แสดงรหัสยืนยัน</span></div>
      </div>
      <div class="row" style="margin-top:18px"><button class="btn gold" id="s-save">${ic('check')} บันทึกการตั้งค่า</button></div>`;
    body().querySelector('#s-save').onclick = async () => {
      const g = id => body().querySelector(id);
      const values = { VERIFY_OPEN: g('#s-vopen').checked, VERIFY_DUE_DATE: g('#s-vdue').value, RECEIVE_OPEN: g('#s-ropen').checked, RECEIVE_DUE_DATE: g('#s-rdue').value, REQUIRE_PIN: g('#s-pin').checked };
      App.wait('กำลังบันทึกการตั้งค่า…');
      try { st.data = await Api.settings(getKey(), values); App.state.init = null; App.closeModal(); draw(); App.toast('บันทึกการตั้งค่าแล้ว', true); } catch (e) { App.error(e); }
    };
  }

  /* ================================ ส่งออก ================================ */
  function exportMenu() {
    enrich();
    const { areas, today, settings } = st.data;
    const rows = st.tab === 'areas' ? filtered() : areas;
    const fl = st.tab === 'areas' ? [st.region, st.stage && GROUPS[st.stage].label, st.q && `ค้นหา "${st.q}"`].filter(Boolean).join(' · ') : '';
    const adds = rows.flatMap(a => a.additions.map(x => Object.assign({ area_name: a.name, area_id: a.area_id }, x)));
    const verified = rows.filter(a => a.verify.status !== 'none');
    const got = rows.filter(a => a.receipt);
    const opt = (k, icon, title, desc, count) => `<button class="exp-opt" data-k="${k}" ${count ? '' : 'disabled'}><span class="dot">${ic(icon)}</span><span><b>${title}</b><small>${desc}</small></span><span class="cnt">${n(count)}</span></button>`;
    const m = App.modal({
      tone: 'ask', icon: 'download', title: 'ส่งออกรายงาน', wide: true, lead: fl ? 'ใช้ตัวกรองปัจจุบัน: ' + esc(fl) : 'ข้อมูลทุกเขตพื้นที่',
      body: `<div class="exp-list">
        ${opt('sum', 'sheet', 'รายงานสรุปทุกเขต (PDF)', 'สถานะการยืนยันรายชื่อและการตรวจรับ · คลิกชื่อเขตใน PDF เพื่อเปิดหน้าเขต', rows.length)}
        ${opt('adds', 'plus', 'รายชื่อโรงเรียนที่แจ้งเพิ่ม (PDF)', 'ทุกสถานะ พร้อมจำนวนนักเรียนรายชั้นและผลพิจารณา', adds.length)}
        ${opt('csvAdds', 'sheet', 'โรงเรียนแจ้งเพิ่มที่อนุมัติ (CSV)', 'ใช้ปรับไฟล์จัดสรร / สั่งพิมพ์เพิ่ม · เปิดด้วย Excel ได้', adds.filter(x => x.status === 'approved').length)}
        ${opt('csv', 'sheet', 'สถานะทุกเขต (CSV)', 'ผู้ยืนยัน ผู้ตรวจรับ ยอดจัดสรร ได้รับจริง ขาด', rows.length)}
        ${opt('bv', 'file', 'แบบยืนยันรายชื่อของเขตที่ยืนยันแล้ว (PDF รวมไฟล์เดียว)', 'โหลดข้อมูลทีละเขต ใช้เวลาประมาณเขตละ 1–3 วินาที', verified.length)}
        ${opt('br', 'file', 'ใบตรวจรับของเขตที่รับแล้ว (PDF รวมไฟล์เดียว)', 'โหลดข้อมูลทีละเขต ใช้เวลาประมาณเขตละ 1–3 วินาที', got.length)}
      </div>`,
      actions: [{ label: 'ปิด', cls: 'ghost' }]
    });
    m.querySelectorAll('.exp-opt').forEach(b => b.onclick = async () => {
      const k = b.dataset.k;
      App.closeModal();
      try {
        if (k === 'sum') { App.wait('กำลังสร้าง PDF…'); await Pdf.summaryDoc({ areas: rows, today, settings, filterLabel: fl }); }
        if (k === 'adds') { App.wait('กำลังสร้าง PDF…'); await Pdf.additionsDoc({ rows: adds, today, settings, filterLabel: fl }); }
        if (k === 'csv') csvAreas(rows);
        if (k === 'csvAdds') csvAdds(adds.filter(x => x.status === 'approved'));
        if (k === 'bv') return bundle(verified, 'verify');
        if (k === 'br') return bundle(got, 'receipt');
        App.closeModal();
        App.toast('ดาวน์โหลดเรียบร้อยแล้ว', true);
      } catch (e) { App.error(e, 'ส่งออกไม่สำเร็จ'); }
    });
  }

  async function bundle(list, kind) {
    let cancelled = false;
    const m = App.modal({
      tone: 'wait', title: 'กำลังเตรียมเอกสาร…', lead: 'กำลังโหลดข้อมูล 0 / ' + n(list.length) + ' เขต', dismiss: false,
      body: '<div class="bar" style="margin:6px 0 4px"><i class="b-ok" id="bp" style="width:0%"></i></div>',
      actions: [{ label: 'ยกเลิก', cls: 'ghost', onClick: () => { cancelled = true; } }]
    });
    const lead = m.querySelector('.lead'), bar = m.querySelector('#bp');
    const set = (t, p) => { lead.textContent = t; bar.style.width = p + '%'; };
    try {
      const out = new Array(list.length);
      let done = 0, next = 0;
      const worker = async () => {
        while (next < list.length && !cancelled) {
          const i = next++;
          out[i] = AreaUtil.prepArea(await Api.area(list[i].area_id));
          set(`กำลังโหลดข้อมูล ${n(++done)} / ${n(list.length)} เขต`, (done / list.length) * 40);
        }
      };
      await Promise.all([worker(), worker(), worker(), worker()]);
      if (cancelled) return;
      m.querySelector('h3').textContent = 'กำลังสร้าง PDF…';
      const name = (kind === 'verify' ? 'แบบยืนยันรายชื่อ_' : 'ใบตรวจรับ_') + st.data.today + '.pdf';
      const prog = (k, t, pg) => set(`สร้างแล้ว ${n(k)} / ${n(t)} เขต (${n(pg)} หน้า)`, 40 + (k / t) * 60);
      const pages = kind === 'verify' ? await Pdf.verifyBundle(out, name, prog) : await Pdf.receiptsBundle(out, name, prog);
      App.closeModal();
      App.toast(`ดาวน์โหลด ${n(list.length)} เขต (${n(pages)} หน้า) เรียบร้อยแล้ว`, true);
    } catch (e) { App.error(e, 'สร้าง PDF ไม่สำเร็จ'); }
  }

  function download(name, lines) {
    const blob = new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const q = v => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const tx = v => v ? '\'' + v : ''; // บังคับเป็นข้อความใน Excel (รหัส/เบอร์โทร)

  function csvAreas(rows) {
    const { today, settings } = st.data;
    const head = ['รหัสเขต', 'เขตพื้นที่', 'จังหวัด', 'ภาค', 'โรงเรียน (รายชื่อเดิม)', 'แจ้งเพิ่ม', 'อนุมัติเพิ่ม', 'รอพิจารณา', 'ไม่อนุมัติ',
      ...GRADES.map(g => 'จัดสรรรวม ' + g), 'จัดสรรรวม (ชุด)', 'สถานะ', 'วันที่ยืนยันรายชื่อ', 'ผู้ยืนยัน', 'ตำแหน่ง', 'โทรศัพท์',
      'วันที่ตรวจรับ', 'การส่งมอบ', 'ผู้ตรวจรับ', 'ตำแหน่งผู้ตรวจรับ', 'โทรผู้ตรวจรับ', ...GRADES.map(g => 'ได้รับจริง ' + g), 'ขาด (ชุด)', 'ผลตรวจนับ'];
    const lines = [head.map(q).join(',')].concat(rows.map(a => {
      const v = a.verification || {}, r = a.receipt || {}, vs = a.verify;
      return [tx(a.area_id), a.name, a._prov, a._reg, a.school_count, vs.added, vs.approved, vs.pending, vs.rejected, ...finalAlloc(a), a._fin,
        STAGE[a._st].label, v.confirmed_at || '', v.name || '', v.position || '', tx(v.phone), r.receive_date || '', r.timing || '',
        r.receiver_name || '', r.position || '', tx(r.phone), ...(r.received || ['', '', '', '', '', '']), r.short_total == null ? '' : r.short_total, r.complete || ''].map(q).join(',');
    }));
    download(`สถานะทุกเขต_${today}.csv`, lines);
  }

  function csvAdds(items) {
    const head = ['รหัสเขต', 'เขตพื้นที่', 'รหัสโรงเรียน', 'โรงเรียน', 'ตำบล', 'อำเภอ', 'จังหวัด', 'เบอร์โทรศัพท์', ...GRADES, 'รวม', ...GRADES.map(g => 'เล่ม ' + g), 'รวมเล่ม', 'เหตุผล', 'ผลพิจารณา', 'หมายเหตุมูลนิธิฯ', 'วันที่แจ้ง'];
    const bps = st.data.settings.booksPerSet;
    const lines = [head.map(q).join(',')].concat(items.map(x => {
      const bk = books(x.s, bps);
      return [tx(x.area_id), x.area_name, tx(x.code), x.name, x.tambon, x.amphoe, x.province, tx(x.phone), ...x.s, sum(x.s), ...bk, sum(bk), x.reason,
        { approved: 'อนุมัติ', rejected: 'ไม่อนุมัติ', pending: 'รอพิจารณา' }[x.status], x.admin_note, x.created_at].map(q).join(',');
    }));
    download(`โรงเรียนแจ้งเพิ่มที่อนุมัติ_${st.data.today}.csv`, lines);
  }

  window.Views.admin = admin;
})();
