/* Espace de projet personnel — chaque compte Federation possède son propre dossier. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const money = value => new Intl.NumberFormat('fr-FR').format(Number(value || 0)) + ' FCFA';
  let budgetItems = [];

  function renderBudgetItems(){
    const box=$('projectBudgetLines');if(!box)return;
    box.innerHTML='';
    budgetItems.forEach((item,index)=>{
      const row=document.createElement('div');row.className='project-budget-row';
      const name=document.createElement('input');name.type='text';name.maxLength=160;name.placeholder='Désignation';name.value=item.name||'';name.setAttribute('aria-label','Désignation du poste '+(index+1));
      const quantity=document.createElement('input');quantity.type='number';quantity.min='0';quantity.step='0.01';quantity.placeholder='Quantité';quantity.value=item.quantity??1;quantity.setAttribute('aria-label','Quantité du poste '+(index+1));
      const unit=document.createElement('input');unit.type='number';unit.min='0';unit.step='1';unit.placeholder='Prix unitaire';unit.value=item.unitPrice??0;unit.setAttribute('aria-label','Prix unitaire du poste '+(index+1));
      const total=document.createElement('output');total.textContent=money(Number(quantity.value||0)*Number(unit.value||0));
      const remove=document.createElement('button');remove.type='button';remove.className='secondary';remove.textContent='Retirer';remove.addEventListener('click',()=>{budgetItems.splice(index,1);renderBudgetItems();});
      const update=()=>{item.name=name.value;item.quantity=Number(quantity.value||0);item.unitPrice=Number(unit.value||0);total.textContent=money(item.quantity*item.unitPrice);updateProjectTotal();};
      name.addEventListener('input',update);quantity.addEventListener('input',update);unit.addEventListener('input',update);
      row.append(name,quantity,unit,total,remove);box.append(row);
    });
    updateProjectTotal();
  }
  function updateProjectTotal(){
    const total=budgetItems.reduce((sum,x)=>sum+Number(x.quantity||0)*Number(x.unitPrice||0),0);
    const out=$('projectBudgetTotal');if(out)out.textContent=money(total);
  }
  function getProjectData(){
    return {
      title:$('projectTitle').value.trim(),
      startDate:$('projectStartDate').value||null,
      endDate:$('projectEndDate').value||null,
      objective:$('projectObjective').value.trim(),
      participants:Number($('projectParticipants').value||0),
      targetBudget:Number($('projectTargetBudget').value||0),
      contributionAmount:Number($('projectContributionAmount').value||0),
      contributionFrequency:$('projectContributionFrequency').value,
      notes:$('projectNotes').value.trim(),
      budgetItems:budgetItems.map(x=>({name:String(x.name||'').trim(),quantity:Number(x.quantity||0),unitPrice:Number(x.unitPrice||0)})).filter(x=>x.name)
    };
  }
  function fillProject(data){
    const d=data||{};
    $('projectTitle').value=d.title||'';
    $('projectStartDate').value=d.startDate||'';
    $('projectEndDate').value=d.endDate||'';
    $('projectObjective').value=d.objective||'';
    $('projectParticipants').value=d.participants||'';
    $('projectTargetBudget').value=d.targetBudget||'';
    $('projectContributionAmount').value=d.contributionAmount||'';
    $('projectContributionFrequency').value=d.contributionFrequency||'monthly';
    $('projectNotes').value=d.notes||'';
    budgetItems=Array.isArray(d.budgetItems)?d.budgetItems.map(x=>({...x})): [];
    renderBudgetItems();
  }
  async function loadPersonalProject(){
    const status=$('personalProjectStatus');
    if(!window.sb||!window.currentUser){if(status)status.textContent='Connecte-toi pour ouvrir ton dossier personnel.';return;}
    if(status)status.textContent='Chargement de ton dossier…';
    const result=await window.sb.from('personal_development_projects').select('project_data,updated_at').eq('owner_id',window.currentUser.id).maybeSingle();
    if(result.error){if(status)status.textContent='Chargement impossible : '+result.error.message;return;}
    fillProject(result.data?.project_data||{});
    if(status)status.textContent=result.data?.updated_at?'Dernière mise à jour : '+new Date(result.data.updated_at).toLocaleString('fr-FR'):'Aucun dossier enregistré. Tu peux commencer.';
  }
  async function savePersonalProject(event){
    event.preventDefault();
    if(!window.sb||!window.currentUser){$('personalProjectStatus').textContent='Connecte-toi avant d’enregistrer.';return;}
    const data=getProjectData();
    if(!data.title){$('personalProjectStatus').textContent='Donne un titre à ton projet.';return;}
    if(data.startDate&&data.endDate&&data.endDate<data.startDate){$('personalProjectStatus').textContent='La date de fin doit être après la date de début.';return;}
    const result=await window.sb.from('personal_development_projects').upsert({owner_id:window.currentUser.id,project_data:data,updated_at:new Date().toISOString()},{onConflict:'owner_id'}).select('updated_at').single();
    if(result.error){$('personalProjectStatus').textContent='Enregistrement impossible : '+result.error.message;return;}
    $('personalProjectStatus').textContent='Projet enregistré le '+new Date(result.data.updated_at).toLocaleString('fr-FR')+'.';
  }
  function printPersonalProject(){
    const data=getProjectData();
    if(!data.title){$('personalProjectStatus').textContent='Ajoute un titre avant d’imprimer.';return;}
    const rows=data.budgetItems.map(x=>'<tr><td>'+escapeHtml(x.name)+'</td><td>'+escapeHtml(x.quantity)+'</td><td>'+money(x.unitPrice)+'</td><td>'+money(x.quantity*x.unitPrice)+'</td></tr>').join('');
    const total=data.budgetItems.reduce((sum,x)=>sum+x.quantity*x.unitPrice,0);
    const win=window.open('','_blank','width=1000,height=800');
    if(!win){$('personalProjectStatus').textContent='Autorise les fenêtres pop-up pour imprimer.';return;}
    win.document.write('<!doctype html><html lang="fr"><meta charset="utf-8"><title>'+escapeHtml(data.title)+'</title><style>body{font:15px Arial,sans-serif;color:#173c29;margin:32px}h1,h2{color:#075b35}header{border-bottom:3px solid #075b35;padding-bottom:18px;margin-bottom:24px}table{width:100%;border-collapse:collapse;margin-top:16px}th,td{border:1px solid #ccd9cf;padding:9px;text-align:left}th{background:#eef5ef}.meta{display:grid;grid-template-columns:repeat(2,1fr);gap:10px}.meta p{margin:4px 0}.notes{white-space:pre-wrap}@media print{button{display:none}}</style><body><header><small>FÉDÉRATION DAHIRA JAZBUL QULOOB · DOSSIER PERSONNEL</small><h1>'+escapeHtml(data.title)+'</h1><p>'+escapeHtml(data.objective)+'</p></header><div class="meta"><p><b>Période :</b> '+escapeHtml(data.startDate||'—')+' au '+escapeHtml(data.endDate||'—')+'</p><p><b>Participants :</b> '+escapeHtml(data.participants||'—')+'</p><p><b>Budget cible :</b> '+money(data.targetBudget)+'</p><p><b>Contribution :</b> '+money(data.contributionAmount)+' / '+escapeHtml(data.contributionFrequency)+'</p></div><h2>Prévision budgétaire</h2><table><thead><tr><th>Désignation</th><th>Quantité</th><th>Prix unitaire</th><th>Total</th></tr></thead><tbody>'+rows+'</tbody><tfoot><tr><th colspan="3">Total estimatif</th><th>'+money(total)+'</th></tr></tfoot></table><h2>Notes et organisation</h2><p class="notes">'+escapeHtml(data.notes||'—')+'</p><script>window.onload=()=>window.print()<\/script></body></html>');
    win.document.close();
  }
  document.addEventListener('DOMContentLoaded',()=>{
    $('personalProjectForm')?.addEventListener('submit',savePersonalProject);
    $('addProjectBudgetLine')?.addEventListener('click',()=>{budgetItems.push({name:'',quantity:1,unitPrice:0});renderBudgetItems();});
    $('printPersonalProject')?.addEventListener('click',printPersonalProject);
  });
  window.loadPersonalProject=loadPersonalProject;
})();