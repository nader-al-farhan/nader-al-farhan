/* ========== 8) محرك الأتمتة: حدث ← شرط ← إجراء، دون تكرار ========== */
const RULES = [
  { id: 'R1', n: 'تصعيد المواعيد المستحقة خلال 48 ساعة إلى الشريك المسؤول', when: 'فحص المواعيد', run: fire => sysDeadlines().filter(d => daysLeft(d.date) >= 0 && daysLeft(d.date) <= 2).forEach(d => fire(d.id, () => { const p = PARTNER_OF[d.m.track]; notify(`تصعيد: «${d.t}» في ${d.m.id} ${relDay(d.date)}`, 'r', p, d.m.id); })) },
  { id: 'R2', n: 'تذكير المسؤول بالمواعيد خلال 7 أيام', when: 'فحص المواعيد', run: fire => sysDeadlines().filter(d => daysLeft(d.date) > 2 && daysLeft(d.date) <= 7).forEach(d => fire(d.id, () => notify(`تذكير: «${d.t}» — ${d.m.title} ${relDay(d.date)}`, 'a', d.m.owner, d.m.id))) },
  { id: 'R3', n: 'فتح مهمة معالجة للمواعيد المتأخرة', when: 'فحص المواعيد', run: fire => sysDeadlines().filter(d => daysLeft(d.date) < 0).forEach(d => fire(d.id, () => { S.tasks.unshift({ id: uid('t'), title: `معالجة موعد متأخر: ${d.t}`, owner: d.m.owner, due: today(), col: 0, matter: d.m.id, src: 'أتمتة R3' }); notify(`موعد متأخر في ${d.m.id}: فُتحت مهمة معالجة`, 'r', d.m.owner, d.m.id); }, true)) },
  { id: 'R4', n: 'تصعيد طلب خدمة تجاوز مهلة الرد (يوم عمل)', when: 'فحص الاستقبال', run: fire => S.intake.filter(i => i.stage < 5 && intakeLate(i)).forEach(i => fire(i.id, () => notify(`طلب ${i.id} (${i.client}) تجاوز مهلة الرد`, 'r', 'الرئيس التنفيذي', i.id))) },
  { id: 'R5', n: 'تذكير المعتمِد بالموافقات المعلقة 3 أيام فأكثر', when: 'فحص الموافقات', run: fire => S.approvals.filter(a => a.status === 'معلق' && -daysLeft(a.date) >= 3).forEach(a => fire(a.id, () => notify(`الموافقة ${a.id} معلقة منذ ${-daysLeft(a.date)} أيام`, 'a', approver(a).who, a.id))) },
  { id: 'R6', n: 'تنبيه وارد تجاوز مهلة الرد (3 أيام عمل)', when: 'فحص المراسلات', run: fire => S.corr.filter(c => c.dir === 'in' && !c.replied && daysLeft(c.due) < 0).forEach(c => fire(c.id, () => notify(`الوارد ${c.ref} من ${c.party} بلا رد`, 'r', 'السكرتير التنفيذي', c.ref))) },
  { id: 'R7', n: 'تنبيه الامتثال: طلب صاحب بيانات متبقٍ عليه 7 أيام أو أقل', when: 'فحص حماية البيانات', run: fire => S.dsr.filter(x => x.status !== 'مغلق' && daysLeft(dsrDue(x)) <= 7).forEach(x => fire(x.id, () => notify(`${x.id} (${x.type}) يستحق ${relDay(dsrDue(x))}`, 'r', 'مسؤول الامتثال', x.id))) },
  { id: 'R8', n: 'مهمة إعداد جدول أعمال لاجتماع خلال 24 ساعة بلا جدول', when: 'فحص الاجتماعات', run: fire => S.meetings.filter(m => !m.agenda.length && daysLeft(m.date) >= 0 && daysLeft(m.date) <= 1).forEach(m => fire(m.id, () => { S.tasks.unshift({ id: uid('t'), title: 'إعداد جدول أعمال: ' + m.title, owner: 'السكرتير التنفيذي', due: m.date, col: 0, matter: '', src: 'أتمتة R8' }); notify('اجتماع بلا جدول أعمال: ' + m.title, 'a', 'السكرتير التنفيذي'); }, true)) },
  { id: 'R9', n: 'اقتراح إغلاق المسائل المكتملة المواعيد', when: 'فحص المسائل', run: fire => S.matters.filter(m => m.status === 'مفتوحة' && m.deadlines.length && m.deadlines.every(d => d.done)).forEach(m => fire(m.id, () => notify(`اقتراح إغلاق ${m.id}: كل المواعيد منجزة`, 'g', m.owner, m.id), true)) },
  { id: 'R10', n: 'تذكير مالك المعرفة عند تجاوز تاريخ المراجعة', when: 'فحص المعرفة', run: fire => S.kb.filter(k => daysLeft(k.review) < 0).forEach(k => fire(k.id, () => notify(`مرجع يحتاج مراجعة: ${k.title}`, 'a', k.owner), true)) }
];
let lastRun = null;
function runRules(manual) {
  if (manual && !guard('run', 'تشغيل محرك الأتمتة')) return;
  const day = today(); let n = 0, skip = 0; const per = {};
  RULES.forEach(r => {
    if (S.rules[r.id] === false) return;
    per[r.id] = 0;
    r.run((ent, action, once) => {
      const k = r.id + '|' + ent + (once ? '' : '|' + day);
      if (S.fired[k]) { skip++; return; }
      S.fired[k] = nowStamp(); action(); n++; per[r.id]++;
    });
  });
  lastRun = { at: nowStamp(), n, skip, per };
  if (n || manual) log('تشغيل محرك الأتمتة', '—', true, `${n} إجراء جديد، ${skip} متجاوز لمنع التكرار`);
  save();
  if (manual) { render(); toast(n ? `نُفذ ${n} إجراء جديد، وتُجوهل ${skip} مكرر` : `لا إجراءات جديدة — ${skip} إجراء نُفذ سابقًا ولن يتكرر`); }
  return n;
}
function vAuto() {
  const f = sub.auto?.f || 'unread';
  const ns = S.notifs.filter(n => visN(n) && (f === 'all' || !n.read));
  return `<div class="hd"><div><h1>محرك الأتمتة</h1><p class="mut">عشر قواعد تشغيلية على صيغة حدث ← شرط ← إجراء. يعمل المحرك عند الفتح وكل دقيقة، ولا يكرر الإجراء نفسه لنفس السجل في اليوم نفسه. كل تشغيل يُسجل في سجل التدقيق.</p></div>
  <div class="row"><button type="button" class="y" data-act="runRules">تشغيل المحرك الآن</button><button type="button" data-act="readAll">تعليم الكل كمقروء</button></div></div>
  ${lastRun ? `<p class="note">آخر تشغيل ${lastRun.at}: ${lastRun.n} إجراء جديد، و${lastRun.skip} تُجوهل لمنع التكرار.</p>` : ''}
  <div class="grid g2" style="margin-top:14px"><div class="card"><h3>القواعد</h3>
  ${RULES.map(r => { const on = S.rules[r.id] !== false; const cnt = Object.keys(S.fired).filter(k => k.startsWith(r.id + '|')).length; return `<div class="li"><button type="button" class="sw ${on ? 'on' : ''}" data-rule="${r.id}" aria-label="تفعيل ${r.id}" aria-pressed="${on}"></button><div class="grow"><b>${r.id}</b> ${esc(r.n)}<br><small>${r.when} · نُفذت ${cnt} مرة</small></div></div>`; }).join('')}
  </div><div class="card"><h3>صندوق التنبيهات</h3><div class="tabs">${[['unread', 'غير المقروءة'], ['all', 'الكل']].map(([k, n]) => `<button type="button" class="${f === k ? 'on' : ''}" data-sub="auto" data-k="f" data-v="${k}">${n}</button>`).join('')}</div>
  <div class="list">${ns.slice(0, 60).map(n => `<div class="li"><span class="dot ${n.lvl}"></span><div class="grow" style="${n.read ? 'opacity:.6' : ''}">${esc(n.text)}<br><small>إلى: ${esc(n.to || '—')} · ${n.at}</small></div>${n.read ? '' : `<button type="button" class="sm" data-read="${n.id}">تم</button>`}</div>`).join('') || '<div class="empty">لا تنبيهات</div>'}</div></div></div>`;
}

