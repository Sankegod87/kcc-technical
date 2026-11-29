// Missing gear (master admin): mark an item missing, see the Missing list, mark it found. Everyone can see what is missing.
(function(){
  const E=v=>String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const find=id=>(db.gearItems||[]).find(x=>x.id===id);
  const who=()=>{ const t=getCurTech(); return t?t.name:'Master admin'; };
  const missingList=()=>(db.gearItems||[]).filter(g=>g.missing);
  function ensureModal(){
    if(document.getElementById('m-markMissing')) return;
    const d=document.createElement('div'); d.id='m-markMissing'; d.className='mover'; d.style.display='none'; d.setAttribute('onclick',"mOut(event,'markMissing')");
    d.innerHTML='<div class="modal"><div class="mh"><span class="mt">Mark as missing</span><button class="xb" onclick="closeM(\'markMissing\')">✕</button></div><div class="mb">'+
      '<input type="hidden" id="mm-id"><div id="mm-name" class="fw7 mb8"></div>'+
      '<div class="fg"><label>Last seen (where or with who)</label><input id="mm-last" placeholder="e.g. Sunday service, with Mike"></div>'+
      '<div class="fg"><label>Note</label><textarea id="mm-note" rows="3" placeholder="What you know, what you checked"></textarea></div>'+
      '</div><div class="mf"><button class="btn bgh" onclick="closeM(\'markMissing\')">Cancel</button><button class="btn br" onclick="saveMissing()">Mark missing</button></div></div>';
    document.body.appendChild(d);
  }
  window.openMarkMissing=function(id){
    if(!isMaster()){ toast('Only the master admin can do this','error'); return; }
    const g=find(id); if(!g) return; ensureModal();
    document.getElementById('mm-id').value=id; document.getElementById('mm-name').textContent=g.name+(g.assetId?' ('+g.assetId+')':'');
    const co=typeof activeCheckout==='function'?activeCheckout(id):null, p=co?(db.technicians||[]).find(x=>x.id===co.personId):null;
    document.getElementById('mm-last').value=p?'With '+p.name:''; document.getElementById('mm-note').value='';
    openM('markMissing');
  };
  window.saveMissing=function(){
    if(!isMaster()) return;
    const g=find(document.getElementById('mm-id').value); if(!g) return;
    g.missing={at:Date.now(),by:who(),last:(document.getElementById('mm-last').value||'').trim().slice(0,160),note:(document.getElementById('mm-note').value||'').trim().slice(0,500)};
    (g.missingLog=g.missingLog||[]).push({at:Date.now(),by:who(),what:'Marked missing'});
    try{ logAudit('Gear missing',g.name); }catch(e){}
    save(); closeM('markMissing'); renderCheckout(); toast(g.name+' marked missing','info');
  };
  window.markFound=function(id){
    if(!isMaster()){ toast('Only the master admin can do this','error'); return; }
    const g=find(id); if(!g||!g.missing) return;
    if(!confirm('Mark '+g.name+' as found?')) return;
    (g.missingLog=g.missingLog||[]).push({at:Date.now(),by:who(),what:'Found'});
    delete g.missing; try{ logAudit('Gear found',g.name); }catch(e){}
    save(); renderCheckout(); toast(g.name+' found','success');
  };
  function ensureTab(){
    const tabs=document.getElementById('co-tabs'); if(!tabs) return;
    let b=document.getElementById('co-tab-missing');
    if(!b){ b=document.createElement('button'); b.id='co-tab-missing'; b.className='tab'; b.setAttribute('onclick',"coSetTab('missing',this)"); tabs.appendChild(b); }
    const n=missingList().length; b.textContent='❓ Missing'+(n?' ('+n+')':'');
  }
  function renderMissing(){
    const list=document.getElementById('co-list'), items=missingList().sort((a,b)=>b.missing.at-a.missing.at);
    if(!items.length){ list.innerHTML='<div style="text-align:center;padding:40px"><div style="font-size:36px;margin-bottom:10px">✅</div><div class="dim">Nothing is missing.</div></div>'; return; }
    list.innerHTML=items.map(g=>{ const m=g.missing;
      return '<div class="co-card" style="border-left:3px solid var(--red)"><div class="co-icon">'+(typeof gearIcon==='function'?gearIcon(g):'📦')+'</div><div style="flex:1;min-width:0">'+
        '<div class="row gap6 mb8"><div class="fw7 gd-link" onclick="openGearDetail(\''+E(g.id)+'\')" style="font-size:14px">'+E(g.name)+'</div>'+(g.assetId?'<span class="badge blow" style="font-size:9px">'+E(g.assetId)+'</span>':'')+'<span class="co-badge-over">MISSING</span></div>'+
        '<div class="dim">'+E(g.category||'')+(g.qty>1?' · qty '+E(g.qty):'')+'</div>'+
        (m.last?'<div class="dim">Last seen: '+E(m.last)+'</div>':'')+(m.note?'<div class="dim">'+E(m.note)+'</div>':'')+
        '<div class="dim">Reported '+(typeof fmtDate==='function'?fmtDate(m.at):new Date(m.at).toLocaleDateString())+' by '+E(m.by||'')+'</div></div>'+
        '<div class="row gap6">'+(isMaster()?'<button class="btn bb bsm" onclick="markFound(\''+E(g.id)+'\')">✅ Found</button>':'')+'</div></div>'; }).join('');
  }
  function decorate(){
    const list=document.getElementById('co-list'); if(!list) return;
    list.querySelectorAll('.co-card').forEach(c=>{
      const l=c.querySelector('.gd-link'); const m=l&&/openGearDetail\('([^']*)'\)/.exec(l.getAttribute('onclick')||''); if(!m) return;
      const g=find(m[1]); if(!g) return;
      if(g.missing){ c.style.borderLeft='3px solid var(--red)'; const top=l.parentNode; if(top&&!top.querySelector('.co-missing')){ const s=document.createElement('span'); s.className='co-badge-over co-missing'; s.textContent='MISSING'; top.appendChild(s); } }
      const acts=c.lastElementChild;
      if(isMaster()&&acts&&acts.classList.contains('row')&&!acts.querySelector('.co-miss-btn')){
        const b=document.createElement('button'); b.className=(g.missing?'btn bb bsm':'btn bgh bsm')+' co-miss-btn'; b.title=g.missing?'Mark found':'Mark missing';
        b.textContent=g.missing?'✅ Found':'❓'; b.setAttribute('onclick',(g.missing?'markFound':'openMarkMissing')+"('"+E(g.id)+"')"); acts.appendChild(b);
      }
    });
  }
  window.addEventListener('DOMContentLoaded',()=>{
    const o=renderCheckout; renderCheckout=function(){
      const r=o.apply(this,arguments); ensureTab();
      const n=missingList().length, st=document.getElementById('co-stats');
      if(st&&n){ const d=document.createElement('div'); d.className='sc cr'; d.innerHTML='<div class="sc-label">Missing</div><div class="sc-val">'+n+'</div>'; st.appendChild(d); }
      if((window._coTab||'active')==='missing') renderMissing(); else decorate();
      return r; };
  });
})();
