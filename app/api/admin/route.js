import {NextResponse} from 'next/server';
import {createHmac,timingSafeEqual,randomUUID} from 'node:crypto';
export const runtime='nodejs';
export const dynamic='force-dynamic';
function valid(req){
 const header=req.headers.get('cookie')||'';
 const raw=req.cookies.get('ultimate_admin')?.value||header.split(';').map(x=>x.trim()).find(x=>x.startsWith('ultimate_admin='))?.slice('ultimate_admin='.length)||'';
 const parts=raw.split('.'),secret=process.env.PORTFOLIO_SESSION_SECRET;
 if(!secret||parts.length!==2)return false;
 const ts=Number(parts[0]);if(!Number.isFinite(ts)||Date.now()-ts>14400000||ts>Date.now()+60000)return false;
 const expected=createHmac('sha256',secret).update(parts[0]).digest('hex'),a=Buffer.from(parts[1]),b=Buffer.from(expected);
 return a.length===b.length&&timingSafeEqual(a,b);
}
function config(){
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,anon=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,secret=process.env.PORTFOLIO_RPC_SECRET;
 if(!url||!anon||!secret)throw new Error('Admin database connection is not configured');
 return {url:url.replace(/\/$/,''),headers:{apikey:anon,Authorization:'Bearer '+anon,'x-portfolio-admin':secret}};
}
async function request(path,{method='GET',body,headers={}}={}){
 const c=config();const r=await fetch(c.url+path,{method,headers:{...c.headers,...(body!==undefined?{'Content-Type':'application/json'}:{}),...headers},...(body!==undefined?{body:JSON.stringify(body)}:{}),cache:'no-store'});
 const raw=await r.text();let data;try{data=raw?JSON.parse(raw):null}catch{data={error:raw||'Invalid Supabase response'}}
 if(!r.ok)throw new Error(data?.message||data?.error_description||data?.error||('Supabase request failed: '+r.status));
 return data;
}
function errorResponse(e){return NextResponse.json({error:e?.message||'Admin operation failed'},{status:500});}
export async function GET(req){
 if(!valid(req))return NextResponse.json({error:'Unauthorized'},{status:401});
 try{
  const [projects,settings]=await Promise.all([request('/rest/v1/portfolio_projects?select=*&order=sort_order.asc'),request('/rest/v1/site_settings?select=*')]);
  return NextResponse.json({projects,settings});
 }catch(e){return errorResponse(e)}
}
export async function POST(req){
 if(!valid(req))return NextResponse.json({error:'Unauthorized'},{status:401});
 try{
  const body=await req.json();
  if(body.action==='save_project'){
   const p=body.project||{};const title=String(p.title||'').trim(),category=String(p.category||'').trim();
   if(!title||!category)return NextResponse.json({error:'Project title and service space are required'},{status:400});
   if(p.project_url){const u=new URL(p.project_url);if(!['http:','https:'].includes(u.protocol))return NextResponse.json({error:'Project links must use HTTP or HTTPS'},{status:400})}
   const row={title,category,description:String(p.description||''),cover_url:p.cover_url||null,project_url:p.project_url||null,featured:!!p.featured,published:p.published!==false,sort_order:Number.isFinite(Number(p.sort_order))?Number(p.sort_order):0,media:Array.isArray(p.media)?p.media:[],links:Array.isArray(p.links)?p.links:[],updated_at:new Date().toISOString()};
   const data=p.id?await request('/rest/v1/portfolio_projects?id=eq.'+encodeURIComponent(p.id),{method:'PATCH',body:row,headers:{Prefer:'return=representation'}}):await request('/rest/v1/portfolio_projects',{method:'POST',body:row,headers:{Prefer:'return=representation'}});
   const saved=Array.isArray(data)?data[0]:data;if(!saved)return NextResponse.json({error:'Project was not saved'},{status:500});return NextResponse.json(saved);
  }
  if(body.action==='delete_project'){
   const rows=await request('/rest/v1/portfolio_projects?id=eq.'+encodeURIComponent(body.id)+'&select=cover_url,media');
   const paths=new Set((rows?.[0]?.media||[]).map(m=>m.path).filter(Boolean));
   const cover=rows?.[0]?.cover_url;if(cover){const marker='/storage/v1/object/public/portfolio-media/';const i=cover.indexOf(marker);if(i>=0)paths.add(decodeURIComponent(cover.slice(i+marker.length).split('?')[0]));}
   if(paths.size)await request('/storage/v1/object/portfolio-media',{method:'DELETE',body:{prefixes:[...paths]}});
   await request('/rest/v1/portfolio_projects?id=eq.'+encodeURIComponent(body.id),{method:'DELETE'});return NextResponse.json({ok:true});
  }
  if(body.action==='save_setting'){
   const allowed=['brand_logo','services','social_links','whatsapp','brand','contact','social'];
   if(!allowed.includes(body.key))return NextResponse.json({error:'This setting cannot be changed'},{status:400});
   if(body.key==='services'&&(!Array.isArray(body.value)||body.value.some(x=>typeof x!=='string'||x.length>80)))return NextResponse.json({error:'Invalid services list'},{status:400});
   const data=await request('/rest/v1/site_settings?on_conflict=key',{method:'POST',body:{key:body.key,value:body.value,updated_at:new Date().toISOString()},headers:{Prefer:'resolution=merge-duplicates,return=representation'}});
   return NextResponse.json(Array.isArray(data)?data[0]:data);
  }
  if(body.action==='create_upload'){
   const filename=String(body.filename||'').replace(/[^a-zA-Z0-9._-]/g,'_').slice(0,120),type=String(body.contentType||''),size=Number(body.size||0);
   const allowed=/^(image\/(jpeg|png|webp|gif|svg\+xml)|video\/(mp4|webm))$/;
   if(!filename||!allowed.test(type)||!Number.isFinite(size)||size<=0||size>50*1024*1024)return NextResponse.json({error:'Unsupported file type or file exceeds 50 MB'},{status:400});
   const path=randomUUID()+'-'+filename;
   const signed=await request('/storage/v1/object/upload/sign/portfolio-media/'+path,{method:'POST',headers:{'x-upsert':'false'}});
   if(!signed?.token)return NextResponse.json({error:'Storage did not return an upload token'},{status:502});
   const c=config();const publicUrl=c.url+'/storage/v1/object/public/portfolio-media/'+path;
   return NextResponse.json({path,token:signed.token,url:publicUrl});
  }
  return NextResponse.json({error:'Unknown action'},{status:400});
 }catch(e){return errorResponse(e)}
}
export async function DELETE(req){return POST(req)}
