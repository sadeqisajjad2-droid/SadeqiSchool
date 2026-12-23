/* SadeqiSchool local XLSX reader. No network/CDN dependency. Supports .xlsx files. */
(function(){
 'use strict';
 const decoder=new TextDecoder('utf-8');
 function findEOCD(view){
  const min=Math.max(0,view.byteLength-65557);
  for(let i=view.byteLength-22;i>=min;i--){if(view.getUint32(i,true)===0x06054b50)return i;}
  throw new Error('ساختار فایل XLSX معتبر نیست.');
 }
 async function inflateRaw(bytes){
  if(typeof DecompressionStream==='undefined')throw new Error('مرورگر از بازکردن فایل XLSX پشتیبانی نمی‌کند؛ Chrome یا Edge به‌روز استفاده کنید.');
  const ds=new DecompressionStream('deflate-raw');
  const stream=new Blob([bytes]).stream().pipeThrough(ds);
  return new Uint8Array(await new Response(stream).arrayBuffer());
 }
 async function unzip(buffer){
  const view=new DataView(buffer),eocd=findEOCD(view),count=view.getUint16(eocd+10,true),cdOffset=view.getUint32(eocd+16,true);
  let pos=cdOffset;const files=new Map();
  for(let n=0;n<count;n++){
   if(view.getUint32(pos,true)!==0x02014b50)throw new Error('فهرست داخلی XLSX خراب است.');
   const method=view.getUint16(pos+10,true),compressed=view.getUint32(pos+20,true),nameLen=view.getUint16(pos+28,true),extraLen=view.getUint16(pos+30,true),commentLen=view.getUint16(pos+32,true),localOffset=view.getUint32(pos+42,true);
   const name=decoder.decode(new Uint8Array(buffer,pos+46,nameLen));
   if(view.getUint32(localOffset,true)!==0x04034b50)throw new Error('بخش فشرده فایل XLSX معتبر نیست.');
   const ln=view.getUint16(localOffset+26,true),le=view.getUint16(localOffset+28,true),dataStart=localOffset+30+ln+le;
   const raw=new Uint8Array(buffer,dataStart,compressed);
   const content=method===0?raw:method===8?await inflateRaw(raw):null;
   if(!content)throw new Error('روش فشرده‌سازی فایل XLSX پشتیبانی نمی‌شود.');
   files.set(name,decoder.decode(content));
   pos+=46+nameLen+extraLen+commentLen;
  }
  return files;
 }
 function xml(files,path){const s=files.get(path);if(!s)throw new Error('بخش '+path+' در فایل Excel پیدا نشد.');return new DOMParser().parseFromString(s,'application/xml');}
 function colIndex(ref){let n=0;for(const c of (ref.match(/^[A-Z]+/i)||['A'])[0].toUpperCase())n=n*26+c.charCodeAt(0)-64;return n-1;}
 async function read(buffer){
  const files=await unzip(buffer);
  const wb=xml(files,'xl/workbook.xml'),rels=xml(files,'xl/_rels/workbook.xml.rels');
  const sheet=wb.getElementsByTagName('sheet')[0];if(!sheet)throw new Error('هیچ کاربرگی در فایل Excel وجود ندارد.');
  const rid=sheet.getAttribute('r:id');
  const rel=[...rels.getElementsByTagName('Relationship')].find(x=>x.getAttribute('Id')===rid);
  if(!rel)throw new Error('مسیر کاربرگ Excel پیدا نشد.');
  let target=rel.getAttribute('Target').replace(/^\//,'');if(!target.startsWith('xl/'))target='xl/'+target.replace(/^\.\//,'');
  const shared=files.has('xl/sharedStrings.xml')?xml(files,'xl/sharedStrings.xml'):null;
  const strings=shared?[...shared.getElementsByTagName('si')].map(si=>[...si.getElementsByTagName('t')].map(t=>t.textContent).join('')):[];
  const doc=xml(files,target),rows=[];
  for(const row of [...doc.getElementsByTagName('row')]){
   const cells=[];
   for(const c of [...row.children].filter(x=>x.localName==='c')){
    const idx=colIndex(c.getAttribute('r')||'A1'),type=c.getAttribute('t');let value='';
    if(type==='inlineStr')value=[...c.getElementsByTagName('t')].map(t=>t.textContent).join('');
    else{const v=c.getElementsByTagName('v')[0];value=v?v.textContent:'';if(type==='s')value=strings[Number(value)]??'';else if(type==='b')value=value==='1';}
    cells[idx]=value;
   }
   rows.push(cells.map(v=>v??''));
  }
  return rows;
 }
 window.SadeqiXlsxReader={read};
})();
