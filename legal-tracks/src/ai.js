/* ========== طبقة الذكاء الاصطناعي المحكوم ==========
   - يستدعي Claude فعليًا عبر قدرة sample حين تتاح، وإلا يعمل محرك محلي حتمي (المنصة لا تتعطل).
   - حجب البيانات الشخصية قبل الإرسال، وإعادة إدراجها محليًا بعد الرد.
   - بوابة تصنيف: «سري للغاية» لا يُرسل إلا بقرار الرئيس التنفيذي.
   - كل مخرج يمر بمراجعة بشرية (اعتماد/تعديل/رفض) ويُسجل، وكل دليل نصي يُتحقق من وجوده حرفيًا في المصدر. */
const AI = { s: null, lim: null, dict: null, tts: null, dl: null, ready: false };
function aiEngine() { return AI.s ? 'Claude' : 'المحرك المحلي'; }
function aiChip() { const el = $('#aiChip'); if (el) { el.textContent = AI.s ? 'الذكاء الاصطناعي متصل' : AI.ready ? 'المحرك المحلي' : 'جارٍ الاتصال…'; el.className = 'aichip ' + (AI.s ? 'on' : ''); } }
(async () => {
  const c = window.claude;
  if (c && typeof c.use === 'function') {
    const get = n => c.use(n).catch(() => null);
    const [s, d, t, dl] = await Promise.all([get('sample'), get('dictation'), get('tts'), get('downloads')]);
    AI.s = s; AI.dict = d; AI.tts = t; AI.dl = dl;
    if (s && s.limits) { try { AI.lim = await s.limits(); } catch (e) { } }
  }
  AI.ready = true; aiChip(); if (cur === 'ai' && !$('#ov').classList.contains('on') && !document.activeElement.matches('textarea,input')) render();
})();

/* حجب البيانات الشخصية (نظام حماية البيانات الشخصية: تقليل البيانات) */
const PII = [
  ['آيبان', /\bSA\d{2}(?:[ ]?\d{4}){5}\b/gi],
  ['بريد', /[\w.+-]+@[\w-]+\.[\w.]+/g],
  ['جوال', /(?:\+?966|0)5\d{8}\b/g],
  ['سجل', /\b(?:70|40|10|20)\d{8}\b/g],
  ['هوية', /\b[12]\d{9}\b/g]
];
function redact(text) {
  const map = {}; let n = 0; let out = String(text || '');
  PII.forEach(([lab, re]) => { out = out.replace(re, m => { const k = Object.keys(map).find(x => map[x] === m) || `[${lab}-${++n}]`; map[k] = m; return k; }); });
  return { text: out, map, n: Object.keys(map).length };
}
function unredact(s, map) { let o = String(s ?? ''); Object.entries(map || {}).forEach(([k, v]) => { o = o.split(k).join(v); }); return o; }
const unredactDeep = (v, map) => typeof v === 'string' ? unredact(v, map) : Array.isArray(v) ? v.map(x => unredactDeep(x, map)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, unredactDeep(x, map)])) : v;
const evid = (src, q) => { if (!q) return ''; const ok = norm(src).includes(norm(q).slice(0, 80)); return ok ? '<span class="tag t-g">دليل مطابق للنص</span>' : '<span class="tag t-r">لم يُعثر على الدليل حرفيًا — يحتاج تحقق</span>'; };

const AI_TOOLS = {
  contract: { n: 'محلل العقود بالدليل', d: 'استخراج الأطراف والمبالغ والمواعيد والالتزامات والمخاطر والبنود الغائبة، وكل نتيجة مقرونة بنصها ومتحقق منها حرفيًا.' },
  triage: { n: 'فرز طلبات الخدمة', d: 'تحويل رسالة واتساب أو بريد حرّة إلى طلب منظم: العميل، والطرف المقابل، والمسار، والإلحاح، والمستندات الناقصة، ورد أولي.' },
  draft: { n: 'الصائغ القانوني', d: 'صياغة مراسلات ومذكرات وملخصات تنفيذية بالعربية والإنجليزية من سياق المسألة، تُسجل صادرًا ولا تُرسل قبل الاعتماد.' },
  minutes: { n: 'المحضر الذكي', d: 'من ملاحظات أو إملاء صوتي إلى محضر منظم بقرارات وإجراءات تتحول إلى مهام بمسؤوليها ومواعيدها.' },
  research: { n: 'الباحث النظامي', d: 'إجابة بمصادرها الرسمية عبر البحث في الويب، مع إلزام التحقق من النص الرسمي قبل الاعتماد.' },
  grid: { n: 'المراجعة الجدولية للعقود', d: 'مراجعة عدة عقود دفعة واحدة في جدول: بند لكل عمود وعقد لكل صف، وكل خلية بدليلها النصي.' },
  translate: { n: 'المترجم القانوني', d: 'ترجمة عربية–إنجليزية تلتزم بمسرد المصطلحات المعتمد في الشركة.' },
  brief: { n: 'الإحاطة التنفيذية الذكية', d: 'قراءة تحليلية لحالة الشركة اليوم مع أولويات وقرارات مقترحة، تُقرأ أو تُسمع.' },
  agent: { n: 'المشغّل الذكي', d: 'أمر بلغة طبيعية يتحول إلى خطة إجراءات داخلية محققة الصلاحيات، تُنفذ بعد موافقتك بلقطة تراجع واحدة، أو خطة يوم ذاتية من بيانات المنصة.' },
  predict: { n: 'الإنذار المبكر', d: 'احتمال تعثر كل موعد قادم بنموذج تفسيري بأوزان معلنة، مع إجراءات وقائية بضغطة.' },
  evals: { n: 'تقييم الجودة', d: 'مجموعات ذهبية تقيس دقة الذكاء وصحة أدلته وحجب البيانات وحواجز المشغّل قبل اعتماد أي تغيير.' },
  copilot: { n: 'مساعد محور', d: 'محادثة تستعلم بيانات المنصة مباشرة عبر أدوات، وتقترح مهامًا تنتظر تأكيدك.' }
};

async function aiCall(tool, { prompt, json, tier, stream, web, tools, messages, dataClass, fallback, src, evalRun }) {
  if (dataClass === 'سري للغاية' && S.role !== 'ceo') { deny(`إرسال بيانات «سري للغاية» إلى الذكاء الاصطناعي (${AI_TOOLS[tool].n})`); throw { code: 'blocked' }; }
  const r = redact(prompt || ''); const id = uid('ai');
  const rec = { id, at: nowStamp(), tool, engine: aiEngine(), red: r.n, cls: dataClass || 'سري', status: evalRun ? 'تقييم آلي' : 'بانتظار المراجعة', mins: 0, who: ROLES[S.role].n };
  S.ai.log.unshift(rec); if (S.ai.log.length > 300) S.ai.log.length = 300;
  log('استدعاء ذكاء اصطناعي: ' + AI_TOOLS[tool].n, id, true, `${rec.engine}${r.n ? ' · حُجب ' + r.n + ' عنصر' : ''}`);
  save();
  let out, sources = [];
  try {
    if (AI.s) {
      const opts = { modelTier: tier || 'default' };
      if (stream) opts.onText = ({ text }) => stream(unredact(text, r.map));
      if (tools) opts.tools = tools;
      if (web && AI.lim && AI.lim.webSearch) opts.webSearch = true;
      const input = messages || r.text;
      if (json) out = unredactDeep(await AI.s.json(input, opts), r.map);
      else { const res = await AI.s(input, opts); out = unredact(res.text, r.map); sources = res.sources || []; }
    } else {
      rec.engine = 'المحرك المحلي';
      out = await fallback(prompt);
      if (stream && typeof out === 'string') stream(out);
    }
  } catch (e) {
    if (e && e.code === 'blocked') throw e;
    rec.status = 'فشل'; save();
    const msg = e && e.code === 'rate_limited' ? 'تجاوزت حد الاستخدام مؤقتًا، أعد المحاولة بعد قليل' : e && e.code === 'not_granted' ? 'لم يُمنح الإذن للذكاء الاصطناعي — يعمل المحرك المحلي' : 'تعذر الاستدعاء: ' + (e && e.message || 'خطأ غير معروف');
    if (e && e.code === 'not_granted') AI.s = null;
    toast(msg);
    if (fallback) { rec.engine = 'المحرك المحلي'; rec.status = evalRun ? 'تقييم آلي' : 'بانتظار المراجعة'; out = await fallback(prompt); if (stream && typeof out === 'string') stream(out); } else throw e;
  }
  save();
  return { out, id, red: r.n, engine: rec.engine, sources, src };
}
function reviewBar(id) {
  return `<div class="rev noprint" data-rev="${id}"><span class="mut">المراجعة البشرية إلزامية:</span><button type="button" class="sm" data-rv="اعتُمد">اعتماد</button><button type="button" class="sm" data-rv="عُدّل">اعتماد بعد تعديل</button><button type="button" class="sm d" data-rv="رُفض">رفض</button><label class="mut" style="display:flex;gap:6px;align-items:center;font-size:13px">الوقت الموفّر (دقيقة)<input type="number" min="0" max="600" style="width:90px;min-height:36px;padding:4px 8px" data-rvm></label></div>`;
}
function review(id, decision, mins) {
  const r = S.ai.log.find(x => x.id === id); if (!r) return;
  if (r.status !== 'بانتظار المراجعة' && r.status !== 'فشل') return toast('سبق تسجيل المراجعة: ' + r.status);
  if (decision === 'رُفض') return askReason('سبب رفض مخرج الذكاء الاصطناعي', why => { snap(); r.status = decision; r.why = why; r.mins = 0; log('مراجعة مخرج ذكاء اصطناعي: رفض', id, true, why); commit('سُجل الرفض وسببه'); });
  snap(); r.status = decision; r.mins = Math.max(0, +mins || 0); log('مراجعة مخرج ذكاء اصطناعي: ' + decision, id, true, r.mins ? r.mins + ' دقيقة موفرة (تقدير المراجع)' : ''); save(); renderNav();
  $$(`[data-rev="${id}"]`).forEach(b => b.innerHTML = `<span class="tag t-g">${decision} — ${esc(ROLES[S.role].n)}${r.mins ? ' · ' + r.mins + ' دقيقة' : ''}</span>`);
  toast('سُجلت المراجعة');
}
const aiStats = () => { const L = S.ai.log; const rev = L.filter(x => ['اعتُمد', 'عُدّل', 'رُفض'].includes(x.status)); return { n: L.length, claude: L.filter(x => x.engine === 'Claude').length, pend: L.filter(x => x.status === 'بانتظار المراجعة').length, acc: rev.length ? Math.round(100 * rev.filter(x => x.status !== 'رُفض').length / rev.length) : 0, rev: rev.length, mins: L.reduce((s, x) => s + (x.mins || 0), 0), red: L.reduce((s, x) => s + (x.red || 0), 0), blocked: S.audit.filter(a => !a.ok && a.action.includes('الذكاء')).length }; };

