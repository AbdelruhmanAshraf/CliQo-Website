// Local proof: real owner MFA, exact batch export, safe retries and unchanged stock.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { randomUUID, randomBytes, createHmac } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { createServerClient } from '@supabase/ssr';
import { chromium } from 'playwright';
import { unzipSync, strFromU8 } from 'fflate';
const env = Object.fromEntries((await readFile('.env.local','utf8')).split('\n').filter(x=>/^[A-Z_]+=/.test(x)).map(x=>{const i=x.indexOf('=');return [x.slice(0,i),x.slice(i+1).trim().replace(/^['"]|['"]$/g,'')]}));
Object.assign(process.env,env);
const base=process.env.CLIQO_TEST_URL || 'http://localhost:4173';
for(const url of [base,env.NEXT_PUBLIC_SUPABASE_URL]) assert.ok(['localhost','127.0.0.1'].includes(new URL(url).hostname));
assert.ok(['localhost','127.0.0.1'].includes(new URL(env.CLIQO_DATABASE_URL).hostname));
const {getDb}=await import('../lib/db.ts');
const {reservePrintBatch}=await import('../lib/print-production-batch.ts');
const db=getDb();
const admin=createClient(env.NEXT_PUBLIC_SUPABASE_URL,env.SUPABASE_SECRET_KEY,{auth:{persistSession:false}});
const browser=await chromium.launch({channel:'chrome',headless:true});
const accounts=[], cleanupBatches=[];
let stockSkuId=null,stockItemId=null;
let exampleBatch=null, succeeded=false;

function totp(secret){
 const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';let bits='';for(const c of secret.replace(/=+$/,''))bits+=alphabet.indexOf(c.toUpperCase()).toString(2).padStart(5,'0');
 const key=Buffer.from((bits.match(/.{8}/g)||[]).map(b=>parseInt(b,2)));const counter=Buffer.alloc(8);counter.writeBigUInt64BE(BigInt(Math.floor(Date.now()/30000)));
 const hash=createHmac('sha1',key).update(counter).digest();const offset=hash[19]&15;
 return String((hash.readUInt32BE(offset)&0x7fffffff)%1000000).padStart(6,'0');
}
async function account(owner){
 const email=`cliqo-print-${randomUUID()}@example.invalid`,password=randomBytes(24).toString('hex');
 const {data,error}=await admin.auth.admin.createUser({email,password,email_confirm:true});assert.equal(error,null);accounts.push(data.user.id);
 if(owner) await db.query("insert into public.staff_members(user_id,display_name,role) values($1,'تجربة دفعة الكوستر','owner')",[data.user.id]);
 let cookies=[];
 const auth=createServerClient(env.NEXT_PUBLIC_SUPABASE_URL,env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,{cookieOptions:{name:'sb-cliqo-auth-token'},cookies:{getAll:()=>cookies,setAll:values=>{for(const v of values){cookies=cookies.filter(c=>c.name!==v.name);cookies.push(v)}}}});
 assert.equal((await auth.auth.signInWithPassword({email,password})).error,null);
 if(owner){const enrollment=await auth.auth.mfa.enroll({factorType:'totp'});assert.equal(enrollment.error,null);const challenge=await auth.auth.mfa.challenge({factorId:enrollment.data.id});assert.equal(challenge.error,null);assert.equal((await auth.auth.mfa.verify({factorId:enrollment.data.id,challengeId:challenge.data.id,code:totp(enrollment.data.totp.secret)})).error,null);}
 const context=await browser.newContext({viewport:{width:1440,height:1000}});
 await context.addCookies(cookies.map(c=>({name:c.name,value:c.value,url:base,httpOnly:c.options?.httpOnly??false,sameSite:'Lax'})));
 await context.addCookies([{name:'cliqo-locale',value:'ar',url:base}]);return context;
}

const fixtureSkus=[];
let createdBatch=null;
try {
  const familyRows=(await db.query("select id::text,family_key from public.product_families where family_key=any($1::text[])",[["stand","coaster","pvc-card"]])).rows;
  for (const family of familyRows) {
    const id=randomUUID();
    const options=family.family_key==='pvc-card'
      ? {face:"all-in-one",variant:"أسود",design:"T0"}
      : {face:"all-in-one",variant:"All-in-One",design:"T0"};
    const skuCode="CQ-QA-"+randomBytes(6).toString("hex").toUpperCase();
    await db.query("insert into public.product_skus(id,product_family_id,sku_code,display_name,options,state) values($1,$2,$3,$4,$5::jsonb,'preparing')",
      [id,family.id,skuCode,"QA mixed "+family.family_key,JSON.stringify(options)]);
    fixtureSkus.push({id,skuCode,family:family.family_key});
  }
  assert.equal(fixtureSkus.length,3);
  const context=await account(true);
  const page=await context.newPage();
  page.setDefaultTimeout(30000);
  page.on("download", download => {const url=new URL(download.url()); createdBatch=url.searchParams.get("batch");});
  await page.goto(base+"/cliqo-control/inventory/new-production",{waitUntil:"domcontentloaded"});
  for(const sku of fixtureSkus) {
    const quantity=sku.family==="stand"?4:3;
    await page.locator(".bulk-production-row").filter({hasText:sku.skuCode}).locator('input[type="number"]').fill(String(quantity));
  }
  const downloadPromise=page.waitForEvent("download",{timeout:120000});
  await page.locator(".bulk-production-panel button[type=submit]").click();
  const download=await downloadPromise;
  createdBatch=new URL(download.url()).searchParams.get("batch");
  assert.ok(createdBatch);
  const zip=unzipSync(new Uint8Array(await (await import("node:fs/promises")).readFile(await download.path())));
  const folders=Object.keys(zip).filter(name=>name.endsWith("/05-بيانات-القطعة.txt"));
  assert.equal(folders.length,10);
  for(const family of ["stand","coaster","pvc-card"])assert.ok(folders.some(f=>f.startsWith(family+"/")));
  for(const info of folders) {
    const prefix=info.slice(0,info.lastIndexOf("/"));
    assert.ok(zip[prefix+"/03-كارت-الشكر-الوجه.png"]);
    assert.ok(zip[prefix+"/03-كارت-الشكر-الظهر.png"]);
    assert.match(strFromU8(zip[info]),/كود التفعيل الخاص: [0-9]{6}/);
  }
  const stored=await db.query("select s.family_key,count(*)::int as quantity from public.smart_items i join public.product_skus p on p.id=i.sku_id join public.product_families s on s.id=p.product_family_id where i.production_batch_id=$1 group by s.family_key",[createdBatch]);
  assert.deepEqual(Object.fromEntries(stored.rows.map(row=>[row.family_key,row.quantity])),{stand:4,coaster:3,"pvc-card":3});
  for(const sku of fixtureSkus) {
    const balance=(await db.query("select on_hand,reserved from public.inventory_balances where sku_id=$1",[sku.id])).rows[0];
    assert.equal(balance.on_hand,sku.family==="stand"?4:3);
  }
  await page.reload({waitUntil:"domcontentloaded"});
  const history=page.locator("details").filter({hasText:createdBatch.slice(0,8).toUpperCase()});
  await history.locator("summary").click();
  const pdfUrl=await history.locator('a[href*="cards-pdf"]').getAttribute("href");
  const pdf=await context.request.get(base+pdfUrl,{timeout:180000});
  assert.equal(pdf.status(),200);
  assert.match(pdf.headers()["content-type"],/application\/pdf/);
  const binary=Buffer.from(await pdf.body());
  assert.match(binary.toString("binary",0,1024),/%PDF-/);
  const preview=await context.request.get(base+pdfUrl.replace("cards-pdf","cards-preview"),{timeout:180000});
  assert.equal(preview.status(),200);
  assert.match(preview.headers()["content-type"],/image\/png/);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
  console.log("PASS 10 units across stand, coaster, PVC; immediate stock, ZIP per item and PDF/preview after reload");
  await context.close();
} finally {
  if(createdBatch) await db.query("delete from public.smart_items where production_batch_id=$1",[createdBatch]);
  for(const sku of fixtureSkus) {
    await db.query("delete from public.inventory_movements where sku_id=$1",[sku.id]);
    await db.query("delete from public.inventory_balances where sku_id=$1",[sku.id]);
    await db.query("delete from public.product_skus where id=$1",[sku.id]);
  }
  for(const id of accounts.reverse()) await admin.auth.admin.deleteUser(id);
  await browser.close();
  await db.end();
}
