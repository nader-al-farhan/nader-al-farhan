/* ========== 4) الاجتماعات والمحاضر ========== */
const toMin = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
function clashes(mt) { return S.meetings.filter(x => x.id !== mt.id && x.date === mt.date && !(toMin(x.time) + x.dur <= toMin(mt.time) || toMin(mt.time) + mt.dur <= toMin(x.time))); }
function vAgenda() {
  const days = Array.from({ length: 7 }, (_, k) => addDays(today(), k));
  const past = S.meetings.filter(m => m.date < today()).sort((a, b) => b.date.localeCompare(a.date));
  return `<div class="hd"><div><h1>الاجتماعات والمحاضر</h1><p class="mut">جدول الأسبوع للإدارة العليا، مع كشف التعارض في المواعيد، وجدول أعمال لكل اجتماع، ومحضر تُستخرج منه القرارات والإجراءات تلقائيًا إلى المهام.</p></div>
  <button type="button" class="y" data-act="newMeeting">اجتماع جديد</button></div>
  <div class="grid g3">${days.map(d => { const ms = S.meetings.filter(m => m.date === d).sort((a, b) => a.time.localeCompare(b.time)); return `<div class="card" ${isWeekend(parseD(d)) ? 'style="background:var(--soft)"' : ''}><h3><span>${dG(d)}</span><small>${dH(d)}</small></h3>${isWeekend(parseD(d)) ? '<small class="mut">عطلة نهاية الأسبوع</small>' : ''}<div class="list">${ms.map(m => mtRow(m)).join('') || (isWeekend(parseD(d)) ? '' : '<small class="mut">لا اجتماعات</small>')}</div></div>`; }).join('')}</div>
  <h2 style="margin:24px 0 10px">اجتماعات سابقة</h2><div class="card"><div class="list">${past.map(m => mtRow(m, true)).join('') || '<div class="empty">لا اجتماعات سابقة</div>'}</div></div>`;
}
function mtRow(m, past) {
  const cl = clashes(m);
  return `<div class="li"><span class="dot ${cl.length ? 'r' : m.agenda.length ? 'g' : 'a'}"></span><div class="grow"><a href="#agenda" data-meet="${m.id}"><b>${m.time}</b> ${esc(m.title)}</a><br><small>${esc(m.place)} · ${m.dur} دقيقة${past ? ' · ' + dG(m.date) : ''}</small>
  ${cl.length ? `<br><span class="tag t-r">تعارض مع: ${esc(cl[0].title)}</span>` : ''}${!m.agenda.length && !past ? '<br><span class="tag t-a">بلا جدول أعمال</span>' : ''}${m.minutes ? ' <span class="tag t-g">محضر</span>' : ''}</div></div>`;
}
function openMeeting(id) {
  const m = S.meetings.find(x => x.id === id); if (!m) return;
  dlg(dlgHead(esc(m.title)) + `<p class="mut">${dG(m.date)} · ${dH(m.date)} · ${m.time} · ${m.dur} دقيقة · ${esc(m.place)}<br>الحضور: ${esc(m.att)}</p>
  <h3 style="margin:12px 0 6px">جدول الأعمال</h3><ol>${m.agenda.map(a => `<li>${esc(a)}</li>`).join('')}</ol>
  <form id="fAg" class="row"><input name="a" placeholder="بند جديد" style="flex:1"><button>إضافة بند</button><button type="button" id="autoAg">اقتراح من البيانات</button></form>
  <h3 style="margin:14px 0 6px">المحضر</h3><p class="mut" style="font-size:14px">اكتب كل قرار بسطر يبدأ بـ «قرار:» وكل إجراء بسطر يبدأ بـ «إجراء:» مع @المسؤول و«بتاريخ YYYY-MM-DD» أو «غدًا» أو «بعد N أيام».</p>
  <textarea id="mins" style="min-height:150px">${esc(m.minutes)}</textarea>
  <div class="row" style="margin-top:8px"><button type="button" id="tplMin">قالب محضر</button><button type="button" class="p" id="saveMin">حفظ واستخراج الإجراءات</button><button type="button" id="copyMin">نسخ المحضر</button><button type="button" id="aiMin">المحضر الذكي</button><button type="button" class="d" id="delMt">حذف الاجتماع</button></div>`, d => {
    d.querySelector('#fAg').onsubmit = e => { e.preventDefault(); const a = formData(e.target).a.trim(); if (!a) return; snap(); m.agenda.push(a); log('إضافة بند جدول أعمال', m.title); save(); render(); openMeeting(id); };
    d.querySelector('#autoAg').onclick = () => {
      snap(); const add = [];
      const crit = allDeadlines().filter(x => daysLeft(x.date) <= 7).slice(0, 3).map(x => 'موعد: ' + x.t + ' — ' + x.m.title);
      const ap = AP().filter(a => a.status === 'معلق').slice(0, 2).map(a => 'اعتماد: ' + a.subject);
      const inn = S.intake.filter(i => i.stage < 5).length; if (inn) add.push(`طلبات الخدمة الجديدة (${inn})`);
      [...crit, ...ap, ...add].forEach(x => { if (!m.agenda.includes(x)) m.agenda.push(x); });
      log('اقتراح جدول أعمال من البيانات', m.title); save(); render(); openMeeting(id);
    };
    d.querySelector('#tplMin').onclick = () => { const t = d.querySelector('#mins'); t.value = `محضر: ${m.title}\nالتاريخ: ${dG(m.date)} (${dH(m.date)}) — ${m.time}\nالحضور: ${m.att}\n\n${m.agenda.map((a, k) => `البند ${k + 1}: ${a}\nالنقاش: \n`).join('\n')}\nقرار: \nإجراء:  @السكرتير التنفيذي غدًا`; };
    d.querySelector('#saveMin').onclick = () => {
      const txt = d.querySelector('#mins').value; snap(); m.minutes = txt; m.done = m.date <= today();
      const acts = parseActions(txt, m.title); acts.forEach(t => S.tasks.unshift(t));
      const dec = txt.split('\n').filter(l => l.trim().startsWith('قرار:') && l.trim().length > 6).length;
      log('حفظ محضر اجتماع', m.title, true, `${dec} قرار، ${acts.length} إجراء`); closeDlg(); commit(`حُفظ المحضر: ${dec} قرار، و${acts.length} مهمة أُنشئت`);
    };
    d.querySelector('#aiMin').onclick = () => { sub.ai = Object.assign(sub.ai || {}, { t: 'minutes', mt: id }); go('ai'); };
    d.querySelector('#copyMin').onclick = () => copyText(d.querySelector('#mins').value);
    d.querySelector('#delMt').onclick = () => { snap(); S.meetings = S.meetings.filter(x => x.id !== id); log('حذف اجتماع', m.title); closeDlg(); commit('حُذف الاجتماع'); };
  });
}
function parseDue(s) {
  let mt = s.match(/(\d{4}-\d{2}-\d{2})/); if (mt) return mt[1];
  if (/اليوم/.test(s)) return today(); if (/غدا|غدًا|غداً/.test(s)) return addDays(today(), 1);
  mt = s.match(/بعد\s*(\d+)\s*(يوم|أيام|ايام)/); if (mt) return addDays(today(), +mt[1]);
  mt = s.match(/بعد\s*(\d+)\s*(أسبوع|اسبوع|أسابيع)/); if (mt) return addDays(today(), 7 * mt[1]);
  return '';
}
function parseOwner(s) { const mt = s.match(/@([^\s،,]+(?:\s[^\s،,@]+)?)/); if (!mt) return ''; const c = mt[1].trim(); return PEOPLE.find(p => p === c || p.startsWith(c) || c.startsWith(p.split(' ')[0]) && p.includes(c.split(' ')[1] || '')) || c; }
function cleanTitle(s) { return s.replace(/^(إجراء|مهمة)\s*:\s*/, '').replace(/@[^\s،,]+(\s(أول|قانوني|التنفيذي|الامتثال|التقاضي|الحوكمة|الظهران))?/g, '').replace(/بتاريخ\s*\d{4}-\d{2}-\d{2}|\d{4}-\d{2}-\d{2}|اليوم|غدًا|غداً|غدا|بعد\s*\d+\s*(يوم|أيام|ايام|أسبوع|اسبوع|أسابيع)/g, '').replace(/\s+/g, ' ').trim(); }
function parseActions(txt, src) {
  return txt.split('\n').map(l => l.trim()).filter(l => l.startsWith('إجراء:')).map(l => ({ id: uid('t'), title: cleanTitle(l), owner: parseOwner(l) || 'السكرتير التنفيذي', due: parseDue(l) || addBD(today(), 3), col: 0, matter: '', src: 'محضر: ' + src })).filter(t => t.title.length > 2);
}
function newMeeting() {
  if (!guard('schedule', 'جدولة اجتماع')) return;
  dlg(dlgHead('اجتماع جديد') + `<form id="fMt" class="fm"><label class="full">العنوان<input name="title" required></label>
  <label>التاريخ<input name="date" type="date" value="${addBD(today(), 1)}" required></label><label>الوقت<input name="time" type="time" value="10:00" required></label>
  <label>المدة (دقيقة)<input name="dur" type="number" value="60" min="15" step="15"></label><label>المكان<select name="place">${opt(['الرياض — قاعة الاجتماعات', 'الظهران — برج الخالدي', 'عن بعد', 'مقر العميل'])}</select></label>
  <label class="full">الحضور<input name="att" value="الرئيس التنفيذي"></label><p class="full mut" id="clashMsg"></p>
  <div class="row full"><button class="p">جدولة</button></div></form>`, d => {
    const f = d.querySelector('#fMt');
    const chk = () => { const v = formData(f); const c = clashes({ id: '', date: v.date, time: v.time || '00:00', dur: +v.dur || 60 }); const wk = v.date && isWeekend(parseD(v.date)); d.querySelector('#clashMsg').innerHTML = (c.length ? `<span class="warn">يتعارض مع: ${esc(c.map(x => x.time + ' ' + x.title).join('، '))}</span> ` : '') + (wk ? '<span class="warn">التاريخ يوافق عطلة نهاية الأسبوع</span>' : '') || (v.date ? `<span class="tag t-g">لا تعارض</span> ${dH(v.date)}` : ''); };
    f.oninput = chk; chk();
    f.onsubmit = e => { e.preventDefault(); const v = formData(f); snap(); const mt = { id: uid('mt'), title: v.title, date: v.date, time: v.time, dur: +v.dur, place: v.place, att: v.att, agenda: [], minutes: '', done: false }; S.meetings.push(mt); log('جدولة اجتماع', v.title, true, v.date + ' ' + v.time); closeDlg(); commit('جُدول الاجتماع'); openMeeting(mt.id); };
  });
}

