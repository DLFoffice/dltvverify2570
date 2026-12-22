/* ติดต่อ Google Apps Script */
(function () {
  const API = ((window.APP_CONFIG || {}).API_URL || '').trim();
  async function call(opts) {
    if (!API) throw new Error('ยังไม่ได้ตั้งค่า API_URL ในไฟล์ js/config.js');
    let res;
    try { res = await fetch(opts.url, opts.init); } catch (e) {
      throw new Error('เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่');
    }
    const data = await res.json().catch(() => null);
    if (!data) throw new Error('เซิร์ฟเวอร์ตอบกลับผิดรูปแบบ (ตรวจสอบการ Deploy ของ Apps Script)');
    if (!data.ok) throw new Error(data.error || 'เกิดข้อผิดพลาด');
    return data;
  }
  const get = params => call({ url: API + '?' + new URLSearchParams(params), init: { redirect: 'follow' } });
  // ส่งแบบ text/plain เพื่อไม่ให้เกิด CORS preflight กับ Apps Script
  const post = body => call({ url: API, init: { method: 'POST', redirect: 'follow', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) } });

  window.Api = {
    configured: !!API,
    init: () => get({ action: 'init' }),
    area: id => get({ action: 'area', id }),
    verify: b => post(Object.assign({ action: 'verify' }, b)),
    receive: b => post(Object.assign({ action: 'receive' }, b)),
    admin: key => post({ action: 'admin', adminKey: key }),
    review: (key, b) => post(Object.assign({ action: 'review', adminKey: key }, b)),
    settings: (key, values) => post({ action: 'settings', adminKey: key, values }),
    cancelReceipt: (key, areaId) => post({ action: 'cancelReceipt', adminKey: key, areaId })
  };
})();
