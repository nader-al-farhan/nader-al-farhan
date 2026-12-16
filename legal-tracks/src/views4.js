/* ========== الترقية: جدران أخلاقية، مراحل، مستندات، تكامل، أمان ========== */
const PHASES = ['الاستقبال والتخطيط', 'الدراسة والعناية الواجبة', 'الصياغة والتفاوض', 'المرافعة والجلسات', 'التنفيذ والإغلاق'];
const phaseOf = st => /البدء|التخطيط|الحصر/.test(st) ? 0 : /العناية|الملف النظامي|المراجعة/.test(st) ? 1 : /مسودة|المسودة|الصياغة|التفاوض/.test(st) ? 2 : /المرافعة|الاستئناف|جلس/.test(st) ? 3 : /التنفيذ|الإغلاق/.test(st) ? 4 : 1;
const DOC_SEED = { lit: [['لائحة الدعوى', 'مذكرة'], ['الحكم الابتدائي', 'حكم'], ['وكالة شرعية', 'مستند عميل']], cap: [['هيكل الصفقة', 'مذكرة'], ['قائمة طلب المعلومات', 'مراسلة']], con: [['مسودة الاتفاقية', 'عقد'], ['ملاحظات الطرف الآخر', 'مراسلة']], gov: [['مسودة اللائحة', 'مذكرة']], leg: [['المسودة الثانية', 'مذكرة']], nat: [['تقرير العناية الواجبة', 'مذكرة']], emp: [['صحيفة الدعوى العمالية', 'مذكرة'], ['عقد العمل', 'مستند عميل']], pm: [['خطة العمل', 'مذكرة']] };
function upgrade() {
  if (!S) return;
  S.matters.forEach((m, k) => {
    if (m.phase === undefined) m.phase = phaseOf(m.stage || '');
    if (!m.docs) m.docs = (DOC_SEED[m.track] || []).map(([name, kind], j) => ({ id: uid('f'), name, kind, ver: 1 + ((k + j) % 3), at: addDays(today(), -((k * 3 + j) % 20) - 1), by: m.owner, shared: j === 0 }));
  });
  if (S.v4) return;
  const w = S.matters.find(m => m.id === 'M-2026-112'); if (w && !w.wall) w.wall = { on: true, roles: ['ceo', 'partner'], reason: 'تعارض محتمل: الفريق سبق أن مثّل طرفًا مرتبطًا بالشركة المستهدفة', by: 'الرئيس التنفيذي', at: nowStamp() };
  S.approvals.forEach(a => { if (a.matter === undefined) a.matter = { 'AP-023': 'M-2026-112', 'AP-022': 'M-2026-107' }[a.id] || ''; });
  S.aiOfficer = S.aiOfficer || ''; S.pins = S.pins || {}; S.push = !!S.push;
  S.v4 = 1;
}
const visM = m => !!m && (!m.wall || !m.wall.on || m.wall.roles.includes(S.role));
function M() { return S.matters.filter(visM); }
const visT = t => !t.matter || visM(findMatter(t.matter) || { wall: null });
const visN = n => !n.ref || !/^M-\d{4}-\d{3}$/.test(n.ref) || visM(findMatter(n.ref) || { wall: null });
const AP = () => S.approvals.filter(visT);
const hiddenCount = () => S.matters.length - M().length;

/* ---------- الجدار الأخلاقي ---------- */
function wallDlg(id) {
  const m = findMatter(id); if (!m) return;
  if (!guard('close', 'إدارة جدار أخلاقي')) return;
  const w = m.wall && m.wall.on ? m.wall : { roles: [S.role], reason: '' };
  dlg(dlgHead('الجدار الأخلاقي — ' + esc(m.id)) + `<p class="mut">يحجب المسألة ومواعيدها ومهامها ومراسلاتها عن كل دور غير مُدرج، في كل الشاشات والبحث والتقارير والذكاء الاصطناعي. كل محاولة فتح من دور محجوب تُسجَّل في التدقيق.</p>
  <form id="fW" class="fm"><div class="full">${Object.entries(ROLES).map(([k, r]) => `<label class="chk"><input type="checkbox" name="r" value="${k}" ${w.roles.includes(k) || k === S.role ? 'checked' : ''} ${k === S.role ? 'disabled' : ''}>${r.n}${k === S.role ? ' (دورك)' : ''}</label>`).join('')}</div>
  <label class="full">سبب الجدار (يُحفظ في السجل)<textarea name="reason" required>${esc(w.reason)}</textarea></label>
  <div class="row full"><button class="p">${m.wall && m.wall.on ? 'تحديث الجدار' : 'تفعيل الجدار'}</button>${m.wall && m.wall.on ? '<button type="button" class="d" id="wOff">رفع الجدار</button>' : ''}</div></form>`, d => {
    d.querySelector('#fW').onsubmit = e => { e.preventDefault(); const roles = [S.role, ...$$('input[name=r]:checked', d).map(x => x.value)].filter((x, i, a) => a.indexOf(x) === i); const reason = e.target.reason.value.trim(); if (!reason) return toast('اذكر السبب'); snap(); m.wall = { on: true, roles, reason, by: ROLES[S.role].n, at: nowStamp() }; log('تفعيل جدار أخلاقي', id, true, roles.map(r => ROLES[r].n).join('، ')); notify(`فُعّل جدار أخلاقي على ${id}`, 'b', 'مسؤول الامتثال', id); closeDlg(); commit('فُعّل الجدار الأخلاقي'); };
    const off = d.querySelector('#wOff'); if (off) off.onclick = () => { snap(); m.wall.on = false; log('رفع جدار أخلاقي', id); closeDlg(); commit('رُفع الجدار'); };
  });
}

/* ---------- مستندات المسألة ---------- */
function docsHtml(m) {
  return `<h3 style="margin:14px 0 6px">المستندات <small class="mut">(${m.docs.length})</small></h3><div class="list">${m.docs.map(f => `<div class="li"><div class="grow"><b>${esc(f.name)}</b> <span class="tag">إصدار ${f.ver}</span> <span class="tag">${esc(f.kind)}</span>${f.shared ? ' <span class="tag t-g">مشارك مع العميل</span>' : ''}<br><small>${esc(f.by)} · ${dG(f.at)}</small></div><div class="row"><button type="button" class="sm" data-fv="${f.id}">إصدار جديد</button><button type="button" class="sm" data-fs="${f.id}">${f.shared ? 'إيقاف المشاركة' : 'مشاركة مع العميل'}</button></div></div>`).join('') || '<div class="empty">لا مستندات</div>'}</div>
  <form id="fDoc" class="fm" style="margin-top:6px"><label>مستند جديد<input name="name" required placeholder="اسم المستند"></label><label>النوع<select name="kind">${opt(['مذكرة', 'عقد', 'مراسلة', 'حكم', 'مستند عميل'])}</select></label><label>أو من ملف (الاسم فقط)<input type="file" id="docFile"></label><div class="row" style="align-self:end"><button class="p">إضافة</button></div></form>`;
}
function bindDocs(d, m) {
  const re = () => { save(); render(); openMatter(m.id); };
  d.querySelectorAll('[data-fv]').forEach(b => b.onclick = () => { const f = m.docs.find(x => x.id === b.dataset.fv); if (!guard('edit', 'إصدار مستند')) return; snap(); f.ver++; f.at = today(); f.by = ROLES[S.role].n; log('إصدار جديد لمستند', m.id, true, f.name + ' v' + f.ver); re(); toast('الإصدار ' + f.ver); });
  d.querySelectorAll('[data-fs]').forEach(b => b.onclick = () => { const f = m.docs.find(x => x.id === b.dataset.fs); if (!f.shared && m.conf === 'سري للغاية' && S.role !== 'ceo') return deny('مشاركة مستند «سري للغاية» مع العميل'); snap(); f.shared = !f.shared; log(f.shared ? 'مشاركة مستند مع العميل' : 'إيقاف مشاركة مستند', m.id, true, f.name); re(); });
  const fi = d.querySelector('#docFile'); fi.onchange = () => { const f = fi.files[0]; if (f) d.querySelector('#fDoc [name=name]').value = f.name; };
  d.querySelector('#fDoc').onsubmit = e => { e.preventDefault(); if (!guard('create', 'إضافة مستند')) return; const v = formData(e.target); snap(); m.docs.unshift({ id: uid('f'), name: v.name.trim(), kind: v.kind, ver: 1, at: today(), by: ROLES[S.role].n, shared: false }); log('إضافة مستند', m.id, true, v.name); re(); toast('أُضيف المستند'); };
}
function matterRel(m) {
  const ts = S.tasks.filter(t => t.matter === m.id), cs = S.corr.filter(c => c.matter === m.id);
  return ewLine(m) + `<h3 style="margin:14px 0 6px">المهام والمراسلات</h3><div class="list">${ts.map(t => `<div class="li"><span class="dot ${t.col === 3 ? 'g' : t.due && daysLeft(t.due) < 0 ? 'r' : 'a'}"></span><div class="grow">${esc(t.title)}<br><small>${esc(t.owner)} · ${COLS[t.col]}${t.due ? ' · ' + dG(t.due) : ''}</small></div></div>`).join('')}${cs.map(c => `<div class="li"><span class="dot b"></span><div class="grow">${c.dir === 'in' ? 'وارد' : 'صادر'} ${esc(c.ref)}: ${esc(c.subject)}<br><small>${esc(c.party)} · ${esc(c.status)}</small></div></div>`).join('') || (ts.length ? '' : '<div class="empty">لا مهام أو مراسلات مرتبطة</div>')}</div>`;
}

