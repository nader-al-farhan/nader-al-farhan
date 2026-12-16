/* ========== الهيكل: التنقل والحوارات والتنبيهات ========== */
const VIEWS = [
  ['dash', 'الإحاطة التنفيذية'], ['ai', 'مختبر الذكاء الاصطناعي'], ['intake', 'استقبال الطلبات'], ['insights', 'مركز التحليلات'], ['matters', 'المسائل والمواعيد'], ['portal', 'بوابة العملاء'], ['agenda', 'الاجتماعات والمحاضر'],
  ['corr', 'الصادر والوارد'], ['approvals', 'الموافقات والصلاحيات'], ['tasks', 'المهام والمتابعة'], ['auto', 'محرك الأتمتة'],
  ['gov', 'الحوكمة وحماية البيانات'], ['integr', 'التكامل والأمان'], ['events', 'الفعاليات والمحتوى'], ['reports', 'التقارير'], ['plan', 'القيمة وخطة 90 يومًا']
];
let cur = 'dash', sub = {};
function badge(v) {
  if (v === 'intake') return S.intake.filter(i => i.stage < 5 && intakeLate(i)).length;
  if (v === 'matters') return allDeadlines().filter(d => daysLeft(d.date) <= 2).length;
  if (v === 'approvals') return myApprovals().length;
  if (v === 'tasks') return overdueTasks().length;
  if (v === 'ai') return S.ai.log.filter(x => x.status === 'بانتظار المراجعة').length;
  if (v === 'auto') return S.notifs.filter(n => !n.read && visN(n)).length;
  if (v === 'corr') return S.corr.filter(c => c.dir === 'in' && !c.replied && daysLeft(c.due) < 0).length + S.corr.filter(c => c.status === 'بانتظار الاعتماد').length;
  return 0;
}
function renderNav() {
  const h = VIEWS.map(([id, n]) => { const b = badge(id); return `<a href="#${id}" class="${id === cur ? 'on' : ''}${id === 'ai' ? ' ai' : ''}">${n}${b ? `<em>${b}</em>` : ''}</a>`; }).join('');
  $('#nav').innerHTML = h; $('#mnav').innerHTML = h;
  const a = $('#mnav a.on'); if (a) a.scrollIntoView({ block: 'nearest', inline: 'center' });
}
function render() {
  upgrade();
  renderNav();
  $('#role').value = S.role;
  const fn = { ai: vAI, dash: vDash, intake: vIntake, matters: vMatters, agenda: vAgenda, corr: vCorr, approvals: vApprovals, tasks: vTasks, auto: vAuto, gov: vGov, events: vEvents, reports: vReports, plan: vPlan, insights: vInsights, portal: vPortal, integr: vIntegr }[cur] || vDash;
  $('#view').innerHTML = fn() + `<p class="disc">نموذج تشغيلي مستقل من إعداد نادر آل فرحان، موجّه للنقاش مع مسارات قانونية، وليس منتجًا رسميًا للشركة. جميع الأسماء والمسائل والمبالغ افتراضية، والبيانات تبقى في هذا المتصفح فقط.</p>`;
  after[cur] && after[cur]();
}
const after = {};
let pend = null;
function runPend() { if (pend) { const f = pend; pend = null; f(); } }
function go(v, s, then) { if (s) sub[v] = Object.assign(sub[v] || {}, s); pend = then || null; if (location.hash !== '#' + v) location.hash = v; else { cur = v; render(); runPend(); } }
function commit(msg) { save(); render(); if (msg) toast(msg, true); }
function toast(msg, withUndo) {
  const d = document.createElement('div'); d.className = 'tst';
  d.innerHTML = `<span>${esc(msg)}</span>${withUndo && S.undo ? '<button type="button">تراجع</button>' : ''}`;
  const b = d.querySelector('button'); if (b) b.onclick = () => { d.remove(); undo(); };
  const tb = $('#toast'); tb.appendChild(d); while (tb.children.length > 3) tb.firstChild.remove(); setTimeout(() => d.remove(), 4800);
}
function dlg(html, onBind) { $('#dlg').className = 'dlg'; $('#dlg').innerHTML = html; $('#ov').classList.add('on'); onBind && onBind($('#dlg')); const f = $('#dlg input,#dlg select,#dlg textarea'); f && f.focus(); }
function closeDlg() { $('#ov').classList.remove('on'); }
const dlgHead = t => `<div class="hd"><h2>${t}</h2><button type="button" class="sm" data-close>إغلاق</button></div>`;
async function copyText(t) { try { await navigator.clipboard.writeText(t); toast('تم النسخ'); } catch (e) { dlg(dlgHead('انسخ النص') + `<textarea style="min-height:300px">${esc(t)}</textarea>`); } }
const opt = (arr, sel) => arr.map(x => { const [v, n] = Array.isArray(x) ? x : [x, x]; return `<option value="${esc(v)}" ${v === sel ? 'selected' : ''}>${esc(n)}</option>`; }).join('');
const trackOpts = sel => opt(TRACKS.map(t => [t.id, t.n]), sel);
const matterOpts = sel => '<option value="">— بدون —</option>' + opt(M().filter(m => m.status === 'مفتوحة').map(m => [m.id, m.id + ' · ' + m.title]), sel);
const formData = f => Object.fromEntries(new FormData(f).entries());

