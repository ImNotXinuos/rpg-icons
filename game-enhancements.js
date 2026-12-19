(() => {
"use strict";
const $=id=>document.getElementById(id),fmt=n=>Number(n||0).toLocaleString("ru-RU"),today=()=>new Date().toISOString().slice(0,10);
const asset="/icons/",assetMap={"equipment/EnclosedHelmet":"armor/cell_r6_c6","equipment/Broadsword":"swords/icon_ironblade","equipment/RoundShield":"ui icons/icon_equipment","equipment/HeavyBoots":"armor/cell_r7_c3","equipment/BoneScaleGauntlets":"armor/cell_r9_c3","equipment/SealedAmulet":"amulets/cell_r14_c3","equipment/GemstoneRing":"amulets/cell_r14_c4","item,res/IronOre":"","item,res/BloodCrystal":"ui icons/icon_mana","item,res/AntidoteHerbs":"ui icons/icon_chamomile","item,res/BoneShards":""},assetUrl=p=>Object.prototype.hasOwnProperty.call(assetMap,p)?(assetMap[p]?asset+encodeURI(assetMap[p])+".png":""):asset+encodeURI(p)+".png";
const base={silver:1250,gold:25,energy:12,xp:340,level:7,power:1240,wins:0,materials:{ore:3,crystal:1,herb:2,bone:4},inventory:[],equipped:{weapon:"Стальной клинок",helmet:"Шлем дозорного",shield:"",boots:"",gloves:"",amulet:"",ring:""},quests:{arena:0,mine:0,hunt:0},claimed:{},lastEnergy:Date.now(),mineReady:0,chapter:1,upgrades:0,settings:{motion:true,sound:false}};
let raw={};try{raw=JSON.parse(localStorage.getItem("titans-rpg-v2")||"{}")||{};}catch{raw={};}
const s={...base,...state,...raw,materials:{...base.materials,...state.materials,...raw.materials},inventory:Array.isArray(raw.inventory)?raw.inventory:[],equipped:{...base.equipped,...state.equipped,...raw.equipped},quests:{...base.quests,...state.quests,...raw.quests},claimed:raw.claimed||{},settings:{...base.settings,...raw.settings}};
function save(){Object.assign(state,s);try{localStorage.setItem("titans-rpg-v2",JSON.stringify(s));}catch{};sync();}
function msg(id,t){const n=$(id);if(n)n.textContent=t;}
const style=document.createElement("style");style.textContent=".itemline{display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid #34363b}.itemline img{width:38px;height:38px;object-fit:contain;background:#111;border:1px solid #4b4d52;padding:3px}.itemline .meta{flex:1;min-width:0}.itemline small{display:block;color:#9da1a7}.pill{display:inline-block;padding:2px 7px;border:1px solid #60533a;color:#e5c779;font-size:10px}.battle-feed{max-height:160px;overflow:auto}";document.head.append(style);
function menu(id,title,desc,ico){const m=document.querySelector(".sidebar .menu");if(m.querySelector('[data-go="'+id+'"]'))return;const b=document.createElement("button");b.dataset.go=id;const icon=id==="achievements"?"ui%20icons/icon_trophies.png":id==="tasks"?"ui%20icons/icon_tasks.png":id==="inventory"?"ui%20icons/icon_bag.png":id==="settings"?"ui%20icons/icon_settings.png":"ui%20icons/icon_forest.png";b.innerHTML='<span class="mi"><img loading="lazy" src="/icons/'+icon+'" alt=""></span>'+title+' <span class="sub">'+desc+'</span>';m.append(b);}
function section(id,title,body){if($(id))return;const e=document.createElement("section");e.id=id;e.className="screen hidden";e.innerHTML='<div class="screen-title">'+title+'</div>'+body+'<button class="btn" data-go="home">← На главную</button>';document.querySelector("main").append(e);e.querySelectorAll("[data-go]").forEach(b=>b.onclick=()=>go(b.dataset.go));}
menu("achievements","Достижения","награды и этапы","system/GainExperience");menu("settings","Настройки","игровые параметры","system/Settings");
section("achievements","Достижения",'<div class="card"><h3>Путь героя</h3><div id="ach-list"></div></div>');
section("settings","Настройки",'<div class="card"><h3>Параметры игры</h3><div class="listrow"><div class="grow"><b>Плавные переходы</b><small class="muted">Отключи эффекты на слабом устройстве</small></div><input id="motion-setting" type="checkbox" checked></div><div class="listrow"><div class="grow"><b>Звуковые эффекты</b></div><input id="sound-setting" type="checkbox"></div><button class="btn primary" id="reset-local">Сбросить локальный прогресс</button><p class="note">Сохранение действует только в этом браузере.</p></div>');
function renderHeroSetShop(){
 const root=$("hero-set-shop");if(!root)return;
 const pieces=[
  ["voidwalker_hood","Капюшон Пустоты",0,34],
  ["voidwalker_mantie","Мантия Пустоты",0,48],
  ["voidwalker_leggings","Поножи Пустоты",0,38],
  ["voidwalker_boots","Сапоги Пустоты",0,28]
 ];
 root.innerHTML=pieces.map(([code,name,price,power])=>{
  const owned=s.inventory.some(item=>item&&item.code===code);
  return '<div class="listrow"><div class="grow"><b>'+name+'</b><small class="muted">+'+power+' к мощи · бесплатно</small></div><button class="btn primary" data-buy="'+code+'" '+(owned?'disabled':'')+'>'+(owned?'Уже получено':'Получить')+'</button></div>';
 }).join("");
}
function refresh(){save();renderInventory();renderTasks();renderAchievements();renderPaperdoll();renderHeroSetShop();const h=document.querySelector("#hero .card .gold");if(h)h.textContent="Воитель · "+s.level+" уровень";}
function renderInventory(){if(!$("gear-list"))return;const slots={weapon:"Оружие",helmet:"Шлем",armor:"Мантия / броня",legs:"Поножи",shield:"Щит",boots:"Обувь",gloves:"Перчатки",amulet:"Амулет",ring:"Кольцо"};$("gear-list").innerHTML=Object.entries(slots).map(([k,n])=>'<div class="itemline"><div class="meta"><b>'+n+'</b><small>'+(s.equipped[k]||"Пусто")+'</small></div><span class="pill">'+(s.equipped[k]?"Надето":"Пусто")+'</span></div>').join("");$("mat-list").innerHTML=Object.entries({ore:["Железная руда",""],crystal:["Кристалл крови","ui icons/icon_mana"],herb:["Лечебные травы","ui icons/icon_chamomile"],bone:["Костные осколки",""]}).map(([k,v])=>'<div class="stat"><div class="row">'+(v[1]?'<img width="28" height="28" src="'+assetUrl(v[1])+'">':'')+'<b>'+v[0]+'</b></div><strong>'+s.materials[k]+'</strong></div>').join("");const bagHtml=s.inventory.length?s.inventory.map((it,i)=>'<div class="itemline"><img src="'+assetUrl(it.icon||"swords/icon_ironblade")+'"><div class="meta"><b>'+it.name+'</b><small>'+it.desc+'</small></div><button class="btn" data-equip="'+i+'">Надеть</button></div>').join(""):'<p class="muted">Сумка пуста.</p>';if($("bag-list"))$("bag-list").innerHTML=bagHtml;if($("hero-bag-list"))$("hero-bag-list").innerHTML=bagHtml;}
const defs=[["arena","Выиграть на арене",3,"120 серебра"],["mine","Добыть ресурсы",2,"2 железные руды"],["hunt","Победить монстров",2,"100 серебра"]];
function renderTasks(){if(!$("quest-list"))return;$("quest-list").innerHTML=defs.map(([k,n,t,r])=>'<div class="listrow"><div class="grow"><b>'+n+'</b><div class="progress"><span style="width:'+Math.min(100,s.quests[k]/t*100)+'%"></span></div><small class="muted">'+s.quests[k]+'/'+t+' · '+r+'</small></div><button class="btn" data-reward="'+k+'" '+(s.quests[k]<t?"disabled":"")+'>'+(s.claimed[k+"-quest"]===today()?"Получено":"Забрать")+'</button></div>').join("");}
function renderAchievements(){if(!$("ach-list"))return;const arr=[["Первые шаги",s.wins,1],["Гладиатор",s.wins,10],["Собиратель",Object.values(s.materials).reduce((a,b)=>a+b,0),20],["Кузнец",s.upgrades,5],["Путь титана",s.level,10]];$("ach-list").innerHTML=arr.map(([n,v,t])=>'<div class="listrow"><div class="grow"><b>'+n+'</b><div class="progress"><span style="width:'+Math.min(100,v/t*100)+'%"></span></div></div><span>'+Math.min(v,t)+'/'+t+'</span></div>').join("");}
function lvl(){while(s.xp>=1000){s.xp-=1000;s.level++;s.power+=35;msg("battlelog","Новый уровень "+s.level+"! Мощь +35.");}}
function xp(n){s.xp+=n;lvl();}
function energy(n){if(s.energy<n){alert("Недостаточно энергии. Восстановление — 1 единица за 5 минут.");return false;}s.energy-=n;return true;}
function progress(k){s.quests[k]=Math.min(k==="arena"||k==="hunt"?3:2,s.quests[k]+1);}
function battle(enemy,power,kind){if(!energy(1))return;const win=s.power>=power||Math.random()<Math.min(.9,.35+s.power/(power*2.5));if(win){s.wins++;s.silver+=kind==="league"?70:90;xp(kind==="hunt"?80:120);progress(kind==="hunt"?"hunt":"arena");if(kind==="hunt"){s.materials.bone++;s.chapter=Math.max(2,s.chapter);}msg(kind==="hunt"?"huntlog":"battlelog","Победа над "+enemy+"! Награда: "+(kind==="league"?70:90)+" серебра и опыт.");}else{xp(25);msg(kind==="hunt"?"huntlog":"battlelog",enemy+" оказался сильнее. +25 опыта.");}refresh();}
document.addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;
if(["attack","hunt","mine","upgrade","upgrade2","claim-daily"].includes(b.id)||b.dataset.reward!==undefined||b.dataset.equip!==undefined){e.preventDefault();e.stopImmediatePropagation();}
if(b.id==="attack"){battle("Тёмный странник",1180,"arena");return;}
if(b.id==="hunt"){battle("Чудовище древних земель",1320,"hunt");return;}
if(b.id==="mine"){if(b.disabled)return;b.disabled=true;msg("caveStatus","Идёт добыча — 8 секунд");let t=8;const timer=setInterval(()=>{t--;msg("caveStatus","Добыча завершится через "+t+" сек.");if(t<=0){clearInterval(timer);b.disabled=false;const r=Math.random();if(r<.4){s.materials.ore++;msg("mineLog","Найдена железная руда!");}else if(r<.65){s.materials.crystal++;msg("mineLog","Найден кристалл крови!");}else if(r<.85){s.materials.herb++;msg("mineLog","Собраны лечебные травы!");}else{s.materials.bone++;msg("mineLog","Найдены костные осколки!");}s.silver+=20;progress("mine");msg("caveStatus","Можно добывать снова");refresh();}},1000);return;}
if(b.id==="upgrade"||b.id==="upgrade2"){const cost=b.id==="upgrade"?120:90;if(s.silver<cost||s.materials.ore<1){alert(s.silver<cost?"Недостаточно серебра.":"Нужна железная руда из пещеры.");return;}s.silver-=cost;s.materials.ore--;s.power+=12;s.upgrades++;msg("battlelog","Экипировка улучшена: мощь +12.");refresh();return;}
if(b.dataset.reward){const k=b.dataset.reward,t=k==="arena"||k==="hunt"?3:2;if(s.quests[k]<t||s.claimed[k+"-quest"]===today())return;s.claimed[k+"-quest"]=today();s.quests[k]=0;if(k==="arena")s.silver+=120;if(k==="mine")s.materials.ore+=2;if(k==="hunt")s.silver+=100;refresh();return;}
if(b.dataset.equip!==undefined){const i=Number(b.dataset.equip),it=s.inventory[i];if(!it)return;if(it.id&&window.titansOnline){window.titansOnline.act("/api/inventory/equip",{inventory_id:it.id}).catch(err=>alert(err.message||"Не удалось надеть предмет"));return;}s.equipped[it.slot||"weapon"]=it.name;s.inventory.splice(i,1);refresh();return;}
if(b.id==="claim-daily"){if(s.claimed.daily===today())return;s.claimed.daily=today();s.silver+=500;xp(150);s.energy=Math.min(12,s.energy+3);s.materials.crystal++;refresh();msg("daily-status","Награда получена!");b.disabled=true;b.textContent="Получено";return;}
if(b.id==="reset-local"){if(confirm("Сбросить весь прогресс на этом устройстве?")){localStorage.removeItem("titans-rpg-v2");location.reload();}return;}
},true);
function shop(){document.querySelectorAll("#shop .listrow").forEach((row,i)=>{if(row.dataset.newshop)return;row.dataset.newshop="1";const a=[["Шлем дозорного","helmet",450,18,"armor/cell_r6_c6"],["Клинок наёмника","weapon",620,24,"swords/icon_cooperblade"],["Щит бастиона","shield",540,20,"ui icons/icon_equipment"]][i];if(!a)return;row.querySelector(".gold")?.remove();const b=document.createElement("button");b.className="btn";b.textContent="Купить";b.onclick=()=>{if(s.silver<a[2]){alert("Недостаточно серебра.");return;}s.silver-=a[2];s.inventory.push({name:a[0],slot:a[1],desc:"+"+a[3]+" к мощи",icon:a[4]});s.power+=a[3];refresh();alert(a[0]+" добавлен в инвентарь.");};row.append(b);});}
function league(){document.querySelectorAll("#league .listrow").forEach((r,i)=>{const b=r.querySelector("button");if(!b||b.dataset.league)return;b.dataset.league="1";b.onclick=()=>{if(b.disabled)return;battle(["Стальной волк","Ночной клинок","Пепельный маг"][i],[1100,1250,1450][i],"league");b.textContent="Завершено";b.disabled=true;};});}
document.querySelectorAll("#forge .tabs button,#shop .tabs button").forEach((b,i)=>b.addEventListener("click",()=>{b.parentElement.querySelectorAll("button").forEach(x=>x.classList.remove("active"));b.classList.add("active");let p=b.parentElement.nextElementSibling;if(!p||!p.classList.contains("tabdesc")){p=document.createElement("p");p.className="note tabdesc";b.parentElement.after(p);}p.textContent=b.closest("#forge")?["Руны усиливают отдельные параметры экипировки.","Заточка повышает мощь предмета за серебро и руду.","Бонусы дают постоянные характеристики.","Амулеты открывают дополнительные свойства.","Звёзды усиливают редкое снаряжение.","Кольца дают дополнительные параметры."][i]:"Выбрана категория: "+["Обычные","Редкие","Эпические","Легендарные"][i]+". Ассортимент пополняется.";}));
$("motion-setting").checked=s.settings.motion;$("sound-setting").checked=s.settings.sound;
$("motion-setting").onchange=e=>{s.settings.motion=e.target.checked;document.documentElement.style.scrollBehavior=e.target.checked?"smooth":"auto";save();};
$("sound-setting").onchange=e=>{s.settings.sound=e.target.checked;save();};
const oldGo=go;window.go=function(id){oldGo(id);if(id==="inventory")renderInventory();if(id==="tasks")renderTasks();if(id==="achievements")renderAchievements();if(id==="shop")shop();if(id==="league")league();if(id==="daily"){const c=s.claimed.daily===today();msg("daily-status",c?"Сегодняшняя награда уже получена.":"Награда доступна.");$("claim-daily").disabled=c;$("claim-daily").textContent=c?"Получено":"Забрать награду";}if(id==="hero")renderPaperdoll();};
function energyTick(){const now=Date.now();if(s.energy>=12){s.energy=12;s.lastEnergy=now;return;}const add=Math.floor((now-s.lastEnergy)/300000);if(add>0){s.energy=Math.min(12,s.energy+add);s.lastEnergy+=add*300000;save();}}
const paperSlots=[["helmet","Шлем","armor/cell_r6_c6"],["armor","Мантия / броня","armor/cell_r9_c3"],["legs","Поножи","armor/cell_r7_c3"],["weapon","Оружие","swords/icon_ironblade"],["shield","Щит","ui icons/icon_equipment"],["boots","Обувь","armor/cell_r7_c3"],["gloves","Перчатки","armor/cell_r9_c3"],["amulet","Амулет","amulets/cell_r14_c3"],["ring","Кольцо","amulets/cell_r14_c4"]];
const paperLayerMap={
  // PNGs are full square transparent cutouts. Geometry is relative to the 210x280 hero canvas.
  voidwalker_hood:{slot:"helmet",src:"assets/equipment-layers/voidwalker_hood.png",z:40,rect:[25,0,50,43]},
  voidwalker_mantie:{slot:"armor",src:"assets/equipment-layers/voidwalker_mantle.png",z:30,rect:[0,17,100,56]},
  voidwalker_mantle:{slot:"armor",src:"assets/equipment-layers/voidwalker_mantle.png",z:30,rect:[0,17,100,56]},
  voidwalker_leggings:{slot:"legs",src:"assets/equipment-layers/voidwalker_leggings.png",z:20,rect:[12,48,76,39]},
  // The leggings artwork already includes the matching boots; do not stack a second boot layer.
};
function paperName(value){return typeof value==="string"?value:(value?.name||"");}
function paperItem(slot,name){const inv=Array.isArray(s.inventory)?s.inventory:[];return inv.find(x=>x&&x.slot===slot&&x.equipped===true)||inv.find(x=>x&&x.slot===slot&&paperName(x)===name)||inv.find(x=>x&&paperName(x)===name)||null;}
function paperLayerFor(item){
 if(!item)return null;
 const code=String(item.code||"").toLowerCase();
 return paperLayerMap[code]||null;
}
function renderPaperdoll(){
 const slots=$("paperdoll-slots"),equipped=$("paperdoll-equipped"),character=$("paperdoll-base");
 // Keep the character sprite independent from the optional equipment list containers.
 const iconFor=(slot,item,fallback)=>{const p=item?.icon||fallback;return p?(p.startsWith("/")||p.startsWith("./")?p:asset+encodeURI(p)+(p.endsWith(".png")?"":".png")):"";};
 const inventory=Array.isArray(s.inventory)?s.inventory:[];
 const equippedMap=s.equipped&&typeof s.equipped==="object"?s.equipped:{};
 const norm=v=>String(v??"").trim().toLowerCase();
 // The server exposes both inventory[].equipped and an equipped slot->item-name map.
 // Use either source so the paper-doll does not disappear when one is stale/missing.
 const equippedItems=inventory.filter(item=>{
   if(!item)return false;
   if(item.equipped===true)return true;
   const worn=equippedMap[item.slot];
   return !!worn && [item.name,item.code,String(item.id??"")].some(v=>norm(v)===norm(worn));
 });
 const activeLayers=equippedItems.map(item=>({item,layer:paperLayerFor(item)})).filter(x=>x.layer);
 if(character){
   const voidwalker=equippedItems.some(item=>String(item.code||"").startsWith("voidwalker_"));
   character.classList.toggle("is-voidwalker",voidwalker);
   // Use a real image element instead of CSS background sprites: this makes missing
   // character artwork detectable and avoids background-position/cache rendering issues.
   let baseImage=character.querySelector(".paperdoll-base-image");
   if(!baseImage){
     baseImage=document.createElement("img");
     baseImage.className="paperdoll-base-image";
     baseImage.alt="";
     baseImage.draggable=false;
     baseImage.width=420;
     baseImage.height=280;
     baseImage.style.cssText="position:absolute!important;display:block!important;visibility:visible!important;opacity:1!important;left:0!important;top:0!important;width:200%!important;height:100%!important;max-width:none!important;object-fit:fill!important;z-index:0!important;pointer-events:none!important;user-select:none!important";
     baseImage.addEventListener("load",()=>{character.dataset.baseImageLoaded="1";character.dataset.baseImageError="";},{once:true});
     baseImage.addEventListener("error",()=>{
       character.dataset.baseImageError="1";
       console.error("Не загрузился спрайт персонажа: /assets/characters/hero_states.webp — включён встроенный резервный персонаж");
       const armorSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="384" height="256" viewBox="0 0 384 256">
       <defs>
        <linearGradient id="steel" x2="1" y2="1"><stop stop-color="#e0d4b8"/><stop offset=".45" stop-color="#766f68"/><stop offset="1" stop-color="#25272d"/></linearGradient>
        <linearGradient id="cloth" x2="0" y2="1"><stop stop-color="#604b7b"/><stop offset="1" stop-color="#211a30"/></linearGradient>
        <linearGradient id="gold" x2="0" y2="1"><stop stop-color="#f4d98d"/><stop offset="1" stop-color="#805c2b"/></linearGradient>
       </defs>
       <g stroke="#17171b" stroke-width="5" stroke-linejoin="round" stroke-linecap="round">
        <g transform="translate(0 0)">
         <path fill="#29232d" d="M75 92 57 126 67 179 82 188 110 188 125 179 135 126 117 92Z"/>
         <path fill="url(#steel)" d="m75 83 21-12 21 12 12 34-15 28H78l-15-28Z"/>
         <path fill="url(#gold)" d="m96 75 7 28-7 14-7-14Z"/>
         <path fill="url(#steel)" d="m72 89-22 8-14 32 18 13 24-28Zm48 0 22 8 14 32-18 13-24-28Z"/>
         <path fill="#34313a" d="m82 137 14 9 14-9 10 39-10 34H82l-10-34Z"/>
         <path fill="url(#steel)" d="m82 139 14 8 14-8 7 34-21 13-21-13Z"/>
         <path fill="url(#cloth)" d="m78 180 18 8 18-8 9 50-27 13-27-13Z"/>
         <path fill="url(#steel)" d="m70 220 20 5-2 23H63Zm32 5 20-5 7 28h-25Z"/>
         <path fill="url(#steel)" d="m77 39 7-20 12-9 12 9 7 20-7 32H84Z"/>
         <path fill="#c6b99f" d="m82 42 14-8 14 8-4 22-10 9-10-9Z"/>
         <path fill="url(#steel)" d="m75 42 21-31 21 31-8-4-13 8-13-8Z"/>
         <path fill="url(#gold)" d="m96 12 0-9 5 11Z"/>
         <path fill="#3c3545" d="m84 54 12 4 12-4-4 12-8 7-8-7Z"/>
         <path fill="url(#steel)" d="m55 126-9 38 9 9 13-8-3-31Zm82 0 9 38-9 9-13-8 3-31Z"/>
         <path fill="url(#steel)" d="m42 165-4 29 13 7 9-29Zm108 0 4 29-13 7-9-29Z"/>
         <path fill="url(#gold)" d="M86 147h20v7H86Z"/>
        </g>
        <g transform="translate(192 0)">
         <path fill="#171522" d="M75 92 57 126 67 179 82 188 110 188 125 179 135 126 117 92Z"/>
         <path fill="url(#cloth)" d="m75 83 21-12 21 12 12 34-15 28H78l-15-28Z"/>
         <path fill="url(#gold)" d="m96 75 7 28-7 14-7-14Z"/>
         <path fill="#342b48" d="m72 89-22 8-14 32 18 13 24-28Zm48 0 22 8 14 32-18 13-24-28Z"/>
         <path fill="#29243a" d="m82 137 14 9 14-9 10 39-10 34H82l-10-34Z"/>
         <path fill="url(#steel)" d="m82 139 14 8 14-8 7 34-21 13-21-13Z"/>
         <path fill="#211a30" d="m78 180 18 8 18-8 9 50-27 13-27-13Z"/>
         <path fill="url(#steel)" d="m70 220 20 5-2 23H63Zm32 5 20-5 7 28h-25Z"/>
         <path fill="#2b253a" d="m77 39 7-20 12-9 12 9 7 20-7 32H84Z"/>
         <path fill="#c6b99f" d="m82 42 14-8 14 8-4 22-10 9-10-9Z"/>
         <path fill="url(#steel)" d="m75 42 21-31 21 31-8-4-13 8-13-8Z"/>
         <path fill="url(#gold)" d="m96 12 0-9 5 11Z"/>
         <path fill="#211a30" d="m84 54 12 4 12-4-4 12-8 7-8-7Z"/>
         <path fill="url(#steel)" d="m55 126-9 38 9 9 13-8-3-31Zm82 0 9 38-9 9-13-8 3-31Z"/>
         <path fill="url(#steel)" d="m42 165-4 29 13 7 9-29Zm108 0 4 29-13 7-9-29Z"/>
         <path fill="url(#gold)" d="M86 147h20v7H86Z"/>
        </g>
       </g></svg>`;
       baseImage.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(armorSvg);
     },{once:true});
     baseImage.src="/assets/characters/hero_states.webp?v=20261219-8";
     character.prepend(baseImage);
   }
   character.querySelectorAll(".paperdoll-layer").forEach(node=>node.remove());
   activeLayers.sort((a,b)=>a.layer.z-b.layer.z).forEach(({item,layer})=>{
     const img=document.createElement("img");
     img.className="paperdoll-layer";
     img.alt="";
     img.draggable=false;
     img.dataset.itemCode=item.code;
     img.style.zIndex=String(layer.z);
     const [left,top,width,height]=layer.rect||[0,0,100,100];
     img.style.inset="auto";
     img.style.left=left+"%";img.style.top=top+"%";
     img.style.width=width+"%";img.style.height=height+"%";
     img.style.objectFit="fill";
     img.src="/"+layer.src;
     img.addEventListener("load",()=>{
       // The source PNGs are 512x512 transparent canvases with the garment occupying
       // only part of the image. Crop to the real alpha bounds before fitting it
       // to the body-zone rectangle; otherwise the transparent margins shrink it.
       try{
         const w=img.naturalWidth,h=img.naturalHeight;
         const probe=document.createElement("canvas");
         probe.width=w;probe.height=h;
         const ctx=probe.getContext("2d",{willReadFrequently:true});
         ctx.drawImage(img,0,0);
         const pixels=ctx.getImageData(0,0,w,h).data;
         let minX=w,minY=h,maxX=-1,maxY=-1;
         for(let y=0;y<h;y++)for(let x=0;x<w;x++){
           if(pixels[(y*w+x)*4+3]>12){if(x<minX)minX=x;if(y<minY)minY=y;if(x>maxX)maxX=x;if(y>maxY)maxY=y;}
         }
         if(maxX>=minX&&maxY>=minY){
           const cropped=document.createElement("canvas");
           cropped.width=w;cropped.height=h;
           cropped.getContext("2d").drawImage(img,minX,minY,maxX-minX+1,maxY-minY+1,0,0,w,h);
           cropped.className="paperdoll-layer";
           cropped.dataset.itemCode=item.code;
           cropped.alt="";
           cropped.draggable=false;
           cropped.style.position="absolute";
           cropped.style.inset="auto";
           cropped.style.left=left+"%";cropped.style.top=top+"%";
           cropped.style.width=width+"%";cropped.style.height=height+"%";
           cropped.style.zIndex=String(layer.z);
           cropped.style.pointerEvents="none";
           cropped.style.userSelect="none";
           img.replaceWith(cropped);
         }
       }catch(e){console.warn("Не удалось обрезать слой экипировки",item.code,e);}
       const badge=slots?.querySelector('[data-layer-code="'+CSS.escape(String(item.code||""))+'"]');
       if(badge)badge.textContent="Слой готов";
     },{once:true});
     img.addEventListener("error",()=>{
       img.remove();
       const badge=slots.querySelector('[data-layer-code="'+CSS.escape(String(item.code||""))+'"]');
       if(badge)badge.textContent="PNG не загружен";
     },{once:true});
     character.append(img);
   });
   character.setAttribute("aria-label",activeLayers.length?"Персонаж с надетыми визуальными слоями":"Базовый вид персонажа; визуальные слои предметов ещё не подготовлены");
 }
 const badge=$("paperdoll-name");if(badge)badge.textContent=s.nickname||"Воитель";
 const rows=paperSlots.map(([key,label,fallback])=>{
   const item=paperItem(key,equippedMap[key]||s.equipped?.[key]||"");
   const name=item?paperName(item):paperName(equippedMap[key]||s.equipped?.[key]);
   const src=iconFor(key,item,fallback);
   const hasLayer=!!paperLayerFor(item);
   const layerState=hasLayer?"Слой экипировки":"Надето";
   return '<div class="paper-slot">'+(src?'<img loading="lazy" src="'+src+'" alt="">':'<span class="paper-slot-empty">◇</span>')+'<div class="meta"><b>'+label+'</b><small>'+ (name||"Пусто") +'</small></div><span class="pill paper-layer-status" '+(hasLayer?'data-layer-code="'+String(item?.code||"")+'"':'')+'>'+(name?layerState:"—")+'</span></div>';
 }).join("");
 if(slots)slots.innerHTML=rows;
 const worn=equippedItems.map(item=>{const slot=paperSlots.find(([key])=>key===item.slot);return '<div class="listrow"><div class="grow"><b>'+(slot?slot[1]:item.slot)+'</b><small class="muted">'+paperName(item)+'</small></div><span class="pill">Надето</span></div>';}).join("");
 if(equipped)equipped.innerHTML=worn||'<p class="muted">Пока нет надетых предметов.</p>';
 if($("paperdoll-level"))$("paperdoll-level").textContent=s.level||1;
 if($("paperdoll-power"))$("paperdoll-power").textContent=fmt(s.power);
}
window.syncOnlineState=(remote)=>{
  s.nickname=remote.nickname;
  for(const key of ["silver","gold","energy","xp","level","power","wins","upgrades","chapter"])s[key]=remote[key]??s[key];
  s.materials={...s.materials,...(remote.materials||{})};
  s.inventory=Array.isArray(remote.inventory)?remote.inventory:[];
  s.equipped={weapon:"",helmet:"",armor:"",legs:"",shield:"",boots:"",gloves:"",amulet:"",ring:"",...(remote.equipped||{})};
  s.quests={arena:0,mine:0,hunt:0};
  s.claimed=s.claimed||{};
  for(const [key,value] of Object.entries(remote.quests||{})){s.quests[key]=value.progress;s.claimed[key+"-quest"]=value.claimed_on||"";}
  s.claimed.daily=remote.daily_claimed||"";
  s.lastEnergy=Date.now();
  refresh();
};

// Start only after paperSlots and paperLayerMap have been initialized.
energyTick();
setInterval(energyTick,30000);
shop();
league();
refresh();
})();