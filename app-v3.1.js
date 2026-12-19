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
let page="home", weekOffset=0, shownDate=today(), journalDate=today(), rhythmDate=today(), openDays=new Set();
const navGroup={calendar:"nutrition",food:"nutrition",routines:"nutrition",walk:"activity",water:"activity",weight:"progress",profiles:"settings",explore:"nutrition",wellness:"home"};
function navigate(id){
 if(!$(id)||!$(id).classList.contains("page"))return;
 page=id;
 document.querySelectorAll(".page").forEach(s=>s.classList.toggle("active",s.id===id));
 document.querySelectorAll(".tab").forEach(b=>{const on=b.dataset.go===(navGroup[id]||id);b.classList.toggle("active",on);on?b.setAttribute("aria-current","page"):b.removeAttribute("aria-current")});
 render();if(id==="calendar")renderCalendar(true);if(id==="walk")fillWalk();if(id==="water")fillWaterGoal();if(id==="explore"){exploreLimit=24;renderExplore()}if(id==="wellness"){wellnessDate=today();fillWellness()}if(id==="progress"||id==="settings")fillGoals();if(id==="profiles")renderProfiles();if(id==="routines"){fillRoutines();renderRhythm();}
 window.scrollTo(0,0);
}
document.querySelectorAll("[data-go]").forEach(b=>b.onclick=()=>{if(b.dataset.go==="food"){journalDate=today();$("foodTime").value=""}if(b.dataset.go==="explore")resetExpress();navigate(b.dataset.go)});
function scrollCard(id){const el=$(id);if(el&&el.scrollIntoView)el.scrollIntoView({behavior:typeof matchMedia!=="undefined"&&matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"start"})}
function openMealNow(){journalDate=today();navigate("food");$("foodTime").value=currentClockTime();$("foodName").value="";scrollCard("journalFormCard");if($("foodName").focus)$("foodName").focus({preventScroll:true})}
$("homeQuickMeal").onclick=openMealNow;
$("nutritionQuickMeal").onclick=openMealNow;
function openMenuPrefs(){if(page!=="calendar")navigate("calendar");$("menuPreferences").open=true;scrollCard("menuPreferences")}
function openGroceries(){if(page!=="calendar")navigate("calendar");scrollCard("shoppingCard")}
$("nutritionPreferences").onclick=openMenuPrefs;
$("jumpPrefs").onclick=openMenuPrefs;
$("nutritionGroceries").onclick=openGroceries;
$("jumpShopTop").onclick=openGroceries;
$("settingsReminders").onclick=()=>{navigate("routines");scrollCard("reminderSettings")};
$("newWeighIn").onclick=()=>{navigate("weight");scrollCard("weighInCard");if($("weightInput").focus)$("weightInput").focus({preventScroll:true})};
const DEFAULT_WATER_GOAL=1500;
function waterGoal(){const v=data.waterGoal;return Number.isInteger(v)&&v>=0&&v<=3000&&v%50===0?v:DEFAULT_WATER_GOAL}
function fillWaterGoal(){$("waterGoalInput").value=waterGoal();$("waterGoalFeedback").textContent=""}
function setWaterGoal(value){if(value===""||!Number.isInteger(Number(value))||Number(value)<0||Number(value)>3000||Number(value)%50!==0){$("waterGoalFeedback").textContent="Choisis de 0 à 3 000 ml, par pas de 50 ml.";return false}const old=data.waterGoal;data.waterGoal=Number(value);if(!persist()){if(old===undefined)delete data.waterGoal;else data.waterGoal=old;return false}fillWaterGoal();render();$("waterGoalFeedback").textContent=waterGoal()?"Objectif personnel enregistré.":"Objectif désactivé ; le suivi reste disponible.";return true}
function renderWater(water){
 const goal=waterGoal(),has=goal>0,pct=has?Math.min(100,Math.max(0,water/goal*100)):0,goalText=fmt(goal/1000,2)+" L";
 $("homeWaterGoal").textContent=has?"sur "+goalText:"eau enregistrée";
 $("homeWaterTrack").hidden=$("activityWaterTrack").hidden=!has;
 setBar("homeWaterBar",pct);setBar("activityWaterBar",pct);
 $("activityWaterGoal").textContent=has?"/ "+goalText:"";
 $("waterGoalLabel").textContent=has?"sur "+goalText:"eau enregistrée";
 $("waterRingTrack").style.setProperty("--water-pct",pct+"%");
 $("waterPercent").textContent=has?Math.round(pct)+" %":"Sans objectif";
 const status=has?(water>=goal?"Repère quotidien atteint":fmt((goal-water)/1000,2)+" L jusqu’au repère"):"Suivi libre, sans objectif";
 $("activityWaterStatus").textContent=status;$("waterRemaining").textContent=status;
 const days=Array.from({length:7},(_,i)=>addDays(new Date(),i-6)),max=Math.max(1,goal,...days.map(t=>Math.max(0,Number(getDay(dateKey(t)).water)||0)));
 $("waterHistory").innerHTML=days.map(t=>{const amount=Math.max(0,Number(getDay(dateKey(t)).water)||0);return '<div><small>'+fmt(amount/1000,2)+'</small><div class="barbox"><i style="height:'+Math.min(100,amount/max*100)+'%"></i></div><small>'+esc(t.toLocaleDateString("fr-FR",{weekday:"short"}).replace(".",""))+'</small></div>'}).join("");
}
function render(){
 const d=getDay(today()), w=latest(), lost=w==null||data.start==null?null:Number(data.start)-w, span=data.start==null||data.goal==null?0:Number(data.start)-Number(data.goal), progress=span>0&&lost!=null?Math.max(0,Math.min(100,lost/span*100)):0, steps=Number(d.steps)||0, water=Number(d.water)||0, sp=Math.min(100,steps/stepGoal*100);
 $("todayLabel").textContent=new Date().toLocaleDateString("fr-FR",{weekday:"long",day:"numeric",month:"long"});
 $("dayShort").textContent=new Date().toLocaleDateString("fr-FR",{day:"numeric",month:"short"});
 $("currentWeight").textContent=w==null?"—":fmt(w,1);$("weightChange").textContent=lost==null?"Ajoute une pesée pour commencer":lost===0?"Point de départ":fmt(Math.abs(lost),1)+" kg "+(lost>0?"de moins":"de plus")+" depuis le départ";$("startLabel").textContent="Départ "+weightText(data.start);$("goalLabel").textContent="Objectif "+weightText(data.goal);$("progressPct").textContent=span>0?fmt(progress)+" %":"—";setBar("weightBar",progress);
 $("stepsToday").textContent=fmt(steps);$("homeStepGoal").textContent=fmt(stepGoal);setBar("stepsBar",sp);$("walkSteps").textContent=fmt(steps);$("stepPercent").textContent=fmt(sp)+" %";$("stepRing").style.setProperty("--percent",sp+"%");$("stepRemaining").textContent=steps>=stepGoal?"Objectif atteint !":"Il reste "+fmt(stepGoal-steps)+" pas jusqu’à ton objectif.";
 $("waterToday").textContent=fmt(water/1000,2)+" L";$("waterBig").textContent=fmt(water/1000,2)+" L";$("activityWater").textContent=fmt(water/1000,2)+" L";renderWater(water);
 $("summaryStart").textContent=weightText(data.start);$("summaryWeight").textContent=weightText(w);$("summaryLost").textContent=lost==null?"—":(lost<0?"+":lost>0?"−":"")+fmt(Math.abs(lost),1)+" kg";$("summaryGoal").textContent=weightText(data.goal);
 $("weightLatest").textContent=weightText(w);$("weightHistory").innerHTML=data.weights.length?data.weights.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(x=>'<div class="detail"><span>'+esc(displayDate(localDate(x.date)))+' · '+esc(x.date.slice(0,4))+'</span><strong>'+fmt(x.kg,1)+' kg</strong><button data-weight-date="'+esc(x.date)+'" aria-label="Supprimer cette pesée">×</button></div>').join(""):'<p class="helper">Aucune pesée enregistrée.</p>';
 $("activitySteps").textContent=fmt(steps);setBar("activityStepsBar",sp);$("activityGoal").textContent="Objectif personnel : "+fmt(stepGoal)+" pas";$("activityMinutes").textContent=fmt(Number(d.minutes)||0);$("activityKm").textContent=fmt(Number(d.km)||0,2);
 const foods=foodsFor(today()), known=foods.filter(knownCalories);$("nutritionCount").textContent=fmt(foods.length);$("nutritionKcal").textContent=known.length?fmt(known.reduce((sum,f)=>sum+f.kcal,0)):"—";$("foodHome").textContent=foods.length?foods.length+" repas ou aliments notés aujourd’hui":"Noter mes repas";
 renderJournal();renderFoodHistory();
 const days=Array.from({length:7},(_,i)=>addDays(new Date(),i-6)), max=Math.max(stepGoal,...days.map(t=>Number(getDay(dateKey(t)).steps)||0));
 $("walkHistory").innerHTML=days.map(t=>{const n=Number(getDay(dateKey(t)).steps)||0;return '<div><small>'+fmt(n)+'</small><div class="barbox"><i style="height:'+Math.min(100,n/max*100)+'%"></i></div><small>'+t.toLocaleDateString("fr-FR",{weekday:"short"}).replace(".","")+'</small></div>'}).join("");
 const plan=makePlan(monday(new Date())),lunch=confirmedEntry(today(),1);$("todayMeal").textContent=lunch?"Déjeuner confirmé : "+lunch.name:plan[(new Date().getDay()+6)%7][1].title;
 if(page==="weight")drawChart();
 renderProfileHeader();renderRoutineHome();renderWellness();renderWeekly();if(page==="explore")renderExplore();if(page==="routines")renderRhythm();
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
 $("foodTime").max=journalDate===today()?currentClockTime():"";
 const foods=foodsFor(journalDate),total=foods.reduce((n,f)=>n+(knownCalories(f)?f.kcal:0),0);
 $("foodDate").max=today();$("foodDate").value=journalDate;$("foodDateLabel").textContent=journalDate===today()?"Aujourd’hui":localDate(journalDate).toLocaleDateString("fr-FR",{weekday:"long",day:"numeric",month:"long",year:"numeric"});
 $("nextFoodDay").disabled=journalDate>=today();$("foodCount").textContent=foods.length+" noté"+(foods.length>1?"s":"");$("foodTotal").textContent=foods.some(knownCalories)?fmt(total):"—";
 $("foodList").innerHTML=foods.length?foods.map((f,i)=>'<div class="detail journal-entry"><span class="journal-desc"><strong>'+esc(f.name)+'</strong><small>'+esc(f.meal)+'</small>'+(f.source==="plan"?'<small class="record-tag">✓ Confirmé depuis le menu</small>'+(Array.isArray(f.ingredients)?'<button type="button" class="cook-link" data-journal-cooking="'+i+'">Recette &amp; quantités ›</button>':''):'')+'<span class="entry-edit"><label>Heure <input data-food-time="'+i+'" type="time" value="'+(validTime(f.time)?esc(f.time):'')+'" aria-label="Heure du repas '+(i+1)+'"></label><label>kcal <input data-food-kcal="'+i+'" type="number" min="0" max="10000" step="1" inputmode="numeric" value="'+(knownCalories(f)?esc(f.kcal):'')+'" placeholder="—" aria-label="Calories du repas '+(i+1)+'"></label></span></span><button data-food-index="'+i+'" aria-label="Supprimer cet aliment">×</button></div>').join(""):'<p class="helper">Aucun repas enregistré à cette date.</p>';
}
function renderFoodHistory(){
 const dates=Object.keys(data.foods).filter(k=>validJournalDate(k)&&foodsFor(k).length).sort().reverse();
 $("historyCount").textContent=dates.length+" jour"+(dates.length>1?"s":"");
 $("foodHistory").innerHTML=dates.length?dates.slice(0,7).map(k=>{const entries=foodsFor(k),confirmed=entries.filter(x=>x.source==="plan").length;return '<button class="history-day" data-history-date="'+esc(k)+'"><span>'+esc(localDate(k).toLocaleDateString("fr-FR",{weekday:"short",day:"numeric",month:"short",year:"numeric"}))+'</span><span>'+entries.length+' noté'+(entries.length>1?'s':'')+(confirmed?' · '+confirmed+' confirmé'+(confirmed>1?'s':''):'')+' ›</span></button>'}).join(""):'<p class="helper">Ton historique apparaîtra dès le premier repas enregistré.</p>';
}
function setJournalDate(date){if(validJournalDate(date)){journalDate=date;$("foodTime").value="";renderJournal()}else{$("foodDate").value=journalDate;notify("Choisis une date passée ou aujourd’hui.")}}
$("prevFoodDay").onclick=()=>setJournalDate(dateKey(addDays(localDate(journalDate),-1)));
$("nextFoodDay").onclick=()=>setJournalDate(dateKey(addDays(localDate(journalDate),1)));
$("foodTodayBtn").onclick=()=>setJournalDate(today());
$("foodDate").onchange=()=>setJournalDate($("foodDate").value);
$("foodHistory").onclick=e=>{const btn=e.target.closest("[data-history-date]");if(btn&&validJournalDate(btn.dataset.historyDate)){journalDate=btn.dataset.historyDate;navigate("food")}};
$("foodForm").onsubmit=e=>{
 e.preventDefault();const name=$("foodName").value.trim();if(!name||!validJournalDate(journalDate))return;
 const time=$("foodTime").value,kcal=$("foodCalories").value===""?null:Number($("foodCalories").value);
 if(time&&!validMealTime(journalDate,time)){notify("Indique l’heure réelle d’un repas déjà pris.");return}
 if(kcal!=null&&!knownCalories({kcal})){notify("Indique une valeur connue ou laisse vide.");return}
 const items=editFoods(journalDate);items.push({name,kcal,meal:$("foodMeal").value,...(time?{time}:{})});
 if(persist()){notify("Repas ajouté au journal");$("foodForm").reset()}else items.pop();render()
};
function knownCalories(f){return typeof f.kcal==="number"&&Number.isFinite(f.kcal)&&f.kcal>=0&&f.kcal<=10000&&Number.isInteger(f.kcal)}
function currentClockTime(now=new Date()){return String(now.getHours()).padStart(2,"0")+":"+String(now.getMinutes()).padStart(2,"0")}
function validMealTime(date,time){return validJournalDate(date)&&validTime(time)&&(date<today()||time<=currentClockTime())}
function setEntryDetail(date,index,field,value){
 if(!validJournalDate(date)||!Number.isInteger(index)||index<0||index>=foodsFor(date).length)return false;
 const entry=foodsFor(date)[index],old=entry[field];
 if(field==="time"){
  if(value&&!validMealTime(date,value)){notify("L’heure doit correspondre à un repas déjà pris.");return false}
  if(value)entry.time=value;else delete entry.time;
 }else if(field==="kcal"){
  const n=value===""?null:Number(value);if(n!==null&&!knownCalories({kcal:n})){notify("Indique des calories connues ou laisse vide.");return false}entry.kcal=n;
 }else return false;
 if(!persist()){if(old===undefined)delete entry[field];else entry[field]=old;return false}return true
}
$("foodList").onchange=e=>{
 const t=e.target,field=t.dataset.foodTime!==undefined?"time":t.dataset.foodKcal!==undefined?"kcal":null;if(!field)return;
 const i=Number(field==="time"?t.dataset.foodTime:t.dataset.foodKcal);if(setEntryDetail(journalDate,i,field,t.value))notify("Journal actualisé");render();
};
$("foodList").onclick=e=>{const cooking=e.target.closest&&e.target.closest("[data-journal-cooking]");if(cooking){const entry=foodsFor(journalDate)[Number(cooking.dataset.journalCooking)];if(entry&&Array.isArray(entry.ingredients))openCookingRecipe({title:entry.name,ingredients:entry.ingredients});return}const index=e.target.dataset.foodIndex;if(index!==undefined){const items=editFoods(journalDate),i=Number(index);if(!Number.isInteger(i)||i<0||i>=items.length)return;const removed=items.splice(i,1)[0];if(persist())notify("Repas retiré du journal");else items.splice(i,0,removed);render();renderCalendar()}};
let waterUndo=[];
$("waterGoalForm").onsubmit=e=>{e.preventDefault();setWaterGoal($("waterGoalInput").value)};
$("waterGoalDefault").onclick=()=>setWaterGoal(DEFAULT_WATER_GOAL);
document.querySelectorAll("[data-add-water]").forEach(b=>b.onclick=()=>addWater(Number(b.dataset.addWater)));
$("undoWater").onclick=()=>{const last=waterUndo.pop();if(last&&last.date===today()){const d=editDay();d.water=Math.max(0,(Number(d.water)||0)-last.n);persist();render()}else notify("Aucun ajout récent à annuler")};
$("waterReset").onclick=()=>{if(confirm("Remettre à zéro l’eau enregistrée aujourd’hui ?")){editDay().water=0;waterUndo=[];persist();render()}};
$("goalsForm").onsubmit=e=>{e.preventDefault();const start=validWeight($("startWeight")),goal=validWeight($("goalWeight"));if(start!=null&&goal!=null&&goal>start){notify("L’objectif de perte de poids doit être inférieur ou égal au départ.");return}data.start=start;data.goal=goal;if(persist())notify("Objectifs enregistrés");render()};
$("exportData").onclick=()=>{const a=document.createElement("a"),url=URL.createObjectURL(new Blob([JSON.stringify({version:"3.1",profile:activeProfile().name,...data,weeklyMeats,stepGoal},null,2)],{type:"application/json"}));a.href=url;a.download="perte-de-poids-profil-"+activeProfile().name.replace(/[^a-zA-Z0-9_-]/g,"_")+".json";a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)};
$("clearData").onclick=()=>{if(confirm("Réinitialiser les données de "+activeProfile().name+" ? Les autres profils ne seront pas modifiés.")){data=initial();weeklyMeats={};stepGoal=6000;waterUndo=[];if(persist()){clearLegacy(activeId);notify("Profil réinitialisé")}fillGoals();fillWalk();fillWaterGoal();render();if(page==="calendar")renderCalendar(true)}};
function drawChart(){const c=$("weightChart");if(!c.clientWidth)return;const ratio=Math.min(2,window.devicePixelRatio||1),width=c.clientWidth,height=c.clientHeight;c.width=width*ratio;c.height=height*ratio;const ctx=c.getContext("2d");ctx.scale(ratio,ratio);const cs=colors(),muted=cs.getPropertyValue("--muted"),line=cs.getPropertyValue("--line"),primary=cs.getPropertyValue("--primary"),arr=data.weights.slice().sort((a,b)=>a.date.localeCompare(b.date)).slice(-20);ctx.font="12px sans-serif";ctx.fillStyle=muted;if(!arr.length){ctx.textAlign="center";ctx.fillText("Ton évolution apparaîtra ici",width/2,height/2);return}const values=arr.map(x=>Number(x.kg)),low=Math.min(...values)-1,high=Math.max(...values)+1,left=42,right=14,top=12,bottom=28;for(let i=0;i<4;i++){const y=top+i*(height-top-bottom)/3;ctx.strokeStyle=line;ctx.beginPath();ctx.moveTo(left,y);ctx.lineTo(width-right,y);ctx.stroke();ctx.fillStyle=muted;ctx.textAlign="right";ctx.fillText(fmt(high-i*(high-low)/3,1),left-6,y+4)}const pos=arr.map((x,i)=>[left+(arr.length===1?.5:i/(arr.length-1))*(width-left-right),top+(high-x.kg)/(high-low)*(height-top-bottom)]);ctx.strokeStyle=primary;ctx.lineWidth=2.5;ctx.beginPath();pos.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.stroke();pos.forEach(([x,y])=>{ctx.beginPath();ctx.fillStyle=primary;ctx.arc(x,y,3.8,0,Math.PI*2);ctx.fill()});ctx.fillStyle=muted;ctx.textAlign="left";ctx.fillText(displayDate(localDate(arr[0].date)),left,height-5);if(arr.length>1){ctx.textAlign="right";ctx.fillText(displayDate(localDate(arr[arr.length-1].date)),width-right,height-5)}}
window.addEventListener("resize",()=>{if(page==="weight")drawChart()});
function theme(dark){document.documentElement.dataset.theme=dark?"dark":"light";$("themeBtn").textContent=dark?"☀":"☾";$("themeStatus").textContent=dark?"Thème sombre":"Thème clair";$("themeBtn").setAttribute("aria-label",dark?"Passer au thème clair":"Passer au thème sombre");if(page==="weight")drawChart()}
theme(themePref==="dark"||(!themePref&&matchMedia("(prefers-color-scheme: dark)").matches));
$("themeBtn").onclick=()=>{const dark=document.documentElement.dataset.theme!=="dark";themePref=dark?"dark":"light";theme(dark);persist()};
// Planification stable par lundi local. Les courses proviennent des ingrédients de chaque repas.
const meats=["Poulet","Dinde","Bœuf","Porc","Veau","Agneau"];
const defaultMeats=["Poulet","Dinde","Bœuf"];
const proteinLabel={Poulet:"poulet",Dinde:"dinde","Bœuf":"bœuf",Porc:"porc",Veau:"veau",Agneau:"agneau"};
const recipe=(title,ingredients,category="Sans viande")=>({title,ingredients,category});
const breakfasts=[
recipe("Porridge à la banane et aux noix",["Flocons d’avoine","Lait","Bananes","Noix"]),
recipe("Œufs brouillés, tartines et orange",["Œufs","Pain complet","Oranges"]),
recipe("Fromage blanc, pommes et avoine",["Fromage blanc","Pommes","Flocons d’avoine"]),
recipe("Pancakes à l’avoine, yaourt et fruit",["Flocons d’avoine","Œufs","Lait","Yaourt nature","Fruits de saison"]),
recipe("Tartines de fromage frais et poire",["Pain complet","Fromage frais","Poires"]),
recipe("Bol de yaourt, muesli et banane",["Yaourt nature","Muesli nature","Bananes"]),
recipe("Omelette, pain complet et fruit",["Œufs","Pain complet","Fruits de saison"]),
recipe("Porridge pomme-cannelle",["Flocons d’avoine","Lait","Pommes","Cannelle"]),
recipe("Fromage blanc, tartines et kiwi",["Fromage blanc","Pain complet","Kiwis"]),
recipe("Porridge poire et cacao",["Flocons d’avoine", "Lait", "Poires", "Cacao"]),
recipe("Tartines de beurre de cacahuète et banane",["Pain complet", "Beurre de cacahuète", "Bananes"]),
recipe("Bol de fromage blanc, poire et noix",["Fromage blanc", "Poires", "Noix"]),
recipe("Pain perdu, pomme et cannelle",["Pain complet", "Œufs", "Lait", "Pommes", "Cannelle"]),
recipe("Œufs au plat, tomates et pain",["Œufs", "Tomates", "Pain complet", "Huile"]),
recipe("Yaourt, compote et flocons d’avoine",["Yaourt nature", "Compote", "Flocons d’avoine"]),
recipe("Semoule au lait, pomme et cannelle",["Semoule", "Lait", "Pommes", "Cannelle"]),
recipe("Crêpes maison, yaourt et orange",["Farine", "Œufs", "Lait", "Yaourt nature", "Oranges"]),
recipe("Overnight oats aux fruits rouges",["Flocons d’avoine", "Yaourt nature", "Fruits rouges surgelés", "Lait"]),
recipe("Tartines à l’œuf et au fromage frais",["Pain complet", "Œufs", "Fromage frais", "Fruits de saison"]),
recipe("Muesli, lait et poire",["Muesli nature", "Lait", "Poires"]),
recipe("Omelette aux champignons et pain",["Œufs", "Champignons", "Pain complet", "Huile"]),
recipe("Pancakes banane et avoine",["Bananes", "Œufs", "Flocons d’avoine", "Yaourt nature"]),
recipe("Fromage blanc, compote et noisettes",["Fromage blanc", "Compote", "Noisettes"]),
recipe("Bol de yaourt, kiwi et flocons d’avoine",["Yaourt nature", "Kiwis", "Flocons d’avoine"]),
recipe("Tartines de fromage et fruit de saison",["Pain complet", "Fromage", "Fruits de saison"]),
recipe("Porridge cacao-banane",["Flocons d’avoine", "Lait", "Cacao", "Bananes"]),
recipe("Riz au lait maison et pomme",["Riz", "Lait", "Pommes", "Cannelle"]),
recipe("Sandwich œuf, salade et tomate",["Pain complet", "Œufs", "Salade", "Tomates"]),
recipe("Yaourt, poire et amandes",["Yaourt nature", "Poires", "Amandes"]),
recipe("Tartines de confiture, yaourt et fruit",["Pain complet", "Confiture", "Yaourt nature", "Fruits de saison"]),
recipe("Porridge carotte, cannelle et noix",["Flocons d’avoine", "Lait", "Carottes", "Cannelle", "Noix"]),
recipe("Bol de fromage blanc, banane et muesli",["Fromage blanc", "Bananes", "Muesli nature"]),
recipe("Tartine avocat-œuf et orange",["Pain complet", "Avocats", "Œufs", "Oranges"])
];
const snacks=[
recipe("Yaourt nature et pomme",["Yaourt nature","Pommes"]),
recipe("Banane et noix",["Bananes","Noix"]),
recipe("Fromage blanc et poire",["Fromage blanc","Poires"]),
recipe("Fruit et tartine",["Fruits de saison","Pain complet"]),
recipe("Yaourt et fruits de saison",["Yaourt nature","Fruits de saison"]),
recipe("Pomme et amandes",["Pommes","Amandes"]),
recipe("Orange et fromage blanc",["Oranges","Fromage blanc"]),
recipe("Pain complet et fromage frais",["Pain complet","Fromage frais"]),
recipe("Compote et fromage blanc",["Compote", "Fromage blanc"]),
recipe("Poire et noisettes",["Poires", "Noisettes"]),
recipe("Tartine de beurre de cacahuète",["Pain complet", "Beurre de cacahuète"]),
recipe("Yaourt et banane",["Yaourt nature", "Bananes"]),
recipe("Kiwi et fromage blanc",["Kiwis", "Fromage blanc"]),
recipe("Carottes et houmous",["Carottes", "Houmous"]),
recipe("Pain et fromage",["Pain complet", "Fromage"]),
recipe("Pomme et yaourt",["Pommes", "Yaourt nature"]),
recipe("Banane et amandes",["Bananes", "Amandes"]),
recipe("Tartine de ricotta et fruit",["Pain complet", "Ricotta", "Fruits de saison"]),
recipe("Compote et noix",["Compote", "Noix"]),
recipe("Orange et noisettes",["Oranges", "Noisettes"]),
recipe("Concombre et houmous",["Concombres", "Houmous"]),
recipe("Muesli et yaourt nature",["Muesli nature", "Yaourt nature"]),
recipe("Fromage blanc et fruits rouges",["Fromage blanc", "Fruits rouges surgelés"]),
recipe("Pomme et beurre de cacahuète",["Pommes", "Beurre de cacahuète"]),
recipe("Œuf dur et tartine",["Œufs", "Pain complet"]),
recipe("Galettes d’avoine maison et fruit",["Flocons d’avoine", "Bananes", "Fruits de saison"]),
recipe("Pain complet et compote",["Pain complet", "Compote"]),
recipe("Poire et yaourt nature",["Poires", "Yaourt nature"]),
recipe("Tartine de fromage frais et concombre",["Pain complet", "Fromage frais", "Concombres"])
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
recipe("Boulgour aux pois chiches, carottes et épices",["Boulgour","Pois chiches","Carottes","Épices","Huile"]),
recipe("Curry de pois chiches, épinards et riz",["Pois chiches", "Épinards", "Riz", "Tomates concassées", "Oignons", "Épices", "Huile"]),
recipe("Shakshuka aux œufs, tomates et poivrons",["Œufs", "Tomates concassées", "Poivrons", "Oignons", "Pain complet", "Huile"]),
recipe("Salade de pâtes, haricots blancs et tomates",["Pâtes complètes", "Haricots blancs", "Tomates", "Concombres", "Huile"]),
recipe("Ragoût de lentilles et pommes de terre",["Lentilles", "Pommes de terre", "Carottes", "Oignons", "Huile"]),
recipe("Burrito végétarien aux haricots et riz",["Tortillas", "Haricots rouges", "Riz", "Maïs", "Tomates", "Yaourt nature"]),
recipe("Gratin de pâtes, courgettes et ricotta",["Pâtes complètes", "Courgettes", "Ricotta", "Tomates concassées", "Fromage râpé"]),
recipe("Galettes de pois chiches, salade et semoule",["Pois chiches", "Farine", "Salade", "Semoule", "Oignons", "Huile"]),
recipe("Poêlée de pommes de terre, champignons et œufs",["Pommes de terre", "Champignons", "Œufs", "Oignons", "Huile"]),
recipe("Couscous de légumes et pois chiches",["Semoule", "Pois chiches", "Carottes", "Courgettes", "Oignons", "Épices", "Huile"]),
recipe("Soupe de lentilles corail et tartines au fromage",["Lentilles corail", "Carottes", "Oignons", "Pain complet", "Fromage"]),
recipe("Risotto aux petits pois et champignons",["Riz", "Petits pois", "Champignons", "Oignons", "Fromage râpé", "Huile"]),
recipe("Tarte aux poireaux et salade",["Pâte brisée", "Poireaux", "Œufs", "Lait", "Salade"]),
recipe("Gnocchis à la tomate, haricots blancs et épinards",["Gnocchis", "Tomates concassées", "Haricots blancs", "Épinards", "Huile"]),
recipe("Salade de boulgour, œufs et crudités",["Boulgour", "Œufs", "Crudités", "Huile", "Citron"]),
recipe("Pâtes aux brocolis, pois chiches et ail",["Pâtes complètes", "Brocoli", "Pois chiches", "Ail", "Huile"]),
recipe("Croque-monsieur végétarien aux champignons",["Pain complet", "Champignons", "Fromage", "Salade", "Lait"]),
recipe("Gratin de chou-fleur, pommes de terre et œufs",["Chou-fleur", "Pommes de terre", "Œufs", "Lait", "Fromage râpé"]),
recipe("Tacos de lentilles, crudités et yaourt",["Tortillas", "Lentilles", "Crudités", "Yaourt nature", "Épices"]),
recipe("Tofu sauté aux légumes et nouilles",["Tofu", "Nouilles", "Légumes surgelés", "Sauce soja", "Huile"]),
recipe("Chili sin carne aux lentilles et semoule",["Lentilles", "Haricots rouges", "Tomates concassées", "Semoule", "Oignons", "Épices"]),
recipe("Salade de pommes de terre, œufs et haricots verts",["Pommes de terre", "Œufs", "Haricots verts", "Oignons", "Huile"]),
recipe("Pâtes crémeuses aux épinards et haricots blancs",["Pâtes complètes", "Épinards", "Haricots blancs", "Crème", "Ail"]),
recipe("Pizza maison aux légumes et mozzarella",["Farine", "Levure", "Tomates concassées", "Mozzarella", "Poivrons", "Champignons"]),
recipe("Patate douce farcie aux pois chiches",["Patates douces", "Pois chiches", "Yaourt nature", "Épices", "Salade"]),
recipe("Omelette aux courgettes, riz et tomates",["Œufs", "Courgettes", "Riz", "Tomates", "Huile"]),
recipe("Ratatouille, œufs et semoule",["Courgettes", "Aubergines", "Poivrons", "Tomates concassées", "Œufs", "Semoule", "Huile"]),
recipe("Salade de lentilles, betteraves et fromage",["Lentilles", "Betteraves", "Fromage", "Pain complet", "Huile"]),
recipe("Riz aux haricots noirs et maïs",["Riz", "Haricots noirs", "Maïs", "Tomates concassées", "Oignons", "Huile"]),
recipe("Soupe de légumes, haricots blancs et pâtes",["Légumes surgelés", "Haricots blancs", "Pâtes complètes", "Tomates concassées"]),
recipe("Lasagnes aux lentilles et légumes",["Pâtes à lasagnes", "Lentilles", "Tomates concassées", "Carottes", "Lait", "Fromage râpé"])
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
["{M} curry doux, riz et épinards",["Riz","Épinards","Épices","Yaourt nature","Huile"]],
["{M} façon fajitas, poivrons et tortillas",["Poivrons", "Oignons", "Tortillas", "Yaourt nature", "Épices", "Huile"]],
["Couscous au {m}, légumes et pois chiches",["Semoule", "Pois chiches", "Carottes", "Courgettes", "Épices", "Huile"]],
["{M} moutarde, pommes de terre et brocoli",["Moutarde", "Pommes de terre", "Brocoli", "Yaourt nature", "Huile"]],
["{M} citronné, boulgour et courgettes",["Citron", "Boulgour", "Courgettes", "Ail", "Huile"]],
["Nouilles sautées au {m} et légumes",["Nouilles", "Légumes surgelés", "Sauce soja", "Huile"]],
["{M} façon basquaise, poivrons et riz",["Poivrons", "Tomates concassées", "Oignons", "Riz", "Huile"]],
["Salade composée : {m}, pommes de terre et haricots verts",["Pommes de terre", "Haricots verts", "Salade", "Huile", "Moutarde"]],
["{M} aux champignons, pâtes et petits pois",["Champignons", "Pâtes complètes", "Petits pois", "Crème", "Huile"]],
["{M} rôti, patate douce et carottes",["Patates douces", "Carottes", "Huile", "Épices"]],
["Burrito au {m}, haricots rouges et maïs",["Tortillas", "Haricots rouges", "Maïs", "Tomates", "Yaourt nature"]],
["{M} façon tajine, semoule et carottes",["Semoule", "Carottes", "Oignons", "Pois chiches", "Épices", "Huile"]],
["{M} sauté à l’ail, nouilles et brocoli",["Ail", "Nouilles", "Brocoli", "Sauce soja", "Huile"]],
["Risotto au {m}, petits pois et champignons",["Riz", "Petits pois", "Champignons", "Oignons", "Fromage râpé", "Huile"]],
["{M} au cumin, lentilles et riz",["Lentilles", "Riz", "Oignons", "Épices", "Huile"]],
["{M} à l’italienne, polenta et ratatouille",["Polenta", "Courgettes", "Aubergines", "Tomates concassées", "Huile"]],
["{M} grillé, salade de boulgour et concombre",["Boulgour", "Concombres", "Tomates", "Citron", "Huile"]],
["{M} façon kefta, semoule et crudités",["Semoule", "Crudités", "Yaourt nature", "Épices", "Huile"]],
["Pâtes au {m}, champignons et sauce tomate",["Pâtes complètes", "Champignons", "Tomates concassées", "Oignons", "Huile"]],
["{M} au gingembre, riz et carottes",["Riz", "Carottes", "Gingembre", "Sauce soja", "Huile"]],
["{M} aux lentilles, carottes et pommes de terre",["Lentilles", "Carottes", "Pommes de terre", "Oignons", "Huile"]],
["{M} façon tacos, maïs et salade",["Tortillas", "Maïs", "Salade", "Tomates", "Yaourt nature", "Épices"]],
["{M} crémeux, poireaux et pommes de terre",["Poireaux", "Pommes de terre", "Crème", "Huile"]],
["{M} aux épices douces, riz et chou-fleur",["Riz", "Chou-fleur", "Oignons", "Épices", "Huile"]],
["{M} au four, courges et lentilles",["Courge", "Lentilles", "Oignons", "Huile", "Épices"]],
["{M} façon bolognaise, pâtes et carottes",["Pâtes complètes", "Tomates concassées", "Carottes", "Oignons", "Huile"]],
["{M} sauté aux haricots noirs et poivrons",["Haricots noirs", "Poivrons", "Riz", "Oignons", "Épices", "Huile"]],
["{M} au yaourt et aux épices, semoule et brocoli",["Yaourt nature", "Épices", "Semoule", "Brocoli", "Huile"]],
["{M} avec gnocchis, épinards et tomates",["Gnocchis", "Épinards", "Tomates concassées", "Huile"]],
["{M} provençal, pommes de terre et courgettes",["Pommes de terre", "Courgettes", "Tomates concassées", "Herbes de Provence", "Huile"]],
["Salade de riz au {m}, maïs et crudités",["Riz", "Maïs", "Crudités", "Citron", "Huile"]]
];
// Idées composées ; chaque ingrédient est explicite et utilisable dans le panier.
const composedBreakfasts=[
 recipe("Bol d’avoine, fromage blanc et pomme",["Flocons d’avoine","Fromage blanc","Pommes","Cannelle"]),
 recipe("Toast de pain complet, œuf et tomates",["Pain complet","Œufs","Tomates","Huile"]),
 recipe("Muesli, yaourt, poire et noix",["Muesli nature","Yaourt nature","Poires","Noix"]),
 recipe("Porridge au lait, kiwi et amandes",["Flocons d’avoine","Lait","Kiwis","Amandes"]),
 recipe("Tartines de fromage frais, œuf et orange",["Pain complet","Fromage frais","Œufs","Oranges"]),
 recipe("Galettes d’avoine, banane et fromage blanc",["Flocons d’avoine","Bananes","Œufs","Fromage blanc"])
];
const composedMains=[
 recipe("Salade de riz complet, lentilles et tomates",["Riz complet","Lentilles","Tomates","Concombres","Huile","Citron"]),
 recipe("Pois chiches aux carottes rôties et boulgour",["Pois chiches","Carottes","Boulgour","Huile","Épices"]),
 recipe("Omelette aux épinards, pommes de terre et salade",["Œufs","Épinards","Pommes de terre","Salade","Huile"]),
 recipe("Pâtes complètes aux haricots blancs et courgettes",["Pâtes complètes","Haricots blancs","Courgettes","Tomates concassées","Huile"]),
 recipe("Riz complet aux lentilles corail et brocoli",["Riz complet","Lentilles corail","Brocoli","Huile","Épices"]),
 recipe("Poêlée de tofu, semoule complète et poivrons",["Tofu","Semoule complète","Poivrons","Huile"]),
 recipe("Salade de pois chiches, boulgour et betteraves",["Pois chiches","Boulgour","Betteraves","Salade","Huile"]),
 recipe("Haricots rouges aux courgettes et riz complet",["Haricots rouges","Courgettes","Riz complet","Tomates concassées","Huile"]),
 recipe("Soupe de lentilles, carottes et tartines complètes",["Lentilles","Carottes","Oignons","Pain complet","Huile"]),
 recipe("Épinards, pois chiches et pommes de terre rôties",["Épinards","Pois chiches","Pommes de terre","Huile","Épices"])
];
const composedTemplates=[
 ["{M} aux herbes, riz complet et brocoli",["Riz complet","Brocoli","Herbes de Provence","Huile"]],
 ["{M} au four, lentilles et carottes",["Lentilles","Carottes","Oignons","Huile"]],
 ["{M} citronné, semoule complète et légumes",["Semoule complète","Légumes surgelés","Citron","Huile"]],
 ["{M} paprika, pommes de terre et salade",["Pommes de terre","Salade","Épices","Huile"]],
 ["{M} mijoté, haricots blancs et tomates",["Haricots blancs","Tomates concassées","Carottes","Huile"]],
 ["{M} grillé, pâtes complètes et courgettes",["Pâtes complètes","Courgettes","Tomates","Huile"]],
 ["{M} aux poireaux, riz complet et carottes",["Poireaux","Riz complet","Carottes","Huile"]],
 ["{M} et pois chiches, poivrons et boulgour",["Pois chiches","Poivrons","Boulgour","Huile"]]
];
function recipeFromTemplate(meat,t){const m=proteinLabel[meat],title=t[0].replace("{M}",m[0].toUpperCase()+m.slice(1)).replace("{m}",m);return recipe(title.replace(/au (agneau)/gi,"à l’$1").replace(/au dinde/gi,"à la dinde").replace(/^Dinde (émincé|mijoté|rôti|grillé|citronné|sauté|crémeux)/,(_,a)=>"Dinde "+({crémeux:"crémeuse"}[a]||a+"e")),[meat,...t[1]],meat)}
function meatRecipe(meat,n){return recipeFromTemplate(meat,templates[n%templates.length])}
function weekKey(d){return dateKey(monday(d))}
function chosenMeats(start){const key=weekKey(start);return Object.prototype.hasOwnProperty.call(weeklyMeats,key)&&Array.isArray(weeklyMeats[key])?meats.filter(m=>weeklyMeats[key].includes(m)):defaultMeats.slice()}
function seedWeek(d){return Math.floor(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/(7*86400000))}
function pick(list,n){return list[((n%list.length)+list.length)%list.length]}
function makeBasePlan(start){
 const key=weekKey(start),seed=seedWeek(start),selected=chosenMeats(start),swaps=data.mealSwaps[key]||{},choices=object(object(data.mealChoices)[key]);let meatIndex=0;
 const legacy=key<"2026-12-14";const bs=legacy?breakfasts.slice(0,9):breakfasts,ss=legacy?snacks.slice(0,8):snacks,vs=legacy?vegetarian.slice(0,11):vegetarian;
 const size=legacy?11:templates.length;
 return Array.from({length:7},(_,i)=>{
 const slot=(s)=>Math.max(0,Number(swaps[i+"-"+s])||0);
 const main=(s)=>{
  const isMeat=selected.length>0&&((s===1&&i!==2)||(s===3&&i===5)); // seven meat meals at most; other mains remain plant/egg based
  if(isMeat){const chosen=selected[meatIndex++%selected.length];return meatRecipe(chosen,((seed*2+i*3+s+slot(s))%size+size)%size)}
  return pick(vs,seed*2+i*3+s+slot(s));
 };
 const recipes=[pick(bs,seed+i+slot(0)),main(1),pick(ss,seed*3+i+slot(2)),main(3)];
 return recipes.map((r,j)=>{const saved=choices[i+"-"+j];return saved&&typeof saved.title==="string"&&Array.isArray(saved.ingredients)&&saved.ingredients.every(x=>typeof x==="string")&&(!meats.includes(saved.category)||selected.includes(saved.category))?saved:r});
 });
}
const pulses=new Set(["Lentilles","Lentilles corail","Pois chiches","Haricots blancs","Haricots rouges","Haricots noirs","Houmous"]);
const proteinFoods=new Set([...meats,...pulses,"Œufs","Tofu","Lait","Yaourt nature","Fromage blanc","Fromage frais","Fromage","Fromage râpé","Ricotta","Mozzarella","Noix","Amandes","Noisettes","Beurre de cacahuète"]);
const starchFoods=new Set([...pulses,"Pain complet","Pâtes complètes","Pâtes à lasagnes","Riz","Riz complet","Semoule","Semoule complète","Boulgour","Polenta","Pommes de terre","Patates douces","Tortillas","Nouilles","Gnocchis","Farine","Flocons d’avoine","Muesli nature","Pâte brisée","Maïs"]);
const veggieFoods=new Set(["Carottes","Tomates","Tomates concassées","Courgettes","Poivrons","Brocoli","Chou-fleur","Épinards","Salade","Crudités","Concombres","Champignons","Légumes surgelés","Haricots verts","Poireaux","Aubergines","Betteraves","Courge","Petits pois"]);
const fruitFoods=new Set(["Fruits de saison","Fruits rouges surgelés","Bananes","Pommes","Poires","Oranges","Kiwis","Compote"]);
function composition(r,slot){
 const ingredients=Array.isArray(r.ingredients)?r.ingredients:[],p=ingredients.some(x=>proteinFoods.has(x)),st=ingredients.some(x=>starchFoods.has(x)),v=ingredients.some(x=>veggieFoods.has(x)||(slot===0&&fruitFoods.has(x)));
 return {p,st,v,composed:slot!==2&&p&&st&&v};
}
function preferComposed(key){return object(data.composedMode)[key]!==false}
function compositionMarkup(r,slot){
 if(slot===2)return "";
 const c=composition(r,slot),bits=[];
 if(c.v)bits.push(slot===0?"Fruit ou légume":"Légumes");if(c.p)bits.push("Source de protéines");if(c.st)bits.push("Féculents ou légumineuses");
 const missing=[];if(!c.v)missing.push(slot===0?"un fruit ou des légumes":"des légumes");if(!c.p)missing.push("une source de protéines");if(!c.st)missing.push("un féculent ou des légumineuses");
 if(!bits.length)return "";
 return '<span class="composition-label">'+(c.composed?'✓ Repas composé · ':'')+esc(bits.join(" · "))+'</span>'+(missing.length?'<span class="composition-tip">Pour compléter si besoin : '+esc(missing.join(", "))+'.</span>':'');
}
$("preferComposed").onchange=()=>{
 const key=weekKey(startFor());if(!data.composedMode)data.composedMode={};const prev=data.composedMode[key];data.composedMode[key]=$("preferComposed").checked;
 if(!persist()){if(prev===undefined)delete data.composedMode[key];else data.composedMode[key]=prev}
 renderCalendar();render();
};
// Les articles cochés représentent une disponibilité indicative, pas une quantité de stock.
function groceriesFor(key){return new Set((Array.isArray(data.shopping[key])?data.shopping[key]:[]).filter(x=>typeof x==="string"&&x))}
function groceryMode(key){return object(data.groceryMode)[key]!==false}
function availability(recipe,available){
 const ingredients=[...new Set(recipe.ingredients)],missing=ingredients.filter(x=>!available.has(x)),matches=ingredients.length-missing.length;
 const substantive=ingredients.filter(x=>available.has(x)&&!["Huile","Épices","Cannelle","Ail","Oignons","Gingembre","Moutarde","Herbes de Provence","Sauce soja","Citron","Levure"].includes(x)).length;
 return {missing,matches,total:ingredients.length,substantive,ratio:ingredients.length?matches/ingredients.length:0};
}
function compareAvailability(a,b){
 if(!a.missing.length&&!b.missing.length)return 0;
 return Number(a.missing.length>0)-Number(b.missing.length>0)||b.ratio-a.ratio||a.missing.length-b.missing.length||b.matches-a.matches;
}
function makePlan(start){
 const key=weekKey(start),base=makeBasePlan(start),available=groceriesFor(key),smart=groceryMode(key)&&available.size>0,prefer=preferComposed(key);
 if(!smart&&!prefer)return base;
 const choices=object(object(data.mealChoices)[key]),used=new Map();
 const catalogs=[0,1,2,3].map(slot=>recipeOptions(slot,start).map(recipe=>({recipe,...availability(recipe,available),composed:composition(recipe,slot).composed})));
 const comparator=(a,b)=> (smart?compareAvailability(a,b):0)||(prefer?Number(b.composed)-Number(a.composed):0);
 return base.map((day,i)=>day.map((original,slot)=>{
  const date=dateKey(addDays(start,i)),id=i+"-"+slot;
  // Conserver les repas passés, les confirmations et les choix explicites.
  if(date<today()||confirmedEntry(date,slot)||choices[id]?.title===original.title||(!smart&&slot===2))return original;
  const old={recipe:original,...availability(original,available),composed:composition(original,slot).composed};
  const pool=catalogs[slot].filter(r=>smart?r.substantive>0:r.composed&&((slot===0)||r.recipe.category===original.category)).sort(comparator);
  if(!pool.length||comparator(pool[0],old)>0)return original;
  const best=pool[0],equal=pool.filter(x=>comparator(x,best)===0);
  equal.sort((a,b)=>(used.get(a.recipe.title)||0)-(used.get(b.recipe.title)||0));
  const minUse=used.get(equal[0].recipe.title)||0,least=equal.filter(x=>(used.get(x.recipe.title)||0)===minUse);
  // Les courses restent prioritaires. Sans panier, faire tourner les repas composés plutôt que répéter.
  const preferred=smart?least.find(x=>x.recipe.title===original.title):null;
  const chosen=(preferred||pick(least,seedWeek(start)+i*3+slot)).recipe;
  used.set(chosen.title,(used.get(chosen.title)||0)+1);return chosen;
 }));
}
function ingredientStatus(r,available){
 const a=availability(r,available);
 return '<span class="ingredient-status '+(!a.missing.length?'ready':'missing')+'">'+(!a.missing.length?'✓ Tous les ingrédients disponibles':a.matches+'/'+a.total+' ingrédients disponibles')+'</span>'+(a.missing.length?'<span class="missing-label">À prévoir : '+esc(a.missing.join(', '))+'</span>':'');
}
function renderKitchen(start,plan){
 const key=weekKey(start),available=groceriesFor(key),mode=groceryMode(key);
 $("useGroceries").checked=mode;
 const future=plan.flatMap((day,i)=>dateKey(addDays(start,i))>=today()?day.filter((_,j)=>!confirmedEntry(dateKey(addDays(start,i)),j)):[]);
 const ready=future.filter(r=>!availability(r,available).missing.length).length;
 $("kitchenSummary").textContent=available.size?available.size+" ingrédient"+(available.size>1?"s":"")+" disponible"+(available.size>1?"s":"")+(mode?" · "+ready+" repas réalisable"+(ready>1?"s":""):""):"Aucun ingrédient coché";
 $("kitchenHelp").textContent=mode?(available.size?"Les repas à venir s’adaptent à tes ingrédients. Les quantités ne sont pas suivies.":"Coche ce que tu as acheté pour adapter automatiquement les repas à venir."):"Ton planning habituel est affiché. Active cette option pour l’adapter à tes courses.";
}
$("useGroceries").onchange=()=>{
 const key=weekKey(startFor());if(!data.groceryMode)data.groceryMode={};const previous=data.groceryMode[key];data.groceryMode[key]=$("useGroceries").checked;
 if(!persist()){if(previous===undefined)delete data.groceryMode[key];else data.groceryMode[key]=previous}
 renderCalendar();render();
};
$("manageGroceries").onclick=()=>$("shoppingCard").scrollIntoView({behavior:"smooth",block:"start"});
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
 if(resetOpen){openDays=new Set([weekOffset===0?(new Date().getDay()+6)%7:0]);$("pantryStatus").textContent=""}
 renderDayStrip(start);renderKitchen(start,plan);$("preferComposed").checked=preferComposed(key);
 const available=groceriesFor(key),showIngredients=groceryMode(key)&&available.size>0;
 $("mealCalendar").innerHTML=plan.map((meals,i)=>{
  const d=addDays(start,i),date=dateKey(d),confirmed=meals.filter((_,j)=>confirmedEntry(date,j)).length;
  return '<details class="day-card" data-day="'+i+'"'+(openDays.has(i)?" open":"")+'><summary><div><strong>'+esc(d.toLocaleDateString("fr-FR",{weekday:"long"}).replace(/^./,c=>c.toUpperCase()))+'</strong><small>'+esc(displayDate(d))+'</small></div><div class="day-status">'+(date===today()?'<span class="chip">Aujourd’hui</span>':'')+(confirmed?'<span class="chip">'+confirmed+' confirmé'+(confirmed>1?'s':'')+'</span>':'')+'</div></summary><div class="meals">'+meals.map((r,j)=>{
   const saved=confirmedEntry(date,j),name=j===2?"Collation (si faim)":mealNames[j],slot=i+"-"+j;
   return '<div class="meal-row slot-'+j+''+(saved?" confirmed":"")+'"><div class="meal-content"><b><span class="meal-symbol" aria-hidden="true">'+['☀','◒','◉','☾'][j]+'</span>'+name+'</b><span>'+esc(saved?saved.name:r.title)+'</span>'+(saved?'<span class="meal-recorded">✓ Dans ton journal</span>':compositionMarkup(r,j)+(showIngredients&&date>=today()?ingredientStatus(r,available):''))+'<button type="button" class="cook-link" data-cooking="'+slot+'" aria-label="Recette et quantités : '+esc(saved?saved.name:r.title)+'">Recette &amp; quantités <span aria-hidden="true">›</span></button></div><div class="meal-actions">'+(saved?'<button class="confirmed-meal" data-unconfirm="'+slot+'" aria-label="Annuler la confirmation de '+name+'">Annuler</button>':'<button data-swap="'+slot+'" aria-label="Changer '+name+'">Choisir un plat</button>'+(date<=today()?'<button class="confirm-meal" data-confirm="'+slot+'" aria-label="Confirmer '+name+' comme pris">Repas pris ✓</button>':''))+'</div></div>';
  }).join("")+'</div></details>';
 }).join("");
 document.querySelectorAll(".day-card").forEach(d=>d.addEventListener("toggle",()=>{if(!d.isConnected)return;const i=Number(d.dataset.day);d.open?openDays.add(i):openDays.delete(i);renderDayStrip(start)}));
 const fullPlan=shoppingPlan(start,plan);
 const shoppingNeeds=groceryMode(key)&&available.size&&weekOffset>=0?plan.map((day,i)=>dateKey(addDays(start,i))<today()?[]:day.filter((_,j)=>!confirmedEntry(dateKey(addDays(start,i)),j))):fullPlan;
 renderShopping(key,shoppingNeeds,[...makeBasePlan(start),...fullPlan]);
}
const allIngredients=[...new Set([...breakfasts,...composedBreakfasts,...snacks,...vegetarian,...composedMains,...meats.flatMap(m=>[...templates,...composedTemplates].map(t=>recipeFromTemplate(m,t)))].flatMap(r=>r.ingredients))].sort((a,b)=>a.localeCompare(b,"fr"));
// Fiches culinaires : quantités de préparation par portion, et non objectifs alimentaires.
// Les légumineuses (sauf lentilles corail) sont pesées cuites et égouttées.
const cookingGroups=[
[breakfasts,`
Chauffe le lait avec les flocons 5 à 8 min en remuant.|Coupe la banane et concasse les noix.|Verse le porridge dans un bol et ajoute la garniture.
Bats les œufs et fais-les prendre dans une poêle antiadhésive à feu doux.|Fais griller le pain.|Épluche l’orange et sers le tout.
Verse le fromage blanc dans un bol.|Lave et coupe la pomme en morceaux.|Ajoute les flocons et mélange.
Mélange les flocons, l’œuf et le lait ; laisse reposer 5 min.|Fais cuire de petites crêpes à feu moyen dans une poêle antiadhésive, en les retournant.|Sers avec le yaourt et le fruit.
Fais griller les tartines.|Étale le fromage frais.|Coupe la poire et sers à côté.
Verse le yaourt et le muesli dans un bol.|Coupe la banane en rondelles.|Mélange ou dispose les rondelles sur le bol.
Bats les œufs, verse-les dans une poêle antiadhésive et laisse prendre.|Grille les tartines.|Lave et prépare le fruit ; sers ensemble.
Coupe la pomme en dés.|Chauffe les flocons et le lait 5 à 8 min avec la cannelle et la pomme.|Mélange jusqu’à la texture souhaitée.
Verse le fromage blanc dans un bol.|Grille le pain.|Épluche et coupe le kiwi ; sers à côté.
Coupe la poire en dés.|Fais chauffer les flocons, le lait et le cacao 5 à 8 min.|Ajoute les dés de poire au moment de servir.
Grille le pain.|Étale le beurre de cacahuète.|Coupe la banane en rondelles et dispose-la sur les tartines.
Coupe la poire et concasse les noix.|Verse le fromage blanc dans un bol.|Ajoute la poire et les noix.
Bats l’œuf avec le lait et la cannelle, puis imbibe le pain.|Dore le pain à feu moyen des deux côtés jusqu’à ce que l’œuf soit cuit.|Coupe la pomme et sers avec.
Coupe les tomates et fais-les revenir dans une partie de l’huile.|Fais cuire les œufs au plat dans le reste de l’huile jusqu’à ce que les blancs et jaunes soient pris.|Sers avec le pain.
Mélange le yaourt et les flocons.|Ajoute la compote.|Laisse reposer quelques minutes si tu préfères les flocons tendres.
Fais chauffer le lait ; verse la semoule en pluie et remue selon le paquet.|Ajoute la pomme en dés et la cannelle.|Laisse épaissir et sers.
Fouette la farine, l’œuf et le lait jusqu’à obtenir une pâte lisse.|Fais cuire de petites crêpes dans une poêle antiadhésive, sur les deux faces.|Sers avec le yaourt et l’orange préparée.
Mélange les flocons, le yaourt et le lait.|Prépare les fruits rouges selon les indications du paquet, laisse refroidir si cuits, puis ajoute-les.|Couvre et réfrigère une nuit ; consomme frais.
Fais cuire l’œuf dur 10 min dans l’eau bouillante puis refroidis-le.|Grille le pain, étale le fromage frais, coupe l’œuf dessus.|Prépare le fruit et sers à côté.
Verse le muesli et le lait dans un bol.|Coupe la poire en morceaux.|Mélange et sers.
Émince les champignons et fais-les revenir dans l’huile.|Ajoute les œufs battus et cuis l’omelette jusqu’à ce qu’elle soit prise.|Sers avec le pain.
Écrase la banane, mélange avec l’œuf et les flocons.|Fais dorer de petites galettes dans une poêle antiadhésive des deux côtés.|Sers avec le yaourt.
Verse le fromage blanc dans un bol.|Ajoute la compote.|Concasse les noisettes et répartis-les dessus.
Épluche et coupe le kiwi.|Verse le yaourt et les flocons dans un bol.|Ajoute les morceaux de kiwi.
Grille le pain, puis répartis le fromage.|Lave et prépare le fruit de saison.|Sers ensemble.
Fais chauffer les flocons, le lait et le cacao 5 à 8 min.|Écrase ou coupe la banane.|Incorpore la banane et sers.
Rince le riz ; chauffe le lait et ajoute le riz et la cannelle.|Laisse frémir environ 25 à 35 min, en remuant et en ajoutant un peu d’eau si nécessaire.|Ajoute la pomme coupée en dés.
Fais cuire l’œuf dur puis refroidis-le.|Lave et coupe la salade et la tomate.|Garnis le pain d’œuf coupé, de salade et de tomate.
Prépare la poire et concasse les amandes.|Verse le yaourt dans un bol.|Ajoute la poire et les amandes.
Grille le pain et étale la confiture.|Prépare le fruit.|Sers avec le yaourt.
Râpe finement la carotte.|Fais cuire les flocons, le lait, la carotte et la cannelle 6 à 10 min.|Termine avec les noix concassées.
Coupe la banane en rondelles.|Mélange le fromage blanc et le muesli.|Ajoute la banane.
Fais cuire l’œuf dur puis coupe-le.|Écrase l’avocat sur le pain grillé, ajoute l’œuf.|Épluche l’orange et sers à côté.
`],
[snacks,`
Lave la pomme et coupe-la si souhaité.|Sers-la avec le yaourt.
Épluche la banane.|Pèse les noix et sers avec le fruit.
Coupe la poire en quartiers.|Sers avec le fromage blanc.
Lave ou épluche le fruit.|Grille la tartine si souhaité et sers à côté.
Prépare le fruit de saison.|Ajoute-le au yaourt ou sers-le à côté.
Coupe la pomme.|Pèse les amandes et sers ensemble.
Épluche l’orange.|Sers les quartiers avec le fromage blanc.
Grille le pain si souhaité.|Étale le fromage frais.
Verse la compote dans un bol.|Ajoute le fromage blanc et mélange.
Coupe la poire.|Concasse les noisettes et sers ensemble.
Fais griller le pain.|Étale le beurre de cacahuète.
Épluche et coupe la banane.|Verse les rondelles dans le yaourt.
Épluche le kiwi et coupe-le.|Sers-le avec le fromage blanc.
Lave, épluche et taille les carottes en bâtonnets.|Sers avec le houmous.
Coupe le fromage.|Sers avec le pain.
Lave et coupe la pomme.|Sers avec le yaourt.
Épluche la banane.|Pèse les amandes et sers ensemble.
Grille le pain et étale la ricotta.|Lave et prépare le fruit.
Verse la compote dans un bol.|Ajoute les noix concassées.
Épluche l’orange.|Pèse les noisettes et sers ensemble.
Lave et taille le concombre en bâtonnets.|Sers avec le houmous.
Verse le yaourt dans un bol.|Ajoute le muesli et mélange.
Prépare les fruits rouges selon les indications du paquet et laisse refroidir si nécessaire.|Mélange au fromage blanc.
Lave la pomme et coupe-la en quartiers.|Sers avec le beurre de cacahuète.
Plonge l’œuf dans l’eau bouillante 10 min, refroidis et écale.|Sers avec le pain grillé.
Écrase la banane, ajoute les flocons et forme de petites galettes.|Fais cuire des deux côtés dans une poêle antiadhésive à feu moyen.|Sers avec le fruit.
Grille le pain.|Sers avec la compote.
Lave et coupe la poire.|Ajoute-la au yaourt.
Grille le pain et étale le fromage frais.|Ajoute le concombre en fines tranches.
`],
[vegetarian,`
Coupe les pommes de terre et cuis-les à l’eau jusqu’à ce qu’elles soient tendres.|Bats les œufs et fais cuire l’omelette dans l’huile.|Lave la salade et sers avec les pommes de terre.
Cuis le riz selon le paquet ; rince les lentilles corail.|Fais revenir l’oignon et les carottes dans l’huile avec les épices.|Ajoute les lentilles et de l’eau ; mijote 15 à 20 min jusqu’à tendreté, puis sers avec le riz.
Cuis le riz selon le paquet.|Fais revenir l’oignon et les poivrons dans l’huile ; ajoute la tomate.|Ajoute les haricots rouges égouttés, mijote 10 à 15 min et accompagne de riz.
Prépare la semoule selon le paquet.|Fais revenir les courgettes en dés dans l’huile jusqu’à tendreté.|Ajoute les pois chiches égouttés, réchauffe et mélange avec la semoule.
Cuis le riz et égoutte-le.|Fais revenir les légumes surgelés dans l’huile jusqu’à cuisson complète.|Ajoute le riz, puis les œufs battus ; remue jusqu’à ce que les œufs soient cuits.
Cuis les pâtes selon le paquet.|Fais revenir l’oignon dans l’huile et ajoute les tomates concassées et les lentilles cuites.|Laisse mijoter 10 min et mélange aux pâtes.
Fais cuire les œufs durs 10 min puis écale-les.|Lave et coupe les crudités ; égoutte les lentilles cuites.|Mélange avec l’huile, ajoute les œufs et sers avec le pain.
Fais mijoter les légumes et l’oignon dans de l’eau jusqu’à tendreté.|Ajoute les pois chiches égouttés et réchauffe ; mixe si souhaité.|Tartine le pain de fromage frais et accompagne la soupe.
Précuis les pommes de terre tranchées et le brocoli à l’eau.|Répartis dans un plat, verse les œufs battus avec le lait et ajoute le fromage râpé.|Fais gratiner à 180 °C environ 20 à 25 min, jusqu’à ce que les œufs soient pris.
Égoutte les haricots et le maïs ; lave et coupe les crudités.|Réchauffe les tortillas selon le paquet.|Garnis-les de haricots, maïs, crudités et yaourt, puis roule.
Cuis le boulgour selon le paquet.|Fais revenir les carottes dans l’huile et les épices.|Ajoute les pois chiches égouttés et mélange au boulgour.
Cuis le riz selon le paquet.|Fais revenir l’oignon et les épices dans l’huile, ajoute les tomates et les épinards.|Ajoute les pois chiches égouttés, mijote jusqu’à cuisson des épinards et sers avec le riz.
Fais revenir l’oignon et les poivrons dans l’huile, puis ajoute les tomates.|Laisse réduire 10 à 15 min, creuse des puits et casse les œufs.|Couvre jusqu’à cuisson complète des œufs et sers avec le pain.
Cuis les pâtes, égoutte et laisse tiédir.|Rince les haricots blancs ; lave et coupe tomates et concombre.|Mélange le tout avec l’huile.
Fais revenir l’oignon et les carottes dans l’huile.|Ajoute les pommes de terre en cubes et de l’eau ; couvre et cuis jusqu’à tendreté.|Incorpore les lentilles déjà cuites et réchauffe.
Cuis le riz selon le paquet ; égoutte haricots et maïs.|Coupe les tomates, réchauffe les tortillas.|Garnis de riz, haricots, maïs, tomate et yaourt puis roule.
Cuis les pâtes et coupe les courgettes.|Mélange les pâtes, courgettes, tomates et ricotta dans un plat à gratin.|Parsème de fromage râpé et enfourne à 190 °C 20 à 25 min, jusqu’à ce que les courgettes soient tendres.
Prépare la semoule selon le paquet.|Écrase les pois chiches égouttés avec l’oignon finement émincé et la farine ; ajoute un filet d’eau si besoin.|Forme des galettes, dore-les dans l’huile jusqu’à ce qu’elles soient cuites et sers avec la salade et la semoule.
Précuis les pommes de terre en dés à l’eau.|Fais revenir l’oignon et les champignons dans l’huile, ajoute les pommes de terre.|Casse les œufs sur la poêlée, couvre jusqu’à cuisson complète.
Prépare la semoule selon le paquet.|Fais revenir les légumes et les épices dans l’huile ; ajoute un peu d’eau et laisse cuire jusqu’à tendreté.|Ajoute les pois chiches égouttés, réchauffe et sers sur la semoule.
Rince les lentilles corail, coupe la carotte et l’oignon.|Cuis les légumes et les lentilles dans de l’eau 15 à 20 min, jusqu’à tendreté, puis mixe si souhaité.|Grille le pain avec le fromage et sers à côté.
Fais revenir l’oignon et les champignons dans l’huile.|Ajoute le riz, puis de l’eau chaude petit à petit en remuant jusqu’à tendreté.|Ajoute les petits pois durant les dernières minutes et termine avec le fromage râpé.
Émince et fais cuire les poireaux dans une poêle antiadhésive avec un peu d’eau.|Garnis un petit moule de pâte brisée, répartis les poireaux et les œufs battus avec le lait.|Enfourne à 180 °C 25 à 35 min jusqu’à prise de la garniture ; sers avec la salade.
Cuis les gnocchis selon le paquet.|Fais chauffer la tomate avec les épinards et l’huile jusqu’à cuisson des épinards.|Ajoute les haricots égouttés et les gnocchis, mélange et réchauffe.
Cuis le boulgour et laisse tiédir ; fais cuire les œufs durs.|Lave et coupe les crudités.|Mélange le boulgour, les crudités, l’huile et le citron ; ajoute les œufs écalés.
Cuis les pâtes ; cuis aussi le brocoli jusqu’à tendreté.|Fais revenir l’ail dans l’huile et ajoute les pois chiches égouttés.|Mélange avec les pâtes et le brocoli.
Fais cuire les champignons émincés dans une poêle antiadhésive avec un peu d’eau.|Humidifie légèrement une face du pain avec le lait, garnis de fromage et champignons puis referme.|Dore à la poêle des deux côtés et sers avec la salade.
Précuis le chou-fleur et les pommes de terre en morceaux.|Dispose-les dans un plat avec les œufs battus et le lait, ajoute le fromage râpé.|Enfourne à 180 °C 20 à 25 min jusqu’à cuisson complète des œufs.
Égoutte les lentilles cuites et réchauffe-les avec les épices.|Lave et coupe les crudités ; réchauffe les tortillas.|Garnis de lentilles, crudités et yaourt.
Cuis les nouilles selon le paquet.|Coupe le tofu en cubes et dore-le dans l’huile ; ajoute les légumes surgelés, cuis-les complètement.|Ajoute les nouilles et la sauce soja, mélange.
Prépare la semoule selon le paquet.|Fais mijoter oignon, tomates, épices, lentilles cuites et haricots rouges égouttés 15 min.|Sers avec la semoule.
Cuis les pommes de terre et les haricots verts jusqu’à tendreté ; cuis les œufs durs.|Égoutte et laisse tiédir, écale les œufs, émince l’oignon.|Mélange avec l’huile et sers.
Cuis les pâtes selon le paquet.|Fais cuire les épinards et l’ail avec un peu d’eau, ajoute les haricots blancs et la crème.|Mélange aux pâtes et réchauffe.
Mélange la farine, la levure et de l’eau tiède, pétris puis laisse lever (suivant les indications de la levure).|Étale la pâte, ajoute tomate, légumes finement tranchés et mozzarella.|Enfourne à 220 °C environ 12 à 18 min, jusqu’à cuisson de la pâte.
Coupe la patate douce en deux et enfourne à 200 °C jusqu’à tendreté (30 à 45 min selon taille).|Réchauffe les pois chiches avec les épices.|Garnis de pois chiches et de yaourt, accompagne de salade.
Cuis le riz selon le paquet.|Fais revenir les courgettes dans l’huile et ajoute les œufs battus ; cuis l’omelette à cœur.|Coupe les tomates et sers avec le riz.
Prépare la semoule selon le paquet.|Fais mijoter courgettes, aubergines, poivrons et tomates avec l’huile jusqu’à tendreté.|Casse les œufs dans la ratatouille, couvre jusqu’à cuisson complète, puis sers avec la semoule.
Égoutte les lentilles cuites et coupe les betteraves cuites et le fromage.|Mélange avec l’huile.|Sers avec le pain.
Cuis le riz selon le paquet.|Fais revenir l’oignon dans l’huile, ajoute tomates, haricots noirs et maïs égouttés.|Laisse mijoter 10 min et sers avec le riz.
Fais cuire les légumes surgelés et les tomates dans de l’eau.|Ajoute les pâtes puis cuis selon le paquet.|Ajoute les haricots blancs égouttés et réchauffe.
Fais mijoter carottes en dés, tomates et lentilles cuites pour obtenir une sauce.|Monte les couches de lasagnes avec la sauce, le lait et le fromage râpé en surface ; utilise des feuilles adaptées à la cuisson directe ou précuis-les selon le paquet.|Enfourne à 180 °C environ 30 à 40 min, jusqu’à cuisson des pâtes.
`],
[composedBreakfasts,`
Verse l’avoine et le fromage blanc dans un bol.|Coupe la pomme et ajoute-la avec la cannelle.
Fais griller le pain.|Fais cuire l’œuf et les tomates dans l’huile jusqu’à cuisson complète de l’œuf.|Dispose-les sur le toast.
Verse le muesli et le yaourt dans un bol.|Ajoute la poire coupée et les noix concassées.
Fais chauffer le lait et les flocons 5 à 8 min.|Épluche et coupe le kiwi, puis ajoute-le avec les amandes.
Fais cuire l’œuf dur 10 min puis refroidis-le.|Grille les tartines et étale le fromage frais, ajoute l’œuf écalé.|Sers avec l’orange.
Écrase la banane avec l’œuf et les flocons.|Fais dorer des petites galettes des deux côtés dans une poêle antiadhésive.|Sers avec le fromage blanc.
`],
[composedMains,`
Cuis le riz complet et laisse tiédir.|Rince les lentilles cuites et coupe les tomates et le concombre.|Mélange avec le citron et l’huile.
Cuis le boulgour selon le paquet.|Enrobe les carottes coupées d’huile et d’épices, rôtis à 200 °C jusqu’à tendreté.|Ajoute les pois chiches égouttés et sers avec le boulgour.
Cuis les pommes de terre à l’eau ; lave la salade.|Fais revenir les épinards dans l’huile jusqu’à cuisson, ajoute les œufs battus.|Cuis l’omelette jusqu’à prise complète et sers avec les pommes de terre et la salade.
Cuis les pâtes ; fais revenir les courgettes dans l’huile.|Ajoute la tomate et les haricots blancs égouttés, mijote 10 min.|Mélange aux pâtes.
Cuis le riz complet selon le paquet.|Rince et cuis les lentilles corail 15 à 20 min ; cuis le brocoli.|Mélange avec l’huile et les épices.
Prépare la semoule complète selon le paquet.|Fais dorer le tofu en cubes dans l’huile ; ajoute les poivrons émincés jusqu’à tendreté.|Sers avec la semoule.
Cuis le boulgour, égoutte et laisse tiédir.|Coupe les betteraves cuites et lave la salade.|Mélange avec les pois chiches égouttés et l’huile.
Cuis le riz complet selon le paquet.|Fais revenir les courgettes dans l’huile, ajoute tomates et haricots rouges égouttés.|Laisse mijoter 10 min et sers avec le riz.
Fais revenir les carottes et l’oignon dans l’huile puis couvre d’eau.|Cuis jusqu’à tendreté, ajoute les lentilles déjà cuites et réchauffe ; mixe si souhaité.|Sers avec le pain complet grillé.
Coupe les pommes de terre et enrobe-les d’huile et d’épices.|Rôtis à 200 °C jusqu’à tendreté ; cuis les épinards à la poêle.|Ajoute les pois chiches égouttés, réchauffe et sers avec les pommes de terre.
`]
];
// Techniques adaptées à chacune des 49 bases de plats carnés ; même recette pour les variantes de viande.
const meatCookingGroups=[
[templates,`
Cuis le riz selon le paquet.|Fais revenir la viande émincée avec l’huile et les épices ; ajoute les légumes surgelés jusqu’à cuisson complète.|Vérifie la cuisson à cœur de la viande et sers avec le riz.
Enrobe les pommes de terre coupées d’une partie de l’huile et des épices ; enfourne à 200 °C.|Ajoute les morceaux de viande assaisonnés dans un plat séparé, cuis jusqu’à la température à cœur indiquée.|Cuis les haricots verts à l’eau et sers avec les pommes de terre tendres.
Cuis les pâtes selon le paquet.|Fais revenir la viande et l’oignon dans l’huile, ajoute courgettes et tomates.|Mijote jusqu’à cuisson complète de la viande puis mélange aux pâtes.
Cuis le boulgour selon le paquet.|Fais revenir l’oignon, les carottes et la viande émincée dans l’huile.|Cuis jusqu’à tendreté des carottes et cuisson à cœur de la viande ; sers sur le boulgour.
Fais cuire la viande en fines lanières dans une poêle antiadhésive.|Lave et coupe les crudités et réchauffe la tortilla.|Garnis avec la viande cuite, les crudités et le yaourt, puis roule.
Prépare la semoule selon le paquet.|Fais revenir poivrons et viande dans l’huile, ajoute les épices.|Poursuis jusqu’à cuisson à cœur de la viande et sers avec la semoule.
Fais revenir la viande et l’oignon dans l’huile.|Ajoute pommes de terre, carottes et un peu d’eau ; couvre et mijote jusqu’à tendreté.|Vérifie la cuisson à cœur de la viande et sers.
Cuis le riz et le brocoli.|Fais revenir l’oignon et la viande dans l’huile ; ajoute la tomate et mijote jusqu’à cuisson complète.|Sers avec le riz et le brocoli.
Cuis le riz selon le paquet.|Fais revenir la viande dans l’huile, ajoute légumes surgelés et pois chiches égouttés.|Cuis complètement la viande et les légumes ; assemble le bol avec le riz.
Cuis les pommes de terre à l’eau jusqu’à tendreté, écrase-les avec le lait.|Fais revenir la viande dans l’huile jusqu’à cuisson à cœur.|Lave la salade et sers avec la viande et la purée.
Cuis le riz selon le paquet.|Fais revenir la viande avec huile et épices ; ajoute les épinards et cuis-les complètement.|Vérifie la cuisson à cœur, incorpore le yaourt hors du feu et sers avec le riz.
Émince les oignons et poivrons, fais-les revenir dans l’huile avec les épices et la viande en lanières.|Cuis la viande à cœur puis réchauffe les tortillas.|Garnis de la poêlée et du yaourt.
Prépare la semoule selon le paquet.|Fais revenir la viande et les carottes, courgettes et épices dans l’huile ; ajoute un peu d’eau.|Mijote jusqu’à cuisson de la viande et des légumes, ajoute les pois chiches égouttés et sers avec la semoule.
Cuis les pommes de terre et le brocoli à l’eau.|Fais revenir la viande dans l’huile jusqu’à cuisson à cœur.|Mélange moutarde et yaourt, ajoute à la viande hors du feu et sers avec les légumes.
Cuis le boulgour selon le paquet.|Fais revenir la viande et les courgettes dans l’huile avec l’ail.|Cuis à cœur, ajoute le jus de citron et sers avec le boulgour.
Cuis les nouilles selon le paquet.|Fais revenir la viande puis les légumes surgelés dans l’huile jusqu’à cuisson complète.|Mélange avec les nouilles et la sauce soja.
Cuis le riz selon le paquet.|Fais revenir l’oignon, les poivrons et la viande dans l’huile ; ajoute la tomate.|Mijote jusqu’à cuisson à cœur et sers avec le riz.
Cuis les pommes de terre et les haricots verts ; laisse tiédir.|Fais cuire la viande à cœur à la poêle avec une partie de l’huile.|Mélange salade lavée, légumes, viande cuite, moutarde et reste d’huile.
Cuis les pâtes et les petits pois.|Fais revenir viande et champignons dans l’huile jusqu’à cuisson à cœur.|Ajoute la crème, les pâtes et les petits pois, réchauffe doucement.
Découpe patate douce et carottes, enrobe d’huile et d’épices puis enfourne à 200 °C.|Ajoute la viande dans un plat séparé et cuis jusqu’à la température à cœur indiquée.|Sers avec les légumes rôtis tendres.
Fais cuire la viande à cœur en fines lanières dans une poêle antiadhésive ; égoutte haricots et maïs.|Coupe les tomates et réchauffe la tortilla.|Garnis de viande, haricots, maïs, tomates et yaourt, puis roule.
Prépare la semoule selon le paquet.|Fais revenir viande, carottes, oignon et épices dans l’huile, ajoute un peu d’eau.|Mijote jusqu’à cuisson complète ; ajoute les pois chiches et sers avec la semoule.
Cuis les nouilles et le brocoli.|Fais sauter la viande avec l’huile et l’ail jusqu’à cuisson à cœur.|Mélange avec les nouilles, le brocoli et la sauce soja.
Fais revenir l’oignon, les champignons et la viande en dés dans l’huile.|Ajoute le riz, puis de l’eau chaude petit à petit en remuant.|Ajoute les petits pois vers la fin, vérifie la cuisson de la viande et du riz et termine au fromage râpé.
Cuis le riz selon le paquet ; égoutte les lentilles cuites.|Fais revenir l’oignon et la viande avec huile et épices.|Ajoute les lentilles, cuis la viande à cœur et sers avec le riz.
Prépare la polenta selon le paquet.|Fais revenir courgettes, aubergines et tomate avec une partie de l’huile, mijote jusqu’à tendreté.|Cuis la viande à cœur dans le reste d’huile, sers avec la polenta et les légumes.
Cuis le boulgour puis laisse tiédir ; prépare concombre et tomates.|Fais cuire la viande à cœur dans une partie de l’huile.|Mélange le boulgour aux crudités, citron et reste d’huile et accompagne la viande.
Prépare la semoule ; hache ou émince finement la viande et mélange aux épices.|Forme de petites galettes ou lanières, fais cuire dans l’huile jusqu’à cuisson à cœur.|Sers avec semoule, crudités et yaourt.
Cuis les pâtes selon le paquet.|Fais revenir l’oignon, les champignons et la viande dans l’huile, ajoute les tomates.|Mijote jusqu’à cuisson de la viande et sers avec les pâtes.
Cuis le riz selon le paquet.|Fais revenir carottes et viande dans l’huile avec le gingembre.|Ajoute la sauce soja, cuis jusqu’à tendreté et cuisson à cœur, puis sers avec le riz.
Fais revenir l’oignon et la viande dans l’huile.|Ajoute carottes, pommes de terre et un peu d’eau ; couvre et laisse mijoter.|Ajoute les lentilles cuites en fin de cuisson, vérifie la cuisson à cœur de la viande.
Fais cuire la viande à cœur en lanières avec les épices dans une poêle antiadhésive.|Prépare salade, tomates, maïs égoutté et réchauffe la tortilla.|Garnis de viande et légumes, ajoute le yaourt.
Cuis les pommes de terre en cubes à l’eau.|Fais revenir la viande et les poireaux dans l’huile jusqu’à cuisson à cœur.|Ajoute la crème et sers avec les pommes de terre.
Cuis le riz et le chou-fleur jusqu’à tendreté.|Fais revenir l’oignon et la viande dans l’huile avec les épices.|Cuis à cœur, mélange au chou-fleur et sers avec le riz.
Enrobe la courge et l’oignon d’huile et d’épices, enfourne à 200 °C.|Fais cuire la viande dans un plat séparé jusqu’à la température à cœur indiquée.|Réchauffe les lentilles cuites et sers avec la courge tendre.
Cuis les pâtes selon le paquet.|Hache finement la viande ou utilise des petits morceaux, fais revenir avec l’oignon, la carotte et l’huile.|Ajoute la tomate, laisse mijoter jusqu’à cuisson à cœur et sers avec les pâtes.
Cuis le riz selon le paquet.|Fais revenir la viande, les poivrons et l’oignon dans l’huile avec les épices.|Ajoute les haricots noirs égouttés, vérifie la cuisson à cœur puis sers avec le riz.
Cuis la semoule et le brocoli selon le paquet.|Mélange viande, épices et yaourt, couvre et garde au frais si tu attends.|Cuis la viande avec l’huile jusqu’à cuisson à cœur, puis sers avec la semoule et le brocoli.
Cuis les gnocchis selon le paquet.|Fais revenir la viande dans l’huile puis ajoute épinards et tomates.|Cuis à cœur et mélange avec les gnocchis.
Cuis les pommes de terre en cubes à l’eau.|Fais revenir la viande et les courgettes dans l’huile, ajoute tomates et herbes.|Mijote jusqu’à cuisson complète de la viande et sers avec les pommes de terre.
Cuis le riz puis laisse-le tiédir.|Fais cuire la viande à cœur ; lave et coupe les crudités et égoutte le maïs.|Mélange les ingrédients avec le jus de citron et l’huile.
`],
[composedTemplates,`
Cuis le riz complet et le brocoli selon le paquet.|Fais revenir la viande avec l’huile et les herbes de Provence.|Vérifie la cuisson à cœur, sers avec riz et brocoli.
Dispose carottes et oignon coupés dans un plat avec une partie de l’huile et enfourne à 200 °C.|Fais cuire la viande dans un plat séparé jusqu’à la température à cœur indiquée.|Réchauffe les lentilles cuites et accompagne les légumes rôtis.
Prépare la semoule complète selon le paquet.|Fais revenir viande et légumes surgelés dans l’huile jusqu’à cuisson complète.|Ajoute le jus de citron et sers avec la semoule.
Cuis les pommes de terre à l’eau et lave la salade.|Fais cuire la viande avec l’huile et le paprika jusqu’à cuisson à cœur.|Sers avec les pommes de terre et la salade.
Fais revenir la viande et les carottes dans l’huile.|Ajoute les tomates, puis mijote jusqu’à tendreté et cuisson complète de la viande.|Ajoute les haricots blancs égouttés et réchauffe.
Cuis les pâtes complètes selon le paquet.|Fais revenir les courgettes et tomates dans une partie de l’huile, et cuis la viande dans le reste.|Vérifie la cuisson à cœur et sers avec les pâtes et légumes.
Cuis le riz complet selon le paquet.|Fais revenir les poireaux, les carottes et la viande émincée dans l’huile.|Ajoute un peu d’eau, couvre jusqu’à tendreté et cuisson à cœur ; sers avec le riz.
Cuis le boulgour selon le paquet.|Fais revenir viande et poivrons dans l’huile, ajoute les pois chiches égouttés.|Vérifie la cuisson à cœur et sers avec le boulgour.
`]
];
const rawDry=new Set(["Riz","Riz complet","Pâtes complètes","Pâtes à lasagnes","Nouilles","Boulgour","Semoule","Semoule complète","Polenta","Flocons d’avoine","Lentilles corail","Farine","Muesli nature"]);
const drainedFoods=new Set(["Lentilles","Pois chiches","Haricots blancs","Haricots rouges","Haricots noirs","Maïs"]);
const foodMeasures={
"Œufs":[2,"pièce"],"Pain complet":[80,"g"],"Lait":[220,"ml"],"Yaourt nature":[150,"g"],"Fromage blanc":[200,"g"],"Fromage frais":[45,"g"],"Fromage":[50,"g"],"Fromage râpé":[40,"g"],"Ricotta":[80,"g"],"Mozzarella":[100,"g"],"Crème":[60,"ml"],"Beurre de cacahuète":[25,"g"],"Amandes":[25,"g"],"Noisettes":[25,"g"],"Noix":[25,"g"],"Houmous":[60,"g"],"Compote":[120,"g"],"Confiture":[25,"g"],
"Flocons d’avoine":[60,"g"],"Muesli nature":[60,"g"],"Farine":[90,"g"],"Levure":[3,"g"],"Pâte brisée":[120,"g"],"Pâtes complètes":[90,"g"],"Pâtes à lasagnes":[90,"g"],"Riz":[80,"g"],"Riz complet":[80,"g"],"Boulgour":[80,"g"],"Semoule":[80,"g"],"Semoule complète":[80,"g"],"Nouilles":[90,"g"],"Polenta":[75,"g"],"Gnocchis":[200,"g"],"Tortillas":[2,"pièce"],"Pommes de terre":[250,"g"],"Patates douces":[250,"g"],
"Lentilles":[160,"g"],"Lentilles corail":[80,"g"],"Pois chiches":[160,"g"],"Haricots blancs":[160,"g"],"Haricots rouges":[160,"g"],"Haricots noirs":[160,"g"],"Petits pois":[120,"g"],"Maïs":[100,"g"],"Tofu":[180,"g"],
"Bananes":[120,"g"],"Pommes":[150,"g"],"Poires":[150,"g"],"Oranges":[150,"g"],"Kiwis":[150,"g"],"Fruits de saison":[150,"g"],"Fruits rouges surgelés":[150,"g"],"Avocats":[100,"g"],"Légumes surgelés":[220,"g"],"Crudités":[180,"g"],"Salade":[80,"g"],"Tomates":[150,"g"],"Tomates concassées":[180,"g"],"Concombres":[150,"g"],"Carottes":[150,"g"],"Courgettes":[180,"g"],"Aubergines":[150,"g"],"Brocoli":[180,"g"],"Chou-fleur":[180,"g"],"Haricots verts":[180,"g"],"Épinards":[150,"g"],"Poireaux":[180,"g"],"Poivrons":[150,"g"],"Champignons":[150,"g"],"Courge":[200,"g"],"Betteraves":[150,"g"],"Oignons":[60,"g"],
"Huile":[15,"g"],"Ail":[5,"g"],"Gingembre":[5,"g"],"Citron":[30,"g"],"Moutarde":[15,"g"],"Sauce soja":[15,"ml"],"Épices":[3,"g"],"Cannelle":[2,"g"],"Cacao":[10,"g"],"Herbes de Provence":[2,"g"]
};
for(const m of meats)foodMeasures[m]=[160,"g"];
// Durée totale indicative en minutes, pour 1–2 portions. null = attente variable (repos/levée).
const expressDurations=new Map([
 [breakfasts,[15,20,10,30,10,10,20,15,10,15,10,10,20,25,10,15,35,null,25,10,25,25,10,10,10,15,50,25,10,10,20,10,25]],
 [snacks,[5,5,5,10,5,5,5,10,5,5,10,5,5,10,5,5,5,10,5,5,10,5,20,5,20,25,10,5,10]],
 [vegetarian,[35,35,35,25,35,30,25,40,60,15,30,35,35,30,45,30,50,35,40,35,40,45,60,25,30,30,30,60,15,30,35,40,30,null,60,35,45,10,35,40,70]],
 [composedBreakfasts,[10,20,10,15,25,25]],
 [composedMains,[40,45,40,35,45,30,30,40,40,50]],
 [templates,[35,60,40,35,25,30,50,40,35,40,35,30,45,40,35,35,40,40,40,60,30,45,35,45,35,45,35,35,40,35,50,30,40,40,60,45,40,35,30,45,40]],
 [composedTemplates,[40,55,30,40,45,40,45,35]]
]);
const cookingCatalog=new Map();
function groupSteps(text){return text.trim().split("\n").map(line=>line.split("|"))}
function recipeKey(r){return r.title+"::"+JSON.stringify(r.ingredients)}
for(const [group,lines] of cookingGroups){const methods=groupSteps(lines);group.forEach((r,i)=>cookingCatalog.set(recipeKey(r),{r,steps:methods[i]||[],slot:group===snacks?2:group===breakfasts||group===composedBreakfasts?0:1,category:r.category,minutes:expressDurations.get(group)[i]}))}
for(const [group,lines] of meatCookingGroups){const methods=groupSteps(lines);group.forEach((t,i)=>{for(const m of meats){const r=recipeFromTemplate(m,t);cookingCatalog.set(recipeKey(r),{r,steps:methods[i]||[],slot:1,category:m,minutes:expressDurations.get(group)[i]})}})}
function cookServings(){const n=Number(data.cookingServings);return Number.isInteger(n)&&n>=1&&n<=8?n:1}
function recipeMeasure(ingredient,entry){
 let [amount,unit]=foodMeasures[ingredient]||[null,"g"];
 const title=entry.r.title.toLocaleLowerCase("fr"),slot=entry.slot,ing=entry.r.ingredients;
 if(ingredient==="Yaourt nature"&&slot===1)amount=65;
 if(slot===2){if(ingredient==="Pain complet")amount=50;if(ingredient==="Fromage blanc")amount=150;if(ingredient==="Fromage frais"||ingredient==="Fromage"||ingredient==="Ricotta")amount=40;if(ingredient==="Flocons d’avoine")amount=45;if(ingredient==="Muesli nature")amount=40;if(ingredient==="Œufs")amount=1}
 if(ingredient==="Lentilles corail"&&ing.includes("Riz"))amount=65;
 if(ingredient==="Lentilles corail"&&ing.includes("Riz complet"))amount=65;
 if(ingredient==="Riz"&&title.includes("riz au lait"))amount=65;
 if(ingredient==="Lait"&&title.includes("riz au lait"))amount=280;
 if(ingredient==="Lait"&&(/pancakes|pain perdu|crêpes|gratin|tarte|purée|lasagnes|croque-monsieur/.test(title)))amount=/crêpes/.test(title)?180:100;
 if(ingredient==="Lait"&&title.includes("overnight"))amount=70;
 if(ingredient==="Farine"&&title.includes("pizza"))amount=150;
 if(ingredient==="Farine"&&title.includes("galettes de pois chiches"))amount=25;
 if(ingredient==="Levure"&&title.includes("pizza"))amount=3;
 if(ingredient==="Flocons d’avoine"&&title.includes("pancakes"))amount=65;
 if(ingredient==="Flocons d’avoine"&&title.includes("galettes"))amount=60;
 if(ingredient==="Œufs"&&(/pancakes|pain perdu|crêpes|toast|tartine|sandwich|croque/.test(title)))amount=1;
 if(ingredient==="Œufs"&&title.includes("galettes"))amount=1;
 if(ingredient==="Œufs"&&title.includes("tarte"))amount=2;
 if(ingredient==="Lait"&&title.includes("croque"))amount=30;
 let state=rawDry.has(ingredient)?"poids sec":drainedFoods.has(ingredient)?"cuit, égoutté":ingredient==="Œufs"?"≈ 50 g sans coquille par œuf":ingredient==="Tortillas"?"≈ 50 g par tortilla":meats.includes(ingredient)||["Pommes de terre","Patates douces","Carottes","Courgettes","Aubergines","Courge","Brocoli","Chou-fleur","Haricots verts","Poivrons","Champignons","Poireaux","Oignons"].includes(ingredient)?"poids cru, prêt à cuisiner":ingredient==="Betteraves"?"déjà cuites":ingredient==="Fruits rouges surgelés"||ingredient==="Légumes surgelés"?"peser surgelé":"";
 return {ingredient,amount,unit,state}
}
function recipeFicha(recipe,servings=1){
 const entry=cookingCatalog.get(recipeKey(recipe));if(!entry||!entry.steps.length)return null;
 const n=Number(servings);if(!Number.isInteger(n)||n<1||n>8)return null;
 const ingredients=entry.r.ingredients.map(x=>recipeMeasure(x,entry));if(ingredients.some(x=>x.amount==null))return null;
 const lines=ingredients.map(x=>({...x,amount:x.amount*n}));
 if(entry.r.title.toLowerCase().includes("pizza"))lines.push({ingredient:"Eau (pour la pâte)",amount:90*n,unit:"ml",state:"tiède"});
 const meat=meats.includes(entry.category),eggs=entry.r.ingredients.includes("Œufs");
 const safety=meat?((entry.category==="Poulet"||entry.category==="Dinde")?"Pour les morceaux de volaille, vérifie au thermomètre une température à cœur d’au moins 74 °C.":"Pour ces recettes à base de viande hachée ou de morceaux, cuis à cœur : au moins 71 °C au thermomètre.")+(eggs?" Pour les préparations aux œufs : 74 °C à cœur.":""):eggs?"Pour les préparations aux œufs, fais cuire jusqu’à ce qu’elles soient prises (74 °C à cœur).":"";
 return {title:entry.r.title,servings:n,lines,steps:entry.steps,safety};
}
let viewedCooking=null;
function currentRecipeForSlot(x){
 if(!x)return null;
 const saved=confirmedEntry(x.date,x.slot);
 if(saved){if(!Array.isArray(saved.ingredients))return null;return {title:saved.name,ingredients:saved.ingredients}}
 return makePlan(x.start)[x.day][x.slot];
}
function cookingProgressKey(){return recipeKey(viewedCooking)+"::portions="+cookServings()}
function cookingChecks(f){
 const value=object(object(data.cookingChecks)[cookingProgressKey()]);
 const clean=(list,n)=>[...new Set((Array.isArray(list)?list:[]).filter(i=>Number.isInteger(i)&&i>=0&&i<n))];
 return {ingredients:clean(value.ingredients,f.lines.length),steps:clean(value.steps,f.steps.length)};
}
function updateCookingProgress(f,checks){
 $("cookingProgress").hidden=!f;
 $("ingredientDone").hidden=$("stepDone").hidden=!f;
 if(!f)return;
 const a=checks.ingredients.length,b=checks.steps.length,total=f.lines.length+f.steps.length,count=a+b,pct=total?Math.round(count/total*100):0;
 $("ingredientDone").textContent=a+" / "+f.lines.length;$("stepDone").textContent=b+" / "+f.steps.length;
 $("cookingProgressText").textContent=count===total?"Recette terminée !":count+" / "+total+" validés";
 $("cookingProgressPct").textContent=pct+" %";$("cookingProgressBar").max=total||1;$("cookingProgressBar").value=count;
 $("cookingProgressHint").textContent=count===total?"Bravo, tu as coché toute la recette.": "Coche les ingrédients puis les étapes au fur et à mesure.";
 $("resetCooking").disabled=count===0;
}
function renderCooking(){
 if(!viewedCooking)return;
 const n=cookServings(),f=recipeFicha(viewedCooking,n),checks=f?cookingChecks(f):null;
 $("cookingTitle").textContent=viewedCooking.title;
 const entry=cookingCatalog.get(recipeKey(viewedCooking)),estimate=$("cookingEstimate");estimate.hidden=!entry;estimate.textContent=entry?durationText(entry)+(entry.minutes?" · préparation et cuisson (1 à 2 portions)":""):"";
 $("cookingServings").textContent=n+" personne"+(n===1?"":"s");$("cookingMinus").disabled=n<=1;$("cookingPlus").disabled=n>=8;
 $("cookingIngredients").innerHTML=f?f.lines.map((x,i)=>'<li><label class="cook-check"><input type="checkbox" data-cook-ingredient="'+i+'"'+(checks.ingredients.includes(i)?" checked":"")+'><span class="cook-name"><strong>'+esc(x.ingredient)+'</strong>'+(x.state?'<small>'+esc(x.state)+'</small>':'')+'</span><b>'+fmt(x.amount,1)+' '+(x.unit==="pièce"?(x.amount===1?"pièce":"pièces"):x.unit)+'</b></label></li>').join(""):'<li><span>Fiche détaillée non disponible pour ce repas ancien.</span></li>';
 $("cookingSteps").innerHTML=f?f.steps.map((x,i)=>'<li><label class="cook-check"><input type="checkbox" data-cook-step="'+i+'"'+(checks.steps.includes(i)?" checked":"")+'><span>'+esc(x)+'</span></label></li>').join(""):'<li>Consulte ton journal pour les informations déjà enregistrées.</li>';
 $("cookingSafety").hidden=!f||!f.safety;$("cookingSafetyText").textContent=f?f.safety:"";
 updateCookingProgress(f,checks);
}
function changeCookingCheck(kind,index,checked){
 if(!viewedCooking||!appUnlocked||!["ingredients","steps"].includes(kind))return false;
 const f=recipeFicha(viewedCooking,cookServings());if(!f)return false;
 const n=kind==="ingredients"?f.lines.length:f.steps.length;if(!Number.isInteger(index)||index<0||index>=n)return false;
 const key=cookingProgressKey(),previous=data.cookingChecks,checks=cookingChecks(f),items=new Set(checks[kind]);
 checked?items.add(index):items.delete(index);checks[kind]=[...items];
 data.cookingChecks={...object(previous),[key]:checks};
 if(!persist()){data.cookingChecks=previous;renderCooking();return false}
 updateCookingProgress(f,checks);return true;
}
$("cookingIngredients").onchange=e=>{if(e.target.dataset.cookIngredient!==undefined)changeCookingCheck("ingredients",Number(e.target.dataset.cookIngredient),e.target.checked)};
$("cookingSteps").onchange=e=>{if(e.target.dataset.cookStep!==undefined)changeCookingCheck("steps",Number(e.target.dataset.cookStep),e.target.checked)};
$("resetCooking").onclick=()=>{if(!viewedCooking||!appUnlocked)return;const previous=data.cookingChecks,next={...object(previous)};delete next[cookingProgressKey()];data.cookingChecks=next;if(!persist())data.cookingChecks=previous;renderCooking()};
function openCookingRecipe(recipe){if(!recipe||!Array.isArray(recipe.ingredients)){notify("Recette non disponible pour ce repas.");return false}viewedCooking=recipe;renderCooking();renderFavoriteCooking();$("timerCard").hidden=!timerEnd();$("timerValue").textContent="00:00";if(timerEnd())renderTimer();$("cookingDialog").showModal();return true}
function openSlotCooking(x){return openCookingRecipe(currentRecipeForSlot(x))}
function changeCookServings(delta){
 if(!viewedCooking)return;
 const previous=data.cookingServings,n=Math.max(1,Math.min(8,cookServings()+delta));
 data.cookingServings=n;
 if(!persist()){if(previous===undefined)delete data.cookingServings;else data.cookingServings=previous}
 renderCooking();
}
$("cookingMinus").onclick=()=>changeCookServings(-1);$("cookingPlus").onclick=()=>changeCookServings(1);
$("closeCooking").onclick=()=>$("cookingDialog").close();
$("cookingDialog").addEventListener("close",()=>{viewedCooking=null});
$("homeRecipe").onclick=()=>{const start=monday(new Date()),day=(new Date().getDay()+6)%7;openSlotCooking({start,date:today(),day,slot:1})};

