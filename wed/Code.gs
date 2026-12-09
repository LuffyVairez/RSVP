/* Paste this whole file into Google Apps Script (script.google.com) attached to a Google Sheet.
   Then Deploy > New deployment > Web app > Execute as: Me, Who has access: Anyone. Copy the URL into config.js. */
const ADMIN_KEY = "Tiarra";   // the bride & groom passcode (change it any time here)
const SHEET = "RSVPs";
const isClosed_ = () => PropertiesService.getScriptProperties().getProperty("CLOSED") === "1";

function sheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let s = ss.getSheetByName(SHEET);
  if (!s) {
    s = ss.insertSheet(SHEET);
    s.appendRow(["ID","Family / Group","Status","Adults","Kids","Total","Names","Email","Note","Updated","Data"]);
    s.setFrozenRows(1);
  }
  return s;
}
function out_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const d = JSON.parse(e.postData.contents);
    if (isClosed_()) return out_({ok:false, error:"closed"});
    if (!d.id || !d.email) return out_({ok:false, error:"missing fields"});
    const going = d.attending ? (d.people || []).filter(p => p.coming) : [];
    const adults = going.filter(p => p.type === "adult").length;
    const kids = going.length - adults;
    const names = going.map(p => p.name + " (" + p.type + (p.menu ? ", " + p.menu : "") + ")").join(", ");
    const row = [d.id, d.household, d.attending ? "Attending" : "Declined", adults, kids, adults + kids,
                 names, d.email, d.note || "", new Date(), JSON.stringify(d.data)];
    lock.waitLock(20000);
    const s = sheet_(), rows = s.getDataRange().getValues();
    let idx = -1;
    for (let i = 1; i < rows.length; i++) if (rows[i][0] === d.id) { idx = i + 1; break; }
    if (idx > 0) s.getRange(idx, 1, 1, row.length).setValues([row]); else s.appendRow(row);
    lock.releaseLock();
    try { email_(d, going, adults, kids); } catch (err) {}
    return out_({ok:true});
  } catch (err) {
    try { lock.releaseLock(); } catch (x) {}
    return out_({ok:false, error:String(err)});
  }
}

function email_(d, going, adults, kids) {
  let body = "Thank you for your RSVP to " + d.couple + "'s wedding!\n\n";
  if (d.attending) {
    body += going.map(p => "- " + p.name + " (" + p.type + (p.menu ? ", " + p.menu : "") + ")").join("\n");
    body += "\nTotal: " + adults + " adult(s), " + kids + " kid(s)\n\n";
    body += Object.keys(d.event).map(k => k + ": " + d.event[k]).join("\n") + "\n\n";
  } else {
    body += d.household + ": Declined\n\n";
  }
  if (d.note) body += "Your note: " + d.note + "\n\n";
  body += "Plans changed? Update your reply before " + d.deadline + ":\n" + d.editLink;
  MailApp.sendEmail({to: d.email, subject: "Your RSVP – " + d.couple, body: body});
}

function doGet(e) {
  const p = e.parameter || {};
  if (p.action === "status") return out_({ok:true, closed:isClosed_()});
  if (p.action === "setclosed") {
    if (p.key !== ADMIN_KEY) return out_({ok:false, error:"unauthorized"});
    PropertiesService.getScriptProperties().setProperty("CLOSED", p.value === "1" ? "1" : "0");
    return out_({ok:true, closed:isClosed_()});
  }
  const s = sheet_(), rows = s.getDataRange().getValues().slice(1);
  if (p.action === "get") {
    const r = rows.find(r => r[0] === p.id);
    return out_(r ? {ok:true, data:JSON.parse(r[10])} : {ok:false, error:"not found"});
  }
  if (p.action === "list") {
    if (p.key !== ADMIN_KEY) return out_({ok:false, error:"unauthorized"});
    return out_({ok:true, rows: rows.map(r => {
      const data = JSON.parse(r[10] || "{}");
      return {id:r[0], household:r[1], status:r[2], adults:r[3], kids:r[4], total:r[5],
              email:r[7], note:r[8], updated:r[9],
              people:(data.people || []).filter(x => x.coming)};
    })});
  }
  return out_({ok:false, error:"bad request"});
}
