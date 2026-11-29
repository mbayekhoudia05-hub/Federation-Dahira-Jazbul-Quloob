/* Modules complémentaires propres à la Fédération. Les données restent dans son projet Supabase. */
(function(){
 const $f=id=>document.getElementById(id);
 const escF=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[c]));
 const moneyF=n=>new Intl.NumberFormat('fr-FR').format(Number(n||0))+' FCFA';
 const msgF=(id,s,ok=false)=>{const e=$f(id);if(e){e.textContent=s;e.style.color=ok?'#08733a':'#a52d2d';}};
 const dateF=s=>s?new Date(s).toLocaleDateString('fr-FR'):'—';
 let funds=[],members=[];
 const panels=['cash','expenses','transfers','events','gallery','notifications','projects'];
 function tabF(name){
  panels.forEach(k=>$f('fed'+k[0].toUpperCase()+k.slice(1)+'Panel')?.classList.toggle('hidden',k!==name));
  document.querySelectorAll('[data-fed-tab]').forEach(b=>{b.classList.toggle('primary',b.dataset.fedTab===name);b.classList.toggle('secondary',b.dataset.fedTab!==name);});
  if(name==='projects')void loadProjectF();
  if(name==='events')void loadEventsF();
  if(name==='gallery')void loadGalleryF();
  if(name==='notifications')void loadNotificationsF();
 }
 function fundOptionsF(id,withAll=false){
  const el=$f(id);if(!el)return;
  el.innerHTML=(withAll?'<option value="">Toutes les caisses</option>':'<option value="">Choisir une caisse</option>')+funds.filter(x=>x.is_active).map(x=>'<option value="'+escF(x.id)+'">'+escF(x.name)+'</option>').join('');
 }
 async function loadFundsF(){
  const r=await sb.from('cash_funds').select('*').eq('is_active',true).order('created_at');
  if(r.error){msgF('fedFundMsg','Chargement impossible : '+r.error.message);return;}
  funds=r.data||[];
  ['fedFundParent','fedOpeningFund','fedExpenseFund','fedTransferFrom','fedTransferTo'].forEach(id=>fundOptionsF(id,id==='fedFundParent'));
  const target=$f('fedTransferTo');if(target)target.insertAdjacentHTML('afterbegin','<option value="">Choisir une caisse</option>');
  const mov=await sb.from('cash_movements').select('fund_id,movement_type,amount').limit(5000);
  const sums={};(mov.data||[]).forEach(x=>{const z=sums[x.fund_id]||(sums[x.fund_id]={in:0,out:0});if(['in','income','credit','entree','entrée'].includes(String(x.movement_type).toLowerCase()))z.in+=Number(x.amount||0);else z.out+=Number(x.amount||0);});
  let total=0;
  const rows=funds.map(f=>{const z=sums[f.id]||{in:0,out:0},bal=z.in-z.out;total+=bal;return '<tr><td>'+escF(f.name)+'</td><td>'+escF(f.fund_type)+'</td><td>'+moneyF(z.in)+'</td><td>'+moneyF(z.out)+'</td><td><strong>'+moneyF(bal)+'</strong></td></tr>';});
  $f('fedFundsRows').innerHTML=rows.join('')||'<tr><td colspan="5">Aucune caisse créée.</td></tr>';
  $f('fedFundCount').textContent=String(funds.length);$f('fedCashBalance').textContent=moneyF(total);
 }
 async function loadExpensesF(){
  const r=await sb.from('cash_expense_requests').select('*,cash_funds(name)').order('requested_at',{ascending:false}).limit(300);
  if(r.error){$f('fedExpenseRows').innerHTML='<tr><td colspan="7">'+escF(r.error.message)+'</td></tr>';return;}
  $f('fedExpenseRows').innerHTML=(r.data||[]).map(x=>'<tr><td>'+dateF(x.requested_at)+'</td><td>'+escF(x.cash_funds?.name||'—')+'</td><td>'+escF(x.description)+'</td><td>'+escF(x.beneficiary||'—')+'</td><td>'+moneyF(x.amount)+'</td><td>'+escF(x.status)+'</td><td>'+(x.status==='pending'?'<button class="table-btn" data-fed-action="expense-approve" data-id="'+x.id+'">Approuver</button><button class="table-btn danger-btn" data-fed-action="expense-reject" data-id="'+x.id+'">Refuser</button>':x.status==='approved'?'<button class="table-btn" data-fed-action="expense-pay" data-id="'+x.id+'">Enregistrer le paiement</button>':'—')+'</td></tr>').join('')||'<tr><td colspan="7">Aucune dépense.</td></tr>';
 }
 async function loadTransfersF(){
  const r=await sb.from('cash_transfers').select('*').order('requested_at',{ascending:false}).limit(300);
  if(r.error){$f('fedTransferRows').innerHTML='<tr><td colspan="7">'+escF(r.error.message)+'</td></tr>';return;}
  const names=Object.fromEntries(funds.map(x=>[x.id,x.name]));
  $f('fedTransferRows').innerHTML=(r.data||[]).map(x=>'<tr><td>'+dateF(x.requested_at)+'</td><td>'+escF(names[x.from_fund_id]||'—')+'</td><td>'+escF(names[x.to_fund_id]||'—')+'</td><td>'+moneyF(x.amount)+'</td><td>'+escF(x.reason)+'</td><td>'+escF(x.status)+'</td><td>'+(x.status==='pending'?'<button class="table-btn" data-fed-action="transfer-approve" data-id="'+x.id+'">Valider</button><button class="table-btn danger-btn" data-fed-action="transfer-reject" data-id="'+x.id+'">Refuser</button>':'—')+'</td></tr>').join('')||'<tr><td colspan="7">Aucun transfert.</td></tr>';
 }
 async function loadMembersF(){
  const r=await sb.from('members').select('id,first_name,last_name,member_number').eq('status','active').order('first_name');
  members=r.data||[];const el=$f('fedNotificationTarget');if(el)el.innerHTML='<option value="">Tous les membres actifs</option>'+members.map(m=>'<option value="'+m.id+'">'+escF(m.member_number||'')+' — '+escF(m.first_name+' '+m.last_name)+'</option>').join('');
 }
 async function loadEventsF(){
  const r=await sb.from('dahira_events').select('*').order('starts_at',{ascending:false}).limit(200);
  $f('fedEventsList').innerHTML=r.error?'<p>'+escF(r.error.message)+'</p>':(r.data||[]).map(x=>'<article class="card"><h3>'+escF(x.title)+'</h3><p>'+escF(x.description)+'</p><p>'+dateF(x.starts_at)+' · '+escF(x.location||'Lieu à préciser')+'</p><p>'+ (x.is_published?'Publié':'Brouillon')+'</p><button class="table-btn" data-fed-action="event-publish" data-id="'+x.id+'" data-value="'+(!x.is_published)+'">'+(x.is_published?'Dépublier':'Publier')+'</button><button class="table-btn danger-btn" data-fed-action="event-delete" data-id="'+x.id+'">Supprimer</button></article>').join('')||'<p>Aucun événement.</p>';
 }
 async function loadGalleryF(){
  const r=await sb.from('dahira_gallery').select('*').order('event_date',{ascending:false}).limit(300);
  $f('fedGalleryList').innerHTML=r.error?'<p>'+escF(r.error.message)+'</p>':(r.data||[]).map(x=>'<article class="card"><img src="'+escF(x.image_url)+'" alt="" loading="lazy" style="width:100%;max-height:220px;object-fit:cover;border-radius:8px"><h3>'+escF(x.title)+'</h3><p>'+escF(x.description)+'</p><p>'+(x.is_published?'Publié':'Brouillon')+'</p><button class="table-btn" data-fed-action="gallery-publish" data-id="'+x.id+'" data-value="'+(!x.is_published)+'">'+(x.is_published?'Dépublier':'Publier')+'</button><button class="table-btn danger-btn" data-fed-action="gallery-delete" data-id="'+x.id+'">Supprimer</button></article>').join('')||'<p>Aucune photo.</p>';
 }
 async function loadNotificationsF(){
  const r=await sb.from('dahira_notifications').select('*').order('created_at',{ascending:false}).limit(200);
  $f('fedNotificationsList').innerHTML=r.error?'<p>'+escF(r.error.message)+'</p>':(r.data||[]).map(x=>'<article class="card"><h3>'+escF(x.title)+'</h3><p>'+escF(x.message)+'</p><small>'+dateF(x.created_at)+' · '+(x.is_published?'Publiée':'Brouillon')+'</small> <button class="table-btn danger-btn" data-fed-action="notification-delete" data-id="'+x.id+'">Supprimer</button></article>').join('')||'<p>Aucune notification.</p>';
 }
 async function loadProjectF(){
  if(!currentUser)return;
  const r=await sb.from('personal_development_projects').select('*').eq('owner_id',currentUser.id).order('updated_at',{ascending:false}).limit(1).maybeSingle();
  if(r.error){msgF('fedProjectMsg',r.error.message);return;}
  if(r.data){$f('fedProjectTitle').value=r.data.project_data?.title||'';$f('fedProjectData').value=r.data.project_data?.description||'';window.__fedProjectId=r.data.id;}
 }
 async function loadAllF(){
  if(!sb||!isAdmin)return;
  await loadFundsF();await Promise.all([loadExpensesF(),loadTransfersF(),loadMembersF()]);
 }
 async function submitF(id,fn){const form=$f(id);if(!form)return;form.addEventListener('submit',async e=>{e.preventDefault();if(!sb||!isAdmin)return;await fn(form);});}
 async function loadPublicF(){
  const [ev,ga]=await Promise.all([sb.from('dahira_events').select('id,title,description,starts_at,location').eq('is_published',true).gte('starts_at',new Date().toISOString()).order('starts_at').limit(30),sb.from('dahira_gallery').select('id,title,description,image_url,event_date').eq('is_published',true).order('event_date',{ascending:false}).limit(30)]);
  const eb=$f('fedPublicEvents'),gb=$f('fedPublicGallery');
  if(eb)eb.innerHTML=ev.error?'<p>Événements momentanément indisponibles.</p>':(ev.data||[]).map(x=>'<article class="card"><h3>'+escF(x.title)+'</h3><p>'+escF(x.description)+'</p><p>'+dateF(x.starts_at)+' · '+escF(x.location||'Lieu à préciser')+'</p></article>').join('')||'<p>Aucun événement à venir.</p>';
  if(gb)gb.innerHTML=ga.error?'<p>Galerie momentanément indisponible.</p>':(ga.data||[]).map(x=>'<article class="card"><img src="'+escF(x.image_url)+'" alt="" loading="lazy" style="width:100%;max-height:240px;object-fit:cover;border-radius:8px"><h3>'+escF(x.title)+'</h3><p>'+escF(x.description)+'</p><small>'+dateF(x.event_date)+'</small></article>').join('')||'<p>Aucune photo publiée.</p>';
 }
 async function loadMemberNotificationsF(){
  const box=$f('fedMemberNotifications');if(!box||!currentUser)return;
  const r=await sb.from('dahira_notifications').select('title,message,notification_type,created_at,expires_at').eq('is_published',true).order('created_at',{ascending:false}).limit(50);
  box.innerHTML=r.error?'<p>Notifications momentanément indisponibles.</p>':(r.data||[]).map(x=>'<article class="card"><strong>'+escF(x.title)+'</strong><p>'+escF(x.message)+'</p><small>'+dateF(x.created_at)+' · '+escF(x.notification_type)+'</small></article>').join('')||'<p>Aucune notification pour le moment.</p>';
 }
 function initF(){
  if(typeof sb!=='undefined'&&sb)void loadPublicF();
  document.querySelectorAll('[data-fed-tab]').forEach(b=>b.addEventListener('click',()=>tabF(b.dataset.fedTab)));
  document.addEventListener('click',async e=>{
   const b=e.target.closest('[data-fed-action]');if(!b||!isAdmin)return;const id=b.dataset.id,act=b.dataset.fedAction;
   if(act.startsWith('expense-')){const map={'expense-approve':[true,'Approuver cette dépense ?'],'expense-reject':[false,'Refuser cette dépense ?']};if(act==='expense-pay'){if(!confirm('Confirmer que la dépense a été payée ?'))return;const r=await sb.rpc('pay_cash_expense',{p_expense_id:id});if(r.error)alert(r.error.message);await loadExpensesF();await loadFundsF();return;}const [approve,prompt]=map[act];if(!confirm(prompt))return;const r=await sb.rpc('approve_cash_expense',{p_expense_id:id,p_approve:approve,p_reason:null});if(r.error)alert(r.error.message);await loadExpensesF();return;}
   if(act.startsWith('transfer-')){if(!confirm(act==='transfer-approve'?'Valider ce transfert ?':'Refuser ce transfert ?'))return;const r=await sb.rpc('approve_cash_transfer',{p_transfer_id:id,p_approve:act==='transfer-approve',p_reason:null});if(r.error)alert(r.error.message);await loadTransfersF();await loadFundsF();return;}
   const table=act.startsWith('event-')?'dahira_events':act.startsWith('gallery-')?'dahira_gallery':'dahira_notifications';
   if(act.endsWith('-delete')){if(!confirm('Supprimer cet élément ?'))return;const r=await sb.from(table).delete().eq('id',id);if(r.error)alert(r.error.message);}
   else if(act.endsWith('-publish')){const r=await sb.from(table).update({is_published:b.dataset.value==='true'}).eq('id',id);if(r.error)alert(r.error.message);}
   if(table==='dahira_events')await loadEventsF();if(table==='dahira_gallery')await loadGalleryF();if(table==='dahira_notifications')await loadNotificationsF();
  });
  void submitF('fedFundForm',async f=>{const r=await sb.from('cash_funds').insert({name:$f('fedFundName').value.trim(),fund_type:$f('fedFundType').value,parent_fund_id:$f('fedFundParent').value||null,description:$f('fedFundDescription').value.trim(),created_by:currentUser.id});if(r.error){msgF('fedFundMsg',r.error.message);return;}f.reset();msgF('fedFundMsg','Caisse créée.',true);await loadFundsF();});
  void submitF('fedOpeningForm',async f=>{const r=await sb.rpc('record_cash_opening_balance',{p_fund_id:$f('fedOpeningFund').value,p_amount:Number($f('fedOpeningAmount').value),p_date:$f('fedOpeningDate').value,p_note:$f('fedOpeningNote').value.trim()});if(r.error){msgF('fedOpeningMsg',r.error.message);return;}f.reset();msgF('fedOpeningMsg','Solde initial enregistré.',true);await loadFundsF();});
  void submitF('fedExpenseForm',async f=>{const r=await sb.from('cash_expense_requests').insert({fund_id:$f('fedExpenseFund').value,amount:Number($f('fedExpenseAmount').value),beneficiary:$f('fedExpenseBeneficiary').value.trim(),description:$f('fedExpenseDescription').value.trim(),requested_by:currentUser.id,status:'pending'});if(r.error){msgF('fedExpenseMsg',r.error.message);return;}f.reset();msgF('fedExpenseMsg','Dépense soumise pour validation.',true);await loadExpensesF();});
  void submitF('fedTransferForm',async f=>{const r=await sb.rpc('request_cash_transfer',{p_from_fund_id:$f('fedTransferFrom').value,p_to_fund_id:$f('fedTransferTo').value,p_amount:Number($f('fedTransferAmount').value),p_reason:$f('fedTransferReason').value.trim()});if(r.error){msgF('fedTransferMsg',r.error.message);return;}f.reset();msgF('fedTransferMsg','Transfert soumis pour validation.',true);await loadTransfersF();});
  void submitF('fedEventForm',async f=>{const r=await sb.from('dahira_events').insert({title:$f('fedEventTitle').value.trim(),description:$f('fedEventDescription').value.trim(),starts_at:new Date($f('fedEventStart').value).toISOString(),ends_at:$f('fedEventEnd').value?new Date($f('fedEventEnd').value).toISOString():null,location:$f('fedEventLocation').value.trim()||null,is_published:$f('fedEventPublished').checked,created_by:currentUser.id});if(r.error){msgF('fedEventMsg',r.error.message);return;}f.reset();msgF('fedEventMsg','Événement enregistré.',true);await loadEventsF();});
  void submitF('fedGalleryForm',async f=>{const u=$f('fedGalleryUrl').value.trim();if(!/^https:\/\//i.test(u)){msgF('fedGalleryMsg','Utilise une adresse d’image HTTPS valide.');return;}const r=await sb.from('dahira_gallery').insert({title:$f('fedGalleryTitle').value.trim(),description:$f('fedGalleryDescription').value.trim(),image_url:u,event_date:$f('fedGalleryDate').value||null,is_published:$f('fedGalleryPublished').checked,created_by:currentUser.id});if(r.error){msgF('fedGalleryMsg',r.error.message);return;}f.reset();msgF('fedGalleryMsg','Photo ajoutée à la galerie.',true);await loadGalleryF();});
  void submitF('fedNotificationForm',async f=>{const r=await sb.from('dahira_notifications').insert({title:$f('fedNotificationTitle').value.trim(),message:$f('fedNotificationMessage').value.trim(),notification_type:$f('fedNotificationType').value,target_member_id:$f('fedNotificationTarget').value||null,expires_at:$f('fedNotificationExpiry').value?new Date($f('fedNotificationExpiry').value+'T23:59:59').toISOString():null,is_published:true,created_by:currentUser.id});if(r.error){msgF('fedNotificationMsg',r.error.message);return;}f.reset();msgF('fedNotificationMsg','Notification publiée.',true);await loadNotificationsF();});
  $f('fedProjectSave')?.addEventListener('click',async()=>{if(!currentUser)return;const data={title:$f('fedProjectTitle').value.trim(),description:$f('fedProjectData').value};const r=window.__fedProjectId?await sb.from('personal_development_projects').update({project_data:data,updated_at:new Date().toISOString()}).eq('id',window.__fedProjectId):await sb.from('personal_development_projects').insert({owner_id:currentUser.id,project_data:data}).select('id').single();if(r.error){msgF('fedProjectMsg',r.error.message);return;}if(r.data?.id)window.__fedProjectId=r.data.id;msgF('fedProjectMsg','Projet personnel enregistré en privé.',true);});
  $f('fedEventStart')?.addEventListener('focus',()=>{if(!$f('fedEventStart').value){const now=new Date();const d=new Date(Date.now()-now.getTimezoneOffset()*60000);$f('fedEventStart').value=d.toISOString().slice(0,16);}});
  document.addEventListener('djq:load-tools',()=>{void loadAllF();tabF('cash');});
  document.addEventListener('djq:auth-ready',e=>{if(e.detail?.isAdmin)void loadAllF();else void loadMemberNotificationsF();});
 }
 document.addEventListener('DOMContentLoaded',initF);
})();