/* ========== 1) الإحاطة التنفيذية ========== */
function vDash() {
  const dls = allDeadlines().sort((a, b) => a.date.localeCompare(b.date));
  const crit = dls.filter(d => daysLeft(d.date) <= 2);
  const week = dls.filter(d => daysLeft(d.date) >= 0 && daysLeft(d.date) <= 7);
  const late = dls.filter(d => daysLeft(d.date) < 0);
  const open = M().filter(m => m.status === 'مفتوحة');
  const tMeet = S.meetings.filter(m => m.date === today()).sort((a, b) => a.time.localeCompare(b.time));
  const pendAp = AP().filter(a => a.status === 'معلق');
  const lateIn = S.intake.filter(i => i.stage < 5 && intakeLate(i));
  const slaBase = S.intake.filter(i => i.replied || intakeLate(i));
  const sla = slaBase.length ? Math.round(100 * S.intake.filter(i => i.replied).length / slaBase.length) : 100;
  const maxT = Math.max(1, ...TRACKS.map(t => open.filter(m => m.track === t.id).length));
  const top = [...open].sort((a, b) => risk(b) - risk(a)).slice(0, 5);
  const brief = [
    ...tMeet.map(m => ['b', `اجتماع ${m.time}: ${m.title}`, m.place, 'agenda']),
    ...crit.map(d => [daysLeft(d.date) < 0 ? 'r' : 'r', `${d.t} — ${d.m.title}`, relDay(d.date) + ' · ' + d.m.owner, 'matters']),
    ...lateIn.map(i => ['r', `طلب خدمة تجاوز مهلة يوم العمل: ${i.client}`, i.id, 'intake']),
    ...myApprovals().map(a => ['a', `بانتظار اعتمادك: ${a.subject}`, a.amount ? sar(a.amount) : '', 'approvals'])
  ].slice(0, 6);
  const unread = S.notifs.filter(n => !n.read && visN(n)).slice(0, 5);
  return `
  <div class="hd"><div><h1>صباح الخير، هذه إحاطة اليوم</h1><p class="mut">${dG(today())} · ${dH(today())} · الدور: ${ROLES[S.role].n}</p></div>
  <div class="row noprint"><button type="button" class="y" data-act="quick">إضافة سريعة</button><button type="button" data-act="copyBrief">نسخ الإحاطة</button><button type="button" class="p" data-act="pres">العرض التنفيذي</button></div></div>
  <section class="hero">
    <div class="big"><div class="n num">${crit.length}</div><h2>مواعيد حرجة خلال 48 ساعة أو متأخرة</h2>
      <p>${late.length} متأخر، و${week.length} موعدًا خلال سبعة أيام عبر ${new Set(week.map(d => d.m.track)).size} مسارات. يتولى محرك الأتمتة التصعيد للشريك المسؤول دون تكرار.</p>
      <div class="row" style="margin-top:14px"><button type="button" class="p" data-go="matters" data-sub="dl">فتح لوحة المواعيد</button><button type="button" data-act="autoplan">خطة اليوم الذاتية</button><button type="button" data-act="runRules">تشغيل المحرك الآن</button></div></div>
    <div class="brief"><h3 style="margin-bottom:6px">جدول اليوم وأولوياته</h3><div class="list">
      ${brief.length ? brief.map(([c, t, s, v]) => `<div class="li"><span class="dot ${c}"></span><div class="grow"><a href="#${v}">${esc(t)}</a><br><small>${esc(s)}</small></div></div>`).join('') : '<div class="empty">لا أولويات عاجلة اليوم</div>'}
    </div></div>
  </section>
  ${strip14()}
  <div class="grid g2" style="margin-bottom:16px">${earlyCard()}${healthCard()}</div>
  <div class="grid g4" style="margin-bottom:16px">
    <button type="button" class="k" data-go="matters"><b class="num">${open.length}</b><span>مسألة مفتوحة في ${new Set(open.map(m => m.track)).size} مسارات</span></button>
    <button type="button" class="k ${lateIn.length ? 'r' : 'g'}" data-go="intake"><b class="num">${sla}%</b><span>الالتزام بالرد خلال يوم عمل</span></button>
    <button type="button" class="k ${pendAp.length ? 'a' : 'g'}" data-go="approvals"><b class="num">${pendAp.length}</b><span>موافقات معلقة · ${sar(pendAp.reduce((s, a) => s + a.amount, 0))}</span></button>
    <button type="button" class="k ${overdueTasks().length ? 'r' : 'g'}" data-go="tasks"><b class="num">${overdueTasks().length}</b><span>مهام متأخرة من ${S.tasks.filter(t => t.col !== 3).length} مفتوحة</span></button>
  </div>
  <div class="grid g2">
    <div class="card"><h3>المسائل المفتوحة حسب المسار <small>الرياض / الظهران</small></h3><div class="bars">
      ${TRACKS.map(t => { const ms = open.filter(m => m.track === t.id); const r = ms.filter(m => m.office === 'الرياض').length; return `<a class="bar" href="#matters" data-track="${t.id}" style="color:inherit;text-decoration:none"><span>${t.s}</span><span class="tr"><i class="${ms.some(m => risk(m) >= 50) ? 'y' : ''}" style="width:${100 * ms.length / maxT}%"></i></span><b class="num">${ms.length}</b></a><small style="margin-top:-6px;padding-inline-start:0">${r} الرياض · ${ms.length - r} الظهران</small>`; }).join('')}
    </div><p class="mut" style="font-size:13px;margin-top:10px">الشريط الأصفر: مسار فيه مسألة عالية المخاطر.</p></div>
    <div class="card"><h3>أعلى المسائل مخاطرةً <a href="#matters" style="font-size:14px">الكل</a></h3>
      <div class="scroll"><table><thead><tr><th>المسألة</th><th>المسار</th><th>المخاطر</th></tr></thead><tbody>
      ${top.map(m => `<tr class="click" data-matter="${m.id}"><td>${esc(m.title)}<br><small>${m.id} · ${esc(m.owner)}</small></td><td>${trk(m.track).s}</td><td>${riskTag(risk(m))}</td></tr>`).join('')}
      </tbody></table></div>
      <p class="mut" style="font-size:13px">درجة المخاطر معلنة: قرب المواعيد وتأخرها + قيمة المسألة + درجة السرية.</p></div>
    <div class="card"><h3>آخر تنبيهات المحرك <a href="#auto" style="font-size:14px">صندوق التنبيهات</a></h3><div class="list">
      ${unread.length ? unread.map(n => `<div class="li"><span class="dot ${n.lvl}"></span><div class="grow">${esc(n.text)}<br><small>${esc(n.to)} · ${n.at}</small></div></div>`).join('') : '<div class="empty">لا تنبيهات غير مقروءة</div>'}
    </div></div>
    <div class="card"><h3>الذكاء الاصطناعي اليوم <a href="#ai" style="font-size:14px">المختبر</a></h3>${(() => { const st = aiStats(); return `<div class="grid" style="grid-template-columns:repeat(3,minmax(0,1fr))"><div><b class="num" style="font-size:26px">${st.n}</b><br><small class="mut">استدعاء</small></div><div><b class="num" style="font-size:26px">${st.pend}</b><br><small class="mut">بانتظار مراجعة</small></div><div><b class="num" style="font-size:26px">${st.mins}</b><br><small class="mut">دقيقة موفّرة</small></div></div><div class="row" style="margin-top:12px"><button type="button" class="p" data-go="ai" data-sub="brief">إحاطة ذكية</button><button type="button" data-act="copilot">اسأل محور</button><button type="button" data-go="ai" data-sub="triage">فرز رسالة</button></div>`; })()}</div>
    <div class="card"><h3>المكتبان</h3><div class="grid" style="grid-template-columns:1fr 1fr">
      ${OFFICES.map(o => { const ms = open.filter(m => m.office === o); const dd = dls.filter(d => d.m.office === o && daysLeft(d.date) <= 7).length; return `<div><h3>${o}</h3><p><b class="num" style="font-size:28px">${ms.length}</b> مسألة</p><p class="mut">${dd} موعد خلال أسبوع<br>${S.meetings.filter(m => m.date >= today() && m.place.includes(o)).length} اجتماع قادم</p></div>`; }).join('')}
    </div></div>
  </div>`;
}
function briefText() {
  const dls = allDeadlines().filter(d => daysLeft(d.date) <= 7).sort((a, b) => a.date.localeCompare(b.date));
  const L = [`إحاطة المكتب التنفيذي — ${dG(today())} (${dH(today())})`, ''];
  L.push('اجتماعات اليوم:'); S.meetings.filter(m => m.date === today()).forEach(m => L.push(`• ${m.time} ${m.title} — ${m.place}`));
  L.push('', 'المواعيد خلال 7 أيام:'); dls.forEach(d => L.push(`• ${dG(d.date)} | ${d.t} | ${d.m.title} | ${d.m.owner} | ${dlLabel(d.date)}`));
  L.push('', 'موافقات معلقة:'); AP().filter(a => a.status === 'معلق').forEach(a => L.push(`• ${a.subject} — ${a.amount ? sar(a.amount) : 'بدون مبلغ'} — المعتمد: ${approver(a).who}`));
  L.push('', 'طلبات خدمة جديدة:'); S.intake.filter(i => i.stage < 5).forEach(i => L.push(`• ${i.id} ${i.client} — ${trk(i.track).s} — ${i.replied ? 'تم الرد' : 'الرد مستحق ' + dG(intakeDue(i))}`));
  return L.join('\n');
}

