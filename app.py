import os
import secrets
import hashlib
import random
import asyncio
from datetime import datetime, timezone, timedelta, date
from pathlib import Path
from typing import Optional

import asyncpg
from fastapi import FastAPI, Header, HTTPException, Depends
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

ROOT = Path(__file__).resolve().parent
DATABASE_URL = os.environ.get("DATABASE_URL", "")
pool: Optional[asyncpg.Pool] = None
app = FastAPI(title="Titans RPG API", version="1.0.0")

CATALOG = {
    "watcher_helm": ("Шлем дозорного", "helmet", 450, 18, "armor/cell_r6_c6"),
    "mercenary_blade": ("Клинок наёмника", "weapon", 620, 24, "swords/cell_r1_c3"),
    "bastion_shield": ("Щит бастиона", "shield", 540, 20, "ui icons/cell_r3_c10"),
    "heavy_boots": ("Тяжёлые сапоги", "boots", 390, 12, "armor/cell_r7_c3"),
    "bone_gauntlets": ("Костяные перчатки", "gloves", 420, 14, "armor/cell_r9_c3"),
    "blood_ring": ("Кольцо крови", "ring", 700, 22, "amulets/cell_r14_c4"),
    "voidwalker_hood": ("Капюшон Пустоты", "helmet", 1800, 34, "armor/cell_r6_c6"),
    "voidwalker_mantie": ("Мантия Пустоты", "armor", 2600, 48, "armor/cell_r9_c3"),
    "voidwalker_leggings": ("Поножи Пустоты", "legs", 2100, 38, "armor/cell_r10_c3"),
    "voidwalker_boots": ("Сапоги Пустоты", "boots", 1600, 28, "armor/cell_r7_c3"),
}
MATERIALS = {"ore": "Железная руда", "crystal": "Кристалл крови", "herb": "Лечебные травы", "bone": "Костные осколки"}
QUESTS = {"arena": (3, 120), "mine": (2, 2), "hunt": (2, 100)}
OPPONENTS = {"dark_wanderer":1180,"ancient_beast":1320,"league_wolf":1100,"league_blade":1250,"league_mage":1450}

class BattleRequest(BaseModel):
    battle_type: str = Field(pattern="^(arena|league|hunt)$")
    opponent_code: str

class ShopRequest(BaseModel):
    item_code: str

class EquipRequest(BaseModel):
    inventory_id: int

