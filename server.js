const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const DATA = path.join(__dirname, "data.json");
const PORT = process.env.PORT || 3000;
if (!process.env.ADMIN_PASSWORD || process.env.ADMIN_PASSWORD.length < 16) {
  console.error("Bitte ADMIN_PASSWORD mit mindestens 16 Zeichen als Umgebungsvariable setzen.");
  process.exit(1);
}
const sessions = new Map();

function hash(password, salt = crypto.randomBytes(16).toString("hex")) {
  const key = crypto.scryptSync(password, salt, 64).toString("hex");
  return { salt, key };
}
function verify(password, stored) {
  const test = crypto.scryptSync(password, stored.salt, 64);
  return crypto.timingSafeEqual(test, Buffer.from(stored.key, "hex"));
}
function load() {
  if (!fs.existsSync(DATA)) {
    const initial = {
      users: [{ id: "admin", username: "admin", password: hash(process.env.ADMIN_PASSWORD || "CHANGE-ME-NOW"), admin: true, balance: 0 }],
      ledger: []
    };
    fs.writeFileSync(DATA, JSON.stringify(initial, null, 2));
  }
  return JSON.parse(fs.readFileSync(DATA, "utf8"));
}
function save(db) { fs.writeFileSync(DATA, JSON.stringify(db, null, 2)); }
function send(res, status, data, headers={}) {
  res.writeHead(status, {"Content-Type":"application/json; charset=utf-8", ...headers});
  res.end(JSON.stringify(data));
}
function cookie(req) {
  const c = req.headers.cookie || "";
  const m = c.match(/rb_session=([^;]+)/);
  return m ? m[1] : null;
}
function current(req, db) {
  const id = sessions.get(cookie(req));
  return db.users.find(u => u.id === id) || null;
}
function body(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", d => { raw += d; if (raw.length > 1e6) reject(new Error("Body too large")); });
    req.on("end", () => { try { resolve(JSON.parse(raw || "{}")); } catch { reject(new Error("Ungültige Daten")); } });
  });
}
function publicUser(u) { return { id:u.id, username:u.username, admin:u.admin, balance:u.balance }; }

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  if (req.method === "GET" && url.pathname === "/api/status") {
    const db = load(), u = current(req, db);
    return send(res, 200, { user: u ? publicUser(u) : null });
  }
  if (req.method === "POST" && url.pathname === "/api/login") {
    try {
      const {username,password} = await body(req), db = load();
      const u = db.users.find(x => x.username.toLowerCase() === String(username||"").trim().toLowerCase());
      if (!u || !verify(String(password||""), u.password)) return send(res, 401, {error:"Anmeldung fehlgeschlagen."});
      const token = crypto.randomBytes(32).toString("hex"); sessions.set(token, u.id);
      return send(res, 200, {user:publicUser(u)}, {"Set-Cookie":`rb_session=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=86400`});
    } catch(e) { return send(res,400,{error:e.message}); }
  }
  if (req.method === "POST" && url.pathname === "/api/logout") {
    const token = cookie(req); if (token) sessions.delete(token);
    return send(res,200,{ok:true},{"Set-Cookie":"rb_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0"});
  }
  if (req.method === "GET" && url.pathname === "/api/admin/users") {
    const db=load(), u=current(req,db);
    if (!u || !u.admin) return send(res,403,{error:"Nicht erlaubt."});
    return send(res,200,{users:db.users.filter(x=>!x.admin).map(publicUser)});
  }
  if (req.method === "POST" && url.pathname === "/api/admin/users") {
    try {
      const db=load(), admin=current(req,db);
      if (!admin || !admin.admin) return send(res,403,{error:"Nicht erlaubt."});
      const {username,password,balance=0}=await body(req);
      const name=String(username||"").trim(), pass=String(password||"");
      if (!/^[a-zA-Z0-9_.-]{3,24}$/.test(name) || pass.length<10 || !Number.isFinite(Number(balance)) || Number(balance)<0)
        return send(res,400,{error:"Benutzername: 3–24 Zeichen. Passwort: mindestens 10 Zeichen. Guthaben muss mindestens 0 sein."});
      if (db.users.some(x=>x.username.toLowerCase()===name.toLowerCase())) return send(res,409,{error:"Benutzername existiert bereits."});
      const user={id:crypto.randomUUID(),username:name,password:hash(pass),admin:false,balance:Number(balance)};
      db.users.push(user); save(db);
      return send(res,201,{user:publicUser(user)});
    } catch(e) { return send(res,400,{error:e.message}); }
  }
  if (req.method === "POST" && url.pathname.startsWith("/api/admin/users/") && url.pathname.endsWith("/credit")) {
    try {
      const db=load(), admin=current(req,db);
      if (!admin || !admin.admin) return send(res,403,{error:"Nicht erlaubt."});
      const id=url.pathname.split("/")[4], {amount}=await body(req), n=Number(amount);
      const target=db.users.find(x=>x.id===id && !x.admin);
      if (!target || !Number.isFinite(n) || n===0 || Math.abs(n)>1000000) return send(res,400,{error:"Ungültiger Spieler oder Betrag."});
      if (target.balance+n<0) return send(res,400,{error:"Das Guthaben kann nicht negativ werden."});
      target.balance+=n; db.ledger.unshift({id:crypto.randomUUID(),userId:id,adminId:admin.id,delta:n,at:new Date().toISOString()}); save(db);
      return send(res,200,{user:publicUser(target)});
    } catch(e) { return send(res,400,{error:e.message}); }
  }
  if (req.method === "POST" && url.pathname === "/api/play") {
    try {
      const db=load(), u=current(req,db);
      if (!u) return send(res,401,{error:"Bitte anmelden."});
      const {game,stake}=await body(req), n=Number(stake);
      if (!Number.isFinite(n)||n<=0||n>u.balance||n>100000) return send(res,400,{error:"Ungültiger Spielgeld-Einsatz."});
      const allowed=["roulette","slots","blackjack"];
      if (!allowed.includes(game)) return send(res,400,{error:"Spiel nicht verfügbar."});
      let win=0, result="";
      if (game==="roulette") { const number=crypto.randomInt(0,37); const won=number===0; win=won?n*12:0; result=`Roulette: ${number} (${won?"Treffer":"kein Treffer"})`; }
      if (game==="slots") { const icons=["🍒","⭐","🍋","🔔","7️⃣"], r=[0,1,2].map(()=>icons[crypto.randomInt(0,icons.length)]); const won=r.every(x=>x===r[0]); win=won?n*5:0; result=`Slots: ${r.join(" ")} (${won?"Treffer":"kein Treffer"})`; }
      if (game==="blackjack") { const score=crypto.randomInt(15,23); const won=score>=19; win=won?n*1.8:0; result=`Blackjack-Simulation: ${score} Punkte (${won?"Demo-Gewinn":"keine Auszahlung"})`; }
      u.balance=u.balance-n+win;
      db.ledger.unshift({id:crypto.randomUUID(),userId:u.id,delta:win-n,game,result,at:new Date().toISOString()}); save(db);
      return send(res,200,{user:publicUser(u),result,net:win-n});
    } catch(e) { return send(res,400,{error:e.message}); }
  }
  if (req.method === "GET" && url.pathname === "/") {
    return fs.createReadStream(path.join(__dirname,"public","index.html")).pipe(res);
  }
  if (req.method === "GET" && url.pathname === "/app.js") {
    res.writeHead(200,{"Content-Type":"text/javascript; charset=utf-8"});
    return fs.createReadStream(path.join(__dirname,"public","app.js")).pipe(res);
  }
  if (req.method === "GET" && url.pathname === "/style.css") {
    res.writeHead(200,{"Content-Type":"text/css; charset=utf-8"});
    return fs.createReadStream(path.join(__dirname,"public","style.css")).pipe(res);
  }
  send(res,404,{error:"Nicht gefunden."});
});
server.listen(PORT,()=>console.log(`ROYAL BET läuft auf http://localhost:${PORT}`));
