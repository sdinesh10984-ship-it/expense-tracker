/* dashboard.js — summary cards, category breakdown, recent transactions (GET /api/transactions/summary) */
ready.then(async user=>{
  $('#hi').textContent='Hello, '+user.name.split(' ')[0];
  try{
    const s=await api('/transactions/summary?month='+thisMonth()),m=s.thisMonth;
    $('#bal').textContent=cur(s.overall.income-s.overall.expense);
    $('#inc').textContent=cur(m.income);
    $('#exp').textContent=cur(m.expense);
    $('#sav').textContent=cur(m.income-m.expense)+(m.income?` (${rate(m.income,m.expense)}%)`:'');
    $('#cats').innerHTML=bars(s.categories.map(c=>[c.category,c.total]));
    $('#rec').innerHTML=rows(s.recent);
  }catch(e){showError(e.message)}
}).catch(()=>{});