/* ========== المحركات المحلية (احتياطية، حتمية، قابلة للتتبع) ========== */
const CLAUSES = [['النظام الواجب التطبيق', /النظام الواجب التطبيق|القانون الواجب|يخضع هذا العقد|governing law/i], ['تسوية النزاعات', /تسوية النزاع|التحكيم|المحكمة المختصة|arbitration/i], ['السرية', /السرية|سرية المعلومات|confidential/i], ['حماية البيانات الشخصية', /البيانات الشخصية|حماية البيانات|data protection/i], ['القوة القاهرة', /القوة القاهرة|force majeure/i], ['الإنهاء', /إنهاء|فسخ|termination/i], ['حدود المسؤولية', /حدود المسؤولية|سقف المسؤولية|limitation of liability/i]];
function localContract(t) {
  const lines = t.split(/\n+/).map(x => x.trim()).filter(Boolean);
  const find = re => lines.filter(l => re.test(l));
  const amounts = []; lines.forEach(l => { (l.match(/[\d٠-٩][\d٠-٩,،.]*\s*(?:ريال|ر\.س|SAR)/g) || []).forEach(v => amounts.push({ value: v, currency: 'ر.س', context: l.slice(0, 70), quote: l })); });
  const dates = []; lines.forEach(l => { (l.match(/\d{4}-\d{2}-\d{2}/g) || []).forEach(v => dates.push({ date: v, meaning: l.replace(v, '').slice(0, 60), quote: l })); });
  const parties = find(/الطرف (الأول|الثاني)/).map(l => ({ name: l.split(/[:：]/)[1]?.split('،')[0]?.trim() || l, role: l.includes('الأول') ? 'الطرف الأول' : 'الطرف الثاني' }));
  const risks = [];
  find(/غرامة|جزاء|penalt/i).forEach(l => risks.push({ level: 'متوسط', issue: 'شرط جزائي يحتاج مراجعة سقفه', recommendation: 'تحديد سقف للغرامات لا يتجاوز نسبة من قيمة العقد', quote: l }));
  find(/تجديد تلقائي|يتجدد تلقائيًا/).forEach(l => risks.push({ level: 'متوسط', issue: 'تجديد تلقائي دون إشعار', recommendation: 'إضافة مهلة إشعار بعدم التجديد وتذكير آلي', quote: l }));
  find(/منفردة|دون إبداء|بدون سبب/).forEach(l => risks.push({ level: 'مرتفع', issue: 'حق إنهاء منفرد غير متوازن', recommendation: 'جعل حق الإنهاء متقابلًا ومشروطًا بإشعار', quote: l }));
  const missing = CLAUSES.filter(([, re]) => !re.test(t)).map(([c]) => ({ clause: c, why: 'لم يُرصد نص صريح لهذا البند' }));
  const obligations = find(/يلتزم|تلتزم/).map(l => ({ party: l.includes('الطرف الأول') ? 'الطرف الأول' : l.includes('الطرف الثاني') ? 'الطرف الثاني' : '—', text: l.slice(0, 120), quote: l }));
  return { summary: `استخراج حتمي محلي: ${parties.length} طرف، ${amounts.length} مبلغ، ${dates.length} تاريخ، ${risks.length} ملاحظة مخاطر، ${missing.length} بند غائب.`, parties, amounts, dates, obligations, risks, missing, score: Math.min(100, risks.length * 15 + missing.length * 10) };
}
const TRACK_KW = { lit: /دعوى|نزاع|محكمة|جلسة|مطالبة|استئناف|تركة/, emp: /عمال|موظف|فصل|سعودة|نطاقات|مكافأة نهاية/, con: /عقد|اتفاقية|توريد|تفاوض/, cap: /صندوق|طرح|اكتتاب|استحواذ|اندماج|هيئة السوق/, gov: /حوكمة|لائحة|مجلس الإدارة|صلاحيات|سياسة/, leg: /نظام|تشريع|لائحة تنفيذية|مسودة نظام/, nat: /تخصيص|شراكة بين القطاعين|مشروع وطني|حكومي/, pm: /مشروع|أطراف متعددة|برنامج امتثال/ };
function localTriage(t) {
  const track = (Object.entries(TRACK_KW).find(([, re]) => re.test(t)) || ['lit'])[0];
  const client = (t.match(/(?:شركة|مؤسسة|مجموعة)\s+[^\s،.]+(?:\s+[^\s،.]+)?/) || [''])[0];
  const opp = (t.match(/(?:ضد|مع|من قبل)\s+((?:شركة|مؤسسة|مجموعة)\s+[^\s،.]+(?:\s+[^\s،.]+)?)/) || [, ''])[1];
  const urgent = /عاجل|غدًا|غدا|جلسة|مهلة|خلال يومين|اليوم/.test(t);
  return { client: client || 'غير محدد', client_type: /فرد|شخصي/.test(t) ? 'فرد' : 'شركة', opposing: opp || '', track_id: track, urgency: urgent ? 'عاجل' : 'عادي', summary: t.slice(0, 140), missing_docs: ['السجل التجاري أو الهوية', 'هوية المفوض بالتوقيع', 'المستندات المؤيدة للطلب'], suggested_reply: fillTpl(TPL.reply.ar, { client: client || 'العميل الكريم', matter: trk(track).n }) };
}
function localMinutes(t) {
  const L = t.split(/\n+/).map(x => x.trim()).filter(Boolean);
  const decisions = L.filter(l => /قرر|اتفق|اعتماد|الموافقة على/.test(l));
  const actions = L.filter(l => /@|يتولى|سيقوم|على .* إعداد|مطلوب/.test(l)).map(l => ({ title: cleanTitle(l).slice(0, 90), owner: parseOwner(l) || 'السكرتير التنفيذي', due: parseDue(l) || addBD(today(), 3) }));
  return { summary: `محضر مستخرج محليًا من ${L.length} سطرًا.`, decisions, actions, risks: L.filter(l => /خطر|تأخر|مهلة|عاجل/.test(l)) };
}
function localDraft(p) { return p.localText || 'مسودة محلية: يُرجى إكمال النص. (الذكاء الاصطناعي غير متصل في هذا العرض)'; }
const GLOSS = [['التحكيم', 'Arbitration'], ['الطرف الأول', 'First Party'], ['الطرف الثاني', 'Second Party'], ['القوة القاهرة', 'Force Majeure'], ['النظام الواجب التطبيق', 'Governing Law'], ['خطاب التكليف', 'Engagement Letter'], ['تعارض المصالح', 'Conflict of Interest'], ['حماية البيانات الشخصية', 'Personal Data Protection'], ['الشرط الجزائي', 'Penalty Clause'], ['مصفوفة الصلاحيات', 'Delegation of Authority Matrix'], ['العناية الواجبة', 'Due Diligence'], ['الهيئة السعودية للمحامين', 'Saudi Bar Association']];
function localTranslate(t, dir) { let o = t; GLOSS.forEach(([a, e]) => { o = dir === 'ar-en' ? o.split(a).join(e) : o.split(e).join(a); }); return o + '\n\n— محرك محلي: طُبّق المسرد فقط، والترجمة الكاملة تتطلب اتصال الذكاء الاصطناعي.'; }

/* ========== بيانات افتراضية للتجربة ========== */
const SAMPLE_CONTRACT = `عقد توريد وخدمات صيانة
أُبرم هذا العقد بتاريخ 2026-12-01 بين:
الطرف الأول: شركة طاقة الشرق، سجل تجاري 2050123456، ويمثلها المدير التنفيذي.
الطرف الثاني: شركة المعدات الدولية المحدودة، بريد التواصل procurement@intl-equip.example.
البند الثالث: قيمة العقد 4,850,000 ريال شاملة ضريبة القيمة المضافة، تُدفع على أربع دفعات.
البند الرابع: مدة العقد سنتان تبدأ من 2027-01-01 ويتجدد تلقائيًا لمدة مماثلة ما لم يُخطر أحد الطرفين الآخر.
البند الخامس: يلتزم الطرف الثاني بتوريد المعدات خلال 45 يومًا من تاريخ أمر الشراء.
البند السادس: في حال التأخير يدفع الطرف الثاني غرامة قدرها 0.5% من قيمة الدفعة عن كل يوم تأخير دون حد أقصى.
البند السابع: يحق للطرف الأول إنهاء العقد بإرادته المنفردة دون إبداء أسباب بإشعار مدته 15 يومًا.
البند الثامن: يلتزم الطرفان بالمحافظة على سرية المعلومات المتبادلة.
البند التاسع: يتولى الطرف الثاني معالجة بيانات موظفي الطرف الأول لأغراض الدخول إلى المواقع، وللتواصل: 0551234567.
البند العاشر: تُحال النزاعات إلى التحكيم في الرياض.`;
const SAMPLE_MSG = `السلام عليكم، معكم شركة الريادة اللوجستية. لدينا نزاع عاجل مع شركة النقل السريع بخصوص مستحقات عقد نقل بقيمة 2.3 مليون ريال، والجلسة الأولى بعد أسبوعين في المحكمة التجارية بالدمام. نحتاج تمثيلًا قانونيًا ومراجعة العقد. للتواصل: 0559876543`;
const SAMPLE_NOTES = `اجتماع الشركاء — مراجعة الأسبوع
ناقشنا وضع نزاع الاستحواذ والجلسة بعد يومين.
اتفق الشركاء على تعزيز فريق التقاضي بمستشار إضافي.
قرر الرئيس التنفيذي اعتماد إطار استخدام الذكاء الاصطناعي في الشركة للتجربة على مكتب الظهران.
على المحامي الأول إعداد مذكرة الرد @محامٍ أول غدًا
يتولى شريك الحوكمة مراجعة مسودة لائحة الذكاء الاصطناعي @شريك الحوكمة بعد 5 أيام
مطلوب تحديث سجل المخاطر @مسؤول الامتثال بعد 3 أيام
خطر: تأخر ملاحظات العميل على اتفاقية التوريد قد يؤخر جولة التفاوض.`;