/* ---------- لوحة المراحل ---------- */
function phaseBoard(ms) {
  return `<div class="kan" style="grid-template-columns:repeat(5,minmax(210px,1fr))" id="phk">${PHASES.map((p, k) => { const x = ms.filter(m => m.status === 'مفتوحة' && m.phase === k); return `<div class="col" data-ph="${k}"><h3>${p}<span class="tag">${x.length}</span></h3>${x.map(m => { const nx = m.deadlines.filter(d => !d.done).sort((a, b) => a.date.localeCompare(b.date))[0]; return `<div class="tk" draggable="true" data-pk="${m.id}" data-matter="${m.id}"><b>${esc(m.title)}</b><div class="row"><span class="tag">${esc(m.client)}</span>${riskTag(risk(m))}${m.wall && m.wall.on ? '<span class="tag t-b">جدار</span>' : ''}</div>${nx ? `<small>${esc(nx.t)} · <span class="tag t-${dlClass(nx.date)}">${relDay(nx.date)}</span></small>` : ''}<div class="row"><button type="button" class="sm" data-phm="${m.id}|-1" ${k === 0 ? 'disabled' : ''} aria-label="المرحلة السابقة">السابقة</button><button type="button" class="sm" data-phm="${m.id}|1" ${k === 4 ? 'disabled' : ''} aria-label="المرحلة التالية">التالية</button></div></div>`; }).join('') || '<div class="empty">—</div>'}</div>`; }).join('')}</div><p class="mut" style="font-size:13px">اسحب البطاقة بين المراحل، أو استخدم «السابقة/التالية» من لوحة المفاتيح والجوال. كل نقل يُسجَّل.</p>`;
}
function bindPhase() {
  let drag = null;
  $$('[data-pk]').forEach(el => { el.ondragstart = () => { drag = el.dataset.pk; }; });
  $$('[data-ph]').forEach(col => {
    col.ondragover = e => { e.preventDefault(); col.classList.add('over'); };
    col.ondragleave = () => col.classList.remove('over');
    col.ondrop = e => { e.preventDefault(); col.classList.remove('over'); if (drag) setPhase(drag, +col.dataset.ph); drag = null; };
  });
}
function setPhase(id, n) {
  const m = findMatter(id); if (!m || n === m.phase || n < 0 || n > 4) return;
  if (!guard('edit', 'نقل مرحلة مسألة')) return;
  snap(); m.phase = n; log('نقل مسألة إلى مرحلة: ' + PHASES[n], id);
  if (n === 4) notify(`المسألة ${id} في مرحلة التنفيذ والإغلاق — راجع المواعيد المتبقية`, 'b', m.owner, id);
  commit('نُقلت إلى: ' + PHASES[n]);
}

/* ---------- شريط 14 يومًا ومؤشر الصحة ---------- */
function strip14() {
  const dls = allDeadlines(), mts = S.meetings;
  const days = Array.from({ length: 14 }, (_, k) => addDays(today(), k));
  return `<div class="card" style="margin-bottom:16px"><h3>الأيام الأربعة عشر القادمة <small class="mut">مواعيد · اجتماعات</small></h3><div class="s14">${days.map(d => { const a = dls.filter(x => x.date === d), b = mts.filter(x => x.date === d); const wk = isWeekend(parseD(d)); const c = a.some(x => daysLeft(x.date) <= 2) ? 'r' : a.length ? 'a' : ''; return `<button type="button" class="dc ${wk ? 'wk' : ''} ${c}" data-day="${d}" title="${dG(d)}: ${a.length} موعد، ${b.length} اجتماع"><small>${gFmt.format(parseD(d))}</small><b class="num">${a.length}</b><span>${b.length ? b.length + ' اجتماع' : wk ? 'عطلة' : '—'}</span></button>`; }).join('')}</div></div>`;
}
function dayDlg(d) {
  const a = allDeadlines().filter(x => x.date === d), b = S.meetings.filter(x => x.date === d);
  dlg(dlgHead(dG(d) + ' · ' + dH(d)) + `<div class="list">${a.map(x => `<div class="li"><span class="dot ${dlClass(x.date)}"></span><div class="grow"><b>${esc(x.t)}</b><br><a href="#matters" data-matter="${x.m.id}">${esc(x.m.title)}</a> · <small>${esc(x.m.owner)}</small></div></div>`).join('')}${b.map(x => `<div class="li"><span class="dot b"></span><div class="grow"><b>${x.time} — ${esc(x.title)}</b><br><small>${esc(x.place)}</small></div><button type="button" class="sm" data-meet="${x.id}">فتح</button></div>`).join('') || '<div class="empty">لا مواعيد ولا اجتماعات</div>'}</div>`);
}
function health() {
  const dls = allDeadlines(), late = dls.filter(d => daysLeft(d.date) < 0).length;
  const slaB = S.intake.filter(i => i.replied || intakeLate(i)), sla = slaB.length ? slaB.filter(i => !intakeLate(i)).length / slaB.length : 1;
  const ot = S.tasks.filter(t => t.col !== 3 && visT(t)), od = ot.filter(t => t.due && daysLeft(t.due) < 0).length;
  const pa = AP().filter(a => a.status === 'معلق'), stale = pa.filter(a => diffDays(a.date, today()) > 3).length;
  const ds = S.dsr.filter(x => x.status !== 'مغلق'), dsl = ds.filter(x => daysLeft(dsrDue(x)) < 0).length;
  const kbl = S.kb.filter(k => daysLeft(k.review) < 0).length;
  const ai = S.ai.log, aip = ai.filter(x => x.status === 'بانتظار المراجعة').length;
  const parts = [['المواعيد دون تأخير', 25, dls.length ? 1 - late / dls.length : 1, `${late} متأخر من ${dls.length}`], ['الرد خلال يوم عمل', 20, sla, Math.round(sla * 100) + '%'], ['المهام في وقتها', 15, ot.length ? 1 - od / ot.length : 1, `${od} متأخرة من ${ot.length}`], ['الموافقات دون تراكم', 10, pa.length ? 1 - stale / pa.length : 1, `${stale} أقدم من 3 أيام`], ['طلبات أصحاب البيانات ضمن المهلة', 10, ds.length ? 1 - dsl / ds.length : 1, `${dsl} متجاوزة من ${ds.length}`], ['مراجع المعرفة محدّثة', 10, S.kb.length ? 1 - kbl / S.kb.length : 1, `${kbl} تحتاج مراجعة`], ['مخرجات الذكاء مُراجَعة', 10, ai.length ? 1 - aip / ai.length : 1, `${aip} بانتظار المراجعة`]];
  return { score: Math.round(parts.reduce((s, [, w, v]) => s + w * Math.max(0, v), 0)), parts };
}
const hClass = s => s >= 80 ? 'g' : s >= 60 ? 'a' : 'r';
function healthCard() {
  const h = health();
  return `<div class="card"><h3>مؤشر الصحة التشغيلية <a href="#insights" style="font-size:14px">التفاصيل</a></h3><div class="row" style="align-items:center;gap:16px"><b class="num hs ${hClass(h.score)}">${h.score}</b><span class="mut" style="font-size:14px">من 100، محسوب لحظيًا من سبعة مؤشرات معلنة الأوزان. ${h.score >= 80 ? 'التشغيل مستقر.' : h.score >= 60 ? 'يحتاج انتباهًا.' : 'يحتاج تدخلًا اليوم.'}</span></div>
  <div class="bars" style="margin-top:10px">${h.parts.map(([n, w, v, s]) => `<div class="bar" title="${esc(s)}"><span>${n} <small class="mut">(${w})</small></span><span class="tr"><i class="${v < .8 ? 'y' : ''}" style="width:${Math.round(Math.max(0, v) * 100)}%"></i></span><b class="num">${Math.round(Math.max(0, v) * 100)}</b></div>`).join('')}</div></div>`;
}

