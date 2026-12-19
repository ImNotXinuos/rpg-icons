(() => {
  const $ = id => document.getElementById(id);
  const STORE = "titans-rpg-v2";
  const defaults = {silver:1250,gold:25,energy:12,xp:340,level:7,power:1240,wins:0,materials:{ore:3,crystal:1,herb:2,bone:4},inventory:[],equipped:{weapon:"Стальной клинок",helmet:"Шлем дозорного"},quests:{arena:0,mine:0,hunt:0},dailyClaimed:"",lastEnergy:Date.now(),mineReady:0,chapter:1};
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(STORE) || "{}") || {}; } catch {}
  Object.assign(state, Object.fromEntries(["silver","gold","energy","xp","level","power","wins"].filter(k => Number.isFinite(saved[k])).map(k => [k,saved[k]])));
  const data = {...defaults,...saved,materials:{...defaults.materials,...saved.materials},inventory:Array.isArray(saved.inventory)?saved.inventory:[],equipped:{...defaults.equipped,...saved.equipped},quests:{...defaults.quests,...saved.quests}};
  Object.assign(state,data);
  const originalSync = sync;
  window.saveGame = () => { try { localStorage.setItem(STORE,JSON.stringify(state)); } catch {} };
  window.sync = function(){ originalSync(); saveGame(); };
  function addMenu(id,label,sub,icon){const menu=document.querySelector(".sidebar .menu");if(!menu || menu.querySelector('[data-go="'+id+'"]'))return;const b=document.createElement("button");b.dataset.go=id;b.innerHTML='<span class="mi">'+icon+'</span>'+label+' <span class="sub">'+sub+'</span>';menu.append(b);b.addEventListener("click",()=>go(id));}
  function addScreen(id,title,html){if($(id))return;const s=document.createElement("section");s.id=id;s.className="screen hidden";s.innerHTML='<div class="screen-title">'+title+'</div>'+html+'<button class="btn" data-go="home">← На главную</button>';document.querySelector("main").append(s);s.querySelectorAll("[data-go]").forEach(b=>b.addEventListener("click",()=>go(b.dataset.go)));}
  addMenu("inventory","Инвентарь","предметы и материалы","<img src='/icons/ui%20icons/icon_bag.png' alt=''>");
  addMenu("tasks","Задания","ежедневные поручения","<img src='/icons/ui%20icons/icon_tasks.png' alt=''>");
  addMenu("daily","Ежедневная награда","получи серебро и энергию","🎁");
  addScreen("inventory","Инвентарь",'<div class="card"><h3>Экипировка</h3><div id="gear-list"></div></div><div class="card"><h3>Материалы</h3><div id="mat-list" class="statgrid"></div></div><div class="card"><h3>Предметы</h3><div id="bag-list"></div></div>');
  addScreen("tasks","Задания",'<div class="card"><h3>Ежедневные поручения</h3><div id="quest-list"></div></div><div class="card"><h3>Прогресс героя</h3><p class="muted">Победы на арене, добыча и походы учитываются в заданиях автоматически.</p><div id="progress-summary"></div></div>');
  addScreen("daily","Ежедневная награда",'<div class="card"><div class="banner"><div class="heroart">🎁</div><div class="bannertext">Награда за верность землям титанов</div></div><p>Раз в день забирай серебро, опыт и немного энергии.</p><div class="statgrid"><div class="stat">🪙 Серебро <b>500</b></div><div class="stat">⭐ Опыт <b>150</b></div><div class="stat">⚡ Энергия <b>+3</b></div><div class="stat">💎 Кристаллы <b>+1</b></div></div><div class="row between" style="margin-top:12px"><span id="daily-status" class="muted"></span><button class="btn primary" id="claim-daily">Получить награду</button></div></div>');
  const oldGo=go;window.go=function(id){oldGo(id);if(id==="inventory")renderInventory();if(id==="tasks")renderTasks();if(id==="daily")renderDaily();};
  function renderInventory(){
    $("gear-list").innerHTML=Object.entries(state.equipped).map(([slot,name])=>'<div class="listrow"><div class="itemicon">⚔️</div><div class="grow"><b>'+name+'</b><div class="muted">'+slot+'</div></div><span class="green">Надето</span></div>').join("")||'<p class="muted">Экипировка пока не собрана.</p>';
    $("mat-list").innerHTML=[["ore","Железная руда",""],["crystal","Кристалл","ui icons/icon_mana"],["herb","Травы","ui icons/icon_chamomile"],["bone","Костные осколки",""]].map(([k,n,img])=>'<div class="stat"><div class="row">'+(img?'<img width="28" height="28" src="/icons/'+img+'.png" alt="">':'')+'<b>'+n+'</b></div><strong>'+state.materials[k]+'</strong></div>').join("");
    $("bag-list").innerHTML=state.inventory.length?state.inventory.map(x=>'<div class="listrow">🎒 <b>'+x+'</b><span class="sub">в сумке</span></div>').join(""):'<p class="muted">Сумка пуста. Предметы можно получать в походах и событиях.</p>';
  }
  const questDefs=[["arena","Победы на арене",3,"120 серебра"],["mine","Добыть материалы",2,"2 железные руды"],["hunt","Победить монстров",2,"100 серебра"]];
  function renderTasks(){$("quest-list").innerHTML=questDefs.map(([k,n,target,reward])=>'<div class="listrow"><div class="grow"><b>'+n+'</b><div class="progress"><span style="width:'+Math.min(100,state.quests[k]/target*100)+'%"></span></div><small class="muted">'+state.quests[k]+'/'+target+' · Награда: '+reward+'</small></div><button class="btn" data-quest="'+k+'" '+(state.quests[k]<target?'disabled':'')+'>Забрать</button></div>').join("");$("quest-list").querySelectorAll("[data-quest]").forEach(b=>b.onclick=()=>{const k=b.dataset.quest;if(state.quests[k]<({arena:3,mine:2,hunt:2}[k]))return;if(k==="arena")state.silver+=120;if(k==="mine")state.materials.ore+=2;if(k==="hunt")state.silver+=100;state.quests[k]=0;sync();renderTasks();});$("progress-summary").textContent='Побед: '+state.wins+' · Уровень: '+state.level+' · Мощь: '+state.power;}
  function renderDaily(){const today=new Date().toISOString().slice(0,10),claimed=state.dailyClaimed===today;$("daily-status").textContent=claimed?"Сегодняшняя награда уже получена.":"Награда доступна."; $("claim-daily").disabled=claimed;$("claim-daily").textContent=claimed?"Получено":"Забрать награду";}
  $("claim-daily").onclick=()=>{const today=new Date().toISOString().slice(0,10);if(state.dailyClaimed===today)return;state.dailyClaimed=today;state.silver+=500;state.xp+=150;state.energy=Math.min(12,state.energy+3);state.materials.crystal++;if(state.xp>=1000){state.xp-=1000;state.level++;state.power+=35;}sync();renderDaily();};
  document.addEventListener("click",e=>{const b=e.target.closest("[data-quest]");if(b){}});
  const oldAttack=$("attack").onclick;
  $("attack").addEventListener("click",()=>{state.quests.arena=Math.min(3,state.quests.arena+1);saveGame();});
  $("mine").addEventListener("click",()=>{state.quests.mine=Math.min(2,state.quests.mine+1);state.materials.ore++;saveGame();});
  $("hunt").addEventListener("click",()=>{state.quests.hunt=Math.min(2,state.quests.hunt+1);state.materials.bone++;saveGame();});
  const oldMine=$("mine").onclick;
  const oldHunt=$("hunt").onclick;
  const shopCard=document.querySelector("#shop .card");
  if(shopCard){const rows=shopCard.querySelectorAll(".listrow");const offers=[{name:"Шлем дозорного",cost:450,power:8,img:"EnclosedHelmet",slot:"helmet"},{name:"Клинок наёмника",cost:620,power:12,img:"Broadsword",slot:"weapon"},{name:"Щит бастиона",cost:540,power:10,img:"RoundShield",slot:"shield"}];rows.forEach((row,i)=>{const offer=offers[i];if(!offer)return;const price=row.querySelector(".gold");const btn=document.createElement("button");btn.className="btn";btn.textContent="Купить";btn.onclick=()=>{if(state.silver<offer.cost){alert("Недостаточно серебра");return;}state.silver-=offer.cost;state.inventory.push(offer.name);state.power+=offer.power;state.equipped[offer.slot]=offer.name;sync();alert(offer.name+" куплен и экипирован.");};price.replaceWith(btn);});}
  const tickEnergy=()=>{const now=Date.now();if(state.energy>=12){state.energy=12;state.lastEnergy=now;return;}const elapsed=Math.floor((now-(state.lastEnergy||now))/300000);if(elapsed>0){state.energy=Math.min(12,state.energy+elapsed);state.lastEnergy=(state.lastEnergy||now)+elapsed*300000;sync();}};
  tickEnergy();setInterval(tickEnergy,30000);
  const caveOriginal=$("mine").onclick;
  $("mine").addEventListener("click",()=>{state.materials.herb++;state.materials.bone++;saveGame();});

  const assetRoot="/icons/";
  const setIcon=(node,path)=>{if(!node)return;const map={"equipment/Broadsword":"swords/icon_ironblade","equipment/RoundShield":"ui icons/icon_equipment","system/QuestLog":"ui icons/icon_tasks","system/Codex":"ui icons/icon_bookofknowledge","system/Loot":"ui icons/icon_bag","system/Inspect":"ui icons/icon_trophies","item,res/HealthPotion":"","item,res/BurningOilFlask":"buffs/icon_fireball"};const p=Object.prototype.hasOwnProperty.call(map,path)?map[path]:path;if(!p){node.innerHTML="";return;}node.innerHTML='<img loading="lazy" src="'+assetRoot+encodeURI(p)+'.png" alt="">';};
  const labRows=document.querySelectorAll("#lab .listrow");
  setIcon(labRows[0]?.querySelector(".itemicon"),"item,res/HealthPotion");
  setIcon(labRows[1]?.querySelector(".itemicon"),"item,res/BurningOilFlask");
  labRows.forEach((row,i)=>{const b=row.querySelector("button");if(!b)return;b.textContent="Использовать";b.onclick=()=>{const cost= i===0?80:120;if(state.silver<cost){alert("Не хватает серебра на эликсир.");return;}state.silver-=cost;if(i===0){state.inventory.push("Эликсир жизни");alert("Эликсир жизни использован. Запас здоровья восстановлен.");}else{state.power+=8;state.inventory.push("Эликсир силы");alert("Сила героя увеличена на 8.");}sync();};});
  const shopIcons=document.querySelectorAll("#shop .itemicon");
  setIcon(shopIcons[1],"equipment/Broadsword");setIcon(shopIcons[2],"equipment/RoundShield");
  const sageRows=document.querySelectorAll("#sage .menu button");
  ["system/QuestLog","system/Codex","system/Loot","system/Inspect"].forEach((p,i)=>{const m=sageRows[i]?.querySelector(".mi");if(m)setIcon(m,p);});
  document.querySelectorAll("#forge .tabs button,#shop .tabs button").forEach(btn=>btn.addEventListener("click",()=>{btn.parentElement.querySelectorAll("button").forEach(x=>x.classList.remove("active"));btn.classList.add("active");}));
  document.querySelectorAll("#league .listrow button").forEach((btn,i)=>btn.addEventListener("click",()=>{if(state.energy<1){alert("Недостаточно энергии.");return;}state.energy--;state.silver+=60+i*20;state.xp+=50;state.wins++;state.quests.arena=Math.min(3,state.quests.arena+1);sync();btn.textContent="Победа";btn.disabled=true;}));
  const clanButtons=document.querySelectorAll("#clan .card button");
  clanButtons.forEach((btn,i)=>btn.addEventListener("click",()=>alert(i===0?"Список кланов будет доступен после подключения серверной части.":"Создание клана появится в следующем этапе развития проекта.")));
  const eventRows=document.querySelectorAll("#events .listrow");
  eventRows.forEach((row,i)=>{row.tabIndex=0;row.style.cursor="pointer";row.title="Нажми, чтобы посмотреть событие";row.addEventListener("click",()=>{const messages=["Событие «Долина бессмертных»: командный бой с монстрами. Подготовка к запуску.","Рейд на Короля бессмертных: общий урон игроков и награды за вклад.","Клановый турнир: сражения между кланами.","Древние алтари: временные точки контроля и награды."];alert(messages[i]);});});

  const baseFooter=document.querySelector(".bottom");if(baseFooter)baseFooter.textContent="Хроники титанов · сохранение прогресса на этом устройстве";
  const oldSyncRef=sync;sync();renderInventory();
})();