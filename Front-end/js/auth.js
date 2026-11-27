/* auth.js — shared helpers + API client + login/register + session guard. Load on EVERY page. */
const $=s=>document.querySelector(s);
const cur=n=>'₹'+Number(n).toLocaleString('en-IN',{maximumFractionDigits:2});
const CATS={expense:['Food','Rent','Transport','Shopping','Bills','Health','Entertainment','Other'],income:['Salary','Freelance','Gift','Interest','Other']};
const today=()=>{const d=new Date();return new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,10)};
const thisMonth=()=>today().slice(0,7);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const rate=(i,e)=>i?Math.round((i-e)/i*100):0;

async function api(path,opt={}){
  let r;
  try{r=await fetch('/api'+path,{method:opt.method||'GET',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:opt.body?JSON.stringify(opt.body):undefined})}
  catch{throw new Error('Can’t reach the server. Start the backend and open http://localhost:3000.')}
  const d=await r.json().catch(()=>({}));
  if(!r.ok)throw Object.assign(new Error(d.error||'Something went wrong. Please try again.'),{status:r.status});
  return d;
}
function showError(t){let e=$('#pageerr');if(!e){e=document.createElement('p');e.id='pageerr';e.className='msg';e.setAttribute('role','alert');$('main').prepend(e)}e.textContent=t}
function bars(e){const tot=e.reduce((a,x)=>a+x[1],0);return e.length?e.map(([k,v])=>`<div class="bar"><div><span>${esc(k)}</span><b>${cur(v)}</b></div><div class="track"><i style="width:${v/tot*100}%"></i></div></div>`).join(''):'<p class="empty">No expenses for this period.</p>'}
function rows(l,actions){return l.length?l.map(t=>`<tr><td>${t.date}</td><td>${esc(t.note||'—')}</td><td><span class="chip">${esc(t.category)}</span></td><td class="amt ${t.type=='income'?'in':'ex'}">${t.type=='income'?'+':'−'}${cur(t.amount)}</td>${actions?`<td><a href="add-transaction.html?id=${t.id}">Edit</a> <button class="link" data-del="${t.id}">Delete</button></td>`:''}</tr>`).join(''):`<tr><td colspan="5" class="empty">No transactions found. <a href="add-transaction.html">Add one</a>.</td></tr>`}
function nav(on){
  const L=[['dashboard','Dashboard'],['add-transaction','Add transaction'],['transactions','Transactions'],['reports','Reports']];
  $('#nav').innerHTML='<div class="logo">Penny Pot</div>'+L.map(([h,t])=>`<a href="${h}.html" ${h==on?'class="on" aria-current="page"':''}>${t}</a>`).join('')+'<button class="out" id="out">Log out</button>';
  $('#out').onclick=async()=>{try{await api('/auth/logout',{method:'POST'})}catch{}location.href='login.html'};
}

/* `ready` resolves with the logged-in user; page scripts do ready.then(...) */
const ready=(async()=>{
  const page=document.body.dataset.page,authPage=page==='login'||page==='register';
  if(authPage){
    try{await api('/auth/me');location.href='dashboard.html';return new Promise(()=>{})}catch{}
    $('#f').onsubmit=async e=>{
      e.preventDefault();const btn=$('#f button.btn');$('#m').textContent='';
      const body={email:$('#e').value,password:$('#p').value};
      if(page==='register'){
        if($('#p').value!==$('#c').value)return $('#m').textContent='Passwords don’t match. Type the same password in both fields.';
        body.name=$('#n').value;
      }
      btn.disabled=true;
      try{await api('/auth/'+page,{method:'POST',body});location.href='dashboard.html'}
      catch(err){$('#m').textContent=err.message;btn.disabled=false}
    };
    return null;
  }
  try{const {user}=await api('/auth/me');nav(page);return user}
  catch(err){if(err.status===401){location.href='login.html';return new Promise(()=>{})}showError(err.message);throw err}
})();

/* Eye icon: adds a show/hide button to every password field on the page */
(function(){
  const svg=p=>`<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const EYE=svg('<path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/>');
  const EYE_OFF=svg('<path d="M17.94 17.94A10.9 10.9 0 0 1 12 19C5 19 1 12 1 12a18.5 18.5 0 0 1 5.06-5.94M9.9 4.24A9.1 9.1 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19M14.12 14.12a3 3 0 1 1-4.24-4.24"/><path d="M1 1l22 22"/>');
  document.querySelectorAll('input[type="password"]').forEach(inp=>{
    const wrap=document.createElement('div');wrap.className='pw';
    inp.parentNode.insertBefore(wrap,inp);wrap.appendChild(inp);
    const b=document.createElement('button');
    b.type='button';b.className='eye';b.innerHTML=EYE;
    b.setAttribute('aria-label','Show password');b.setAttribute('aria-pressed','false');
    b.onclick=()=>{
      const show=inp.type==='password';
      inp.type=show?'text':'password';
      b.innerHTML=show?EYE_OFF:EYE;
      b.setAttribute('aria-label',show?'Hide password':'Show password');
      b.setAttribute('aria-pressed',String(show));
    };
    wrap.appendChild(b);
  });
})();
