'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
test('student order is block number, surname, given name, with numeric and comma-name support',()=>{
 const context=vm.createContext({Intl});
 vm.runInContext(fs.readFileSync(require('node:path').join(__dirname,'../public/js/student-directory.js'),'utf8'),context);
 const blocks=[{id:'b',code:'3102',program:'IT'},{id:'a',code:'3101',program:'IT'}];
 const rows=[{name:'Ana Abrigo',blockId:'b'},{name:'Zoe Gonzales',blockId:'a'},{name:'Garcia, Ana',blockId:'a'},{name:'Ben Garcia',blockId:'a'}];
 const sorted=context.SafeTapDirectory.sort(rows,blocks);
 assert.deepEqual(Array.from(sorted,s=>s.name),['Garcia, Ana','Ben Garcia','Zoe Gonzales','Ana Abrigo']);
 assert.equal(rows[0].name,'Ana Abrigo');
 assert.equal(context.SafeTapDirectory.surname({name:'Juan de la Cruz Jr.'}),'de la Cruz');
});
