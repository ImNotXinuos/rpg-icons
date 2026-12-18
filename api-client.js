(() => {
"use strict";
const API="";
const TOKEN_KEY="titans-api-token";
let token=localStorage.getItem(TOKEN_KEY)||"";
let ready=false;
let sessionPromise=null;
const $=id=>document.getElementById(id);
const today=()=>new Date().toISOString().slice(0,10);
async function request(path,method="GET",body){
  const headers={"Content-Type":"application/json"};
  if(token)headers.Authorization="Bearer "+token;
  const res=await fetch(API+path,{method,headers,body:body?JSON.stringify(body):undefined,cache:"no-store"});
  const data=await res.json().catch(()=>({detail:"Ответ сервера не распознан"}));
  if(!res.ok)throw new Error(data.detail||"Ошибка сервера "+res.status);
  return data;
}
function apply(s){
  if(!s)return;
  state.nickname=s.nickname;const name=document.querySelector(".playername");if(name)name.textContent=s.nickname;state.silver=s.silver;state.gold=s.gold;state.energy=s.energy;state.xp=s.xp;state.level=s.level;state.power=s.power;state.wins=s.wins;state.upgrades=s.upgrades;state.chapter=s.chapter;
  state.materials=s.materials||{};
  state.inventory=(s.inventory||[]).map(x=>({...x,desc:x.desc||("+"+x.power_bonus+" к мощи")}));
  state.equipped={weapon:"",helmet:"",shield:"",boots:"",gloves:"",amulet:"",ring:"",...(s.equipped||{})};
  state.quests={arena:0,mine:0,hunt:0};
  state.claimed=state.claimed||{};
  for(const [k,v] of Object.entries(s.quests||{})){state.quests[k]=v.progress;state.claimed[k+"-quest"]=v.claimed_on||"";}
  state.claimed.daily=s.daily_claimed||"";
  state.lastEnergy=Date.now();
  try{window.sync?.();}catch{}
  const inventoryVisible=$("inventory")&&!$("inventory").classList.contains("hidden");
  const tasksVisible=$("tasks")&&!$("tasks").classList.contains("hidden");
  if(inventoryVisible)window.go?.("inventory");
  if(tasksVisible)window.go?.("tasks");
  const dailyButton=$("claim-daily");
  if(dailyButton&&s.daily_claimed===today()){dailyButton.disabled=true;dailyButton.textContent="Получено";}
  const bar=document.querySelector(".brand");
  if(bar&&!document.getElementById("online-status")){
    const el=document.createElement("span");el.id="online-status";el.textContent="● ONLINE";el.style.cssText="font-size:10px;color:#75c987;white-space:nowrap;margin-left:auto";bar.append(el);
  }
}
async function ensureSession(){
  if(ready)return;
  if(sessionPromise)return sessionPromise;
  sessionPromise=(async()=>{
    if(!token){const s=await request("/api/session","POST",{});token=s.token;localStorage.setItem(TOKEN_KEY,token);apply(s.state);}
    else apply(await request("/api/state"));
    ready=true;
    return true;
  })().catch(err=>{
    token="";localStorage.removeItem(TOKEN_KEY);
    const el=document.createElement("div");el.id="api-error";el.className="log";el.textContent="Серверная игра временно недоступна: "+err.message;
    const main=document.querySelector("main");if(main&&!$("api-error"))main.prepend(el);
    throw err;
  });
  return sessionPromise;
}
async function act(path,body){
  await ensureSession();
  const result=await request(path,"POST",body||{});
  if(result.state)apply(result.state);
  if(result.message){const log=$("battlelog")||$("huntlog");if(log)log.textContent=result.message;}
  return result;
}
window.titansOnline={ensureSession,act,refresh:async()=>{await ensureSession();apply(await request("/api/state"));}};
function stop(e){e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();}
function showError(err){alert(err.message||"Не удалось выполнить действие");}
window.addEventListener("click",async e=>{
  const b=e.target.closest("button");if(!b)return;
  let task=null;
  if(b.id==="attack")task=()=>act("/api/battle",{battle_type:"arena",opponent_code:"dark_wanderer"});
  else if(b.id==="hunt")task=()=>act("/api/battle",{battle_type:"hunt",opponent_code:"ancient_beast"});
  else if(b.id==="mine")task=async()=>{
    await act("/api/mine/start");
    b.disabled=true;const status=$("caveStatus");if(status)status.textContent="Добыча завершится через 8 секунд";
    let t=8;const timer=setInterval(async()=>{t--;if(status)status.textContent="Добыча завершится через "+t+" сек.";if(t<=0){clearInterval(timer);try{const result=await act("/api/mine/claim");const log=$("mineLog");if(log)log.textContent=result.message;}catch(err){showError(err);}finally{b.disabled=false;if(status)status.textContent="Можно добывать снова";}}},1000);
  };
  else if(b.id==="upgrade"||b.id==="upgrade2")task=()=>act("/api/forge/upgrade");
  else if(b.id==="claim-daily")task=async()=>{const r=await act("/api/daily/claim");b.disabled=true;b.textContent="Получено";const status=$("daily-status");if(status)status.textContent=r.message;};
  else if(b.dataset.reward)task=()=>act("/api/quests/"+encodeURIComponent(b.dataset.reward)+"/claim");
  else if(b.dataset.equip!==undefined){const it=state?.inventory?.[Number(b.dataset.equip)];if(it?.id)task=()=>act("/api/inventory/equip",{inventory_id:it.id});}
  else if(b.closest("#shop .listrow")&&b.closest("#shop .listrow").dataset.newshop){
    const row=b.closest("#shop .listrow"),rows=[...document.querySelectorAll("#shop .listrow")],idx=rows.indexOf(row);
    const codes=["watcher_helm","mercenary_blade","bastion_shield"];
    if(codes[idx])task=()=>act("/api/shop/buy",{item_code:codes[idx]});
  }
  else if(b.closest("#league .listrow")&&b.dataset.league){
    const rows=[...document.querySelectorAll("#league .listrow")],idx=rows.indexOf(b.closest(".listrow"));
    const opponents=[["league_wolf",1100],["league_blade",1250],["league_mage",1450]];
    const o=opponents[idx];if(o)task=()=>act("/api/battle",{battle_type:"league",opponent_code:o[0]});
  }
  if(!task)return;
  stop(e);
  try{await task();}catch(err){showError(err);}
},true);
ensureSession().catch(()=>{});
})();