/* transactions.js — add/edit form (add-transaction.html) and list/filter/delete (transactions.html) */
ready.then(async()=>{
  const page=document.body.dataset.page;

  if(page==='add-transaction'){
    let type='expense';
    const id=new URLSearchParams(location.search).get('id');
    const fill=()=>{
      $('#c').innerHTML=CATS[type].map(c=>`<option>${c}</option>`).join('');
      document.querySelectorAll('.seg button').forEach(b=>{const on=b.dataset.t===type;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)});
    };
    document.querySelectorAll('.seg button').forEach(b=>b.onclick=()=>{type=b.dataset.t;fill()});
    $('#d').value=today();fill();
    if(id){
      try{
        const {transaction:t}=await api('/transactions/'+encodeURIComponent(id));
        type=t.type;fill();
        $('#a').value=t.amount;$('#c').value=t.category;$('#d').value=t.date;$('#n').value=t.note||'';
        $('#t').textContent='Edit transaction';
      }catch(e){showError(e.message);return}
    }
    $('#f').onsubmit=async e=>{
      e.preventDefault();const btn=$('#f button.btn');$('#m').textContent='';
      const body={type,amount:$('#a').value,category:$('#c').value,date:$('#d').value,note:$('#n').value};
      btn.disabled=true;
      try{await api(id?'/transactions/'+encodeURIComponent(id):'/transactions',{method:id?'PUT':'POST',body});location.href='transactions.html'}
      catch(err){$('#m').textContent=err.message;btn.disabled=false}
    };
  }

  if(page==='transactions'){
    $('#ca').innerHTML+=[...new Set([...CATS.expense,...CATS.income])].map(c=>`<option>${c}</option>`).join('');
    const draw=async()=>{
      const p=new URLSearchParams({q:$('#q').value,type:$('#ty').value,category:$('#ca').value,month:$('#mo').value});
      [...p.keys()].forEach(k=>!p.get(k)&&p.delete(k));
      try{
        const {transactions:l}=await api('/transactions?'+p);
        $('#rows').innerHTML=rows(l,true);
        const inc=l.filter(t=>t.type=='income').reduce((a,t)=>a+t.amount,0),exp=l.filter(t=>t.type=='expense').reduce((a,t)=>a+t.amount,0);
        $('#tot').textContent=`${l.length} shown · Income ${cur(inc)} · Expenses ${cur(exp)}`;
        document.querySelectorAll('[data-del]').forEach(b=>b.onclick=async()=>{
          if(!confirm('Delete this transaction?'))return;
          try{await api('/transactions/'+b.dataset.del,{method:'DELETE'});draw()}catch(e){showError(e.message)}
        });
      }catch(e){showError(e.message)}
    };
    let timer;const later=()=>{clearTimeout(timer);timer=setTimeout(draw,250)};
    $('#q').oninput=later;['ty','ca','mo'].forEach(i=>$('#'+i).oninput=draw);
    draw();
  }
}).catch(()=>{});
