const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

function moduleWithDom(){
 let dialog;const handlers={};
 const document={
  addEventListener(type,fn){handlers[type]=fn;},
  body:{append(){}},
  createElement(){
   const summary={textContent:''},buttons=[{disabled:false},{disabled:false}];
   dialog={innerHTML:'',open:false,scrollTop:0,dataset:{},rows:[],summary,buttons,listeners:{},setAttribute(){},addEventListener(type,fn){this.listeners[type]=fn;},showModal(){this.open=true;},querySelector(selector){return selector==='[data-purchase-summary]'?summary:selector==='[data-error]'?{hidden:true}:{focus(){}};},querySelectorAll(selector){return selector==='[data-purchase-row]'?this.rows:selector.includes('purchase-csv')?buttons:[];}};
   return dialog;
  }
 };
 const window={};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../purchase-list.js'),'utf8'),{window,Intl,URL,Date});
 const code=fs.readFileSync(path.join(__dirname,'../parts-module.js'),'utf8');
 vm.runInNewContext(code,{document,window,structuredClone,Intl,URL,crypto:globalThis.crypto});
 const result={textContent:'',innerHTML:''},cards={innerHTML:''};
 const root={innerHTML:'',isConnected:false,querySelector(selector){return selector==='[data-parts-cards]'?cards:result;}};
 return {api:window.STKParts,root,cards,dialog:()=>dialog,click:action=>handlers.click({target:{closest(){return {dataset:{action}};}}})};
}

test('machine choices and filters use only categories added to the parts inventory',()=>{
 const ui=moduleWithDom();
 const vehicles=[{id:'v1',name:'Traktor STK',spz:'A1'}];
 const partCategories=[{id:'m1',kind:'machine',name:'Kompresor dílny'}];
 ui.api.setSnapshot({vehicles,partCategories,parts:[]});
 ui.api.render(ui.root);
 assert.match(ui.root.innerHTML,/Kompresor dílny/);
 assert.doesNotMatch(ui.root.innerHTML,/Traktor STK|vehicle:v1/);
 assert.match(ui.root.innerHTML,/samostatně přidaná zařízení/);
 ui.api.form();
 assert.match(ui.dialog().innerHTML,/Kompresor dílny/);
 assert.doesNotMatch(ui.dialog().innerHTML,/Traktor STK|vehicle:v1/);
});
test('litres remain selected and appear on the stock card',()=>{
 const ui=moduleWithDom();
 const part={id:'oil',name:'Hydraulický olej',typeId:'type:oils',machineIds:[],stock:2.75,needed:0.5,unit:'l',status:'active',links:[],barcodes:[]};
 ui.api.setSnapshot({parts:[part],partCategories:[],vehicles:[]});ui.api.render(ui.root);
 assert.match(ui.cards.innerHTML,/2,75 l/);assert.match(ui.cards.innerHTML,/0,5 l/);
 ui.api.form('oil');assert.match(ui.dialog().innerHTML,/<option value="l" selected>Litry \(l\)<\/option>/);
 assert.match(ui.dialog().innerHTML,/name="stock" value="2.75"[^>]*step="0.001"/);
});

test('an older vehicle link remains visible and selected only on its existing part',()=>{
 const ui=moduleWithDom();
 const part={id:'p1',name:'Řemen',typeId:'type:belts',machineIds:['vehicle:v1','m1'],stock:1,needed:1,status:'active',links:[],barcodes:[]};
 ui.api.setSnapshot({vehicles:[{id:'v1',name:'Traktor STK',spz:'A1'}],partCategories:[{id:'m1',kind:'machine',name:'Kompresor dílny'}],parts:[part]});
 ui.api.render(ui.root);
 assert.doesNotMatch(ui.root.innerHTML,/Traktor STK/);
 assert.match(ui.cards.innerHTML,/Původní vazba STK: Traktor STK/);
 ui.api.form('p1');
 assert.match(ui.dialog().innerHTML,/Starší přiřazení tohoto dílu/);
 assert.match(ui.dialog().innerHTML,/value="vehicle:v1" checked/);
});
test('machine sections appear only under their parent and are shown on the card and filter',()=>{
 const ui=moduleWithDom();
 const part={id:'belt',name:'Řemen motoru',typeId:'type:belts',machineIds:['m1'],sectionIds:['s1'],stock:2,needed:1,status:'active',links:[],barcodes:[]};
 ui.api.setSnapshot({vehicles:[],partCategories:[
  {id:'m1',kind:'machine',name:'Pila'}, {id:'m2',kind:'machine',name:'Kompresor'},
  {id:'s1',kind:'section',machineId:'m1',name:'Motor'},
  {id:'s2',kind:'section',machineId:'m2',name:'Hydraulika'}],parts:[part]});
 ui.api.render(ui.root);
 assert.match(ui.root.innerHTML,/Přidat sekci stroje/);
 assert.match(ui.root.innerHTML,/Sekce stroje<select data-filter="section" disabled/);
 assert.match(ui.cards.innerHTML,/Pila › Motor/);
 ui.api.form('belt');
 assert.match(ui.dialog().innerHTML,/Sekce vybraných strojů/);
 assert.match(ui.dialog().innerHTML,/name="sectionId" value="s1" checked/);
 assert.doesNotMatch(ui.dialog().innerHTML,/name="sectionId" value="s2"/);
});
test('purchase list starts unchecked and offers needed quantity, stock, supplier and export controls',async()=>{
 const ui=moduleWithDom();
 ui.api.setSnapshot({parts:[{id:'p1',name:'Řemen',typeId:'type:belts',machineIds:['m1'],sectionIds:['s1'],spec:'SPA 1250',needed:2,stock:1,price:210,unit:'ks',status:'active',links:[{name:'Dodavatel',url:'https://example.com'}],barcodes:[]}],partCategories:[{id:'m1',kind:'machine',name:'Pila'},{id:'s1',kind:'section',machineId:'m1',name:'Motor'}],vehicles:[]});
 ui.click('purchase-list');
 const html=ui.dialog().innerHTML;
 assert.match(html,/Nákupní seznam/);
 assert.match(html,/type="checkbox" data-purchase-check id="purchase-p1" aria-label/);
 assert.match(html,/value="2" min="1" step="1" aria-label="Koupit Řemen/);
 assert.match(html,/Potřebné na opravu: 2 ks/);
 assert.match(html,/Na skladě: 1 ks/);
 assert.match(html,/Pila › Motor/);
 assert.match(html,/href="https:\/\/example\.com\/"/);
 assert.equal(ui.dialog().buttons[0].disabled,true);
 const checked={checked:true},quantity={value:'3'};
 ui.dialog().rows.push({dataset:{purchaseRow:'p1'},querySelector(selector){return selector==='[data-purchase-check]'?checked:quantity;}});
 await ui.dialog().listeners.change({target:{name:'purchase',matches:selector=>selector==='[data-purchase-check],[data-purchase-quantity]'}});
 assert.match(ui.dialog().summary.textContent,/Vybráno 1 položka/);
 assert.match(ui.dialog().summary.textContent,/630,00/);
 assert.equal(ui.dialog().buttons[0].disabled,false);
});