/* ========== واجهة مختبر الذكاء الاصطناعي ========== */
const AI_TABS = [['hub', 'المركز'], ['agent', 'المشغّل الذكي'], ['predict', 'الإنذار المبكر'], ['contract', 'محلل العقود'], ['grid', 'المراجعة الجدولية'], ['triage', 'فرز الطلبات'], ['draft', 'الصائغ'], ['minutes', 'المحضر الذكي'], ['research', 'الباحث النظامي'], ['translate', 'المترجم'], ['brief', 'الإحاطة الذكية'], ['gov', 'حوكمة الذكاء'], ['evals', 'تقييم الجودة'], ['map', 'خريطة الأتمتة']];
function vAI() {
  const t = sub.ai?.t || 'hub'; const st = aiStats();
  const head = `<div class="hd"><div><h1>مختبر الذكاء الاصطناعي المحكوم</h1><p class="mut">ذكاء اصطناعي يعمل داخل سير العمل لا بجواره: كل مخرج مقرون بدليله، ويمر بمراجعة بشرية، ويُسجل. البيانات الشخصية تُحجب قبل الإرسال، و«السري للغاية» لا يُرسل إلا بقرار الرئيس التنفيذي.</p></div>
  <div class="row"><span id="aiChip" class="aichip ${AI.s ? 'on' : ''}">${AI.s ? 'الذكاء الاصطناعي متصل' : AI.ready ? 'المحرك المحلي' : 'جارٍ الاتصال…'}</span><button type="button" class="y" data-act="copilot">اسأل محور</button></div></div>
  <div class="tabs scroll" style="flex-wrap:nowrap">${AI_TABS.map(([k, n]) => `<button type="button" style="flex:none" class="${t === k ? 'on' : ''}" data-sub="ai" data-k="t" data-v="${k}">${n}</button>`).join('')}</div>`;
  const fn = { hub: aiHub, agent: aiAgentV, predict: aiPredictV, evals: aiEvalsV, grid: aiGridV, contract: aiContractV, triage: aiTriageV, draft: aiDraftV, minutes: aiMinutesV, research: aiResearchV, translate: aiTransV, brief: aiBriefV, gov: aiGovV, map: aiMapV }[t] || aiHub;
  return head + fn(st);
}
function aiHub(st) {
  return `<section class="hero"><div class="big"><div class="n num">${Object.keys(AI_TOOLS).length}</div><h2>أدوات ذكاء اصطناعي تعمل الآن على بيانات المنصة</h2><p>${AI.s ? 'متصلة بـ Claude فعليًا من داخل الصفحة، مع بحث في الويب للمصادر الرسمية حين يتاح.' : 'تعمل الآن بالمحرك المحلي الحتمي؛ وعند فتحها في Claude تتصل بالذكاء الاصطناعي تلقائيًا.'}</p>
  <div class="row" style="margin-top:14px"><button type="button" class="y" data-sub="ai" data-k="t" data-v="contract">جرّب تحليل عقد</button><button type="button" class="ghost" data-act="copilot">اسأل محور</button></div></div>
  <div class="brief"><h3>مؤشرات الاستخدام المحكوم</h3><div class="grid" style="grid-template-columns:1fr 1fr;gap:12px;margin-top:10px">${[[st.n, 'استدعاء مسجل'], [st.pend, 'بانتظار المراجعة'], [st.rev ? st.acc + '%' : '—', 'نسبة القبول بعد المراجعة'], [st.mins, 'دقيقة موفرة (تقدير المراجعين)'], [st.red, 'عنصر بيانات شخصية حُجب'], [st.blocked, 'محاولة محجوبة بالتصنيف']].map(([v, l]) => `<div><b class="num" style="font-size:28px;display:block">${v}</b><small class="mut">${l}</small></div>`).join('')}</div>
  <p class="mut" style="font-size:13px;margin-top:10px">الأرقام من سجل الاستخدام الفعلي في هذا المتصفح، لا تقديرات مسبقة.</p></div></section>
  <div class="grid g3">${Object.entries(AI_TOOLS).map(([k, x]) => `<button type="button" class="k tool" ${k === 'copilot' ? 'data-act="copilot"' : `data-sub="ai" data-k="t" data-v="${k}"`}><b style="font-size:18px">${x.n}</b><span>${x.d}</span></button>`).join('')}</div>
  <div class="card" style="margin-top:16px"><h3>كيف يعمل الذكاء هنا</h3><div class="flow">${['المدخل', 'حجب البيانات الشخصية محليًا', 'بوابة التصنيف والصلاحية', 'Claude أو المحرك المحلي', 'التحقق من الدليل حرفيًا', 'مراجعة بشرية إلزامية', 'سجل تدقيق وقياس'].map(s => `<span>${s}</span>`).join('')}</div></div>`;
}
const aiOut = (id, inner) => `<div class="card aiout" id="${id}">${inner}</div>`;
const engTag = r => `<span class="tag ${r.engine === 'Claude' ? 't-g' : 't-b'}">${r.engine}</span>${r.red ? ` <span class="tag">حُجب ${r.red} عنصر شخصي ثم أُعيد محليًا</span>` : ''}`;
const busy = (b, on, label) => { if (!b) return; b.disabled = on; if (on) { b.dataset.l = b.textContent; b.textContent = label || 'جارٍ التحليل…'; } else if (b.dataset.l) b.textContent = b.dataset.l; };

/* محلل العقود */
function aiContractV() {
  return `<div class="grid g2"><div class="card"><h3>نص العقد</h3><textarea id="ctText" style="min-height:330px">${esc(sub.ai?.ct ?? SAMPLE_CONTRACT)}</textarea>
  <div class="fm" style="margin-top:10px"><label>ربط بمسألة<select id="ctM">${matterOpts('M-2026-107')}</select></label><label>تصنيف البيانات<select id="ctC">${opt(['سري', 'سري للغاية', 'داخلي'])}</select></label></div>
  <div class="row" style="margin-top:10px"><button type="button" class="p" id="ctGo">تحليل العقد</button><label class="mut" style="display:flex;gap:6px;align-items:center">أو ارفع ملفًا نصيًا<input type="file" id="ctFile" accept=".txt,.md" style="width:auto;min-height:0"></label></div>
  <p class="mut" style="font-size:13px">العقد افتراضي ويتضمن عمدًا بيانات شخصية لإظهار الحجب قبل الإرسال.</p></div>
  <div id="ctOut">${aiOut('ctBox', '<div class="empty">النتيجة تظهر هنا مع الدليل النصي لكل بند</div>')}</div></div>`;
}
after.ai = () => {
  const t = sub.ai?.t || 'hub';
  if (t === 'contract') {
    $('#ctText').oninput = e => { sub.ai.ct = e.target.value; };
    $('#ctFile').onchange = e => { const f = e.target.files[0]; if (f) f.text().then(x => { $('#ctText').value = x; sub.ai.ct = x; }); };
    $('#ctGo').onclick = async e => {
      const b = e.currentTarget, src = $('#ctText').value, mid = $('#ctM').value; if (src.trim().length < 40) return toast('أدخل نص العقد');
      busy(b, true);
      try {
        const r = await aiCall('contract', { json: true, tier: 'complex', dataClass: $('#ctC').value, prompt: `أنت محامٍ سعودي أول يراجع عقدًا لصالح العميل. حلل العقد التالي وأعد JSON فقط بالمفاتيح:
{"summary":"خلاصة من سطرين","parties":[{"name":"","role":""}],"amounts":[{"value":"","currency":"","context":"","quote":""}],"dates":[{"date":"YYYY-MM-DD إن أمكن","meaning":"","quote":""}],"obligations":[{"party":"","text":"","quote":""}],"risks":[{"level":"مرتفع|متوسط|منخفض","issue":"","recommendation":"","quote":""}],"missing":[{"clause":"","why":""}],"score":0}
قواعد صارمة: كل quote نص حرفي منسوخ من العقد دون تعديل. لا تخترع معلومة غير موجودة. افحص غياب: النظام الواجب التطبيق، حماية البيانات الشخصية وفق النظام السعودي، حدود المسؤولية، القوة القاهرة. score من 0 إلى 100 لدرجة المخاطر. العموم باللغة العربية.
العقد:
"""${src}"""`, fallback: () => localContract(src), src });
        const o = r.out || {}; const A = k => Array.isArray(o[k]) ? o[k] : [];
        const dl = A('dates').filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d.date || ''));
        $('#ctBox').innerHTML = `<h3>نتيجة التحليل ${engTag(r)}</h3><p>${esc(o.summary)}</p>
        <div class="bar" style="margin:8px 0"><span>درجة المخاطر</span><span class="tr"><i class="y" style="width:${Math.min(100, +o.score || 0)}%"></i></span><b class="num">${+o.score || 0}</b></div>
        ${A('risks').length ? `<h4>المخاطر</h4>${A('risks').map(x => `<div class="li"><span class="dot ${x.level === 'مرتفع' ? 'r' : x.level === 'متوسط' ? 'a' : 'g'}"></span><div class="grow"><b>${esc(x.issue)}</b> <span class="tag">${esc(x.level)}</span><br><small>التوصية: ${esc(x.recommendation)}</small><blockquote>${esc(x.quote)}</blockquote>${evid(src, x.quote)}</div></div>`).join('')}` : ''}
        ${A('missing').length ? `<h4>بنود غائبة</h4><div class="row">${A('missing').map(x => `<span class="tag t-a" title="${esc(x.why)}">${esc(x.clause)}</span>`).join('')}</div>` : ''}
        <h4>الأطراف والمبالغ والمواعيد</h4><div class="scroll"><table class="stack"><thead><tr><th>النوع</th><th>القيمة</th><th>الدليل</th></tr></thead><tbody>
        ${A('parties').map(x => `<tr><td>طرف</td><td>${esc(x.name)} <small>${esc(x.role)}</small></td><td>—</td></tr>`).join('')}
        ${A('amounts').map(x => `<tr><td>مبلغ</td><td class="num">${esc(x.value)} ${esc(x.currency || '')}</td><td>${evid(src, x.quote)}</td></tr>`).join('')}
        ${A('dates').map(x => `<tr><td>تاريخ</td><td>${esc(x.date)} <small>${esc(x.meaning)}</small></td><td>${evid(src, x.quote)}</td></tr>`).join('')}
        ${A('obligations').map(x => `<tr><td>التزام</td><td>${esc(x.party)}: ${esc(x.text)}</td><td>${evid(src, x.quote)}</td></tr>`).join('')}</tbody></table></div>
        <div class="row" style="margin-top:10px">${mid && dl.length ? `<button type="button" class="p" id="ctDl">إضافة ${dl.length} تاريخ كمواعيد في ${esc(mid)}</button>` : ''}<button type="button" id="ctCopy">نسخ التقرير</button></div>${reviewBar(r.id)}`;
        const d2 = $('#ctDl'); if (d2) d2.onclick = () => { const m = findMatter(mid); snap(); dl.forEach(d => m.deadlines.push({ id: uid('d'), t: (d.meaning || 'موعد تعاقدي').slice(0, 60), date: d.date, done: false })); log('إنشاء مواعيد من تحليل عقد', mid, true, dl.length + ' موعد'); save(); renderNav(); d2.disabled = true; d2.textContent = 'أُضيفت المواعيد'; toast('أُضيفت المواعيد إلى ' + mid); };
        $('#ctCopy').onclick = () => copyText([o.summary, '', ...A('risks').map(x => `• [${x.level}] ${x.issue} — ${x.recommendation}\n  «${x.quote}»`), '', 'بنود غائبة: ' + A('missing').map(x => x.clause).join('، ')].join('\n'));
      } catch (er) { } finally { busy(b, false); }
    };
  }
  if (t === 'triage') {
    $('#trGo').onclick = async e => {
      const b = e.currentTarget, msg = $('#trText').value; if (msg.trim().length < 15) return toast('ألصق نص الرسالة'); busy(b, true);
      try {
        const r = await aiCall('triage', { json: true, prompt: `أنت منسق استقبال في شركة محاماة سعودية لها هذه المسارات: ${TRACKS.map(t => t.id + '=' + t.n).join('؛ ')}. حوّل الرسالة التالية إلى JSON فقط:
{"client":"","client_type":"شركة|فرد|جهة حكومية|غير ربحي|شركة دولية","opposing":"","track_id":"أحد المعرفات أعلاه","urgency":"عاجل|عادي","summary":"","missing_docs":[""],"suggested_reply":"رد أولي مهذب بالعربية لا يقدم رأيًا قانونيًا ولا يعد بقبول قبل فحص تعارض المصالح"}
الرسالة: """${msg}"""`, fallback: () => localTriage(msg) });
        const o = r.out || {}; const tr = TRACKS.some(x => x.id === o.track_id) ? o.track_id : 'lit';
        $('#trBox').innerHTML = `<h3>نتيجة الفرز ${engTag(r)}</h3><div class="fm"><label>العميل<input id="trC" value="${esc(o.client)}"></label><label>النوع<input id="trT" value="${esc(o.client_type)}"></label><label>الطرف المقابل<input id="trO" value="${esc(o.opposing)}"></label><label>المسار<select id="trK">${trackOpts(tr)}</select></label></div>
        <p style="margin-top:10px"><span class="tag ${o.urgency === 'عاجل' ? 't-r' : 't-g'}">${esc(o.urgency)}</span> ${esc(o.summary)}</p>
        <h4>مستندات مطلوبة</h4><ul>${(o.missing_docs || []).map(x => `<li>${esc(x)}</li>`).join('')}</ul><h4>رد أولي مقترح</h4><div class="doc" id="trR"></div>
        <div class="row" style="margin-top:10px"><button type="button" class="p" id="trMk">إنشاء طلب خدمة وفحص التعارض</button><button type="button" id="trCp">نسخ الرد</button></div>${reviewBar(r.id)}`;
        $('#trR').textContent = o.suggested_reply || '';
        $('#trCp').onclick = () => copyText(o.suggested_reply || '');
        $('#trMk').onclick = () => {
          if (!guard('intake', 'تسجيل طلب خدمة')) return; snap(); S.seq.in++;
          const i = { id: 'IN-' + String(S.seq.in).padStart(4, '0'), received: today(), client: $('#trC').value, ctype: $('#trT').value, opp: $('#trO').value, track: $('#trK').value, office: /الدمام|الخبر|الظهران|الشرقية/.test(msg) ? 'الظهران' : 'الرياض', subject: (o.summary || '').slice(0, 90), channel: 'فرز ذكي', stage: 0, conflict: null, kyc: {}, fee: 0, owner: 'السكرتير التنفيذي', replied: false, urgent: o.urgency === 'عاجل' };
          S.intake.unshift(i); const hits = conflictScan(i); if (hits.length) notify(`تعارض محتمل في ${i.id}: ${hits[0]}`, 'r', 'مسؤول الامتثال', i.id);
          log('تسجيل طلب خدمة من الفرز الذكي', i.id); save(); go('intake', { f: 'open' }); toast(`أُنشئ ${i.id}${hits.length ? ' — تنبيه تعارض محتمل' : ''} · المكتب: ${i.office}`);
        };
      } catch (er) { } finally { busy(b, false); }
    };
  }
  if (t === 'grid') bindGrid();
  if (t === 'agent') bindAgent();
  if (t === 'predict') bindPredict();
  if (t === 'evals') bindEvals();
  if (t === 'gov' && $('#aiOff')) $('#aiOff').onchange = e => { if (!guard('config', 'تعيين مسؤول الذكاء الاصطناعي')) return; snap(); S.aiOfficer = e.target.value.trim(); log('تعيين مسؤول الذكاء الاصطناعي', S.aiOfficer || '—'); commit('حُفظ مسؤول الذكاء الاصطناعي'); };
  if (t === 'draft') bindDraft();
  if (t === 'minutes') bindMinutes();
  if (t === 'research') bindResearch();
  if (t === 'translate') bindTrans();
  if (t === 'brief') bindBrief();
};
function aiTriageV() {
  return `<div class="grid g2"><div class="card"><h3>الرسالة الواردة</h3><textarea id="trText" style="min-height:220px">${esc(SAMPLE_MSG)}</textarea>
  <div class="row" style="margin-top:10px"><button type="button" class="p" id="trGo">فرز وتحليل</button><button type="button" data-mic="trText">إملاء صوتي</button></div><p class="mut" style="font-size:13px">رقم الجوال في المثال يُحجب قبل الإرسال ويُعاد محليًا.</p></div>
  <div>${aiOut('trBox', '<div class="empty">يُستخرج الطلب المنظم هنا، ثم يُنشأ بضغطة ويمر بفحص التعارض تلقائيًا</div>')}</div></div>`;
}

