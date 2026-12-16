/* ========== الربط والتشغيل ========== */
const ACTS = {
  pres: openPres, lock: lockNow, autoplan: () => { sub.ai = Object.assign(sub.ai || {}, { t: 'agent', ag: 'خطة اليوم الذاتية', auto: 1 }); go('ai'); }, theme: cycleTheme, copilot, csvAi: () => copyText([['الوقت', 'الأداة', 'المحرك', 'المستخدم', 'محجوب', 'المراجعة'], ...S.ai.log.map(x => [x.at, AI_TOOLS[x.tool]?.n || x.tool, x.engine, x.who, x.red, x.status])].map(r => r.map(x => '"' + String(x).replace(/"/g, '""') + '"').join(',')).join('\n')),
  saveReport: () => saveFile('التقرير-الأسبوعي-' + today() + '.txt', weeklyReport()), saveBackup: () => saveFile('محور-نسخة-' + today() + '.json', JSON.stringify(S, (k, v) => k === 'undo' ? null : v === Infinity ? null : v), 'application/json'),
  quick: quickAdd, copyBrief: () => copyText(briefText()), runRules: () => runRules(true), newIntake, newMatter, csvMatters, newMeeting, newIn, tpls: tplPicker, newAp, newTask: () => newTask(),
  readAll: () => { S.notifs.forEach(n => n.read = true); commit(); }, csvAudit: () => copyText([['الوقت', 'الدور', 'الإجراء', 'المرجع', 'النتيجة', 'ملاحظة'], ...S.audit.map(a => [a.at, a.who, a.action, a.ref, a.ok ? 'نجح' : 'مرفوض', a.note])].map(r => r.map(x => '"' + String(x).replace(/"/g, '""') + '"').join(',')).join('\n')),
  newDsr, newKb, newEv, newCt, copyReport: () => copyText(weeklyReport()), printReport: () => { try { window.print(); } catch (e) { toast('الطباعة غير متاحة هنا — استخدم «نسخ التقرير»'); } },
  backup: () => copyText(JSON.stringify(S, (k, v) => k === 'undo' ? null : v === Infinity ? null : v)),
  restore: () => dlg(dlgHead('استعادة نسخة احتياطية') + `<form id="fRs" class="fm"><label class="full">الصق نص النسخة الاحتياطية<textarea name="j" style="min-height:200px" required></textarea></label><label class="full">أو اختر ملفًا<input type="file" id="rsFile" accept=".json,.txt"></label><div class="row full"><button class="p">استعادة</button></div></form>`, d => {
    d.querySelector('#rsFile').onchange = e => { const f = e.target.files[0]; if (f) f.text().then(t => d.querySelector('textarea').value = t); };
    d.querySelector('#fRs').onsubmit = e => { e.preventDefault(); try { const o = JSON.parse(formData(e.target).j); if (o.v !== 1 || !Array.isArray(o.matters)) throw 0; o.doa.forEach(x => { if (x.max === null) x.max = Infinity; }); snap(); const u = S.undo; S = o; S.undo = u; log('استعادة نسخة احتياطية', '—'); closeDlg(); commit('تمت الاستعادة'); } catch (er) { toast('النص غير صالح كنسخة احتياطية'); } };
  }),
  reset: () => dlg(dlgHead('إعادة البيانات الافتراضية') + '<p>ستُستبدل كل البيانات الحالية في هذا المتصفح بالبيانات الافتراضية. يمكن التراجع مباشرة بعد ذلك.</p><div class="row"><button type="button" class="d" id="doReset">تأكيد الإعادة</button></div>', d => d.querySelector('#doReset').onclick = () => { snap(); const u = S.undo; S = seed(); S.undo = u; log('إعادة البيانات الافتراضية', '—'); runRules(false); closeDlg(); commit('أُعيدت البيانات الافتراضية'); })
};
document.addEventListener('click', e => {
  const t = e.target.closest('button,a,tr,[data-matter]'); if (!t) return;
  if (t.closest('#ov') && t.matches('[data-close]')) return closeDlg();
  const d = t.dataset;
  if (d.act && ACTS[d.act]) { e.preventDefault(); return ACTS[d.act](); }
  if (d.go) { e.preventDefault(); return go(d.go, d.sub ? (d.go === 'ai' ? { t: d.sub } : { mode: d.sub }) : null); }
  if (d.pp) { if (d.pp === 'x') return closePres(); pIdx += +d.pp; return drawPres(); }
  if (d.day) return dayDlg(d.day);
  if (d.phm) { const [pid, dd] = d.phm.split('|'); const pm = findMatter(pid); return setPhase(pid, pm.phase + +dd); }
  if (d.mic) return mic(d.mic, t);
  if (d.rv) { const bar = t.closest('[data-rev]'); return review(bar.dataset.rev, d.rv, (bar.querySelector('[data-rvm]') || {}).value); }
  if (d.sub && d.k) { sub[d.sub] = Object.assign(sub[d.sub] || {}, { [d.k]: d.v }); return render(); }
  if (d.track) { e.preventDefault(); sub.matters = Object.assign(sub.matters || {}, { track: d.track, mode: 'list' }); return go('matters'); }
  if (d.matter) { e.preventDefault(); closeDlg(); return openMatter(d.matter); }
  if (d.meet) { e.preventDefault(); return openMeeting(d.meet); }
  if (d.in) return intakeAct(d.in, d.id);
  if (d.cr) return corrAct(d.cr, d.id);
  if (d.ap) return apAct(d.ap, d.id);
  if (d.doa) return editDoa(+d.doa);
  if (d.mv) return moveTask(d.mv, +d.d);
  if (d.del) { if (!guard('edit', 'حذف مهمة')) return; snap(); const x = S.tasks.find(y => y.id === d.del); S.tasks = S.tasks.filter(y => y.id !== d.del); log('حذف مهمة', x ? x.title : ''); return commit('حُذفت المهمة'); }
  if (d.rule) { if (!guard('config', 'تفعيل أو إيقاف قاعدة أتمتة')) return; snap(); S.rules[d.rule] = S.rules[d.rule] === false; log((S.rules[d.rule] ? 'تفعيل' : 'إيقاف') + ' قاعدة', d.rule); return commit(); }
  if (d.read) { const n = S.notifs.find(x => x.id === d.read); if (n) n.read = true; return commit(); }
  if (d.dsr) return dsrAct(d.dsr, d.id);
  if (d.kbr) { const k = S.kb.find(x => x.id === d.kbr); snap(); k.review = addDays(today(), 180); log('مراجعة مرجع معرفة', k.title); return commit('سُجلت المراجعة — القادمة ' + dG(k.review)); }
  if (d.ct) return ctNext(d.ct);
  if (d.pi) { const it = palItems[+d.pi]; closePal(); return it && it.f(); }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.kyc) { const i = S.intake.find(x => x.id === t.dataset.id); snap(); i.kyc[t.dataset.kyc] = t.checked; log('تحديث قائمة اعرف عميلك', i.id, true, t.dataset.kyc); return commit(); }
  if (t.dataset.dldone) { const [mid, did] = t.dataset.dldone.split('|'); const m = findMatter(mid); const x = m.deadlines.find(y => y.id === did); snap(); x.done = true; log('إنجاز موعد', mid, true, x.t); return commit('أُنجز: ' + x.t); }
  if (t.dataset.evc) { const [eid, k] = t.dataset.evc.split('|'); const ev = S.events.find(x => x.id === eid); snap(); ev.checks[k] = t.checked; log('تحديث تجهيز فعالية', ev.title, true, k); return commit(); }
});
$('#ov').addEventListener('click', e => { if (e.target.id === 'ov') closeDlg(); });
$('#palOv').addEventListener('click', e => { if (e.target.id === 'palOv') closePal(); });
$('#openPal').onclick = openPal;
$('#palIn').oninput = e => palSearch(e.target.value);
$('#palIn').onkeydown = e => {
  if (e.key === 'ArrowDown') { palIdx = Math.min(palItems.length - 1, palIdx + 1); drawPal(); e.preventDefault(); }
  if (e.key === 'ArrowUp') { palIdx = Math.max(0, palIdx - 1); drawPal(); e.preventDefault(); }
  if (e.key === 'Enter') { const it = palItems[palIdx]; closePal(); it && it.f(); }
};
document.addEventListener('keydown', e => {
  if ($('#lockOv').classList.contains('on')) return;
  if (presOn()) { if (['ArrowLeft', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); pIdx++; drawPres(); } else if (['ArrowRight', 'PageUp'].includes(e.key)) { e.preventDefault(); pIdx--; drawPres(); } else if (e.key === 'Escape') closePres(); return; }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openPal(); }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); undo(); }
  if (e.key === 'Escape') { closeDlg(); closePal(); }
});
$('#role').innerHTML = Object.entries(ROLES).map(([k, r]) => `<option value="${k}">${r.n}</option>`).join('');
$('#role').onchange = e => switchRole(e.target.value);
function route() { const h = location.hash.slice(1); cur = VIEWS.some(v => v[0] === h) ? h : 'dash'; closeDlg(); render(); window.scrollTo(0, 0); runPend(); }
window.addEventListener('hashchange', route);
function tickToday() { $('#today').textContent = dG(today()) + ' · ' + dH(today()); }

S = load();
upgrade();
try { applyTheme(localStorage.getItem('mihwar-theme') || 'auto'); } catch (e) { applyTheme('auto'); }
runRules(false);
tickToday();
route();
if (Object.keys(S.pins || {}).length) lockNow();
let lastDay = today();
const ticker = setInterval(() => { const n = runRules(false); if (today() !== lastDay) { lastDay = today(); tickToday(); } if (n && !$('#ov').classList.contains('on')) render(); }, 60000);
