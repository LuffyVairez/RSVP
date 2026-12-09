/* Settings live in config.js. Everything (login, RSVP, tally) runs on this one page. */
const $ = id => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const KEY = "rsvp:";
let st = {host:"", id:null, attending:null, people:[]};
let rows = [], adminKey = null, closedFlag = false;

const locked = () => closedFlag || new Date() > DEADLINE;
const fmtDeadline = DEADLINE.toLocaleDateString("en-US",{month:"long",day:"numeric",year:"numeric"});
const slug = s => "guest-" + s.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
const saveRec = (k,v) => { try{ localStorage.setItem(KEY+k, JSON.stringify(v)); }catch(e){} };
const loadRec = k => { try{ return JSON.parse(localStorage.getItem(KEY+k)||"null"); }catch(e){ return null; } };

const VIEWS = ["home","s1","s2","s3","done","tally","closed"];
function show(id){
  VIEWS.forEach(v => $(v).classList.toggle("hidden", v!==id));
  $("main").classList.toggle("wide", id==="tally");
  $("backWrap").classList.toggle("hidden", id==="home");
  $("dlLine").classList.toggle("hidden", !["s1","s2","s3","done"].includes(id));
  $("eyebrow").textContent = id==="tally" ? "Bride & Groom" : id==="home" ? "Welcome" : "You are invited";
  scrollTo(0,0);
}
$("couple").textContent = COUPLE;
$("when").textContent = EVENT.Date + " · " + EVENT.Venue;
$("deadline").textContent = fmtDeadline;
Object.entries(EVENT).forEach(([k,v])=>{
  const r=el("div","row"); r.append(el("dt",null,k), el("dd",null,v)); $("eventList").appendChild(r);
});

/* ---------- HOME / LOGIN ---------- */
$("backHome").onclick = e => { e.preventDefault(); goHome(); };
function goHome(){ $("q").value=""; $("matches").textContent=""; $("admin").classList.add("hidden"); $("pw").value=""; $("msg").textContent=""; show("home"); }
$("guestBtn").onclick = () => show(locked() ? "closed" : "s1");
$("coupleBtn").onclick = () => { $("admin").classList.remove("hidden"); $("pw").focus(); };
$("admin").addEventListener("submit", async e => {
  e.preventDefault();
  const msg=$("msg"), btn=$("login");
  if(!SUBMIT_URL){ msg.textContent="Setup isn't finished yet: add the Apps Script URL to config.js."; return; }
  msg.textContent=""; btn.disabled=true; btn.textContent="Checking…";
  try{
    const key=$("pw").value;
    const j=await fetchList(key);
    if(!j.ok){ msg.textContent = j.error==="unauthorized" ? "Wrong passcode." : "Error: "+j.error; return; }
    adminKey=key; rows=j.rows; $("pw").value=""; show("tally"); renderTally();
    $("status").textContent="Updated "+new Date().toLocaleTimeString();
  }catch(err){ msg.textContent="Couldn't reach the RSVP sheet. Check your connection."; }
  finally{ btn.disabled=false; btn.textContent="Log in"; }
});
const fetchList = async key => (await fetch(SUBMIT_URL+"?action=list&key="+encodeURIComponent(key))).json();

/* ---------- GUEST: step 1 search ---------- */
$("q").addEventListener("input", e=>{
  const v=e.target.value.trim().toLowerCase(), box=$("matches");
  box.textContent=""; $("nf").classList.add("hidden");
  if(v.length<2) return;
  const hits=HOUSEHOLDS.filter(h=>h.members.some(m=>m.name.toLowerCase().includes(v)));
  if(!hits.length){ $("nf").classList.remove("hidden"); return; }
  if(hits.length===1){ pick(hits[0]); return; }
  hits.forEach(h=>{ const b=el("button","match",h.label); b.type="button"; b.onclick=()=>pick(h); box.appendChild(b); });
});
async function loadExisting(id){
  let rec=null;
  if(SUBMIT_URL){ try{ const r=await fetch(SUBMIT_URL+"?action=get&id="+encodeURIComponent(id)); const j=await r.json(); if(j.ok&&j.data) rec=j.data; }catch(e){} }
  return rec || loadRec(id);
}
$("useTyped").onclick=async ()=>{
  const name=$("q").value.trim(), id=slug(name);
  st = (await loadExisting(id)) || {host:name, id, attending:null, people:[{name:name,type:"adult",menu:"",coming:true,fixed:false}]};
  step2();
};
let picking=false;
async function pick(h){
  if(picking) return; picking=true;
  const prev=await loadExisting(h.id);
  st = prev || {host:h.label, id:h.id, attending:null,
      people:h.members.map(m=>({name:m.name,type:m.type,menu:"",coming:true,fixed:true}))};
  picking=false; step2();
}