/* الصائغ */
const DR_TYPES = [['reply', 'رد على وارد'], ['memo', 'مذكرة داخلية للشركاء'], ['client', 'خطاب إلى العميل'], ['exec', 'ملخص تنفيذي للمسألة'], ['update', 'تحديث دوري للعميل بالمستجدات']];
function aiDraftV() {
  const p = sub.ai?.dr || {};
  return `<div class="grid g2"><div class="card"><h3>المدخلات</h3><div class="fm"><label>النوع<select id="drT">${opt(DR_TYPES, p.type || 'client')}</select></label><label>المسألة<select id="drM">${matterOpts(p.matter || 'M-2026-102')}</select></label>
  <label>اللغة<select id="drL">${opt([['ar', 'العربية'], ['en', 'English'], ['both', 'العربية ثم الإنجليزية']], 'ar')}</select></label><label>النبرة<select id="drN">${opt(['رسمية', 'موجزة', 'ودية مهنية'])}</select></label>
  <label class="full">توجيهات إضافية<textarea id="drI" style="min-height:110px">${esc(p.ins || 'إبلاغ العميل بموعد الجلسة القادمة وطلب المستندات الناقصة قبلها بثلاثة أيام عمل')}</textarea></label></div>
  <div class="row" style="margin-top:10px"><button type="button" class="p" id="drGo">صياغة</button><button type="button" data-mic="drI">إملاء صوتي</button></div></div>
  <div>${aiOut('drBox', '<div class="empty">تظهر المسودة هنا أثناء كتابتها</div>')}</div></div>`;
}
function bindDraft() {
  $('#drGo').onclick = async e => {
    const b = e.currentTarget, m = findMatter($('#drM').value), ty = DR_TYPES.find(x => x[0] === $('#drT').value)[1], lang = $('#drL').value;
    const ctx = m ? { المسألة: m.title, الرقم: m.id, المسار: trk(m.track).n, المكتب: m.office, العميل: m.client, الطرف_المقابل: m.opp, المرحلة: m.stage, المسؤول: m.owner, المواعيد: m.deadlines.filter(d => !d.done).map(d => d.t + ' ' + d.date + ' (' + dH(d.date) + ')'), ملاحظات: m.notes.slice(0, 3).map(n => n.t) } : {};
    busy(b, true, 'جارٍ الصياغة…'); $('#drBox').innerHTML = `<h3>المسودة</h3><div class="doc" id="drD"></div>`;
    const localText = m ? fillTpl(TPL.hearing.ar, { client: m.client, matter: m.title, event: (m.deadlines.find(d => !d.done) || {}).t, date: (m.deadlines.find(d => !d.done) || {}).date }) : '';
    try {
      const r = await aiCall('draft', { tier: 'default', dataClass: m?.conf, stream: tx => { const d = $('#drD'); if (d) d.textContent = tx; }, prompt: `اكتب «${ty}» لشركة محاماة سعودية (مسارات قانونية). اللغة: ${lang === 'ar' ? 'العربية الفصحى المهنية' : lang === 'en' ? 'English legal register' : 'العربية ثم ترجمة إنجليزية مطابقة'}. النبرة: ${$('#drN').value}.
السياق (افتراضي): ${JSON.stringify(ctx)}
توجيهات: ${$('#drI').value}
قواعد: لا تخترع وقائع أو أرقامًا غير واردة؛ ضع ......... مكان أي معلومة ناقصة؛ لا تقدم رأيًا قانونيًا نهائيًا؛ اذكر التاريخ الهجري والميلادي عند ذكر المواعيد. أعد النص فقط.`, fallback: () => localDraft({ localText }) });
      $('#drD').textContent = r.out; const d = $('#drBox');
      d.insertAdjacentHTML('afterbegin', `<p>${engTag(r)}</p>`);
      d.insertAdjacentHTML('beforeend', `<div class="row" style="margin-top:10px"><button type="button" id="drCp">نسخ</button><button type="button" class="p" id="drReg">تسجيل صادرًا ورفعه للاعتماد</button><button type="button" id="drSay">استماع</button><button type="button" id="drSave">تنزيل</button></div>${reviewBar(r.id)}`);
      $('#drCp').onclick = () => copyText($('#drD').textContent);
      $('#drSay').onclick = () => speak($('#drD').textContent);
      $('#drSave').onclick = () => saveFile('مسودة-' + today() + '.txt', $('#drD').textContent);
      $('#drReg').onclick = () => { if (!guard('draft', 'تسجيل صادر')) return; snap(); S.seq.out++; const c = { id: uid('c'), dir: 'out', ref: 'ص-2026-' + String(S.seq.out).padStart(4, '0'), date: today(), party: m ? m.client : '', subject: ty + (m ? ' — ' + m.title : ''), matter: m ? m.id : '', status: 'بانتظار الاعتماد', body: $('#drD').textContent, ai: r.id }; S.corr.unshift(c); log('تسجيل صادر من الصائغ الذكي', c.ref, true, r.id); notify(`الصادر ${c.ref} (مسودة ذكية) بانتظار الاعتماد`, 'a', 'الشريك المسؤول', c.ref); save(); renderNav(); toast('سُجّل ' + c.ref + ' بانتظار الاعتماد'); };
    } catch (er) { $('#drBox').innerHTML = '<div class="warn">لم تُنفذ الصياغة</div>'; } finally { busy(b, false); }
  };
}

