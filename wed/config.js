/* ============ EDIT THESE (shared by the RSVP page and the groom's page) ============ */
const COUPLE = "Ayana Mendoza & Myron Ramos";
const EVENT = {
  Date: "Saturday, July 24, 2027",
  Time: "Ceremony at 4:00 PM",
  Venue: "August Residence, Santa Elena, Cayo",
  "Dress code": "Formal!!!, Any colors 'Except White' ",
  Note: "Dinner and dancing to follow"
};
const DEADLINE = new Date("2027-03-01T23:59:59");
const MAX_PARTY = 10;

// Menu choices each guest picks from. Edit freely.
const MENU = ["Chicken", "Beef", "Fish", "Vegetarian", "Kids meal"];
// Shown on the "RSVPs closed" page (optional).
const CONTACT = "";

// Paste the Web app URL you get from Google Apps Script (see Code.gs). Leave "" to test without it.
const SUBMIT_URL = "https://script.google.com/macros/s/AKfycbx7YjhnlTL1OdYKT7xFvm9nXXuxBnii7cVbgdF8d7IVvKkF9a_ion7q_xo0x1dQ29V7hA/exec";

// Each household = one family / invitation. Guests typing any name see everyone in it.
// "id" must be unique, short, and never change once invitations are sent.
const HOUSEHOLDS = [
  // {id:"santos", label:"The Santos Family", members:[
  //   {name:"Maria Santos",type:"adult"},{name:"Luis Santos",type:"adult"},
  //   {name:"Sofia Santos",type:"child"},{name:"Mateo Santos",type:"child"}]},
  // {id:"reyes", label:"Daniel Reyes", members:[{name:"Daniel Reyes",type:"adult"}]},
  // {id:"cho", label:"Grace & Peter Cho", members:[
  //   {name:"Grace Cho",type:"adult"},{name:"Peter Cho",type:"adult"}]}
];
