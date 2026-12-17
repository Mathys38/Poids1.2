"use strict";
const $=id=>document.getElementById(id);
const LEGACY_KEY="objectif80kg_v1", LEGACY_MEAT="objectifMathys_meats_v1", LEGACY_GOAL="objectifMathys_stepGoal", LEGACY_THEME="objectif80theme";
const REGISTRY_KEY="objectifMathys_profiles_v14", profileKey=id=>"objectifMathys_profile_v14_"+id;
let toastTimer;
function read(key,fallback){try{const v=JSON.parse(localStorage.getItem(key));return v==null?fallback:v}catch{return fallback}}
function write(key,v){try{localStorage.setItem(key,JSON.stringify(v));return true}catch{notify("Stockage indisponible : la sauvegarde n’a pas fonctionné.");return false}}
function initial(start=null,goal=null){return {start,goal,weights:[],daily:{},foods:{},mealSwaps:{},shopping:{}}}
function object(v){return v&&typeof v==="object"&&!Array.isArray(v)?v:{}}
function readRegistry(){const r=read(REGISTRY_KEY,null);if(!r||!Array.isArray(r.profiles))return null;const profiles=r.profiles.filter(p=>p&&typeof p.id==="string"&&/^[a-zA-Z0-9_-]+$/.test(p.id)&&typeof p.name==="string"&&p.name.trim());return profiles.length?{profiles,activeId:profiles.some(p=>p.id===r.activeId)?r.activeId:profiles[0].id}:null}
function normalRecord(record){const raw=object(record), d=object(raw.data);const goal=Number(raw.stepGoal);return {data:{...initial(),...d,weights:Array.isArray(d.weights)?d.weights:[],daily:object(d.daily),foods:object(d.foods),mealSwaps:object(d.mealSwaps),shopping:object(d.shopping)},weeklyMeats:object(raw.weeklyMeats),stepGoal:goal>=1&&goal<=100000?goal:6000,theme:raw.theme==="dark"?"dark":raw.theme==="light"?"light":null}}
function newID(){return typeof crypto!=="undefined"&&crypto.randomUUID?crypto.randomUUID():"p-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2)}
let registry=readRegistry();
if(!registry){
 let legacyTheme=null;try{legacyTheme=localStorage.getItem(LEGACY_THEME)}catch{}
 const legacy=normalRecord({data:{...initial(),...object(read(LEGACY_KEY,{}))},weeklyMeats:read(LEGACY_MEAT,{}),stepGoal:read(LEGACY_GOAL,6000),theme:legacyTheme});
 registry={profiles:[{id:"mathys",name:"Mathys"}],activeId:"mathys"};
 if(write(profileKey("mathys"),legacy))write(REGISTRY_KEY,registry);
}
let activeId=registry.activeId;
let record=normalRecord(read(profileKey(activeId),{})), data=record.data, weeklyMeats=record.weeklyMeats, stepGoal=record.stepGoal, themePref=record.theme;
function activeProfile(){return registry.profiles.find(p=>p.id===activeId)||{id:activeId,name:"Profil"}}
function weightText(value){return value==null?"—":fmt(value,1)+" kg"}
function persist(){const fresh=readRegistry();if(fresh&&!fresh.profiles.some(p=>p.id===activeId)){notify("Ce profil a été supprimé dans une autre fenêtre.");return false}return write(profileKey(activeId),{data,weeklyMeats,stepGoal,theme:themePref})}
function storeRegistry(next){if(!write(REGISTRY_KEY,next))return false;registry=next;return true}
function validWeight(input){return input.value===""?null:Number(input.value)}
function clearLegacy(id){if(id!=="mathys")return;try{[LEGACY_KEY,LEGACY_MEAT,LEGACY_GOAL,LEGACY_THEME].forEach(k=>localStorage.removeItem(k))}catch{}}
const fmt=(n,d=0)=>Number(n).toLocaleString("fr-FR",{maximumFractionDigits:d});
const dateKey=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
const today=()=>dateKey(new Date());
const localDate=k=>new Date(k+"T12:00:00");
const addDays=(d,n)=>{const a=new Date(d);a.setDate(a.getDate()+n);return a};
const monday=d=>addDays(d,-((d.getDay()+6)%7));
const displayDate=d=>d.toLocaleDateString("fr-FR",{day:"numeric",month:"short"});
const getDay=k=>data.daily[k]||{steps:0,minutes:0,km:0,water:0};
const editDay=()=>data.daily[today()]||(data.daily[today()]={...getDay(today())});
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function notify(s){$("toast").textContent=s;$("toast").classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>$("toast").classList.remove("show"),3000)}
const colors=()=>getComputedStyle(document.documentElement);
function latest(){const sorted=data.weights.slice().sort((a,b)=>a.date.localeCompare(b.date));return sorted.length?Number(sorted[sorted.length-1].kg):data.start==null?null:Number(data.start)}
function setBar(id,value){$(id).style.width=Math.max(0,Math.min(100,value))+"%"}
let page="home", weekOffset=0, shownDate=today(), journalDate=today(), openDays=new Set();
function navigate(id){if(!$(id)||!$(id).classList.contains("page"))return;page=id;document.querySelectorAll(".page").forEach(s=>s.classList.toggle("active",s.id===id));document.querySelectorAll(".tab").forEach(b=>{const on=b.dataset.go===(id==="weight"||id==="water"?"home":id);b.classList.toggle("active",on);on?b.setAttribute("aria-current","page"):b.removeAttribute("aria-current")});render();if(id==="calendar")renderCalendar(true);if(id==="walk")fillWalk();if(id==="progress")fillGoals();if(id==="profiles")renderProfiles();window.scrollTo(0,0)}
document.querySelectorAll("[data-go]").forEach(b=>b.onclick=()=>{if(b.dataset.go==="food")journalDate=today();navigate(b.dataset.go)});
function render(){
 const d=getDay(today()), w=latest(), lost=w==null||data.start==null?null:Number(data.start)-w, span=data.start==null||data.goal==null?0:Number(data.start)-Number(data.goal), progress=span>0&&lost!=null?Math.max(0,Math.min(100,lost/span*100)):0, steps=Number(d.steps)||0, water=Number(d.water)||0, sp=Math.min(100,steps/stepGoal*100);
 $("todayLabel").textContent=new Date().toLocaleDateString("fr-FR",{weekday:"long",day:"numeric",month:"long"});
 $("dayShort").textContent=new Date().toLocaleDateString("fr-FR",{day:"numeric",month:"short"});
 $("currentWeight").textContent=w==null?"—":fmt(w,1);$("weightChange").textContent=lost==null?"Ajoute une pesée pour commencer":lost===0?"Point de départ":fmt(Math.abs(lost),1)+" kg "+(lost>0?"de moins":"de plus")+" depuis le départ";$("startLabel").textContent="Départ "+weightText(data.start);$("goalLabel").textContent="Objectif "+weightText(data.goal);$("progressPct").textContent=span>0?fmt(progress)+" %":"—";setBar("weightBar",progress);
 $("stepsToday").textContent=fmt(steps);$("homeStepGoal").textContent=fmt(stepGoal);setBar("stepsBar",sp);$("walkSteps").textContent=fmt(steps);$("stepPercent").textContent=fmt(sp)+" %";$("stepRing").style.setProperty("--percent",sp+"%");$("stepRemaining").textContent=steps>=stepGoal?"Objectif atteint !":"Il reste "+fmt(stepGoal-steps)+" pas jusqu’à ton objectif.";
 $("waterToday").textContent=fmt(water/1000,2)+" L";$("waterBig").textContent=fmt(water/1000,2)+" L";setBar("waterBar",water/2000*100);
 $("summaryStart").textContent=weightText(data.start);$("summaryWeight").textContent=weightText(w);$("summaryLost").textContent=lost==null?"—":(lost<0?"+":lost>0?"−":"")+fmt(Math.abs(lost),1)+" kg";$("summaryGoal").textContent=weightText(data.goal);
 $("weightLatest").textContent=weightText(w);$("weightHistory").innerHTML=data.weights.length?data.weights.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(x=>'<div class="detail"><span>'+esc(displayDate(localDate(x.date)))+' · '+esc(x.date.slice(0,4))+'</span><strong>'+fmt(x.kg,1)+' kg</strong><button data-weight-date="'+esc(x.date)+'" aria-label="Supprimer cette pesée">×</button></div>').join(""):'<p class="helper">Aucune pesée enregistrée.</p>';
 const foods=foodsFor(today());$("foodHome").textContent=foods.length?foods.length+" repas ou aliments notés aujourd’hui":"Noter mes repas";
 renderJournal();renderFoodHistory();
 const days=Array.from({length:7},(_,i)=>addDays(new Date(),i-6)), max=Math.max(stepGoal,...days.map(t=>Number(getDay(dateKey(t)).steps)||0));
 $("walkHistory").innerHTML=days.map(t=>{const n=Number(getDay(dateKey(t)).steps)||0;return '<div><small>'+fmt(n)+'</small><div class="barbox"><i style="height:'+Math.min(100,n/max*100)+'%"></i></div><small>'+t.toLocaleDateString("fr-FR",{weekday:"short"}).replace(".","")+'</small></div>'}).join("");
 const plan=makePlan(monday(new Date())),lunch=confirmedEntry(today(),1);$("todayMeal").textContent=lunch?"Déjeuner confirmé : "+lunch.name:plan[(new Date().getDay()+6)%7][1].title;
 if(page==="weight")drawChart();
 renderProfileHeader();
}
function fillWalk(){const d=getDay(today());$("stepsInput").value=d.steps||0;$("walkMinutes").value=d.minutes||0;$("walkKm").value=d.km||0;$("stepGoalInput").value=stepGoal}
function fillGoals(){$("startWeight").value=data.start??"";$("goalWeight").value=data.goal??""}
$("walkForm").onsubmit=e=>{e.preventDefault();const d=editDay();d.steps=Number($("stepsInput").value);d.minutes=Number($("walkMinutes").value)||0;d.km=Number($("walkKm").value)||0;if(persist())notify("Marche enregistrée");render()};
document.querySelectorAll("[data-add-steps]").forEach(b=>b.onclick=()=>{const d=editDay();d.steps=Math.min(100000,(Number(d.steps)||0)+Number(b.dataset.addSteps));if(persist())notify("Pas ajoutés");render();fillWalk()});
$("stepGoalForm").onsubmit=e=>{e.preventDefault();stepGoal=Number($("stepGoalInput").value);if(persist())notify("Objectif enregistré");render()};
$("weightDate").value=today();$("weightDate").max=today();
$("weightForm").onsubmit=e=>{e.preventDefault();const date=$("weightDate").value,kg=Number($("weightInput").value);data.weights=data.weights.filter(x=>x.date!==date);data.weights.push({date,kg});if(data.start==null)data.start=kg;if(persist())notify("Pesée enregistrée");$("weightInput").value="";render()};
$("weightHistory").onclick=e=>{const k=e.target.dataset.weightDate;if(k&&confirm("Supprimer cette pesée ?")){data.weights=data.weights.filter(x=>x.date!==k);persist();render()}};
const mealNames=["Petit-déjeuner","Déjeuner","Collation","Dîner"];
function foodsFor(date){return Array.isArray(data.foods[date])?data.foods[date]:[]}
function validJournalDate(date){return typeof date==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(date)&&!Number.isNaN(localDate(date).getTime())&&dateKey(localDate(date))===date&&date<=today()}
function confirmedEntry(date,slot){return foodsFor(date).find(f=>f.source==="plan"&&f.slot===slot)}
function editFoods(date){if(!Array.isArray(data.foods[date]))data.foods[date]=[];return data.foods[date]}
function renderJournal(){
 if(!validJournalDate(journalDate))journalDate=today();
 const foods=foodsFor(journalDate),total=foods.reduce((n,f)=>n+(Number(f.kcal)||0),0);
 $("foodDate").max=today();$("foodDate").value=journalDate;$("foodDateLabel").textContent=journalDate===today()?"Aujourd’hui":localDate(journalDate).toLocaleDateString("fr-FR",{weekday:"long",day:"numeric",month:"long",year:"numeric"});
 $("nextFoodDay").disabled=journalDate>=today();$("foodCount").textContent=foods.length+" noté"+(foods.length>1?"s":"");$("foodTotal").textContent=fmt(total);
 $("foodList").innerHTML=foods.length?foods.map((f,i)=>'<div class="detail journal-entry"><span class="journal-desc"><strong>'+esc(f.name)+'</strong><small>'+esc(f.meal)+'</small>'+(f.source==="plan"?'<small class="record-tag">✓ Confirmé depuis le menu</small>':'')+'</span><strong>'+(f.kcal==null?"—":fmt(f.kcal)+" kcal")+'</strong><button data-food-index="'+i+'" aria-label="Supprimer cet aliment">×</button></div>').join(""):'<p class="helper">Aucun repas enregistré à cette date.</p>';
}
function renderFoodHistory(){
 const dates=Object.keys(data.foods).filter(k=>validJournalDate(k)&&foodsFor(k).length).sort().reverse();
 $("historyCount").textContent=dates.length+" jour"+(dates.length>1?"s":"");
 $("foodHistory").innerHTML=dates.length?dates.slice(0,7).map(k=>{const entries=foodsFor(k),confirmed=entries.filter(x=>x.source==="plan").length;return '<button class="history-day" data-history-date="'+esc(k)+'"><span>'+esc(localDate(k).toLocaleDateString("fr-FR",{weekday:"short",day:"numeric",month:"short",year:"numeric"}))+'</span><span>'+entries.length+' noté'+(entries.length>1?'s':'')+(confirmed?' · '+confirmed+' confirmé'+(confirmed>1?'s':''):'')+' ›</span></button>'}).join(""):'<p class="helper">Ton historique apparaîtra dès le premier repas enregistré.</p>';
}
function setJournalDate(date){if(validJournalDate(date)){journalDate=date;renderJournal()}else{$("foodDate").value=journalDate;notify("Choisis une date passée ou aujourd’hui.")}}
$("prevFoodDay").onclick=()=>setJournalDate(dateKey(addDays(localDate(journalDate),-1)));
$("nextFoodDay").onclick=()=>setJournalDate(dateKey(addDays(localDate(journalDate),1)));
$("foodTodayBtn").onclick=()=>setJournalDate(today());
$("foodDate").onchange=()=>setJournalDate($("foodDate").value);
$("foodHistory").onclick=e=>{const btn=e.target.closest("[data-history-date]");if(btn&&validJournalDate(btn.dataset.historyDate)){journalDate=btn.dataset.historyDate;navigate("food")}};
$("foodForm").onsubmit=e=>{e.preventDefault();const name=$("foodName").value.trim();if(!name||!validJournalDate(journalDate))return;const kcal=$("foodCalories").value===""?null:Number($("foodCalories").value);const items=editFoods(journalDate);items.push({name,kcal,meal:$("foodMeal").value});if(persist()){notify("Repas ajouté au journal");$("foodForm").reset()}else items.pop();render()};
$("foodList").onclick=e=>{const index=e.target.dataset.foodIndex;if(index!==undefined){const items=editFoods(journalDate),i=Number(index);if(!Number.isInteger(i)||i<0||i>=items.length)return;const removed=items.splice(i,1)[0];if(persist())notify("Repas retiré du journal");else items.splice(i,0,removed);render();renderCalendar()}};
let waterUndo=[];
document.querySelectorAll("[data-add-water]").forEach(b=>b.onclick=()=>{const d=editDay(),n=Number(b.dataset.addWater);waterUndo.push({date:today(),n});d.water=(Number(d.water)||0)+n;persist();render();notify("Hydratation enregistrée")});
$("undoWater").onclick=()=>{const last=waterUndo.pop();if(last&&last.date===today()){const d=editDay();d.water=Math.max(0,(Number(d.water)||0)-last.n);persist();render()}else notify("Aucun ajout récent à annuler")};
$("waterReset").onclick=()=>{if(confirm("Remettre à zéro l’eau enregistrée aujourd’hui ?")){editDay().water=0;waterUndo=[];persist();render()}};
$("goalsForm").onsubmit=e=>{e.preventDefault();const start=validWeight($("startWeight")),goal=validWeight($("goalWeight"));if(start!=null&&goal!=null&&goal>start){notify("L’objectif de perte de poids doit être inférieur ou égal au départ.");return}data.start=start;data.goal=goal;if(persist())notify("Objectifs enregistrés");render()};
$("exportData").onclick=()=>{const a=document.createElement("a"),url=URL.createObjectURL(new Blob([JSON.stringify({version:"1.5",profile:activeProfile().name,...data,weeklyMeats,stepGoal},null,2)],{type:"application/json"}));a.href=url;a.download="perte-de-poids-profil-"+activeProfile().name.replace(/[^a-zA-Z0-9_-]/g,"_")+".json";a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)};
$("clearData").onclick=()=>{if(confirm("Réinitialiser les données de "+activeProfile().name+" ? Les autres profils ne seront pas modifiés.")){data=initial();weeklyMeats={};stepGoal=6000;waterUndo=[];if(persist()){clearLegacy(activeId);notify("Profil réinitialisé")}fillGoals();fillWalk();render();if(page==="calendar")renderCalendar(true)}};
function drawChart(){const c=$("weightChart");if(!c.clientWidth)return;const ratio=Math.min(2,window.devicePixelRatio||1),width=c.clientWidth,height=c.clientHeight;c.width=width*ratio;c.height=height*ratio;const ctx=c.getContext("2d");ctx.scale(ratio,ratio);const cs=colors(),muted=cs.getPropertyValue("--muted"),line=cs.getPropertyValue("--line"),primary=cs.getPropertyValue("--primary"),arr=data.weights.slice().sort((a,b)=>a.date.localeCompare(b.date)).slice(-20);ctx.font="12px sans-serif";ctx.fillStyle=muted;if(!arr.length){ctx.textAlign="center";ctx.fillText("Ton évolution apparaîtra ici",width/2,height/2);return}const values=arr.map(x=>Number(x.kg)),low=Math.min(...values)-1,high=Math.max(...values)+1,left=42,right=14,top=12,bottom=28;for(let i=0;i<4;i++){const y=top+i*(height-top-bottom)/3;ctx.strokeStyle=line;ctx.beginPath();ctx.moveTo(left,y);ctx.lineTo(width-right,y);ctx.stroke();ctx.fillStyle=muted;ctx.textAlign="right";ctx.fillText(fmt(high-i*(high-low)/3,1),left-6,y+4)}const pos=arr.map((x,i)=>[left+(arr.length===1?.5:i/(arr.length-1))*(width-left-right),top+(high-x.kg)/(high-low)*(height-top-bottom)]);ctx.strokeStyle=primary;ctx.lineWidth=2.5;ctx.beginPath();pos.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.stroke();pos.forEach(([x,y])=>{ctx.beginPath();ctx.fillStyle=primary;ctx.arc(x,y,3.8,0,Math.PI*2);ctx.fill()});ctx.fillStyle=muted;ctx.textAlign="left";ctx.fillText(displayDate(localDate(arr[0].date)),left,height-5);if(arr.length>1){ctx.textAlign="right";ctx.fillText(displayDate(localDate(arr[arr.length-1].date)),width-right,height-5)}}
window.addEventListener("resize",()=>{if(page==="weight")drawChart()});
function theme(dark){document.documentElement.dataset.theme=dark?"dark":"light";$("themeBtn").textContent=dark?"☀":"☾";if(page==="weight")drawChart()}
theme(themePref==="dark"||(!themePref&&matchMedia("(prefers-color-scheme: dark)").matches));
$("themeBtn").onclick=()=>{const dark=document.documentElement.dataset.theme!=="dark";themePref=dark?"dark":"light";theme(dark);persist()};
// Planification stable par lundi local. Les courses proviennent des ingrédients de chaque repas.
const meats=["Poulet","Dinde","Bœuf","Porc","Veau","Agneau"];
const defaultMeats=["Poulet","Dinde","Bœuf"];
const proteinLabel={Poulet:"poulet",Dinde:"dinde","Bœuf":"bœuf",Porc:"porc",Veau:"veau",Agneau:"agneau"};
const recipe=(title,ingredients)=>({title,ingredients});
const breakfasts=[
recipe("Porridge à la banane et aux noix",["Flocons d’avoine","Lait","Bananes","Noix"]),
recipe("Œufs brouillés, tartines et orange",["Œufs","Pain complet","Oranges"]),
recipe("Fromage blanc, pommes et avoine",["Fromage blanc","Pommes","Flocons d’avoine"]),
recipe("Pancakes à l’avoine, yaourt et fruit",["Flocons d’avoine","Œufs","Lait","Yaourt nature","Fruits de saison"]),
recipe("Tartines de fromage frais et poire",["Pain complet","Fromage frais","Poires"]),
recipe("Bol de yaourt, muesli et banane",["Yaourt nature","Muesli nature","Bananes"]),
recipe("Omelette, pain complet et fruit",["Œufs","Pain complet","Fruits de saison"]),
recipe("Porridge pomme-cannelle",["Flocons d’avoine","Lait","Pommes","Cannelle"]),
recipe("Fromage blanc, tartines et kiwi",["Fromage blanc","Pain complet","Kiwis"])
];
const snacks=[
recipe("Yaourt nature et pomme",["Yaourt nature","Pommes"]),
recipe("Banane et noix",["Bananes","Noix"]),
recipe("Fromage blanc et poire",["Fromage blanc","Poires"]),
recipe("Fruit et tartine",["Fruits de saison","Pain complet"]),
recipe("Yaourt et fruits de saison",["Yaourt nature","Fruits de saison"]),
recipe("Pomme et amandes",["Pommes","Amandes"]),
recipe("Orange et fromage blanc",["Oranges","Fromage blanc"]),
recipe("Pain complet et fromage frais",["Pain complet","Fromage frais"])
];
const vegetarian=[
recipe("Omelette, pommes de terre et salade",["Œufs","Pommes de terre","Salade","Huile"]),
recipe("Dahl de lentilles corail, riz et carottes",["Lentilles corail","Riz","Carottes","Oignons","Épices","Huile"]),
recipe("Chili de haricots rouges, riz et poivrons",["Haricots rouges","Riz","Poivrons","Tomates concassées","Oignons","Huile"]),
recipe("Semoule, pois chiches et courgettes",["Semoule","Pois chiches","Courgettes","Huile"]),
recipe("Riz sauté aux œufs et légumes",["Riz","Œufs","Légumes surgelés","Huile"]),
recipe("Pâtes aux lentilles et sauce tomate",["Pâtes complètes","Lentilles","Tomates concassées","Oignons","Huile"]),
recipe("Salade de lentilles, crudités, œufs et pain",["Lentilles","Crudités","Œufs","Pain complet","Huile"]),
recipe("Soupe de pois chiches et légumes, tartines",["Pois chiches","Légumes surgelés","Pain complet","Oignons","Fromage frais"]),
recipe("Gratin de pommes de terre, brocoli et œufs",["Pommes de terre","Brocoli","Œufs","Lait","Fromage râpé"]),
recipe("Wrap aux haricots rouges, maïs et crudités",["Tortillas","Haricots rouges","Maïs","Crudités","Yaourt nature"]),
recipe("Boulgour aux pois chiches, carottes et épices",["Boulgour","Pois chiches","Carottes","Épices","Huile"])
];
const templates=[
["{M} émincé, riz et légumes",["Riz","Légumes surgelés","Huile","Épices"]],
["{M} au four, pommes de terre et haricots verts",["Pommes de terre","Haricots verts","Huile","Épices"]],
["Pâtes, {m}, tomates et courgettes",["Pâtes complètes","Tomates concassées","Courgettes","Oignons","Huile"]],
["Poêlée : {m}, boulgour et carottes",["Boulgour","Carottes","Oignons","Huile"]],
["Wrap : {m}, crudités et sauce au yaourt",["Tortillas","Crudités","Yaourt nature"]],
["{M} paprika, semoule et poivrons",["Semoule","Poivrons","Épices","Huile"]],
["{M} mijoté, pommes de terre et carottes",["Pommes de terre","Carottes","Oignons","Huile"]],
["{M} à la tomate, riz et brocoli",["Tomates concassées","Riz","Brocoli","Oignons","Huile"]],
["Bowl : {m}, pois chiches et légumes",["Pois chiches","Légumes surgelés","Riz","Huile"]],
["{M} aux herbes, purée et salade",["Pommes de terre","Lait","Salade","Huile"]],
["{M} curry doux, riz et épinards",["Riz","Épinards","Épices","Yaourt nature","Huile"]]
];
function meatRecipe(meat,n){const t=templates[n%templates.length],m=proteinLabel[meat],title=t[0].replace("{M}",m[0].toUpperCase()+m.slice(1)).replace("{m}",m);return recipe(title,[meat,...t[1]])}
function weekKey(d){return dateKey(monday(d))}
function chosenMeats(start){const key=weekKey(start);return Object.prototype.hasOwnProperty.call(weeklyMeats,key)&&Array.isArray(weeklyMeats[key])?meats.filter(m=>weeklyMeats[key].includes(m)):defaultMeats.slice()}
function seedWeek(d){return Math.floor(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/(7*86400000))}
function pick(list,n){return list[((n%list.length)+list.length)%list.length]}
function makePlan(start){
 const key=weekKey(start),seed=seedWeek(start),selected=chosenMeats(start),swaps=data.mealSwaps[key]||{};let meatIndex=0;
 return Array.from({length:7},(_,i)=>{
 const slot=(s)=>Math.max(0,Number(swaps[i+"-"+s])||0);
 const main=(s)=>{
  const isMeat=selected.length>0&&((s===1&&i!==2)||(s===3&&i===5)); // seven meat meals at most; other mains remain plant/egg based
  if(isMeat){const chosen=selected[meatIndex++%selected.length];return meatRecipe(chosen,((seed*2+i*3+s+slot(s))%templates.length+templates.length)%templates.length)}
  return pick(vegetarian,seed*2+i*3+s+slot(s));
 };
 return [pick(breakfasts,seed+i+slot(0)),main(1),pick(snacks,seed*3+i+slot(2)),main(3)];
 });
}
const startFor=()=>monday(addDays(new Date(),weekOffset*7));
function markDraft(){const selected=[...$("meatOptions").querySelectorAll("input:checked")].map(x=>x.value);$("meatCount").textContent=selected.length?selected.length+" choisie"+(selected.length>1?"s":""):"Sans viande";$("meatStatus").textContent="Choix modifiés : appuie sur Appliquer."}
$("meatOptions").innerHTML=meats.map(m=>'<label class="meat-option"><input type="checkbox" value="'+esc(m)+'"><span>'+esc(m)+'</span></label>').join("");
$("meatOptions").onchange=markDraft;
function renderCalendar(resetOpen=false){
 const start=startFor(),key=weekKey(start),end=addDays(start,6),selected=chosenMeats(start),plan=makePlan(start);
 $("weekLabel").textContent=weekOffset===0?"Cette semaine":weekOffset===1?"Semaine prochaine":weekOffset===-1?"Semaine précédente":"Semaine du "+displayDate(start);
 $("weekHint").textContent=displayDate(start)+" – "+displayDate(end)+" "+end.getFullYear();
 $("prevWeek").disabled=weekOffset<=-4;$("nextWeek").disabled=weekOffset>=1;
 $("currentWeekBtn").classList.toggle("selected",weekOffset===0);$("nextWeekBtn").classList.toggle("selected",weekOffset===1);
 $("currentWeekBtn").setAttribute("aria-pressed",String(weekOffset===0));$("nextWeekBtn").setAttribute("aria-pressed",String(weekOffset===1));
 $("meatOptions").querySelectorAll("input").forEach(cb=>cb.checked=selected.includes(cb.value));
 $("meatCount").textContent=selected.length?selected.length+" choisie"+(selected.length>1?"s":""):"Sans viande";
 $("meatStatus").textContent=selected.length?"Menus avec : "+selected.join(", ")+".":"Menus sans viande : œufs et légumineuses.";
 if(resetOpen){openDays=new Set([weekOffset===0?(new Date().getDay()+6)%7:0])}
 $("mealCalendar").innerHTML=plan.map((meals,i)=>{
  const d=addDays(start,i),date=dateKey(d),confirmed=meals.filter((_,j)=>confirmedEntry(date,j)).length;
  return '<details class="day-card" data-day="'+i+'"'+(openDays.has(i)?" open":"")+'><summary><div><strong>'+esc(d.toLocaleDateString("fr-FR",{weekday:"long"}).replace(/^./,c=>c.toUpperCase()))+'</strong><small>'+esc(displayDate(d))+'</small></div><div class="day-status">'+(date===today()?'<span class="chip">Aujourd’hui</span>':'')+(confirmed?'<span class="chip">'+confirmed+' confirmé'+(confirmed>1?'s':'')+'</span>':'')+'</div></summary><div class="meals">'+meals.map((r,j)=>{
   const saved=confirmedEntry(date,j),name=j===2?"Collation (si faim)":mealNames[j],slot=i+"-"+j;
   return '<div class="meal-row'+(saved?" confirmed":"")+'"><div><b>'+name+'</b><span>'+esc(saved?saved.name:r.title)+'</span>'+(saved?'<span class="meal-recorded">✓ Dans ton journal</span>':'')+'</div><div class="meal-actions">'+(saved?'<button class="confirmed-meal" data-unconfirm="'+slot+'" aria-label="Annuler la confirmation de '+name+'">Annuler</button>':'<button data-swap="'+slot+'" aria-label="Changer '+name+'">Changer</button>'+(date<=today()?'<button class="confirm-meal" data-confirm="'+slot+'" aria-label="Confirmer '+name+' comme pris">Repas pris ✓</button>':''))+'</div></div>';
  }).join("")+'</div></details>';
 }).join("");
 document.querySelectorAll(".day-card").forEach(d=>d.addEventListener("toggle",()=>{const i=Number(d.dataset.day);d.open?openDays.add(i):openDays.delete(i)}));
 renderShopping(key,shoppingPlan(start,plan));
}
function renderShopping(key,plan){const ingredients=[...new Set(plan.flatMap(day=>day.flatMap(r=>r.ingredients)))].sort((a,b)=>a.localeCompare(b,"fr")),checked=Array.isArray(data.shopping[key])?data.shopping[key]:[];$("shopCount").textContent=ingredients.filter(x=>checked.includes(x)).length+"/"+ingredients.length;$("shoppingList").innerHTML=ingredients.map(x=>'<label class="shopping-item"><input type="checkbox" value="'+esc(x)+'"'+(checked.includes(x)?" checked":"")+'><span>'+esc(x)+'</span></label>').join("")}
function changeWeek(n){weekOffset=Math.max(-4,Math.min(1,n));renderCalendar(true)}
$("prevWeek").onclick=()=>changeWeek(weekOffset-1);$("nextWeek").onclick=()=>changeWeek(weekOffset+1);
$("currentWeekBtn").onclick=()=>changeWeek(0);$("nextWeekBtn").onclick=()=>changeWeek(1);
$("applyMeat").onclick=()=>{const key=weekKey(startFor());weeklyMeats[key]=[...$("meatOptions").querySelectorAll("input:checked")].map(cb=>cb.value);delete data.mealSwaps[key];const ok=persist();renderCalendar();render();if(ok)notify("Menus et courses mis à jour")};
$("resetMeat").onclick=()=>{const key=weekKey(startFor());delete weeklyMeats[key];delete data.mealSwaps[key];persist();renderCalendar();render();notify("Sélection rétablie")};
function decodeSlot(value){if(typeof value!=="string"||!(/^[0-6]-[0-3]$/).test(value))return null;const [day,slot]=value.split("-").map(Number);const start=startFor(),date=dateKey(addDays(start,day));return {start,date,day,slot,key:weekKey(start),id:value}}
function shoppingPlan(start,plan){return plan.map((meals,i)=>meals.map((r,j)=>{const entry=confirmedEntry(dateKey(addDays(start,i)),j);return entry&&Array.isArray(entry.ingredients)?{title:entry.name,ingredients:entry.ingredients}:r}))}
function confirmMeal(value){const x=decodeSlot(value);if(!x||!validJournalDate(x.date)||confirmedEntry(x.date,x.slot))return false;
 const r=makePlan(x.start)[x.day][x.slot],items=editFoods(x.date);
 items.push({name:r.title,meal:mealNames[x.slot],kcal:null,source:"plan",slot:x.slot,ingredients:r.ingredients.slice()});
 if(!persist()){items.pop();return false}
 openDays.add(x.day);renderCalendar();render();notify("Repas ajouté à ton historique");return true
}
function unconfirmMeal(value){const x=decodeSlot(value);if(!x)return false;const items=editFoods(x.date),i=items.findIndex(f=>f.source==="plan"&&f.slot===x.slot);if(i<0)return false;const removed=items.splice(i,1)[0];
 if(!persist()){items.splice(i,0,removed);return false}
 openDays.add(x.day);renderCalendar();render();notify("Confirmation annulée");return true
}
$("mealCalendar").onclick=e=>{
 const b=e.target.closest("button");if(!b)return;
 if(b.dataset.confirm!==undefined){confirmMeal(b.dataset.confirm);return}
 if(b.dataset.unconfirm!==undefined){unconfirmMeal(b.dataset.unconfirm);return}
 const x=decodeSlot(b.dataset.swap);if(!x||confirmedEntry(x.date,x.slot))return;if(!data.mealSwaps[x.key])data.mealSwaps[x.key]={};data.mealSwaps[x.key][x.id]=(Number(data.mealSwaps[x.key][x.id])||0)+1;openDays.add(x.day);if(persist())notify("Repas remplacé");renderCalendar();render();
};
$("shoppingList").onchange=e=>{if(e.target.type==="checkbox"){const key=weekKey(startFor()),set=new Set(data.shopping[key]||[]);e.target.checked?set.add(e.target.value):set.delete(e.target.value);data.shopping[key]=[...set];persist();renderShopping(key,shoppingPlan(startFor(),makePlan(startFor())))}};
$("jumpShop").onclick=()=>$("shoppingCard").scrollIntoView({behavior:"smooth",block:"start"});
function refreshDate(){if(shownDate!==today()){if(journalDate===shownDate)journalDate=today();shownDate=today();weekOffset=0;$("weightDate").value=today();$("weightDate").max=today();render();fillWalk();renderCalendar(true)}}
document.addEventListener("visibilitychange",()=>{if(!document.hidden){refreshDate();render()}});
setInterval(refreshDate,60000);
function renderProfileHeader(){const p=activeProfile();$("headerAvatar").textContent=p.name.trim().slice(0,1).toUpperCase();$("headerProfileName").textContent=p.name;$("profileButton").setAttribute("aria-label","Changer de profil, actif : "+p.name);$("greeting").textContent="Salut, "+p.name+"."}
function renderProfiles(){
 const current=readRegistry();if(current)registry=current;
 $("profileCount").textContent=registry.profiles.length+" profil"+(registry.profiles.length>1?"s":"");
 $("profileList").innerHTML=registry.profiles.map(p=>'<button class="profile-row'+(p.id===activeId?' active':'')+'" data-profile-id="'+esc(p.id)+'"'+(p.id===activeId?' aria-current="true"':'')+'><span class="avatar">'+esc(p.name.trim().slice(0,1).toUpperCase())+'</span><span class="profile-row-name">'+esc(p.name)+'</span>'+(p.id===activeId?'<span class="chip">Actif</span>':'<span class="chevron">›</span>')+'</button>').join("");
 $("renameProfile").value=activeProfile().name;
 $("deleteProfile").disabled=registry.profiles.length<=1;
 $("deleteProfileHint").textContent=registry.profiles.length<=1?"Ajoute un autre profil avant de supprimer celui-ci.":"Cette action efface uniquement le profil actif et ses données.";
 renderProfileHeader();
}
function resetProfileView(){
 waterUndo=[];weekOffset=0;openDays=new Set();shownDate=today();journalDate=today();$("weightForm").reset();$("foodForm").reset();$("createProfileForm").reset();$("weightDate").value=today();$("weightDate").max=today();fillWalk();fillGoals();theme(themePref==="dark"||(!themePref&&matchMedia("(prefers-color-scheme: dark)").matches));renderCalendar(true);
}
function activateProfile(id){
 const fresh=readRegistry()||registry;if(!fresh.profiles.some(p=>p.id===id)){notify("Ce profil n’existe plus.");renderProfiles();return false}
 const raw=read(profileKey(id),null);if(!raw){notify("Impossible de charger ce profil. Les données existantes sont conservées.");return false}
 if(!storeRegistry({...fresh,activeId:id}))return false;
 activeId=id;record=normalRecord(raw);data=record.data;weeklyMeats=record.weeklyMeats;stepGoal=record.stepGoal;themePref=record.theme;resetProfileView();navigate("home");notify("Profil "+activeProfile().name+" actif");return true
}
$("profileList").onclick=e=>{const btn=e.target.closest("[data-profile-id]");if(btn)activateProfile(btn.dataset.profileId)};
$("createProfileForm").onsubmit=e=>{
 e.preventDefault();const name=$("profileName").value.trim(),start=validWeight($("profileStart")),goal=validWeight($("profileGoal"));if(!name){notify("Saisis un prénom ou un pseudo.");return}
 if(start!=null&&goal!=null&&goal>start){notify("L’objectif de perte de poids doit être inférieur ou égal au départ.");return}
 const fresh=readRegistry()||registry;if(fresh.profiles.some(p=>p.name.toLocaleLowerCase("fr-FR")===name.toLocaleLowerCase("fr-FR"))){notify("Ce nom est déjà utilisé. Choisis un autre pseudo.");return}
 const id=newID();if(!write(profileKey(id),{data:initial(start,goal),weeklyMeats:{},stepGoal:6000,theme:null}))return;
 if(!storeRegistry({profiles:[...fresh.profiles,{id,name}],activeId:id})){try{localStorage.removeItem(profileKey(id))}catch{}return}
 activateProfile(id);
};
$("renameProfileForm").onsubmit=e=>{e.preventDefault();const name=$("renameProfile").value.trim();if(!name)return;const fresh=readRegistry()||registry;if(fresh.profiles.some(p=>p.id!==activeId&&p.name.toLocaleLowerCase("fr-FR")===name.toLocaleLowerCase("fr-FR"))){notify("Ce nom est déjà utilisé.");return}if(storeRegistry({...fresh,profiles:fresh.profiles.map(p=>p.id===activeId?{...p,name}:p)})){renderProfiles();notify("Profil renommé")}};
$("deleteProfile").onclick=()=>{
 const fresh=readRegistry()||registry;if(fresh.profiles.length<=1)return;
 if(!confirm("Supprimer définitivement le profil "+activeProfile().name+" et ses données ? Les autres profils seront conservés."))return;
 const old=activeId,remaining=fresh.profiles.filter(p=>p.id!==old),next=remaining[0].id;
 if(!storeRegistry({profiles:remaining,activeId:next}))return;
 if(!activateProfile(next)){storeRegistry(fresh);return}
 try{localStorage.removeItem(profileKey(old));clearLegacy(old);notify("Profil supprimé")}catch{notify("Profil retiré, mais son stockage n’a pas pu être effacé.")}
};
window.addEventListener("storage",e=>{if(e.key===REGISTRY_KEY){const fresh=readRegistry();if(fresh){registry=fresh;if(!registry.profiles.some(p=>p.id===activeId)){activateProfile(registry.activeId);return}renderProfileHeader();if(page==="profiles")renderProfiles()}}});
render();fillWalk();fillGoals();renderCalendar(true);
let swRegistration=null;
function registerWorker(){
 if(!("serviceWorker" in navigator)||location.protocol==="file:")return Promise.resolve(null);
 return navigator.serviceWorker.register("./sw.js",{updateViaCache:"none"}).then(reg=>{swRegistration=reg;return reg});
}
if(typeof location!=="undefined"&&"serviceWorker" in navigator&&location.protocol!=="file:"){registerWorker().then(reg=>reg&&reg.update()).catch(()=>{});}
$("updateApp").onclick=async()=>{
 const button=$("updateApp"),status=$("updateStatus");
 if(typeof navigator==="undefined"||!("serviceWorker" in navigator)||location.protocol==="file:"){status.textContent="Ouvre l’application depuis son adresse HTTPS pour vérifier les mises à jour.";return}
 if(navigator.onLine===false){status.textContent="Pas de connexion Internet. Réessaie lorsque tu es connecté.";return}
 button.disabled=true;status.textContent="Recherche de la dernière version…";
 let timer,listener;
 try{
  const before=navigator.serviceWorker.controller,reg=swRegistration||await registerWorker();
  if(!reg)throw new Error("Service worker indisponible");
  const changed=new Promise(resolve=>{
   listener=()=>resolve(true);navigator.serviceWorker.addEventListener("controllerchange",listener,{once:true});
   timer=setTimeout(()=>resolve(false),15000);
  });
  await reg.update();
  if(reg.waiting)reg.waiting.postMessage({type:"SKIP_WAITING"});
  if(reg.installing||reg.waiting){
   status.textContent="Téléchargement de la mise à jour…";
   if(navigator.serviceWorker.controller===before&&!(await changed)){status.textContent="La mise à jour est encore en cours. Réessaie dans quelques instants.";return}
  }
  status.textContent="Rechargement de l’application… Tes données sont conservées.";
  // Le service worker privilégie le réseau ; les données locales ne sont jamais effacées.
  location.reload();
 }catch{status.textContent="Impossible de vérifier la mise à jour. Vérifie ta connexion et réessaie."}
 finally{if(timer)clearTimeout(timer);if(listener)navigator.serviceWorker.removeEventListener("controllerchange",listener);button.disabled=false}
};
