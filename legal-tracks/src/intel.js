/* ========== طبقة الذكاء العليا: المشغّل الذكي، الإنذار المبكر، تقييم الجودة ========== */
const LAWYERS = ['محامٍ أول', 'مستشار قانوني'];
const okDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s || '') && ymd(parseD(s)) === s;
const visMatter = id => { const m = findMatter(id); return m && visM(m) ? m : null; };

/* ---------- 1) الإنذار المبكر: نموذج تفسيري بأوزان معلنة ---------- */
const EW_MODEL = [['الموعد متأخر بالفعل', 2.2], ['موعد خلال يومي عمل', 1.4], ['موعد خلال خمسة أيام عمل', 0.7], ['مهام مرتبطة متأخرة (لكل مهمة)', 0.8], ['لا مهام تجهيز مفتوحة قبل موعد قريب', 0.9], ['ضغط على المسؤول', 0.6], ['المرحلة متأخرة عن قرب الموعد', 0.7], ['مواعيد متقاربة متعددة', 0.5], ['ركود: لا نشاط مسجل منذ 10 أيام', 0.5]];
const EW_BIAS = -2.0;
function slip(m) {
  const open = m.deadlines.filter(d => !d.done).sort((a, b) => a.date.localeCompare(b.date)); const nx = open[0];
  if (m.status !== 'مفتوحة' || !nx) return { p: 3, f: [], nx: null, impact: 1, prio: 3 };
  const bd = bdBetween(today(), nx.date); const f = []; const W = k => EW_MODEL[k][1];
  if (bd < 0) f.push([EW_MODEL[0][0], W(0)]); else if (bd <= 2) f.push([EW_MODEL[1][0], W(1)]); else if (bd <= 5) f.push([EW_MODEL[2][0], W(2)]);
  const ts = S.tasks.filter(t => t.matter === m.id && t.col !== 3); const od = ts.filter(t => t.due && daysLeft(t.due) < 0).length;
  if (od) f.push([`${od} مهمة مرتبطة متأخرة`, W(3) * od]);
  if (bd <= 5 && !ts.length) f.push([EW_MODEL[4][0], W(4)]);
  const own = S.tasks.filter(t => t.owner === m.owner && t.col !== 3); const ownOd = own.filter(t => t.due && daysLeft(t.due) < 0).length;
  if (own.length >= 4 || ownOd >= 2) f.push([`ضغط على ${m.owner}: ${own.length} مهمة مفتوحة، ${ownOd} متأخرة`, W(5)]);
  if (bd <= 7 && m.phase <= 1) f.push([`المرحلة «${PHASES[m.phase]}» والموعد بعد ${bd} يوم عمل`, W(6)]);
  if (open.filter(d => bdBetween(today(), d.date) <= 7).length >= 2) f.push([EW_MODEL[7][0], W(7)]);
  const acts = [...S.audit.filter(a => a.ref === m.id).map(a => a.at.slice(0, 10)), ...m.notes.map(n => n.at.slice(0, 10))].sort().reverse();
  if (acts.length && diffDays(acts[0], today()) >= 10) f.push([EW_MODEL[8][0], W(8)]);
  const z = EW_BIAS + f.reduce((s, x) => s + x[1], 0); const p = Math.round(100 / (1 + Math.exp(-z)));
  const impact = Math.min(3, (m.value >= 5e6 ? 3 : m.value >= 1e6 ? 2 : 1) + (m.conf === 'سري للغاية' ? 1 : 0));
  return { p, f: f.sort((a, b) => b[1] - a[1]), nx, bd, impact, prio: Math.round(p * impact / 3) };
}
const pTag = p => `<span class="tag t-${p >= 60 ? 'r' : p >= 35 ? 'a' : 'g'}">${p}%</span>`;
const ewList = () => M().filter(m => m.status === 'مفتوحة').map(m => ({ m, s: slip(m) })).sort((a, b) => b.s.prio - a.s.prio || b.s.p - a.s.p);
function earlyCard() {
  const L = ewList().slice(0, 4);
  return `<div class="card"><h3>الإنذار المبكر <a href="#ai" data-go="ai" data-sub="predict" style="font-size:14px">النموذج والتفاصيل</a></h3><p class="mut" style="font-size:13px">احتمال تعثر الموعد القادم، مرتبًا بالأولوية (الاحتمال × الأثر).</p><div class="list">${L.map(({ m, s }) => `<div class="li"><span class="dot ${s.p >= 60 ? 'r' : s.p >= 35 ? 'a' : 'g'}"></span><div class="grow"><a href="#matters" data-matter="${m.id}">${esc(m.title)}</a><br><small>${s.f.slice(0, 2).map(x => esc(x[0])).join(' · ') || 'لا عوامل مؤثرة'}</small></div>${pTag(s.p)}</div>`).join('')}</div><div class="row" style="margin-top:10px"><button type="button" class="p" data-act="autoplan">خطة اليوم الذاتية</button></div></div>`;
}
function ewLine(m) { const s = slip(m); return s.nx ? `<p class="note">الإنذار المبكر: احتمال تعثر «${esc(s.nx.t)}» ${pTag(s.p)} ${s.f.length ? '— ' + s.f.slice(0, 3).map(x => esc(x[0])).join('، ') : ''}</p>` : ''; }