/* ---------- GUEST: step 2 details + confirm ---------- */
function step2(){ $("hello").textContent="Hello, "+st.host+"!"; show("s2"); }
$("back1").onclick=()=>{ $("q").value=""; $("matches").textContent=""; show("s1"); };
$("accept").onclick=()=>{ st.attending=true; step3(); };
$("decline").onclick=()=>{ st.attending=false; step3(); };

/* ---------- GUEST: step 3 party ---------- */
function step3(){
  $("partyBox").classList.toggle("hidden", !st.attending);
  $("em").value=st.email||""; $("nt").value=st.note||""; $("err").textContent="";
  renderPeople(); show("s3");
}
$("back2").onclick=()=>show("s2");
$("addGuest").onclick=()=>{
  if(st.people.length>=MAX_PARTY){ $("err").textContent="Maximum party size is "+MAX_PARTY+"."; return; }
  st.people.push({name:"",type:"adult",menu:"",coming:true,fixed:false}); renderPeople();
  const ins=$("people").querySelectorAll('input[type=text]'); if(ins.length) ins[ins.length-1].focus();
};
function renderPeople(){
  const box=$("people"); box.textContent="";
  st.people.forEach((p,i)=>{
    const row=el("div","person");
    const cb=document.createElement("input"); cb.type="checkbox"; cb.checked=p.coming; cb.setAttribute("aria-label","Coming");
    cb.onchange=()=>{p.coming=cb.checked; counts();};
    row.appendChild(cb);
    if(p.fixed){ row.appendChild(el("span","nm",p.name)); }
    else { const t=document.createElement("input"); t.type="text"; t.placeholder="Guest's full name"; t.value=p.name; t.oninput=()=>{p.name=t.value;}; row.appendChild(t); }
    const sel=document.createElement("select"); sel.setAttribute("aria-label","Adult or child");
    [["adult","Adult"],["child","Child"]].forEach(([v,l])=>{ const o=el("option",null,l); o.value=v; if(p.type===v)o.selected=true; sel.appendChild(o); });
    sel.onchange=()=>{p.type=sel.value; counts();};
    row.appendChild(sel);
    if(!p.fixed){ const x=el("button","x","×"); x.type="button"; x.setAttribute("aria-label","Remove guest"); x.onclick=()=>{st.people.splice(i,1); renderPeople();}; row.appendChild(x); }
    const ms=document.createElement("select"); ms.className="menu"; ms.setAttribute("aria-label","Menu choice for "+(p.name||"guest"));
    const ph=el("option",null,"Select menu item…"); ph.value=""; ms.appendChild(ph);
    MENU.forEach(m=>{ const o=el("option",null,m); o.value=m; if(p.menu===m)o.selected=true; ms.appendChild(o); });
    ms.onchange=()=>{p.menu=ms.value;};
    row.appendChild(ms);
    box.appendChild(row);
  });
  counts();
}
function counts(){
  const c=st.people.filter(p=>p.coming);
  const a=c.filter(p=>p.type==="adult").length, k=c.filter(p=>p.type==="child").length;
  $("cAdults").textContent=a; $("cKids").textContent=k; $("cTotal").textContent=a+k;
}