/* ---------- مركز التحليلات ---------- */
function donut(segs) {
  const tot = segs.reduce((s, x) => s + x[1], 0) || 1; let off = 0; const C = 2 * Math.PI * 42;
  return `<svg viewBox="0 0 120 120" width="150" height="150" role="img" aria-label="${segs.map(s => s[0] + ' ' + s[1]).join('، ')}"><circle cx="60" cy="60" r="42" fill="none" stroke="var(--soft)" stroke-width="16"/>${segs.map(([n, v, c]) => { const len = C * v / tot; const el = `<circle cx="60" cy="60" r="42" fill="none" stroke="${c}" stroke-width="16" stroke-dasharray="${Math.max(0, len - 2)} ${C}" stroke-dashoffset="${-off}" transform="rotate(-90 60 60)"><title>${n}: ${v}</title></circle>`; off += len; return el; }).join('')}<text x="60" y="66" text-anchor="middle" font-size="22" font-weight="700" fill="var(--ink)">${tot}</text></svg>`;
}
function colBars(vals, labels, opts = {}) {
  const mx = Math.max(1, ...vals);
  return `<div class="cb">${vals.map((v, k) => `<div class="cbc ${opts.wk && opts.wk[k] ? 'wk' : ''}" title="${esc(labels[k])}: ${v}"><small class="num">${v || ''}</small><i style="height:${Math.round(100 * v / mx)}%"></i><em>${esc(opts.short ? opts.short[k] : labels[k])}</em></div>`).join('')}</div>`;
}
function vInsights() {
  const open = M().filter(m => m.status === 'مفتوحة');
  const lv = m => risk(m) >= 50 ? 0 : risk(m) >= 25 ? 1 : 2;
  const cnt = [0, 1, 2].map(k => open.filter(m => lv(m) === k).length);
  const h = health();
  const heat = PHASES.map((p, k) => [0, 1, 2].map(l => open.filter(m => m.phase === k && lv(m) === l).length));
  const hmx = Math.max(1, ...heat.flat());
  const d30 = Array.from({ length: 30 }, (_, k) => addDays(today(), k)); const dls = allDeadlines();
  const v30 = d30.map(d => dls.filter(x => x.date === d).length);
  const d14 = Array.from({ length: 14 }, (_, k) => addDays(today(), k - 13));
  const au = d14.map(d => S.audit.filter(a => a.at.slice(0, 10) === d).length), den = S.audit.filter(a => !a.ok).length;
  const top = Object.entries(S.audit.reduce((o, a) => (o[a.action] = (o[a.action] || 0) + 1, o), {})).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const aiBy = Object.entries(AI_TOOLS).map(([k, x]) => [x.n, S.ai.log.filter(l => l.tool === k).length]).filter(x => x[1]);
  const val = TRACKS.map(t => [t.s, open.filter(m => m.track === t.id).reduce((s, m) => s + m.value, 0)]); const vmx = Math.max(1, ...val.map(x => x[1]));
  const C3 = ['var(--red)', 'var(--amb)', 'var(--grn)'], N3 = ['مرتفع', 'متوسط', 'منخفض'];
  return `<div class="hd"><div><h1>مركز التحليلات</h1><p class="mut">كل رسم مقرون بأرقامه، ومحسوب لحظيًا من سجلات المنصة نفسها${hiddenCount() ? ` (يستثني ${hiddenCount()} مسألة خلف جدار أخلاقي عن دورك)` : ''}.</p></div><div class="row"><button type="button" class="y" data-act="pres">العرض التنفيذي</button></div></div>
  <div class="grid g4" style="margin-bottom:16px"><div class="k"><b class="num">${open.length}</b><span>مسألة مفتوحة</span></div><div class="k"><b class="num">${fmtN(Math.round(open.reduce((s, m) => s + m.value, 0) / 1e6 * 10) / 10)}</b><span>مليون ريال قيمة المحفظة</span></div><div class="k"><b class="num">${open.length ? Math.round(open.reduce((s, m) => s + risk(m), 0) / open.length) : 0}</b><span>متوسط درجة المخاطر</span></div><div class="k ${hClass(h.score)}"><b class="num">${h.score}</b><span>مؤشر الصحة التشغيلية</span></div></div>
  <div class="grid g2">
    <div class="card"><h3>توزيع المخاطر</h3><div class="row" style="align-items:center;gap:20px">${donut(N3.map((n, k) => [n, cnt[k], C3[k]]))}<div class="list" style="flex:1">${N3.map((n, k) => `<div class="li"><span class="dot ${['r', 'a', 'g'][k]}"></span><div class="grow">${n}</div><b class="num">${cnt[k]}</b><small class="mut">${open.length ? Math.round(100 * cnt[k] / open.length) : 0}%</small></div>`).join('')}</div></div></div>
    <div class="card"><h3>المخاطر × المرحلة</h3><div class="scroll"><table class="hm"><thead><tr><th>المرحلة</th>${N3.map(n => `<th>${n}</th>`).join('')}<th>المجموع</th></tr></thead><tbody>${heat.map((r, k) => `<tr><td>${PHASES[k]}</td>${r.map((v, l) => `<td title="${PHASES[k]} · ${N3[l]}: ${v}" style="background:color-mix(in srgb,var(--gr) ${Math.round(85 * v / hmx)}%,transparent);color:${v / hmx > .5 ? '#fff' : 'inherit'}">${v}</td>`).join('')}<td class="num"><b>${r.reduce((a, b) => a + b, 0)}</b></td></tr>`).join('')}</tbody></table></div><p class="mut" style="font-size:13px">لون واحد متدرج: كلما غمق زاد العدد. الرقم مكتوب في كل خلية.</p></div>
    <div class="card"><h3>المواعيد خلال 30 يومًا <small class="mut">${v30.reduce((a, b) => a + b, 0)} موعد · ${dls.filter(d => daysLeft(d.date) < 0).length} متأخر</small></h3>${colBars(v30, d30.map(d => dG(d)), { wk: d30.map(d => isWeekend(parseD(d))), short: d30.map((d, k) => k % 5 === 0 ? String(parseD(d).getDate()) : '') })}<p class="mut" style="font-size:13px">الأعمدة الباهتة: عطلة نهاية الأسبوع.</p></div>
    <div class="card"><h3>نشاط التدقيق — 14 يومًا <small class="mut">${S.audit.length} قيد · ${den} مرفوض</small></h3>${colBars(au, d14.map(d => dG(d)), { short: d14.map((d, k) => k % 3 === 0 ? String(parseD(d).getDate()) : '') })}<div class="list" style="margin-top:8px">${top.map(([a, n]) => `<div class="li"><div class="grow"><small>${esc(a)}</small></div><b class="num">${n}</b></div>`).join('') || '<div class="empty">لا نشاط بعد</div>'}</div></div>
    <div class="card"><h3>قيمة المحفظة حسب المسار <small class="mut">بالمليون ريال</small></h3><div class="bars">${val.map(([n, v]) => `<div class="bar"><span>${n}</span><span class="tr"><i style="width:${100 * v / vmx}%"></i></span><b class="num">${fmtN(Math.round(v / 1e5) / 10)}</b></div>`).join('')}</div></div>
    <div class="card"><h3>استخدام الذكاء الاصطناعي حسب الأداة</h3>${aiBy.length ? `<div class="bars">${aiBy.map(([n, v]) => `<div class="bar"><span>${n}</span><span class="tr"><i style="width:${100 * v / Math.max(...aiBy.map(x => x[1]))}%"></i></span><b class="num">${v}</b></div>`).join('')}</div>` : '<div class="empty">لم يُستدعَ الذكاء الاصطناعي بعد — جرّب أي أداة في المختبر</div>'}</div>
  </div><div style="margin-top:16px">${healthCard()}</div>`;
}

