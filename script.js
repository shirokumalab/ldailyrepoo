'use strict';
const $=id=>document.getElementById(id);
const weekdays='日月火水木金土';
const iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const fromISO=s=>new Date(s+'T12:00:00');
function comparison(s,i){const d=fromISO(s);d.setDate(d.getDate()-364*i);return iso(d);}
function parseNumber(raw,kind){const s=raw.normalize('NFKC').trim().replace(/^[¥￥]/,'').replace(/−/g,'-');if(!s||!(/^-?(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(s)))return null;const n=Number(s.replace(/,/g,''));return Number.isSafeInteger(n)&&(kind!=='count'||n>=0)?n:null;}
const fmt=n=>n.toLocaleString('ja-JP');
function grossRate(s,p){return s===0?null:(p/s*100).toFixed(2);}
const entries=[];
for(let i=0;i<3;i++){
 const tr=document.createElement('tr');
 // All markup below is a fixed application constant, never user input.
 tr.innerHTML='<td><strong class="year"></strong></td><td><input type="date" class="target" autocomplete="off"><small class="weekday"></small></td><td><input class="numeric" inputmode="numeric" autocomplete="off" spellcheck="false" placeholder="0"></td><td><input class="numeric" inputmode="numeric" autocomplete="off" spellcheck="false" placeholder="0"></td><td><input class="numeric" inputmode="numeric" autocomplete="off" spellcheck="false" placeholder="0"></td><td class="rate">—</td>';
 $('rows').append(tr);
 const target=tr.querySelector('.target'); const nums=[...tr.querySelectorAll('.numeric')];
 target.setAttribute('aria-label',`${i}年前の比較対象日`);target.disabled=i===0;
 nums.forEach((n,j)=>{n.setAttribute('aria-label',`${i}年前 ${['台数','売上','粗利'][j]}`);n.addEventListener('blur',()=>{const v=parseNumber(n.value,j===0?'count':'money');if(v!==null)n.value=fmt(v);render();});});
 entries.push({tr,target,nums});
}
function resetDates(){const s=$('reportDate').value;if(!s)return;entries.forEach((r,i)=>r.target.value=comparison(s,i));render();}
function render(){const s=$('reportDate').value;const d=fromISO(s);let valid=Boolean(s)&&!Number.isNaN(+d);let missing=0;let warning=false;const lines=[valid?`${d.getMonth()+1}/${d.getDate()} (${weekdays[d.getDay()]}) 名古屋`:' / () 名古屋',''];
 entries.forEach((r,i)=>{const year=valid?d.getFullYear()-i:'';r.tr.querySelector('.year').textContent=year+'年';const t=fromISO(r.target.value);const hasDate=Boolean(r.target.value)&&!Number.isNaN(+t);if(!hasDate){valid=false;missing++;}const mismatch=hasDate&&s&&(t.getDay()!==d.getDay()||t.getFullYear()!==year);warning=warning||Boolean(mismatch);r.tr.querySelector('.weekday').textContent=hasDate?weekdays[t.getDay()]+'曜日'+(mismatch?'・要確認':''):'';
 const vals=r.nums.map((n,j)=>{const v=parseNumber(n.value,j===0?'count':'money');n.setAttribute('aria-invalid',String(n.value.trim()!==''&&v===null));if(v===null){missing++;valid=false;}return v;});const [c,a,p]=vals;const rate=a===null||p===null?null:grossRate(a,p);r.tr.querySelector('.rate').textContent=rate===null?'—':rate+'%';
 const money=n=>n===null?'':'¥'+fmt(n);lines.push(`・${year}年　台数：${c===null?'':fmt(c)}台　売上：${money(a)}　粗利：${money(p)}　粗利率：${rate===null?(a===0&&p!==null?'算出不可':'%'):rate+'%'} (${r.target.value.replace(/-/g,'/')})`);});
 lines.push('','【赤字】',$('loss').value,'','【翌日休暇取得者】',$('holiday').value);$('preview').textContent=lines.join('\n');$('copy').disabled=!valid;$('status').textContent=valid?(warning?'入力完了・比較日を確認':'入力完了'):(missing?`未入力・不正な項目：${missing}件`:'報告日を確認');$('status').classList.toggle('ready',valid&&!warning);$('feedback').textContent='';}
function clearAll(){entries.forEach(r=>r.nums.forEach(n=>n.value=''));$('loss').value='';$('holiday').value='';$('reportDate').value=iso(new Date());resetDates();}
$('reportDate').addEventListener('change',resetDates);document.addEventListener('input',render);document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches('input.numeric')&&!e.isComposing){e.preventDefault();const fields=entries.flatMap(r=>r.nums).concat($('loss'));fields[fields.indexOf(e.target)+1]?.focus();}});
$('clear').addEventListener('click',()=>{if(confirm('入力内容をすべてクリアしますか？')){clearAll();entries[0].nums[0].focus();}});
$('copy').addEventListener('click',async()=>{if($('copy').disabled)return;try{await navigator.clipboard.writeText($('preview').textContent);$('feedback').textContent='コピーしました';}catch{const range=document.createRange();range.selectNodeContents($('preview'));const sel=window.getSelection();sel.removeAllRanges();sel.addRange(range);$('feedback').textContent='自動コピー不可：Ctrl+Cでコピーしてください';}});
window.addEventListener('pagehide',clearAll);window.addEventListener('pageshow',e=>{if(e.persisted)clearAll();});clearAll();