/* ========== 5) الصادر والوارد والقوالب ========== */
const TPL = {
  engage: { n: 'خطاب تكليف', ar: 'السادة/ {client}          المحترمين\nالسلام عليكم ورحمة الله وبركاته،\n\nالموضوع: خطاب تكليف — {matter}\n\nإشارة إلى طلبكم، يسرنا تأكيد قبول التكليف في مسار «{track}» عن طريق مكتبنا في {office}، وفق النطاق التالي:\n1. نطاق العمل: ................................\n2. الأتعاب: {fee}، وفق عرض الأتعاب المعتمد.\n3. السرية: نلتزم بالمحافظة على سرية جميع المعلومات والمستندات.\n4. تعارض المصالح: أُجري الفحص ولم يظهر ما يمنع قبول التكليف.\n\nنأمل التكرم بالتوقيع على هذا الخطاب وإعادته إيذانًا ببدء العمل.\n\nوتقبلوا خالص التحية،', en: 'To: {client}\n\nRe: Engagement Letter — {matter}\n\nFurther to your request, we are pleased to confirm our engagement under the "{track}" practice through our {office} office.\n1. Scope: ................................\n2. Fees: {fee}, per the approved fee proposal.\n3. Confidentiality: all information and documents will be kept strictly confidential.\n4. Conflicts: a conflict check was completed with no impediment found.\n\nKindly countersign and return this letter to commence the work.\n\nYours sincerely,' },
  hearing: { n: 'إشعار بموعد', ar: 'السادة/ {client}          المحترمين\nالسلام عليكم ورحمة الله وبركاته،\n\nالموضوع: إشعار بموعد — {matter}\n\nنحيطكم علمًا بأن موعد «{event}» محدد بتاريخ {date}، ونأمل تزويدنا بأي مستندات أو معلومات إضافية قبل الموعد بثلاثة أيام عمل على الأقل.\n\nوتقبلوا خالص التحية،', en: 'To: {client}\n\nRe: Notice of upcoming date — {matter}\n\nPlease note that "{event}" is scheduled for {date}. Kindly provide any further documents at least three business days in advance.\n\nYours sincerely,' },
  reply: { n: 'رد أولي على طلب خدمة', ar: 'السادة/ {client}          المحترمين\n\nنشكر لكم تواصلكم مع مسارات قانونية. استلمنا طلبكم بشأن «{matter}»، وسيتواصل معكم الفريق المختص بعد استكمال فحص تعارض المصالح، مع قائمة المستندات المطلوبة وعرض الأتعاب قبل بدء العمل.\n\nوتقبلوا خالص التحية،', en: 'Dear {client},\n\nThank you for contacting Legal Tracks. We have received your request regarding "{matter}". Following our conflict check, the relevant team will contact you with the required documents and a fee proposal before any work begins.\n\nKind regards,' },
  invite: { n: 'دعوة اجتماع', ar: 'السادة/ {client}          المحترمين\n\nيسرنا دعوتكم إلى اجتماع بشأن «{matter}» بتاريخ {date}، ونرفق جدول الأعمال المقترح. نأمل تأكيد الحضور.\n\nوتقبلوا خالص التحية،', en: 'Dear {client},\n\nWe are pleased to invite you to a meeting on "{matter}" on {date}. The proposed agenda is attached. Kindly confirm your attendance.\n\nKind regards,' }
};
function fillTpl(s, v) { return s.replace(/\{(\w+)\}/g, (_, k) => v[k] || '..........'); }
function showTemplate(key, vars = {}, matter = '') {
  const t = TPL[key]; let lang = 'ar';
  const body = () => fillTpl(t[lang], vars) + '\n\n' + (lang === 'ar' ? 'التاريخ: ' + dG(today()) + ' — ' + dH(today()) : 'Date: ' + today());
  dlg(dlgHead(t.n) + `<div class="tabs"><button type="button" class="on" data-l="ar">العربية</button><button type="button" data-l="en">English</button></div>
  <div class="doc" id="tplBody"></div>
  <div class="row" style="margin-top:10px"><button type="button" id="tplCopy">نسخ</button><button type="button" class="p" id="tplReg">تسجيل كصادر ورفعه للاعتماد</button></div>
  <p class="mut" style="font-size:13.5px">لا يُرسل أي خطاب قبل اعتماد الشريك أو الرئيس التنفيذي، ويُسجل برقم صادر متسلسل.</p>`, d => {
    const draw = () => { const b = d.querySelector('#tplBody'); b.textContent = body(); b.dir = lang === 'ar' ? 'rtl' : 'ltr'; };
    d.querySelectorAll('[data-l]').forEach(b => b.onclick = () => { lang = b.dataset.l; d.querySelectorAll('[data-l]').forEach(x => x.classList.toggle('on', x === b)); draw(); });
    d.querySelector('#tplCopy').onclick = () => copyText(body());
    d.querySelector('#tplReg').onclick = () => { if (!guard('draft', 'تسجيل صادر')) return; snap(); S.seq.out++; const c = { id: uid('c'), dir: 'out', ref: 'ص-2026-' + String(S.seq.out).padStart(4, '0'), date: today(), party: vars.client || '', subject: t.n + (vars.matter ? ' — ' + vars.matter : ''), matter, status: 'بانتظار الاعتماد', body: body() }; S.corr.unshift(c); log('تسجيل صادر بانتظار الاعتماد', c.ref); notify(`الصادر ${c.ref} بانتظار اعتماد الإرسال`, 'a', 'الشريك المسؤول', c.ref); closeDlg(); sub.corr = { f: 'out' }; commit('سُجّل الصادر ' + c.ref); };
    draw();
  });
}
function vCorr() {
  const f = sub.corr?.f || 'all';
  const list = S.corr.filter(c => visT(c) && (f === 'all' || c.dir === f || (f === 'pend' && c.status === 'بانتظار الاعتماد')));
  return `<div class="hd"><div><h1>الصادر والوارد</h1><p class="mut">سجل مراسلات مرقم ومرتبط بالمسائل. لكل وارد مهلة رد ثلاثة أيام عمل، ولكل صادر اعتماد قبل الإرسال. القوالب ثنائية اللغة.</p></div>
  <div class="row"><button type="button" class="y" data-act="newIn">تسجيل وارد</button><button type="button" data-act="tpls">القوالب</button></div></div>
  <div class="tabs">${[['all', 'الكل'], ['in', 'الوارد'], ['out', 'الصادر'], ['pend', 'بانتظار الاعتماد']].map(([k, n]) => `<button type="button" class="${f === k ? 'on' : ''}" data-sub="corr" data-k="f" data-v="${k}">${n}</button>`).join('')}</div>
  <div class="card scroll"><table class="stack"><thead><tr><th>الرقم</th><th>التاريخ</th><th>الجهة</th><th>الموضوع</th><th>المسألة</th><th>الحالة</th><th></th></tr></thead><tbody>
  ${list.map(c => `<tr><td class="num">${esc(c.ref)}</td><td>${dG(c.date)}</td><td>${esc(c.party)}</td><td>${esc(c.subject)}</td><td>${c.matter ? `<a href="#matters" data-matter="${esc(c.matter)}">${esc(c.matter)}</a>` : '—'}</td>
  <td>${c.dir === 'in' ? (c.replied ? '<span class="tag t-g">تم الرد</span>' : `<span class="tag t-${daysLeft(c.due) < 0 ? 'r' : 'a'}">الرد ${relDay(c.due)}</span>`) : `<span class="tag ${c.status === 'مُرسل' ? 't-g' : c.status === 'معتمد' ? 't-b' : c.status === 'مرفوض' ? 't-r' : 't-a'}">${esc(c.status)}</span>`}</td>
  <td class="row">${c.dir === 'in' && !c.replied ? `<button type="button" class="sm" data-cr="reply" data-id="${c.id}">تسجيل الرد</button><button type="button" class="sm" data-cr="ai" data-id="${c.id}">رد ذكي</button>` : ''}${c.dir === 'out' && c.status === 'بانتظار الاعتماد' ? `<button type="button" class="sm" data-cr="ok" data-id="${c.id}">اعتماد</button><button type="button" class="sm d" data-cr="no" data-id="${c.id}">رفض</button>` : ''}${c.dir === 'out' && c.status === 'معتمد' ? `<button type="button" class="sm" data-cr="sent" data-id="${c.id}">تأكيد الإرسال</button>` : ''}${c.body ? `<button type="button" class="sm" data-cr="view" data-id="${c.id}">عرض</button>` : ''}</td></tr>`).join('') || '<tr><td colspan="7"><div class="empty">لا مراسلات</div></td></tr>'}
  </tbody></table></div>`;
}
function corrAct(k, id) {
  const c = S.corr.find(x => x.id === id); if (!c) return;
  if (k === 'ai') { sub.ai = Object.assign(sub.ai || {}, { t: 'draft', dr: { type: 'reply', matter: c.matter, ins: `رد على الوارد ${c.ref} من ${c.party} بشأن: ${c.subject}` } }); return go('ai'); }
  if (k === 'reply') { snap(); c.replied = true; log('تسجيل رد على وارد', c.ref); return commit('سُجّل الرد على ' + c.ref); }
  if (k === 'ok') { if (!guard('send', 'اعتماد إرسال صادر')) return; snap(); c.status = 'معتمد'; c.by = ROLES[S.role].n; log('اعتماد صادر', c.ref); return commit('اعتُمد ' + c.ref + ' — جاهز للإرسال'); }
  if (k === 'no') { if (!guard('send', 'رفض صادر')) return; return askReason('سبب رفض الصادر ' + c.ref, r => { snap(); c.status = 'مرفوض'; c.reason = r; log('رفض صادر', c.ref, true, r); commit('رُفض الصادر'); }); }
  if (k === 'sent') { snap(); c.status = 'مُرسل'; log('تأكيد إرسال صادر', c.ref); return commit('سُجّل إرسال ' + c.ref + ' (الإرسال الفعلي يتم عبر قناة الشركة المعتمدة)'); }
  if (k === 'view') dlg(dlgHead(esc(c.ref) + ' — ' + esc(c.subject)) + `<div class="doc"></div><div class="row" style="margin-top:10px"><button type="button" id="cpB">نسخ</button></div>`, d => { d.querySelector('.doc').textContent = c.body; d.querySelector('#cpB').onclick = () => copyText(c.body); });
}
function askReason(title, cb) {
  dlg(dlgHead(esc(title)) + `<form id="fR" class="fm"><label class="full">السبب المكتوب (إلزامي)<textarea name="r" required></textarea></label><div class="row full"><button class="p">تأكيد</button></div></form>`, d => d.querySelector('#fR').onsubmit = e => { e.preventDefault(); const r = formData(e.target).r.trim(); if (!r) return; closeDlg(); cb(r); });
}
function newIn() {
  if (!guard('create', 'تسجيل وارد')) return;
  dlg(dlgHead('تسجيل وارد') + `<form id="fCi" class="fm"><label>الجهة<input name="party" required></label><label>تاريخ الورود<input name="date" type="date" value="${today()}"></label>
  <label class="full">الموضوع<input name="subject" required></label><label class="full">المسألة المرتبطة<select name="matter">${matterOpts()}</select></label>
  <div class="row full"><button class="p">تسجيل برقم وارد</button></div></form>`, d => d.querySelector('#fCi').onsubmit = e => { e.preventDefault(); const v = formData(e.target); snap(); S.seq.in++; const c = { id: uid('c'), dir: 'in', ref: 'و-2026-' + String(S.seq.in).padStart(4, '0'), date: v.date, party: v.party, subject: v.subject, matter: v.matter, status: 'مسجل', due: addBD(v.date, 3), replied: false }; S.corr.unshift(c); log('تسجيل وارد', c.ref); closeDlg(); commit(`سُجّل ${c.ref} — الرد مستحق ${dG(c.due)}`); });
}
function tplPicker() {
  dlg(dlgHead('مكتبة القوالب') + `<form id="fTp" class="fm"><label>القالب<select name="k">${opt(Object.entries(TPL).map(([k, t]) => [k, t.n]))}</select></label><label>العميل أو الجهة<input name="client" required></label>
  <label class="full">الموضوع أو المسألة<input name="matter"></label><label>التاريخ (اختياري)<input name="date" type="date"></label><label>الأتعاب (اختياري)<input name="fee" type="number"></label>
  <div class="row full"><button class="p">معاينة</button></div></form>`, d => d.querySelector('#fTp').onsubmit = e => { e.preventDefault(); const v = formData(e.target); showTemplate(v.k, { client: v.client, matter: v.matter, date: v.date ? dG(v.date) + ' (' + dH(v.date) + ')' : '', fee: v.fee ? sar(v.fee) : '', event: v.matter, track: '', office: '' }); });
}