/* ========== 9) الحوكمة وحماية البيانات ========== */
function vGov() {
  const f = sub.gov?.f || 'perm'; const aq = norm(sub.gov?.q || '');
  const tabs = `<div class="tabs">${[['perm', 'الأدوار والصلاحيات'], ['audit', 'سجل التدقيق'], ['dsr', 'طلبات أصحاب البيانات'], ['kb', 'المعرفة المؤسسية']].map(([k, n]) => `<button type="button" class="${f === k ? 'on' : ''}" data-sub="gov" data-k="f" data-v="${k}">${n}</button>`).join('')}</div>`;
  let body = '';
  if (f === 'perm') body = `<div class="card scroll"><table><thead><tr><th>الصلاحية</th>${Object.values(ROLES).map(r => `<th>${r.n}</th>`).join('')}</tr></thead><tbody>${Object.entries(PERM_LABEL).map(([p, n]) => `<tr><td>${n}</td>${Object.keys(ROLES).map(r => `<td>${ROLES[r].can.includes(p) || (p === 'dsr' && r === 'ceo') ? '<span class="tag t-g">نعم</span>' : '<span class="mut">—</span>'}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
  <div class="grid g3" style="margin-top:16px">${[['أقل صلاحية', 'السكرتير التنفيذي يُعدّ ويُجدول ويُتابع، ولا يعتمد ولا يُصفّي تعارضًا.'], ['فصل المهام', 'من يرفع الطلب لا يعتمده إلا بصلاحية أعلى؛ وتصفية التعارض للامتثال.'], ['أثر قابل للتتبع', 'كل محاولة، ناجحة أو مرفوضة، تُسجل بالوقت والدور والسبب.']].map(([h, p]) => `<div class="card"><h3>${h}</h3><p class="mut">${p}</p></div>`).join('')}</div>`;
  if (f === 'audit') { const rows = S.audit.filter(a => !aq || norm(a.action + a.ref + a.who + a.note).includes(aq)); body = `<div class="row" style="margin-bottom:10px"><input id="aq" value="${esc(sub.gov?.q || '')}" placeholder="تصفية السجل" style="flex:1;max-width:420px"><button type="button" data-act="csvAudit">نسخ CSV</button><span class="mut">${rows.length} قيد · ${S.audit.filter(a => !a.ok).length} محاولة مرفوضة</span></div>
  <div class="card scroll"><table class="stack"><thead><tr><th>الوقت</th><th>الدور</th><th>الإجراء</th><th>المرجع</th><th>النتيجة</th><th>ملاحظة</th></tr></thead><tbody>${rows.slice(0, 150).map(a => `<tr><td class="num">${a.at}</td><td>${esc(a.who)}</td><td>${esc(a.action)}</td><td>${esc(a.ref)}</td><td>${a.ok ? '<span class="tag t-g">نجح</span>' : '<span class="tag t-r">مرفوض</span>'}</td><td>${esc(a.note)}</td></tr>`).join('') || '<tr><td colspan="6"><div class="empty">لا قيود بعد — أي إجراء تقوم به يظهر هنا</div></td></tr>'}</tbody></table></div>`; }
  if (f === 'dsr') body = `<div class="row" style="margin-bottom:10px"><button type="button" class="y" data-act="newDsr">تسجيل طلب</button><span class="mut">المهلة الأولية 30 يومًا من الاستلام، والتمديد مشروط ومسبب.</span></div>
  <div class="card scroll"><table class="stack"><thead><tr><th>الرقم</th><th>النوع</th><th>صاحب الطلب</th><th>الاستلام</th><th>الاستحقاق</th><th>التحقق</th><th>الحالة</th><th></th></tr></thead><tbody>${S.dsr.map(x => `<tr><td class="num">${x.id}</td><td>${esc(x.type)}</td><td>${esc(x.subject)}</td><td>${dG(x.received)}</td><td>${x.status === 'مغلق' ? '—' : `<span class="tag t-${daysLeft(dsrDue(x)) < 0 ? 'r' : daysLeft(dsrDue(x)) <= 7 ? 'a' : 'g'}">${dG(dsrDue(x))} · ${relDay(dsrDue(x))}</span>`}</td><td>${x.verified ? '<span class="tag t-g">تم</span>' : '<span class="tag t-a">مطلوب</span>'}</td><td>${esc(x.status)}</td><td class="row">${!x.verified ? `<button type="button" class="sm" data-dsr="ver" data-id="${x.id}">تأكيد الهوية</button>` : ''}${x.status !== 'مغلق' && x.verified ? `<button type="button" class="sm" data-dsr="close" data-id="${x.id}">إغلاق بقرار</button>` : ''}</td></tr>`).join('')}</tbody></table></div>
  <p class="mut" style="font-size:13.5px;margin-top:10px">المرجع: نظام حماية البيانات الشخصية ولائحته التنفيذية — <a href="https://dgp.sdaia.gov.sa/wps/portal/pdp/knowledgecenter/details/PDPL2" rel="noopener">بوابة سدايا</a>. يُراجع المرجع الرسمي قبل الاعتماد؛ النموذج لا يرسل بيانات ولا ينفذ الحق آليًا.</p>`;
  if (f === 'kb') body = `<div class="row" style="margin-bottom:10px"><button type="button" class="y" data-act="newKb">إضافة مرجع</button><span class="mut">لكل مرجع مالك ومصدر معتمد وتاريخ مراجعة.</span></div><div class="card scroll"><table class="stack"><thead><tr><th>المرجع</th><th>المالك</th><th>المصدر</th><th>المراجعة القادمة</th><th></th></tr></thead><tbody>${S.kb.map(k => `<tr><td>${esc(k.title)}</td><td>${esc(k.owner)}</td><td>${esc(k.source)}</td><td><span class="tag t-${daysLeft(k.review) < 0 ? 'r' : 'g'}">${dG(k.review)}</span></td><td><button type="button" class="sm" data-kbr="${k.id}">تمت المراجعة</button></td></tr>`).join('')}</tbody></table></div>`;
  return `<div class="hd"><div><h1>الحوكمة وحماية البيانات</h1><p class="mut">صلاحيات حسب الدور، وسجل تدقيق لكل إجراء، وسجل طلبات أصحاب البيانات بمهلها، ومعرفة مؤسسية بمالك ومراجعة دورية — تطبيقًا لتوجه الشركة في أمن المعلومات وضمان الجودة.</p></div></div>${tabs}${body}`;
}
after.gov = () => { const q = $('#aq'); if (q) q.oninput = () => { sub.gov.q = q.value; clearTimeout(q._t); q._t = setTimeout(() => { render(); const n = $('#aq'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 250); }; };
function dsrAct(k, id) {
  if (!guard('dsr', 'معالجة طلب صاحب بيانات')) return;
  const x = S.dsr.find(y => y.id === id); if (!x) return;
  if (k === 'ver') { snap(); x.verified = true; x.status = 'قيد المعالجة'; log('تأكيد هوية صاحب الطلب', id); return commit('تأكدت الهوية — بدأت المعالجة'); }
  askReason('قرار إغلاق ' + id + ' (ما الذي نُفّذ أو سبب الرفض النظامي)', r => { snap(); x.status = 'مغلق'; x.decision = r; log('إغلاق طلب صاحب بيانات', id, true, r); commit('أُغلق ' + id); });
}
function newDsr() {
  if (!guard('dsr', 'تسجيل طلب صاحب بيانات')) return;
  dlg(dlgHead('طلب صاحب بيانات') + `<form id="fDs" class="fm"><label>نوع الحق<select name="type">${opt(['حق العلم', 'حق الوصول', 'حق الحصول على نسخة', 'حق التصحيح', 'حق الإتلاف'])}</select></label><label>صاحب الطلب (وصف دون بيانات زائدة)<input name="subject" required placeholder="مثال: عميل سابق"></label><label>تاريخ الاستلام<input name="received" type="date" value="${today()}"></label><div class="row full"><button class="p">تسجيل وحساب المهلة</button></div></form>`, d => d.querySelector('#fDs').onsubmit = e => { e.preventDefault(); const v = formData(e.target); snap(); S.seq.dsr++; const x = { id: 'DSR-' + String(S.seq.dsr).padStart(3, '0'), ...v, verified: false, status: 'بانتظار التحقق' }; S.dsr.unshift(x); log('تسجيل طلب صاحب بيانات', x.id); closeDlg(); commit(`سُجّل ${x.id} — يستحق ${dG(dsrDue(x))}`); });
}
function newKb() {
  if (!guard('create', 'إضافة مرجع معرفة')) return;
  dlg(dlgHead('مرجع معرفة') + `<form id="fK" class="fm"><label class="full">العنوان<input name="title" required></label><label>المالك<select name="owner">${opt(PEOPLE)}</select></label><label>المصدر المعتمد<input name="source" required></label><label>دورة المراجعة<select name="cyc">${opt([['90', 'كل 3 أشهر'], ['180', 'كل 6 أشهر'], ['365', 'سنويًا']])}</select></label><div class="row full"><button class="p">إضافة</button></div></form>`, d => d.querySelector('#fK').onsubmit = e => { e.preventDefault(); const v = formData(e.target); snap(); S.kb.unshift({ id: uid('k'), title: v.title, owner: v.owner, source: v.source, review: addDays(today(), +v.cyc) }); log('إضافة مرجع معرفة', v.title); closeDlg(); commit('أُضيف المرجع'); });
}

/* ========== 10) الفعاليات والمحتوى ========== */
const EV_CHECK = [['hall', 'حجز القاعة أو المنصة'], ['invite', 'إرسال الدعوات والتسجيل'], ['speakers', 'تأكيد المتحدثين'], ['live', 'ترتيب البث المباشر'], ['material', 'المواد والعرض التقديمي'], ['follow', 'المتابعة بعد الفعالية']];
const CT_STAGES = ['فكرة', 'مسودة', 'مراجعة الشريك', 'تدقيق لغوي', 'منشور'];
function vEvents() {
  return `<div class="hd"><div><h1>الفعاليات والمحتوى المعرفي</h1><p class="mut">إدارة اللقاءات المفتوحة وورش العمل والمقالات والنشرات الدورية التي تبني حضور الشركة المعرفي، بقائمة تجهيز ومراحل نشر تمر باعتماد الشريك.</p></div>
  <div class="row"><button type="button" class="y" data-act="newEv">فعالية جديدة</button><button type="button" data-act="newCt">محتوى جديد</button></div></div>
  <div class="grid g2">${S.events.sort((a, b) => a.date.localeCompare(b.date)).map(e => { const done = EV_CHECK.filter(([k]) => e.checks[k]).length; return `<div class="card"><h3><span>${esc(e.title)}</span><span class="tag t-${daysLeft(e.date) <= 7 && done < 6 ? 'r' : 'b'}">${relDay(e.date)}</span></h3><p class="mut" style="font-size:14px">${esc(e.kind)} · ${dG(e.date)} · ${dH(e.date)} · ${esc(e.place)} · ${trk(e.track).s}</p>
  <div class="prog" style="margin:8px 0"><i style="width:${100 * done / 6}%"></i></div><small class="mut">${done} من 6 مكتملة</small>
  <div style="margin-top:6px">${EV_CHECK.map(([k, n]) => `<label class="chk"><input type="checkbox" data-evc="${e.id}|${k}" ${e.checks[k] ? 'checked' : ''}>${n}</label>`).join('')}</div></div>`; }).join('')}</div>
  <h2 style="margin:24px 0 10px">خط إنتاج المحتوى</h2><div class="card scroll"><table class="stack"><thead><tr><th>العنوان</th><th>المسار</th><th>المالك</th><th>المرحلة</th><th>الموعد</th><th></th></tr></thead><tbody>
  ${S.content.map(c => `<tr><td>${esc(c.title)}</td><td>${trk(c.track).s}</td><td>${esc(c.owner)}</td><td><div class="stp" style="margin:0">${CT_STAGES.map((s, k) => `<span class="${k < c.stage ? 'done' : k === c.stage ? 'cur' : ''}">${s}</span>`).join('')}</div></td><td>${dG(c.date)}</td><td>${c.stage < 4 ? `<button type="button" class="sm" data-ct="${c.id}">${c.stage === 2 ? 'اعتماد الشريك' : 'المرحلة التالية'}</button>` : '<span class="tag t-g">منشور</span>'}</td></tr>`).join('')}
  </tbody></table></div>`;
}
function ctNext(id) {
  const c = S.content.find(x => x.id === id); if (!c) return;
  if (c.stage === 2 && !can('approve') && !can('approveAny')) return deny('اعتماد محتوى للنشر (مقصور على الشركاء)');
  snap(); c.stage++; log('تقدم المحتوى إلى: ' + CT_STAGES[c.stage], c.title); commit('انتقل إلى: ' + CT_STAGES[c.stage]);
}
function newEv() {
  if (!guard('create', 'إضافة فعالية')) return;
  dlg(dlgHead('فعالية جديدة') + `<form id="fE" class="fm"><label class="full">العنوان<input name="title" required></label><label>النوع<select name="kind">${opt(['لقاء مفتوح', 'ورشة عمل', 'محاضرة', 'ندوة عن بعد'])}</select></label><label>التاريخ<input name="date" type="date" value="${addDays(today(), 21)}"></label><label>المكان<input name="place" value="الرياض"></label><label>المسار<select name="track">${trackOpts()}</select></label><div class="row full"><button class="p">إضافة</button></div></form>`, d => d.querySelector('#fE').onsubmit = e => { e.preventDefault(); const v = formData(e.target); snap(); S.events.push({ id: uid('e'), ...v, checks: {} }); log('إضافة فعالية', v.title); closeDlg(); commit('أُضيفت الفعالية'); });
}
function newCt() {
  if (!guard('create', 'إضافة محتوى')) return;
  dlg(dlgHead('محتوى جديد') + `<form id="fC" class="fm"><label class="full">العنوان<input name="title" required></label><label>المسار<select name="track">${trackOpts()}</select></label><label>المالك<select name="owner">${opt(PEOPLE)}</select></label><label>موعد النشر<input name="date" type="date" value="${addDays(today(), 14)}"></label><div class="row full"><button class="p">إضافة</button></div></form>`, d => d.querySelector('#fC').onsubmit = e => { e.preventDefault(); const v = formData(e.target); snap(); S.content.push({ id: uid('a'), ...v, stage: 0 }); log('إضافة محتوى', v.title); closeDlg(); commit('أُضيف المحتوى'); });
}

/* ========== 11) التقارير ========== */
function weeklyReport() {
  const open = M().filter(m => m.status === 'مفتوحة');
  const dls = allDeadlines().filter(d => daysLeft(d.date) <= 7).sort((a, b) => a.date.localeCompare(b.date));
  const ap = AP().filter(a => a.status === 'معلق');
  const lateT = overdueTasks();
  const L = [`التقرير التنفيذي الأسبوعي — ${dG(today())} (${dH(today())})`, '', 'الخلاصة'];
  L.push(`• ${open.length} مسألة مفتوحة بقيمة تقديرية ${sar(open.reduce((s, m) => s + m.value, 0))}.`);
  L.push(`• ${dls.length} موعدًا خلال 7 أيام، منها ${dls.filter(d => daysLeft(d.date) < 0).length} متأخر.`);
  L.push(`• ${ap.length} موافقة معلقة بإجمالي ${sar(ap.reduce((s, a) => s + a.amount, 0))}.`);
  L.push(`• ${S.intake.filter(i => i.stage < 5).length} طلب خدمة قيد المعالجة، منها ${S.intake.filter(i => i.stage < 5 && intakeLate(i)).length} تجاوز مهلة الرد.`);
  L.push(`• ${lateT.length} مهمة متأخرة من ${S.tasks.filter(t => t.col !== 3).length} مفتوحة.`);
  L.push('', 'المسائل حسب المسار'); TRACKS.forEach(t => { const n = open.filter(m => m.track === t.id).length; if (n) L.push(`• ${t.n}: ${n}`); });
  L.push('', 'أعلى المسائل مخاطرة'); [...open].sort((a, b) => risk(b) - risk(a)).slice(0, 5).forEach(m => L.push(`• ${m.id} ${m.title} — ${risk(m)} — ${m.owner}`));
  L.push('', 'مواعيد الأسبوع'); dls.forEach(d => L.push(`• ${dG(d.date)}: ${d.t} — ${d.m.id} — ${dlLabel(d.date)}`));
  L.push('', 'حماية البيانات'); S.dsr.filter(x => x.status !== 'مغلق').forEach(x => L.push(`• ${x.id} ${x.type}: يستحق ${dG(dsrDue(x))}`));
  L.push('', 'سجل التدقيق: ' + S.audit.length + ' قيد، منها ' + S.audit.filter(a => !a.ok).length + ' محاولة مرفوضة.');
  L.push('', 'المصدر: سجلات المنصة لحظة الإنشاء. البيانات افتراضية.');
  return L.join('\n');
}
function vReports() {
  const open = M().filter(m => m.status === 'مفتوحة');
  const byOwner = PEOPLE.map(p => [p, open.filter(m => m.owner === p).length]).filter(x => x[1]); const mx = Math.max(1, ...byOwner.map(x => x[1]));
  const val = TRACKS.map(t => [t.s, open.filter(m => m.track === t.id).reduce((s, m) => s + m.value, 0)]); const mv = Math.max(1, ...val.map(x => x[1]));
  return `<div class="hd"><div><h1>التقارير</h1><p class="mut">تقارير تُحسب مباشرة من السجلات لحظة طلبها، لا من جداول تُجمع يدويًا.</p></div>
  <div class="row"><button type="button" class="y" data-act="copyReport">نسخ التقرير الأسبوعي</button><button type="button" data-act="saveReport">تنزيل</button><button type="button" data-act="printReport">طباعة</button><button type="button" class="p" data-go="ai" data-sub="brief">إحاطة ذكية</button></div></div>
  <div class="grid g2"><div class="card"><h3>القيمة التقديرية حسب المسار</h3><div class="bars">${val.map(([n, v]) => `<div class="bar"><span>${n}</span><span class="tr"><i style="width:${100 * v / mv}%"></i></span><b class="num" style="font-size:12px">${v >= 1e6 ? (v / 1e6).toFixed(1) + 'م' : Math.round(v / 1e3) + 'ألف'}</b></div>`).join('')}</div></div>
  <div class="card"><h3>المسائل حسب المسؤول</h3><div class="bars">${byOwner.map(([p, n]) => `<div class="bar"><span>${p}</span><span class="tr"><i class="y" style="width:${100 * n / mx}%"></i></span><b class="num">${n}</b></div>`).join('')}</div></div></div>
  <div class="card" style="margin-top:16px"><h3>التقرير التنفيذي الأسبوعي</h3><div class="doc" id="rep"></div></div>`;
}
after.reports = () => { $('#rep').textContent = weeklyReport(); };

/* ========== 12) القيمة وخطة 90 يومًا ========== */
function vPlan() {
  const map = [
    ['الرد على طلبات الخدمة خلال يوم عمل', 'استقبال بمهلة محسوبة بأيام العمل وتصعيد تلقائي (R4) ومؤشر التزام', 'intake'],
    ['فحص تعارض المصالح و«اعرف عميلك» قبل القبول', 'فحص آلي مقابل السجل، وتصفية بقرار مسبّب للامتثال فقط، وقائمة تحقق', 'intake'],
    ['عرض الأتعاب قبل بدء العمل', 'عرض يُوجَّه آليًا للمعتمِد حسب المصفوفة، ثم خطاب تكليف ثنائي اللغة', 'approvals'],
    ['ثمانية مسارات قانونية في مكتبين', 'سجل موحد ومواعيد بالهجري والميلادي ولوحة لكل مسار ومكتب', 'matters'],
    ['إدارة المشاريع القانونية المعقدة', 'مراحل ومواعيد ومهام وعبء عمل لكل مسؤول', 'tasks'],
    ['الاستفادة القصوى من الذكاء الاصطناعي في الأعمال', `${Object.keys(AI_TOOLS).length} أداة تعمل فعليًا: المشغّل الذكي، والإنذار المبكر، وتقييم الجودة، وتحليل العقود بالدليل، والمراجعة الجدولية لعدة عقود، فرز الطلبات، الصياغة، المحضر، البحث النظامي، الترجمة، الإحاطة، والمساعد`, 'ai'],
    ['حوكمة الذكاء الاصطناعي وأمنه (ISO/IEC 27090، حماية البيانات)', 'حجب البيانات الشخصية، بوابة التصنيف، مراجعة بشرية إلزامية، سجل استخدام ومبادئ سدايا', 'ai'],
    ['التمكين التقني ومنصة داخلية للمتابعة', 'إحاطة يومية وتقرير أسبوعي يُحسبان من السجلات، ومحرك أتمتة بعشر قواعد', 'auto'],
    ['السرية وتعارض المصالح', 'جدران أخلاقية تحجب المسألة عن غير المصرح لهم في كل الشاشات، وتسجيل كل محاولة فتح', 'matters'],
    ['خدمة العملاء والشفافية معهم', 'بوابة عميل معزولة بمراحل المسألة ومواعيدها ومستنداتها المشاركة، وتقرير حالة جاهز', 'portal'],
    ['التكامل مع البريد والتقويم وحماية النسخ', 'تقويم iCalendar، وتحويل البريد إلى مهمة، ونسخ احتياطي مشفر، وقفل الأدوار برمز', 'integr'],
    ['أمن المعلومات وضمان الجودة', 'أدوار وصلاحيات، وسجل تدقيق، ورفض مسبّب، وطلبات أصحاب البيانات بمهلها', 'gov'],
    ['أطر الحوكمة ومصفوفات الصلاحيات', 'مصفوفة تفويض قابلة للضبط والتدقيق — من جنس ما تقدمه الشركة لعملائها', 'approvals'],
    ['الحضور المعرفي: فعاليات ومقالات ونشرات', 'قوائم تجهيز الفعاليات وخط إنتاج محتوى باعتماد الشريك', 'events'],
    ['دعم الإدارة العليا مباشرة', 'جدول اجتماعات بكشف التعارض، ومحاضر تُستخرج منها المهام، وصادر ووارد مرقم', 'agenda']
  ];
  return `<div class="hd"><div><h1>كيف يخدم هذا العمل مسارات قانونية</h1><p class="mut">كل وحدة هنا مبنية على ما تعلنه الشركة عن نفسها: ثمانية مسارات، ومكتبا الرياض والظهران، والرد خلال يوم عمل، وفحص التعارض، والتمكين التقني، وأمن المعلومات، واهتمامها المعلن بحوكمة الذكاء الاصطناعي وأمنه وحماية البيانات. الهدف: أن يعمل المكتب التنفيذي بإيقاع ثابت، وأن ترى القيادة المخاطر قبل وقوعها.</p></div></div>
  <section class="hero"><div class="big"><div class="n num">${VIEWS.length}</div><h2>وحدة تعمل الآن، وفي قلبها ذكاء اصطناعي محكوم</h2><p>كل إجراء في أي وحدة ينعكس على الإحاطة والتقارير وسجل التدقيق فورًا. الذكاء الاصطناعي يساند ولا يقرر، والبيانات الشخصية تُحجب قبل أي إرسال.</p></div>
  <div class="brief"><h3>دوري المقترح: سكرتير تنفيذي وإداري</h3><div class="list">${[['ضبط إيقاع الإدارة', 'الإحاطة اليومية، والاجتماعات، والمحاضر، ومتابعة القرارات حتى الإغلاق'], ['حارس المهل', 'لا موعد ولا طلب خدمة ولا وارد يفوت دون تصعيد موثق'], ['بوابة المراسلات', 'صادر مرقم ومعتمد، ووارد بمهلة رد'], ['قائد تشغيل الذكاء الاصطناعي', 'تشغيل أدوات الذكاء يوميًا في المكتب التنفيذي، وقياس أثرها، وضبط حوكمتها مع الامتثال'], ['شريك في التحول الرقمي', 'أتمتة ما يتكرر بعد قياس خط الأساس، وبحوكمة واضحة']].map(([h, p]) => `<div class="li"><span class="dot b"></span><div class="grow"><b>${h}</b><br><small>${p}</small></div></div>`).join('')}</div></div></section>
  <div class="card"><h3>من توجه الشركة إلى وحدة تعمل</h3>${map.map(([a, b, v]) => `<div class="map"><b>${a}</b><span class="mut">${b}</span><a href="#${v}">افتح الوحدة</a></div>`).join('')}</div>
  <h2 style="margin:24px 0 10px">الاتساق مع رؤية المملكة 2030 والمنظومة الوطنية</h2>
  <div class="v2030">${[['التحول الرقمي', 'إجراءات رقمية بالكامل من الطلب إلى الإغلاق، قابلة للربط مستقبلًا بالخدمات العدلية الرقمية مثل ناجز عبر قنواتها الرسمية.'], ['الذكاء الاصطناعي المسؤول', 'تطبيق عملي لمبادئ أخلاقيات الذكاء الاصطناعي الصادرة عن سدايا: الشفافية، المساءلة، الخصوصية، الإنسان أولًا.'], ['حماية البيانات والأمن السيبراني', 'تقليل البيانات وحجبها، وطلبات أصحاب البيانات بمهلها، وصلاحيات بأقل امتياز وسجل تدقيق.'], ['تنمية القدرات البشرية', 'تحرير وقت المحامين من المتابعة اليدوية إلى العمل القانوني عالي القيمة، وقياس الوقت الموفّر فعليًا.'], ['الحوكمة والشفافية', 'مصفوفة صلاحيات قابلة للتدقيق، ورفض مسبّب، وقرارات موثقة — من جنس ما تبنيه الشركة لعملائها.'], ['التميز في الخدمة', 'التزام موثق بالرد خلال يوم عمل، وتحديثات منتظمة للعميل تُصاغ بالذكاء وتُعتمد بشريًا.']].map(([h, p]) => `<div><b>${h}</b><small class="mut">${p}</small></div>`).join('')}</div>
  <h2 style="margin:24px 0 10px">أول 90 يومًا</h2><div class="grid g3">${[['الأيام 1–30', 'اكتشاف وخط أساس', 'رسم مسار المكتب التنفيذي الفعلي: الطلبات، المهل، الموافقات، المراسلات. قياس زمن الرد ونسبة المهل الفائتة قبل أي تغيير.'], ['الأيام 31–60', 'تشغيل محدود', 'تطبيق الإحاطة اليومية وسجل المهل والصادر والوارد على مكتب واحد، داخل منصة الشركة المعتمدة وبصلاحياتها.'], ['الأيام 61–90', 'قرار بالأدلة', 'مقارنة النتائج بخط الأساس، ثم قرار التوسع إلى المكتب الثاني أو التعديل أو الإيقاف.']].map(([h, s, p]) => `<div class="card"><h3>${h}</h3><p><b>${s}</b></p><p class="mut">${p}</p></div>`).join('')}</div>
  <h2 style="margin:24px 0 10px">جولة عرض في خمس دقائق</h2><div class="card"><div class="list">${[['ai', 'مختبر الذكاء الاصطناعي', 'حلّل العقد النموذجي: لاحظ حجب الجوال والسجل قبل الإرسال، والتحقق الحرفي من كل دليل، ثم أضف تواريخه كمواعيد بضغطة. ثم اسأل «مساعد محور» عن أخطر المسائل.'], ['intake', 'استقبال الطلبات', 'افتح الطلب IN-0041: سيظهر تعارض محتمل لأن مقدم الطلب طرف مقابل في مسألة قائمة. بدّل الدور إلى «مسؤول الامتثال» لتصفيته بقرار مسبّب.'], ['approvals', 'الموافقات', 'بدور «شريك» حاول اعتماد خطاب التكليف بقيمة 480 ألف: سيُرفض ويُسجل لأنه من صلاحية الرئيس التنفيذي.'], ['agenda', 'المحاضر', 'افتح اجتماع الشركاء، اقترح جدول الأعمال من البيانات، ثم اكتب «إجراء: ... @محامٍ أول غدًا» واحفظ: تُنشأ المهمة تلقائيًا.'], ['auto', 'الأتمتة', 'شغّل المحرك مرتين: المرة الثانية لا تكرر أي إجراء.'], ['gov', 'سجل التدقيق', 'كل ما سبق، بما فيه المحاولات المرفوضة، موثق بالوقت والدور.']].map(([v, h, p], k) => `<div class="li"><span class="tag t-y num">${k + 1}</span><div class="grow"><a href="#${v}"><b>${h}</b></a><br><small>${p}</small></div></div>`).join('')}</div></div>
  <div class="grid g2" style="margin-top:16px"><div class="card"><h3>الحدود المعلنة</h3><ul class="mut" style="margin:0;padding-inline-start:18px"><li>نموذج ببيانات افتراضية لا يتصل بأنظمة الشركة ولا يرسل رسائل. يستدعي الذكاء الاصطناعي (Claude) فقط عند فتحه داخل Claude وبموافقة المستخدم، وإلا يعمل بمحرك محلي حتمي.</li><li>التطبيق المؤسسي يكون داخل بيئة الشركة المعتمدة وبعقد معالجة بيانات، وبعد اعتماد سياسة استخدام الذكاء الاصطناعي.</li><li>لا يقدم رأيًا قانونيًا، ولا يتضمن نسب توفير مفترضة؛ القيمة تُقاس في التجربة.</li><li>المهل النظامية الفعلية تُعتمد من المرجع الرسمي ومن المحامي المسؤول.</li><li>بُرمج بمساعدة أداة ذكاء اصطناعي تحت توجيهي، وتوليت تحديد المتطلبات والضوابط واختبار السيناريوهات.</li></ul></div>
  <div class="card"><h3>إدارة بيانات النموذج</h3><p class="mut">البيانات محفوظة في هذا المتصفح. يمكن نسخها احتياطيًا أو استعادتها أو إعادة البيانات الافتراضية.</p><div class="row"><button type="button" data-act="saveBackup">تنزيل نسخة احتياطية</button><button type="button" data-act="backup">نسخ احتياطي</button><button type="button" data-act="restore">استعادة</button><button type="button" class="d" data-act="reset">إعادة البيانات الافتراضية</button></div></div></div>`;
}

/* ========== البحث والأوامر السريعة ========== */
let palIdx = 0, palItems = [];
function palSearch(q) {
  const n = norm(q); const items = [];
  if (/^(مهمة|إجراء)\s*:/.test(q.trim())) {
    const t = parseActions('إجراء: ' + q.replace(/^(مهمة|إجراء)\s*:\s*/, ''), 'أمر سريع')[0];
    if (t) items.push({ t: `إنشاء مهمة: «${t.title}»`, s: `${t.owner} · ${dG(t.due)}`, f: () => { if (!guard('create', 'إنشاء مهمة')) return; snap(); t.src = 'أمر سريع'; S.tasks.unshift(t); log('إنشاء مهمة بأمر سريع', t.title); commit('أُنشئت المهمة'); go('tasks'); } });
  }
  [['طلب خدمة جديد', newIntake], ['مسألة جديدة', newMatter], ['اجتماع جديد', newMeeting], ['مهمة جديدة', () => newTask()], ['تسجيل وارد', newIn], ['طلب موافقة', newAp], ['تشغيل محرك الأتمتة', () => runRules(true)], ['نسخ التقرير الأسبوعي', () => copyText(weeklyReport())], ['تراجع عن آخر إجراء', undo], ['العرض التنفيذي', openPres], ['قفل المنصة', lockNow], ['تبديل السمة', cycleTheme], ['تصدير التقويم ICS', () => go('integr')]].forEach(([t, f]) => { if (!n || norm(t).includes(n)) items.push({ t, s: 'أمر', f }); });
  VIEWS.forEach(([id, t]) => { if (!n || norm(t).includes(n)) items.push({ t: 'اذهب إلى: ' + t, s: 'صفحة', f: () => go(id) }); });
  if (n) {
    M().forEach(m => { if (norm(m.title + m.id + m.client).includes(n)) items.push({ t: m.title, s: 'مسألة · ' + m.id, f: () => go('matters', null, () => openMatter(m.id)) }); });
    S.tasks.forEach(t => { if (norm(t.title).includes(n)) items.push({ t: t.title, s: 'مهمة · ' + t.owner, f: () => go('tasks') }); });
    S.corr.forEach(c => { if (norm(c.subject + c.ref + c.party).includes(n)) items.push({ t: c.subject, s: c.ref, f: () => go('corr') }); });
    S.meetings.forEach(m => { if (norm(m.title).includes(n)) items.push({ t: m.title, s: 'اجتماع · ' + dG(m.date), f: () => go('agenda', null, () => openMeeting(m.id)) }); });
    S.intake.forEach(i => { if (norm(i.client + i.id + i.subject).includes(n)) items.push({ t: i.client + ' — ' + i.subject, s: 'طلب · ' + i.id, f: () => go('intake') }); });
  }
  palItems = items.slice(0, 30); palIdx = 0; drawPal();
}
function drawPal() { $('#palRes').innerHTML = palItems.map((x, k) => `<button type="button" class="${k === palIdx ? 'on' : ''}" data-pi="${k}"><span>${esc(x.t)}</span><small>${esc(x.s)}</small></button>`).join('') || '<div class="empty">لا نتائج</div>'; }
function openPal() { $('#palOv').classList.add('on'); const i = $('#palIn'); i.value = ''; palSearch(''); i.focus(); }
function closePal() { $('#palOv').classList.remove('on'); }
function quickAdd() {
  dlg(dlgHead('إضافة سريعة') + `<p class="mut">اكتب بلغة طبيعية: «مهمة: مراجعة مسودة العقد @مستشار قانوني بعد 3 أيام»</p><form id="fQ" class="row"><input name="q" style="flex:1" placeholder="مهمة: ..." required><button class="p">إضافة</button></form>
  <div class="grid g3" style="margin-top:14px">${[['طلب خدمة', newIntake], ['مسألة', newMatter], ['اجتماع', newMeeting], ['وارد', newIn], ['طلب موافقة', newAp], ['مهمة بنموذج', () => newTask()]].map(([n], k) => `<button type="button" data-qa="${k}">${n}</button>`).join('')}</div>`, d => {
    const fns = [newIntake, newMatter, newMeeting, newIn, newAp, () => newTask()];
    d.querySelectorAll('[data-qa]').forEach(b => b.onclick = () => fns[+b.dataset.qa]());
    d.querySelector('#fQ').onsubmit = e => { e.preventDefault(); if (!guard('create', 'إنشاء مهمة')) return; const q = formData(e.target).q; const t = parseActions('إجراء: ' + q.replace(/^(مهمة|إجراء)\s*:\s*/, ''), 'إضافة سريعة')[0]; if (!t) return toast('اكتب وصفًا أوضح'); snap(); S.tasks.unshift(t); log('إنشاء مهمة بإضافة سريعة', t.title); closeDlg(); commit(`أُنشئت المهمة لـ ${t.owner} — ${dG(t.due)}`); };
  });
}
