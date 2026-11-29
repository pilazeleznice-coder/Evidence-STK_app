const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');

const window={};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../purchase-list.js'),'utf8'),{window,Intl,URL,Date});
const purchase=window.STKPurchase;
const row={name:'Řemen <A>',type:'Řemeny',spec:'SPA 1250',machines:'Pila › Motor',stock:1,needed:3,buy:3,unit:'ks',price:200,status:'Aktivní',links:[{name:'Dodavatel',url:'https://example.com/dil'}],note:'Pohon',codes:'48271936'};

test('purchase quantity starts at the repair requirement and estimated price uses the chosen quantity',()=>{
 assert.equal(purchase.suggested({needed:3,stock:1}),3);
 assert.equal(purchase.suggested({needed:0.5,stock:2,unit:'l'}),0.5);
 assert.deepEqual({...purchase.totals([row,{...row,buy:1,price:null}])},{priced:1,amount:600});
});

test('CSV keeps Czech decimals and supplier details, and neutralizes spreadsheet formulas',()=>{
 const csv=purchase.csv([row,{...row,name:'=HYPERLINK("bad")',buy:0.5,unit:'l',price:null,links:[{name:'Neplatný',url:'javascript:alert(1)'}]}]);
 assert.match(csv,/^\ufeff"Díl";/);
 assert.match(csv,/"Pila › Motor";"1";"3";"3";"ks";"200"/);
 assert.match(csv,/"https:\/\/example\.com\/dil"/);
 assert.match(csv,/"'=HYPERLINK\(""bad""\)"/);
 assert.doesNotMatch(csv,/javascript:/);
});

test('print view escapes part names and includes quantities, machines and supplier links',()=>{
 const html=purchase.printHtml([row],new Date('2026-11-29T12:00:00Z'));
 assert.match(html,/Řemen &lt;A&gt;/);
 assert.match(html,/Pila › Motor/);
 assert.match(html,/Na opravu: <b>3 ks<\/b>/);
 assert.match(html,/KOUPIT<\/span><strong>3 ks/);
 assert.match(html,/href="https:\/\/example\.com\/dil"/);
 assert.doesNotMatch(html,/Řemen <A>/);
});
