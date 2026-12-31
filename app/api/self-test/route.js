import {createClient} from '@supabase/supabase-js';
import {createHmac} from 'node:crypto';
export const dynamic='force-dynamic';
export async function GET(req){
 const token=new URL(req.url).searchParams.get('token');
 if(!token||token!==process.env.PORTFOLIO_SELF_TEST_KEY)return Response.json({error:'Not found'},{status:404});
 const origin='https://ultimate-ultimate-bbdd.vercel.app';
 const result={};
 try{
  const login=await fetch(origin+'/api/admin/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code:process.env.PORTFOLIO_ADMIN_CODE,number:process.env.PORTFOLIO_ADMIN_NUMBER}),cache:'no-store'});
  const rawCookie=login.headers.get('set-cookie');const cookie=rawCookie?.split(';')[0];
  result.login=login.status;result.cookieHeaderPresent=!!rawCookie;result.cookiePairPresent=!!cookie;result.cookieName=cookie?.split('=')[0]||null;result.cookieLength=cookie?.length||0;const cookieValue=cookie?.split('=')[1]||'';const [cookieTs,cookieSig]=cookieValue.split('.');const expectedSig=cookieTs?createHmac('sha256',process.env.PORTFOLIO_SESSION_SECRET).update(cookieTs).digest('hex'):'';result.cookieSignatureMatches=!!cookieSig&&cookieSig===expectedSig;result.cookieTimestampValid=!!cookieTs&&Number.isFinite(Number(cookieTs))&&Date.now()-Number(cookieTs)<14400000;
  if(!login.ok||!cookie)return Response.json({...result,stage:'login',body:await login.text()},{status:200});
  const headers={'Content-Type':'application/json','Cookie':cookie};
  const edge=await fetch(process.env.NEXT_PUBLIC_SUPABASE_URL+'/functions/v1/portfolio-admin',{headers:{'x-admin-key':process.env.SUPABASE_ADMIN_FUNCTION_KEY},cache:'no-store'});result.edgeFunctionDirectStatus=edge.status;if(!edge.ok){result.edgeFunctionBody=(await edge.text()).slice(0,180);return Response.json({...result,stage:'edge-function'},{status:200});}
  const admin=await fetch(origin+'/api/admin',{headers:new Headers({'Cookie':cookie}),cache:'no-store',redirect:'manual'});
  result.adminApi=admin.status;
  if(!admin.ok)return Response.json({...result,stage:'admin-api',adminLocation:admin.headers.get('location'),body:await admin.text()},{status:200});
  const data=await admin.json();result.projectRows=Array.isArray(data.projects)?data.projects.length:-1;result.settingsRows=Array.isArray(data.settings)?data.settings.length:-1;const edge=await fetch(process.env.NEXT_PUBLIC_SUPABASE_URL+'/functions/v1/portfolio-admin',{headers:{'x-admin-key':process.env.SUPABASE_ADMIN_FUNCTION_KEY},cache:'no-store'});result.edgeFunctionDirectStatus=edge.status;if(!edge.ok){result.edgeFunctionBody=(await edge.text()).slice(0,180);return Response.json({...result,stage:'edge-function'}, {status:200});}
  const sendAction=async body=>{const r=await fetch(origin+'/api/admin',{method:'POST',headers,body:JSON.stringify(body),cache:'no-store'});const t=await r.json().catch(()=>({}));if(!r.ok)throw Error(t.error||'Admin action failed: '+r.status);return t;};
  const ticket=await sendAction({action:'create_upload',filename:'portfolio-self-test.svg',contentType:'image/svg+xml',size:80});
  const client=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><rect width="8" height="8" fill="#0af"/></svg>';
  const upload=await client.storage.from('portfolio-media').uploadToSignedUrl(ticket.path,ticket.token,new Blob([svg],{type:'image/svg+xml'}),{contentType:'image/svg+xml',upsert:false});
  if(upload.error)throw upload.error;
  const url=client.storage.from('portfolio-media').getPublicUrl(ticket.path).data.publicUrl;
  result.storageUpload=true;
  const project=await sendAction({action:'save_project',project:{title:'__PORTFOLIO_SELF_TEST__',category:'Website Development',description:'Temporary verification item',cover_url:url,project_url:null,published:false,featured:false,media:[{path:ticket.path,url,type:'image/svg+xml',name:'portfolio-self-test.svg'}],links:[]}});
  result.projectCreate=!!project.id;result.projectId=project.id;
  await sendAction({action:'delete_project',id:project.id});result.projectDelete=true;
  const check=await fetch(url,{cache:'no-store'});result.mediaRemoved=!check.ok;
  return Response.json(result,{status:200});
 }catch(e){return Response.json({...result,stage:'operation',error:String(e?.message||e)},{status:200});}
}