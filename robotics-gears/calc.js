/* Shared calculator for the final exam and the practice page.
   FXCalc.init({ hist: () => array, save: () => {} })  then  FXCalc.show(true|false) to show/hide the button. */
(function(){
const ESC = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
let H = () => [], SAVE = () => {};
function init(opts){
  H = opts.hist; SAVE = opts.save || (() => {});
  const st = document.createElement('style'); st.textContent = '.calcbtn{position:fixed;right:16px;bottom:16px;z-index:40;box-shadow:0 4px 14px rgba(0,0,0,.25)}\n.calc{position:fixed;right:16px;bottom:76px;z-index:41;width:min(340px,calc(100vw - 32px));max-height:calc(100vh - 100px);overflow:auto;background:var(--surface);border:2px solid var(--line);border-radius:16px;padding:12px;display:grid;gap:8px;box-shadow:0 10px 30px rgba(0,0,0,.3)}\n.calc .ctop{display:flex;justify-content:space-between;align-items:center}\n.calc input{font:600 1.25rem/1.2 var(--body);text-align:right;padding:10px}\n.calc .cres{text-align:right;font:800 1.5rem var(--display);min-height:1.6em;color:var(--accent);word-break:break-all}\n.calc .keys{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}\n.calc .keys button{padding:10px 0;font-size:1.1rem;background:var(--bg);color:var(--ink);border:2px solid var(--line)}\n.calc .keys button.op{background:var(--accent-soft)}\n.calc .keys button.eq{background:var(--accent);color:#fff;border-color:var(--accent)}\n.calc .hist{display:grid;gap:4px;max-height:220px;overflow:auto}\n.calc .hrow{display:grid;grid-template-columns:28px 1fr;gap:6px;align-items:center;border:1px solid var(--line);border-radius:8px;padding:4px 6px;font-size:.92rem}\n.calc .hrow button{padding:0;background:none;color:var(--muted);font-size:1.1rem;line-height:1}\n.calc .hrow button.on{color:#e0a400}\n.calc .hrow span{cursor:pointer;text-align:right}\n.calc .hrow small{display:block;color:var(--muted)}\n@media print{.calc,.calcbtn{display:none}}\n';
  document.head.appendChild(st);
  const box = document.createElement('div'); box.innerHTML = '<button class="calcbtn hidden" id="calcbtn" aria-expanded="false" aria-controls="calc">Calculator</button>\n<section class="calc hidden" id="calc" aria-label="Calculator">\n  <div class="ctop"><b>Calculator</b><button class="secondary" id="calcx" style="padding:4px 12px;font-size:.9rem">Close</button></div>\n  <input id="cin" inputmode="decimal" autocomplete="off" spellcheck="false" placeholder="Type, use the number pad, or tap" aria-label="Calculation">\n  <div class="cres" id="cres" aria-live="polite"></div>\n  <div class="keys" id="ckeys"></div>\n  <div class="ctop"><span class="muted small">History (★ keeps one at the top; tap one to reuse it)</span></div>\n  <div class="hist" id="chist"></div>\n</section>';
  while (box.firstChild) document.body.appendChild(box.firstChild);
  const esc = ESC;
/* ---------- built-in calculator (history is saved with this attempt) ---------- */
const cbtn = document.getElementById('calcbtn'), cbox = document.getElementById('calc'), cin = document.getElementById('cin'), cres = document.getElementById('cres');
const KEYS = ['7','8','9','÷','4','5','6','×','1','2','3','−','0','.','=','+','(',')','π','⌫','C','x²','√','%'];
document.getElementById('ckeys').innerHTML = KEYS.map(k => `<button type="button" class="${'÷×−+%'.includes(k)?'op':k==='='?'eq':''}" data-k="${k}">${k}</button>`).join('');
function calcEval(src){
  let e = src.replace(/×/g,'*').replace(/÷/g,'/').replace(/−/g,'-').replace(/,/g,'').replace(/π/g,'(Math.PI)')
             .replace(/√\s*\(/g,'Math.sqrt(').replace(/√\s*([0-9.]+)/g,'Math.sqrt($1)').replace(/\^/g,'**').replace(/²/g,'**2');
  if (/[^0-9+\-*/().\s%]/.test(e.replace(/Math\.(PI|sqrt)/g,''))) throw new Error('bad');
  e = e.replace(/([0-9.)]+)\s*%/g, '($1/100)');
  e = e.replace(/(\d|\))\s*\(/g, '$1*(').replace(/\)\s*(\d)/g, ')*$1');
  const v = Function('"use strict";return (' + e + ')')();
  if (typeof v !== 'number' || !isFinite(v)) throw new Error('bad');
  return +v.toPrecision(10);
}
const fmtN = v => Math.abs(v) >= 1e6 || (Math.abs(v) < 1e-4 && v !== 0) ? v.toExponential(4) : v.toLocaleString('en-US', { maximumFractionDigits: 6 });
function calcHist(){
  const h = H();
  const order = h.map((x,i)=>[x,i]).sort((a,b)=> (b[0].star?1:0)-(a[0].star?1:0) || b[1]-a[1]);
  document.getElementById('chist').innerHTML = order.length ? order.map(([x,i]) => `<div class="hrow"><button type="button" class="${x.star?'on':''}" data-star="${i}" aria-label="${x.star?'Unstar':'Star'}">${x.star?'★':'☆'}</button><span data-use="${i}"><small>${esc(x.e)} =</small><b>${fmtN(x.v)}</b></span></div>`).join('') : '<span class="muted small">No calculations yet.</span>';
}
function calcDo(){
  const src = cin.value.trim(); if (!src) return;
  try { const v = calcEval(src); cres.textContent = '= ' + fmtN(v); const h = H(); h.push({ e: src, v }); if (h.length > 60) { const k = h.findIndex(x=>!x.star); if (k >= 0) h.splice(k,1); } SAVE(); calcHist(); cin.value = String(v); }
  catch(e){ cres.textContent = 'Check that calculation'; }
}
document.getElementById('ckeys').onclick = e => {
  const k = e.target.dataset && e.target.dataset.k; if (!k) return;
  if (k === '=') return calcDo();
  if (k === 'C') { cin.value = ''; cres.textContent = ''; return; }
  if (k === '⌫') { cin.value = cin.value.slice(0,-1); return; }
  cin.value += k === 'x²' ? '²' : k === '√' ? '√(' : k;
};
cin.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); calcDo(); } });
// Keyboard and number pad work whenever the calculator is open, even if the typing box is not selected.
document.addEventListener('keydown', e => {
  if (cbox.classList.contains('hidden') || e.ctrlKey || e.metaKey || e.altKey) return;
  // number pad digits work even with Num Lock off
  const pad = /^Numpad\d$/.test(e.code) ? e.code.slice(6) : e.code === 'NumpadDecimal' ? '.' : null;
  const k = pad || e.key;
  if (e.target === cin) {
    if (pad && e.key !== pad) { e.preventDefault(); cin.value += pad; }
    else if (k === 'Escape') { cin.value = ''; cres.textContent = ''; }
    return;
  }
  if (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
  if (/^[0-9.+\-*/()%^]$/.test(k)) { e.preventDefault(); cin.value += k; cin.focus(); }
  else if ((k === 'Enter' && !(e.target && e.target.tagName === 'BUTTON')) || k === '=') { e.preventDefault(); calcDo(); }
  else if (k === 'Backspace') { e.preventDefault(); cin.value = cin.value.slice(0, -1); }
  else if (k === 'Escape' || k === 'Delete') { cin.value = ''; cres.textContent = ''; }
});
document.getElementById('chist').onclick = e => {
  const t = e.target.closest('[data-star],[data-use]'); if (!t) return;
  if (t.dataset.star) { const x = H()[+t.dataset.star]; x.star = !x.star; SAVE(); calcHist(); }
  else { cin.value += String(H()[+t.dataset.use].v); cin.focus(); }
};
function calcOpen(on){ cbox.classList.toggle('hidden', !on); cbtn.setAttribute('aria-expanded', on); cbtn.textContent = on ? 'Hide calculator' : 'Calculator'; if (on) { calcHist(); cin.focus(); } }
cbtn.onclick = () => calcOpen(cbox.classList.contains('hidden'));
document.getElementById('calcx').onclick = () => calcOpen(false);


  window.FXCalc.show = on => { cbtn.classList.toggle('hidden', !on); if (!on) calcOpen(false); };
  window.FXCalc.refresh = () => { if (!cbox.classList.contains('hidden')) calcHist(); };
}
window.FXCalc = { init, show(){}, refresh(){} };
})();