/* ---------- GUEST: submit ---------- */
const editLink = () => location.href.split("#")[0] + "#edit=" + encodeURIComponent(st.id);
$("s3").addEventListener("submit", async e=>{
  e.preventDefault();
  if(locked()){ $("err").textContent="Sorry, the RSVP deadline has passed. Please contact the couple."; return; }
  if(st.attending){
    const going=st.people.filter(p=>p.coming);
    if(!going.length){ $("err").textContent="Tick at least one person who is coming, or go back and choose Decline."; return; }
    if(going.some(p=>!p.name.trim())){ $("err").textContent="Please enter a name for every guest you add."; return; }
    if(MENU.length && going.some(p=>!p.menu)){ $("err").textContent="Please select a menu item for every guest who is coming."; return; }
  }
  const email=$("em").value.trim();
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)){ $("err").textContent="Please enter a valid email address."; return; }
  st.email=email; st.note=$("nt").value.trim();
  const btn=$("s3").querySelector(".primary"); btn.disabled=true; btn.textContent="Sending…"; $("err").textContent="";
  try{
    if(SUBMIT_URL){
      const r=await fetch(SUBMIT_URL,{method:"POST",headers:{"Content-Type":"text/plain;charset=utf-8"},
        body:JSON.stringify({action:"rsvp",id:st.id,household:st.host,attending:st.attending,people:st.people,
          email:st.email,note:st.note,data:st,couple:COUPLE,event:EVENT,deadline:fmtDeadline,editLink:editLink()})});
      const j=await r.json();
      if(!j.ok){ if(j.error==="closed"){ closedFlag=true; show("closed"); return; } throw new Error(j.error||"failed"); }
    }
    saveRec(st.id, st);
    finish();
  }catch(err){
    $("err").textContent="We couldn't send your RSVP. Please check your connection and try again.";
  }finally{ btn.disabled=false; btn.textContent="Submit RSVP"; }
});

/* ---------- GUEST: thank you ---------- */
function finish(){
  $("dmail").textContent=st.email;
  const s=$("sum"); s.textContent="";
  const row=(l,r,cls)=>{ const d=el("div"); d.append(el("span",null,l), el("strong",cls,r)); s.appendChild(d); };
  const lines=[];
  if(st.attending){
    const c=st.people.filter(p=>p.coming);
    c.forEach(p=>{ row(p.name, (p.menu?p.menu+" · ":"")+(p.type==="adult"?"Adult":"Child"),"ok"); lines.push("- "+p.name+" ("+p.type+(p.menu?", "+p.menu:"")+")"); });
    const a=c.filter(p=>p.type==="adult").length, k=c.length-a;
    row("Total", a+" adult"+(a===1?"":"s")+", "+k+" kid"+(k===1?"":"s"));
    lines.push("Total: "+a+" adult(s), "+k+" kid(s)");
  } else { row(st.host,"Declined","bad"); lines.push(st.host+": Declined"); }
  const ev=st.attending?Object.entries(EVENT).map(([k,v])=>k+": "+v).join("\n")+"\n\n":"";
  const body="Thank you for your RSVP to "+COUPLE+"'s wedding!\n\n"+lines.join("\n")+"\n\n"+ev+
    "Plans changed? Update your reply before "+fmtDeadline+":\n"+editLink();
  const m=$("mailto");
  if(SUBMIT_URL){ m.classList.add("hidden"); }
  else { m.classList.remove("hidden"); m.href="mailto:"+encodeURIComponent(st.email)+"?subject="+encodeURIComponent("Your RSVP – "+COUPLE)+"&body="+encodeURIComponent(body); }
  $("late").textContent="You can change your response until "+fmtDeadline+".";
  $("change").classList.toggle("hidden", locked());
  show("done");
}
$("change").onclick=()=>{ if(locked()) show("closed"); else step2(); };

/* ---------- BRIDE & GROOM: tally ---------- */
$("refresh").onclick = async () => {
  $("status").textContent="Loading…";
  try{
    const j=await fetchList(adminKey);
    if(!j.ok){ if(j.error==="unauthorized") return logout(); $("status").textContent="Error: "+j.error; return; }
    rows=j.rows; renderTally(); $("status").textContent="Updated "+new Date().toLocaleTimeString();
  }catch(e){ $("status").textContent="Couldn't reach the RSVP sheet."; }
};
$("print").onclick = () => window.print();
$("logout").onclick = logout;
function logout(){ adminKey=null; rows=[]; goHome(); }
$("find").oninput = renderTally;
$("filter").onchange = renderTally;
$("csv").onclick = exportCsv;