function renderShopping(key,plan,base){
 const available=groceriesFor(key),required=[...new Set(plan.flatMap(day=>day.flatMap(r=>r.ingredients)))].sort((a,b)=>a.localeCompare(b,"fr"));
 const remaining=required.filter(x=>!available.has(x)),bought=[...available].sort((a,b)=>a.localeCompare(b,"fr"));
 const other=[...new Set(base.flatMap(day=>day.flatMap(r=>r.ingredients)))].filter(x=>!required.includes(x)&&!available.has(x)).sort((a,b)=>a.localeCompare(b,"fr"));
 const row=(x,checked)=>'<label class="shopping-item"><input type="checkbox" value="'+esc(x)+'"'+(checked?" checked":"")+'><span>'+esc(x)+'</span></label>';
 const group=(title,items,checked,empty)=>'<div class="shopping-group"><h3>'+title+' <small>'+items.length+'</small></h3>'+(items.length?items.map(x=>row(x,checked)).join(""):'<p class="helper">'+empty+'</p>')+'</div>';
 $("shopCount").textContent=available.size+" dispo";
 $("shoppingList").innerHTML=group("Disponible chez moi",bought,true,"Rien de coché pour le moment.")+group("À prévoir pour les menus",remaining,false,"Tous les ingrédients du planning sont cochés.")+(other.length?'<details class="other-groceries"><summary>Autres ingrédients du planning initial ('+other.length+')</summary>'+other.map(x=>row(x,false)).join("")+'</details>':'');
 $("pantryIngredient").innerHTML='<option value="">Choisir un ingrédient</option>'+allIngredients.filter(x=>!available.has(x)).map(x=>'<option value="'+esc(x)+'">'+esc(x)+'</option>').join("");
 $("addPantry").disabled=true;renderShoppingAmounts(key,plan);
}
function changeAvailability(ingredient,checked){
 const key=weekKey(startFor()),old=data.shopping[key],set=groceriesFor(key);
 if(!allIngredients.includes(ingredient)&&!set.has(ingredient))return false;
 checked?set.add(ingredient):set.delete(ingredient);data.shopping[key]=[...set];
 if(!persist()){if(old===undefined)delete data.shopping[key];else data.shopping[key]=old;renderCalendar();return false}
 renderCalendar();render();return true;
}
$("pantryIngredient").onchange=()=>{$("addPantry").disabled=!$("pantryIngredient").value};
$("addPantry").onclick=()=>{const value=$("pantryIngredient").value;if(value&&changeAvailability(value,true)){$("pantryStatus").textContent=value+" ajouté aux ingrédients disponibles.";notify("Menus actualisés")}};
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
// Catalogue complet : tous les plats compatibles avec les préférences hebdomadaires.
const catalogCount=breakfasts.length+composedBreakfasts.length+snacks.length+vegetarian.length+composedMains.length+(templates.length+composedTemplates.length)*meats.length;
function recipeOptions(slot,start){
 if(slot===0)return [...breakfasts,...composedBreakfasts];
 if(slot===2)return snacks;
 return [...vegetarian,...composedMains,...chosenMeats(start).flatMap(m=>[...templates,...composedTemplates].map(t=>recipeFromTemplate(m,t)))];
}
let pickerSlot=null,pickerOptions=[];
const normalizeSearch=s=>String(s).toLocaleLowerCase("fr-FR").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/œ/g,"oe");
function openPicker(x){
 pickerSlot=x;pickerOptions=recipeOptions(x.slot,x.start);
 $("pickerTitle").textContent=mealNames[x.slot];
 $("pickerDate").textContent=localDate(x.date).toLocaleDateString("fr-FR",{weekday:"long",day:"numeric",month:"long"});
 $("recipeSearch").value="";
 const categories=x.slot===0||x.slot===2?[]:["Sans viande",...chosenMeats(x.start)];
 $("recipeFilter").innerHTML='<option value="">Toutes les idées</option>'+categories.map(c=>'<option>'+esc(c)+'</option>').join("");
 $("recipeFilter").value="";$("recipeFilter").hidden=!categories.length;$("readyOnly").checked=false;$("readyFilterLabel").hidden=x.date<today();$("composedOnly").checked=false;$("pickerFavorites").checked=false;$("composedFilterLabel").hidden=x.slot===2;renderPicker();$("recipeDialog").showModal();
}
function renderPicker(){
 const query=normalizeSearch($("recipeSearch").value.trim()),category=$("recipeFilter").value,current=pickerSlot?makePlan(pickerSlot.start)[pickerSlot.day][pickerSlot.slot].title:"";
 const available=pickerSlot?groceriesFor(pickerSlot.key):new Set(),useAvailability=pickerSlot&&pickerSlot.date>=today(),favorites=favs();
 const matches=pickerOptions.map((recipe,i)=>({recipe,i,...availability(recipe,available)})).filter(({recipe:r,missing})=>(!$("pickerFavorites").checked||favorites.has(recipeKey(r)))&&(!category||r.category===category)&&(!query||normalizeSearch(r.title+" "+r.ingredients.join(" ")).includes(query))&&(!useAvailability||!$("readyOnly").checked||!missing.length)&&(!pickerSlot||pickerSlot.slot===2||!$("composedOnly").checked||composition(r,pickerSlot.slot).composed));
 if(pickerSlot)matches.sort((a,b)=>(useAvailability&&available.size?compareAvailability(a,b):0)||(preferComposed(pickerSlot.key)?Number(composition(b.recipe,pickerSlot.slot).composed)-Number(composition(a.recipe,pickerSlot.slot).composed):0));
 $("recipeResults").textContent=matches.length+" idée"+(matches.length>1?"s":"");
 $("recipeList").innerHTML=matches.length?matches.map(({recipe:r,i})=>'<button class="recipe-option'+(r.title===current?' chosen':'')+'" data-recipe="'+i+'"><span><strong>'+esc(r.title)+'</strong><small>'+esc(r.ingredients.join(' · '))+'</small>'+(pickerSlot?compositionMarkup(r,pickerSlot.slot):'')+(useAvailability&&available.size?ingredientStatus(r,available):'')+'</span><span class="recipe-pick">'+(r.title===current?'✓':'+')+'</span></button>').join(""):'<p class="empty-state">Aucun plat correspondant. Essaie une autre recherche ou désactive un filtre.</p>';
}
function chooseRecipe(x,r){
 if(!x||!r||confirmedEntry(x.date,x.slot)||!recipeOptions(x.slot,x.start).some(a=>a.title===r.title))return false;
 if(!data.mealChoices)data.mealChoices={};
 if(!data.mealChoices[x.key])data.mealChoices[x.key]={};
 const prev=data.mealChoices[x.key][x.id];data.mealChoices[x.key][x.id]={...r,ingredients:r.ingredients.slice()};
 if(!persist()){if(prev)data.mealChoices[x.key][x.id]=prev;else delete data.mealChoices[x.key][x.id];return false}
 openDays.add(x.day);renderCalendar();render();notify("Menu et courses mis à jour");return true
}
$("recipeSearch").oninput=renderPicker;$("recipeFilter").onchange=renderPicker;$("readyOnly").onchange=renderPicker;$("composedOnly").onchange=renderPicker;$("pickerFavorites").onchange=renderPicker;
$("closePicker").onclick=()=>$("recipeDialog").close();
$("recipeList").onclick=e=>{const b=e.target.closest("[data-recipe]");if(b&&pickerSlot&&chooseRecipe(pickerSlot,pickerOptions[Number(b.dataset.recipe)]))$("recipeDialog").close()};
$("recipeDialog").addEventListener("close",()=>{pickerSlot=null;pickerOptions=[]});
$("catalogCount").textContent=fmt(catalogCount)+" idées de repas";
function renderDayStrip(start){
 $("dayStrip").innerHTML=Array.from({length:7},(_,i)=>{const d=addDays(start,i),k=dateKey(d),done=mealNames.filter((_,j)=>confirmedEntry(k,j)).length;return '<button class="day-pill'+(k===today()?' today':'')+(openDays.has(i)?' selected':'')+'" data-jump-day="'+i+'" aria-label="'+esc(d.toLocaleDateString("fr-FR",{weekday:"long",day:"numeric",month:"long"}))+'" aria-pressed="'+openDays.has(i)+'"><small>'+esc(d.toLocaleDateString("fr-FR",{weekday:"short"}).replace(".",""))+'</small><strong>'+d.getDate()+'</strong><span class="day-dot'+(done?' done':'')+'"></span></button>'}).join("");
}
$("dayStrip").onclick=e=>{const b=e.target.closest("[data-jump-day]");if(!b)return;const i=Number(b.dataset.jumpDay);openDays=new Set([i]);renderCalendar();const day=document.querySelector('.day-card[data-day="'+i+'"]');if(day)day.scrollIntoView({behavior:"smooth",block:"start"})};
$("mealCalendar").onclick=e=>{
 const b=e.target.closest("button");if(!b)return;
 if(b.dataset.cooking!==undefined){openSlotCooking(decodeSlot(b.dataset.cooking));return}
 if(b.dataset.confirm!==undefined){confirmMeal(b.dataset.confirm);return}
 if(b.dataset.unconfirm!==undefined){unconfirmMeal(b.dataset.unconfirm);return}
 const x=decodeSlot(b.dataset.swap);if(x&&!confirmedEntry(x.date,x.slot))openPicker(x);
};
$("shoppingList").onchange=e=>{if(e.target.type==="checkbox"){changeAvailability(e.target.value,e.target.checked)}};
$("jumpShop").onclick=()=>$("shoppingCard").scrollIntoView({behavior:"smooth",block:"start"});
function refreshDate(){if(shownDate!==today()){if(journalDate===shownDate)journalDate=today();if(rhythmDate===shownDate)rhythmDate=today();shownDate=today();weekOffset=0;$("weightDate").value=today();$("weightDate").max=today();render();fillWalk();renderCalendar(true)}}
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
 if($("cookingDialog").open)$("cookingDialog").close();viewedCooking=null;
 waterUndo=[];fillWaterGoal();resetExpress();exploreLimit=24;wellnessDate=today();$("exploreSearch").value="";$("exploreFilter").value="";$("exploreFavorites").checked=false;fillWellness();weekOffset=0;openDays=new Set();shownDate=today();journalDate=today();rhythmDate=today();$("mealAlert").hidden=true;$("weightForm").reset();$("foodForm").reset();$("createProfileForm").reset();$("weightDate").value=today();$("weightDate").max=today();fillWalk();fillGoals();theme(themePref==="dark"||(!themePref&&matchMedia("(prefers-color-scheme: dark)").matches));renderCalendar(true);renderTimer();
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
// Des rappels de repas choisis par chacun, jamais un objectif de privation.
const reminderDefs=[["Breakfast","Petit-déjeuner"],["Lunch","Déjeuner"],["Snack","Collation si faim"],["Dinner","Dîner"]];
function validTime(t){return typeof t==="string"&&/^([01]\d|2[0-3]):[0-5]\d$/.test(t)}
function mealReminders(){const raw=object(data.mealReminders);return reminderDefs.map(([id,label])=>({id,label,time:raw[id]})).filter(x=>validTime(x.time))}
function renderRoutineHome(){const items=mealReminders();$("reminderHome").textContent=items.length?items.length+" rappel"+(items.length>1?"s":"")+" · Horaires et journal":"Horaires, journal et rappels"}
function fillRoutines(){
 const raw=object(data.mealReminders);
 reminderDefs.forEach(([id])=>{const time=validTime(raw[id])?raw[id]:"";$("reminder"+id).checked=!!time;$("time"+id).value=time});
 $("routineStatus").textContent="";$("calendarExportStatus").textContent="";renderPhoneNotification();$("energyReference").value=energyReference()??"";
}
$("routineForm").onsubmit=e=>{
 e.preventDefault();const next={};
 for(const [id,label] of reminderDefs){if($("reminder"+id).checked){const t=$("time"+id).value;if(!validTime(t)){$("routineStatus").textContent="Choisis l’heure pour "+label+".";return}next[id]=t}}
 const previous=data.mealReminders;data.mealReminders=next;
 if(!persist()){if(previous===undefined)delete data.mealReminders;else data.mealReminders=previous;$("routineStatus").textContent="La sauvegarde a échoué.";return}
 $("routineStatus").textContent=Object.keys(next).length?"Horaires enregistrés. Pour les alertes hors application, importe le fichier Calendrier.":"Rappels dans l’application désactivés.";renderRoutineHome();renderRhythm();checkRoutineReminders();
};
function timeMinutes(t){const [h,m]=t.split(":").map(Number);return h*60+m}
function checkRoutineReminders(){
 if(typeof appUnlocked==="undefined"||!appUnlocked||document.hidden)return;
 const now=new Date(),date=dateKey(now),minute=now.getHours()*60+now.getMinutes(),old=object(data.reminderShown),shown=old.date===date&&Array.isArray(old.ids)?old.ids:[],due=mealReminders().filter(x=>{const elapsed=minute-timeMinutes(x.time);return elapsed>=0&&elapsed<=2&&!shown.includes(x.id)});
 if(!due.length)return;
 data.reminderShown={date,ids:[...shown,...due.map(x=>x.id)]};persist();
 $("mealAlertText").textContent=due.map(x=>x.label).join(" · ")+" — prends ton repas si cela te convient."; $("mealAlert").hidden=false;if(data.mealNotifications===true)showPhoneNotification("Rappel repas",due.map(x=>x.label).join(" · "));
}
$("dismissMealAlert").onclick=()=>{$("mealAlert").hidden=true};
function phoneSupported(){return typeof Notification!=="undefined"&&"serviceWorker" in navigator}
function renderPhoneNotification(){
 const supported=phoneSupported(),permitted=supported&&Notification.permission==="granted",enabled=permitted&&data.mealNotifications===true;
 $("phoneNotifications").textContent=enabled?"Désactiver les notifications de l’app":"Activer les notifications de l’app";
 $("phoneNotifications").disabled=!supported||Notification.permission==="denied";$("testPhoneNotification").disabled=!enabled;
 $("phoneNotificationStatus").textContent=!supported?"Notifications système indisponibles ici. Utilise Calendrier.":Notification.permission==="denied"?"Permission refusée. Vérifie les réglages de ton appareil ou utilise Calendrier.":enabled?"Notifications autorisées quand l’app est ouverte.":"Active la permission si tu souhaites recevoir les alertes système.";
}
async function showPhoneNotification(title,message){
 if(!phoneSupported()||Notification.permission!=="granted")return false;
 try{const reg=await navigator.serviceWorker.getRegistration();if(!reg||typeof reg.showNotification!=="function")return false;await reg.showNotification(title,{body:message,icon:"./icon-192.png",tag:"perte-de-poids-meal"});return true}catch{return false}
}
$("phoneNotifications").onclick=async()=>{
 if(!phoneSupported()){renderPhoneNotification();return}
 const id=activeId;
 if(data.mealNotifications===true&&Notification.permission==="granted"){data.mealNotifications=false;persist();renderPhoneNotification();return}
 try{const permission=await Notification.requestPermission();if(activeId!==id)return;if(permission==="granted"){data.mealNotifications=true;if(!persist())data.mealNotifications=false}renderPhoneNotification()}catch{$("phoneNotificationStatus").textContent="Permission indisponible. Utilise Calendrier pour les alertes."}
};
$("testPhoneNotification").onclick=async()=>{
 if(data.mealNotifications!==true)return;
 const ok=await showPhoneNotification("Perte de poids","Les rappels de repas sont configurés.");
 $("phoneNotificationStatus").textContent=ok?"Notification de test demandée. Vérifie ton centre de notifications.":"Notification système indisponible. Les alertes à l’écran et Calendrier restent possibles.";
};
// Repères visuels sur 24 h, uniquement horaires renseignés et rappels réels.
function rhythmMarkers(date){
 const entries=foodsFor(date).filter(f=>validTime(f.time)).map(f=>({kind:"logged",time:f.time,label:f.meal,name:f.name}));
 if(date===today())entries.push(...mealReminders().map(r=>({kind:"reminder",time:r.time,label:r.label})));
 return entries.sort((a,b)=>a.time.localeCompare(b.time));
}
function dialPoint(time,radius){
 const angle=timeMinutes(time)/1440*Math.PI*2-Math.PI/2;
 return {x:(50+Math.cos(angle)*radius).toFixed(2),y:(50+Math.sin(angle)*radius).toFixed(2)};
}
function nextReminder(now=new Date()){
 const items=mealReminders().sort((a,b)=>a.time.localeCompare(b.time));if(!items.length)return null;
 const n=now.getHours()*60+now.getMinutes(),next=items.find(r=>timeMinutes(r.time)>=n);
 return {...(next||items[0]),tomorrow:!next};
}
function renderRhythm(){
 if(!validJournalDate(rhythmDate))rhythmDate=today();
 const todayView=rhythmDate===today(),date=localDate(rhythmDate),entries=foodsFor(rhythmDate),markers=rhythmMarkers(rhythmDate),now=new Date(),current=currentClockTime(now);
 $("rhythmDate").max=today();$("rhythmDate").value=rhythmDate;
 $("rhythmDateText").textContent=todayView?"Aujourd’hui":date.toLocaleDateString("fr-FR",{weekday:"long",day:"numeric",month:"long"});
 $("rhythmNext").disabled=todayView;
 const week=monday(date);
 $("rhythmWeek").innerHTML=Array.from({length:7},(_,i)=>{const d=addDays(week,i),k=dateKey(d),sel=k===rhythmDate,logged=foodsFor(k).length;return '<button type="button" class="day-pill'+(sel?" selected":"")+(k===today()?" today":"")+'" data-rhythm-day="'+k+'" '+(k>today()?"disabled":"")+' aria-pressed="'+sel+'" aria-label="'+esc(d.toLocaleDateString("fr-FR",{weekday:"long",day:"numeric",month:"long"}))+'"><small>'+esc(d.toLocaleDateString("fr-FR",{weekday:"short"}).replace(".",""))+'</small><strong>'+d.getDate()+'</strong><span class="day-dot'+(logged?" done":"")+'"></span></button>'}).join("");
 const dots=markers.map(m=>{const p=dialPoint(m.time,m.kind==="logged"?35:43);return '<span class="rhythm-dot '+m.kind+'" style="left:'+p.x+'%;top:'+p.y+'%" title="'+esc(m.time+" "+m.label)+'"></span>'});
 if(todayView){const p=dialPoint(current,47);dots.push('<span class="rhythm-dot now" style="left:'+p.x+'%;top:'+p.y+'%" title="Heure actuelle"></span>')}
 $("rhythmDots").innerHTML=dots.join("");
 $("rhythmClockLabel").textContent=todayView?"Heure actuelle":"Journal du";
 $("rhythmClockTime").textContent=todayView?current:displayDate(date);
 $("rhythmClockSub").textContent=entries.length+" entrée"+(entries.length===1?"":"s")+" notée"+(entries.length===1?"":"s");
 $("rhythmClock").setAttribute("aria-label","Horloge : "+markers.map(x=>x.time+" "+x.label).join(", ")+(todayView?". Heure actuelle "+current:""));
 const next=nextReminder(now);
 $("nextReminderText").textContent=next?(next.tomorrow?"Demain ":"Aujourd’hui ")+next.time+" · "+next.label:"Aucun rappel programmé";
 $("rhythmCount").textContent=entries.length+" noté"+(entries.length===1?"":"s");
 const sorted=entries.map((f,i)=>({f,i})).sort((a,b)=>(validTime(a.f.time)?a.f.time:"99:99").localeCompare(validTime(b.f.time)?b.f.time:"99:99"));
 $("rhythmEvents").innerHTML=sorted.length?sorted.map(({f,i})=>'<div class="rhythm-event"><span class="event-time">'+(validTime(f.time)?esc(f.time):"—")+'</span><span><strong>'+esc(f.name)+'</strong><small>'+esc(f.meal)+(validTime(f.time)?"":" · Heure non renseignée")+'</small></span><button class="text-btn" data-rhythm-edit="'+i+'" aria-label="Modifier cette entrée dans le journal">Modifier</button></div>').join(""):'<p class="helper">Aucun repas enregistré à cette date.</p>';
 renderEnergy();
}
function setRhythmDate(k){if(validJournalDate(k)){rhythmDate=k;renderRhythm()}else{$("rhythmDate").value=rhythmDate;notify("Choisis un jour passé ou aujourd’hui.")}}
$("rhythmDate").onchange=()=>setRhythmDate($("rhythmDate").value);
$("rhythmPrev").onclick=()=>setRhythmDate(dateKey(addDays(localDate(rhythmDate),-1)));
$("rhythmNext").onclick=()=>setRhythmDate(dateKey(addDays(localDate(rhythmDate),1)));
$("rhythmToday").onclick=()=>setRhythmDate(today());
$("rhythmWeek").onclick=e=>{const b=e.target.closest("[data-rhythm-day]");if(b)setRhythmDate(b.dataset.rhythmDay)};
$("rhythmJournal").onclick=()=>{journalDate=rhythmDate;navigate("food")};
$("rhythmEvents").onclick=e=>{const b=e.target.closest("[data-rhythm-edit]");if(b){journalDate=rhythmDate;navigate("food")}};
$("quickMealNow").onclick=openMealNow;
function energyReference(){const n=data.energyReference;return typeof n==="number"&&Number.isInteger(n)&&n>0&&n<=20000?n:null}
function energySummary(date){
 const items=foodsFor(date),known=items.filter(knownCalories),total=known.reduce((sum,f)=>sum+f.kcal,0);
 return {total,count:items.length,known:known.length,missing:items.length-known.length,signature:JSON.stringify(items.map(f=>[f.name,f.meal,knownCalories(f)?f.kcal:null,f.source??null,f.slot??null]))};
}
function energyComparison(date){
 const s=energySummary(date),record=object(object(data.energyChecks)[date]);
 if(date>=today()||!s.count||s.missing||record.signature!==s.signature||!Number.isInteger(record.reference)||record.reference<=0||record.reference>20000)return null;
 return {total:s.total,reference:record.reference,difference:s.total-record.reference};
}
function renderEnergy(){
 const s=energySummary(rhythmDate),complete=energyComparison(rhythmDate);
 $("energyLogged").textContent=s.known?fmt(s.total):"—";
 $("energyEntries").textContent=s.known+"/"+s.count+" renseignées";
 $("energyDataStatus").textContent=s.missing?s.missing+" entrée"+(s.missing>1?"s":"")+" sans estimation calorique. Le total est partiel.":s.count?"Somme des valeurs saisies, pas une mesure de tout ce que tu as consommé.":"Aucune donnée énergétique renseignée.";
 const canCheck=rhythmDate<today()&&s.count>0&&!s.missing&&energyReference()!=null;
 $("energyCheckBox").hidden=rhythmDate===today();
 $("energyComplete").checked=!!complete;$("energyComplete").disabled=!canCheck;
 $("saveEnergyCheck").disabled=!canCheck;
 const result=$("energyResult");
 if(complete){
  const diff=complete.difference;
  result.textContent="Bilan estimatif : "+fmt(complete.total)+" kcal renseignées, "+fmt(complete.reference)+" kcal de dépense estimée. Écart apports − dépense : "+(diff>0?"+":"")+fmt(diff)+" kcal. Ce n’est pas un objectif.";
 }else if(rhythmDate===today())result.textContent="La journée est en cours. Aucun déficit calculé sur un journal partiel.";
 else if(!energyReference())result.textContent="Renseigne une estimation de dépense si elle t’a été communiquée.";
 else if(!s.count||s.missing)result.textContent="Le bilan n’est disponible que si toutes les entrées de ce jour terminé ont une estimation.";
 else result.textContent="Valide la complétude du jour pour afficher une comparaison indicative.";
}
$("energyReferenceForm").onsubmit=e=>{
 e.preventDefault();const raw=$("energyReference").value,n=raw===""?null:Number(raw);
 if(n!==null&&(!Number.isInteger(n)||n<=0||n>20000)){notify("Renseigne une estimation connue ou laisse vide.");return}
 const old=data.energyReference;data.energyReference=n;if(!persist()){if(old===undefined)delete data.energyReference;else data.energyReference=old;return}notify("Repère énergétique enregistré");renderEnergy();
};
$("saveEnergyCheck").onclick=()=>{
 const s=energySummary(rhythmDate),ref=energyReference();if(rhythmDate>=today()||!s.count||s.missing||ref==null)return;
 data.energyChecks=object(data.energyChecks);const old=data.energyChecks[rhythmDate];
 if($("energyComplete").checked)data.energyChecks[rhythmDate]={signature:s.signature,reference:ref};else delete data.energyChecks[rhythmDate];
 if(!persist()){if(old===undefined)delete data.energyChecks[rhythmDate];else data.energyChecks[rhythmDate]=old}renderEnergy();
};
function calendarText(now=new Date()){
 const stamp=now.toISOString().replace(/[-:]/g,"").replace(/\.\d+Z$/,"Z"),localMinute=now.getHours()*60+now.getMinutes(),lines=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Perte de poids//Rappels repas//FR","CALSCALE:GREGORIAN","METHOD:PUBLISH"];
 for(const x of mealReminders()){
  const when=addDays(now,timeMinutes(x.time)<=localMinute?1:0),start=dateKey(when).replace(/-/g,"")+"T"+x.time.replace(":","")+"00";
  lines.push("BEGIN:VEVENT","UID:repas-"+activeId+"-"+x.id.toLowerCase()+"@perte-de-poids.local","DTSTAMP:"+stamp,"DTSTART:"+start,"DURATION:PT5M","RRULE:FREQ=DAILY","SUMMARY:Rappel repas - "+x.label,"DESCRIPTION:Un rappel à adapter à ta faim et à tes besoins.","BEGIN:VALARM","TRIGGER:PT0M","ACTION:DISPLAY","DESCRIPTION:Rappel repas","END:VALARM","END:VEVENT");
 }
 lines.push("END:VCALENDAR");return lines.join("\r\n")+"\r\n";
}
$("exportReminders").onclick=async()=>{
 if(!mealReminders().length){$("calendarExportStatus").textContent="Enregistre au moins un horaire avant de partager.";return}
 const blob=new Blob([calendarText()],{type:"text/calendar;charset=utf-8"}),filename="rappels-repas.ics";
 try{
  if(typeof File!=="undefined"&&navigator.share&&navigator.canShare){const file=new File([blob],filename,{type:"text/calendar"});if(navigator.canShare({files:[file]})){await navigator.share({files:[file],title:"Rappels repas"});$("calendarExportStatus").textContent="Vérifie que les événements ont été ajoutés dans Calendrier.";return}}
 }catch(e){if(e.name==="AbortError")return}
 const a=document.createElement("a"),url=URL.createObjectURL(blob);a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
 $("calendarExportStatus").textContent="Fichier créé. Ouvre-le dans une app compatible et vérifie les alertes.";
};
// V3.0 — nouvelles fonctionnalités indépendantes, données conservées par profil.
const moodNames={"1":"Difficile","2":"Mitigée","3":"Bonne","4":"Très bonne"}, energyNames={"1":"Basse","2":"Moyenne","3":"Bonne"};
let exploreLimit=24,wellnessDate=today(),timerNotice="";
const recipeEntries=()=>[...cookingCatalog.entries()];
function favs(){return new Set((Array.isArray(data.favoriteRecipes)?data.favoriteRecipes:[]).filter(k=>cookingCatalog.has(k)))}
function toggleFavorite(key){if(!cookingCatalog.has(key))return false;const prev=data.favoriteRecipes,set=favs();set.has(key)?set.delete(key):set.add(key);data.favoriteRecipes=[...set];if(!persist()){data.favoriteRecipes=prev;return false}if(page==="explore")renderExplore();if(viewedCooking)renderFavoriteCooking();return true}
function renderFavoriteCooking(){const k=viewedCooking?recipeKey(viewedCooking):"",available=cookingCatalog.has(k),on=favs().has(k);$("favoriteCooking").disabled=!available;$("favoriteCooking").setAttribute("aria-pressed",String(on));$("favoriteCooking").textContent=on?"♥ Dans mes favoris":"♡ Ajouter aux favoris"}
function exploreMatches(query,filter,only){const terms=normalizeSearch(query).split(/\s+/).filter(Boolean),favorites=favs();return recipeEntries().map(([key,e],i)=>({key,e,i})).filter(({key,e})=>(!only||favorites.has(key))&&(!filter||(filter==="vegetarian"?!meats.includes(e.category):String(e.slot)===filter))&&terms.every(t=>normalizeSearch(e.r.title+" "+e.r.ingredients.join(" ")).includes(t)))}
let expressActive=false;
function durationText(entry){return entry.minutes==null?"Repos / attente variable":"≈ "+entry.minutes+" min"}
function resetExpress(){expressActive=false;$("expressTime").value="30";$("expressWeek").value="0";$("expressReady").checked=false}
function expressWeekStart(){return addDays(monday(new Date()),$("expressWeek").value==="1"?7:0)}
function expressMatches(query,filter,only,max,ready,start){
 const allowed=chosenMeats(start),available=groceriesFor(weekKey(start)),limit=max===""?Infinity:Number(max);
 return exploreMatches(query,filter,only).filter(({e})=>(!meats.includes(e.category)||allowed.includes(e.category))&&(limit===Infinity||(e.minutes!=null&&e.minutes<=limit)))
 .map(x=>({...x,...availability(x.e.r,available)})).filter(x=>!ready||!x.missing.length)
 .sort((a,b)=>(available.size?Number(a.missing.length>0)-Number(b.missing.length>0)||a.missing.length-b.missing.length||b.ratio-a.ratio:0)||(a.e.minutes??Infinity)-(b.e.minutes??Infinity)||a.i-b.i);
}
function setExpress(active){expressActive=active;exploreLimit=24;renderExplore()}
function renderExplore(){
 const query=$("exploreSearch").value,filter=$("exploreFilter").value,only=$("exploreFavorites").checked,set=favs(),start=expressWeekStart(),available=groceriesFor(weekKey(start));
 const matches=expressActive?expressMatches(query,filter,only,$("expressTime").value,$("expressReady").checked,start):exploreMatches(query,filter,only);
 $("expressControls").hidden=!expressActive;$("allRecipesMode").setAttribute("aria-pressed",String(!expressActive));$("expressMode").setAttribute("aria-pressed",String(expressActive));
 $("expressPantryStatus").textContent=(available.size?available.size+" ingrédients cochés":"Aucun ingrédient coché")+". Viandes : "+(chosenMeats(start).join(", ")||"aucune")+".";
 $("exploreCount").textContent=matches.length+" recette"+(matches.length===1?"":"s");$("exploreMore").hidden=matches.length<=exploreLimit;
 $("exploreList").innerHTML=matches.slice(0,exploreLimit).map(({key,e,i,missing,matches:have,total})=>'<article class="explore-row"><button type="button" class="explore-open" data-explore-open="'+i+'"><span class="recipe-emblem"><span class="ui-icon '+(expressActive?'i-clock':'i-menu')+'" aria-hidden="true"></span></span><span><strong>'+esc(e.r.title)+'</strong><small>'+esc(e.slot===0?"Petit-déjeuner":e.slot===2?"Collation":meats.includes(e.category)?e.category:"Sans viande")+' · '+e.r.ingredients.length+' ingrédients</small><span class="express-duration">'+esc(durationText(e))+'</span>'+(expressActive?'<small class="express-stock'+(!missing.length?' ready':'')+'">'+esc(!missing.length?"Tous les ingrédients cochés":have+"/"+total+" disponibles · À prévoir : "+missing.join(", "))+'</small>':'')+'</span></button><button type="button" class="favorite-btn'+(set.has(key)?" selected":"")+'" data-favorite="'+i+'" aria-pressed="'+set.has(key)+'" aria-label="'+(set.has(key)?"Retirer des favoris":"Ajouter aux favoris")+' : '+esc(e.r.title)+'">'+(set.has(key)?"♥":"♡")+'</button></article>').join("")||'<p class="helper">Aucune recette ne correspond. Essaie une durée plus longue ou désactive un filtre.</p>';
}
function readWellness(date){return object(object(data.wellness)[date])}
function saveWellness(date,mood,energy,sleep,note){
 if(!validJournalDate(date)||!(mood===""||Object.hasOwn(moodNames,mood))||!(energy===""||Object.hasOwn(energyNames,energy)))return false;
 const hours=sleep===""?null:Number(sleep);if(hours!==null&&(!Number.isFinite(hours)||hours<0||hours>24||hours*2%1!==0))return false;
 const prev=data.wellness,next={...object(prev)},trim=String(note||"").trim().slice(0,400);
 if(!mood&&!energy&&hours===null&&!trim)delete next[date];else next[date]={mood,energy,sleep:hours,note:trim};
 data.wellness=next;if(!persist()){data.wellness=prev;return false}return true;
}
function fillWellness(){const w=readWellness(wellnessDate);$("wellnessDate").value=wellnessDate;$("wellnessDate").max=today();$("wellnessMood").value=w.mood||"";$("wellnessEnergy").value=w.energy||"";$("wellnessSleep").value=w.sleep??"";$("wellnessNote").value=w.note||"";$("wellnessFeedback").textContent=""}
function lastSeven(){return Array.from({length:7},(_,i)=>dateKey(addDays(new Date(),i-6)))}
function renderWellness(){const w=readWellness(today());$("homeWellnessStatus").textContent=moodNames[w.mood]?"Humeur : "+moodNames[w.mood]:Object.keys(w).length?"Point du jour enregistré":"Comment vas-tu ?";$("homeWellnessDetail").textContent=Object.keys(w).length?"Retrouve ou modifie ton journal.":"Un instant pour faire le point.";
 $("wellnessHistory").innerHTML=lastSeven().slice().reverse().map(date=>{const x=readWellness(date),line=[moodNames[x.mood],energyNames[x.energy]?"Énergie "+energyNames[x.energy].toLowerCase():"",typeof x.sleep==="number"?fmt(x.sleep,1)+" h de sommeil":""].filter(Boolean).join(" · ");return '<button class="wellness-day" type="button" data-wellness-date="'+date+'"><span><strong>'+esc(displayDate(localDate(date)))+'</strong><small>'+esc(line||(x.note?"Note personnelle":"Non renseigné"))+'</small></span><span aria-hidden="true">›</span></button>'}).join("");
}
function weeklyStats(){let days=lastSeven(),walk=0,water=0,meals=0,minutes=0,sleep=0,sleepDays=0,noted=0;
 for(const date of days){const d=object(data.daily[date]),w=readWellness(date);walk+=Math.max(0,Number(d.steps)||0);minutes+=Math.max(0,Number(d.minutes)||0);water+=Math.max(0,Number(d.water)||0);meals+=foodsFor(date).length;if(typeof w.sleep==="number"&&Number.isFinite(w.sleep)){sleep+=w.sleep;sleepDays++}if(Object.keys(w).length)noted++}
 return {walk,water,meals,minutes,sleepDays,sleepAverage:sleepDays?sleep/sleepDays:null,noted};
}
function renderWeekly(){const x=weeklyStats(),items=[[fmt(x.walk),"Pas enregistrés"],[fmt(x.minutes)+" min","Marche notée"],[fmt(x.water/1000,2)+" L","Eau enregistrée"],[fmt(x.meals),"Entrées de repas"],[x.sleepAverage===null?"—":fmt(x.sleepAverage,1)+" h","Sommeil moyen ("+x.sleepDays+" j)"],[x.noted+" / 7","Jours de bien-être notés"]];$("weeklySummary").innerHTML=items.map(([a,b])=>'<div><strong>'+esc(a)+'</strong><small>'+esc(b)+'</small></div>').join("")}
function downloadLocal(text,type,name){const a=document.createElement("a"),url=URL.createObjectURL(new Blob([text],{type}));a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)}
function weeklyCsv(){return "\ufeffDate;Pas;Minutes de marche;Eau (ml);Entrées repas;Humeur;Énergie;Sommeil (h)\r\n"+lastSeven().map(date=>{const d=object(data.daily[date]),w=readWellness(date),num=v=>typeof v==="number"&&Number.isFinite(v)?String(v).replace(".",","):"";return [date,num(d.steps),num(d.minutes),num(d.water),foodsFor(date).length,moodNames[w.mood]||"",energyNames[w.energy]||"",num(w.sleep)].join(";")}).join("\r\n")}
function shoppingPeople(){const n=Number(data.shoppingServings);return Number.isInteger(n)&&n>=1&&n<=8?n:1}
function estimateShopping(plan,n){const totals=new Map(),unmeasured=new Set();for(const r of plan.flat()){const f=recipeFicha(r,n);if(!f){(r.ingredients||[]).forEach(i=>unmeasured.add(i));continue}for(const line of f.lines){const key=line.ingredient+"::"+line.unit+"::"+line.state;const old=totals.get(key);totals.set(key,{...line,amount:line.amount+(old?old.amount:0)})}}
 return {lines:[...totals.values()].sort((a,b)=>a.ingredient.localeCompare(b.ingredient,"fr")),unmeasured:[...unmeasured]}}
