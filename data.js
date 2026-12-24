/* adres van de server voor herinneringen en reacties, zonder / aan het eind; leeg = beide staan uit */
const SERVER='https://linea.bloksma-iwan.workers.dev';
/* Talen, zones, lijnen en korte voorbeeldlessen. De volledige lessen staan per taal in een eigen bestand (it.js, es.js, fr.js, de.js). */
const LES={};
const D='#262c34',W='#fff';
const LANG={
 it:{i:0,nl:'Italiaans',city:'Milano',code:'it-IT',p:'M',c:'#d86d67',ci:W,own:'italiano',ch:'àèéìòù',done:'Bravissimo!',
  art:'<path d="M0 100V62l8-8V38l3-14 3 14v10l10-10V24l3-16 3 16v8l12-14V8l3-8 3 8v10l12 14v-8l3-16 3 16v14l10 10V38l3-14 3 14v16l8 8v38H62V82a14 14 0 0 0-28 0v18z" transform="translate(6)"/>'},
 es:{i:1,nl:'Spaans',city:'Madrid',code:'es-ES',p:'L',c:'#6690c5',ci:W,own:'español',ch:'áéíóúñü¿¡',done:'¡Muy bien!',
  art:'<path d="M0 100V36h28V20l22-14 22 14v16h28v64H90V66a8 8 0 0 0-16 0v34h-8V62a16 16 0 0 0-32 0v38h-8V66a8 8 0 0 0-16 0v34z"/>'},
 fr:{i:2,nl:'Frans',city:'Paris',code:'fr-FR',p:'M',c:'#4f9a86',ci:W,own:'français',ch:'àâçéèêîôùûœ',done:'Très bien !',
  art:'<path d="M47 0h6l3 34h4v5h-3l5 25h6v6h-4q6 18 20 30H66Q63 84 50 84T34 100H16q14-12 20-30h-4v-6h6l5-25h-3v-5h4z"/>'},
 de:{i:3,nl:'Duits',city:'Berlin',code:'de-DE',p:'U',c:'#b38437',ci:W,own:'Deutsch',ch:'äöüß',done:'Sehr gut!',
  art:'<path d="M0 100V52h4V42h26V32h40v10h26v10h4v48H90V56H78v44H68V56H56v44H44V56H32v44H22V56H10v44zM40 30l3-9h14l3 9z"/>'}};