/* ========== 2) استقبال الطلبات ========== */
const IN_STAGES = ['تسجيل الطلب', 'فحص التعارض', 'اعرف عميلك', 'عرض الأتعاب', 'خطاب التكليف', 'تحويل لمسألة'];
const KYC = [['cr', 'السجل التجاري أو الهوية'], ['id', 'هوية المفوض بالتوقيع'], ['auth', 'التفويض أو الوكالة']];
function conflictScan(i) {
  const c = norm(i.client), o = norm(i.opp), hits = [];
  S.matters.forEach(m => {
    if (o && norm(m.client) === o) hits.push(`الطرف المقابل «${i.opp}» عميل قائم في ${m.id}`);
    if (c && m.opp && norm(m.opp) === c) hits.push(`مقدم الطلب «${i.client}» طرف مقابل في ${m.id}`);
  });
  S.intake.forEach(x => { if (x.id !== i.id && o && norm(x.client) === o) hits.push(`الطرف المقابل مقدم طلب آخر ${x.id}`); });
  return hits;
}
function vIntake() {
  const f = sub.intake?.f || 'open';
  const list = S.intake.filter(i => f === 'all' ? true : f === 'done' ? i.stage >= 5 : i.stage < 5);
  return `<div class="hd"><div><h1>استقبال طلبات الخدمة</h1><p class="mut">مسار موحد من الطلب إلى المسألة: رد خلال يوم عمل كما تلتزم الشركة، ثم فحص تعارض المصالح، فـ«اعرف عميلك»، فعرض الأتعاب قبل بدء العمل، فخطاب التكليف.</p></div>
  <div class="row"><button type="button" class="y" data-act="newIntake">طلب خدمة جديد</button><button type="button" data-go="ai" data-sub="triage">فرز ذكي من رسالة</button></div></div>
  <div class="tabs">${[['open', 'قيد المعالجة'], ['done', 'محوّلة'], ['all', 'الكل']].map(([k, n]) => `<button type="button" class="${f === k ? 'on' : ''}" data-sub="intake" data-k="f" data-v="${k}">${n}</button>`).join('')}</div>
  <div class="grid g2">${list.length ? list.map(i => intakeCard(i)).join('') : '<div class="empty">لا طلبات في هذا التصنيف</div>'}</div>`;
}
function intakeCard(i) {
  const due = intakeDue(i), late = intakeLate(i), hits = conflictScan(i);
  const kycOk = KYC.every(([k]) => i.kyc[k]);
  let act = '';
  if (i.stage === 0) act = `<button type="button" class="p" data-in="reply" data-id="${i.id}" ${i.replied ? 'disabled' : ''}>تسجيل الرد الأولي</button><button type="button" data-in="next" data-id="${i.id}">إحالة لفحص التعارض</button>`;
  if (i.stage === 1) act = hits.length ? `<div class="warn" style="width:100%">تعارض محتمل:<br>${hits.map(esc).join('<br>')}</div><button type="button" data-in="clear" data-id="${i.id}">تصفية بقرار موثق</button><button type="button" class="d" data-in="decline" data-id="${i.id}">اعتذار عن الطلب</button>` : `<div class="ok" style="width:100%">لا تعارض في السجل الحالي</div><button type="button" class="p" data-in="clear" data-id="${i.id}">اعتماد نتيجة الفحص</button>`;
  if (i.stage === 2) act = KYC.map(([k, n]) => `<label class="chk"><input type="checkbox" data-kyc="${k}" data-id="${i.id}" ${i.kyc[k] ? 'checked' : ''}>${n}</label>`).join('') + `<button type="button" class="p" data-in="next" data-id="${i.id}" ${kycOk ? '' : 'disabled'}>اكتمل التحقق</button>`;
  if (i.stage === 3) act = i.fee ? `<span class="tag t-b">عرض الأتعاب ${sar(i.fee)}</span> <span class="tag">${feeStatus(i)}</span><button type="button" data-in="next" data-id="${i.id}" ${feeStatus(i) === 'معتمد' ? '' : 'disabled'}>إعداد خطاب التكليف</button>` : `<button type="button" class="p" data-in="fee" data-id="${i.id}">إعداد عرض الأتعاب ورفعه للاعتماد</button>`;
  if (i.stage === 4) act = `<button type="button" data-in="letter" data-id="${i.id}">معاينة خطاب التكليف</button><button type="button" class="p" data-in="convert" data-id="${i.id}">توقيع العميل وفتح المسألة</button>`;
  if (i.stage >= 5) act = i.stage === 6 ? '<span class="tag t-r">معتذر عنه</span>' : `<span class="tag t-g">حُوّل إلى ${esc(i.matter || '')}</span>`;
  return `<div class="card"><h3><span>${esc(i.client)} <small>${i.id}</small></span>${i.stage < 5 ? (i.replied ? '<span class="tag t-g">تم الرد</span>' : late ? '<span class="tag t-r">تجاوز مهلة الرد</span>' : `<span class="tag t-a">الرد قبل ${dG(due)}</span>`) : ''}</h3>
  <p>${esc(i.subject)}</p><p class="mut" style="font-size:14px">${trk(i.track).n} · ${i.office} · ${esc(i.ctype)} · ورد عبر ${esc(i.channel)} في ${dG(i.received)}${i.opp ? ' · الطرف المقابل: ' + esc(i.opp) : ''}</p>
  <div class="stp">${IN_STAGES.map((s, k) => `<span class="${k < Math.min(i.stage, 5) ? 'done' : k === i.stage ? 'cur' : ''}">${s}</span>`).join('')}</div>
  ${i.conflict ? `<p style="font-size:13.5px" class="mut">نتيجة التعارض: ${i.conflict.st === 'clear' ? 'مصفّى' : 'تعارض'} — ${esc(i.conflict.by)} ${i.conflict.note ? '— ' + esc(i.conflict.note) : ''}</p>` : ''}
  <div class="row">${act}</div></div>`;
}
const feeStatus = i => { const a = S.approvals.find(x => x.src === i.id); return a ? a.status : 'غير مرفوع'; };
function intakeAct(kind, id) {
  const i = S.intake.find(x => x.id === id); if (!i) return;
  if (kind === 'reply') { if (!guard('intake', 'تسجيل الرد على طلب خدمة')) return; snap(); i.replied = true; i.repliedAt = nowStamp(); log('رد أولي على طلب خدمة', id); return commit('سُجّل الرد الأولي ضمن المهلة' + (intakeLate(i) ? '' : '')); }
  if (kind === 'next') { if (!guard('intake', 'نقل طلب خدمة')) return; if (i.stage === 0 && !i.replied) return toast('سجّل الرد الأولي أولًا: الشركة تلتزم بالرد خلال يوم عمل'); snap(); i.stage++; log('نقل طلب خدمة إلى: ' + IN_STAGES[i.stage], id); return commit('انتقل الطلب إلى: ' + IN_STAGES[i.stage]); }
  if (kind === 'clear') {
    if (!can('clear')) { notify(`طلب تصفية تعارض للطلب ${id} بانتظار مسؤول الامتثال`, 'a', 'مسؤول الامتثال', id); return deny('تصفية تعارض المصالح (أُرسل إشعار لمسؤول الامتثال)'); }
    const hits = conflictScan(i);
    return dlg(dlgHead('قرار فحص التعارض — ' + esc(i.id)) + `<form id="fClear" class="fm"><p class="full">${hits.length ? '<span class="warn">' + hits.map(esc).join('<br>') + '</span>' : 'لا تعارض في السجل.'}</p>
      <label class="full">مسوّغ القرار (إلزامي)<textarea name="note" required placeholder="مثال: الطرف المقابل في مسألة منتهية دون معلومات سرية مرتبطة، وأُخذت موافقة كتابية من الطرفين"></textarea></label>
      <div class="row full"><button class="p">اعتماد التصفية</button></div></form>`, d => d.querySelector('#fClear').onsubmit = e => { e.preventDefault(); const note = formData(e.target).note.trim(); if (!note) return; snap(); i.conflict = { st: 'clear', by: ROLES[S.role].n, at: today(), note, hits: hits.length }; i.stage = 2; log('تصفية تعارض المصالح', id, true, note); closeDlg(); commit('اعتُمدت نتيجة فحص التعارض'); });
  }
  if (kind === 'decline') { if (!guard('clear', 'الاعتذار عن طلب')) return; snap(); i.stage = 6; i.conflict = { st: 'conflict', by: ROLES[S.role].n, at: today() }; log('اعتذار عن طلب بسبب التعارض', id); return commit('سُجّل الاعتذار عن الطلب'); }
  if (kind === 'fee') {
    return dlg(dlgHead('عرض الأتعاب — ' + esc(i.client)) + `<form id="fFee" class="fm"><label>المبلغ (ر.س)<input name="fee" type="number" min="1000" step="500" value="60000" required></label><label>أساس التسعير<select name="basis">${opt(['مبلغ مقطوع', 'ساعات عمل بسقف', 'مراحل'])}</select></label>
      <p class="full note">يُحدّد المعتمِد تلقائيًا من مصفوفة الصلاحيات بحسب المبلغ.</p><div class="row full"><button class="p">رفع للاعتماد</button></div></form>`, d => d.querySelector('#fFee').onsubmit = e => {
      e.preventDefault(); const v = formData(e.target); snap(); i.fee = +v.fee; S.seq.ap++;
      const a = { id: 'AP-' + pad(S.seq.ap).padStart(3, '0'), type: 'عرض أتعاب', subject: 'عرض أتعاب — ' + i.client + ' (' + v.basis + ')', amount: i.fee, req: ROLES[S.role].n, date: today(), status: 'معلق', reason: '', src: i.id };
      S.approvals.unshift(a); notify(`عرض أتعاب ${sar(i.fee)} بانتظار ${approver(a).who}`, 'a', approver(a).who, a.id); log('رفع عرض أتعاب للاعتماد', a.id, true, sar(i.fee)); closeDlg(); commit('رُفع العرض إلى: ' + approver(a).who);
    });
  }
  if (kind === 'letter') return showTemplate('engage', { client: i.client, matter: i.subject, fee: sar(i.fee), track: trk(i.track).n, office: i.office });
  if (kind === 'convert') {
    if (!guard('create', 'فتح مسألة')) return; snap(); S.seq.m++;
    const id2 = 'M-2026-' + S.seq.m; const owner = PARTNER_OF[i.track] || 'محامٍ أول';
    S.matters.unshift({ id: id2, title: i.subject, track: i.track, office: i.office, client: i.client, opp: i.opp, owner, stage: 'البدء', value: i.fee, conf: 'سري', opened: today(), status: 'مفتوحة', notes: [], deadlines: [{ id: uid('d'), t: 'اجتماع انطلاق مع العميل', date: addBD(today(), 3), done: false }] });
    S.tasks.unshift({ id: uid('t'), title: 'فتح الملف ومنح صلاحيات الفريق — ' + id2, owner: 'السكرتير التنفيذي', due: addBD(today(), 1), col: 0, matter: id2, src: 'استقبال' });
    i.stage = 5; i.matter = id2; log('تحويل طلب إلى مسألة', id2, true, i.id); notify(`فُتحت المسألة ${id2} وأُسندت إلى ${owner}`, 'g', owner, id2); return commit('فُتحت المسألة ' + id2);
  }
}
function newIntake() {
  if (!guard('intake', 'تسجيل طلب خدمة')) return;
  dlg(dlgHead('طلب خدمة جديد') + `<form id="fIn" class="fm">
  <label>اسم العميل<input name="client" required></label><label>نوع العميل<select name="ctype">${opt(['شركة', 'جهة حكومية', 'فرد', 'غير ربحي', 'شركة دولية'])}</select></label>
  <label>الطرف المقابل (إن وجد)<input name="opp" placeholder="يُفحص تلقائيًا مقابل السجل"></label><label>المسار<select name="track">${trackOpts()}</select></label>
  <label>المكتب<select name="office">${opt(OFFICES)}</select></label><label>قناة الورود<select name="channel">${opt(['نموذج الموقع', 'هاتف', 'واتساب', 'بريد', 'حضوري'])}</select></label>
  <label class="full">موضوع الطلب<input name="subject" required></label>
  <div class="row full"><button class="p">تسجيل وحساب مهلة الرد</button></div></form>`, d => d.querySelector('#fIn').onsubmit = e => {
    e.preventDefault(); const v = formData(e.target); snap(); S.seq.in++;
    const i = { id: 'IN-' + String(S.seq.in).padStart(4, '0'), received: today(), ...v, stage: 0, conflict: null, kyc: {}, fee: 0, owner: 'السكرتير التنفيذي', replied: false };
    S.intake.unshift(i); const hits = conflictScan(i); log('تسجيل طلب خدمة', i.id);
    if (hits.length) notify(`تعارض محتمل في ${i.id}: ${hits[0]}`, 'r', 'مسؤول الامتثال', i.id);
    closeDlg(); sub.intake = { f: 'open' }; commit(`سُجّل ${i.id} — الرد مستحق قبل ${dG(intakeDue(i))}${hits.length ? ' · تنبيه تعارض محتمل' : ''}`);
  });
}

