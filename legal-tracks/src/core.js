'use strict';
/* ========== أدوات عامة ========== */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtN = n => Number(n || 0).toLocaleString('ar-SA-u-nu-latn');
const sar = n => fmtN(n) + ' ر.س';
const uid = p => p + Math.random().toString(36).slice(2, 8);
const KEY = 'mihwar-eos-v1';

/* ========== التواريخ (التاريخ المحلي، عطلة الجمعة والسبت) ========== */
const pad = n => String(n).padStart(2, '0');
const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const parseD = s => { const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d); };
const todayD = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
const today = () => ymd(todayD());
const addDays = (s, n) => { const d = parseD(s); d.setDate(d.getDate() + n); return ymd(d); };
const isWeekend = d => d.getDay() === 5 || d.getDay() === 6;
const addBD = (s, n) => { const d = parseD(s); let k = 0; while (k < n) { d.setDate(d.getDate() + 1); if (!isWeekend(d)) k++; } return ymd(d); };
const nextBD = s => { const d = parseD(s); while (isWeekend(d)) d.setDate(d.getDate() + 1); return ymd(d); };
const diffDays = (a, b) => Math.round((parseD(b) - parseD(a)) / 864e5);
const daysLeft = s => diffDays(today(), s);
const bdBetween = (a, b) => { let d = parseD(a), e = parseD(b), n = 0, sg = 1; if (d > e) { [d, e] = [e, d]; sg = -1; } while (d < e) { d.setDate(d.getDate() + 1); if (!isWeekend(d)) n++; } return n * sg; };
const gFmt = new Intl.DateTimeFormat('ar-SA-u-ca-gregory-nu-latn', { weekday: 'short', day: 'numeric', month: 'short' });
let hFmt; try { hFmt = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' }); } catch (e) { hFmt = null; }
const dG = s => s ? gFmt.format(parseD(s)) : '—';
const dH = s => { try { return hFmt ? hFmt.format(parseD(s)) : ''; } catch (e) { return ''; } };
const nowStamp = () => { const d = new Date(); return ymd(d) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); };
const relDay = s => { const n = daysLeft(s); if (n === 0) return 'اليوم'; if (n === 1) return 'غدًا'; if (n === -1) return 'أمس'; return n > 0 ? 'بعد ' + n + ' يوم' : 'متأخر ' + (-n) + ' يوم'; };
/* تطبيع النص العربي لفحص التعارض والبحث */
const norm = s => String(s || '').toLowerCase().replace(/[ً-ْـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/\b(شركة|مؤسسة|ال)\s*/g, '').replace(/\s+/g, ' ').trim();

/* ========== مرجعيات الشركة المعلنة (من الموقع العام legaltracks.sa) ========== */
const TRACKS = [
  { id: 'leg', n: 'صياغة التشريعات والتطوير التنظيمي', s: 'التشريعات' },
  { id: 'lit', n: 'التقاضي وحل النزاعات', s: 'التقاضي' },
  { id: 'nat', n: 'الاستشارة للمشاريع الوطنية', s: 'المشاريع الوطنية' },
  { id: 'gov', n: 'أطر الحوكمة واللوائح الداخلية', s: 'الحوكمة' },
  { id: 'emp', n: 'خدمات العمل المتخصصة', s: 'العمل' },
  { id: 'con', n: 'صياغة العقود والشراكات', s: 'العقود' },
  { id: 'pm', n: 'إدارة المشاريع القانونية المعقدة', s: 'المشاريع القانونية' },
  { id: 'cap', n: 'أسواق المال والصناديق والاندماجات', s: 'أسواق المال' }
];
const trk = id => TRACKS.find(t => t.id === id) || { n: id, s: id };
const OFFICES = ['الرياض', 'الظهران'];
const PEOPLE = ['الرئيس التنفيذي', 'شريك التقاضي', 'شريك الحوكمة', 'شريك أسواق المال', 'مدير فرع الظهران', 'محامٍ أول', 'مستشار قانوني', 'مسؤول الامتثال', 'السكرتير التنفيذي'];
const PARTNER_OF = { lit: 'شريك التقاضي', emp: 'شريك التقاضي', gov: 'شريك الحوكمة', leg: 'شريك الحوكمة', nat: 'شريك الحوكمة', pm: 'شريك الحوكمة', cap: 'شريك أسواق المال', con: 'شريك أسواق المال' };

/* ========== الأدوار والصلاحيات ========== */
const ROLES = {
  sec: { n: 'السكرتير التنفيذي', can: ['create', 'edit', 'draft', 'schedule', 'intake', 'run'] },
  ceo: { n: 'الرئيس التنفيذي', can: ['create', 'edit', 'draft', 'schedule', 'intake', 'run', 'approve', 'approveAny', 'send', 'clear', 'close', 'config'] },
  partner: { n: 'شريك', can: ['create', 'edit', 'draft', 'schedule', 'intake', 'run', 'approve', 'send', 'close'] },
  comp: { n: 'مسؤول الامتثال', can: ['edit', 'run', 'clear', 'dsr', 'config'] }
};
const PERM_LABEL = { create: 'إنشاء السجلات', edit: 'تعديل السجلات', draft: 'صياغة المراسلات', schedule: 'جدولة الاجتماعات', intake: 'استقبال الطلبات', run: 'تشغيل الأتمتة', approve: 'اعتماد حتى حد الشريك', approveAny: 'اعتماد بلا حد', send: 'اعتماد إرسال الصادر', clear: 'تصفية تعارض المصالح', close: 'إغلاق المسائل', dsr: 'معالجة طلبات حماية البيانات', config: 'تعديل الضوابط' };
const can = p => (ROLES[S.role] || ROLES.sec).can.includes(p) || (p === 'dsr' && S.role === 'ceo');

/* ========== الحالة ========== */
let S;
function seed() {
  const t = today();
  const D = n => addDays(t, n);
  const m = (id, title, track, office, client, opp, owner, stage, value, dls, conf = 'سري') => ({ id, title, track, office, client, opp, owner, stage, value, conf, opened: D(-40 - Math.floor(value % 30)), status: 'مفتوحة', notes: [], deadlines: dls.map(([tt, n, done]) => ({ id: uid('d'), t: tt, date: D(n), done: !!done })) });
  return {
    v: 1, role: 'sec', seq: { in: 41, out: 87, m: 118, ap: 23, dsr: 6 },
    doa: [{ max: 25000, who: 'الشريك المسؤول', role: 'partner' }, { max: 100000, who: 'الشريك المسؤول + إشعار الرئيس التنفيذي', role: 'partner' }, { max: Infinity, who: 'الرئيس التنفيذي', role: 'ceo' }],
    matters: [
      m('M-2026-101', 'اعتراض على تقدير رسوم أراضٍ بيضاء', 'lit', 'الرياض', 'شركة الوادي العقارية', 'جهة حكومية', 'شريك التقاضي', 'الاستئناف', 2400000, [['تقديم مذكرة الاستئناف', 1], ['جلسة محكمة الاستئناف الإدارية', 6]]),
      m('M-2026-102', 'نزاع استحواذ بين مساهمين', 'lit', 'الرياض', 'مجموعة نخبة القابضة', 'شركة أفق للاستثمار', 'شريك التقاضي', 'المرافعة', 9000000, [['جلسة المحكمة التجارية', 2], ['تقديم بينات إضافية', -1]]),
      m('M-2026-103', 'لائحة تنفيذية لنظام قطاعي', 'leg', 'الرياض', 'هيئة تنظيمية', '', 'شريك الحوكمة', 'المسودة الثانية', 850000, [['تسليم المسودة للجنة', 9], ['ورشة أصحاب المصلحة', 15]], 'سري للغاية'),
      m('M-2026-104', 'هيكلة مشروع تخصيص وشراكة', 'nat', 'الرياض', 'جهة حكومية خدمية', '', 'شريك الحوكمة', 'العناية الواجبة', 1600000, [['تقرير العناية الواجبة', 4], ['اجتماع لجنة المشروع', 11]]),
      m('M-2026-105', 'مصفوفة صلاحيات ولائحة حوكمة', 'gov', 'الظهران', 'شركة الساحل الصناعية', '', 'مدير فرع الظهران', 'المراجعة', 320000, [['عرض المصفوفة على المجلس', 3, 0], ['اعتماد النسخة النهائية', 13]]),
      m('M-2026-106', 'دعوى عمالية وإجراءات تحقيق', 'emp', 'الظهران', 'مصنع الخليج للبلاستيك', 'موظف سابق', 'مدير فرع الظهران', 'المرافعة', 180000, [['جلسة الهيئة العمالية', 0], ['مذكرة الرد', 5]]),
      m('M-2026-107', 'اتفاقية توريد ثنائية اللغة', 'con', 'الظهران', 'شركة طاقة الشرق', 'مورد دولي', 'محامٍ أول', 'التفاوض', 140000, [['ملاحظات الطرف الآخر', 2, 1], ['جولة تفاوض', 7]]),
      m('M-2026-108', 'تأسيس صندوق استثمار عقاري', 'cap', 'الرياض', 'شركة مدار المالية', '', 'شريك أسواق المال', 'الملف النظامي', 2100000, [['رفع الملف للهيئة', 8], ['اعتماد الشروط والأحكام', 20]]),
      m('M-2026-109', 'برنامج امتثال لنظام حماية البيانات', 'pm', 'الرياض', 'مؤسسة سوق مالية', '', 'شريك الحوكمة', 'التنفيذ', 600000, [['سجل أنشطة المعالجة', -3], ['تدريب الموظفين', 10]]),
      m('M-2026-110', 'إطار حوكمة الذكاء الاصطناعي', 'gov', 'الرياض', 'مؤسسة سوق مالية', '', 'شريك الحوكمة', 'المسودة الأولى', 540000, [['مسودة السياسة', 6], ['جلسة مراجعة المخاطر', 12]]),
      m('M-2026-111', 'تصفية تركة وأموال مشتركة', 'lit', 'الظهران', 'ورثة آل سالم', '', 'مدير فرع الظهران', 'الحصر', 3300000, [['حصر الأصول', 1, 1], ['جلسة القسمة', 1, 1]]),
      m('M-2026-112', 'اندماج شركتين تقنيتين', 'cap', 'الرياض', 'شركة سحابة الخليج', 'شركة نبض التقنية', 'شريك أسواق المال', 'العناية الواجبة', 5200000, [['قائمة طلب المستندات', 3], ['مسودة اتفاقية الاندماج', 18]]),
      m('M-2026-113', 'قوالب عقود موحدة للمشتريات', 'con', 'الرياض', 'شركة الوادي العقارية', '', 'مستشار قانوني', 'الصياغة', 95000, [['تسليم القوالب', 12]]),
      m('M-2026-114', 'إدارة مشروع قانوني متعدد الأطراف', 'pm', 'الظهران', 'تحالف مقاولات الشرقية', '', 'محامٍ أول', 'التخطيط', 410000, [['خطة العمل المعتمدة', 5], ['اجتماع الأطراف', 9]])
    ],
    intake: [
      { id: 'IN-0041', received: D(-2), client: 'شركة أفق للاستثمار', ctype: 'شركة', opp: 'مجموعة نخبة القابضة', track: 'lit', office: 'الرياض', subject: 'طلب تمثيل في نزاع مساهمين', channel: 'نموذج الموقع', stage: 0, conflict: null, kyc: {}, fee: 0, owner: 'السكرتير التنفيذي', replied: false },
      { id: 'IN-0040', received: D(0), client: 'شركة رواد التعليم', ctype: 'شركة', opp: '', track: 'emp', office: 'الظهران', subject: 'مراجعة لائحة تنظيم العمل والسعودة', channel: 'واتساب', stage: 2, conflict: { st: 'clear', by: 'مسؤول الامتثال', at: D(0) }, kyc: { cr: true, id: true, auth: false }, fee: 0, owner: 'مدير فرع الظهران', replied: true },
      { id: 'IN-0039', received: D(-1), client: 'جمعية بر خيرية', ctype: 'غير ربحي', opp: '', track: 'gov', office: 'الرياض', subject: 'إعداد لائحة حوكمة ووقف', channel: 'هاتف', stage: 3, conflict: { st: 'clear', by: 'مسؤول الامتثال', at: D(-1) }, kyc: { cr: true, id: true, auth: true }, fee: 75000, owner: 'شريك الحوكمة', replied: true },
      { id: 'IN-0038', received: D(-3), client: 'مستثمر فرد', ctype: 'فرد', opp: 'شركة الوادي العقارية', track: 'lit', office: 'الرياض', subject: 'مطالبة مالية عقارية', channel: 'نموذج الموقع', stage: 1, conflict: null, kyc: {}, fee: 0, owner: 'السكرتير التنفيذي', replied: false }
    ],
    meetings: [
      { id: uid('mt'), title: 'اجتماع الشركاء الأسبوعي', date: D(1), time: '09:30', dur: 60, place: 'الرياض — قاعة الاجتماعات', att: 'الرئيس التنفيذي، الشركاء', agenda: ['مستجدات المسائل الحرجة', 'طلبات الخدمة الجديدة', 'الموافقات المعلقة'], minutes: '', done: false },
      { id: uid('mt'), title: 'متابعة مشروع التخصيص مع العميل', date: D(0), time: '13:00', dur: 45, place: 'عن بعد', att: 'شريك الحوكمة، مستشار قانوني', agenda: [], minutes: '', done: false },
      { id: uid('mt'), title: 'لجنة فرع الظهران', date: D(3), time: '11:00', dur: 60, place: 'الظهران — برج الخالدي', att: 'مدير فرع الظهران، الفريق', agenda: ['عبء العمل', 'الجلسات القادمة'], minutes: '', done: false },
      { id: uid('mt'), title: 'مراجعة الامتثال الشهرية', date: D(-2), time: '10:00', dur: 60, place: 'الرياض', att: 'مسؤول الامتثال، الرئيس التنفيذي', agenda: ['طلبات أصحاب البيانات', 'سجل التدقيق'], minutes: 'قرار: اعتماد تحديث سياسة الاحتفاظ بالبيانات\nإجراء: تحديث سجل أنشطة المعالجة @مسؤول الامتثال بتاريخ ' + D(4), done: true }
    ],
    corr: [
      { id: uid('c'), dir: 'in', ref: 'و-2026-0039', date: D(-4), party: 'المحكمة التجارية', subject: 'إشعار بموعد جلسة', matter: 'M-2026-102', status: 'مسجل', due: addBD(D(-4), 3), replied: false },
      { id: uid('c'), dir: 'in', ref: 'و-2026-0040', date: D(-1), party: 'شركة طاقة الشرق', subject: 'ملاحظات على مسودة الاتفاقية', matter: 'M-2026-107', status: 'مسجل', due: addBD(D(-1), 3), replied: false },
      { id: uid('c'), dir: 'out', ref: 'ص-2026-0086', date: D(-2), party: 'جمعية بر خيرية', subject: 'عرض أتعاب', matter: '', status: 'بانتظار الاعتماد', body: '' },
      { id: uid('c'), dir: 'out', ref: 'ص-2026-0085', date: D(-5), party: 'شركة الساحل الصناعية', subject: 'تسليم مسودة المصفوفة', matter: 'M-2026-105', status: 'مُرسل', body: '' }
    ],
    approvals: [
      { id: 'AP-021', type: 'عرض أتعاب', subject: 'عرض أتعاب — جمعية بر خيرية', amount: 75000, req: 'شريك الحوكمة', date: D(-4), status: 'معلق', reason: '' },
      { id: 'AP-022', type: 'مصروف', subject: 'رسوم ترجمة معتمدة — اتفاقية التوريد', amount: 8500, req: 'محامٍ أول', date: D(-1), status: 'معلق', reason: '' },
      { id: 'AP-023', type: 'خطاب تكليف', subject: 'خطاب تكليف — اندماج شركتين تقنيتين', amount: 480000, req: 'شريك أسواق المال', date: D(-2), status: 'معلق', reason: '' },
      { id: 'AP-020', type: 'نشر محتوى', subject: 'مقال: سبع مسائل عملية في حماية البيانات', amount: 0, req: 'مستشار قانوني', date: D(-6), status: 'معتمد', reason: '', by: 'شريك الحوكمة' }
    ],
    tasks: [
      { id: uid('t'), title: 'تجهيز ملف جلسة الهيئة العمالية', owner: 'محامٍ أول', due: D(0), col: 1, matter: 'M-2026-106', src: 'يدوي' },
      { id: uid('t'), title: 'تحديث سجل أنشطة المعالجة', owner: 'مسؤول الامتثال', due: D(4), col: 1, matter: 'M-2026-109', src: 'محضر اجتماع' },
      { id: uid('t'), title: 'إعداد عرض الربع للشركاء', owner: 'السكرتير التنفيذي', due: D(5), col: 0, matter: '', src: 'يدوي' },
      { id: uid('t'), title: 'استكمال وثائق اعرف عميلك — رواد التعليم', owner: 'السكرتير التنفيذي', due: D(1), col: 2, matter: '', src: 'استقبال' },
      { id: uid('t'), title: 'مراجعة ترجمة الاتفاقية', owner: 'مستشار قانوني', due: D(-1), col: 1, matter: 'M-2026-107', src: 'يدوي' },
      { id: uid('t'), title: 'أرشفة ملف التسوية المنتهية', owner: 'السكرتير التنفيذي', due: D(-3), col: 3, matter: '', src: 'يدوي' }
    ],
    dsr: [
      { id: 'DSR-006', type: 'حق الوصول', subject: 'عميل سابق', received: D(-24), verified: true, status: 'قيد المعالجة' },
      { id: 'DSR-005', type: 'حق التصحيح', subject: 'متقدم لوظيفة', received: D(-9), verified: false, status: 'بانتظار التحقق' },
      { id: 'DSR-004', type: 'حق الإتلاف', subject: 'مشترك في النشرة', received: D(-40), verified: true, status: 'مغلق' }
    ],
    events: [
      { id: uid('e'), title: 'لقاء مفتوح حول رسوم الأراضي البيضاء', date: D(10), place: 'الرياض — قاعة فعاليات', kind: 'لقاء مفتوح', track: 'lit', checks: { hall: true, invite: true, speakers: true, live: false, material: false, follow: false } },
      { id: uid('e'), title: 'ورشة مراحل إعداد الأنظمة واللوائح', date: D(24), place: 'مقر الجهة المستضيفة', kind: 'ورشة عمل', track: 'leg', checks: { hall: true, invite: false, speakers: true, live: false, material: false, follow: false } }
    ],
    content: [
      { id: uid('a'), title: 'قراءة في ضريبة القيمة المضافة على العقار', track: 'cap', stage: 3, owner: 'شريك أسواق المال', date: D(-10) },
      { id: uid('a'), title: 'الحوكمة الرقمية — العدد الفصلي القادم', track: 'gov', stage: 1, owner: 'شريك الحوكمة', date: D(14) },
      { id: uid('a'), title: 'دليل سريع لنزاعات الشركاء', track: 'lit', stage: 0, owner: 'محامٍ أول', date: D(21) }
    ],
    kb: [
      { id: uid('k'), title: 'إجراء استقبال طلب الخدمة وفحص التعارض', owner: 'مسؤول الامتثال', source: 'دليل العمليات الداخلي', review: D(40) },
      { id: uid('k'), title: 'قالب خطاب التكليف الثنائي اللغة', owner: 'شريك أسواق المال', source: 'مكتبة القوالب', review: D(-5) },
      { id: uid('k'), title: 'حساب المهل النظامية وأيام العمل', owner: 'السكرتير التنفيذي', source: 'الأنظمة المنشورة رسميًا', review: D(70) }
    ],
    rules: {}, fired: {}, notifs: [], audit: [], undo: null, ai: { log: [], proposals: [] }
  };
}
function load() {
  try { const raw = localStorage.getItem(KEY); if (raw) { const o = JSON.parse(raw); if (o && o.v === 1) { o.doa.forEach(x => { if (x.max === null) x.max = Infinity; }); if (!o.ai) o.ai = { log: [], proposals: [] }; return o; } } } catch (e) { }
  return seed();
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(S, (k, v) => v === Infinity ? null : v)); } catch (e) { } }
function snap() { S.undo = JSON.stringify(Object.assign({}, S, { undo: null }), (k, v) => v === Infinity ? null : v); }
function undo() {
  if (!S.undo) return toast('لا يوجد إجراء للتراجع عنه');
  const o = JSON.parse(S.undo); o.doa.forEach(x => { if (x.max === null) x.max = Infinity; }); o.undo = null;
  S = o; log('تراجع عن آخر إجراء', '—'); save(); render(); toast('تم التراجع');
}
function log(action, ref, ok = true, note = '') { S.audit.unshift({ at: nowStamp(), who: ROLES[S.role].n, action, ref, ok, note }); if (S.audit.length > 400) S.audit.length = 400; }
function notify(text, lvl = 'a', to = '', ref = '') { S.notifs.unshift({ id: uid('n'), at: nowStamp(), text, lvl, to, ref, read: false }); if (S.notifs.length > 200) S.notifs.length = 200; pushOut(text, lvl); }
function deny(what) { log(what, '—', false, 'رفض بسبب الصلاحية'); save(); toast('غير مسموح لدور «' + ROLES[S.role].n + '»: ' + what); return false; }
function guard(p, what) { return can(p) ? true : deny(what); }

