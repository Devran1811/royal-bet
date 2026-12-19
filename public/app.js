let me=null;
const $=id=>document.getElementById(id);
async function api(url,opts={}){let r=await fetch(url,{headers:{"Content-Type":"application/json"},...opts});let d=await r.json();if(!r.ok)throw Error(d.error||"Fehler");return d}
function fmt(n){return Number(n).toLocaleString("de-DE",{minimumFractionDigits:2,maximumFractionDigits:2})+" €"}
function paint(){ $("wallet").textContent=me? `Spielguthaben: ${fmt(me.balance)}`:""; $("login").hidden=!!me; $("app").hidden=!me; if(me){$("adminTab").hidden=!me.admin;}}
function page(id){document.querySelectorAll(".page").forEach(x=>x.classList.toggle("active",x.id===id));document.querySelectorAll("nav button[data-page]").forEach(x=>x.classList.toggle("active",x.dataset.page===id));if(id==="admin")loadUsers()}
async function refresh(){let d=await api("/api/status");me=d.user;paint()}
$("loginBtn").onclick=async()=>{try{let d=await api("/api/login",{method:"POST",body:JSON.stringify({username:$("username").value,password:$("password").value})});me=d.user;paint();page("home")}catch(e){$("loginMsg").textContent=e.message}};
$("logout").onclick=async()=>{await api("/api/logout",{method:"POST"});me=null;paint()};
document.querySelector("nav").onclick=e=>{if(e.target.dataset.page)page(e.target.dataset.page)};
document.querySelectorAll("[data-go]").forEach(b=>b.onclick=()=>page(b.dataset.go));
async function loadUsers(){if(!me?.admin)return;try{let d=await api("/api/admin/users");$("users").innerHTML=d.users.map(u=>`<div class="user"><b>${u.username}</b> · ${fmt(u.balance)}<br><button data-credit="${u.id}" data-amount="50">+50</button> <button data-credit="${u.id}" data-amount="-50">−50</button></div>`).join("")||"Noch keine Spieler.";document.querySelectorAll("[data-credit]").forEach(b=>b.onclick=async()=>{try{await api(`/api/admin/users/${b.dataset.credit}/credit`,{method:"POST",body:JSON.stringify({amount:Number(b.dataset.amount)})});loadUsers()}catch(e){alert(e.message)}})}catch(e){$("users").textContent=e.message}}
$("createUser").onclick=async()=>{try{let d=await api("/api/admin/users",{method:"POST",body:JSON.stringify({username:$("newUsername").value,password:$("newPassword").value,balance:Number($("newBalance").value)})});$("createMsg").textContent=`Account ${d.user.username} angelegt.`;$("newUsername").value=$("newPassword").value="";loadUsers()}catch(e){$("createMsg").textContent=e.message}};
document.querySelectorAll("[data-play]").forEach(b=>b.onclick=async()=>{try{let d=await api("/api/play",{method:"POST",body:JSON.stringify({game:b.dataset.play,stake:Number($(b.dataset.stake).value)})});me=d.user;paint();$(b.dataset.play==="blackjack"?"bjResult":b.dataset.play==="roulette"?"rouletteResult":"slotsResult").textContent=d.result+" · Kontostand "+fmt(me.balance)}catch(e){alert(e.message)}});
refresh().catch(()=>{});
