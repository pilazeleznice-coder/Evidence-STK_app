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
   const summary={textContent:''},buttons=[{disabled:false},{disabled:false}],filters={machine:{value:''},section:{value:'',disabled:true,innerHTML:''},type:{value:''},stock:{value:''},search:{value:''},visible:{textContent:''},empty:{hidden:true}};
   dialog={innerHTML:'',open:false,scrollTop:0,dataset:{},rows:[],summary,buttons,filters,listeners:{},setAttribute(){},addEventListener(type,fn){this.listeners[type]=fn;},showModal(){this.open=true;},querySelector(selector){const match=selector.match(/^\[data-purchase-filter="(\w+)"\]$/);return match?filters[match[1]]:selector==='[data-purchase-search]'?filters.search:selector==='[data-purchase-visible]'?filters.visible:selector==='[data-purchase-empty]'?filters.empty:selector==='[data-purchase-summary]'?summary:selector==='[data-error]'?{hidden:true}:{focus(){}};},querySelectorAll(selector){return selector==='[data-purchase-row]'?this.rows:selector==='[data-purchase-filter],[data-purchase-search]'?[filters.machine,filters.section,filters.type,filters.stock,filters.search]:selector.includes('purchase-csv')?buttons:[];}};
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
test('purchase filters by machine, section, type and stock while keeping checked items',async()=>{
 const ui=moduleWithDom();
 const parts=[
  {id:'p1',name:'Řemen',typeId:'type:belts',machineIds:['m1'],sectionIds:['s1'],stock:0,needed:2,unit:'ks',status:'active',links:[],barcodes:[]},
  {id:'p2',name:'Olej',typeId:'type:oils',machineIds:['m2'],sectionIds:['s2'],stock:5,needed:1,unit:'l',status:'ordered',links:[],barcodes:[]}
 ];
 ui.api.setSnapshot({parts,partCategories:[{id:'m1',kind:'machine',name:'Pila'},{id:'m2',kind:'machine',name:'Kompresor'},{id:'s1',kind:'section',machineId:'m1',name:'Motor'},{id:'s2',kind:'section',machineId:'m2',name:'Hydraulika'}],vehicles:[]});
 ui.api.render(ui.root);
 assert.match(ui.root.innerHTML,/class="parts-primary-actions"/);
 assert.match(ui.root.innerHTML,/data-action="new-part"/);
 ui.click('purchase-list');
 assert.match(ui.dialog().innerHTML,/data-purchase-filter="machine"/);
 const checked={checked:true},quantity={value:'2'};
 const row=id=>({dataset:{purchaseRow:id},hidden:false,querySelector(selector){return selector==='[data-purchase-check]'?checked:quantity;}});
 const first=row('p1'),second=row('p2');ui.dialog().rows.push(first,second);
 const change=async(kind,value)=>{const field=ui.dialog().filters[kind];field.value=value;field.dataset={purchaseFilter:kind};await ui.dialog().listeners.change({target:{...field,matches:selector=>selector==='[data-purchase-filter]'}});};
 await change('machine','m1');assert.equal(first.hidden,false);assert.equal(second.hidden,true);
 assert.match(ui.dialog().filters.section.innerHTML,/Motor/);
 assert.doesNotMatch(ui.dialog().filters.section.innerHTML,/Hydraulika/);
 await change('section','s1');assert.equal(first.hidden,false);assert.equal(second.hidden,true);
 await change('type','type:oils');assert.equal(first.hidden,true);assert.equal(second.hidden,true);
 await change('type','');await change('stock','out');assert.equal(first.hidden,false);assert.equal(second.hidden,true);
 assert.equal(checked.checked,true);
 assert.equal(ui.dialog().filters.visible.textContent,'Zobrazeno 1 z 2 dílů');
 await ui.dialog().listeners.click({target:{closest(){return {dataset:{action:'purchase-clear'}};}}});
 assert.equal(first.hidden,false);assert.equal(second.hidden,false);
 assert.equal(checked.checked,true);
});