/* ---------- Zones en metrolijnen (modules) ---------- */
const ZONES=[
{t:"Basis",l:[
 {id:"basis",t:"Eerste woorden",d:"Groeten, jezelf voorstellen en beleefd zijn",s:["Begroeten","Jezelf voorstellen","Beleefd zijn","Uitspraak","Als je het niet verstaat"]},
 {id:"l2",t:"Getallen en tijd",d:"Tellen, klokkijken en een afspraak maken",s:["Tot twintig","Grote getallen","Hoe laat is het?","Dagen en maanden","Iets afspreken"]},
 {id:"gram",t:"Zinnen bouwen",d:"Zelf korte zinnen en vragen maken",s:["Zijn","Hebben","De en een","Vragen stellen","Nee zeggen"]},
 {id:"l4",t:"Werkwoorden",d:"Vertellen wat je doet, deed en gaat doen",s:["Elke dag","Gaan, komen en doen","Kunnen, willen en moeten","Verleden tijd","Plannen maken"]}]},
{t:"Onderweg",l:[
 {id:"weg",t:"Metro, tram en bus",d:"Een kaartje kopen en de juiste halte vinden",s:["Kaartje kopen","Lijnen en haltes","In- en uitstappen","Abonnement","Staking en vertraging"]},
 {id:"l6",t:"De weg vragen",d:"Vragen waar iets is en het antwoord begrijpen",s:["Links en rechts","Plekken in de stad","Hoe ver is het?","Uitleg begrijpen","Verdwaald"]},
 {id:"l7",t:"Trein en vliegtuig",d:"Reizen vanaf het station en het vliegveld",s:["Op het station","Vertrek en perron","Op het vliegveld","Bagage","Trein gemist"]},
 {id:"l8",t:"Hotel en vakantie",d:"Inchecken, iets regelen en op pad gaan",s:["Inchecken","De kamer","Iets klopt niet","Bezienswaardigheden","Strand en natuur"]}]},
{t:"Eten en winkelen",l:[
 {id:"l9",t:"In de bar",d:"Koffie, ontbijt en een drankje bestellen",s:["Koffie bestellen","Ontbijt","Drankjes","Aperitivo","Betalen"]},
 {id:"eten",t:"In het restaurant",d:"Reserveren, bestellen en betalen",s:["Een tafel vragen","De kaart lezen","Bestellen","Dieet en allergie","De rekening"]},
 {id:"l11",t:"Boodschappen",d:"Alles vinden in de supermarkt en op de markt",s:["Groente en fruit","Brood, kaas en vlees","Hoeveelheden","In de supermarkt","Op de markt"]},
 {id:"l12",t:"Winkelen",d:"Kleding passen, afrekenen en ruilen",s:["Kleding","Maten en kleuren","Passen","Prijs en korting","Ruilen"]}]},
{t:"Wonen en werken",l:[
 {id:"wonen",t:"Kamer zoeken",d:"Reageren, bezichtigen en een huurcontract",s:["Soorten kamers","Reageren","Bezichtigen","Huur en kosten","Contract en borg"]},
 {id:"l14",t:"In huis",d:"Praten met huisgenoten en buren",s:["Kamers en spullen","Huisgenoten","Schoonmaken en afval","Iets is kapot","Buren"]},
 {id:"l15",t:"Regelzaken",d:"Bank, post, telefoon en gemeente",s:["Telefoon en internet","Bank","Post en pakketjes","Formulieren","Bij de gemeente"]},
 {id:"werk",t:"Stage en werk",d:"Je redden op kantoor en met collega's",s:["Eerste werkdag","Collega's","Vergaderen","Mailen en bellen","Hulp en feedback"]}]},
{t:"Mensen en vrije tijd",l:[
 {id:"klets",t:"Kletsen",d:"Gezellig praten over het weer en je weekend",s:["Het weer","Je weekend","Wat vind je leuk?","Reageren","Typisch Italiaans"]},
 {id:"l18",t:"Familie en vrienden",d:"Vertellen over jezelf en mensen om je heen",s:["Familie","Iemand beschrijven","Gevoelens","Uitnodigen","Feestdagen"]},
 {id:"l19",t:"Vrije tijd",d:"Praten over sport, muziek en uitgaan",s:["Sport","Muziek en film","Uitgaan","Kaartjes en musea","Hobby's"]},
 {id:"nood",t:"Gezondheid en nood",d:"Hulp vragen bij pijn, ziekte of verlies",s:["Bij de apotheek","Bij de dokter","Pijn en klachten","Iets kwijt of gestolen","Noodhulp"]}]}];
/* zachte kleuren met witte tekst: contrast minstens 3,3, daarom is tekst op kleur altijd extra vet */
const COL=['#d86d67', '#5d9a70', '#b38437', '#6690c5', '#9682cb', '#c37d4d', '#c77198', '#4d9898'].map(c=>[c,W]);
const LINES=ZONES.flatMap((z,i)=>z.l.map(l=>Object.assign(l,{z:i})));LINES.forEach((l,i)=>[l.c,l.ci]=COL[i%8]);
/* stationsnamen die per taal anders zijn: taal, lijn, station (vanaf 0) */
const EIGEN={es:{l9:{3:'Tapas'},klets:{4:'Typisch Spaans'}},fr:{l9:{3:'Apéro'},klets:{4:'Typisch Frans'}},de:{l9:{3:'Biergarten'},klets:{4:'Typisch Duits'}}};
