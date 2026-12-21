'use strict'
const el=id=>document.getElementById(id)
const sessionKey='duo-qymcoayryprghsgwfyvn-auth'
const hex=bytes=>Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('')
let user='',busy=false
function clearCode(){
 el('code').value=''
 el('codeBox').hidden=true
 el('make').hidden=false
 el('msg').textContent=''
}
async function run(operation='status'){
 if(busy)return
 busy=true
 document.querySelectorAll('button:not(#ping)').forEach(b=>b.disabled=true)
 clearCode()
 try{
  const s=JSON.parse(localStorage.getItem(sessionKey))
  if(!s?.access_token || !s.user?.id || (operation!=='status'&&s.user.id!==user))throw Error('请先确认当前登录账号')
  let code='',key_hash=''
  if(operation==='bind'){
   code=hex(crypto.getRandomValues(new Uint8Array(32)))
   key_hash=hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(code))))
  }
  const r=await fetch('https://qymcoayryprghsgwfyvn.supabase.co/rest/v1/rpc/shortcut_pair',{
   method:'POST',cache:'no-store',credentials:'omit',redirect:'error',
   headers:{apikey:'sb_publishable_XX6YmKgpHgUZiR4aAN6yeQ_RmmHC15A',Authorization:'Bearer '+s.access_token,'Content-Type':'application/json'},
   body:JSON.stringify({operation,key_hash})})
  if(!r.ok)throw Error(r.status===401||r.status===403?'登录已过期，请在账本中刷新登录':'暂时无法连接，请重试')
  const data=await r.json()
  if(!data.member||s.user.id!==JSON.parse(localStorage.getItem(sessionKey))?.user?.id)throw Error('请重新检查登录状态')
  user=s.user.id
  el('state').textContent='当前成员 · '+data.member
  el('info').textContent=data.active?'已配对。重新生成会立即停用旧码。':'新支出会自动记在这个账号名下。'
  el('make').textContent=data.active?'重新生成并停用旧码':'生成配对码'
  el('panel').hidden=false
  el('login').hidden=true
  el('off').hidden=!data.active
  if(code){
   el('code').value=code
   el('codeBox').hidden=false
   el('make').hidden=true
  }
  if(operation==='revoke')el('msg').textContent='已撤销，原指令无法继续写入。'
 }catch(e){
  el('state').textContent=e instanceof TypeError?'连接失败，请检查网络':e.message
  el('panel').hidden=true
  el('login').hidden=false
  user=''
 }finally{
  busy=false
  document.querySelectorAll('button:not(#ping)').forEach(b=>b.disabled=false)
 }
}
el('refresh').onclick=()=>run()
el('make').onclick=()=>{if(el('off').hidden||confirm('继续后旧码立即失效，需要重新设置指令。'))run('bind')}
el('off').onclick=()=>{if(confirm('撤销后，当前成员的快捷指令将无法再新增支出。'))run('revoke')}
el('copy').onclick=async()=>{
 try{await navigator.clipboard.writeText(el('code').value);el('msg').textContent='已复制，请在导入时粘贴。'}
 catch{el('code').select();el('msg').textContent='请长按选中的文字复制。'}
}
window.addEventListener('storage',e=>{if(e.key===sessionKey&&JSON.parse(e.newValue)?.user?.id!==user)run()})
window.addEventListener('pageshow',e=>{if(e.persisted)run()})
run()

el('ping').onclick=async()=>{
 const button=el('ping'),result=el('network')
 button.disabled=true
 result.textContent='正在连接…'
 const ctrl=new AbortController(),start=performance.now()
 const timer=setTimeout(()=>ctrl.abort(),9000)
 try{
  const response=await fetch('https://qymcoayryprghsgwfyvn.supabase.co/rest/v1/rpc/shortcut_expense',{
   method:'POST',cache:'no-store',credentials:'omit',redirect:'error',signal:ctrl.signal,
   headers:{apikey:'sb_publishable_XX6YmKgpHgUZiR4aAN6yeQ_RmmHC15A','Content-Type':'application/json'},
   body:JSON.stringify({device_key:'network-test',answer:'',amounts:'',fingerprint:''})})
  if(!response.ok||(await response.json()).status!=='未入账，请重新配对')throw Error()
  result.textContent='账本接口可达，耗时 '+Math.round(performance.now()-start)+' 毫秒。此项不检查个人码或千问。'
 }catch(e){
  result.textContent=(ctrl.signal.aborted?'账本连接超时。':'暂时连不上账本。')+'请切换 Wi-Fi 或蜂窝网络后再测。'
 }finally{
  clearTimeout(timer)
  button.disabled=false
 }
}