/* ========== حسابات مشتركة ========== */
const sysDeadlines = () => S.matters.filter(m => m.status === 'مفتوحة').flatMap(m => m.deadlines.filter(d => !d.done).map(d => ({ ...d, m })));
const allDeadlines = () => M().filter(m => m.status === 'مفتوحة').flatMap(m => m.deadlines.filter(d => !d.done).map(d => ({ ...d, m })));
const dlClass = s => { const n = daysLeft(s); return n < 0 ? 'r' : n <= 2 ? 'r' : n <= 7 ? 'a' : 'g'; };
const dlLabel = s => { const n = daysLeft(s); return n < 0 ? 'متأخر' : n <= 2 ? 'خلال 48 ساعة' : n <= 7 ? 'خلال 7 أيام' : 'لاحق'; };
function risk(m) {
  if (m.status !== 'مفتوحة') return 0;
  let r = 0; const open = m.deadlines.filter(d => !d.done);
  open.forEach(d => { const n = daysLeft(d.date); r += n < 0 ? 40 : n <= 2 ? 25 : n <= 7 ? 10 : 2; });
  r += m.value >= 5e6 ? 20 : m.value >= 1e6 ? 12 : m.value >= 3e5 ? 6 : 2;
  if (m.conf === 'سري للغاية') r += 5;
  return Math.min(100, r);
}
const riskTag = r => r >= 50 ? '<span class="tag t-r">مرتفع ' + r + '</span>' : r >= 25 ? '<span class="tag t-a">متوسط ' + r + '</span>' : '<span class="tag t-g">منخفض ' + r + '</span>';
const intakeDue = i => addBD(i.received, 1);
const intakeLate = i => !i.replied && daysLeft(intakeDue(i)) < 0;
const dsrDue = d => addDays(d.received, 30);
const approver = a => { const tier = S.doa.find(x => a.amount <= x.max) || S.doa[S.doa.length - 1]; return tier; };
const myApprovals = () => S.approvals.filter(a => a.status === 'معلق' && canApprove(a, true));
function canApprove(a, silent) {
  if (can('approveAny')) return true;
  if (!can('approve')) return false;
  return approver(a).role === 'partner';
}
const overdueTasks = () => S.tasks.filter(t => t.col !== 3 && t.due && daysLeft(t.due) < 0);
const findMatter = id => S.matters.find(m => m.id === id);