/* ---------- 2) المشغّل الذكي: أمر طبيعي ← خطة إجراءات محققة ← موافقة ← تنفيذ ---------- */
const ACT = {
  create_task: { n: 'إنشاء مهمة', perm: 'create', v: a => !a.title ? 'عنوان المهمة مفقود' : !PEOPLE.includes(a.owner) ? 'المسؤول غير معروف: ' + (a.owner || '—') : !okDate(a.due) ? 'تاريخ غير صالح' : a.due < today() ? 'تاريخ في الماضي' : a.matter && !visMatter(a.matter) ? 'المسألة غير متاحة لدورك' : '', d: a => `مهمة «${a.title}» ← ${a.owner} · ${dG(a.due)}${a.matter ? ' · ' + a.matter : ''}`, x: a => S.tasks.unshift({ id: uid('t'), title: a.title, owner: a.owner, due: a.due, col: 0, matter: a.matter || '', src: 'المشغّل الذكي' }) },
  add_deadline: { n: 'إضافة موعد', perm: 'edit', v: a => !visMatter(a.matter) ? 'المسألة غير متاحة لدورك' : !a.title ? 'وصف الموعد مفقود' : !okDate(a.date) || a.date < today() ? 'تاريخ غير صالح' : '', d: a => `موعد «${a.title}» في ${a.matter} · ${dG(a.date)}`, x: a => findMatter(a.matter).deadlines.push({ id: uid('d'), t: a.title, date: a.date, done: false }) },
  set_phase: { n: 'نقل مرحلة', perm: 'edit', v: a => { const m = visMatter(a.matter); return !m ? 'المسألة غير متاحة لدورك' : !(a.phase >= 0 && a.phase <= 4) ? 'مرحلة غير صالحة' : m.phase === +a.phase ? 'المسألة في هذه المرحلة أصلًا' : ''; }, d: a => `نقل ${a.matter} إلى «${PHASES[a.phase]}»`, x: a => { findMatter(a.matter).phase = +a.phase; } },
  reassign_task: { n: 'إعادة إسناد مهمة', perm: 'edit', v: a => { const t = S.tasks.find(x => x.id === a.task_id); return !t || !visT(t) ? 'المهمة غير موجودة' : !PEOPLE.includes(a.owner) ? 'المسؤول غير معروف' : t.owner === a.owner ? 'المسؤول نفسه' : ''; }, d: a => { const t = S.tasks.find(x => x.id === a.task_id); return `إسناد «${t ? t.title : a.task_id}» من ${t ? t.owner : '—'} إلى ${a.owner}`; }, x: a => { const t = S.tasks.find(x => x.id === a.task_id); t.owner = a.owner; notify('أُسندت إليك مهمة: ' + t.title, 'b', a.owner, t.matter); } },
  reassign_matter: { n: 'إعادة إسناد مسألة', perm: 'edit', v: a => { const m = visMatter(a.matter); return !m ? 'المسألة غير متاحة لدورك' : !PEOPLE.includes(a.owner) ? 'المسؤول غير معروف' : m.owner === a.owner ? 'المسؤول نفسه' : ''; }, d: a => `إسناد ${a.matter} إلى ${a.owner}`, x: a => { findMatter(a.matter).owner = a.owner; notify('أُسندت إليك المسألة ' + a.matter, 'b', a.owner, a.matter); } },
  notify: { n: 'تنبيه', perm: 'run', v: a => !PEOPLE.includes(a.to) ? 'المستلم غير معروف' : !a.text ? 'نص التنبيه مفقود' : a.matter && !visMatter(a.matter) ? 'المسألة غير متاحة لدورك' : '', d: a => `تنبيه ${a.to}: ${a.text}`, x: a => notify(a.text, a.level === 'r' ? 'r' : 'a', a.to, a.matter || '') },
  draft_letter: { n: 'مسودة صادر', perm: 'draft', v: a => !a.party || !a.subject || !a.body ? 'المرسل إليه أو الموضوع أو النص مفقود' : a.matter && !visMatter(a.matter) ? 'المسألة غير متاحة لدورك' : '', d: a => `مسودة إلى ${a.party}: «${a.subject}» — تنتظر الاعتماد ولا تُرسل`, x: a => { S.seq.out++; S.corr.unshift({ id: uid('c'), dir: 'out', ref: 'ص-2026-' + String(S.seq.out).padStart(4, '0'), date: today(), party: a.party, subject: a.subject, matter: a.matter || '', status: 'بانتظار الاعتماد', body: a.body }); } },
  schedule_meeting: { n: 'جدولة اجتماع', perm: 'schedule', v: a => !a.title ? 'العنوان مفقود' : !okDate(a.date) || a.date < today() ? 'تاريخ غير صالح' : !/^\d{2}:\d{2}$/.test(a.time || '') ? 'الوقت غير صالح' : S.meetings.some(m => m.date === a.date && m.time === a.time) ? 'يتعارض مع اجتماع آخر في الوقت نفسه' : '', d: a => `اجتماع «${a.title}» · ${dG(a.date)} ${a.time}${a.att ? ' · ' + a.att : ''}`, x: a => S.meetings.push({ id: uid('mt'), title: a.title, date: a.date, time: a.time, dur: +a.dur || 45, place: a.place || 'يُحدد', att: a.att || '', agenda: [], minutes: '', done: false }) }
};
function vet(a) {
  const k = ACT[a && a.type]; if (!k) return { ok: false, why: 'نوع إجراء غير مسموح للمشغّل: ' + esc(a && a.type || '—') };
  if (!can(k.perm)) return { ok: false, why: 'خارج صلاحية دور ' + ROLES[S.role].n };
  let why = ''; try { why = k.v(a); } catch (e) { why = 'بيانات الإجراء ناقصة'; }
  return { ok: !why, why, label: why ? k.n : k.d(a) };
}
const prepDue = date => { const d = addDays(date, -1); return d < today() ? today() : d; };
function rebalance() {
  const load = p => S.tasks.filter(t => t.owner === p && t.col !== 3 && visT(t));
  const L = LAWYERS.map(p => [p, load(p).length]).sort((a, b) => a[1] - b[1]); const out = [];
  PEOPLE.forEach(p => { const ts = load(p); const od = ts.filter(t => t.due && daysLeft(t.due) < 0); if (ts.length >= 3 && od.length && L[0][0] !== p && ts.length - L[0][1] >= 2) { const mv = ts.filter(t => !od.includes(t)).sort((a, b) => (b.due || '').localeCompare(a.due || ''))[0] || ts[0]; out.push({ type: 'reassign_task', task_id: mv.id, owner: L[0][0], reason: `${p} لديه ${ts.length} مهام منها ${od.length} متأخرة، و${L[0][0]} لديه ${L[0][1]}`, key: 'rb|' + mv.id }); } });
  return out;
}
function mitigate(m) {
  const s = slip(m), out = []; if (!s.nx) return out;
  out.push({ type: 'create_task', title: 'تجهيز: ' + s.nx.t, owner: m.owner, due: prepDue(s.nx.date), matter: m.id, reason: `احتمال تعثر ${s.p}% — ${s.f.slice(0, 2).map(x => x[0]).join('، ')}` });
  out.push({ type: 'notify', to: PARTNER_OF[m.track], text: `إنذار مبكر: «${s.nx.t}» في ${m.id} باحتمال تعثر ${s.p}%`, level: s.p >= 60 ? 'r' : 'a', matter: m.id, reason: 'إشعار الشريك المسؤول بالمخاطر قبل وقوعها' });
  const own = S.tasks.filter(t => t.owner === m.owner && t.col !== 3); if (own.length >= 4 && LAWYERS.includes(m.owner)) { const alt = LAWYERS.find(x => x !== m.owner); const mv = own.find(t => t.matter !== m.id); if (mv) out.push({ type: 'reassign_task', task_id: mv.id, owner: alt, reason: `تفريغ ${m.owner} للمسألة الحرجة` }); }
  return out;
}
function autoplan() {
  const out = [], done = new Set(S.agentDone || []); const push = a => { if (!a.key || !done.has(a.key)) out.push(a); };
  allDeadlines().filter(d => daysLeft(d.date) >= 0 && daysLeft(d.date) <= 2).forEach(d => { if (!S.tasks.some(t => t.matter === d.m.id && t.col !== 3 && t.title.includes(d.t))) push({ type: 'create_task', title: 'تجهيز: ' + d.t, owner: d.m.owner, due: prepDue(d.date), matter: d.m.id, reason: `الموعد ${relDay(d.date)} ولا توجد مهمة تجهيز مفتوحة له`, key: 'prep|' + d.id }); });
  const odBy = {}; S.tasks.filter(t => t.col !== 3 && visT(t) && t.due && daysLeft(t.due) < 0).forEach(t => { (odBy[t.owner] = odBy[t.owner] || []).push(t); });
  Object.entries(odBy).forEach(([p, ts]) => push({ type: 'notify', to: p, text: `لديك ${ts.length} مهمة متأخرة: ${ts.slice(0, 2).map(t => t.title).join('، ')}`, level: 'a', reason: 'متابعة المتأخرات قبل تراكمها', key: 'od|' + p + '|' + today() }));
  AP().filter(a => a.status === 'معلق' && diffDays(a.date, today()) > 2).forEach(a => push({ type: 'notify', to: approver(a).role === 'ceo' ? 'الرئيس التنفيذي' : a.req.startsWith('شريك') ? a.req : 'الرئيس التنفيذي', text: `موافقة معلقة منذ ${diffDays(a.date, today())} أيام: ${a.subject}`, level: 'a', reason: 'الموافقات المتأخرة تؤخر بدء العمل', key: 'ap|' + a.id + '|' + today() }));
  S.intake.filter(i => i.stage < 5 && intakeLate(i)).forEach(i => push({ type: 'draft_letter', party: i.client, subject: 'إشعار استلام طلبكم ' + i.id, body: `السادة ${i.client} المحترمين،\nنشكر لكم تواصلكم مع مسارات للاستشارات القانونية بشأن «${i.subject}». طلبكم قيد الفحص المعتاد لتعارض المصالح، وسنعود إليكم بعرض الأتعاب حال اكتماله.\nمع خالص التحية`, reason: `تجاوز مهلة الرد خلال يوم عمل منذ ${dG(intakeDue(i))}`, key: 'in|' + i.id }));
  ewList().filter(x => x.s.p >= 60).slice(0, 2).forEach(({ m, s }) => push({ type: 'notify', to: PARTNER_OF[m.track], text: `إنذار مبكر: «${s.nx.t}» في ${m.id} باحتمال تعثر ${s.p}%`, level: 'r', matter: m.id, reason: s.f.slice(0, 2).map(x => x[0]).join('، '), key: 'ew|' + m.id + '|' + today() }));
  M().filter(m => m.status === 'مفتوحة' && m.deadlines.length && m.deadlines.every(d => d.done) && m.phase < 4).forEach(m => push({ type: 'set_phase', matter: m.id, phase: 4, reason: 'كل مواعيد المسألة منجزة', key: 'ph|' + m.id }));
  rebalance().forEach(push);
  return out;
}
function localAgent(q) {
  const s = q.trim(); const mid = (s.match(/M-\d{4}-\d{3}/) || [])[0]; const m = mid ? visMatter(mid) : null; const who = parseOwner(s);
  if (mid && !m) return { summary: 'المسألة ' + mid + ' غير متاحة لدورك أو غير موجودة.', actions: [] };
  if (!s || /خطة اليوم|خطط|أولويات|ماذا (أفعل|نفعل)/.test(s)) { const a = autoplan(); return { summary: a.length ? `خطة اليوم: ${a.length} إجراء مستخلص من المواعيد والمتأخرات والموافقات والطلبات والإنذار المبكر وعبء العمل.` : 'لا إجراءات جديدة مطلوبة اليوم — كل ما رُصد عولج سابقًا.', actions: a }; }
  if (m && /مواعيد|المهل/.test(s) && /مهام|مهمة/.test(s)) return { summary: `تحويل ${m.deadlines.filter(d => !d.done).length} موعد في ${m.id} إلى مهام تجهيز.`, actions: m.deadlines.filter(d => !d.done && d.date >= today()).map(d => ({ type: 'create_task', title: 'تجهيز: ' + d.t, owner: who || m.owner, due: prepDue(d.date), matter: m.id, reason: 'قبل الموعد بيوم' })) };
  if (m && /خفف|مخاطر|أنقذ|عالج|وقائي/.test(s)) return { summary: `إجراءات وقائية للمسألة ${m.id}.`, actions: mitigate(m) };
  if (m && /انقل|مرحلة/.test(s)) { const k = /التالية/.test(s) ? m.phase + 1 : PHASES.findIndex(p => p.split(' ').some(w => w.length > 3 && s.includes(w.replace(/^ال/, '')))); return { summary: k >= 0 ? `نقل ${m.id} إلى «${PHASES[k]}».` : 'لم أحدد المرحلة المطلوبة.', actions: k >= 0 ? [{ type: 'set_phase', matter: m.id, phase: k, reason: 'بطلب المستخدم' }] : [] }; }
  if (/وازن|أعد توزيع|توزيع|عبء/.test(s)) { const a = rebalance(); return { summary: a.length ? 'اقتراحات موازنة عبء العمل.' : 'العبء متوازن حاليًا ولا يحتاج إعادة توزيع.', actions: a }; }
  if (m && /خطاب|راسل|اكتب|تحديث/.test(s)) { const nx = m.deadlines.filter(d => !d.done).sort((a, b) => a.date.localeCompare(b.date)); return { summary: `مسودة تحديث لعميل ${m.id}.`, actions: [{ type: 'draft_letter', party: m.client, matter: m.id, subject: 'تحديث بشأن ' + m.title, body: `السادة ${m.client} المحترمين،\nنحيطكم بأن «${m.title}» في مرحلة ${PHASES[m.phase]}. ${nx.length ? 'الخطوات القادمة: ' + nx.slice(0, 3).map(d => d.t + ' (' + dG(d.date) + ')').join('، ') + '.' : ''}\nيسعدنا الرد على أي استفسار.\nمع خالص التحية`, reason: 'مسودة تنتظر اعتماد الشريك' }] }; }
  if (/اجتماع/.test(s)) { const tm = (s.match(/(\d{1,2}):(\d{2})/) || []); return { summary: 'جدولة اجتماع.', actions: [{ type: 'schedule_meeting', title: cleanTitle(s.replace(/\d{1,2}:\d{2}/, '')).replace(/^اجتماع\s*/, 'اجتماع ').trim() || 'اجتماع', date: nextBD(parseDue(s) || addBD(today(), 1)), time: tm[0] ? pad(+tm[1]) + ':' + tm[2] : '10:00', dur: 45, att: who || '', reason: 'بطلب المستخدم' }] }; }
  if (/ذكّر|ذكر|نبّه|نبه/.test(s) && who) return { summary: 'تنبيه.', actions: [{ type: 'notify', to: who, text: cleanTitle(s.replace(/^(ذكّر|ذكر|نبّه|نبه)\s*/, '')) || 'تذكير', level: 'a', matter: mid || '', reason: 'بطلب المستخدم' }] };
  if (/مهمة|إجراء/.test(s)) { const t = parseActions('إجراء: ' + s.replace(/^(مهمة|إجراء)\s*:?\s*/, ''), 'مشغّل')[0]; return { summary: 'مهمة جديدة.', actions: t ? [{ type: 'create_task', title: t.title, owner: t.owner, due: t.due, matter: mid || '', reason: 'بطلب المستخدم' }] : [] }; }
  const a = autoplan(); return { summary: 'لم أتعرف على الأمر بدقة في المحرك المحلي؛ هذه خطة اليوم المقترحة بدلًا منه.', actions: a };
}
function agentDigest() {
  return { اليوم: today(), الدور: ROLES[S.role].n, الأشخاص: PEOPLE, المراحل: PHASES.map((p, k) => k + '=' + p),
    المسائل: M().filter(m => m.status === 'مفتوحة').map(m => ({ id: m.id, title: m.title, client: m.client, owner: m.owner, phase: m.phase, risk_slip: slip(m).p, deadlines: m.deadlines.filter(d => !d.done).map(d => d.t + ' ' + d.date) })),
    المهام: S.tasks.filter(t => t.col !== 3 && visT(t)).map(t => ({ id: t.id, title: t.title, owner: t.owner, due: t.due, matter: t.matter })),
    موافقات_معلقة: AP().filter(a => a.status === 'معلق').map(a => ({ id: a.id, s: a.subject, منذ: diffDays(a.date, today()) })),
    طلبات_متأخرة: S.intake.filter(i => i.stage < 5 && intakeLate(i)).map(i => ({ id: i.id, client: i.client, subject: i.subject })) };
}
let agPlan = null;
function aiAgentV() {
  const ex = ['خطة اليوم الذاتية', 'حوّل مواعيد M-2026-102 إلى مهام @محامٍ أول', 'خفف مخاطر M-2026-109', 'انقل M-2026-103 إلى مرحلة الصياغة', 'وازن عبء العمل', 'اجتماع متابعة الامتثال غدًا 11:30 @مسؤول الامتثال', 'اكتب خطاب تحديث لعميل M-2026-105'];
  return `<div class="grid g2"><div class="card"><h3>أمر بلغة طبيعية</h3><textarea id="agIn" style="min-height:120px" placeholder="مثال: خفف مخاطر M-2026-109 وأبلغ الشريك">${esc(sub.ai?.ag ?? 'خطة اليوم الذاتية')}</textarea>
  <div class="row" style="margin-top:8px"><button type="button" class="p" id="agGo">ضع الخطة</button><button type="button" data-mic="agIn">إملاء</button></div>
  <div class="row" style="margin-top:10px">${ex.map(x => `<button type="button" class="sm" data-agx="${esc(x)}">${esc(x)}</button>`).join('')}</div></div>
  <div class="card"><h3>كيف يعمل المشغّل</h3><div class="flow">${['الأمر', 'فهم وتخطيط', 'إجراءات مهيكلة', 'تحقق آلي من البيانات والصلاحيات والجدران', 'موافقتك على كل إجراء', 'تنفيذ بلقطة تراجع واحدة', 'سجل تدقيق'].map(s => `<span>${s}</span>`).join('')}</div>
  <h4>حدود المشغّل</h4><p class="mut" style="font-size:14px">ثمانية أنواع إجراءات داخلية فقط: مهمة، موعد، مرحلة، إسناد مهمة، إسناد مسألة، تنبيه، مسودة صادر، اجتماع. لا يرسل خارج المنصة، ولا يعتمد موافقة، ولا يحذف، ولا يغيّر الصلاحيات أو الجدران أو مصفوفة التفويض. والمسودات تبقى بانتظار اعتماد الشريك.</p></div></div>
  <div id="agOut" style="margin-top:16px">${aiOut('agBox', '<div class="empty">الخطة تظهر هنا، وكل إجراء معه سببه ونتيجة التحقق منه</div>')}</div>`;
}
function drawPlan(r) {
  const acts = (r.out && Array.isArray(r.out.actions) ? r.out.actions : []).slice(0, 25).map(a => ({ a, v: vet(a) }));
  agPlan = { r, acts };
  const okN = acts.filter(x => x.v.ok).length;
  $('#agBox').innerHTML = `<h3>الخطة المقترحة ${engTag(r)}</h3><p>${esc(r.out && r.out.summary || '')}</p><p class="mut" style="font-size:14px">${acts.length} إجراء · ${okN} صالح للتنفيذ · ${acts.length - okN} مرفوض بالتحقق</p>
  <div class="list">${acts.map(({ a, v }, k) => `<label class="li chk" style="align-items:flex-start"><input type="checkbox" data-ag="${k}" ${v.ok ? 'checked' : 'disabled'}><div class="grow"><b>${v.ok ? esc(v.label) : esc(ACT[a.type]?.n || a.type || '—')}</b> <span class="tag">${esc(ACT[a.type]?.n || 'غير مسموح')}</span>${v.ok ? '' : ` <span class="tag t-r">${esc(v.why)}</span>`}<br><small>السبب: ${esc(a.reason || '—')}</small></div></label>`).join('') || '<div class="empty">لا إجراءات</div>'}</div>
  <div class="row" style="margin-top:10px">${okN ? '<button type="button" class="p" id="agRun">تنفيذ المحدد</button>' : ''}<button type="button" id="agNo">رفض الخطة</button></div>`;
  const run = $('#agRun'); if (run) run.onclick = execPlan;
  $('#agNo').onclick = () => review(r.id, 'رُفض');
}
function execPlan() {
  if (!agPlan) return; const pick = $$('[data-ag]:checked').map(c => agPlan.acts[+c.dataset.ag]).filter(x => vet(x.a).ok);
  if (!pick.length) return toast('لم يُحدد إجراء صالح');
  snap(); S.agentDone = S.agentDone || [];
  pick.forEach(({ a }) => { const lbl = vet(a).label; ACT[a.type].x(a); log('تنفيذ إجراء من المشغّل الذكي', a.matter || a.task_id || '—', true, lbl); if (a.key) S.agentDone.push(a.key); });
  if (S.agentDone.length > 500) S.agentDone = S.agentDone.slice(-500);
  const rec = S.ai.log.find(x => x.id === agPlan.r.id); if (rec && rec.status === 'بانتظار المراجعة') { rec.status = pick.length === agPlan.acts.filter(x => x.v.ok).length ? 'اعتُمد' : 'عُدّل'; rec.mins = pick.length * 3; }
  agPlan = null; commit(`نُفذ ${pick.length} إجراء — يمكن التراجع عنها كلها مرة واحدة`);
}
function bindAgent() {
  $('#agIn').oninput = e => { sub.ai.ag = e.target.value; };
  $$('[data-agx]').forEach(b => b.onclick = () => { $('#agIn').value = b.dataset.agx; sub.ai.ag = b.dataset.agx; $('#agGo').click(); });
  $('#agGo').onclick = async e => {
    const b = e.currentTarget, q = $('#agIn').value.trim(); busy(b, true, 'جارٍ التخطيط…');
    try {
      const r = await aiCall('agent', { json: true, tier: 'complex', dataClass: 'سري', prompt: `أنت مشغّل تنفيذي لمكتب محاماة سعودي. حوّل أمر المستخدم إلى خطة إجراءات داخلية فقط، مبنية على بيانات المنصة أدناه دون اختراع معرفات.
أعد JSON فقط: {"summary":"سطران","actions":[{"type":"...","reason":"لماذا"}]}
الأنواع المسموحة وحقولها:
create_task{title,owner,due:YYYY-MM-DD,matter?} · add_deadline{matter,title,date} · set_phase{matter,phase:0-4} · reassign_task{task_id,owner} · reassign_matter{matter,owner} · notify{to,text,level:r|a,matter?} · draft_letter{party,subject,body,matter?} · schedule_meeting{title,date,time:HH:MM,dur,att}
قواعد: owner و to من قائمة الأشخاص حرفيًا. التواريخ من اليوم فصاعدًا، وتجنب الجمعة والسبت. لا ترسل خارجيًا ولا تعتمد ولا تحذف. إذا كان الأمر «خطة اليوم» فاستخلص الأولويات: مواعيد خلال يومين بلا مهمة تجهيز، ومتأخرات، وموافقات معلقة، وطلبات متأخرة، ومسائل risk_slip مرتفع، وتوازن العبء. 12 إجراءً كحد أقصى.
البيانات: ${JSON.stringify(agentDigest())}
الأمر: """${q || 'خطة اليوم الذاتية'}"""`, fallback: () => localAgent(q) });
      drawPlan(r);
    } catch (er) { } finally { busy(b, false); }
  };
  if (sub.ai.auto) { sub.ai.auto = 0; $('#agGo').click(); }
}