/* ---------- بوابة العملاء ---------- */
function clientScope(c) {
  const ms = M().filter(m => norm(m.client) === norm(c) && m.status === 'مفتوحة');
  return { client: c, matters: ms.map(m => ({ id: m.id, title: m.title, track: trk(m.track).n, phase: m.phase, owner: m.owner, next: m.deadlines.filter(d => !d.done).sort((a, b) => a.date.localeCompare(b.date)).map(d => ({ t: d.t, date: d.date })), docs: m.docs.filter(f => f.shared).map(f => ({ name: f.name, ver: f.ver, at: f.at })) })) };
}
function portalReport(sc) {
  return [`تقرير حالة — ${sc.client}`, `التاريخ: ${dG(today())} (${dH(today())})`, '', ...sc.matters.flatMap(m => [`■ ${m.title} (${m.id})`, `  المرحلة: ${PHASES[m.phase]} (${m.phase + 1} من 5) · المسؤول: ${m.owner}`, `  القادم: ${m.next.slice(0, 3).map(d => d.t + ' — ' + dG(d.date)).join('؛ ') || 'لا مواعيد قادمة'}`, `  المستندات المشاركة: ${m.docs.map(f => f.name + ' (إصدار ' + f.ver + ')').join('، ') || '—'}`, '']), 'مسارات للاستشارات القانونية — هذا التقرير آلي من سجل المسألة ويخضع لمراجعة المحامي المسؤول.'].join('\n');
}
function vPortal() {
  const cls = [...new Set(M().filter(m => m.status === 'مفتوحة').map(m => m.client))].sort();
  const c = sub.portal?.c && cls.includes(sub.portal.c) ? sub.portal.c : cls[0];
  const sc = clientScope(c || '');
  return `<div class="hd"><div><h1>بوابة العملاء</h1><p class="mut">معاينة ما يراه العميل فقط: مسائله ومراحلها ومواعيدها القادمة والمستندات التي اختار المحامي مشاركتها. لا ملاحظات داخلية، ولا قيم أتعاب، ولا بيانات عملاء آخرين. تُبنى الصفحة من نطاق بيانات معزول لهذا العميل وحده.</p></div>
  <div class="row"><label>العميل <select id="pc" style="width:auto">${opt(cls, c)}</select></label><button type="button" class="y" id="pRep">نسخ تقرير الحالة</button></div></div>
  <div class="portal" id="portalBox"><div class="card" style="border-top:4px solid var(--sand)"><h2 style="margin:0">مرحبًا، ${esc(sc.client)}</h2><p class="mut">${sc.matters.length} مسألة نشطة لدى مسارات · آخر تحديث ${dG(today())}</p></div>
  ${sc.matters.map(m => `<div class="card" style="margin-top:12px"><h3>${esc(m.title)} <small class="mut">${m.id} · ${esc(m.track)}</small></h3><div class="stp">${PHASES.map((p, k) => `<span class="${k < m.phase ? 'done' : k === m.phase ? 'cur' : ''}">${p}</span>`).join('')}</div>
  <div class="grid g2" style="margin-top:10px"><div><h4>المواعيد القادمة</h4>${m.next.slice(0, 4).map(d => `<div class="li"><div class="grow">${esc(d.t)}</div><div class="when">${dG(d.date)}<br>${dH(d.date)}</div></div>`).join('') || '<small class="mut">لا مواعيد قادمة</small>'}</div><div><h4>المستندات</h4>${m.docs.map(f => `<div class="li"><div class="grow">${esc(f.name)}</div><span class="tag">إصدار ${f.ver}</span></div>`).join('') || '<small class="mut">لم تُشارك مستندات بعد</small>'}<p class="mut" style="font-size:13px">المحامي المسؤول: ${esc(m.owner)}</p></div></div></div>`).join('')}</div>
  <p class="note" style="margin-top:12px">في التشغيل الفعلي تُتاح البوابة بدخول موثّق للعميل (مثل النفاذ الوطني الموحد) على منصة الشركة المعتمدة، وتبقى هذه الصفحة معاينة داخلية لما سيظهر له.</p>`;
}
after.portal = () => {
  $('#pc').onchange = e => { sub.portal = { c: e.target.value }; render(); };
  $('#pRep').onclick = () => { const c = $('#pc').value; log('نسخ تقرير حالة للعميل', c); save(); copyText(portalReport(clientScope(c))); };
};