/* ========== 6) الموافقات ومصفوفة الصلاحيات ========== */
function vApprovals() {
  const f = sub.approvals?.f || 'معلق';
  const list = AP().filter(a => f === 'all' || a.status === f);
  return `<div class="hd"><div><h1>الموافقات ومصفوفة الصلاحيات</h1><p class="mut">كل طلب يُوجَّه تلقائيًا إلى المعتمِد المختص بحسب المبلغ، والرفض يتطلب سببًا مكتوبًا، وكل محاولة ناجحة أو مرفوضة تُسجل في سجل التدقيق. جرّب تغيير «الدور الحالي» أعلى الصفحة.</p></div>
  <button type="button" class="y" data-act="newAp">طلب موافقة</button></div>
  <div class="grid g2" style="margin-bottom:16px"><div class="card"><h3>مصفوفة تفويض الصلاحيات المالية</h3>
  ${S.doa.map((t, k) => `<div class="map"><span class="num">${k === 0 ? 'حتى ' + sar(t.max) : t.max === Infinity ? 'أكثر من ' + sar(S.doa[k - 1].max) : 'حتى ' + sar(t.max)}</span><span>${esc(t.who)}</span>${t.max !== Infinity ? `<button type="button" class="sm" data-doa="${k}">تعديل</button>` : '<span></span>'}</div>`).join('')}
  <p class="mut" style="font-size:13px">التعديل مقصور على دوري الرئيس التنفيذي ومسؤول الامتثال، ويُسجل.</p></div>
  <div class="card"><h3>بانتظارك أنت (${ROLES[S.role].n})</h3><div class="list">${myApprovals().map(a => `<div class="li"><span class="dot a"></span><div class="grow">${esc(a.subject)}<br><small>${a.amount ? sar(a.amount) : 'بدون مبلغ'} · منذ ${-daysLeft(a.date)} يوم</small></div></div>`).join('') || '<div class="empty">لا شيء بانتظار دورك الحالي</div>'}</div></div></div>
  <div class="tabs">${[['معلق', 'معلقة'], ['معتمد', 'معتمدة'], ['مرفوض', 'مرفوضة'], ['all', 'الكل']].map(([k, n]) => `<button type="button" class="${f === k ? 'on' : ''}" data-sub="approvals" data-k="f" data-v="${k}">${n}</button>`).join('')}</div>
  <div class="card scroll"><table class="stack"><thead><tr><th>الرقم</th><th>الطلب</th><th>المبلغ</th><th>مقدم الطلب</th><th>المعتمِد</th><th>العمر</th><th>القرار</th></tr></thead><tbody>
  ${list.map(a => `<tr><td class="num">${a.id}</td><td>${esc(a.subject)}<br><small>${esc(a.type)}</small></td><td class="num">${a.amount ? sar(a.amount) : '—'}</td><td>${esc(a.req)}</td><td>${esc(approver(a).who)}</td><td>${-daysLeft(a.date)} يوم</td>
  <td>${a.status === 'معلق' ? `<div class="row"><button type="button" class="sm" data-ap="ok" data-id="${a.id}">اعتماد</button><button type="button" class="sm d" data-ap="no" data-id="${a.id}">رفض</button></div>` : `<span class="tag ${a.status === 'معتمد' ? 't-g' : 't-r'}">${a.status}</span><br><small>${esc(a.by || '')} ${a.reason ? '— ' + esc(a.reason) : ''}</small>`}</td></tr>`).join('') || '<tr><td colspan="7"><div class="empty">لا طلبات</div></td></tr>'}
  </tbody></table></div>`;
}
function apAct(k, id) {
  const a = S.approvals.find(x => x.id === id); if (!a) return;
  if (!canApprove(a)) return deny(`${k === 'ok' ? 'اعتماد' : 'رفض'} ${a.id} (${a.amount ? sar(a.amount) : ''}) — المختص: ${approver(a).who}`);
  if (k === 'ok') { snap(); a.status = 'معتمد'; a.by = ROLES[S.role].n; log('اعتماد طلب', a.id, true, a.subject); notify(`اعتُمد ${a.subject}`, 'g', a.req, a.id); return commit('اعتُمد ' + a.id); }
  askReason('سبب رفض ' + a.id, r => { snap(); a.status = 'مرفوض'; a.by = ROLES[S.role].n; a.reason = r; log('رفض طلب', a.id, true, r); notify(`رُفض ${a.subject}: ${r}`, 'r', a.req, a.id); commit('رُفض ' + a.id); });
}
function newAp() {
  if (!guard('create', 'إنشاء طلب موافقة')) return;
  dlg(dlgHead('طلب موافقة') + `<form id="fAp" class="fm"><label>النوع<select name="type">${opt(['مصروف', 'عرض أتعاب', 'خطاب تكليف', 'نشر محتوى', 'تعاقد مع مورد', 'إجازة'])}</select></label><label>المبلغ (ر.س)<input name="amount" type="number" min="0" value="0"></label>
  <label class="full">الوصف<input name="subject" required></label><label class="full">المسألة المرتبطة<select name="matter">${matterOpts()}</select></label><p class="full mut" id="apWho"></p><div class="row full"><button class="p">رفع</button></div></form>`, d => {
    const f = d.querySelector('#fAp'); const w = () => d.querySelector('#apWho').textContent = 'المعتمِد المختص: ' + approver({ amount: +formData(f).amount || 0 }).who; f.oninput = w; w();
    f.onsubmit = e => { e.preventDefault(); const v = formData(f); snap(); S.seq.ap++; const a = { id: 'AP-' + String(S.seq.ap).padStart(3, '0'), type: v.type, subject: v.subject, amount: +v.amount, req: ROLES[S.role].n, date: today(), status: 'معلق', reason: '', matter: v.matter || '' }; S.approvals.unshift(a); notify(`طلب ${a.id} بانتظار ${approver(a).who}`, 'a', approver(a).who, a.id); log('رفع طلب موافقة', a.id); closeDlg(); commit('رُفع ' + a.id + ' إلى ' + approver(a).who); };
  });
}
function editDoa(k) {
  if (!guard('config', 'تعديل مصفوفة الصلاحيات')) return;
  const t = S.doa[k];
  dlg(dlgHead('تعديل الحد') + `<form id="fDo" class="fm"><label>الحد الأعلى (ر.س)<input name="max" type="number" value="${t.max}" min="1000" step="1000"></label><label>المعتمِد<input name="who" value="${esc(t.who)}"></label><label class="full">سبب التعديل (إلزامي)<input name="why" required></label><div class="row full"><button class="p">حفظ</button></div></form>`, d => d.querySelector('#fDo').onsubmit = e => {
    e.preventDefault(); const v = formData(e.target); const mx = +v.max; const prev = S.doa[k - 1], nx = S.doa[k + 1];
    if ((prev && mx <= prev.max) || (nx && nx.max !== Infinity && mx >= nx.max)) return toast('الحد يجب أن يقع بين الحدين المجاورين');
    snap(); log('تعديل مصفوفة الصلاحيات', 'المستوى ' + (k + 1), true, `${sar(t.max)} ← ${sar(mx)} — ${v.why}`); t.max = mx; t.who = v.who; closeDlg(); commit('حُدّثت المصفوفة');
  });
}