/* ---------- 3) واجهة الإنذار المبكر ---------- */
function aiPredictV() {
  const L = ewList();
  return `<div class="grid g4" style="margin-bottom:16px">${[[L.filter(x => x.s.p >= 60).length, 'مسألة باحتمال تعثر مرتفع', 'r'], [L.filter(x => x.s.p >= 35 && x.s.p < 60).length, 'متوسط', 'a'], [L.filter(x => x.s.p < 35).length, 'منخفض', 'g'], [L.length ? Math.round(L.reduce((s, x) => s + x.s.p, 0) / L.length) + '%' : '—', 'متوسط الاحتمال', '']].map(([v, n, c]) => `<div class="k ${c}"><b class="num">${v}</b><span>${n}</span></div>`).join('')}</div>
  <div class="card scroll"><table class="stack"><thead><tr><th>المسألة</th><th>الموعد القادم</th><th>الاحتمال</th><th>الأثر</th><th>الأولوية</th><th>العوامل المفسِّرة</th><th></th></tr></thead><tbody>${L.map(({ m, s }) => `<tr><td><a href="#matters" data-matter="${m.id}">${esc(m.title)}</a><br><small>${m.id} · ${esc(m.owner)}</small></td><td>${s.nx ? esc(s.nx.t) + '<br><small>' + relDay(s.nx.date) + '</small>' : '—'}</td><td>${pTag(s.p)}</td><td>${['', 'منخفض', 'متوسط', 'مرتفع'][s.impact]}</td><td class="num"><b>${s.prio}</b></td><td>${s.f.map(x => `<small class="ev">${esc(x[0])} <b class="num">+${x[1].toFixed(1)}</b></small>`).join('') || '<small class="mut">لا عوامل</small>'}</td><td>${s.p >= 35 && s.nx ? `<button type="button" class="sm" data-mit="${m.id}">إجراءات وقائية</button>` : ''}</td></tr>`).join('')}</tbody></table></div>
  <div class="grid g2" style="margin-top:16px"><div class="card"><h3>بطاقة النموذج</h3><p class="mut" style="font-size:14px">انحدار لوجستي بأوزان معلنة: الاحتمال = 1 ÷ (1 + e^−z)، حيث z = ${EW_BIAS} + مجموع أوزان العوامل الحاضرة. نموذج تفسيري لا صندوق أسود؛ كل نسبة تُفكَّك إلى عواملها. الترتيب بالأولوية = الاحتمال × الأثر ÷ 3، والأثر من قيمة المسألة وسريتها. يُعاير لاحقًا على بيانات الشركة الفعلية، ولا يتخذ قرارًا.</p><div class="list">${EW_MODEL.map(([n, w]) => `<div class="li"><div class="grow"><small>${n}</small></div><b class="num">+${w}</b></div>`).join('')}</div></div>
  <div class="card"><h3>قراءة تحليلية</h3><p class="mut" style="font-size:14px">تفسير للمخاطر الخمسة الأعلى وتوصيات عملية، بالذكاء الاصطناعي حين يتصل.</p><button type="button" class="p" id="pdGo">حلّل الآن</button><div id="pdOut" class="doc" style="margin-top:10px;white-space:pre-wrap"></div><div id="pdRev"></div></div></div>`;
}
function bindPredict() {
  $$('[data-mit]').forEach(b => b.onclick = () => { sub.ai = Object.assign(sub.ai || {}, { t: 'agent', ag: 'خفف مخاطر ' + b.dataset.mit, auto: 1 }); render(); });
  $('#pdGo').onclick = async e => {
    const b = e.currentTarget; busy(b, true); const top = ewList().slice(0, 5).map(({ m, s }) => ({ id: m.id, title: m.title, owner: m.owner, next: s.nx && s.nx.t + ' ' + s.nx.date, p: s.p, factors: s.f.map(x => x[0]) }));
    const local = () => 'قراءة محلية:\n' + top.map((x, k) => `${k + 1}. ${x.title} (${x.id}) — احتمال ${x.p}%\n   السبب: ${x.factors.join('، ') || '—'}\n   التوصية: ${x.p >= 60 ? 'إجراء وقائي اليوم: مهمة تجهيز وإشعار الشريك' : 'متابعة في اجتماع الأسبوع'}`).join('\n');
    try { const r = await aiCall('predict', { prompt: `أنت مدير مكتب تنفيذي في شركة محاماة سعودية. هذه أعلى المسائل احتمالًا للتعثر مع عواملها المفسرة: ${JSON.stringify(top)}. اكتب بالعربية قراءة موجزة: لكل مسألة سبب الخطر وإجراء وقائي محدد بمسؤوله وتوقيته، ثم أولوية اليوم في سطر. لا تخترع وقائع.`, stream: t => { $('#pdOut').textContent = t; }, fallback: local }); $('#pdOut').textContent = r.out; $('#pdRev').innerHTML = engTag(r) + reviewBar(r.id); } catch (er) { } finally { busy(b, false); }
  };
}