let activeShoppingPlan=[],activeShoppingKey="";
function renderShoppingAmounts(key,plan){activeShoppingKey=key;activeShoppingPlan=plan;$("shoppingServings").value=shoppingPeople();const a=estimateShopping(plan,shoppingPeople()),available=groceriesFor(key);$("shoppingAmounts").innerHTML=a.lines.map(x=>'<div class="detail amount-row"><span>'+esc(x.ingredient)+(x.state?'<small>'+esc(x.state)+'</small>':'')+(available.has(x.ingredient)?'<small>Déjà coché · à vérifier</small>':'')+'</span><strong>'+fmt(x.amount,1)+' '+esc(x.unit)+'</strong></div>').join("")+(a.unmeasured.length?'<p class="helper">Quantités à estimer : '+esc(a.unmeasured.join(", "))+'</p>':'')||'<p class="helper">Pas de quantités à calculer.</p>'}
function shoppingText(){const a=estimateShopping(activeShoppingPlan,shoppingPeople()),available=groceriesFor(activeShoppingKey);return "Courses — "+activeShoppingKey+" — "+shoppingPeople()+" personne(s) par plat\nEstimations à adapter ; les stocks ne sont pas déduits.\n\n"+a.lines.map(x=>(available.has(x.ingredient)?"[disponible à vérifier] ":"[ ] ")+x.ingredient+" : "+fmt(x.amount,1)+" "+x.unit+(x.state?" ("+x.state+")":"")).join("\n")+(a.unmeasured.length?"\n\nÀ estimer : "+a.unmeasured.join(", "):"")}
function timerEnd(){const n=Number(data.cookingTimerEnd);return Number.isFinite(n)&&n>0?n:0}
function renderTimer(){const end=timerEnd(),seconds=end?Math.max(0,Math.ceil((end-Date.now())/1000)):0;$("timerValue").textContent=end&&seconds===0?"Terminé":String(Math.floor(seconds/60)).padStart(2,"0")+":"+String(seconds%60).padStart(2,"0");$("cancelTimer").disabled=!end;$("homeTimerCard").hidden=!end;$("homeTimerValue").textContent=$("timerValue").textContent;if(end&&seconds===0&&appUnlocked&&!document.hidden&&timerNotice!==activeId+":"+end){timerNotice=activeId+":"+end;notify("Ton minuteur de cuisine est terminé.")}}
function setTimer(minutes){const n=Number(minutes);if(minutes===""||!Number.isInteger(n)||n<1||n>180)return false;const p=data.cookingTimerEnd;data.cookingTimerEnd=Date.now()+n*60000;if(!persist()){data.cookingTimerEnd=p;return false}timerNotice="";renderTimer();return true}
function stopTimer(){const p=data.cookingTimerEnd;delete data.cookingTimerEnd;if(!persist()){data.cookingTimerEnd=p;return false}renderTimer();return true}
function addWater(amount){if(!Number.isInteger(amount)||amount<=0||amount>2000)return false;const date=today(),d=editDay(),previous=d.water;d.water=(Number(d.water)||0)+amount;if(!persist()){d.water=previous;return false}waterUndo.push({date,n:amount});render();notify("Hydratation enregistrée");return true}
$("openExpress").onclick=()=>{resetExpress();$("exploreSearch").value="";$("exploreFilter").value="";$("exploreFavorites").checked=false;expressActive=true;navigate("explore")};
$("allRecipesMode").onclick=()=>setExpress(false);$("expressMode").onclick=()=>{if(!expressActive)resetExpress();setExpress(true)};
$("expressTime").onchange=$("expressWeek").onchange=$("expressReady").onchange=()=>{exploreLimit=24;renderExplore()};
$("exploreSearch").oninput=$("exploreFilter").onchange=$("exploreFavorites").onchange=()=>{exploreLimit=24;renderExplore()};
$("exploreMore").onclick=()=>{exploreLimit+=24;renderExplore()};
$("exploreList").onclick=e=>{const target=e.target.closest&&e.target.closest("[data-explore-open],[data-favorite]");if(!target)return;const entries=recipeEntries(),i=Number(target.dataset.exploreOpen??target.dataset.favorite),item=entries[i];if(!item)return;if(target.dataset.favorite!==undefined)toggleFavorite(item[0]);else openCookingRecipe(item[1].r)};
$("favoriteCooking").onclick=()=>{if(viewedCooking)toggleFavorite(recipeKey(viewedCooking))};
$("wellnessDate").onchange=()=>{if(validJournalDate($("wellnessDate").value))wellnessDate=$("wellnessDate").value;fillWellness()};
$("wellnessForm").onsubmit=e=>{e.preventDefault();if(saveWellness(wellnessDate,$("wellnessMood").value,$("wellnessEnergy").value,$("wellnessSleep").value,$("wellnessNote").value)){render();$("wellnessFeedback").textContent="Point du jour enregistré."}else $("wellnessFeedback").textContent="Vérifie les informations ou réessaie."};
$("wellnessClear").onclick=()=>{if(confirm("Effacer uniquement le point de cette date ?")&&saveWellness(wellnessDate,"","","","")){fillWellness();render()}};
$("wellnessHistory").onclick=e=>{const b=e.target.closest&&e.target.closest("[data-wellness-date]");if(b&&validJournalDate(b.dataset.wellnessDate)){wellnessDate=b.dataset.wellnessDate;fillWellness();scrollCard("wellnessForm")}};
$("downloadWeek").onclick=()=>downloadLocal(weeklyCsv(),"text/csv;charset=utf-8","perte-de-poids-bilan-"+today()+".csv");
$("shoppingServings").onchange=()=>{const n=Number($("shoppingServings").value),p=data.shoppingServings;if(!Number.isInteger(n)||n<1||n>8)return;data.shoppingServings=n;if(!persist())data.shoppingServings=p;renderShoppingAmounts(activeShoppingKey,activeShoppingPlan)};
$("downloadShopping").onclick=()=>downloadLocal(shoppingText(),"text/plain;charset=utf-8","perte-de-poids-courses-"+activeShoppingKey+".txt");
$("showTimer").onclick=()=>{$("timerCard").hidden=!$("timerCard").hidden;renderTimer()};
$("timerForm").onsubmit=e=>{e.preventDefault();if(timerEnd()>Date.now()&&!confirm("Remplacer le minuteur en cours ?"))return;if(!setTimer($("timerMinutes").value))notify("Choisis un nombre de minutes entre 1 et 180.")};
$("cancelTimer").onclick=stopTimer;$("homeTimerStop").onclick=stopTimer;
$("waterCustomForm").onsubmit=e=>{e.preventDefault();if(addWater(Number($("waterCustom").value)))$("waterCustom").value=""};
setInterval(()=>{if(appUnlocked&&!document.hidden)renderTimer()},1000);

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