/* ========== 7) المهام والمتابعة ========== */
const COLS = ['جديدة', 'قيد التنفيذ', 'بانتظار طرف آخر', 'منجزة'];
function vTasks() {
  const who = sub.tasks?.who || '';
  const ts = S.tasks.filter(t => visT(t) && (!who || t.owner === who));
  const load = PEOPLE.map(p => [p, S.tasks.filter(t => t.owner === p && t.col !== 3).length, S.tasks.filter(t => t.owner === p && t.col !== 3 && t.due && daysLeft(t.due) < 0).length]).filter(x => x[1]);
  const mx = Math.max(1, ...load.map(x => x[1]));
  return `<div class="hd"><div><h1>المهام والمتابعة</h1><p class="mut">لوحة واحدة لما يصدر من الاجتماعات والاستقبال والأتمتة والطلبات اليدوية. اسحب البطاقة بين الأعمدة، أو استخدم الأزرار على الجوال.</p></div>
  <div class="row"><select id="tWho" style="width:auto"><option value="">كل المسؤولين</option>${opt(PEOPLE, who)}</select><button type="button" class="y" data-act="newTask">مهمة جديدة</button></div></div>
  <div class="kan" id="kan">${COLS.map((c, k) => { const x = ts.filter(t => t.col === k).sort((a, b) => (a.due || '9').localeCompare(b.due || '9')); return `<div class="col" data-col="${k}"><h3>${c}<span class="tag">${x.length}</span></h3>${x.map(t => `<div class="tk" draggable="true" data-tk="${t.id}"><b>${esc(t.title)}</b><div class="row"><span class="tag">${esc(t.owner)}</span>${t.due ? `<span class="tag ${k === 3 ? '' : 't-' + dlClass(t.due)}">${dG(t.due)}</span>` : ''}${t.matter ? `<a href="#matters" data-matter="${esc(t.matter)}">${esc(t.matter)}</a>` : ''}</div><div class="row"><small class="mut">${esc(t.src)}</small><span style="margin-inline-start:auto"></span>${k > 0 ? `<button type="button" class="sm" data-mv="${t.id}" data-d="-1" aria-label="السابق">→</button>` : ''}${k < 3 ? `<button type="button" class="sm" data-mv="${t.id}" data-d="1" aria-label="التالي">←</button>` : ''}<button type="button" class="sm d" data-del="${t.id}" aria-label="حذف">×</button></div></div>`).join('')}</div>`; }).join('')}</div>
  <div class="card" style="margin-top:16px"><h3>عبء العمل حسب المسؤول</h3><div class="bars">${load.map(([p, n, l]) => `<div class="bar"><span>${p}</span><span class="tr"><i class="${l ? 'y' : ''}" style="width:${100 * n / mx}%"></i></span><b class="num">${n}</b></div>`).join('') || '<div class="empty">لا مهام مفتوحة</div>'}</div><p class="mut" style="font-size:13px">الشريط الأصفر: لدى المسؤول مهمة متأخرة.</p></div>`;
}
after.tasks = () => {
  $('#tWho').onchange = e => { sub.tasks = { who: e.target.value }; render(); };
  let drag = null;
  $$('.tk').forEach(el => { el.ondragstart = () => { drag = el.dataset.tk; }; });
  $$('.col').forEach(col => {
    col.ondragover = e => { e.preventDefault(); col.classList.add('over'); };
    col.ondragleave = () => col.classList.remove('over');
    col.ondrop = e => { e.preventDefault(); col.classList.remove('over'); if (drag) moveTask(drag, +col.dataset.col - S.tasks.find(t => t.id === drag).col); };
  });
};
function moveTask(id, d) { const t = S.tasks.find(x => x.id === id); if (!t || !d) return; const n = Math.max(0, Math.min(3, t.col + d)); snap(); t.col = n; log('نقل مهمة إلى: ' + COLS[n], t.title); commit(n === 3 ? 'أُنجزت المهمة' : 'نُقلت إلى ' + COLS[n]); }
function newTask(pre = {}) {
  if (!guard('create', 'إنشاء مهمة')) return;
  dlg(dlgHead('مهمة جديدة') + `<form id="fT" class="fm"><label class="full">المهمة<input name="title" required></label><label>المسؤول<select name="owner">${opt(PEOPLE, pre.owner || 'السكرتير التنفيذي')}</select></label>
  <label>الاستحقاق<input name="due" type="date" value="${addBD(today(), 2)}"></label><label class="full">المسألة<select name="matter">${matterOpts(pre.matter)}</select></label><div class="row full"><button class="p">إنشاء</button></div></form>`, d => d.querySelector('#fT').onsubmit = e => { e.preventDefault(); const v = formData(e.target); snap(); S.tasks.unshift({ id: uid('t'), ...v, col: 0, src: 'يدوي' }); log('إنشاء مهمة', v.title, true, v.owner); if (v.owner !== ROLES[S.role].n) notify('مهمة جديدة: ' + v.title, 'b', v.owner); closeDlg(); commit('أُنشئت المهمة'); });
}
