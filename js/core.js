/* ตัวช่วยกลาง: popup, toast, ปุ่มกำลังทำงาน */
(function () {
  const { esc, ic } = window.U;
  const $app = document.getElementById('app');
  const App = window.App = {
    state: { init: null, q: '', stage: '', region: '' },
    toast(msg, ok) {
      const t = document.getElementById('toast');
      t.innerHTML = (ok ? ic('check') : '') + esc(msg);
      t.hidden = false;
      clearTimeout(App._t);
      App._t = setTimeout(() => { t.hidden = true; }, 3800);
    },
    fail(err) {
      const noCfg = !Api.configured;
      $app.innerHTML = `<div class="wrap"><div class="card" style="margin-top:28px">
        <div class="card-h">${ic('alert')}<h2>${noCfg ? 'ยังไม่ได้เชื่อมต่อระบบ' : 'โหลดข้อมูลไม่สำเร็จ'}</h2></div>
        <div class="error" style="margin-top:0">${esc(err.message || err)}</div>
        <p class="muted">${noCfg ? 'ผู้ดูแลต้องใส่ URL ของ Apps Script ใน js/config.js (ดูคู่มือใน README.md)' : 'ตรวจสอบการเชื่อมต่ออินเทอร์เน็ต แล้วลองใหม่อีกครั้ง'}</p>
        <button class="btn ghost" onclick="location.reload()">${ic('refresh')} ลองใหม่</button></div></div>`;
    },
    async loadInit(force) {
      if (!App.state.init || force) App.state.init = await Api.init();
      return App.state.init;
    },
    /** popup กลางจอ: tone = ok | late | err | ask | wait */
    modal({ tone = 'ask', icon, title, lead, body = '', actions = [], dismiss = true, wide = false }) {
      App.closeModal();
      const back = document.createElement('div');
      back.className = 'modal-back';
      back.innerHTML = `<div class="modal ${tone} ${wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-labelledby="m-title">
        <div class="modal-top">${tone === 'wait' ? '<div class="spinner"></div>' : `<div class="modal-icon">${ic(icon || 'check')}</div>`}
          <h3 id="m-title">${title}</h3>${lead ? `<p class="lead">${lead}</p>` : ''}</div>
        ${body ? `<div class="modal-body">${body}</div>` : ''}
        ${actions.length ? `<div class="modal-actions">${actions.map((a, i) => `<button class="btn ${a.cls || ''}" data-i="${i}" type="button">${a.label}</button>`).join('')}</div>` : '<div style="height:18px"></div>'}
      </div>`;
      document.body.appendChild(back);
      document.body.style.overflow = 'hidden';
      back.querySelectorAll('[data-i]').forEach(b => b.onclick = () => {
        const a = actions[b.dataset.i];
        if (a.keepOpen) a.onClick && a.onClick(b, back); else { App.closeModal(); a.onClick && a.onClick(b); }
      });
      if (dismiss) {
        back.onclick = e => { if (e.target === back) App.closeModal(); };
        App._esc = e => { if (e.key === 'Escape') App.closeModal(); };
        document.addEventListener('keydown', App._esc);
      }
      const first = back.querySelector('.modal-body input, .modal-body select, .modal-body textarea');
      (first || back.querySelector('.modal-actions .btn:last-child') || back).focus();
      return back;
    },
    closeModal() {
      document.querySelectorAll('.modal-back').forEach(m => m.remove());
      document.body.style.overflow = '';
      if (App._esc) { document.removeEventListener('keydown', App._esc); App._esc = null; }
    },
    wait(title, lead) { return App.modal({ tone: 'wait', title, lead: lead || 'กรุณารอสักครู่ และอย่าปิดหน้านี้', dismiss: false }); },
    error(e, title) { App.modal({ tone: 'err', icon: 'alert', title: title || 'ดำเนินการไม่สำเร็จ', lead: esc(e.message || e), actions: [{ label: 'ตกลง' }] }); },
    async busy(btn, label, fn) {
      const html = btn.innerHTML;
      btn.disabled = true;
      btn.innerHTML = label;
      try { await fn(); } catch (e) { App.toast(e.message); }
      btn.disabled = false;
      btn.innerHTML = html;
    }
  };
})();