/* ========== 3) المسائل والمواعيد ========== */
function vMatters() {
  const st = sub.matters || {}; const mode = st.mode || 'list', tr = st.track || '', of = st.office || '', q = norm(st.q || '');
  let ms = M().filter(m => (st.closed ? true : m.status === 'مفتوحة') && (!tr || m.track === tr) && (!of || m.office === of) && (!q || norm(m.title + m.client + m.id + m.owner).includes(q)));
  ms.sort((a, b) => risk(b) - risk(a));
  const head = `<div class="hd"><div><h1>المسائل والمواعيد</h1><p class="mut">سجل واحد لكل مسائل المسارات الثمانية في المكتبين. المهل تُحسب بأيام العمل (الأحد–الخميس) وتظهر بالهجري والميلادي.</p></div>
  <div class="row"><button type="button" class="y" data-act="newMatter">مسألة جديدة</button><button type="button" data-act="csvMatters">نسخ CSV</button></div></div>
  <div class="tabs">${[['list', 'سجل المسائل'], ['board', 'لوحة المراحل'], ['dl', 'لوحة المواعيد'], ['track', 'حسب المسار']].map(([k, n]) => `<button type="button" class="${mode === k ? 'on' : ''}" data-sub="matters" data-k="mode" data-v="${k}">${n}</button>`).join('')}</div>
  <div class="fm noprint" style="margin-bottom:14px"><label>بحث<input id="mq" value="${esc(st.q || '')}" placeholder="اسم مسألة أو عميل أو رقم"></label>
  <label>المسار<select id="mtr"><option value="">كل المسارات</option>${trackOpts(tr)}</select></label><label>المكتب<select id="mof"><option value="">المكتبان</option>${opt(OFFICES, of)}</select></label>
  <label class="chk" style="align-self:end"><input type="checkbox" id="mcl" ${st.closed ? 'checked' : ''}>إظهار المغلقة</label></div>${hiddenCount() ? `<p class="note noprint" style="margin-bottom:12px">${hiddenCount()} مسألة محجوبة عن دورك بجدار أخلاقي، ولا تظهر في أي شاشة أو بحث أو تقرير.</p>` : ''}`;
  if (mode === 'board') return head + phaseBoard(ms);
  if (mode === 'dl') {
    const ids = new Set(ms.map(m => m.id));
    const dls = allDeadlines().filter(d => ids.has(d.m.id)).sort((a, b) => a.date.localeCompare(b.date));
    const groups = [['متأخر', 'r'], ['خلال 48 ساعة', 'r'], ['خلال 7 أيام', 'a'], ['لاحق', 'g']];
    return head + `<div class="grid g2">${groups.map(([g, c]) => { const x = dls.filter(d => dlLabel(d.date) === g); return `<div class="card"><h3>${g} <span class="tag t-${c}">${x.length}</span></h3><div class="list">${x.length ? x.map(d => `<div class="li"><label class="chk" style="padding:0"><input type="checkbox" data-dldone="${d.m.id}|${d.id}" aria-label="إنجاز"></label><div class="grow"><b>${esc(d.t)}</b><br><a href="#matters" data-matter="${d.m.id}">${esc(d.m.title)}</a><br><small>${esc(d.m.owner)} · ${d.m.office}</small></div><div class="when">${dG(d.date)}<br>${dH(d.date)}<br>${relDay(d.date)}</div></div>`).join('') : '<div class="empty">لا شيء</div>'}</div></div>`; }).join('')}</div>`;
  }
  if (mode === 'track') {
    return head + `<div class="grid g3">${TRACKS.filter(t => !tr || t.id === tr).map(t => { const x = ms.filter(m => m.track === t.id); return `<div class="card"><h3>${t.n}</h3><p class="mut" style="font-size:14px">${x.length} مسألة · ${sar(x.reduce((s, m) => s + m.value, 0))}</p><div class="list">${x.map(m => `<div class="li"><span class="dot ${risk(m) >= 50 ? 'r' : risk(m) >= 25 ? 'a' : 'g'}"></span><div class="grow"><a href="#matters" data-matter="${m.id}">${esc(m.title)}</a><br><small>${m.stage} · ${m.office}</small></div></div>`).join('') || '<div class="empty">لا مسائل</div>'}</div></div>`; }).join('')}</div>`;
  }
  return head + `<div class="card scroll"><table class="stack"><thead><tr><th>المسألة</th><th>المسار</th><th>المكتب</th><th>المسؤول</th><th>المرحلة</th><th>الموعد القادم</th><th>المخاطر</th></tr></thead><tbody>
  ${ms.map(m => { const nx = m.deadlines.filter(d => !d.done).sort((a, b) => a.date.localeCompare(b.date))[0]; return `<tr class="click" data-matter="${m.id}"><td><b>${esc(m.title)}</b>${m.wall && m.wall.on ? ' <span class="tag t-b">جدار أخلاقي</span>' : ''}<br><small>${m.id} · ${esc(m.client)}</small></td><td>${trk(m.track).s}</td><td>${m.office}</td><td>${esc(m.owner)}</td><td>${m.status === 'مفتوحة' ? esc(m.stage) : '<span class="tag">مغلقة</span>'}</td><td>${nx ? `<span class="tag t-${dlClass(nx.date)}">${dG(nx.date)}</span><br><small>${esc(nx.t)}</small>` : '—'}</td><td>${riskTag(risk(m))}</td></tr>`; }).join('') || '<tr><td colspan="7"><div class="empty">لا نتائج مطابقة</div></td></tr>'}
  </tbody></table></div>`;
}
after.matters = () => {
  const upd = (k, v) => { sub.matters = Object.assign(sub.matters || {}, { [k]: v }); render(); };
  const q = $('#mq'); if (q) { q.oninput = () => { sub.matters = Object.assign(sub.matters || {}, { q: q.value }); clearTimeout(q._t); q._t = setTimeout(() => { render(); const n = $('#mq'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 250); }; }
  $('#mtr') && ($('#mtr').onchange = e => upd('track', e.target.value));
  $('#mof') && ($('#mof').onchange = e => upd('office', e.target.value));
  $('#mcl') && ($('#mcl').onchange = e => upd('closed', e.target.checked));
  if ($('#phk')) bindPhase();
};
function openMatter(id) {
  const m = findMatter(id); if (!m) return;
  if (!visM(m)) { log('محاولة فتح مسألة خلف جدار أخلاقي', id, false, 'حجب الجدار'); save(); return toast('هذه المسألة محجوبة عن دورك بجدار أخلاقي'); }
  const dl = [...m.deadlines].sort((a, b) => a.date.localeCompare(b.date));
  const rel = { t: S.tasks.filter(t => t.matter === id), c: S.corr.filter(c => c.matter === id) };
  dlg(dlgHead(esc(m.title)) + `<p class="mut">${m.id} · ${trk(m.track).n} · ${m.office} · العميل: ${esc(m.client)}${m.opp ? ' · الطرف المقابل: ' + esc(m.opp) : ''} · ${esc(m.conf)}</p>
  <div class="row" style="margin:8px 0">${riskTag(risk(m))}<span class="tag">${esc(m.stage)}</span><span class="tag">${sar(m.value)}</span><span class="tag">المسؤول: ${esc(m.owner)}</span></div>
  <div class="fm" style="margin:10px 0"><label>المرحلة<input id="mStage" value="${esc(m.stage)}"></label><label>المسؤول<select id="mOwner">${opt(PEOPLE, m.owner)}</select></label></div>
  <h3 style="margin:14px 0 6px">المواعيد</h3><div class="list">${dl.map(d => `<div class="li"><label class="chk" style="padding:0"><input type="checkbox" data-mdl="${d.id}" ${d.done ? 'checked' : ''} aria-label="إنجاز"></label><div class="grow" style="${d.done ? 'text-decoration:line-through;opacity:.6' : ''}">${esc(d.t)}</div><div class="when">${dG(d.date)} · ${dH(d.date)}<br>${d.done ? 'منجز' : `<span class="tag t-${dlClass(d.date)}">${relDay(d.date)}</span>`}</div></div>`).join('') || '<div class="empty">لا مواعيد</div>'}</div>
  <form id="fDl" class="fm" style="margin-top:8px"><label>موعد جديد<input name="t" required placeholder="مثال: جلسة، تقديم مذكرة"></label><label>بعد (أيام عمل)<input name="bd" type="number" min="0" value="5"></label><label>أو بتاريخ<input name="date" type="date"></label><div class="row" style="align-self:end"><button class="p">إضافة</button></div></form>
  <h3 style="margin:14px 0 6px">ملاحظات المتابعة</h3><div class="list">${m.notes.map(n => `<div class="li"><div class="grow">${esc(n.t)}<br><small>${esc(n.by)} · ${n.at}</small></div></div>`).join('') || '<small class="mut">لا ملاحظات</small>'}</div>
  <form id="fNote" class="row" style="margin-top:6px"><input name="t" placeholder="أضف ملاحظة" style="flex:1"><button>حفظ</button></form>
  ${m.wall && m.wall.on ? `<p class="note">جدار أخلاقي فعّال — مسموح: ${m.wall.roles.map(r => ROLES[r].n).join('، ')} · السبب: ${esc(m.wall.reason)}</p>` : ''}
  ${docsHtml(m)}
  ${matterRel(m)}
  <div class="row" style="margin-top:12px"><button type="button" data-mx="task">مهمة مرتبطة</button><button type="button" data-mx="letter">خطاب إشعار موعد</button><button type="button" data-mx="ai">ملخص تنفيذي بالذكاء</button><button type="button" data-mx="aic">تحديث للعميل بالذكاء</button><button type="button" data-mx="wall">${m.wall && m.wall.on ? 'إدارة الجدار الأخلاقي' : 'جدار أخلاقي'}</button><button type="button" class="d" data-mx="close">${m.status === 'مفتوحة' ? 'إغلاق المسألة' : 'إعادة فتح'}</button></div>`, d => {
    d.classList.add('side'); bindDocs(d, m);
    d.querySelector('[data-mx=wall]').onclick = () => wallDlg(id);
    d.querySelector('#mStage').onchange = e => { snap(); m.stage = e.target.value; log('تحديث مرحلة', id, true, m.stage); save(); render(); };
    d.querySelector('#mOwner').onchange = e => { if (!guard('edit', 'تغيير المسؤول')) return; snap(); m.owner = e.target.value; log('إسناد المسألة', id, true, m.owner); notify(`أُسندت إليك المسألة ${id}`, 'b', m.owner, id); save(); render(); };
    d.querySelectorAll('[data-mdl]').forEach(c => c.onchange = () => { const x = m.deadlines.find(y => y.id === c.dataset.mdl); snap(); x.done = c.checked; log(c.checked ? 'إنجاز موعد' : 'إلغاء إنجاز موعد', id, true, x.t); save(); render(); openMatter(id); });
    d.querySelector('#fDl').onsubmit = e => { e.preventDefault(); const v = formData(e.target); const date = v.date || addBD(today(), +v.bd || 0); snap(); m.deadlines.push({ id: uid('d'), t: v.t, date, done: false }); log('إضافة موعد', id, true, v.t + ' ' + date); save(); render(); openMatter(id); toast('أُضيف الموعد: ' + dG(date)); };
    d.querySelector('#fNote').onsubmit = e => { e.preventDefault(); const t = formData(e.target).t.trim(); if (!t) return; snap(); m.notes.unshift({ t, by: ROLES[S.role].n, at: nowStamp() }); log('ملاحظة متابعة', id); save(); openMatter(id); };
    d.querySelector('[data-mx=task]').onclick = () => { closeDlg(); newTask({ matter: id, owner: m.owner }); };
    d.querySelector('[data-mx=letter]').onclick = () => { const nx = dl.find(x => !x.done); showTemplate('hearing', { client: m.client, matter: m.title, date: nx ? dG(nx.date) + ' (' + dH(nx.date) + ')' : '', event: nx ? nx.t : '' }, id); };
    d.querySelector('[data-mx=ai]').onclick = () => { sub.ai = Object.assign(sub.ai || {}, { t: 'draft', dr: { type: 'exec', matter: id, ins: 'ملخص تنفيذي للإدارة: الوضع، المواعيد القادمة، المخاطر، القرار المطلوب' } }); go('ai'); };
    d.querySelector('[data-mx=aic]').onclick = () => { sub.ai = Object.assign(sub.ai || {}, { t: 'draft', dr: { type: 'update', matter: id, ins: 'تحديث دوري للعميل بالمستجدات والخطوات القادمة والمستندات المطلوبة' } }); go('ai'); };
    d.querySelector('[data-mx=close]').onclick = () => {
      if (!guard('close', 'إغلاق أو فتح مسألة')) return;
      if (m.status === 'مفتوحة' && m.deadlines.some(x => !x.done)) return toast('لا تُغلق المسألة وفيها مواعيد غير منجزة');
      snap(); m.status = m.status === 'مفتوحة' ? 'مغلقة' : 'مفتوحة'; log(m.status === 'مغلقة' ? 'إغلاق مسألة' : 'إعادة فتح مسألة', id); closeDlg(); commit(m.status === 'مغلقة' ? 'أُغلقت المسألة' : 'أُعيد فتح المسألة');
    };
  });
}
function newMatter() {
  if (!guard('create', 'إنشاء مسألة')) return;
  dlg(dlgHead('مسألة جديدة') + `<form id="fM" class="fm"><label class="full">عنوان المسألة<input name="title" required></label>
  <label>المسار<select name="track">${trackOpts()}</select></label><label>المكتب<select name="office">${opt(OFFICES)}</select></label>
  <label>العميل<input name="client" required></label><label>الطرف المقابل<input name="opp"></label>
  <label>القيمة التقديرية (ر.س)<input name="value" type="number" min="0" value="100000"></label><label>السرية<select name="conf">${opt(['سري', 'سري للغاية', 'داخلي'])}</select></label>
  <p class="full note">يُسند تلقائيًا إلى شريك المسار، ويُفحص الطرف المقابل مقابل العملاء القائمين.</p>
  <div class="row full"><button class="p">إنشاء</button></div></form>`, d => d.querySelector('#fM').onsubmit = e => {
    e.preventDefault(); const v = formData(e.target);
    const hits = S.matters.filter(m => v.opp && norm(m.client) === norm(v.opp)).map(m => m.id);
    if (hits.length && !can('clear')) { notify(`محاولة فتح مسألة ضد عميل قائم (${hits.join('، ')}) — مطلوب قرار الامتثال`, 'r', 'مسؤول الامتثال'); log('منع فتح مسألة لتعارض محتمل', hits.join(','), false); save(); closeDlg(); render(); return toast('أوقِف الإنشاء: الطرف المقابل عميل قائم. أُشعر مسؤول الامتثال'); }
    snap(); S.seq.m++; const id = 'M-2026-' + S.seq.m;
    S.matters.unshift({ id, title: v.title, track: v.track, office: v.office, client: v.client, opp: v.opp, owner: PARTNER_OF[v.track], stage: 'البدء', value: +v.value, conf: v.conf, opened: today(), status: 'مفتوحة', notes: [], deadlines: [] });
    log('إنشاء مسألة', id); closeDlg(); commit('أُنشئت ' + id); openMatter(id);
  });
}
function csvMatters() {
  const rows = [['الرقم', 'العنوان', 'المسار', 'المكتب', 'العميل', 'المسؤول', 'المرحلة', 'القيمة', 'المخاطر', 'الموعد القادم']];
  M().forEach(m => { const nx = m.deadlines.filter(d => !d.done).sort((a, b) => a.date.localeCompare(b.date))[0]; rows.push([m.id, m.title, trk(m.track).s, m.office, m.client, m.owner, m.status === 'مفتوحة' ? m.stage : 'مغلقة', m.value, risk(m), nx ? nx.date + ' ' + nx.t : '']); });
  copyText(rows.map(r => r.map(x => '"' + String(x).replace(/"/g, '""') + '"').join(',')).join('\n'));
}