const isAdded = (r,p) => { const def=HOUSEHOLDS.find(h=>h.id===r.id); return def ? !def.members.some(m=>m.name===p.name) : true; };

function renderState(){
  const past=new Date()>DEADLINE;
  $("rsvpState").textContent = closedFlag ? "RSVPs are CLOSED (closed by you)" : past ? "RSVPs are CLOSED (deadline passed)" : "RSVPs are OPEN until "+fmtDeadline;
  $("toggleClose").textContent = closedFlag ? "Reopen RSVPs" : "Close RSVPs";
}
$("toggleClose").onclick = async () => {
  const closing=!closedFlag;
  if(closing && !confirm("Close RSVPs now? Guests will see 'please contact the bride and groom directly'.")) return;
  $("status").textContent="Saving…";
  try{
    const r=await fetch(SUBMIT_URL+"?action=setclosed&value="+(closing?1:0)+"&key="+encodeURIComponent(adminKey));
    const j=await r.json();
    if(!j.ok){ $("status").textContent="Error: "+j.error; return; }
    closedFlag=!!j.closed; renderState(); $("status").textContent="Saved.";
  }catch(e){ $("status").textContent="Couldn't reach the RSVP sheet."; }
};

const PALETTE=["#2f55b5","#87ceeb","#2a76ad","#7d9bb5","#b0d4e8","#223a73","#58758f"];
function donut(title, data){
  const card=el("div","chart"); card.appendChild(el("h3",null,title));
  const total=data.reduce((n,d)=>n+d.v,0); let acc=0;
  const segs=total? data.filter(d=>d.v).map(d=>{ const s=acc/total*100; acc+=d.v; return d.c+" "+s+"% "+(acc/total*100)+"%"; }).join(",") : "var(--line) 0 100%";
  const dn=el("div","donut"); dn.style.background="conic-gradient("+segs+")"; dn.appendChild(el("span",null,total));
  card.appendChild(dn);
  const ul=el("ul","legend");
  data.forEach(d=>{ const li=el("li"), sw=el("i"); sw.style.background=d.c; li.append(sw, el("span",null,d.l), el("em",null,d.v)); ul.appendChild(li); });
  card.appendChild(ul); return card;
}
function renderCharts(att, declined, waiting, adults, kids){
  const box=$("charts"); box.textContent="";
  box.appendChild(donut("Reply status (families)",[
    {l:"Attending",v:att.length,c:PALETTE[0]},{l:"Declined",v:declined,c:PALETTE[1]},{l:"Waiting",v:waiting,c:PALETTE[3]}]));
  const ak=donut("Adults vs kids (coming)",[
    {l:"Adults",v:adults,c:PALETTE[0]},{l:"Kids",v:kids,c:PALETTE[1]}]);
  ak.classList.add("right"); box.appendChild(ak);
  const counts={}; let none=0;
  att.forEach(r=>r.people.forEach(p=>{ if(p.menu) counts[p.menu]=(counts[p.menu]||0)+1; else none++; }));
  const items=MENU.map(m=>({l:m,v:counts[m]||0}));
  Object.keys(counts).filter(m=>!MENU.includes(m)).forEach(m=>items.push({l:m,v:counts[m]}));
  if(none) items.push({l:"Not chosen",v:none});
  const max=Math.max(1,...items.map(i=>i.v));
  const card=el("div","chart full"); card.appendChild(el("h3",null,"Menu choices (people coming)"));
  const bars=el("div","bars");
  items.forEach((i,n)=>{
    const row=el("div","bar"), tr=el("div","track"), fl=el("div","fill");
    fl.style.width=(i.v/max*100)+"%"; fl.style.background=PALETTE[n%PALETTE.length]; tr.appendChild(fl);
    row.append(el("span",null,i.l), tr, el("b",null,i.v)); bars.appendChild(row);
  });
  card.appendChild(bars); box.appendChild(card);
}