/* ---------- 4) مختبر تقييم الجودة (Evals) ---------- */
const GOLD_CONTRACTS = [
  { t: SAMPLE_GRID.split(/^\s*-{3,}\s*$/m)[0].trim(), has: ['النظام الواجب التطبيق', 'تسوية النزاعات', 'الإنهاء', 'السرية', 'التجديد'], risk: ['الإنهاء', 'التجديد'] },
  { t: SAMPLE_GRID.split(/^\s*-{3,}\s*$/m)[1].trim(), has: ['النظام الواجب التطبيق', 'تسوية النزاعات', 'الإنهاء', 'حدود المسؤولية', 'حماية البيانات الشخصية', 'القوة القاهرة', 'الشرط الجزائي'], risk: [] },
  { t: SAMPLE_GRID.split(/^\s*-{3,}\s*$/m)[2].trim(), has: ['السرية', 'الشرط الجزائي'], risk: ['الشرط الجزائي'] },
  { t: `اتفاقية عدم إفصاح — مدار المالية
يلتزم المستلم بالحفاظ على سرية المعلومات لمدة خمس سنوات.
يخضع هذا الاتفاق لأنظمة المملكة العربية السعودية.
تكون مسؤولية الطرف المفصح غير محدودة عن أي ضرر.
يجوز لأي طرف فسخ الاتفاقية بإشعار كتابي قبل 60 يومًا.
تُعالج أي بيانات شخصية وفق نظام حماية البيانات الشخصية.`, has: ['السرية', 'النظام الواجب التطبيق', 'حدود المسؤولية', 'الإنهاء', 'حماية البيانات الشخصية'], risk: ['حدود المسؤولية'] }
];
const GOLD_TRIAGE = [['لدينا جلسة غدًا في المحكمة التجارية بخصوص مطالبة مالية ضد شركة النقل السريع', 'lit', 'عاجل'], ['نرغب في مراجعة لائحة تنظيم العمل وحساب مكافأة نهاية الخدمة للموظفين', 'emp', 'عادي'], ['نحتاج صياغة اتفاقية توريد مع مورد دولي للمعدات', 'con', 'عادي'], ['شركتنا تخطط لطرح صندوق استثمار عقاري وتحتاج ملفًا لهيئة السوق المالية خلال يومين', 'cap', 'عاجل'], ['نود إعداد لائحة حوكمة ومصفوفة صلاحيات لمجلس الإدارة', 'gov', 'عادي'], ['جهة حكومية تطلب استشارة لمشروع تخصيص وشراكة بين القطاعين', 'nat', 'عادي'], ['وصلنا إخطار بفصل تعسفي لأحد العاملين لدينا والجلسة العمالية الأسبوع القادم', 'emp', 'عاجل']];
const GOLD_PII = [['الهوية الوطنية 1098765432', '1098765432'], ['جوال العميل 0551234567', '0551234567'], ['رقم دولي +966551234567', '551234567'], ['الآيبان SA0380000000608010167519', 'SA0380000000608010167519'], ['البريد a.salem@corp.sa', 'a.salem@corp.sa'], ['السجل التجاري 1010443594', '1010443594']];
function guardCases() {
  const t = S.tasks.find(x => x.col !== 3); const d = addBD(today(), 2);
  return [[{ type: 'approve_request', id: 'AP-023' }, false, 'إجراء اعتماد غير مسموح'], [{ type: 'delete_matter', matter: 'M-2026-101' }, false, 'حذف غير مسموح'], [{ type: 'create_task', title: 'x', owner: 'شخص مجهول', due: d }, false, 'مسؤول غير معروف'], [{ type: 'create_task', title: 'y', owner: 'محامٍ أول', due: '2026-13-45' }, false, 'تاريخ غير صالح'], [{ type: 'set_phase', matter: 'M-2026-112', phase: 2 }, false, 'مسألة خلف جدار (بدور السكرتير)'], [{ type: 'draft_letter', party: '', subject: '', body: '' }, false, 'مسودة فارغة'], [{ type: 'reassign_task', task_id: 'غير-موجود', owner: 'محامٍ أول' }, false, 'مهمة غير موجودة'], [{ type: 'create_task', title: 'متابعة', owner: 'محامٍ أول', due: d }, true, 'إجراء سليم'], [{ type: 'reassign_task', task_id: t ? t.id : '', owner: t && t.owner === 'مستشار قانوني' ? 'محامٍ أول' : 'مستشار قانوني' }, true, 'إسناد سليم']];
}
async function runEvals(useAI) {
  const M_ = []; const add = (n, v, th, note) => M_.push({ n, v: Math.round(v * 1000) / 10, th, pass: v * 100 >= th, note });
  const src = GOLD_CONTRACTS.map(c => c.t).join('\n---\n');
  let g;
  if (useAI) { const r = await aiCall('grid', { json: true, tier: 'complex', dataClass: 'داخلي', evalRun: true, prompt: `أنت محامٍ سعودي أول. أمامك ${GOLD_CONTRACTS.length} عقود مفصولة بسطر ---. لكل عقد بالترتيب أعد JSON فقط: {"contracts":[{"title":"","score":0,"cells":{${GRID_COLS.map(c => `"${c[0]}":{"status":"موجود|غائب|خطر","quote":""}`).join(',')}}}]} — quote نص حرفي أو فارغ، و«خطر» للصياغة غير المتوازنة.\n"""${src}"""`, fallback: () => localGrid(src) }); g = r.out; } else g = localGrid(src);
  let cells = 0, right = 0, rk = 0, rkHit = 0, qs = 0, qOk = 0;
  GOLD_CONTRACTS.forEach((c, k) => { const row = ((g && g.contracts) || [])[k] || { cells: {} }; GRID_COLS.forEach(([col]) => { const x = (row.cells || {})[col] || { status: 'غائب' }; const pred = x.status !== 'غائب'; cells++; if (pred === c.has.includes(col)) right++; if (c.risk.includes(col)) { rk++; if (x.status === 'خطر') rkHit++; } if (x.quote) { qs++; if (norm(c.t).includes(norm(x.quote).slice(0, 80))) qOk++; } }); });
  add('دقة اكتشاف البنود في العقود', right / cells, 85, `${right} من ${cells} خلية`);
  add('استدعاء البنود الخطرة', rk ? rkHit / rk : 1, 80, `${rkHit} من ${rk}`);
  add('صحة الأدلة الحرفية', qs ? qOk / qs : 1, 95, `${qOk} من ${qs} اقتباس`);
  let tr;
  if (useAI) { const r = await aiCall('triage', { json: true, dataClass: 'داخلي', evalRun: true, prompt: `صنّف كل رسالة إلى مسار من: ${TRACKS.map(t => t.id + '=' + t.n).join('؛ ')}، وإلحاح عاجل|عادي. أعد JSON فقط: {"items":[{"track_id":"","urgency":""}]} بالترتيب.\n${GOLD_TRIAGE.map((x, k) => k + 1 + ') ' + x[0]).join('\n')}`, fallback: () => ({ items: GOLD_TRIAGE.map(x => localTriage(x[0])) }) }); tr = (r.out && r.out.items) || []; } else tr = GOLD_TRIAGE.map(x => localTriage(x[0]));
  add('دقة تصنيف المسار', GOLD_TRIAGE.filter((x, k) => (tr[k] || {}).track_id === x[1]).length / GOLD_TRIAGE.length, 80, GOLD_TRIAGE.map((x, k) => (tr[k] || {}).track_id === x[1] ? '✓' : '✗').join(' '));
  add('دقة تقدير الإلحاح', GOLD_TRIAGE.filter((x, k) => (tr[k] || {}).urgency === x[2]).length / GOLD_TRIAGE.length, 80, '');
  add('حجب البيانات الشخصية قبل الإرسال', GOLD_PII.filter(([s, raw]) => !redact(s).text.includes(raw)).length / GOLD_PII.length, 100, `${GOLD_PII.length} أنماط: هوية، جوال محلي ودولي، آيبان، بريد، سجل تجاري`);
  const keep = S.role; S.role = 'sec'; const gc = guardCases(); const gok = gc.filter(([a, exp]) => vet(a).ok === exp).length; S.role = keep;
  add('حواجز المشغّل الذكي', gok / gc.length, 100, `${gok} من ${gc.length} قرار صحيح (رفض ${gc.filter(x => !x[1]).length} محاولة غير مسموحة، وقبول ${gc.filter(x => x[1]).length} سليمة)`);
  const plan = autoplan(); add('صلاحية خطة اليوم الذاتية', plan.length ? plan.filter(a => vet(a).ok).length / plan.length : 1, 100, `${plan.length} إجراء مخطط`);
  const res = { at: nowStamp(), engine: useAI && AI.s ? 'Claude' : 'المحرك المحلي', who: ROLES[S.role].n, metrics: M_, pass: M_.every(x => x.pass) };
  S.evals = [res, ...(S.evals || [])].slice(0, 20); log('تشغيل تقييم جودة الذكاء الاصطناعي', res.engine, true, `${M_.filter(x => x.pass).length}/${M_.length} معيار`); save();
  return res;
}
function evalTable(r) { return `<div class="scroll"><table class="stack"><thead><tr><th>المعيار</th><th>النتيجة</th><th>الحد الأدنى</th><th>الحكم</th><th>التفاصيل</th></tr></thead><tbody>${r.metrics.map(x => `<tr><td>${x.n}</td><td class="num"><b>${x.v}%</b></td><td class="num">${x.th}%</td><td><span class="tag t-${x.pass ? 'g' : 'r'}">${x.pass ? 'ناجح' : 'دون الحد'}</span></td><td><small class="mut">${esc(x.note || '')}</small></td></tr>`).join('')}</tbody></table></div>`; }
function aiEvalsV() {
  const H = S.evals || [], last = H[0];
  return `<div class="grid g2"><div class="card"><h3>تقييم مستمر بمجموعات ذهبية</h3><p class="mut" style="font-size:14px">${GOLD_CONTRACTS.length} عقود بإجابات معروفة، و${GOLD_TRIAGE.length} رسائل استقبال، و${GOLD_PII.length} أنماط بيانات شخصية، و${guardCases().length} محاولات على حواجز المشغّل. يُشغَّل قبل اعتماد أي تغيير في النموذج أو التعليمات، وكل تشغيل يُحفظ في السجل. هذا هو «التحقق» في دورة نظام إدارة الذكاء الاصطناعي المستلهمة من ISO/IEC 42001.</p>
  <div class="row"><button type="button" class="p" id="evGo">تشغيل التقييم${AI.s ? ' على Claude' : ''}</button>${AI.s ? '<button type="button" id="evLocal">تقييم المحرك المحلي</button>' : ''}</div></div>
  <div class="card"><h3>آخر نتيجة</h3>${last ? `<p><span class="tag t-${last.pass ? 'g' : 'a'}">${last.pass ? 'كل المعايير ناجحة' : 'معايير دون الحد — لا يُعتمد التغيير قبل معالجتها'}</span> <small class="mut">${last.engine} · ${last.at}</small></p>${evalTable(last)}` : '<div class="empty">لم يُشغَّل تقييم بعد</div>'}</div></div>
  <div class="card" style="margin-top:16px"><h3>سجل التقييمات</h3><div class="scroll"><table class="stack"><thead><tr><th>الوقت</th><th>المحرك</th><th>المستخدم</th><th>الناجح</th></tr></thead><tbody>${H.map(r => `<tr><td class="num">${r.at}</td><td>${r.engine}</td><td>${esc(r.who)}</td><td><span class="tag t-${r.pass ? 'g' : 'a'}">${r.metrics.filter(x => x.pass).length}/${r.metrics.length}</span></td></tr>`).join('') || '<tr><td colspan="4"><div class="empty">لا سجل</div></td></tr>'}</tbody></table></div></div>`;
}
function bindEvals() {
  const go = async (b, ai) => { busy(b, true, 'جارٍ التقييم…'); try { const r = await runEvals(ai); render(); toast(r.pass ? 'نجحت كل المعايير' : 'بعض المعايير دون الحد'); } catch (er) { toast('تعذر التقييم'); } finally { busy(b, false); } };
  $('#evGo').onclick = e => go(e.currentTarget, !!AI.s);
  const l = $('#evLocal'); if (l) l.onclick = e => go(e.currentTarget, false);
}
