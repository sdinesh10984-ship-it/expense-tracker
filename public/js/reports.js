/* reports.js — 6-month chart, category breakdown, savings summary, CSV export */
ready.then(async()=>{
  $('#mo').value=thisMonth();
  const load=async()=>{
    try{
      const s=await api('/transactions/summary?month='+($('#mo').value||thisMonth()));
      const [y,m]=s.month.split('-').map(Number);
      const data=[...Array(6)].map((_,i)=>{const d=new Date(y,m-1-5+i,1),k=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');
        const f=s.monthly.find(x=>x.month===k)||{income:0,expense:0};return{k,label:d.toLocaleString('en',{month:'short'}),...f}});
      const max=Math.max(1,...data.flatMap(d=>[d.income,d.expense]));
      $('#mon').innerHTML=data.map(d=>`<div><div class="pair"><i class="a" style="height:${d.income/max*100}%" title="Income ${cur(d.income)}"></i><i class="b" style="height:${d.expense/max*100}%" title="Expenses ${cur(d.expense)}"></i></div><small>${d.label}</small></div>`).join('');
      $('#cats').innerHTML=bars(s.categories.map(c=>[c.category,c.total]));
      const {income,expense}=s.overall;
      $('#sum').innerHTML=[['Total income',cur(income)],['Total expenses',cur(expense)],['Net savings',cur(income-expense)],['Savings rate',rate(income,expense)+'%']]
        .map(([a,b])=>`<div class="card stat"><span>${a}</span><b>${b}</b></div>`).join('');
    }catch(e){showError(e.message)}
  };
  $('#mo').oninput=load;load();

  $('#csv').onclick=async()=>{
    try{
      const {transactions:l}=await api('/transactions');
      const q=v=>`"${String(v).replace(/"/g,'""')}"`;
      const csv=[['Date','Type','Category','Note','Amount'],...l.map(x=>[x.date,x.type,x.category,x.note||'',x.amount])].map(r=>r.map(q).join(',')).join('\n');
      const a=document.createElement('a');
      a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download='transactions.csv';a.click();
    }catch(e){showError(e.message)}
  };
}).catch(()=>{});