function renderTally(){
  renderState();
  const att=rows.filter(r=>r.status==="Attending");
  const adults=att.reduce((n,r)=>n+r.adults,0), kids=att.reduce((n,r)=>n+r.kids,0);
  const waiting=HOUSEHOLDS.filter(h=>!rows.some(r=>r.id===h.id));
  const stats=$("stats"); stats.textContent="";
  [["Total coming",adults+kids],["Adults",adults],["Kids",kids],["Families attending",att.length],
   ["Declined",rows.filter(r=>r.status==="Declined").length],["Waiting",waiting.length]].forEach(([l,v])=>{
    const d=el("div","stat"); d.append(el("b",null,v), el("span",null,l)); stats.appendChild(d);
  });
  renderCharts(att, rows.filter(r=>r.status==="Declined").length, waiting.length, adults, kids);
  const q=$("find").value.trim().toLowerCase(), f=$("filter").value;
  const items=rows.map(r=>({...r})).concat(waiting.map(h=>({id:h.id,household:h.label,status:"waiting",adults:0,kids:0,people:[],waiting:true})));
  items.sort((a,b)=>a.household.localeCompare(b.household));
  const box=$("groups"); box.textContent="";
  items.filter(r=>(f==="all"||r.status===f)&&(!q||(r.household+" "+r.people.map(p=>p.name).join(" ")).toLowerCase().includes(q)))
    .forEach(r=>{
      const card=el("div","card group"), head=el("div","head");
      head.append(el("h2",null,r.household), el("span","badge "+(r.status==="Attending"?"ok":r.status==="Declined"?"bad":"wait"), r.waiting?"Waiting":r.status));
      card.appendChild(head);
      if(r.status==="Attending"){
        const ul=el("ul","plist");
        r.people.forEach(p=>{
          const li=el("li"), left=el("span",null,p.name);
          if(isAdded(r,p)) left.appendChild(el("span","tag","  · added guest / plus-one"));
          li.append(left, el("span","tag",(p.menu?p.menu+" · ":"")+(p.type==="adult"?"Adult":"Child"))); ul.appendChild(li);
        });
        card.appendChild(ul);
        card.appendChild(el("p","hint",r.adults+" adult"+(r.adults===1?"":"s")+", "+r.kids+" kid"+(r.kids===1?"":"s")+" · "+r.total+" total"));
      }
      if(r.note) card.appendChild(el("p","hint","Note / dietary: "+r.note));
      if(r.email) card.appendChild(el("p","hint","Email: "+r.email));
      box.appendChild(card);
    });
  if(!box.children.length) box.appendChild(el("p","hint","Nothing to show."));
}
function exportCsv(){
  const esc=v=>'"'+String(v==null?"":v).replace(/"/g,'""')+'"';
  const out=[["Family","Status","Name","Type","Menu","Added guest","Email","Note"]];
  rows.forEach(r=>{
    if(r.status==="Attending"&&r.people.length) r.people.forEach(p=>out.push([r.household,r.status,p.name,p.type,p.menu||"",isAdded(r,p)?"yes":"",r.email,r.note]));
    else out.push([r.household,r.status,"","","","",r.email,r.note]);
  });
  HOUSEHOLDS.filter(h=>!rows.some(r=>r.id===h.id)).forEach(h=>out.push([h.label,"Waiting","","","","","",""]));
  const blob=new Blob([out.map(r=>r.map(esc).join(",")).join("\n")],{type:"text/csv"});
  const a=document.createElement("a"); a.href=URL.createObjectURL(blob); a.download="rsvp-tally.csv";
  document.body.appendChild(a); a.click(); a.remove();
}

/* ---------- Start: “Change my response” link from the email goes to the guest flow ---------- */
(async function(){
  $("contactLine").textContent = CONTACT;
  if(SUBMIT_URL){ try{ const r=await fetch(SUBMIT_URL+"?action=status"); const j=await r.json(); if(j.ok) closedFlag=!!j.closed; }catch(e){} }
  const m=location.hash.match(/^#edit=(.+)$/);
  if(!m){ show("home"); return; }
  if(locked()){ show("closed"); return; }
  const rec=await loadExisting(decodeURIComponent(m[1]));
  if(rec){ st=rec; step2(); } else show("s1");
})();