// Verrou d'interface local, commun à tous les profils. Aucun code secret n'est livré avec l'application.
const PIN_KEY="perteDePoids_pin_v16",PIN_LIMIT="perteDePoids_pin_limit_v16";
let pinRecord=read(PIN_KEY,null),pinMode=pinRecord?"unlock":"setup",pinBusy=false,appUnlocked=false;
function hex(bytes){return Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("")}
function unhex(value){return new Uint8Array(value.match(/.{2}/g).map(x=>parseInt(x,16)))}
async function derivePin(pin,salt){
 const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(pin),"PBKDF2",false,["deriveBits"]);
 const bits=await crypto.subtle.deriveBits({name:"PBKDF2",salt:unhex(salt),iterations:600000,hash:"SHA-256"},key,256);
 return hex(new Uint8Array(bits));
}
function isPinRecord(r){return r&&typeof r.salt==="string"&&/^[0-9a-f]{32}$/.test(r.salt)&&typeof r.digest==="string"&&/^[0-9a-f]{64}$/.test(r.digest)}
function pinFields(mode,message=""){
 pinMode=mode;const setting=mode==="setup"||mode==="new";
 $("lockTitle").textContent=mode==="setup"?"Créer ton code":mode==="new"?"Nouveau code":mode==="verify-change"||mode==="verify-bio"||mode==="verify-bio-remove"?"Vérifier ton code":mode==="bio-ready"?"Activer Face ID":"Perte de poids";
 $("lockIntro").textContent=setting?"Choisis un code à 6 chiffres pour cet appareil.":mode==="verify-change"||mode==="verify-bio"||mode==="verify-bio-remove"?"Saisis ton code actuel.":mode==="bio-ready"?"Confirme la création de la clé avec ton appareil.":"Saisis ton code pour accéder à ton espace.";
 $("pinConfirmWrap").hidden=!setting;$("pinConfirm").required=setting;$("pinConfirm").disabled=!setting;
 $("pinSubmit").textContent=setting?"Enregistrer mon code":mode.startsWith("verify-")?"Continuer":"Déverrouiller";
 $("pinInput").value="";$("pinConfirm").value="";$("pinMessage").textContent=message;bioRefresh();
}
function showLock(mode=pinRecord?"unlock":"setup"){
 lockEpoch++;
 if($("recipeDialog").open)$("recipeDialog").close();
 if($("cookingDialog").open)$("cookingDialog").close();viewedCooking=null;
 appUnlocked=false;$("mealAlert").hidden=true;document.body.classList.add("app-locked");$("appShell").inert=true;$("appShell").setAttribute("aria-hidden","true");pinFields(mode);
}
function unlockApp(){
 appUnlocked=true;$("pinInput").value="";$("pinConfirm").value="";$("pinMessage").textContent="";
 document.body.classList.remove("app-locked");$("appShell").inert=false;$("appShell").removeAttribute("aria-hidden");render();checkRoutineReminders();bioRefresh();renderTimer();
}
function constantEqual(a,b){if(a.length!==b.length)return false;let result=0;for(let i=0;i<a.length;i++)result|=a.charCodeAt(i)^b.charCodeAt(i);return result===0}
$("pinForm").onsubmit=async e=>{
 e.preventDefault();if(pinBusy||bioBusy||pinMode==="bio-ready")return;
 const epoch=lockEpoch, mode=pinMode;
 const pin=$("pinInput").value,setting=pinMode==="setup"||pinMode==="new";
 if(!/^\d{6}$/.test(pin)){ $("pinMessage").textContent="Le code doit comporter exactement six chiffres.";return }
 if(setting&&pin!==$("pinConfirm").value){$("pinMessage").textContent="Les deux codes ne correspondent pas.";return}
 if(!setting&&!isPinRecord(pinRecord)){$("pinMessage").textContent="Le verrou est endommagé. Les données existantes sont conservées.";return}
 const limit=object(read(PIN_LIMIT,{})),remaining=Math.ceil((Number(limit.until)-Date.now())/1000);
 if(!setting&&remaining>0){$("pinMessage").textContent="Trop d’essais. Réessaie dans "+remaining+" s.";return}
 pinBusy=true;$("pinSubmit").disabled=true;$("pinMessage").textContent="Vérification…";
 try{
  if(setting){
   const salt=hex(crypto.getRandomValues(new Uint8Array(16))),digest=await derivePin(pin,salt),next={salt,digest};
   if(epoch!==lockEpoch||mode!==pinMode)return;
   if(!write(PIN_KEY,next)){ $("pinMessage").textContent="Impossible d’enregistrer le code sur cet appareil.";return }
   pinRecord=next;write(BIO_KEY,null);write(PIN_LIMIT,{count:0,until:0});unlockApp();notify("Code enregistré");
  }else if(constantEqual(await derivePin(pin,pinRecord.salt),pinRecord.digest)){
   if(epoch!==lockEpoch||mode!==pinMode)return;
   write(PIN_LIMIT,{count:0,until:0});
   if(mode==="verify-change")pinFields("new");
   else if(mode==="verify-bio")pinFields("bio-ready");
   else if(mode==="verify-bio-remove"){if(write(BIO_KEY,null)){unlockApp();notify("Clé d’accès désactivée")}else $("pinMessage").textContent="Impossible de désactiver la clé."}
   else unlockApp();
  }else{
   if(epoch!==lockEpoch||mode!==pinMode)return;
   const count=(remaining<=0&&limit.until?0:Number(limit.count)||0)+1,until=count>=5?Date.now()+30000:0;
   write(PIN_LIMIT,{count,until});$("pinInput").value="";
   $("pinMessage").textContent=until?"Trop d’essais. Réessaie dans 30 secondes.":"Code incorrect.";
  }
 }catch{$("pinMessage").textContent="Le verrou ne peut pas être utilisé ici. Ouvre l’application depuis son adresse HTTPS."}
 finally{pinBusy=false;$("pinSubmit").disabled=false;bioRefresh()}
};
$("lockNow").onclick=()=>showLock();
$("changePin").onclick=()=>showLock(pinRecord?"verify-change":"setup");
document.addEventListener("visibilitychange",()=>{if(document.hidden&&(appUnlocked||pinMode==="bio-ready"&&!bioBusy))showLock()});
window.addEventListener("storage",e=>{if(e.key===PIN_KEY){pinRecord=read(PIN_KEY,null);showLock()}else if(e.key===BIO_KEY){showLock()}});
// WebAuthn: verrou local, avec vérification cryptographique. Ne remplace pas un serveur sécurisé.
const BIO_KEY="perteDePoids_accessKey_v23";
let bioBusy=false,lockEpoch=0,bioAvailable=false;
function bioSupported(){return typeof PublicKeyCredential!=="undefined"&&typeof navigator!=="undefined"&&!!navigator.credentials&&typeof location!=="undefined"&&location.protocol==="https:"&&!!crypto.subtle}
function bioRecord(){const r=read(BIO_KEY,null);return r&&isPinRecord(pinRecord)&&r.pinSalt===pinRecord.salt&&r.pinDigest===pinRecord.digest&&typeof r.id==="string"&&typeof r.spki==="string"?r:null}
function bioRefresh(){
 const enabled=!!bioRecord(),supported=bioSupported()&&bioAvailable;
 $("bioState").textContent=enabled?"Activé":supported?"Non activé":"Indisponible";
 $("enableBio").hidden=enabled;$("enableBio").disabled=!supported||bioBusy;
 $("disableBio").hidden=!enabled;$("disableBio").disabled=bioBusy;
 $("bioStatus").textContent=enabled?"Le code de l’application reste disponible.":supported?"Active l’accès biométrique avec ton code actuel.":"Utilise le code de l’application sur cet appareil.";
 const enrolling=pinMode==="bio-ready", unlock=pinMode==="unlock"&&enabled&&bioSupported();
 $("bioLockActions").hidden=!(enrolling||unlock||pinMode==="verify-bio"||pinMode==="verify-bio-remove");
 $("bioUnlock").hidden=!unlock;$("bioUnlock").disabled=bioBusy||pinBusy;
 $("bioRegister").hidden=!enrolling;$("bioRegister").disabled=bioBusy;
 $("bioCancel").hidden=!(enrolling||pinMode==="verify-bio"||pinMode==="verify-bio-remove");$("bioCancel").disabled=bioBusy||pinBusy;
 $("pinForm").hidden=enrolling;
}
function bytes64(b){return btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"")}
function un64(s){if(typeof s!=="string"||!s||!/^[A-Za-z0-9_-]+$/.test(s))throw Error("Encodage");return Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(s.length/4)*4,"=")),c=>c.charCodeAt(0))}
function checkClient(response,challenge,type){const c=JSON.parse(new TextDecoder().decode(response.clientDataJSON));if(c.type!==type||c.challenge!==bytes64(challenge)||c.origin!==location.origin||c.crossOrigin===true)throw Error("Défi ou origine invalide")}
async function checkAuthenticator(buffer){const a=new Uint8Array(buffer),hash=new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(location.hostname)));if(a.length<37||!constantEqual(hex(a.slice(0,32)),hex(hash))||(a[32]&5)!==5)throw Error("Vérification utilisateur manquante");return a}
function ecdsaRaw(signature){
 const a=new Uint8Array(signature);let i=0;if(a[i++]!==0x30||a[i++]!==a.length-2)throw Error("Signature invalide");
 const out=new Uint8Array(64);
 for(let j=0;j<2;j++){if(a[i++]!==2)throw Error("Signature invalide");let n=a[i++];if(!n||n>33||i+n>a.length)throw Error("Signature invalide");let v=a.slice(i,i+n);i+=n;if(v[0]&128)throw Error("Signature invalide");if(v.length>1&&v[0]===0){if(!(v[1]&128))throw Error("Signature invalide");v=v.slice(1)}if(v.length>32)throw Error("Signature invalide");out.set(v,32*j+32-v.length)}
 if(i!==a.length)throw Error("Signature invalide");return out;
}
async function verifyBioAssertion(credential,record,challenge){
 if(!credential||bytes64(credential.rawId)!==record.id)throw Error("Clé différente");
 const r=credential.response;checkClient(r,challenge,"webauthn.get");const auth=await checkAuthenticator(r.authenticatorData);
 const clientHash=new Uint8Array(await crypto.subtle.digest("SHA-256",r.clientDataJSON)), signed=new Uint8Array(auth.length+clientHash.length);signed.set(auth);signed.set(clientHash,auth.length);
 const key=await crypto.subtle.importKey("spki",un64(record.spki),{name:"ECDSA",namedCurve:"P-256"},false,["verify"]);
 if(!await crypto.subtle.verify({name:"ECDSA",hash:"SHA-256"},key,ecdsaRaw(r.signature),signed))throw Error("Signature invalide");
}
$("enableBio").onclick=()=>{if(appUnlocked&&bioSupported()&&bioAvailable&&!bioRecord())showLock("verify-bio")};
$("disableBio").onclick=()=>{if(appUnlocked&&bioRecord())showLock("verify-bio-remove")};
$("bioCancel").onclick=()=>{if(!bioBusy&&!pinBusy)showLock()};
$("bioRegister").onclick=async()=>{
 if(pinMode!=="bio-ready"||bioBusy||!bioSupported()||!isPinRecord(pinRecord))return;
 const epoch=lockEpoch,owner=pinRecord,challenge=crypto.getRandomValues(new Uint8Array(32));bioBusy=true;bioRefresh();$("pinMessage").textContent="Confirme sur ton appareil…";
 try{
  const c=await navigator.credentials.create({publicKey:{challenge,rp:{id:location.hostname,name:"Perte de poids"},user:{id:crypto.getRandomValues(new Uint8Array(32)),name:"Perte de poids – accès local",displayName:"Perte de poids"},pubKeyCredParams:[{type:"public-key",alg:-7}],authenticatorSelection:{authenticatorAttachment:"platform",residentKey:"preferred",userVerification:"required"},attestation:"none",timeout:60000}});
  if(!c||!c.response||typeof c.response.getPublicKey!=="function"||typeof c.response.getAuthenticatorData!=="function")throw Error("Clé non prise en charge");
  checkClient(c.response,challenge,"webauthn.create");await checkAuthenticator(c.response.getAuthenticatorData());
  const spki=c.response.getPublicKey();if(!spki)throw Error("Clé absente");
  await crypto.subtle.importKey("spki",spki,{name:"ECDSA",namedCurve:"P-256"},false,["verify"]);
  if(lockEpoch!==epoch||pinMode!=="bio-ready"||pinRecord!==owner||document.hidden){if(lockEpoch===epoch)showLock();return}
  if(!write(BIO_KEY,{id:bytes64(c.rawId),spki:bytes64(spki),pinSalt:owner.salt,pinDigest:owner.digest}))throw Error("Stockage indisponible");
  unlockApp();notify("Clé d’accès activée");
 }catch{if(lockEpoch===epoch){showLock("unlock");$("pinMessage").textContent="Activation non terminée. Tu peux toujours utiliser ton code."}}
 finally{bioBusy=false;bioRefresh()}
};
$("bioUnlock").onclick=async()=>{
 const record=bioRecord();if(pinMode!=="unlock"||!record||bioBusy||pinBusy||!bioSupported())return;
 const epoch=lockEpoch,challenge=crypto.getRandomValues(new Uint8Array(32));bioBusy=true;$("pinSubmit").disabled=true;bioRefresh();$("pinMessage").textContent="Confirme sur ton appareil…";
 try{
  const c=await navigator.credentials.get({publicKey:{challenge,rpId:location.hostname,allowCredentials:[{type:"public-key",id:un64(record.id)}],userVerification:"required",timeout:60000}});
  await verifyBioAssertion(c,record,challenge);
  if(lockEpoch!==epoch||pinMode!=="unlock"||bioRecord()?.id!==record.id||document.hidden)return;
  write(PIN_LIMIT,{count:0,until:0});unlockApp();
 }catch{if(lockEpoch===epoch)$("pinMessage").textContent="Déverrouillage non terminé. Utilise ton code ou réessaie."}
 finally{bioBusy=false;$("pinSubmit").disabled=false;bioRefresh()}
};
if(bioSupported()&&typeof PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable==="function"){PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable().then(available=>{bioAvailable=available;bioRefresh()}).catch(()=>bioRefresh())}

if(document.body)showLock();
setInterval(checkRoutineReminders,20000);
setInterval(()=>{if(document.hidden)return;if(page==="routines"&&rhythmDate===today())renderRhythm();const d=getDay(today()),water=Number(d.water)||0; $("waterToday").textContent=$("waterBig").textContent=$("activityWater").textContent=fmt(water/1000,2)+" L";renderWater(water)},60000);