/* المحضر الذكي */
function aiMinutesV() {
  const ms = [...S.meetings].sort((a, b) => b.date.localeCompare(a.date));
  return `<div class="grid g2"><div class="card"><h3>الملاحظات الخام أو الإملاء</h3><label>الاجتماع<select id="mnM">${opt(ms.map(m => [m.id, dG(m.date) + ' · ' + m.title]), sub.ai?.mt || ms[0]?.id)}</select></label>
  <textarea id="mnT" style="min-height:240px;margin-top:10px">${esc(SAMPLE_NOTES)}</textarea>
  <div class="row" style="margin-top:10px"><button type="button" class="p" id="mnGo">استخراج المحضر</button><button type="button" data-mic="mnT">إملاء صوتي</button></div></div>
  <div>${aiOut('mnBox', '<div class="empty">قرارات وإجراءات بمسؤوليها ومواعيدها، تُعتمد ثم تتحول إلى مهام</div>')}</div></div>`;
}
function bindMinutes() {
  $('#mnGo').onclick = async e => {
    const b = e.currentTarget, txt = $('#mnT').value, mt = S.meetings.find(x => x.id === $('#mnM').value); busy(b, true);
    try {
      const r = await aiCall('minutes', { json: true, prompt: `حوّل ملاحظات الاجتماع التالية إلى محضر رسمي. اليوم ${today()}. المسؤولون المتاحون: ${PEOPLE.join('، ')}. أعد JSON فقط:
{"summary":"","decisions":[""],"actions":[{"title":"","owner":"أحد المسؤولين حرفيًا","due":"YYYY-MM-DD"}],"risks":[""]}
احسب التواريخ النسبية (غدًا، بعد N أيام) من اليوم. لا تضف قرارًا غير مذكور.
الملاحظات: """${txt}"""`, fallback: () => localMinutes(txt) });
      const o = r.out || {}; const acts = (o.actions || []).map(a => ({ title: a.title, owner: PEOPLE.includes(a.owner) ? a.owner : 'السكرتير التنفيذي', due: /^\d{4}-\d{2}-\d{2}$/.test(a.due) ? a.due : addBD(today(), 3) }));
      $('#mnBox').innerHTML = `<h3>المحضر المقترح ${engTag(r)}</h3><p>${esc(o.summary)}</p><h4>القرارات</h4><ol>${(o.decisions || []).map(x => `<li>${esc(x)}</li>`).join('') || '<li class="mut">لا قرارات</li>'}</ol>
      <h4>الإجراءات</h4><div class="scroll"><table class="stack"><thead><tr><th>الإجراء</th><th>المسؤول</th><th>الموعد</th></tr></thead><tbody>${acts.map(a => `<tr><td>${esc(a.title)}</td><td>${esc(a.owner)}</td><td>${dG(a.due)}</td></tr>`).join('')}</tbody></table></div>
      ${(o.risks || []).length ? `<h4>مخاطر مرصودة</h4><ul>${o.risks.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
      <div class="row" style="margin-top:10px"><button type="button" class="p" id="mnOk">اعتماد المحضر وإنشاء ${acts.length} مهمة</button></div>${reviewBar(r.id)}`;
      $('#mnOk').onclick = ev => { if (!guard('create', 'إنشاء مهام من المحضر')) return; snap(); acts.forEach(a => S.tasks.unshift({ id: uid('t'), ...a, col: 0, matter: '', src: 'محضر ذكي: ' + (mt ? mt.title : '') })); if (mt) { mt.minutes = [o.summary, '', ...(o.decisions || []).map(x => 'قرار: ' + x), ...acts.map(a => `إجراء: ${a.title} @${a.owner} بتاريخ ${a.due}`)].join('\n'); } log('اعتماد محضر ذكي', mt ? mt.title : '—', true, acts.length + ' مهمة'); acts.forEach(a => { if (a.owner !== ROLES[S.role].n) notify('مهمة من المحضر: ' + a.title, 'b', a.owner); }); save(); renderNav(); ev.currentTarget.disabled = true; ev.currentTarget.textContent = 'أُنشئت المهام وحُفظ المحضر'; toast('أُنشئت ' + acts.length + ' مهمة'); };
    } catch (er) { } finally { busy(b, false); }
  };
}

/* الباحث النظامي */
const OFFICIAL = [['هيئة الخبراء بمجلس الوزراء — الأنظمة', 'https://laws.boe.gov.sa'], ['وزارة العدل — ناجز', 'https://najiz.sa'], ['هيئة السوق المالية', 'https://cma.gov.sa'], ['الهيئة السعودية للبيانات والذكاء الاصطناعي', 'https://sdaia.gov.sa'], ['الهيئة الوطنية للأمن السيبراني', 'https://nca.gov.sa'], ['الهيئة السعودية للمحامين', 'https://sba.gov.sa']];
function aiResearchV() {
  const web = AI.lim && AI.lim.webSearch;
  return `<div class="grid g2"><div class="card"><h3>السؤال</h3><textarea id="rsQ" style="min-height:120px">ما أبرز الالتزامات العملية على المنشآت عند الاستعانة بمعالج بيانات خارجي وفق نظام حماية البيانات الشخصية السعودي ولائحته التنفيذية؟</textarea>
  <div class="row" style="margin:8px 0">${['التزامات معالج البيانات وفق نظام حماية البيانات الشخصية', 'مبادئ أخلاقيات الذكاء الاصطناعي الصادرة عن سدايا', 'آخر تحديثات نظام العمل المتعلقة بإنهاء العقد', 'متطلبات الإفصاح في صناديق الاستثمار العقاري'].map(q => `<button type="button" class="sm" data-rq="${esc(q)}">${esc(q)}</button>`).join('')}</div>
  <div class="row"><button type="button" class="p" id="rsGo">بحث وتحليل</button><span class="tag ${web ? 't-g' : ''}">${web ? 'البحث في الويب متاح' : 'بدون بحث ويب: إجابة من المعرفة العامة'}</span></div>
  <h4 style="margin-top:14px">المصادر الرسمية المعتمدة للتحقق</h4><div class="list">${OFFICIAL.map(([n, u]) => `<div class="li"><span class="dot g"></span><div class="grow"><a href="${u}" rel="noopener" target="_blank">${n}</a> <small class="mut">${u.replace('https://', '')}</small></div></div>`).join('')}</div></div>
  <div>${aiOut('rsBox', '<div class="empty">الإجابة مع مصادرها. لا تُعتمد نتيجة قبل مطابقتها بالنص الرسمي.</div>')}</div></div>`;
}
function bindResearch() {
  $$('[data-rq]').forEach(b => b.onclick = () => { $('#rsQ').value = b.dataset.rq; });
  $('#rsGo').onclick = async e => {
    const b = e.currentTarget, q = $('#rsQ').value.trim(); if (!q) return; busy(b, true, 'جارٍ البحث…');
    $('#rsBox').innerHTML = '<h3>الإجابة</h3><div class="doc" id="rsD"></div>';
    try {
      const r = await aiCall('research', { web: true, tier: 'complex', stream: t => { const d = $('#rsD'); if (d) d.textContent = t; }, prompt: `أنت باحث قانوني في شركة محاماة سعودية. أجب بالعربية عن: ${q}
اعتمد المصادر الرسمية السعودية أولًا (هيئة الخبراء، الجهات التنظيمية المختصة، سدايا، الهيئة الوطنية للأمن السيبراني، هيئة السوق المالية). اذكر رقم المادة وتاريخ الإصدار أو التعديل حين تعرفه، وميّز بين ما هو مؤكد وما يحتاج تحقق. اختم بقسم «يُتحقق منه قبل الاعتماد». لا تقدم رأيًا نهائيًا.`, fallback: () => 'الباحث النظامي يتطلب اتصال الذكاء الاصطناعي، وهو غير متاح في هذا العرض. ابدأ من المصادر الرسمية المدرجة يمينًا، ثم أعد المحاولة عند فتح المنصة داخل Claude.' });
      $('#rsD').textContent = r.out;
      const srcs = (r.sources || []).filter(s => /^https?:\/\//.test(s.url));
      $('#rsBox').insertAdjacentHTML('afterbegin', `<p>${engTag(r)}</p>`);
      $('#rsBox').insertAdjacentHTML('beforeend', `${srcs.length ? `<h4>المصادر</h4><div class="list">${srcs.map(s => `<div class="li"><span class="dot b"></span><div class="grow"><a href="${esc(s.url)}" rel="noopener" target="_blank">${esc(s.title || s.url)}</a></div></div>`).join('')}</div>` : ''}<p class="warn" style="margin-top:10px">مساندة بحثية لا رأي قانوني: يطابق المحامي المسؤول كل استشهاد بالنص الرسمي قبل الاستخدام.</p><div class="row"><button type="button" id="rsCp">نسخ</button></div>${reviewBar(r.id)}`);
      $('#rsCp').onclick = () => copyText($('#rsD').textContent + '\n\nالمصادر:\n' + srcs.map(s => s.title + ' — ' + s.url).join('\n'));
    } catch (er) { } finally { busy(b, false); }
  };
}

/* المترجم */
function aiTransV() {
  return `<div class="grid g2"><div class="card"><h3>النص</h3><div class="fm"><label>الاتجاه<select id="tlD">${opt([['ar-en', 'العربية ← الإنجليزية'], ['en-ar', 'English ← العربية']])}</select></label></div>
  <textarea id="tlT" style="min-height:200px;margin-top:10px">يخضع هذا العقد للنظام الواجب التطبيق في المملكة العربية السعودية، وتُحال النزاعات إلى التحكيم، ولا يُعد أي من الطرفين مسؤولًا عن التأخير الناشئ عن القوة القاهرة. ويلتزم الطرف الثاني بأحكام نظام حماية البيانات الشخصية.</textarea>
  <div class="row" style="margin-top:10px"><button type="button" class="p" id="tlGo">ترجمة</button></div>
  <h4 style="margin-top:14px">مسرد المصطلحات المعتمد</h4><div class="scroll"><table><tbody>${GLOSS.map(([a, e]) => `<tr><td>${a}</td><td dir="ltr" style="text-align:end">${e}</td></tr>`).join('')}</tbody></table></div></div>
  <div>${aiOut('tlBox', '<div class="empty">الترجمة تلتزم بالمسرد</div>')}</div></div>`;
}
function bindTrans() {
  $('#tlGo').onclick = async e => {
    const b = e.currentTarget, t = $('#tlT').value, dir = $('#tlD').value; busy(b, true, 'جارٍ الترجمة…');
    $('#tlBox').innerHTML = `<h3>الترجمة</h3><div class="doc" id="tlO" dir="${dir === 'ar-en' ? 'ltr' : 'rtl'}"></div>`;
    try {
      const r = await aiCall('translate', { stream: x => { const d = $('#tlO'); if (d) d.textContent = x; }, prompt: `ترجم النص القانوني التالي ${dir === 'ar-en' ? 'من العربية إلى الإنجليزية القانونية' : 'من الإنجليزية إلى العربية القانونية الفصحى'}، والتزم حرفيًا بالمسرد: ${GLOSS.map(([a, e]) => a + ' = ' + e).join('؛ ')}. أعد الترجمة فقط دون تعليق.
النص: """${t}"""`, fallback: () => localTranslate(t, dir) });
      $('#tlO').textContent = r.out; $('#tlBox').insertAdjacentHTML('afterbegin', `<p>${engTag(r)}</p>`);
      const used = GLOSS.filter(([a, en]) => (dir === 'ar-en' ? t.includes(a) : t.includes(en)));
      const miss = used.filter(([a, en]) => !(dir === 'ar-en' ? r.out.includes(en) : r.out.includes(a)));
      $('#tlBox').insertAdjacentHTML('beforeend', `<p style="margin-top:10px">${miss.length ? `<span class="tag t-r">مصطلحات لم تلتزم بالمسرد: ${esc(miss.map(x => x[0]).join('، '))}</span>` : `<span class="tag t-g">التزمت الترجمة بالمسرد في ${used.length} مصطلح</span>`}</p><div class="row"><button type="button" id="tlCp">نسخ</button></div>${reviewBar(r.id)}`);
      $('#tlCp').onclick = () => copyText(r.out);
    } catch (er) { } finally { busy(b, false); }
  };
}

/* الإحاطة الذكية */
function stateDigest() {
  const open = M().filter(m => m.status === 'مفتوحة');
  return { اليوم: today() + ' / ' + dH(today()), المسائل_المفتوحة: open.length, حسب_المسار: Object.fromEntries(TRACKS.map(t => [t.s, open.filter(m => m.track === t.id).length])), أعلى_المخاطر: [...open].sort((a, b) => risk(b) - risk(a)).slice(0, 5).map(m => ({ id: m.id, title: m.title, risk: risk(m), owner: m.owner, office: m.office })), مواعيد_7_أيام: allDeadlines().filter(d => daysLeft(d.date) <= 7).map(d => ({ t: d.t, m: d.m.id, date: d.date, حالة: dlLabel(d.date) })), اجتماعات_اليوم: S.meetings.filter(m => m.date === today()).map(m => m.time + ' ' + m.title), موافقات_معلقة: AP().filter(a => a.status === 'معلق').map(a => ({ id: a.id, s: a.subject, amount: a.amount, المعتمد: approver(a).who, العمر: -daysLeft(a.date) })), طلبات_خدمة: S.intake.filter(i => i.stage < 5).map(i => ({ id: i.id, client: i.client, متأخر: intakeLate(i), مرحلة: IN_STAGES[i.stage] })), مهام_متأخرة: overdueTasks().map(t => t.title + ' — ' + t.owner), طلبات_بيانات: S.dsr.filter(x => x.status !== 'مغلق').map(x => ({ id: x.id, due: dsrDue(x) })) };
}
function aiBriefV() {
  return `<div class="card"><div class="row" style="justify-content:space-between"><h3>الإحاطة التنفيذية الذكية — ${dG(today())}</h3><div class="row"><button type="button" class="p" id="bfGo">توليد الإحاطة</button><button type="button" id="bfSay" ${AI.tts ? '' : 'disabled title="الاستماع متاح داخل Claude"'}>استماع</button><button type="button" id="bfSv">تنزيل</button></div></div>
  <p class="mut">يقرأ الذكاء الاصطناعي ملخصًا رقميًا من سجلات المنصة (لا أسماء أشخاص طبيعيين) ويكتب إحاطة بأولويات وقرارات مقترحة.</p><div class="doc" id="bfD" style="max-height:none">${esc(briefText())}</div><div id="bfRev"></div></div>`;
}
function bindBrief() {
  $('#bfSay').onclick = () => speak($('#bfD').textContent);
  $('#bfSv').onclick = () => saveFile('إحاطة-' + today() + '.txt', $('#bfD').textContent);
  $('#bfGo').onclick = async e => {
    const b = e.currentTarget; busy(b, true, 'جارٍ التحليل…');
    try {
      const r = await aiCall('brief', { stream: t => { $('#bfD').textContent = t; }, prompt: `أنت رئيس المكتب التنفيذي في شركة محاماة سعودية. اكتب إحاطة صباحية للرئيس التنفيذي والشركاء بالعربية (200 كلمة تقريبًا) من البيانات التالية فقط:
${JSON.stringify(stateDigest())}
البنية: سطر خلاصة؛ ثم «أولويات اليوم» ثلاث نقاط مرتبة بالأثر؛ ثم «قرارات مطلوبة منكم» بأسماء المعتمدين؛ ثم «مخاطر تحت المراقبة». لا تخترع أرقامًا أو وقائع، واذكر معرفات المسائل.`, fallback: () => briefText() });
      $('#bfD').textContent = r.out; $('#bfRev').innerHTML = `<p style="margin-top:8px">${engTag(r)}</p>${reviewBar(r.id)}`;
    } catch (er) { } finally { busy(b, false); }
  };
}

/* حوكمة الذكاء الاصطناعي */
const AI_PRINCIPLES = [['النزاهة والإنصاف', 'لا تمييز في الفرز أو التقييم؛ معايير معلنة.'], ['الخصوصية والأمن', 'حجب البيانات الشخصية قبل الإرسال، وبوابة التصنيف.'], ['الإنسانية', 'القرار القانوني للإنسان دائمًا.'], ['المنافع الاجتماعية والبيئية', 'توجيه الوقت الموفّر إلى خدمة العميل والتطوير.'], ['الموثوقية والسلامة', 'محرك محلي احتياطي، وفحص الدليل حرفيًا.'], ['الشفافية والقابلية للتفسير', 'كل نتيجة مقرونة بنصها ومحركها.'], ['المساءلة والمسؤولية', 'مراجع مسمّى لكل مخرج وسجل تدقيق.']];
const AI_USES = [['المشغّل الذكي', 'سري', 'موافقة على كل إجراء قبل التنفيذ', 'مرتفع', 'المستخدم المنفّذ + سجل التدقيق'], ['الإنذار المبكر', 'داخلي', 'توصية لا قرار', 'منخفض', 'السكرتير التنفيذي'], ['المراجعة الجدولية للعقود', 'سري', 'إلزامية', 'متوسط', 'شريك المسار'], ['تحليل العقود', 'سري', 'إلزامية', 'متوسط', 'شريك المسار'], ['فرز طلبات الخدمة', 'داخلي', 'إلزامية', 'منخفض', 'السكرتير التنفيذي'], ['صياغة المراسلات', 'سري', 'إلزامية + اعتماد الإرسال', 'متوسط', 'الشريك المسؤول'], ['المحاضر والمهام', 'داخلي', 'إلزامية', 'منخفض', 'السكرتير التنفيذي'], ['البحث النظامي', 'عام', 'مطابقة النص الرسمي', 'مرتفع', 'المحامي المسؤول'], ['الترجمة القانونية', 'سري', 'إلزامية + فحص المسرد', 'متوسط', 'المستشار القانوني'], ['الإحاطة التنفيذية', 'داخلي (مجمّع)', 'إلزامية', 'منخفض', 'السكرتير التنفيذي'], ['مساعد محور', 'داخلي (قراءة فقط)', 'تأكيد كل إجراء', 'منخفض', 'المستخدم']];
function aiGovV(st) {
  return `<div class="grid g2"><div class="card"><h3>المبادئ الحاكمة</h3><p class="mut" style="font-size:14px">مواءمة مع مبادئ أخلاقيات الذكاء الاصطناعي الصادرة عن سدايا، ونظام حماية البيانات الشخصية، وبإطار إدارة مستلهم من ISO/IEC 42001 وإرشادات ISO/IEC 27090 لأمن أنظمة الذكاء الاصطناعي.</p>
  ${AI_PRINCIPLES.map(([h, p], k) => `<div class="li"><span class="dot g"></span><div class="grow"><b>${h}</b><br><small>${p}</small><br><small class="ev">الدليل التشغيلي: ${esc(principleEvidence(k, st))}</small></div></div>`).join('')}
  <div class="fm" style="margin-top:12px"><label class="full">مسؤول الذكاء الاصطناعي المعتمد (يُحفظ ويظهر في السجل)<input id="aiOff" value="${esc(S.aiOfficer || '')}" placeholder="مثال: مسؤول الامتثال" ${can('config') ? '' : 'disabled'}></label></div>${can('config') ? '' : '<small class="mut">التعيين للرئيس التنفيذي أو مسؤول الامتثال.</small>'}</div>
  <div class="card"><h3>الضوابط المطبقة فعليًا في المنصة</h3>${[['حجب البيانات الشخصية', 'الهوية والجوال والبريد والآيبان والسجل التجاري تُستبدل برموز قبل الإرسال وتُعاد محليًا', st.red + ' عنصر'], ['بوابة التصنيف', '«سري للغاية» محجوب عن الذكاء الاصطناعي إلا بدور الرئيس التنفيذي', st.blocked + ' محاولة محجوبة'], ['المراجعة البشرية', 'لا يتحول مخرج إلى إجراء دون قرار مسجل', st.pend + ' بانتظار'], ['التحقق من الدليل', 'كل اقتباس يُطابق مع المصدر حرفيًا', 'تلقائي'], ['الاستمرارية', 'محرك محلي حتمي عند غياب الاتصال', aiEngine()], ['القياس', 'الوقت الموفّر يسجله المراجع، لا يُفترض', st.mins + ' دقيقة']].map(([h, p, v]) => `<div class="map"><b>${h}</b><span class="mut">${p}</span><span class="tag">${v}</span></div>`).join('')}</div></div>
  <div class="card" style="margin-top:16px"><h3>سجل حالات الاستخدام</h3><div class="scroll"><table class="stack"><thead><tr><th>الحالة</th><th>أعلى تصنيف مسموح</th><th>المراجعة البشرية</th><th>المخاطر</th><th>المالك</th></tr></thead><tbody>${AI_USES.map(r => `<tr>${r.map((c, k) => `<td>${k === 3 ? `<span class="tag t-${c === 'مرتفع' ? 'r' : c === 'متوسط' ? 'a' : 'g'}">${c}</span>` : c}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div>
  <div class="card" style="margin-top:16px"><h3>سجل الاستدعاءات <button type="button" class="sm" data-act="csvAi">نسخ CSV</button></h3><div class="scroll"><table class="stack"><thead><tr><th>الوقت</th><th>الأداة</th><th>المحرك</th><th>المستخدم</th><th>محجوب</th><th>المراجعة</th></tr></thead><tbody>${S.ai.log.slice(0, 80).map(x => `<tr><td class="num">${x.at}</td><td>${AI_TOOLS[x.tool]?.n || x.tool}</td><td>${x.engine}</td><td>${esc(x.who)}</td><td>${x.red}</td><td><span class="tag ${x.status === 'رُفض' || x.status === 'فشل' ? 't-r' : x.status === 'بانتظار المراجعة' ? 't-a' : 't-g'}">${x.status}</span>${x.why ? '<br><small>' + esc(x.why) + '</small>' : ''}</td></tr>`).join('') || '<tr><td colspan="6"><div class="empty">لا استدعاءات بعد — جرّب أي أداة</div></td></tr>'}</tbody></table></div></div>`;
}

function principleEvidence(k, st) {
  const L = S.ai.log, tri = L.filter(x => x.tool === 'triage');
  return [
    `${tri.length} عملية فرز، منها ${tri.filter(x => ['اعتُمد', 'عُدّل', 'رُفض'].includes(x.status)).length} راجعها إنسان؛ معايير المسارات معلنة`,
    `${st.red} عنصر شخصي حُجب قبل الإرسال · ${st.blocked} محاولة محجوبة بالتصنيف · ${S.matters.filter(m => m.wall && m.wall.on).length} جدار أخلاقي`,
    `${st.rev} مخرج قرره إنسان من ${st.n}؛ لا ينفذ الذكاء أي إجراء خارجي بنفسه`,
    `${st.mins} دقيقة موفّرة بتقدير المراجعين تُوجَّه لخدمة العملاء`,
    `${L.filter(x => x.engine === 'المحرك المحلي').length} استدعاء خدمه المحرك المحلي الاحتياطي · ${L.filter(x => x.status === 'فشل').length} فشل مسجل`,
    `${st.n} استدعاء مسجل بمحركه ووقته ومستخدمه، وكل نتيجة تُظهر دليلها`,
    `المسؤول المعتمد: ${S.aiOfficer || 'لم يُعيَّن بعد'} · ${S.audit.filter(a => a.action.includes('ذكاء')).length} قيد تدقيق`
  ][k] || '';
}

/* المراجعة الجدولية لعدة عقود */
const GRID_COLS = [['النظام الواجب التطبيق', /النظام الواجب التطبيق|يخضع هذا (العقد|الاتفاق)|الأنظمة المعمول بها|governing law/i], ['تسوية النزاعات', /تسوية النزاع|التحكيم|المحكمة المختصة|المحاكم|arbitration/i], ['الإنهاء', /إنهاء|فسخ|termination/i], ['حدود المسؤولية', /حدود المسؤولية|سقف المسؤولية|مسؤولية|لا يُسأل .* عن الأضرار|liability/i], ['السرية', /السرية|سرية|confidential/i], ['حماية البيانات الشخصية', /البيانات الشخصية|حماية البيانات|data protection/i], ['القوة القاهرة', /القوة القاهرة|force majeure/i], ['الشرط الجزائي', /غرامة|جزاء|penalt/i], ['التجديد', /يتجدد|تجديد|renew/i]];
const GRID_RISK = { 'الإنهاء': /منفردة|دون إبداء|بدون سبب/, 'الشرط الجزائي': /دون حد|بلا سقف|غير محدود/, 'التجديد': /تلقائي/, 'حدود المسؤولية': /غير محدودة|دون حد/ };

const SAMPLE_GRID = `اتفاقية خدمات تقنية — شركة سحابة الخليج
يخضع هذا العقد للأنظمة المعمول بها في المملكة العربية السعودية.
تختص المحاكم التجارية في الرياض بنظر أي نزاع.
يحق للطرف الأول إنهاء العقد بإرادته المنفردة دون إبداء أسباب.
يلتزم الطرفان بسرية المعلومات طوال مدة العقد.
يتجدد العقد تلقائيًا لمدة مماثلة ما لم يُخطر أحد الطرفين.
---
عقد توريد معدات — مصنع الخليج للبلاستيك
يخضع هذا العقد لنظام المعاملات المدنية السعودي.
تُحال النزاعات إلى التحكيم وفق قواعد المركز السعودي للتحكيم التجاري.
لا تتجاوز مسؤولية المورد قيمة العقد الإجمالية.
تُفرض غرامة تأخير بنسبة 1% أسبوعيًا بحد أقصى 10% من قيمة العقد.
يعالج الطرفان البيانات الشخصية وفق نظام حماية البيانات الشخصية.
لا يُسأل أي طرف عن التأخير الناتج عن القوة القاهرة.
يجوز إنهاء العقد عند الإخلال الجوهري بعد إشعار مدته 30 يومًا.
---
مذكرة تفاهم — تحالف مقاولات الشرقية
يتعاون الطرفان في دراسة فرص مشاريع البنية التحتية.
تُفرض غرامة على الطرف المخل دون حد أقصى.
تحافظ الأطراف على سرية المعلومات المتبادلة.`;
function localGrid(text) {
  const docs = text.split(/^\s*-{3,}\s*$/m).map(x => x.trim()).filter(Boolean).slice(0, 10);
  return { contracts: docs.map(d => {
    const lines = d.split(/\n+/).map(x => x.trim()).filter(Boolean); const cells = {}; let score = 0;
    GRID_COLS.forEach(([c, re]) => { const l = lines.find(x => re.test(x)); const bad = l && GRID_RISK[c] && GRID_RISK[c].test(l); const st = !l ? 'غائب' : bad ? 'خطر' : 'موجود'; score += st === 'خطر' ? 18 : st === 'غائب' && !['الشرط الجزائي', 'التجديد'].includes(c) ? 9 : 0; cells[c] = { status: st, note: !l ? 'لم يُرصد نص صريح' : bad ? 'صياغة غير متوازنة تحتاج تعديلًا' : 'نص صريح', quote: l || '' }; });
    return { title: lines[0].slice(0, 70), cells, score: Math.min(100, score), src: d };
  }) };
}
function aiGridV() {
  return `<div class="card"><h3>العقود — افصل بين كل عقد وآخر بسطر فيه ---</h3><textarea id="gdText" style="min-height:240px">${esc(sub.ai?.gd ?? SAMPLE_GRID)}</textarea>
  <div class="row" style="margin-top:10px"><button type="button" class="p" id="gdGo">مراجعة جدولية</button><select id="gdC" style="width:auto">${opt(['سري', 'سري للغاية', 'داخلي'])}</select><span class="mut" style="font-size:13px">حتى 10 عقود. الأعمدة: ${GRID_COLS.map(c => c[0]).join('، ')}.</span></div></div>
  <div id="gdOut" style="margin-top:16px">${aiOut('gdBox', '<div class="empty">الجدول يظهر هنا، وكل خلية بدليلها الحرفي</div>')}</div>`;
}
function bindGrid() {
  $('#gdText').oninput = e => { sub.ai.gd = e.target.value; };
  $('#gdGo').onclick = async e => {
    const b = e.currentTarget, src = $('#gdText').value; const n = src.split(/^\s*-{3,}\s*$/m).filter(x => x.trim()).length; if (!n || src.trim().length < 40) return toast('أدخل نص العقود');
    busy(b, true, 'جارٍ مراجعة ' + n + ' عقد…');
    try {
      const r = await aiCall('grid', { json: true, tier: 'complex', dataClass: $('#gdC').value, prompt: `أنت محامٍ سعودي أول. أمامك ${n} عقود مفصولة بسطر ---. لكل عقد، وبالترتيب، أعد JSON فقط:
{"contracts":[{"title":"أول سطر أو اسم العقد","score":0,"cells":{${GRID_COLS.map(c => `"${c[0]}":{"status":"موجود|غائب|خطر","note":"","quote":""}`).join(',')}}}]}
قواعد: quote نص حرفي من العقد نفسه أو فارغ إن كان البند غائبًا. «خطر» للصياغة غير المتوازنة (إنهاء منفرد، غرامة بلا سقف، مسؤولية غير محدودة، تجديد تلقائي دون إشعار). score من 0 إلى 100 للمخاطر.
العقود:
"""${src}"""`, fallback: () => localGrid(src) });
      const cs = (r.out && Array.isArray(r.out.contracts) ? r.out.contracts : []);
      const docs = src.split(/^\s*-{3,}\s*$/m).map(x => x.trim()).filter(Boolean);
      const cls = s => s === 'موجود' ? 'ok' : s === 'خطر' ? 'bad' : 'no';
      $('#gdBox').innerHTML = `<h3>نتيجة المراجعة الجدولية ${engTag(r)}</h3><div class="scroll"><table class="gridx"><thead><tr><th>العقد</th><th>المخاطر</th>${GRID_COLS.map(c => `<th>${c[0]}</th>`).join('')}</tr></thead><tbody>${cs.map((c, k) => `<tr><td><b>${esc(c.title)}</b></td><td>${riskTag(Math.min(100, +c.score || 0))}</td>${GRID_COLS.map(([col]) => { const x = (c.cells || {})[col] || { status: 'غائب' }; return `<td class="${cls(x.status)}" title="${esc(x.note || '')}"><b>${esc(x.status)}</b>${x.quote ? `<br><small>«${esc(String(x.quote).slice(0, 90))}»</small><br>${evid(docs[k] || src, x.quote)}` : ''}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>
      <div class="row" style="margin-top:10px"><span class="tag t-g">موجود</span><span class="tag t-a">غائب</span><span class="tag t-r">خطر</span><button type="button" id="gdCsv">نسخ CSV</button></div>${reviewBar(r.id)}`;
      $('#gdCsv').onclick = () => copyText([['العقد', 'المخاطر', ...GRID_COLS.map(c => c[0])], ...cs.map(c => [c.title, c.score, ...GRID_COLS.map(([col]) => ((c.cells || {})[col] || {}).status || 'غائب')])].map(r => r.map(x => '"' + String(x ?? '').replace(/"/g, '""') + '"').join(',')).join('\n'));
    } catch (er) { } finally { busy(b, false); }
  };
}

/* خريطة الأتمتة */
const AUTO_MAP = [
  ['استقبال الطلبات والرد خلال يوم عمل', 'intake', 'قواعد + ذكاء', 'فرز ذكي للرسالة، مهلة محسوبة، تصعيد R4', 'مطبّق'],
  ['فحص تعارض المصالح', 'intake', 'قواعد', 'مطابقة مطبّعة للأسماء مقابل السجل، وقرار بشري للامتثال', 'مطبّق'],
  ['تحليل العقود والعناية الواجبة', 'ai', 'ذكاء + مراجعة', 'استخراج بالدليل، ومواعيد تعاقدية تلقائية', 'مطبّق'],
  ['المراسلات والخطابات', 'corr', 'ذكاء + اعتماد', 'صياغة ثنائية اللغة، ترقيم، اعتماد قبل الإرسال', 'مطبّق'],
  ['الاجتماعات والمحاضر', 'agenda', 'ذكاء + قواعد', 'جدول أعمال من البيانات، محضر من الإملاء، مهام تلقائية', 'مطبّق'],
  ['متابعة المهل والجلسات', 'matters', 'قواعد', 'تصنيف وتصعيد وتذكير دون تكرار (R1–R3)', 'مطبّق'],
  ['الموافقات والصلاحيات', 'approvals', 'قواعد', 'توجيه حسب المصفوفة، رفض مسبّب، تذكير R5', 'مطبّق'],
  ['التقارير والإحاطات', 'reports', 'ذكاء + حساب', 'إحاطة يومية وتقرير أسبوعي من السجلات، واستماع صوتي', 'مطبّق'],
  ['البحث النظامي', 'ai', 'ذكاء + تحقق', 'إجابة بمصادر من الويب، ومطابقة النص الرسمي', 'مطبّق'],
  ['الترجمة القانونية', 'ai', 'ذكاء + مسرد', 'التزام بالمسرد وفحص آلي للمصطلحات', 'مطبّق'],
  ['حماية البيانات وطلبات أصحابها', 'gov', 'قواعد', 'مهلة 30 يومًا، تحقق هوية، تنبيه R7', 'مطبّق'],
  ['الفعاليات والمحتوى المعرفي', 'events', 'قواعد + ذكاء', 'قوائم تجهيز، ومسودات مقالات بالصائغ', 'جزئي'],
  ['التقويم والبريد', 'integr', 'تكامل مفتوح', 'تصدير واستيراد iCalendar، وتحويل البريد إلى مهمة ووارد', 'مطبّق'],
  ['المراجعة الجدولية لعدة عقود', 'ai', 'ذكاء + دليل', 'جدول بنود × عقود، كل خلية بنصها', 'مطبّق'],
  ['تخطيط اليوم وتوزيع العمل', 'ai', 'ذكاء وكيلي + موافقة', 'خطة إجراءات من البيانات، تحقق آلي، تنفيذ بعد الموافقة', 'مطبّق'],
  ['التنبؤ بتعثر المواعيد', 'ai', 'نموذج تفسيري', 'احتمال لكل موعد بعوامل معلنة وإجراءات وقائية', 'مطبّق'],
  ['الربط مع ناجز ونظام المستندات', 'integr', 'تكامل', 'عبر واجهات رسمية ومنصة الشركة المعتمدة بعد الموافقة', 'مقترح'],
  ['الفوترة وساعات العمل', 'plan', 'قواعد + ذكاء', 'تسجيل الوقت من المهام والمحاضر، ومسودات فواتير', 'مقترح']
];
function aiMapV() {
  const c = s => AUTO_MAP.filter(x => x[4] === s).length;
  return `<div class="grid g4" style="margin-bottom:16px">${[['مطبّق', c('مطبّق'), 'g'], ['جزئي', c('جزئي'), 'a'], ['مقترح', c('مقترح'), 'b']].map(([n, v, k]) => `<div class="k ${k}"><b class="num">${v}</b><span>عملية — ${n}</span></div>`).join('')}<div class="k"><b class="num">${AUTO_MAP.length}</b><span>عملية مرسومة</span></div></div>
  <div class="card scroll"><table class="stack"><thead><tr><th>العملية</th><th>نمط الأتمتة</th><th>ما يُنفَّذ</th><th>الحالة</th><th></th></tr></thead><tbody>${AUTO_MAP.map(([a, v, k, d, s]) => `<tr><td><b>${a}</b></td><td>${k}</td><td class="mut">${d}</td><td><span class="tag t-${s === 'مطبّق' ? 'g' : s === 'جزئي' ? 'a' : 'b'}">${s}</span></td><td><a href="#${v}">فتح</a></td></tr>`).join('')}</tbody></table></div>
  <p class="note" style="margin-top:12px">المبدأ: يُؤتمت بالكامل ما هو حتمي (المهل والتوجيه والتذكير)، ويُساند بالذكاء ما يحتاج فهمًا (العقود والصياغة والمحاضر)، ويبقى للإنسان كل قرار قانوني أو التزام خارجي.</p>`;
}

/* مساعد محور: محادثة بأدوات تقرأ بيانات المنصة */
let chat = [];
const COP_TOOLS = () => [
  { name: 'early_warning', description: 'المسائل الأعلى احتمالًا لتعثر موعدها القادم مع العوامل المفسرة', inputSchema: { type: 'object', properties: {} }, execute: () => ewList().slice(0, 6).map(({ m, s }) => ({ id: m.id, title: m.title, owner: m.owner, next: s.nx ? s.nx.t + ' ' + s.nx.date : '', probability: s.p, factors: s.f.map(x => x[0]) })) },
  { name: 'get_overview', description: 'ملخص رقمي لحالة الشركة اليوم: المسائل والمواعيد والموافقات والطلبات والمهام', inputSchema: { type: 'object', properties: {} }, execute: () => stateDigest() },
  { name: 'search_matters', description: 'بحث في المسائل بالنص أو المسار أو المكتب', inputSchema: { type: 'object', properties: { q: { type: 'string' }, track: { type: 'string', enum: TRACKS.map(t => t.id) }, office: { type: 'string', enum: OFFICES } } }, execute: ({ q = '', track, office } = {}) => M().filter(m => (!q || norm(m.title + m.client + m.id).includes(norm(q))) && (!track || m.track === track) && (!office || m.office === office)).slice(0, 12).map(m => ({ id: m.id, title: m.title, track: trk(m.track).s, office: m.office, owner: m.owner, stage: m.stage, risk: risk(m), status: m.status, next: m.deadlines.filter(d => !d.done).map(d => d.t + ' ' + d.date) })) },
  { name: 'list_deadlines', description: 'المواعيد غير المنجزة خلال عدد أيام', inputSchema: { type: 'object', properties: { days: { type: 'number' } } }, execute: ({ days = 7 } = {}) => allDeadlines().filter(d => daysLeft(d.date) <= days).sort((a, b) => a.date.localeCompare(b.date)).map(d => ({ t: d.t, matter: d.m.id, title: d.m.title, owner: d.m.owner, date: d.date, hijri: dH(d.date), status: dlLabel(d.date) })) },
  { name: 'workload', description: 'عبء العمل والمهام المتأخرة لكل مسؤول', inputSchema: { type: 'object', properties: {} }, execute: () => PEOPLE.map(p => ({ p, open: S.tasks.filter(t => t.owner === p && t.col !== 3).length, late: S.tasks.filter(t => t.owner === p && t.col !== 3 && t.due && daysLeft(t.due) < 0).length, matters: M().filter(m => m.owner === p && m.status === 'مفتوحة').length })) },
  { name: 'propose_task', description: 'اقتراح مهمة جديدة؛ لا تُنشأ إلا بعد تأكيد المستخدم', inputSchema: { type: 'object', properties: { title: { type: 'string' }, owner: { type: 'string', enum: PEOPLE }, due: { type: 'string', description: 'YYYY-MM-DD' } }, required: ['title', 'owner'] }, execute: ({ title, owner, due }) => { S.ai.proposals.push({ id: uid('p'), title, owner: PEOPLE.includes(owner) ? owner : 'السكرتير التنفيذي', due: /^\d{4}-\d{2}-\d{2}$/.test(due || '') ? due : addBD(today(), 2) }); save(); drawChat(); return 'اقتُرحت المهمة وتنتظر تأكيد المستخدم'; } }
];
function localCopilot(q) {
  const T = Object.fromEntries(COP_TOOLS().map(t => [t.name, t.execute]));
  if (/موعد|مواعيد|مهل|جلس/.test(q)) return 'المواعيد خلال 7 أيام:\n' + T.list_deadlines({ days: 7 }).map(d => `• ${d.date} (${d.status}) ${d.t} — ${d.matter} — ${d.owner}`).join('\n');
  if (/عبء|ضغط|مهام/.test(q)) return 'عبء العمل:\n' + T.workload().filter(x => x.open || x.matters).map(x => `• ${x.p}: ${x.open} مهمة مفتوحة، ${x.late} متأخرة، ${x.matters} مسألة`).join('\n');
  if (/تعثر|إنذار|تنبؤ|توقع/.test(q)) return 'الإنذار المبكر — احتمال تعثر الموعد القادم:\n' + T.early_warning().map(x => `• ${x.id} ${x.title} — ${x.probability}% — ${x.factors.slice(0, 2).join('، ')}`).join('\n');
  if (/مخاطر|أخطر|حرج/.test(q)) return 'أعلى المسائل مخاطرة:\n' + stateDigest().أعلى_المخاطر.map(m => `• ${m.id} ${m.title} — ${m.risk} — ${m.owner}`).join('\n');
  if (/موافق|اعتماد/.test(q)) return 'الموافقات المعلقة:\n' + stateDigest().موافقات_معلقة.map(a => `• ${a.id} ${a.s} — ${sar(a.amount)} — ${a.المعتمد} — منذ ${a.العمر} يوم`).join('\n');
  const ms = T.search_matters({ q }); if (ms.length) return ms.map(m => `• ${m.id} ${m.title} — ${m.stage} — ${m.owner} — مخاطر ${m.risk}`).join('\n');
  return briefText();
}
function copilot() {
  dlg(`<div class="hd"><h2>اسأل محور</h2><div class="row"><span class="aichip ${AI.s ? 'on' : ''}">${aiEngine()}</span><button type="button" class="sm" id="cpClr">محادثة جديدة</button><button type="button" class="sm" data-close>إغلاق</button></div></div>
  <div id="cpLog" class="chat"></div><div id="cpProp"></div>
  <div class="row" style="margin:8px 0">${['ما أخطر ثلاث مسائل الآن ولماذا؟', 'جهّز نقاط اجتماع الشركاء غدًا', 'من عليه عبء عمل زائد؟ واقترح إعادة توزيع', 'ما المواعيد خلال 48 ساعة؟'].map(q => `<button type="button" class="sm" data-cq="${esc(q)}">${esc(q)}</button>`).join('')}</div>
  <form id="cpF" class="row"><input id="cpIn" style="flex:1" placeholder="اسأل عن أي مسألة أو موعد أو موافقة…" autocomplete="off"><button type="button" data-mic="cpIn">إملاء</button><button class="p">إرسال</button></form>
  <p class="mut" style="font-size:12.5px;margin-top:6px">يقرأ المساعد بيانات المنصة عبر أدوات للقراءة فقط، وأي مهمة يقترحها تنتظر تأكيدك.</p>`, d => {
    drawChat();
    d.querySelector('#cpClr').onclick = () => { chat = []; S.ai.proposals = []; drawChat(); };
    d.querySelectorAll('[data-cq]').forEach(b => b.onclick = () => { $('#cpIn').value = b.dataset.cq; d.querySelector('#cpF').requestSubmit(); });
    d.querySelector('#cpF').onsubmit = async e => {
      e.preventDefault(); const q = $('#cpIn').value.trim(); if (!q) return; $('#cpIn').value = '';
      chat.push({ role: 'user', content: q }); chat.push({ role: 'assistant', content: '…' }); drawChat();
      const sys = `أنت «مساعد محور» للمكتب التنفيذي في شركة محاماة سعودية (مسارات قانونية، مكتبا الرياض والظهران). اليوم ${today()} (${dH(today())}). استخدم الأدوات لقراءة البيانات قبل الإجابة، وأجب بالعربية بإيجاز ونقاط مرتبة، واذكر معرفات المسائل. لا تخترع بيانات. لإنشاء مهمة استخدم propose_task فقط. البيانات افتراضية لأغراض العرض.\n\nسؤال المستخدم: `;
      const msgs = chat.slice(0, -1).map((m, k, arr) => k === arr.length - 1 ? { role: 'user', content: sys + m.content } : m);
      try {
        const r = await aiCall('copilot', { prompt: q, messages: msgs, tools: COP_TOOLS(), stream: t => { chat[chat.length - 1].content = t; drawChat(); }, fallback: () => localCopilot(q) });
        chat[chat.length - 1].content = r.out; chat[chat.length - 1].id = r.id;
      } catch (er) { chat[chat.length - 1].content = 'تعذر الحصول على إجابة.'; }
      drawChat();
    };
  });
}
function drawChat() {
  const l = $('#cpLog'); if (!l) return;
  l.innerHTML = chat.length ? chat.map(m => `<div class="msg ${m.role}"><div class="bub"></div>${m.role === 'assistant' && m.id ? reviewBar(m.id) : ''}</div>`).join('') : '<div class="empty">ابدأ بسؤال أو اختر اقتراحًا</div>';
  $$('.msg .bub', l).forEach((b, k) => b.textContent = chat[k].content); l.scrollTop = l.scrollHeight;
  const p = $('#cpProp'); if (!p) return;
  p.innerHTML = S.ai.proposals.length ? `<div class="note"><b>مهام مقترحة بانتظار تأكيدك</b>${S.ai.proposals.map(x => `<div class="li"><div class="grow">${esc(x.title)}<br><small>${esc(x.owner)} · ${dG(x.due)}</small></div><button type="button" class="sm" data-pok="${x.id}">تأكيد</button><button type="button" class="sm d" data-pno="${x.id}">تجاهل</button></div>`).join('')}</div>` : '';
  $$('[data-pok]', p).forEach(b => b.onclick = () => { if (!guard('create', 'إنشاء مهمة مقترحة')) return; const x = S.ai.proposals.find(y => y.id === b.dataset.pok); snap(); S.tasks.unshift({ id: uid('t'), title: x.title, owner: x.owner, due: x.due, col: 0, matter: '', src: 'مساعد محور (مؤكدة)' }); S.ai.proposals = S.ai.proposals.filter(y => y !== x); log('تأكيد مهمة مقترحة من المساعد', x.title, true, x.owner); save(); renderNav(); drawChat(); toast('أُنشئت المهمة'); });
  $$('[data-pno]', p).forEach(b => b.onclick = () => { S.ai.proposals = S.ai.proposals.filter(y => y.id !== b.dataset.pno); log('تجاهل مهمة مقترحة', '—'); save(); drawChat(); });
}

/* الصوت والتنزيل */
let micOn = null;
function mic(targetId, btn) {
  const d = AI.dict; if (!d) return toast('الإملاء الصوتي متاح عند فتح المنصة داخل Claude في متصفح كروميوم');
  const el = $('#' + targetId); if (!el) return;
  if (micOn) { d.stop().catch(() => { }); return; }
  const base = el.value ? el.value + '\n' : ''; let fin = '';
  d.onPartial(({ text }) => { el.value = base + fin + text; });
  d.onFinal(({ text }) => { fin += text + ' '; el.value = base + fin; });
  d.onState(({ state }) => { micOn = state === 'listening' ? targetId : null; btn.textContent = micOn ? 'إيقاف الإملاء' : 'إملاء صوتي'; btn.classList.toggle('y', !!micOn); });
  d.start().catch(e => { toast(e && e.code === 'not_granted' ? 'لم يُمنح إذن الإملاء' : 'تعذر بدء الإملاء'); });
}
function speak(text) {
  const t = AI.tts; if (!t) return toast('الاستماع متاح عند فتح المنصة داخل Claude');
  t.speak(String(text).slice(0, 1990), { language: 'ar' }).catch(e => { if (e && e.code !== 'viewer_stopped') toast('تعذر التشغيل الصوتي'); });
}
async function saveFile(filename, data, mime) {
  if (AI.dl) { try { await AI.dl.save({ filename, data }); toast('حُفظ الملف'); return; } catch (e) { if (e && e.code === 'declined') return; } }
  try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([mime ? data : '﻿' + data], { type: mime || 'text/plain;charset=utf-8' })); a.download = filename; document.body.appendChild(a); a.click(); a.remove(); toast('بدأ التنزيل'); } catch (e) { copyText(data); }
}
