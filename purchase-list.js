/* Read-only purchase-list exports for the parts inventory. */
(function(){
'use strict';
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const format=(value,digits=3)=>new Intl.NumberFormat('cs-CZ',{maximumFractionDigits:digits}).format(value);
const money=value=>new Intl.NumberFormat('cs-CZ',{style:'currency',currency:'CZK'}).format(value);
const validLink=url=>{try{const value=new URL(url);return ['https:','http:'].includes(value.protocol)?value.href:null;}catch{return null;}};
const date=now=>new Intl.DateTimeFormat('cs-CZ',{day:'numeric',month:'long',year:'numeric'}).format(now);
function suggested(part){return part.needed;}
function totals(rows){const priced=rows.filter(row=>row.price!=null);return {priced:priced.length,amount:priced.reduce((sum,row)=>sum+row.buy*row.price,0)};}
function csv(rows){
 const headers=['Díl','Druh dílu','Odborné značení','Zařízení a sekce','Na skladě','Na opravu','Koupit','Jednotka','Poslední cena za jednotku (Kč)','Stav','Dodavatelé','Odkazy','Poznámka','Čárové kódy'];
 const cell=value=>{let text=String(value??'');if(/^[\s\u0000-\u001f]*[=+@-]/.test(text))text="'"+text;return '"'+text.replace(/"/g,'""')+'"';};
 const number=value=>value==null?'':format(value,3);
 const lines=[headers,...rows.map(row=>[
  row.name,row.type,row.spec,row.machines,number(row.stock),number(row.needed),number(row.buy),row.unit,
  row.price==null?'':number(row.price),row.status,row.links.map(link=>link.name||link.url).join(' | '),
  row.links.map(link=>validLink(link.url)||'').filter(Boolean).join(' | '),row.note,row.codes
 ])];
 return '\ufeff'+lines.map(line=>line.map(cell).join(';')).join('\r\n')+'\r\n';
}
function printHtml(rows,now=new Date()){
 const total=totals(rows);
 const cards=rows.map((row,index)=>{
  const links=row.links.map(link=>{const url=validLink(link.url);return url?`<a href="${esc(url)}">${esc(link.name||url)}</a>`:'';}).filter(Boolean).join(' · ');
  return `<article class="item"><div class="item-head"><div><small>${index+1}. ${esc(row.type)}${row.status==='Aktivní'?'':' · '+esc(row.status)}</small><h2>${esc(row.name)}</h2><p>${esc(row.spec||'Bez označení')}</p></div><div class="buy"><span>KOUPIT</span><strong>${esc(format(row.buy))} ${esc(row.unit)}</strong></div></div><p class="machine">${esc(row.machines||'Bez přiřazeného zařízení')}</p><div class="facts"><span>Na skladě: <b>${esc(format(row.stock))} ${esc(row.unit)}</b></span><span>Na opravu: <b>${esc(format(row.needed))} ${esc(row.unit)}</b></span><span>Poslední cena: <b>${row.price==null?'—':esc(money(row.price))+' / '+esc(row.unit)}</b></span></div>${links?`<p class="supplier">Dodavatelé: ${links}</p>`:''}${row.note?`<p class="note">Poznámka: ${esc(row.note)}</p>`:''}${row.codes?`<p class="note">Kód: ${esc(row.codes)}</p>`:''}</article>`;
 }).join('');
 return `<!doctype html><html lang="cs"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Nákupní seznam · Pila Železnice</title><style>
@page{size:A4;margin:14mm}*{box-sizing:border-box}body{font:14px/1.45 system-ui,Arial,sans-serif;color:#21392b;max-width:900px;margin:0 auto;padding:24px;background:#f5f7f2}h1{font-size:27px;margin:6px 0}h2{font-size:17px;margin:3px 0}.top{border-bottom:3px solid #176039;padding-bottom:14px;margin-bottom:18px}.brand{font-size:12px;font-weight:800;letter-spacing:.13em;color:#176039}.sub{color:#647568;margin:0}.item{background:#fff;border:1px solid #d9e5d8;border-radius:10px;padding:14px 17px;margin:0 0 12px;break-inside:avoid;page-break-inside:avoid}.item-head{display:flex;justify-content:space-between;gap:14px}.item-head small{font-weight:700;color:#627967}.item p{margin:3px 0;overflow-wrap:anywhere}.buy{text-align:right;white-space:nowrap}.buy span{display:block;font-size:10px;font-weight:800;letter-spacing:.08em;color:#6a7c6a}.buy strong{font-size:18px;color:#155a34}.machine{color:#2d6941}.facts{display:flex;flex-wrap:wrap;gap:6px 22px;border-top:1px solid #e5eee3;padding-top:8px;margin-top:9px;font-size:12px}.supplier,.note{font-size:12px;color:#516554;margin-top:9px!important}.supplier a{color:#176039}.summary{font-size:13px;margin:18px 0}.toolbar{display:flex;justify-content:flex-end;margin-bottom:15px}.toolbar button{border:0;border-radius:8px;background:#145a35;color:white;padding:10px 16px;font:inherit;cursor:pointer}@media print{body{background:white;margin:0;padding:0;max-width:none}.toolbar{display:none}.item{box-shadow:none}a{color:#176039;text-decoration:underline}}
 </style></head><body><div class="toolbar"><button type="button" onclick="window.print()">Tisk / Uložit jako PDF</button></div><header class="top"><div class="brand">PILA ŽELEZNICE · CENTRÁLNÍ EVIDENCE</div><h1>Nákupní seznam</h1><p class="sub">${esc(date(now))} · ${rows.length} ${rows.length===1?'položka':rows.length>=2&&rows.length<=4?'položky':'položek'}</p></header>${cards}<p class="summary">${total.priced?`Orientační součet podle posledních cen: <b>${esc(money(total.amount))}</b>. `:''}${total.priced<rows.length?'U některých položek není cena uvedena. ':''}Množství a dostupnost ověřte před objednáním.</p></body></html>`;
}
window.STKPurchase={suggested,totals,csv,printHtml};
})();