def token_digest(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()

async def get_player(authorization: Optional[str] = Header(default=None)):
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(401, "Нужна игровая сессия")
    token = authorization[7:].strip()
    if len(token) < 32 or pool is None:
        raise HTTPException(401, "Недействительная сессия")
    async with pool.acquire() as conn:
        row = await conn.fetchrow(
            "SELECT p.* FROM player_sessions s JOIN players p ON p.id=s.player_id WHERE s.token_hash=$1",
            token_digest(token),
        )
        if not row:
            raise HTTPException(401, "Сессия истекла")
        await conn.execute("UPDATE player_sessions SET last_seen_at=now() WHERE token_hash=$1", token_digest(token))
        return dict(row)

@app.on_event("startup")
async def startup():
    global pool
    if not DATABASE_URL:
        raise RuntimeError("DATABASE_URL is not configured")
    pool = await asyncpg.create_pool(DATABASE_URL, min_size=1, max_size=5, command_timeout=15, ssl="require")
    async with pool.acquire() as conn:
        await conn.execute("SELECT 1")
        # Extend the live catalog to support body armor and leg armor slots.
        await conn.execute("ALTER TABLE item_catalog DROP CONSTRAINT IF EXISTS item_catalog_slot_check")
        await conn.execute("""
          ALTER TABLE item_catalog ADD CONSTRAINT item_catalog_slot_check
          CHECK(slot IN ('weapon','helmet','armor','legs','shield','boots','gloves','amulet','ring'))
        """)
        await conn.executemany("""
          INSERT INTO item_catalog(code,title,slot,price,power_bonus,icon_path,rarity)
          VALUES($1,$2,$3,$4,$5,$6,$7)
          ON CONFLICT(code) DO UPDATE SET title=EXCLUDED.title,slot=EXCLUDED.slot,
            price=EXCLUDED.price,power_bonus=EXCLUDED.power_bonus,icon_path=EXCLUDED.icon_path,
            rarity=EXCLUDED.rarity
        """, [
          (code, item[0], item[1], item[2], item[3], item[4], "epic")
          for code,item in CATALOG.items() if code.startswith("voidwalker_")
        ])

@app.on_event("shutdown")
async def shutdown():
    if pool:
        await pool.close()

@app.get("/healthz")
async def health():
    return {"status": "ok", "service": "titans-rpg-api", "database": pool is not None}

async def snapshot(conn, player_id: int):
    p = await conn.fetchrow("SELECT * FROM players WHERE id=$1", player_id)
    mats = await conn.fetch("SELECT material_code,quantity FROM player_materials WHERE player_id=$1", player_id)
    inv = await conn.fetch("""
      SELECT pi.id,pi.item_code,pi.equipped,ic.title,ic.slot,ic.power_bonus,ic.icon_path,ic.rarity
      FROM player_inventory pi JOIN item_catalog ic ON ic.code=pi.item_code
      WHERE pi.player_id=$1 ORDER BY pi.id
    """, player_id)
    quests = await conn.fetch("SELECT quest_code,progress,claimed_on FROM player_quests WHERE player_id=$1", player_id)
    material_map = {r["material_code"]: r["quantity"] for r in mats}
    for key in MATERIALS:
        material_map.setdefault(key, 0)
    quest_map = {r["quest_code"]: {"progress":r["progress"],"claimed_on":r["claimed_on"].isoformat() if r["claimed_on"] else None} for r in quests}
    for key in QUESTS:
        quest_map.setdefault(key, {"progress":0,"claimed_on":None})
    inventory = []
    equipment = {}
    for r in inv:
        item = {"id":r["id"],"code":r["item_code"],"name":r["title"],"slot":r["slot"],"power_bonus":r["power_bonus"],"icon":r["icon_path"],"desc":f'+{r["power_bonus"]} к мощи',"equipped":r["equipped"],"rarity":r["rarity"]}
        inventory.append(item)
        if r["equipped"]:
            equipment[r["slot"]] = item["name"]
    return {
      "id":p["id"],"nickname":p["nickname"],"level":p["level"],"xp":p["experience"],
      "power":p["power"],"silver":p["silver"],"gold":p["gold"],"energy":p["energy"],
      "wins":p["wins"],"upgrades":p["upgrades"],"chapter":p["chapter"],
      "materials":material_map,"inventory":inventory,"equipped":equipment,"quests":quest_map,
      "daily_claimed":p["last_daily_claim"].isoformat() if p["last_daily_claim"] else None,
      "mine_ready_at":p["mine_ready_at"].isoformat() if p["mine_ready_at"] else None
    }

async def energy_refresh(conn, player_id: int):
    row = await conn.fetchrow("SELECT energy,energy_updated_at FROM players WHERE id=$1 FOR UPDATE", player_id)
    now = datetime.now(timezone.utc)
    elapsed = max(0, int((now-row["energy_updated_at"]).total_seconds() // 300))
    if elapsed:
        energy = min(12, row["energy"] + elapsed)
        updated = row["energy_updated_at"] + timedelta(minutes=5*elapsed)
        if energy >= 12:
            updated = now
        await conn.execute("UPDATE players SET energy=$2,energy_updated_at=$3 WHERE id=$1", player_id, energy, updated)
    return await conn.fetchval("SELECT energy FROM players WHERE id=$1", player_id)

async def change_xp(conn, player_id: int, amount: int):
    row = await conn.fetchrow("SELECT level,experience,power FROM players WHERE id=$1 FOR UPDATE", player_id)
    xp = row["experience"] + amount
    level, power = row["level"], row["power"]
    while xp >= 1000 and level < 250:
        xp -= level * 1000
        level += 1
        power += 35
    await conn.execute("UPDATE players SET experience=$2,level=$3,power=$4,updated_at=now() WHERE id=$1", player_id,xp,level,power)

async def quest_progress(conn, player_id: int, code: str, amount: int = 1):
    await conn.execute("""
      INSERT INTO player_quests(player_id,quest_code,progress) VALUES($1,$2,$3)
      ON CONFLICT(player_id,quest_code) DO UPDATE SET progress=LEAST(player_quests.progress+$3,$4),updated_at=now()
    """, player_id, code, amount, QUESTS[code][0])

@app.post("/api/session")
async def create_session():
    token = secrets.token_urlsafe(48)
    digest = token_digest(token)
    async with pool.acquire() as conn:
        async with conn.transaction():
            nickname = "Странник-" + str(secrets.randbelow(900000)+100000)
            player_id = await conn.fetchval("INSERT INTO players(nickname) VALUES($1) RETURNING id", nickname)
            await conn.executemany("INSERT INTO player_materials(player_id,material_code,quantity) VALUES($1,$2,$3)", [(player_id,"ore",3),(player_id,"crystal",1),(player_id,"herb",2),(player_id,"bone",4)])
            await conn.execute("INSERT INTO player_quests(player_id,quest_code,progress) VALUES($1,'arena',0),($1,'mine',0),($1,'hunt',0)", player_id)
            await conn.execute("INSERT INTO player_sessions(token_hash,player_id) VALUES($1,$2)", digest, player_id)
            state = await snapshot(conn, player_id)
    return {"token":token,"state":state}

@app.get("/api/state")
async def get_state(player=Depends(get_player)):
    async with pool.acquire() as conn:
        async with conn.transaction():
            await energy_refresh(conn, player["id"])
            return await snapshot(conn, player["id"])

@app.post("/api/battle")
async def battle(body: BattleRequest, player=Depends(get_player)):
    pid = player["id"]
    opponent_power = OPPONENTS.get(body.opponent_code)
    if opponent_power is None: raise HTTPException(404,"Противник не найден")
    if body.battle_type == "hunt" and body.opponent_code != "ancient_beast": raise HTTPException(400,"Неверный противник для похода")
    if body.battle_type == "arena" and body.opponent_code != "dark_wanderer": raise HTTPException(400,"Неверный противник арены")
    if body.battle_type == "league" and not body.opponent_code.startswith("league_"): raise HTTPException(400,"Неверный противник лиги")
    async with pool.acquire() as conn:
      async with conn.transaction():
        energy = await energy_refresh(conn,pid)
        if energy < 1:
            raise HTTPException(409,"Недостаточно энергии")
        await conn.execute("UPDATE players SET energy=energy-1 WHERE id=$1",pid)
        p = await conn.fetchrow("SELECT power FROM players WHERE id=$1 FOR UPDATE",pid)
        won = p["power"] >= opponent_power or random.random() < min(.9,.35+p["power"]/(opponent_power*2.5))
        silver = (70 if body.battle_type=="league" else 90) if won else 0
        exp = (80 if body.battle_type=="hunt" else 120) if won else 25
        if won:
            await conn.execute("UPDATE players SET silver=silver+$2,wins=wins+1,chapter=GREATEST(chapter,2) WHERE id=$1",pid,silver)
            if body.battle_type=="hunt":
                await conn.execute("UPDATE player_materials SET quantity=quantity+1 WHERE player_id=$1 AND material_code='bone'",pid)
            await quest_progress(conn,pid,"hunt" if body.battle_type=="hunt" else "arena")
        await change_xp(conn,pid,exp)
        await conn.execute("INSERT INTO battle_records(player_id,battle_type,opponent_code,won,silver_reward,experience_reward) VALUES($1,$2,$3,$4,$5,$6)",pid,body.battle_type,body.opponent_code,won,silver,exp)
        state=await snapshot(conn,pid)
    return {"won":won,"message":("Победа! +" + str(silver) + " серебра, +" + str(exp) + " опыта.") if won else ("Поражение. +" + str(exp) + " опыта за бой."),"state":state}

@app.post("/api/mine/start")
async def mine_start(player=Depends(get_player)):
    pid=player["id"]
    async with pool.acquire() as conn:
      async with conn.transaction():
        energy=await energy_refresh(conn,pid)
        if energy<1: raise HTTPException(409,"Недостаточно энергии")
        now=datetime.now(timezone.utc)
        ready=await conn.fetchval("SELECT mine_ready_at FROM players WHERE id=$1 FOR UPDATE",pid)
        if ready and ready>now: raise HTTPException(409,"Добыча уже началась")
        await conn.execute("UPDATE players SET energy=energy-1,mine_ready_at=$2 WHERE id=$1",pid,now+timedelta(seconds=8))
    return {"started":True,"ready_in":8}

@app.post("/api/mine/claim")
async def mine_claim(player=Depends(get_player)):
    pid=player["id"]
    async with pool.acquire() as conn:
      async with conn.transaction():
        ready=await conn.fetchval("SELECT mine_ready_at FROM players WHERE id=$1 FOR UPDATE",pid)
        now=datetime.now(timezone.utc)
        if not ready or ready>now: raise HTTPException(409,"Добыча ещё не завершена")
        codes=["ore","crystal","herb","bone"]
        weights=[40,25,20,15]
        code=random.choices(codes,weights=weights,k=1)[0]
        await conn.execute("UPDATE player_materials SET quantity=quantity+1 WHERE player_id=$1 AND material_code=$2",pid,code)
        await conn.execute("UPDATE players SET silver=silver+20,mine_ready_at=NULL WHERE id=$1",pid)
        await quest_progress(conn,pid,"mine")
        state=await snapshot(conn,pid)
    return {"material":code,"message":f"Добыто: {MATERIALS[code]} и 20 серебра.","state":state}

@app.post("/api/forge/upgrade")
async def forge_upgrade(player=Depends(get_player)):
    pid=player["id"]
    async with pool.acquire() as conn:
      async with conn.transaction():
        row=await conn.fetchrow("SELECT silver,power FROM players WHERE id=$1 FOR UPDATE",pid)
        ore=await conn.fetchval("SELECT quantity FROM player_materials WHERE player_id=$1 AND material_code='ore' FOR UPDATE",pid)
        if row["silver"]<120: raise HTTPException(409,"Нужно 120 серебра")
        if ore<1: raise HTTPException(409,"Нужна 1 железная руда")
        await conn.execute("UPDATE players SET silver=silver-120,power=power+12,upgrades=upgrades+1 WHERE id=$1",pid)
        await conn.execute("UPDATE player_materials SET quantity=quantity-1 WHERE player_id=$1 AND material_code='ore'",pid)
        state=await snapshot(conn,pid)
    return {"message":"Заточка успешна: мощь +12.","state":state}

@app.post("/api/shop/buy")
async def shop_buy(body: ShopRequest, player=Depends(get_player)):
    item=CATALOG.get(body.item_code)
    if not item: raise HTTPException(404,"Предмет не найден")
    pid=player["id"]
    async with pool.acquire() as conn:
      async with conn.transaction():
        silver=await conn.fetchval("SELECT silver FROM players WHERE id=$1 FOR UPDATE",pid)
        if silver<item[2]: raise HTTPException(409,"Недостаточно серебра")
        await conn.execute("UPDATE players SET silver=silver-$2 WHERE id=$1",pid,item[2])
        await conn.execute("INSERT INTO player_inventory(player_id,item_code) VALUES($1,$2)",pid,body.item_code)
        state=await snapshot(conn,pid)
    return {"message":item[0]+" добавлен в инвентарь.", "state":state}

@app.post("/api/inventory/equip")
async def equip(body: EquipRequest, player=Depends(get_player)):
    pid=player["id"]
    async with pool.acquire() as conn:
      async with conn.transaction():
        item=await conn.fetchrow("SELECT pi.id,pi.item_code,pi.equipped,ic.slot FROM player_inventory pi JOIN item_catalog ic ON ic.code=pi.item_code WHERE pi.id=$1 AND pi.player_id=$2 FOR UPDATE",body.inventory_id,pid)
        if not item: raise HTTPException(404,"Предмет не найден")
        if not item["equipped"]:
            old_bonus=await conn.fetchval("SELECT COALESCE(SUM(ic.power_bonus),0) FROM player_inventory pi JOIN item_catalog ic ON ic.code=pi.item_code WHERE pi.player_id=$1 AND pi.equipped=TRUE AND ic.slot=$2",pid,item["slot"])
            new_bonus=await conn.fetchval("SELECT power_bonus FROM item_catalog WHERE code=$1",item["item_code"])
            await conn.execute("UPDATE player_inventory pi SET equipped=FALSE FROM item_catalog ic WHERE pi.player_id=$1 AND pi.item_code=ic.code AND ic.slot=$2",pid,item["slot"])
            await conn.execute("UPDATE player_inventory SET equipped=TRUE WHERE id=$1",body.inventory_id)
            await conn.execute("UPDATE players SET power=GREATEST(0,power-$2+$3) WHERE id=$1",pid,old_bonus,new_bonus)
        state=await snapshot(conn,pid)
    return {"state":state}

@app.post("/api/quests/{code}/claim")
async def claim_quest(code: str, player=Depends(get_player)):
    if code not in QUESTS: raise HTTPException(404,"Задание не найдено")
    goal,reward=QUESTS[code]; pid=player["id"]
    async with pool.acquire() as conn:
      async with conn.transaction():
        q=await conn.fetchrow("SELECT progress,claimed_on FROM player_quests WHERE player_id=$1 AND quest_code=$2 FOR UPDATE",pid,code)
        if not q or q["progress"]<goal: raise HTTPException(409,"Задание ещё не выполнено")
        if q["claimed_on"]==date.today(): raise HTTPException(409,"Награда уже получена сегодня")
        await conn.execute("UPDATE player_quests SET progress=0,claimed_on=$3,updated_at=now() WHERE player_id=$1 AND quest_code=$2",pid,code,date.today())
        if code=="mine":
            await conn.execute("UPDATE player_materials SET quantity=quantity+$2 WHERE player_id=$1 AND material_code='ore'",pid,reward)
        else:
            await conn.execute("UPDATE players SET silver=silver+$2 WHERE id=$1",pid,reward)
        state=await snapshot(conn,pid)
    return {"state":state,"message":"Награда за задание получена."}

@app.post("/api/daily/claim")
async def daily_claim(player=Depends(get_player)):
    pid=player["id"]; today=date.today()
    async with pool.acquire() as conn:
      async with conn.transaction():
        row=await conn.fetchrow("SELECT last_daily_claim FROM players WHERE id=$1 FOR UPDATE",pid)
        if row["last_daily_claim"]==today: raise HTTPException(409,"Сегодняшняя награда уже получена")
        await conn.execute("UPDATE players SET silver=silver+500,energy=LEAST(12,energy+3),last_daily_claim=$2 WHERE id=$1",pid,today)
        await conn.execute("UPDATE player_materials SET quantity=quantity+1 WHERE player_id=$1 AND material_code='crystal'",pid)
        await change_xp(conn,pid,150)
        state=await snapshot(conn,pid)
    return {"state":state,"message":"Ежедневная награда получена: 500 серебра, опыт, энергия и кристалл."}

@app.get("/api/catalog")
async def catalog():
    return [{"code":k,"name":v[0],"slot":v[1],"price":v[2],"power_bonus":v[3],"icon":v[4]} for k,v in CATALOG.items()]

@app.get("/")
async def index():
    return FileResponse(ROOT/"index.html")

@app.get("/{filename}")
async def root_files(filename: str):
    allowed={"game.js","game-enhancements.js","api-client.js","manifest.webmanifest","sw.js"}
    if filename not in allowed: raise HTTPException(404,"Not found")
    return FileResponse(ROOT/filename)

app.mount("/icons", StaticFiles(directory=ROOT/"icons"), name="icons")
app.mount("/data", StaticFiles(directory=ROOT/"data"), name="data")
app.mount("/assets", StaticFiles(directory=ROOT/"assets"), name="assets")