/* ---------- مركز التكامل والأمان ---------- */
const icsEsc = s => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
function icsFold(line) { const enc = new TextEncoder(); const out = []; let cur = ''; for (const ch of line) { if (enc.encode(cur + ch).length > (out.length ? 74 : 75)) { out.push(cur); cur = ch; } else cur += ch; } out.push(cur); return out.join('\r\n '); }
function buildICS(withDl = true, withMt = true) {
  const st = nowStamp().replace(/[-: ]/g, '').slice(0, 12) + '00';
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Mihwar//Executive Office//AR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:محور — المواعيد والاجتماعات', 'BEGIN:VTIMEZONE', 'TZID:Asia/Riyadh', 'BEGIN:STANDARD', 'DTSTART:19700101T000000', 'TZOFFSETFROM:+0300', 'TZOFFSETTO:+0300', 'TZNAME:AST', 'END:STANDARD', 'END:VTIMEZONE'];
  let n = 0;
  if (withDl) allDeadlines().forEach(d => { n++; const a = d.date.replace(/-/g, ''); L.push('BEGIN:VEVENT', 'UID:' + d.id + '@mihwar', 'DTSTAMP:' + st, 'DTSTART;VALUE=DATE:' + a, 'DTEND;VALUE=DATE:' + addDays(d.date, 1).replace(/-/g, ''), 'SUMMARY:' + icsEsc(`[${d.m.id}] ${d.t}`), 'DESCRIPTION:' + icsEsc(`${d.m.title}\nالمسؤول: ${d.m.owner}`), 'CATEGORIES:' + icsEsc(trk(d.m.track).s), 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsEsc(d.t), 'TRIGGER:-P1D', 'END:VALARM', 'END:VEVENT'); });
  if (withMt) S.meetings.filter(m => !m.done).forEach(m => { n++; const [h, mi] = m.time.split(':').map(Number); const e = h * 60 + mi + (+m.dur || 60); L.push('BEGIN:VEVENT', 'UID:' + m.id + '@mihwar', 'DTSTAMP:' + st, 'DTSTART;TZID=Asia/Riyadh:' + m.date.replace(/-/g, '') + 'T' + pad(h) + pad(mi) + '00', 'DTEND;TZID=Asia/Riyadh:' + m.date.replace(/-/g, '') + 'T' + pad(Math.floor(e / 60) % 24) + pad(e % 60) + '00', 'SUMMARY:' + icsEsc(m.title), 'LOCATION:' + icsEsc(m.place || ''), 'DESCRIPTION:' + icsEsc('الحضور: ' + (m.att || '')), 'END:VEVENT'); });
  L.push('END:VCALENDAR');
  return { text: L.map(icsFold).join('\r\n') + '\r\n', n };
}
function parseICS(t) {
  const lines = String(t).replace(/\r\n[ \t]/g, '').replace(/\n[ \t]/g, '').split(/\r?\n/);
  const evs = []; let e = null;
  const un = s => s.replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1');
  lines.forEach(l => {
    if (l === 'BEGIN:VEVENT') e = {}; else if (l === 'END:VEVENT') { if (e && e.title) evs.push(e); e = null; }
    else if (e) { const i = l.indexOf(':'); if (i < 0) return; const k = l.slice(0, i).split(';')[0].toUpperCase(), v = l.slice(i + 1); if (k === 'SUMMARY') e.title = un(v); if (k === 'DTSTART') { const mt = v.match(/(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2}))?/); if (mt) { e.date = `${mt[1]}-${mt[2]}-${mt[3]}`; e.time = mt[4] ? mt[4] + ':' + mt[5] : ''; } } if (k === 'LOCATION') e.place = un(v); }
  });
  return evs;
}
const SAMPLE_EMAIL = `From: مدير الشؤون القانونية <legal@client.example>
Subject: المسألة M-2026-107 — طلب تعديل بند الإنهاء
Date: ${dG(today())}

السلام عليكم،
نأمل مراجعة بند الإنهاء في مسودة الاتفاقية وإفادتنا بالصيغة المقترحة بعد 2 يوم.
@مستشار قانوني
مع التحية`;
function parseEmail(t) {
  const h = k => (t.match(new RegExp('^' + k + ':\\s*(.+)$', 'mi')) || [])[1] || '';
  const subj = h('Subject') || h('الموضوع') || t.split('\n').find(x => x.trim()) || '';
  const from = h('From') || h('من');
  const mid = (t.match(/M-\d{4}-\d{3}/) || [])[0] || (M().find(m => norm(t).includes(norm(m.client))) || {}).id || '';
  return { subj: subj.trim().slice(0, 120), from: from.replace(/<[^>]*>/, '').trim(), matter: mid && visM(findMatter(mid)) ? mid : '', due: parseDue(t) || addBD(today(), 3), owner: parseOwner(t.replace(/[^\s<>]+@[^\s<>]+\.[^\s<>]+/g, '')) || (mid && findMatter(mid) ? findMatter(mid).owner : 'السكرتير التنفيذي') };
}
const b64 = u => btoa(String.fromCharCode(...new Uint8Array(u)));
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function deriveKey(pw, salt, iter, usage) { const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveKey']); return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, usage); }
async function encBackup(pw) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12)), iter = 310000;
  const key = await deriveKey(pw, salt, iter, ['encrypt']);
  const data = new TextEncoder().encode(JSON.stringify(S, (k, v) => k === 'undo' ? null : v === Infinity ? null : v));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, data);
  return JSON.stringify({ fmt: 'mihwar-enc-1', alg: 'AES-256-GCM', kdf: 'PBKDF2-SHA256', iter, salt: b64(salt), iv: b64(iv), ct: b64(ct) });
}
async function decBackup(txt, pw) {
  const o = JSON.parse(txt); if (o.fmt !== 'mihwar-enc-1') throw new Error('fmt');
  const key = await deriveKey(pw, unb64(o.salt), o.iter, ['decrypt']);
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(o.iv) }, key, unb64(o.ct));
  return JSON.parse(new TextDecoder().decode(pt));
}
async function pinHash(pin, saltB64) { const salt = saltB64 ? unb64(saltB64) : crypto.getRandomValues(new Uint8Array(16)); const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']); const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: 150000, hash: 'SHA-256' }, base, 256); return { salt: b64(salt), hash: b64(bits) }; }
const cryptoOk = () => !!(window.crypto && crypto.subtle);
const notifState = () => !('Notification' in window) ? 'غير مدعومة في هذا المتصفح' : Notification.permission === 'granted' ? 'مسموحة' : Notification.permission === 'denied' ? 'مرفوضة من المتصفح' : 'لم يُطلب الإذن بعد';
function pushOut(text, lvl) { try { if (S && S.push && lvl === 'r' && 'Notification' in window && Notification.permission === 'granted') new Notification('محور — تنبيه حرج', { body: text, tag: text.slice(0, 40) }); } catch (e) { } }
const CONNECTORS = [['ناجز (وزارة العدل)', 'الجلسات والأحكام والوكالات', 'عبر الخدمات الرسمية المتاحة للمحامين وبعد اعتماد الشركة'], ['البريد والتقويم المؤسسي', 'تحويل البريد إلى مهام ومزامنة الاجتماعات', 'Microsoft Graph أو Google Workspace بحساب الشركة'], ['إدارة المستندات', 'إصدارات المستندات وملف المسألة', 'iManage أو NetDocuments أو SharePoint حسب منصة الشركة'], ['التوقيع الإلكتروني', 'خطابات التكليف والعقود', 'مزوّد معتمد محليًا'], ['الدخول الموحد', 'هوية الموظفين والعملاء', 'Entra ID للموظفين، والنفاذ الوطني الموحد للعملاء'], ['المحاسبة والفوترة', 'الأتعاب والمصروفات', 'نظام الشركة المحاسبي المعتمد']];
function vIntegr() {
  const pins = Object.keys(S.pins || {});
  return `<div class="hd"><div><h1>مركز التكامل والأمان</h1><p class="mut">ما يعمل الآن داخل المنصة بمعايير مفتوحة (iCalendar، تشفير AES-256-GCM، إشعارات المتصفح)، وما يحتاج ربطًا رسميًا بأنظمة الشركة.</p></div></div>
  <div class="grid g2">
  <div class="card"><h3>تصدير التقويم (ICS)</h3><p class="mut" style="font-size:14px">ملف iCalendar قياسي يُستورد في Outlook وGoogle وApple، مع تذكير قبل كل موعد بيوم.</p><div class="row"><label class="chk"><input type="checkbox" id="icsD" checked>المواعيد (${allDeadlines().length})</label><label class="chk"><input type="checkbox" id="icsM" checked>الاجتماعات (${S.meetings.filter(m => !m.done).length})</label></div><div class="row" style="margin-top:8px"><button type="button" class="p" id="icsSave">تنزيل ملف ICS</button><button type="button" id="icsCopy">نسخ النص</button></div></div>
  <div class="card"><h3>استيراد أحداث تقويم كمهام</h3><textarea id="icsIn" style="min-height:110px" placeholder="الصق محتوى ملف .ics أو اختر ملفًا"></textarea><div class="row" style="margin-top:8px"><input type="file" id="icsFile" accept=".ics,text/calendar" style="width:auto;min-height:0"><button type="button" class="p" id="icsParse">قراءة الأحداث</button></div><div id="icsPrev"></div></div>
  <div class="card"><h3>من البريد إلى مهمة</h3><textarea id="emIn" style="min-height:150px">${esc(SAMPLE_EMAIL)}</textarea><div class="row" style="margin-top:8px"><button type="button" class="p" id="emParse">تحليل الرسالة</button></div><div id="emPrev"></div></div>
  <div class="card"><h3>نسخة احتياطية مشفرة</h3><p class="mut" style="font-size:14px">AES-256-GCM بمفتاح مشتق من كلمة مرور (PBKDF2-SHA256، 310 ألف تكرار). كلمة المرور لا تُحفظ ولا تُسجَّل في أي مكان، وفقدانها يعني تعذر الاستعادة.</p>${cryptoOk() ? `<div class="fm"><label>كلمة المرور<input type="password" id="encPw" autocomplete="new-password" minlength="8"></label><label>تأكيدها<input type="password" id="encPw2" autocomplete="new-password"></label></div><div class="row" style="margin-top:8px"><button type="button" class="p" id="encGo">تشفير وتنزيل</button></div>
  <h4>استعادة نسخة مشفرة</h4><div class="fm"><label class="full">الملف<input type="file" id="decFile" accept=".json,.mihwar"></label><label>كلمة المرور<input type="password" id="decPw" autocomplete="off"></label><div class="row" style="align-self:end"><button type="button" id="decGo">فك واستعادة</button></div></div>` : '<p class="warn">التشفير يتطلب سياقًا آمنًا (HTTPS).</p>'}</div>
  <div class="card"><h3>إشعارات المتصفح للتنبيهات الحرجة</h3><p class="mut" style="font-size:14px">الحالة: <b id="ntSt">${notifState()}</b>. عند التفعيل يُرسل محرك الأتمتة إشعارًا لكل تنبيه حرج جديد ما دامت الصفحة مفتوحة.</p><div class="row"><button type="button" class="p" id="ntAsk">طلب الإذن</button><label class="chk"><input type="checkbox" id="ntOn" ${S.push ? 'checked' : ''}>تفعيل الإرسال</label><button type="button" id="ntTest">إشعار تجريبي بالمواعيد الحرجة</button></div></div>
  <div class="card"><h3>قفل الأدوار برمز سري</h3><p class="mut" style="font-size:14px">يُخزَّن بصمة الرمز فقط (PBKDF2-SHA256 مع ملح عشوائي)، لا الرمز نفسه. عند وجود رمز لدور ما، يلزم إدخاله للانتقال إليه أو لفتح القفل، وتُسجَّل المحاولات الفاشلة. القفل التلقائي بعد 10 دقائق خمول.</p>
  <div class="list">${Object.entries(ROLES).map(([k, r]) => `<div class="li"><div class="grow">${r.n}</div>${pins.includes(k) ? '<span class="tag t-g">محمي</span>' : '<span class="tag">بلا رمز</span>'}<button type="button" class="sm" data-pin="${k}">${pins.includes(k) ? 'تغيير أو إزالة' : 'تعيين رمز'}</button></div>`).join('')}</div>
  <div class="row" style="margin-top:8px"><button type="button" class="d" data-act="lock" ${pins.length ? '' : 'disabled'}>قفل الآن</button></div><p class="mut" style="font-size:13px">هذه طبقة ردع داخل المتصفح؛ الحماية المؤسسية الفعلية تكون بالدخول الموحد على خادم الشركة.</p></div>
  </div>
  <div class="card" style="margin-top:16px"><h3>تكاملات الإنتاج (تحتاج اعتمادًا وربطًا رسميًا)</h3><div class="scroll"><table class="stack"><thead><tr><th>النظام</th><th>الغرض</th><th>المسار المقترح</th><th>الحالة</th></tr></thead><tbody>${CONNECTORS.map(([a, b, c]) => `<tr><td><b>${a}</b></td><td>${b}</td><td class="mut">${c}</td><td><span class="tag t-b">مقترح</span></td></tr>`).join('')}</tbody></table></div></div>`;
}
after.integr = () => {
  const icsOpts = () => buildICS($('#icsD').checked, $('#icsM').checked);
  $('#icsSave').onclick = () => { const r = icsOpts(); if (!r.n) return toast('لا أحداث محددة'); log('تصدير تقويم ICS', r.n + ' حدث'); save(); saveFile('محور-التقويم-' + today() + '.ics', r.text, 'text/calendar;charset=utf-8'); };
  $('#icsCopy').onclick = () => copyText(icsOpts().text);
  $('#icsFile').onchange = e => { const f = e.target.files[0]; if (f) f.text().then(t => $('#icsIn').value = t); };
  $('#icsParse').onclick = () => {
    const evs = parseICS($('#icsIn').value); if (!evs.length) return toast('لم يُعثر على أحداث صالحة');
    $('#icsPrev').innerHTML = `<div class="list" style="margin-top:8px">${evs.map((e, k) => `<label class="li chk"><input type="checkbox" data-ie="${k}" checked><div class="grow">${esc(e.title)}<br><small>${e.date ? dG(e.date) : 'بلا تاريخ'} ${e.time || ''} ${esc(e.place || '')}</small></div></label>`).join('')}</div><button type="button" class="p" id="icsMk">إنشاء المهام المحددة</button>`;
    $('#icsMk').onclick = () => { if (!guard('create', 'إنشاء مهام من التقويم')) return; const pick = $$('[data-ie]:checked').map(c => evs[+c.dataset.ie]); if (!pick.length) return; snap(); pick.forEach(e => S.tasks.unshift({ id: uid('t'), title: e.title + (e.time ? ' (' + e.time + ')' : ''), owner: 'السكرتير التنفيذي', due: e.date || addBD(today(), 1), col: 0, matter: '', src: 'تقويم' })); log('استيراد أحداث تقويم كمهام', pick.length + ' مهمة'); commit(`أُنشئت ${pick.length} مهمة من التقويم`); };
  };
  $('#emParse').onclick = () => {
    const t = $('#emIn').value; if (t.trim().length < 10) return toast('ألصق نص الرسالة'); const p = parseEmail(t);
    $('#emPrev').innerHTML = `<form id="fEm" class="fm" style="margin-top:8px"><label class="full">المهمة<input name="title" value="${esc('متابعة: ' + p.subj)}"></label><label>المسؤول<select name="owner">${opt(PEOPLE, p.owner)}</select></label><label>الاستحقاق<input type="date" name="due" value="${p.due}"></label><label class="full">المسألة<select name="matter">${matterOpts(p.matter)}</select></label><label class="chk full"><input type="checkbox" name="corr" checked>تسجيله واردًا بمهلة رد 3 أيام عمل (المرسل: ${esc(p.from || 'غير محدد')})</label><div class="row full"><button class="p">إنشاء المهمة</button></div></form>`;
    $('#fEm').onsubmit = e => { e.preventDefault(); if (!guard('create', 'إنشاء مهمة من بريد')) return; const v = formData(e.target); snap(); S.tasks.unshift({ id: uid('t'), title: v.title, owner: v.owner, due: v.due, col: 0, matter: v.matter, src: 'بريد' }); if (v.corr) { const n = S.corr.filter(c => c.dir === 'in').length + 40; S.corr.unshift({ id: uid('c'), dir: 'in', ref: 'و-2026-' + String(n).padStart(4, '0'), date: today(), party: p.from || 'بريد وارد', subject: p.subj, matter: v.matter, status: 'مسجل', due: addBD(today(), 3), replied: false }); } log('تحويل بريد إلى مهمة', v.title, true, v.corr ? 'مع تسجيل وارد' : ''); if (v.owner !== ROLES[S.role].n) notify('مهمة جديدة من البريد: ' + v.title, 'b', v.owner); commit('أُنشئت المهمة' + (v.corr ? ' وسُجل الوارد' : '')); };
  };
  if (cryptoOk()) {
    $('#encGo').onclick = async e => { const btn = e.currentTarget; const a = $('#encPw').value, b = $('#encPw2').value; if (a.length < 8) return toast('كلمة المرور 8 أحرف على الأقل'); if (a !== b) return toast('كلمتا المرور غير متطابقتين'); busy(btn, true, 'جارٍ التشفير…'); try { const out = await encBackup(a); $('#encPw').value = $('#encPw2').value = ''; log('نسخة احتياطية مشفرة', 'AES-256-GCM'); save(); saveFile('محور-نسخة-مشفرة-' + today() + '.json', out, 'application/json'); } catch (er) { toast('تعذر التشفير'); } finally { busy(btn, false); } };
    $('#decGo').onclick = async e => { const btn = e.currentTarget; const f = $('#decFile').files[0], pw = $('#decPw').value; if (!f || !pw) return toast('اختر الملف وأدخل كلمة المرور'); busy(btn, true, 'جارٍ فك التشفير…'); try { const o = await decBackup(await f.text(), pw); if (o.v !== 1 || !Array.isArray(o.matters)) throw 0; o.doa.forEach(x => { if (x.max === null) x.max = Infinity; }); snap(); const u = S.undo; S = o; S.undo = u; $('#decPw').value = ''; log('استعادة نسخة مشفرة', '—'); commit('تمت الاستعادة من النسخة المشفرة'); } catch (er) { log('محاولة فك نسخة مشفرة فاشلة', '—', false); save(); toast('كلمة المرور غير صحيحة أو الملف تالف'); } finally { busy(btn, false); } };
  }
  $('#ntAsk').onclick = async () => { if (!('Notification' in window)) return toast('الإشعارات غير مدعومة هنا'); try { await Notification.requestPermission(); } catch (e) { } $('#ntSt').textContent = notifState(); if (Notification.permission !== 'granted') toast('لم يُمنح الإذن — قد يمنعه المتصفح داخل الإطار المضمَّن'); };
  $('#ntOn').onchange = e => { snap(); S.push = e.target.checked; log((S.push ? 'تفعيل' : 'إيقاف') + ' إشعارات المتصفح', '—'); save(); toast(S.push ? 'فُعّل الإرسال' : 'أُوقف الإرسال'); };
  $('#ntTest').onclick = () => { const c = allDeadlines().filter(d => daysLeft(d.date) <= 2); const body = c.length ? c.slice(0, 4).map(d => `${d.t} — ${relDay(d.date)}`).join('\n') : 'لا مواعيد حرجة'; try { if ('Notification' in window && Notification.permission === 'granted') { new Notification(`محور — ${c.length} موعد حرج`, { body }); toast('أُرسل الإشعار'); } else toast('امنح الإذن أولًا: ' + notifState()); } catch (e) { toast('تعذر الإشعار في هذا الإطار'); } };
  $$('[data-pin]').forEach(b => b.onclick = () => pinDlg(b.dataset.pin));
};

/* ---------- الرمز السري والقفل ---------- */
let pinFails = 0, pinBlock = 0, idleT = null;
function pinDlg(role) {
  if (role !== S.role && !can('config')) return deny('تعيين رمز لدور آخر');
  const has = !!S.pins[role];
  dlg(dlgHead('رمز دور: ' + ROLES[role].n) + `<form id="fPin" class="fm"><label>رمز جديد (4–8 أرقام)<input type="password" name="p" inputmode="numeric" pattern="\\d{4,8}" autocomplete="new-password" required></label><label>تأكيده<input type="password" name="p2" inputmode="numeric" autocomplete="new-password" required></label><div class="row full"><button class="p">حفظ البصمة</button>${has ? '<button type="button" class="d" id="pinRm">إزالة الرمز</button>' : ''}</div></form>`, d => {
    d.querySelector('#fPin').onsubmit = async e => { e.preventDefault(); const v = formData(e.target); if (!/^\d{4,8}$/.test(v.p)) return toast('الرمز 4 إلى 8 أرقام'); if (v.p !== v.p2) return toast('الرمزان غير متطابقين'); if (!cryptoOk()) return toast('يتطلب سياقًا آمنًا'); const h = await pinHash(v.p); snap(); S.pins[role] = h; log('تعيين رمز دور', ROLES[role].n); closeDlg(); commit('حُفظت بصمة الرمز (لا يُخزَّن الرمز نفسه)'); armIdle(); };
    const rm = d.querySelector('#pinRm'); if (rm) rm.onclick = () => { snap(); delete S.pins[role]; log('إزالة رمز دور', ROLES[role].n); closeDlg(); commit('أُزيل الرمز'); };
  });
}
async function checkPin(role, pin) {
  if (Date.now() < pinBlock) { toast('محاولات كثيرة — انتظر ' + Math.ceil((pinBlock - Date.now()) / 1000) + ' ثانية'); return false; }
  const p = S.pins[role]; if (!p) return true;
  const h = await pinHash(pin, p.salt);
  if (h.hash === p.hash) { pinFails = 0; return true; }
  pinFails++; log('رمز دور غير صحيح', ROLES[role].n, false, 'محاولة ' + pinFails); save();
  if (pinFails >= 5) { pinBlock = Date.now() + 30000; pinFails = 0; }
  toast('رمز غير صحيح'); return false;
}
function switchRole(r) {
  const apply = () => { if (!S.ai) S.ai = { log: [], proposals: [] }; S.role = r; log('تبديل الدور', ROLES[r].n); commit('الدور الحالي: ' + ROLES[r].n); };
  if (!S.pins[r] || r === S.role) return apply();
  $('#role').value = S.role;
  dlg(dlgHead('رمز دور ' + ROLES[r].n) + `<form id="fRp" class="row"><input type="password" name="p" inputmode="numeric" autocomplete="off" style="flex:1" required aria-label="الرمز"><button class="p">دخول</button></form>`, d => d.querySelector('#fRp').onsubmit = async e => { e.preventDefault(); if (await checkPin(r, formData(e.target).p)) { closeDlg(); apply(); } });
}
function lockNow() {
  const roles = Object.keys(S.pins || {}); if (!roles.length) return toast('عيّن رمزًا لدور واحد على الأقل من مركز التكامل والأمان');
  closeDlg(); closePal(); closePres();
  const ov = $('#lockOv'); ov.classList.add('on');
  ov.innerHTML = `<div class="lockbox"><b class="brandl">محور</b><h2>المنصة مقفلة</h2><p class="mut">اختر الدور وأدخل رمزه</p><form id="fLk" class="fm"><label>الدور<select name="r">${roles.map(k => `<option value="${k}" ${k === S.role ? 'selected' : ''}>${ROLES[k].n}</option>`).join('')}</select></label><label>الرمز<input type="password" name="p" inputmode="numeric" autocomplete="off" required></label><div class="row full"><button class="p">فتح</button></div></form></div>`;
  log('قفل المنصة', ROLES[S.role].n); save();
  const f = $('#fLk'); f.p.focus();
  f.onsubmit = async e => { e.preventDefault(); const v = formData(f); if (await checkPin(v.r, v.p)) { ov.classList.remove('on'); ov.innerHTML = ''; S.role = v.r; log('فتح القفل', ROLES[v.r].n); commit('مرحبًا — ' + ROLES[v.r].n); armIdle(); } else f.p.value = ''; };
}
function armIdle() { clearTimeout(idleT); if (Object.keys(S.pins || {}).length && !$('#lockOv').classList.contains('on')) idleT = setTimeout(lockNow, 600000); }
['click', 'keydown', 'pointermove'].forEach(ev => document.addEventListener(ev, () => { if (idleT) armIdle(); }, { passive: true }));

/* ---------- السمة ---------- */
const THEMES = [['auto', 'تلقائي'], ['light', 'فاتح'], ['dark', 'داكن']];
function applyTheme(t) { const r = document.documentElement; if (t === 'auto') delete r.dataset.theme; else r.dataset.theme = t; const b = $('#themeBtn'); if (b) b.textContent = 'السمة: ' + THEMES.find(x => x[0] === t)[1]; }
function cycleTheme() { let t = 'auto'; try { t = localStorage.getItem('mihwar-theme') || 'auto'; } catch (e) { } const n = THEMES[(THEMES.findIndex(x => x[0] === t) + 1) % 3][0]; try { localStorage.setItem('mihwar-theme', n); } catch (e) { } applyTheme(n); }

/* ---------- العرض التنفيذي ---------- */
let pIdx = 0;
function slides() {
  const dls = allDeadlines(), crit = dls.filter(d => daysLeft(d.date) <= 2).length, n14 = dls.filter(d => daysLeft(d.date) >= 0 && daysLeft(d.date) < 14).length;
  const open = M().filter(m => m.status === 'مفتوحة'), h = health(), st = aiStats();
  const slaB = S.intake.filter(i => i.replied || intakeLate(i)), sla = slaB.length ? Math.round(100 * slaB.filter(i => !intakeLate(i)).length / slaB.length) : 100;
  const pend = AP().filter(a => a.status === 'معلق');
  const K = (v, l) => `<div class="pk"><b class="num">${v}</b><span>${l}</span></div>`;
  return [
    `<small class="eyebrow">مقترح تشغيلي · ${dG(today())}</small><h1 class="pt">محور — المكتب التنفيذي الذكي</h1><p class="ps">منصة تشغيل واحدة للمكتب التنفيذي في مسارات قانونية: من استقبال الطلب حتى التقرير، بذكاء اصطناعي محكوم وحوكمة قابلة للتدقيق.</p><p class="pa">إعداد نادر آل فرحان — للنقاش حول دور السكرتير التنفيذي والإداري، الظهران</p>`,
    `<h2 class="ph">ما يتعامل معه المكتب التنفيذي يوميًا</h2><div class="pg">${K(8, 'مسارات خدمة')}${K(2, 'مكتبان: الرياض والظهران')}${K(open.length, 'مسألة مفتوحة الآن')}${K(n14, 'موعدًا خلال 14 يومًا')}</div><ul class="pl"><li>التزامات معلنة: الرد خلال يوم عمل، فحص التعارض واعرف عميلك، عرض الأتعاب قبل العمل.</li><li>مهل نظامية بأيام العمل السعودية، بالهجري والميلادي.</li><li>قرارات وموافقات تمر بمصفوفة صلاحيات واضحة.</li></ul>`,
    `<h2 class="ph">اليوم في دقيقة — أرقام حية</h2><div class="pg">${K(crit, 'مواعيد حرجة أو متأخرة')}${K(sla + '%', 'الرد خلال يوم عمل')}${K(pend.length, 'موافقات معلقة')}${K(h.score, 'مؤشر الصحة التشغيلية')}</div><p class="ps">الأرقام محسوبة من سجلات المنصة لحظة العرض، لا شرائح ثابتة.</p>`,
    `<h2 class="ph">من الطلب إلى التكليف — دون تسرب</h2><div class="flow pfl">${['استقبال وفرز ذكي', 'فحص تعارض مطبَّع', 'اعرف عميلك', 'عرض أتعاب', 'اعتماد حسب الصلاحية', 'خطاب تكليف', 'فتح المسألة'].map(s => `<span>${s}</span>`).join('')}</div><ul class="pl"><li>مهلة يوم العمل تُحسب وتُصعَّد آليًا.</li><li>جدران أخلاقية تحجب المسألة عن غير المصرح لهم في كل الشاشات.</li><li>بوابة عميل معزولة تعرض لكل عميل مسائله فقط.</li></ul>`,
    `<h2 class="ph">ذكاء اصطناعي محكوم</h2><div class="pg">${K(Object.keys(AI_TOOLS).length, 'أدوات تعمل على بيانات المنصة')}${K(st.n, 'استدعاء مسجل')}${K(st.red, 'عنصر شخصي حُجب قبل الإرسال')}${K(st.rev, 'مخرج راجعه إنسان')}</div><ul class="pl"><li>مشغّل ذكي يحوّل الأمر إلى إجراءات محققة الصلاحيات، لا تُنفذ إلا بموافقتك.</li><li>إنذار مبكر تفسيري، وتقييم مستمر لجودة الذكاء بمجموعات ذهبية.</li><li>«سري للغاية» لا يُرسل إلا بقرار الرئيس التنفيذي.</li><li>مواءمة مع مبادئ سدايا السبعة ونظام حماية البيانات الشخصية.</li></ul>`,
    `<h2 class="ph">حوكمة قابلة للتدقيق</h2><div class="pg">${K(S.audit.length, 'قيد في سجل التدقيق')}${K(S.matters.filter(m => m.wall && m.wall.on).length, 'جدار أخلاقي فعّال')}${K(Object.keys(ROLES).length, 'أدوار بصلاحيات محددة')}${K(S.dsr.filter(x => x.status !== 'مغلق').length, 'طلب صاحب بيانات مفتوح')}</div><ul class="pl"><li>نسخ احتياطي مشفر AES-256-GCM، وتصدير تقويم قياسي.</li><li>كل رفض صلاحية يُسجَّل؛ وكل إجراء قابل للتراجع.</li></ul>`,
    `<h2 class="ph">أول 90 يومًا</h2><div class="pg3"><div><b>1–30</b><span>رسم مسار المكتب الفعلي، وخط أساس للمؤشرات، وتشغيل السجل الموحد.</span></div><div><b>31–60</b><span>الأتمتة والتقارير الدورية، وتدريب الفريق، وربط التقويم والبريد.</span></div><div><b>61–90</b><span>قياس الأثر أمام الإدارة، وتوسيع الذكاء الاصطناعي المحكوم بعد الاعتماد.</span></div></div><p class="ps" style="margin-top:28px">المنصة جاهزة للتجربة الآن، والقرار في اعتمادها وموضع تشغيلها لمسارات قانونية.</p>`
  ];
}
function drawPres() {
  const s = slides(); pIdx = Math.max(0, Math.min(s.length - 1, pIdx));
  $('#presOv').innerHTML = `<div class="slide" aria-live="polite">${s[pIdx]}</div><div class="pbar"><button type="button" data-pp="-1" ${pIdx ? '' : 'disabled'}>السابق</button><span class="pdots">${s.map((_, k) => `<i class="${k === pIdx ? 'on' : ''}"></i>`).join('')}</span><span class="num">${pIdx + 1} / ${s.length}</span><button type="button" data-pp="1" ${pIdx < s.length - 1 ? '' : 'disabled'}>التالي</button><button type="button" data-pp="x">إغلاق</button></div>`;
}
function openPres() { closeDlg(); closePal(); pIdx = 0; $('#presOv').classList.add('on'); drawPres(); log('فتح العرض التنفيذي', '—'); save(); }
function closePres() { const o = $('#presOv'); if (o) { o.classList.remove('on'); o.innerHTML = ''; } }
const presOn = () => $('#presOv').classList.contains('on');
