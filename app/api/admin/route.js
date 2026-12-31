import {NextResponse} from 'next/server';
import {createHmac,timingSafeEqual} from 'node:crypto';
export const runtime='nodejs';
export const dynamic='force-dynamic';
function valid(req){
 const header=req.headers.get('cookie')||'';
 const token=req.headers.get('x-ultimate-session')||req.cookies.get('ultimate_admin')?.value||header.split(';').map(x=>x.trim()).find(x=>x.startsWith('ultimate_admin='))?.slice('ultimate_admin='.length)||'';
 const parts=token.split('.'),secret=process.env.PORTFOLIO_SESSION_SECRET;
 if(!secret||parts.length!==2)return false;
 const ts=Number(parts[0]);if(!Number.isFinite(ts)||Date.now()-ts>14400000||ts>Date.now()+60000)return false;
 const expected=createHmac('sha256',secret).update(parts[0]).digest('hex'),a=Buffer.from(parts[1]),b=Buffer.from(expected);
 return a.length===b.length&&timingSafeEqual(a,b);
}
async function proxy(req,method,body){
 if(!valid(req))return NextResponse.json({error:'Unauthorized'},{status:401});
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.PORTFOLIO_RPC_SECRET;
 if(!url||!key)return NextResponse.json({error:'Admin service is not configured.'},{status:503});
 const response=await fetch(url.replace(/\/$/,'')+'/functions/v1/portfolio-admin',{method,headers:{'Content-Type':'application/json','x-portfolio-admin':key},...(body!==undefined?{body:JSON.stringify(body)}:{}),cache:'no-store'});
 const data=await response.json().catch(()=>({error:'Invalid service response'}));
 return NextResponse.json(data,{status:response.status});
}
export async function GET(req){return proxy(req,'GET')}
export async function POST(req){try{return proxy(req,'POST',await req.json())}catch{return NextResponse.json({error:'Invalid request'},{status:400})}}
export async function DELETE(req){try{return proxy(req,'POST',await req.json())}catch{return NextResponse.json({error:'Invalid request'},{status:400})}}
