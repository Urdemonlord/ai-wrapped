/* ai-wrapped-engine.js — mesin AI Wrapped (V0.7).
   Diekstrak VERBATIM dari generator.html (baris utuh, tanpa refactor
   logika) oleh work/v07-engine/extract.py. Range sumber:
 *     1668-1682
 *     1683-1996
 *     1998-2019
 *     2021-2097
 *     2099-2108
 *     2110-2320
 *     2322-2390
 *     2706-2706
 *     2938-2938
 *     2944-3065
 *     3066-3187
 *     3189-3244
 *     3246-6288
   Pengecualian yang didokumentasikan (bukan refactor):
   - var MONTHS/DAYS di bawah adalah salinan verbatim baris 1657-1658
     generator.html; computeStats/computeStatsFast memakainya sebagai
     global telanjang, modul Node harus mandiri. Nilai identik.
   - Baris 2938 generator.html dipecah: `var SQL=null;` pindah ke sini,
     `var currentStats=DEMO,...` tetap di halaman.
   - Footer di akhir file (setSQL/getSQL + module.exports) adalah
     satu-satunya kode baru; di browser module undefined jadi no-op.
   - Guard module.exports yang sudah ada di dalam blok adapter
     (gemini, generic, ollama, lmstudio) tetap verbatim; footer di
     akhir menimpa module.exports dengan API lengkap.
   - adaptGeneric didefinisikan di dalam IIFE adapter generik; IIFE
     itu mengekspornya ke objek global (window/globalThis), jadi nama
     telanjangnya resolvable di footer, browser maupun Node.
   TANPA pembungkus scope (tanpa IIFE/ESM wrapper): halaman memanggil
   fungsi mesin sebagai global telanjang dan bootstrap assignment
   `SQL=s` harus mengenai `var SQL` yang sama saat di-inline.
*/
var MONTHS=["January","February","March","April","May","June","July","August","September","October","November","December"];
var DAYS=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
function fmtInt(n){return Math.round(n).toLocaleString("id-ID");}
function fmtTokens(n){
  if(n>=1e12)return (n/1e12).toFixed(1).replace(".",",")+"T";
  if(n>=1e9)return (n/1e9).toFixed(1).replace(".",",")+"B";
  if(n>=1e6)return (n/1e6).toFixed(1).replace(".",",")+"M";
  return fmtInt(n);
}
function parseTs(v){
  if(typeof v==="number")return new Date(v<1e12?v*1000:v);
  if(typeof v==="string"){
    if(/^\d+$/.test(v)){var n=+v;return new Date(n<1e12?n*1000:n);}
    var d=new Date(v);return d;
  }
  return new Date(NaN);
}
/* CLAUDE-ADAPTER-START */
// Adapter Claude (AI Wrapped V0.2) — fungsi murni, tanpa DOM, tanpa network.
// Kontrak DIAGNOSIS.md §3: adaptClaude(input, importId) -> {rows, report}.
// rows dalam bentuk row computeStats: {d:Date, model, provider, prompt, completion}.
// Isi prompt/completion TIDAK masuk schema (DATA-SCHEMA.md §2.4): teks hanya
// dipakai sesaat untuk estimasi token, lalu dibuang.
//
// INPUT (diputuskan worker ini, didokumentasikan di REPORT.md §5):
//   input = { files: { [basename]: string | Uint8Array } }
//   yaitu isi ekspor yang SUDAH di-flatten: pemanggil (engine, pemilik ZIP
//   reader, DIAGNOSIS.md §5) mengekstrak ZIP luar lalu ZIP bagian dalam
//   (conversations-000.zip, dst.) dan menyerahkan map nama-file -> isi.
//   Adapter tidak meng-unzip apa pun; ia hanya mem-parse JSON.
//   Map juga diterima sebagai Map<string, string|Uint8Array>.
//   File yang dicari (basename, case-insensitive):
//     - manifest*.json            (boleh tidak ada; kalau ada tapi JSON-nya
//                                  rusak -> throw, itu "manifest rusak")
//     - conversations(-N)?.json   (wajib ada minimal satu; boleh beberapa
//                                  bagian bernomor, digabung)
//     - usage.json                (opsional; lihat kasus token di bawah)
//
// STRUKTUR SUMBER (terverifikasi, REPORT.md §2):
//   conversations.json = array percakapan:
//     { uuid, name, summary?, model?, created_at, updated_at,
//       current_leaf_message_uuid?, project_uuid?, account?,
//       chat_messages: [{ uuid, text?, content?, sender:"human"|"assistant",
//                          index?, created_at, updated_at?,
//                          parent_message_uuid? }] }
//   - model = model yang DIPILIH per percakapan (field opsional, boleh
//     tidak ada). BUKAN model di balik tiap balasan (Hansard, "Review an
//     export in the app"). Percakapan tanpa model -> model null.
//   - provider = null selalu. Claude tidak mencatat provider; JANGAN isi
//     "anthropic" sebagai provider.
//   - chat_messages sudah urutan render, tapi mencakup SEMUA branch
//     (termasuk hasil regenerate). Bila current_leaf_message_uuid +
//     rantai parent_message_uuid lengkap, hanya jalur aktif yang dipakai;
//     pesan di branch lain dihitung skipped (branch_not_on_active_path).
//     Bila rantai tidak lengkap, fallback urutan array + catatan di report.
//   - timestamp per pesan: ISO 8601 string; aturan Postel lokal
//     (claudeParseTs, semantik sama dengan parseTs generator.html: epoch
//     detik/milidetik angka atau string digit, ISO Z / offset / tanpa Z /
//     spasi sebagai pemisah). Tak terbaca -> baris dibuang (skipped).
//
// TOKEN, DUA KASUS (REPORT.md §6):
//   (a) usage.json ADA dan valid -> actual. Bentuk yang diterima (FIELD
//       usage.json BELUM terverifikasi di ekspor nyata; takeoutday hanya
//       mengklaim "model, token counts, request timestamps" tanpa nama
//       field): array entri, atau objek dengan array di kunci usage /
//       entries / logs / requests / data. Per entri dibaca alias:
//         timestamp: timestamp | created_at | time | date
//         input:     input_tokens | prompt_tokens | inputTokens
//         output:    output_tokens | completion_tokens | outputTokens
//         total:     total_tokens | tokens
//       Entri valid = timestamp terbaca + minimal satu field token numerik
//       (>= 0, finite). Entri dicocokkan ke baris lewat timestamp: sama
//       persis (ms) dulu, lalu terdekat dalam 300 detik yang belum terpakai.
//       Bila bentuknya tidak sesuai ekspektasi (0 entri valid) -> JATUH ke
//       kasus (b) + dicatat di report, TIDAK dipakai diam-diam.
//       Sisi token yang hilang di satu entri valid diisi estimasi teks;
//       baris itu dihitung partial dan tokensAccuracy keseluruhan tetap
//       "estimated" kecuali SEMUA baris fully-actual.
//       Entri total-only (tanpa pisah input/output) mengikuti preseden
//       9Router (DATA-SCHEMA.md §6): seluruh total dihitung sebagai input,
//       output 0.
//   (b) usage.json TIDAK ADA / tidak valid -> estimated.
//       estimateTokens(text) = ceil(len(text)/4), len = String.length
//       (UTF-16 code units, deterministik). Prompt = teks pesan human
//       terakhir sebelum response itu; completion = teks response itu.
//       Hanya pesan human LANGSUNG sebelumnya, bukan seluruh riwayat
//       (menghindari double-counting konteks). Teks diambil dari msg.text,
//       atau gabungan blok content[] type "text" bila text tidak ada.
//       Rumus + contoh ada di REPORT.md §6.
//
// BIAYA: unavailable untuk personal. report.cost =
//   {amount:null, currency:null, accuracy:"unavailable"}. JANGAN 0.
//   Engine wajib mengisi st.costTotal = null + st.costAccuracy =
//   "unavailable" (DIAGNOSIS.md §3); adapter tidak menyentuh costTotal.
function claudeParseTs(v){
  if(typeof v==="number")return new Date(v<1e12?v*1000:v);
  if(typeof v==="string"){
    if(/^\d+$/.test(v)){var n=+v;return new Date(n<1e12?n*1000:n);}
    return new Date(v);
  }
  return new Date(NaN);
}
function claudeNum(v){
  if(typeof v==="number"&&isFinite(v)&&v>=0)return Math.floor(v);
  if(typeof v==="string"&&/^\d+(\.\d+)?$/.test(v.trim()))return Math.floor(+v);
  return null;
}
function claudePick(obj,keys){
  for(var i=0;i<keys.length;i++){
    if(obj!=null&&obj[keys[i]]!==undefined&&obj[keys[i]]!==null)return obj[keys[i]];
  }
  return undefined;
}
function claudeTextOf(msg){
  if(typeof msg.text==="string")return msg.text;
  if(Array.isArray(msg.content)){
    var parts=[];
    msg.content.forEach(function(b){
      if(b&&b.type==="text"&&typeof b.text==="string")parts.push(b.text);
    });
    if(parts.length)return parts.join("\n");
  }
  return "";
}
function claudeEstimateTokens(text){
  if(!text)return 0;
  return Math.ceil(text.length/4);
}
function claudeAsText(content){
  if(typeof content==="string")return content;
  if(content instanceof Uint8Array)return new TextDecoder("utf-8").decode(content);
  return null;
}
// Jalur aktif percakapan: jalan dari leaf lewat parent_message_uuid.
// Kembalikan array pesan jalur aktif, atau null bila rantai tak lengkap
// (pemanggil memakai urutan array). excluded = pesan di luar jalur.
function claudeActivePath(conv){
  var msgs=conv.chat_messages;
  var leaf=conv.current_leaf_message_uuid;
  if(typeof leaf!=="string"||!leaf)return null;
  var byId={};
  for(var i=0;i<msgs.length;i++){
    if(msgs[i]&&typeof msgs[i].uuid==="string")byId[msgs[i].uuid]=msgs[i];
  }
  if(!byId[leaf])return null;
  var path=[],seen={},cur=byId[leaf],guard=0;
  while(cur){
    if(seen[cur.uuid])return null; // siklus: rantai tidak tepercaya
    seen[cur.uuid]=true;
    path.push(cur);
    var parent=cur.parent_message_uuid;
    if(parent===null||parent===undefined)break;
    if(typeof parent!=="string"||!byId[parent])return null; // rantai putus
    cur=byId[parent];
    if(++guard>100000)return null;
  }
  path.reverse();
  return {path:path,excluded:msgs.length-path.length};
}
function claudeParseUsage(rawText){
  var parsed;
  try{parsed=JSON.parse(rawText);}catch(e){return {error:"usage.json is not valid JSON: "+e.message};}
  var arr=null;
  if(Array.isArray(parsed))arr=parsed;
  else if(parsed&&typeof parsed==="object"){
    var keys=["usage","entries","logs","requests","data"];
    for(var k=0;k<keys.length;k++){
      if(Array.isArray(parsed[keys[k]])){arr=parsed[keys[k]];break;}
    }
  }
  if(!arr)return {error:"usage.json is not an array and has no usage/entries/logs/requests/data key holding an array"};
  var entries=[],invalid=0;
  arr.forEach(function(e){
    if(!e||typeof e!=="object"){invalid++;return;}
    var d=claudeParseTs(claudePick(e,["timestamp","created_at","time","date"]));
    var inp=claudeNum(claudePick(e,["input_tokens","prompt_tokens","inputTokens"]));
    var out=claudeNum(claudePick(e,["output_tokens","completion_tokens","outputTokens"]));
    var tot=claudeNum(claudePick(e,["total_tokens","tokens"]));
    if(isNaN(d.getTime())||(inp===null&&out===null&&tot===null)){invalid++;return;}
    entries.push({ms:d.getTime(),model:(typeof e.model==="string"&&e.model.trim())?e.model.trim():null,
      input:inp,output:out,total:tot,used:false});
  });
  if(!entries.length)return {error:"usage.json contains no valid entries (needs a readable timestamp + at least one numeric token field)",invalid:invalid};
  return {entries:entries,invalid:invalid};
}
function adaptClaude(input,importId){
  var filesObj=(input&&input.files!==undefined)?input.files:input;
  var names=[];
  var get=function(name){
    if(filesObj instanceof Map)return filesObj.get(name);
    return filesObj?filesObj[name]:undefined;
  };
  if(filesObj instanceof Map){filesObj.forEach(function(_,k){names.push(k);});}
  else if(filesObj&&typeof filesObj==="object"){names=Object.keys(filesObj);}
  if(!names.length)throw new Error("adaptClaude: empty input, no Claude export file");
  var skippedMap={};
  function skip(reason,n){skippedMap[reason]=(skippedMap[reason]||0)+(n||1);}
  var notes=[];
  function base(n){var p=String(n).split("/").pop();return p;}
  // 1. Manifest: boleh tidak ada; kalau ada tapi rusak -> error jelas.
  var manifestName=null;
  names.forEach(function(n){if(/^manifest.*\.json$/i.test(base(n)))manifestName=n;});
  if(manifestName!==null){
    var mText=claudeAsText(get(manifestName));
    if(mText===null)throw new Error("adaptClaude: manifest "+manifestName+" is not text/Uint8Array");
    try{
      var mParsed=JSON.parse(mText);
      var mKeys=(mParsed&&typeof mParsed==="object")?Object.keys(mParsed):[];
      notes.push("manifest "+base(manifestName)+" read (top-level keys: "+(mKeys.join(", ")||"(empty)")+"); its contents are not used by the adapter except for JSON validation");
    }catch(e){throw new Error("adaptClaude: manifest "+manifestName+" is corrupt, JSON cannot be parsed: "+e.message);}
  }else{
    notes.push("no manifest in the input; continuing from conversations-*.json (Hansard accepts any ZIP without a manifest)");
  }
  // 2. conversations-*.json (boleh beberapa bagian bernomor).
  var convNames=names.filter(function(n){return /^conversations(-\d+)?\.json$/i.test(base(n));});
  if(!convNames.length){
    throw new Error("adaptClaude: no conversations.json in the export (files present: "+names.map(base).join(", ")+"). Make sure the contents of conversations-000.zip are included.");
  }
  convNames.sort();
  var conversations=[];
  convNames.forEach(function(n){
    var text=claudeAsText(get(n));
    if(text===null)throw new Error("adaptClaude: "+base(n)+" is not text/Uint8Array");
    var parsed;
    try{parsed=JSON.parse(text);}catch(e){throw new Error("adaptClaude: "+base(n)+" is corrupt, JSON cannot be parsed: "+e.message);}
    if(Array.isArray(parsed))conversations=conversations.concat(parsed);
    else if(parsed&&typeof parsed==="object"&&Array.isArray(parsed.conversations))conversations=conversations.concat(parsed.conversations);
    else if(parsed&&typeof parsed==="object"&&Array.isArray(parsed.chat_messages))conversations.push(parsed);
    else throw new Error("adaptClaude: "+base(n)+" shape is not recognized (expected an array of conversations, or an object with a conversations key)");
  });
  notes.push(convNames.map(base).join(", ")+" dibaca: "+conversations.length+" percakapan");
  // 3. usage.json (opsional): kasus (a) actual vs (b) estimated.
  var usageName=null;
  names.forEach(function(n){if(/^usage\.json$/i.test(base(n)))usageName=n;});
  var usageMode="absent",usagePool=[],usageInvalid=0,usageMatched=0,usageUnused=0;
  if(usageName!==null){
    var uText=claudeAsText(get(usageName));
    if(uText===null)throw new Error("adaptClaude: usage.json is not text/Uint8Array");
    var uRes=claudeParseUsage(uText);
    if(uRes.error){
      usageMode="unusable";
      notes.push("usage.json EXISTS but is unused ("+uRes.error+"); tokens fall back to estimated (case b). Invalid entries: "+(uRes.invalid||0));
    }else{
      usageMode="actual";
      usagePool=uRes.entries;
      usageInvalid=uRes.invalid||0;
      notes.push("usage.json is used as actual: "+usagePool.length+" entri valid, "+usageInvalid+" invalid entries skipped");
    }
  }else{
    notes.push("usage.json is NOT in the export; tokens estimated from text (case b)");
  }
  function matchUsage(ms){
    if(usageMode!=="actual")return null;
    var best=null,bestDiff=Infinity;
    for(var i=0;i<usagePool.length;i++){
      var e=usagePool[i];
      if(e.used)continue;
      var diff=Math.abs(e.ms-ms);
      if(diff===0){e.used=true;return e;}
      if(diff<bestDiff){bestDiff=diff;best=e;}
    }
    if(best&&bestDiff<=300000){best.used=true;return best;}
    return null;
  }
  // 4. Percakapan -> baris. Satu response asisten = 1 request = 1 row.
  var rows=[],modelMissingConv=0,allFullyActual=true;
  conversations.forEach(function(conv){
    if(!conv||typeof conv!=="object"){skip("conversation_not_object",1);return;}
    var model=(typeof conv.model==="string"&&conv.model.trim())?conv.model.trim():null;
    if(model===null)modelMissingConv++;
    if(!Array.isArray(conv.chat_messages)){skip("conversation_without_messages",1);return;}
    var msgs=conv.chat_messages,active=claudeActivePath(conv);
    if(active){
      if(active.excluded>0)skip("branch_not_on_active_path",active.excluded);
      msgs=active.path;
    }else if(typeof conv.current_leaf_message_uuid==="string"&&conv.current_leaf_message_uuid){
      notes.push("percakapan "+(conv.uuid||"(no uuid)")+": parent/leaf chain is incomplete, array order is used (all branches count)");
    }
    var lastHumanText="";
    msgs.forEach(function(msg){
      if(!msg||typeof msg!=="object"){skip("message_not_object",1);return;}
      var sender=msg.sender||msg.role;
      if(sender==="human"||sender==="user"){lastHumanText=claudeTextOf(msg);return;}
      if(sender!=="assistant")return; // peran lain (tool/system) bukan request
      var d=claudeParseTs(claudePick(msg,["created_at","updated_at","timestamp"]));
      if(isNaN(d.getTime())){skip("unparsable_timestamp",1);return;}
      var aText=claudeTextOf(msg);
      var prompt,completion,fullyActual=false;
      var u=matchUsage(d.getTime());
      if(u){
        usageMatched++;
        if(u.input!==null&&u.output!==null){prompt=u.input;completion=u.output;fullyActual=true;}
        else if(u.total!==null&&u.input===null&&u.output===null){prompt=u.total;completion=0;fullyActual=true;}
        else{
          prompt=(u.input!==null)?u.input:claudeEstimateTokens(lastHumanText);
          completion=(u.output!==null)?u.output:claudeEstimateTokens(aText);
        }
      }else{
        prompt=claudeEstimateTokens(lastHumanText);
        completion=claudeEstimateTokens(aText);
      }
      if(!fullyActual)allFullyActual=false;
      rows.push({d:d,model:model,provider:null,prompt:prompt,completion:completion});
    });
  });
  if(usageMode==="actual"){
    usageUnused=usagePool.filter(function(e){return !e.used;}).length;
    if(usageUnused>0)notes.push("usage.json: "+usageUnused+" entries match no rows (unused)");
  }
  var tokensAccuracy=(usageMode==="actual"&&rows.length>0&&allFullyActual)?"actual":"estimated";
  if(modelMissingConv>0)notes.push(modelMissingConv+" conversations without a model field -> model null (shown as unknown in aggregates)");
  notes.push("provider null in all rows: Claude does not record a provider; Routing Flow / Provider Wars are not available for this dataset (DIAGNOSIS.md §4)");
  notes.push("cost unavailable for personal: amount null, currency null (DO NOT use 0)");
  var skipped=Object.keys(skippedMap).sort().map(function(r){return {reason:r,count:skippedMap[r]};});
  var report={
    platform:"claude",
    importId:(importId===undefined||importId===null)?null:String(importId),
    records:rows.length,
    skipped:skipped,
    notes:notes,
    tokensAccuracy:tokensAccuracy,
    usageMode:usageMode,
    usageMatched:usageMatched,
    usageUnused:usageUnused,
    conversations:conversations.length,
    modelMissingConversations:modelMissingConv,
    cost:{amount:null,currency:null,accuracy:"unavailable"}
  };
  return {rows:rows,report:report};
}
/* CLAUDE-ADAPTER-END */
function keyOf(d){return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");}
function shortLabel(s){
  s=String(s==null?"unknown":s);
  return s.length>22?s.slice(0,21)+"\u2026":s;
}
function topList(map,total,n){
  var arr=Object.keys(map).map(function(k){return {k:k,v:map[k]};});
  arr.sort(function(a,b){return b.v-a.v;});
  var top=arr.slice(0,n),rest=arr.slice(n).reduce(function(s,x){return s+x.v;},0);
  if(rest>0)top.push({k:"Other",v:rest});
  var sum=top.reduce(function(s,x){return s+x.v;},0);
  top.forEach(function(x){x.pct=Math.round(x.v/total*100);});
  var diff=100-top.reduce(function(s,x){return s+x.pct;},0);
  if(top.length)top[top.length-1].pct+=diff;
  return top;
}
function powerFor(hour){
  if(hour>=21||hour<5)return "Night Shift";
  if(hour>=5&&hour<11)return "Early Bird";
  if(hour>=11&&hour<17)return "Day Grind";
  return "Golden Hour";
}
/* PERSONALITY-ENGINE-START */
// Mesin AI Personality: fungsi murni, tanpa DOM. Aturan klasifikasi, rumus,
// dan ambang didokumentasikan di work/personality-engine/REPORT.md §4.
// Skor ternormalisasi 0-1 tiap arketipe; primary = skor tertinggi,
// secondary = skor tertinggi kedua bila selisih <= 0.10.
// Kasus kosong (total <= 0): semua skor 0, primary/secondary null.
var PERSONALITY_ARCHETYPES={
  nightOwl:{name:"THE NIGHT OWL",headline:"Most alive when the world sleeps.",blurb:"Your peak hour is late at night, when most people have logged off. The quiet hours are when you and the models do your best work."},
  modelHunter:{name:"THE MODEL HUNTER",headline:"Always trying the next model.",blurb:"You tried {n} different models this year, and new releases do not stay new around you for long. Every model gets a fair trial."},
  tokenBeast:{name:"THE TOKEN BEAST",headline:"A serious appetite for tokens.",blurb:"You burned through billions of tokens this year. Your prompts are long, your context is deep, and the models feel it."},
  routingMaster:{name:"THE ROUTING MASTER",headline:"Every request finds its best route.",blurb:"You spread your work across many providers instead of leaning on one. Routing is not an accident for you, it is the workflow."},
  powerUser:{name:"THE POWER USER",headline:"Relentless, day after day.",blurb:"Tens of thousands of requests in a year is not a hobby. AI is part of how you work, every single day."},
  specialist:{name:"THE SPECIALIST",headline:"One model, mastered.",blurb:"You found the model that fits and stuck with it. While others keep sampling, you keep shipping with your favorite."},
  explorer:{name:"THE EXPLORER",headline:"Everywhere, all at once.",blurb:"Models, providers, late nights, you cover the whole map. No single corner of the AI ecosystem is unfamiliar to you."}
};
// Urutan tie-break deterministik (arbitrer, tertulis di REPORT.md §4.2).
var PERSONALITY_ORDER=["nightOwl","modelHunter","tokenBeast","routingMaster","powerUser","specialist","explorer"];
function personalityClamp(v){return Math.max(0,Math.min(1,v));}
function personalityRound(v){return Math.round(v*10000)/10000;}
function computePersonality(s){
  var total=s.total||0;
  var tokens=s.tokens||0;
  var peakHour=(typeof s.peakHour==="number")?s.peakHour:0;
  var uniqueModels=s.uniqueModels||0;
  var uniqueProviders=s.uniqueProviders||0;
  var topModelShare=(s.models&&s.models[0])?s.models[0].pct/100:0;
  // Top provider NYATA: label "unknown" bukan provider (DATA-SCHEMA §8);
  // bila tidak ada provider nyata, share = 0 (kontrak DIAGNOSIS §4).
  // Satu choke point untuk semua produsen stats (computeStats,
  // computeStatsFast, DEMO, manual): DEMO tidak berubah karena
  // providers[0]-nya "opencode" (nyata). Lihat REPORT.md §3.
  var topProviderShare=0;
  if(s.providers)for(var pi=0;pi<s.providers.length;pi++){
    if(s.providers[pi].k!=="unknown"){topProviderShare=s.providers[pi].pct/100;break;}
  }
  var nightShare=(typeof s.nightShare==="number")?s.nightShare:null;
  var facts={peakHour:peakHour,uniqueModels:uniqueModels,uniqueProviders:uniqueProviders,topModelShare:topModelShare,topProviderShare:topProviderShare,total:total,totalTokens:tokens};
  var peakNight=(peakHour>=21||peakHour<5)?1:0;
  var modelDiv=personalityClamp(Math.log(Math.max(uniqueModels,1))/Math.log(200));
  var provDiv=personalityClamp(Math.log(Math.max(uniqueProviders,1))/Math.log(20));
  var nightOwl;
  if(nightShare===null){nightOwl=peakNight?0.65:0.15;}
  else{nightOwl=0.5*peakNight+0.5*personalityClamp(nightShare/0.5);}
  var scores={
    nightOwl:nightOwl,
    modelHunter:modelDiv,
    tokenBeast:personalityClamp(Math.log(tokens/1000000)/Math.LN10/4),
    routingMaster:0.5*provDiv+0.5*topProviderShare,
    powerUser:personalityClamp(total/100000),
    specialist:personalityClamp((topModelShare-0.15)/0.65),
    explorer:0.6*modelDiv+0.4*provDiv
  };
  var rounded={};
  PERSONALITY_ORDER.forEach(function(k){rounded[k]=personalityRound(scores[k]);});
  if(total<=0){
    var zero={};
    PERSONALITY_ORDER.forEach(function(k){zero[k]=0;});
    return {primary:null,secondary:null,scores:zero,facts:facts};
  }
  var bestKey=null,bestScore=-1,secondKey=null,secondScore=-1;
  PERSONALITY_ORDER.forEach(function(k){
    if(scores[k]>bestScore){secondKey=bestKey;secondScore=bestScore;bestKey=k;bestScore=scores[k];}
    else if(scores[k]>secondScore){secondKey=k;secondScore=scores[k];}
  });
  function entry(key){
    var a=PERSONALITY_ARCHETYPES[key];
    return {key:key,name:a.name,headline:a.headline,blurb:a.blurb.replace("{n}",String(uniqueModels)),score:personalityRound(scores[key])};
  }
  var primary=entry(bestKey);
  var secondary=null;
  if(secondKey!==null&&bestScore-secondScore<=0.10){
    var s2=entry(secondKey);
    secondary={key:s2.key,name:s2.name,score:s2.score};
  }
  return {primary:primary,secondary:secondary,scores:rounded,facts:facts};
}
/* PERSONALITY-ENGINE-END */
/* Power Level kartu = nama arketipe utama computePersonality (work/power-align).
   Satu-satunya pemakai powerFor yang tersisa adalah fallback kasus kosong
   (computePersonality mengembalikan primary null bila total <= 0): di situ
   tidak ada data untuk personality, jadi label jam puncak adalah jawaban
   yang jujur, bukan arketipe karangan. */
function powerFromPersonality(s){
  var p=(typeof computePersonality==="function")?computePersonality(s):null;
  if(p&&p.primary&&p.primary.name)return p.primary.name;
  return powerFor((typeof s.peakHour==="number")?s.peakHour:0);
}
/* CHATGPT-ADAPTER-START */
// Adapter ChatGPT untuk AI Wrapped V0.2 (worker v02-chatgpt).
// Fungsi murni: adaptChatGPT(input, importId) -> {rows, report}.
// rows dalam bentuk row computeStats: {d:Date, model, provider, prompt, completion}.
// Kontrak: DIAGNOSIS.md §3. Isi prompt/completion TIDAK masuk schema, hanya
// dipakai untuk estimasi token lalu dibuang (DATA-SCHEMA.md §2 aturan 4).
// Blok ini disisipkan ke generator.html oleh patch.py sebelum computeStats;
// nama-nama berprefix chatgpt* supaya tidak bentrok dengan kode yang ada.
// Versi standalone file ini dipakai check-chatgpt.js lewat vm (tanpa DOM).

// Estimasi token, rumus (lihat REPORT.md §4):
//   tokens(text) = 0 bila teks kosong, selain itu ceil(len(text) / 4),
//   len = jumlah unit kode UTF-16 (String.length).
// Aturan kasar "1 token ~ 4 karakter" (OpenAI). Deterministik, O(n), murah.
// Bukan klaim akurat: teks Indonesia/kode/CJK bisa menyimpang; hasil selalu
// berlabel estimated oleh engine (tokensAccuracy="estimated").
function chatgptEstimateTokens(text){
  if(!text)return 0;
  return Math.ceil(text.length/4);
}

// Cerminan parseTs generator.html (baris 1655): epoch detik/milidetik sebagai
// number atau string digit, sisanya new Date(v). Tambahan defensif adapter:
// create_time 0 / null / "" dianggap tak terbaca (bukan tanggal pesan yang
// masuk akal), bukan 1970-01-01.
function chatgptParseTs(v){
  if(v===null||v===undefined||v===""||v===0)return new Date(NaN);
  if(typeof v==="number")return new Date(v<1e12?v*1000:v);
  if(typeof v==="string"){
    if(/^\d+$/.test(v)){var n=+v;return new Date(n<1e12?n*1000:n);}
    return new Date(v);
  }
  return new Date(NaN);
}

// Ambil teks dari message.content. Bentuk yang ditangani:
// content.parts = [string, ...] (bentuk umum); elemen objek dengan .text
// string ikut dipakai; elemen lain diabaikan. content berupa string langsung
// juga diterima. content_type apa pun ("text", "code", ...) dihitung sebagai
// teks untuk estimasi; tidak ada pemisahan per content_type.
function chatgptExtractText(message){
  if(!message||!message.content)return "";
  var c=message.content;
  if(typeof c==="string")return c;
  if(!c.parts||!Array.isArray(c.parts))return "";
  var out=[];
  for(var i=0;i<c.parts.length;i++){
    var p=c.parts[i];
    if(typeof p==="string")out.push(p);
    else if(p&&typeof p.text==="string")out.push(p.text);
  }
  return out.join("");
}

// Model per pesan asisten: metadata.model_slug dulu, lalu
// metadata.resolved_model_slug, lalu metadata.model. Hilang semua -> null.
// SENGAJA tidak fallback ke conversation.default_model_slug: itu model
// default percakapan, bukan model di balik tiap balasan, dan bisa salah
// atribusikan bila model diganti di tengah percakapan.
function chatgptModelOf(message){
  if(!message||!message.metadata)return null;
  var md=message.metadata;
  if(typeof md.model_slug==="string"&&md.model_slug!=="")return md.model_slug;
  if(typeof md.resolved_model_slug==="string"&&md.resolved_model_slug!=="")return md.resolved_model_slug;
  if(typeof md.model==="string"&&md.model!=="")return md.model;
  return null;
}

function chatgptRoleOf(message){
  if(!message||!message.author)return null;
  return message.author.role||null;
}

// Normalisasi input ke array percakapan. Bentuk yang diterima:
// - string: teks JSON (conversations.json utuh).
// - array objek: isi conversations.json (array percakapan).
// - array berisi array: gabungan file JSON bernomor (conversations-000.json,
//   conversations-001.json, ...) yang sudah digabung pemanggil; tiap elemen
//   adalah satu file bernomor berisi array percakapan. ZIP extraction bukan
//   tugas adapter ini (lihat REPORT.md §6); pemanggil mengekstrak entri
//   conversations*.json lalu menggabungkan array-nya sebelum memanggil.
// - objek: {conversations:[...]} atau satu objek percakapan ({mapping}).
// Selain itu -> Error jelas. JSON rusak -> Error jelas, bukan dataset kosong.
function chatgptNormalizeInput(input){
  var data=input;
  if(typeof input==="string"){
    try{data=JSON.parse(input);}
    catch(e){throw new Error("ChatGPT: JSON is not valid: "+e.message);}
  }
  if(Array.isArray(data)){
    if(data.length&&data.every(function(x){return Array.isArray(x);})){
      var merged=[];
      data.forEach(function(arr){merged=merged.concat(arr);});
      return merged;
    }
    return data;
  }
  if(data&&typeof data==="object"){
    if(Array.isArray(data.conversations))return data.conversations;
    if(data.mapping&&typeof data.mapping==="object")return [data];
  }
  throw new Error("ChatGPT: input shape is not recognized, expected conversations.json text/array or a combination of numbered JSON files");
}

// Jalur current path: dari current_node naik lewat parent sampai root, lalu
// dibalik. Bila current_node hilang/rusak, fallback ke leaf (node tanpa
// children) dengan create_time valid terbaru; bila tidak ada leaf valid,
// percakapan di-skip (alasan no_current_node). Fallback ini dicatat di notes.
function chatgptCurrentPath(conv){
  var mapping=conv.mapping;
  var start=conv.current_node;
  if(typeof start!=="string"||!start||!mapping[start]){
    var leaves=Object.keys(mapping).filter(function(id){
      var n=mapping[id];
      return n&&(!n.children||n.children.length===0);
    });
    var best=null,bestMs=-Infinity;
    leaves.forEach(function(id){
      var m=mapping[id]&&mapping[id].message;
      if(!m)return;
      var d=chatgptParseTs(m.create_time);
      var ms=d.getTime();
      if(!isNaN(ms)&&ms>bestMs){bestMs=ms;best=id;}
    });
    if(!best)return {path:null,fallback:false};
    return {path:chatgptWalkPath(mapping,best),fallback:true};
  }
  return {path:chatgptWalkPath(mapping,start),fallback:false};
}

function chatgptWalkPath(mapping,start){
  var chain=[],seen={},id=start,guard=0;
  while(id&&mapping[id]&&!seen[id]&&guard<100000){
    seen[id]=true;chain.push(id);guard++;
    id=mapping[id].parent;
  }
  chain.reverse();
  return chain;
}

function adaptChatGPT(input,importId){
  // importId diterima sesuai kontrak adaptXxx(input, importId) tapi tidak
  // dipakai per row: bentuk row computeStats tidak membawa import_id; engine
  // mencatatnya di st.importReport / envelope dataset (DIAGNOSIS.md §3).
  void importId;
  var convs=chatgptNormalizeInput(input);
  var rows=[];
  var skippedMap={};
  function skip(reason){skippedMap[reason]=(skippedMap[reason]||0)+1;}
  var notes=[];
  var unansweredUsers=0;
  var fallbackConvs=0;
  convs.forEach(function(conv){
    if(!conv||typeof conv!=="object"){skip("invalid_conversation");return;}
    if(!conv.mapping||typeof conv.mapping!=="object"){skip("no_mapping");return;}
    var got=chatgptCurrentPath(conv);
    if(!got.path){skip("no_current_node");return;}
    if(got.fallback){
      fallbackConvs++;
      notes.push("Percakapan "+(conv.id||"?")+": current_node is missing/corrupt, falling back to the newest leaf.");
    }
    var onPath={};
    got.path.forEach(function(id){onPath[id]=true;});
    // Pesan di luar current path (branch edit/regenerate) dihitung, tidak
    // pernah jadi row. Hanya pesan user/asisten yang dihitung; node root
    // (message null) bukan pesan.
    Object.keys(conv.mapping).forEach(function(id){
      if(onPath[id])return;
      var m=conv.mapping[id]&&conv.mapping[id].message;
      if(!m)return;
      var r=chatgptRoleOf(m);
      if(r==="user"||r==="assistant")skip("branch_off_current_path");
    });
    var pending=[];
    got.path.forEach(function(id){
      var node=conv.mapping[id];
      if(!node||!node.message)return;
      var msg=node.message;
      var role=chatgptRoleOf(msg);
      if(role==="user"){
        pending.push(chatgptExtractText(msg));
        return;
      }
      if(role!=="assistant")return; // system/tool/dll: diabaikan, bukan row.
      var promptText=pending.join("\n");
      pending=[];
      var d=chatgptParseTs(msg.create_time);
      if(isNaN(d.getTime())){skip("unreadable_timestamp");return;}
      rows.push({
        d:d,
        model:chatgptModelOf(msg),
        provider:null, // ChatGPT tidak mencatat provider; JANGAN isi "openai"
        // (itu platform, bukan provider di schema ini). Lihat REPORT.md §3.
        prompt:chatgptEstimateTokens(promptText),
        completion:chatgptEstimateTokens(chatgptExtractText(msg))
      });
    });
    unansweredUsers+=pending.length;
  });
  if(unansweredUsers>0){
    notes.push(unansweredUsers+" user messages at the end of the current path without an assistant reply do not become rows.");
  }
  if(fallbackConvs>0){
    notes.push(fallbackConvs+" conversations use the newest-leaf fallback because current_node is missing/corrupt.");
  }
  notes.push("Token estimated from text (ceil(characters/4)); cost unavailable (flat subscription, the export records no cost).");
  notes.push("Provider null in all rows: ChatGPT does not record a provider.");
  var skipped=Object.keys(skippedMap).map(function(k){return {reason:k,count:skippedMap[k]};});
  return {rows:rows,report:{platform:"chatgpt",records:rows.length,skipped:skipped,notes:notes}};
}
/* CHATGPT-ADAPTER-END */
/* V0.3: satu baris boleh mewakili N request (r.requests, OpenRouter
   agregat harian). Semua hitungan jumlah memakai reqCount(r) (default 1);
   promptSum/compSum/maxPrompt tetap jumlah per baris. */
function reqCount(r){return (typeof r.requests==="number"&&isFinite(r.requests)&&r.requests>0)?Math.floor(r.requests):1;}
function computeStats(rows){
  var byYear={};
  rows.forEach(function(r){var y=r.d.getFullYear();byYear[y]=(byYear[y]||0)+reqCount(r);});
  var year=+Object.keys(byYear).sort(function(a,b){return byYear[b]-byYear[a];})[0];
  var rs=rows.filter(function(r){return r.d.getFullYear()===year;});
  var total=0,promptSum=0,compSum=0,maxPrompt=0;
  var months=[0,0,0,0,0,0,0,0,0,0,0,0],hours=[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0];
  var daily={},models={},providers={};
  rs.forEach(function(r){
    var nq=reqCount(r);
    total+=nq;
    promptSum+=r.prompt;compSum+=r.completion;
    if(r.prompt>maxPrompt)maxPrompt=r.prompt;
    months[r.d.getMonth()]+=nq;
    hours[r.d.getHours()]+=nq;
    var k=keyOf(r.d);daily[k]=(daily[k]||0)+nq;
    var m=r.model==null||r.model===""?"unknown":r.model;
    var p=r.provider==null||r.provider===""?"unknown":r.provider;
    models[m]=(models[m]||0)+nq;
    providers[p]=(providers[p]||0)+nq;
  });
  var provModelMap={};
  rs.forEach(function(r){
    var m=r.model==null||r.model===""?"unknown":r.model;
    var p=r.provider==null||r.provider===""?"unknown":r.provider;
    var k=p+"\u0000"+m;
    provModelMap[k]=(provModelMap[k]||0)+reqCount(r);
  });
  var provModel=Object.keys(provModelMap).map(function(k){var parts=k.split("\u0000");return {p:parts[0],m:parts[1],v:provModelMap[k]};});
  provModel.sort(function(a,b){return b.v-a.v;});
  provModel=provModel.slice(0,10);
  var dates=Object.keys(daily).sort();
  var streak=0,cur=0,prev=null;
  dates.forEach(function(k){
    var dt=new Date(k+"T00:00:00");
    if(prev&& (dt-prev)/86400000===1)cur++;else cur=1;
    streak=Math.max(streak,cur);prev=dt;
  });
  var bestDayK=dates.reduce(function(a,b){return daily[b]>daily[a]?b:a;},dates[0]);
  var bestDayD=new Date(bestDayK+"T00:00:00");
  var bestMonthI=months.indexOf(Math.max.apply(null,months));
  var peakHour=hours.indexOf(Math.max.apply(null,hours));
  var days=[];
  var d=new Date(year,0,1),end=new Date(year,11,31);
  while(d<=end){days.push(daily[keyOf(d)]||0);d.setDate(d.getDate()+1);}
  var st={
    source:"sqlite",costTotal:0,
    year:year,total:total,promptSum:promptSum,compSum:compSum,
    tokens:promptSum+compSum,maxPrompt:maxPrompt,
    avgPrompt:total?Math.round(promptSum/total):0,
    months:months,streak:streak,activeDays:dates.length,
    bestMonth:MONTHS[bestMonthI],bestMonthCount:months[bestMonthI],
    bestDay:DAYS[bestDayD.getDay()],bestDayDate:bestDayK,bestDayCount:daily[bestDayK],
    peakHour:peakHour,power:"", // diisi powerFromPersonality() di bawah
    nightShare:total?((hours[21]+hours[22]+hours[23]+hours[0]+hours[1]+hours[2]+hours[3]+hours[4])/total):0,
    uniqueModels:Object.keys(models).filter(function(k){return k!=="unknown";}).length,
    uniqueProviders:Object.keys(providers).filter(function(k){return k!=="unknown";}).length,
    models:topList(models,total,5),providers:topList(providers,total,5),
    hours:hours,provModel:provModel,
    dailyDays:days,startWeekday:new Date(year,0,1).getDay(),
    firstDate:dates[0],lastDate:dates[dates.length-1]
  };
  st.power=powerFromPersonality(st);
  return st;
}
var ADAPTER_STATUS={"9router":"live","chatgpt":"live","claude":"live","opencode":"live","gemini":"live","codex":"live","cursor":"live","ollama":"live","openrouter":"live","litellm":"live","claudecode":"live","lmstudio":"live","generic":"live"};
var SQL=null;
/* --- Optimasi parse (work/parse-opt) ---
   Diagnosis terukur (probe-phase*.json di work/parse-opt, TZ Asia/Jakarta,
   db-big.db 73.531 baris): parseDB baseline 494-622ms hangat (784-1.075ms
   cold via upload di sandbox ini); pecahannya: SELECT + materialisasi
   sql.js ~172-212ms, .map parseTs + .filter ~32-109ms, computeStats
   ~55-76ms. 'localtime' di SQLite/sql.js mahal (~220-316ms/73k baris,
   probe-phase4), strftime UTC murah (~10ms overhead). Jadi epoch-ms
   dihitung di SQL (strftime tanpa 'localtime'), bucketing waktu lokal
   tetap di JS lewat satu Date yang dipakai ulang (semantik lokal persis
   baseline, incl. DST dan quirk streak di transisi DST). Agregasi sekali
   jalan per tahun (bukan 4 pass computeStats). Baris yang tidak bisa
   di-epoch-kan SQL (NULL, ISO tanpa Z/offset, string desimal, format
   aneh) -> parseDBSlow (badan parseDB baseline verbatim), jadi hasil
   byte-identik atau error yang sama. */
function fastEpochExpr(tsExpr){
  var t=tsExpr;
  return "(CASE "+
    "WHEN typeof("+t+")='text' AND (instr("+t+",'Z')>0 OR instr("+t+",'z')>0) THEN CAST(strftime('%s',"+t+") AS INTEGER)*1000 "+
    "WHEN typeof("+t+") IN ('integer','real') THEN CASE WHEN "+t+"<1000000000000 THEN "+t+"*1000 ELSE "+t+" END "+
    "WHEN typeof("+t+")='text' AND length("+t+")>0 AND "+t+" NOT GLOB '*[^0-9]*' THEN CASE WHEN CAST("+t+" AS INTEGER)<1000000000000 THEN CAST("+t+" AS INTEGER)*1000 ELSE CAST("+t+" AS INTEGER) END "+
    "WHEN typeof("+t+")='text' AND (instr(substr("+t+",11),'+')>0 OR instr(substr("+t+",11),'-')>0) THEN CAST(strftime('%s',"+t+") AS INTEGER)*1000 "+
    "ELSE NULL END)";
}
function computeStatsFast(vals,costTotal){
  var D=new Date();
  var buckets={};
  var i,v,ms,y,b;
  for(i=0;i<vals.length;i++){
    v=vals[i];ms=v[0];
    if(ms===null||ms===undefined)return null;
    D.setTime(ms);
    y=D.getFullYear();
    b=buckets[y];
    if(!b){b=buckets[y]={total:0,promptSum:0,compSum:0,maxPrompt:0,
      months:[0,0,0,0,0,0,0,0,0,0,0,0],hours:[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
      daily:{},models:{},providers:{},provModelMap:{}};}
    var mo=D.getMonth(),da=D.getDate(),h=D.getHours();
    var prompt=+v[3]||0,comp=+v[4]||0,tok=+v[5]||0;
    if(!prompt&&!comp&&tok){prompt=tok;}
    b.total++;
    b.promptSum+=prompt;b.compSum+=comp;
    if(prompt>b.maxPrompt)b.maxPrompt=prompt;
    b.months[mo]++;
    b.hours[h]++;
    var dk=y*10000+(mo+1)*100+da;
    b.daily[dk]=(b.daily[dk]||0)+1;
    var m=v[1]==null||v[1]===""?"unknown":v[1];
    var p=v[2]==null||v[2]===""?"unknown":v[2];
    b.models[m]=(b.models[m]||0)+1;
    b.providers[p]=(b.providers[p]||0)+1;
    var k=p+"\u0000"+m;
    b.provModelMap[k]=(b.provModelMap[k]||0)+1;
  }
  var byYear={};
  Object.keys(buckets).forEach(function(k){byYear[k]=buckets[k].total;});
  var year=+Object.keys(byYear).sort(function(a,b){return byYear[b]-byYear[a];})[0];
  b=buckets[year];
  var total=b.total,promptSum=b.promptSum,compSum=b.compSum,maxPrompt=b.maxPrompt;
  var months=b.months,hours=b.hours,daily=b.daily,models=b.models,providers=b.providers;
  var provModel=Object.keys(b.provModelMap).map(function(k){var parts=k.split("\u0000");return {p:parts[0],m:parts[1],v:b.provModelMap[k]};});
  provModel.sort(function(a,b){return b.v-a.v;});
  provModel=provModel.slice(0,10);
  var dates=Object.keys(daily).sort();
  var streak=0,cur=0,prev=null;
  dates.forEach(function(k){
    var dt=new Date(+k.slice(0,4),+k.slice(4,6)-1,+k.slice(6,8));
    if(prev&&(dt-prev)/86400000===1)cur++;else cur=1;
    streak=Math.max(streak,cur);prev=dt;
  });
  function dayStr(k){return k.slice(0,4)+"-"+k.slice(4,6)+"-"+k.slice(6,8);}
  var bestDayK=dates.reduce(function(a,b){return daily[b]>daily[a]?b:a;},dates[0]);
  var bestDayD=new Date(+bestDayK.slice(0,4),+bestDayK.slice(4,6)-1,+bestDayK.slice(6,8));
  var bestMonthI=months.indexOf(Math.max.apply(null,months));
  var peakHour=hours.indexOf(Math.max.apply(null,hours));
  var days=[];
  var d=new Date(year,0,1),end=new Date(year,11,31);
  while(d<=end){days.push(daily[d.getFullYear()*10000+(d.getMonth()+1)*100+d.getDate()]||0);d.setDate(d.getDate()+1);}
  var st={
    source:"sqlite",costTotal:costTotal,
    year:year,total:total,promptSum:promptSum,compSum:compSum,
    tokens:promptSum+compSum,maxPrompt:maxPrompt,
    avgPrompt:total?Math.round(promptSum/total):0,
    months:months,streak:streak,activeDays:dates.length,
    bestMonth:MONTHS[bestMonthI],bestMonthCount:months[bestMonthI],
    bestDay:DAYS[bestDayD.getDay()],bestDayDate:dayStr(bestDayK),bestDayCount:daily[bestDayK],
    peakHour:peakHour,power:"",
    nightShare:total?((hours[21]+hours[22]+hours[23]+hours[0]+hours[1]+hours[2]+hours[3]+hours[4])/total):0,
    uniqueModels:Object.keys(models).filter(function(k){return k!=="unknown";}).length,
    uniqueProviders:Object.keys(providers).filter(function(k){return k!=="unknown";}).length,
    models:topList(models,total,5),providers:topList(providers,total,5),
    hours:hours,provModel:provModel,
    dailyDays:days,startWeekday:new Date(year,0,1).getDay(),
    firstDate:dayStr(dates[0]),lastDate:dayStr(dates[dates.length-1])
  };
  st.power=powerFromPersonality(st);
  return st;
}
/* Badan parseDB baseline verbatim, dipakai sebagai fallback bila ada satu
   saja baris yang epoch-nya NULL (format timestamp di luar CASE cepat)
   atau query cepat gagal. */
function parseDBSlow(db,sel){
  var res=db.exec("SELECT "+sel.join(",")+" FROM usageHistory");
  if(!res.length||!res[0].values.length)throw new Error("usageHistory is empty, no requests are recorded.");
  var costTotal=0;
  var all=res[0].values.map(function(r){
    var d=parseTs(r[0]);
    var prompt=+r[3]||0,comp=+r[4]||0,tok=+r[5]||0;
    if(!prompt&&!comp&&tok){prompt=tok;}
    costTotal+=(+r[6]||0);
    return {d:d,model:r[1]==null?"unknown":String(r[1]),provider:r[2]==null?"unknown":String(r[2]),prompt:prompt,completion:comp};
  });
  var rows=all.filter(function(r){return !isNaN(r.d.getTime());});
  if(!rows.length)throw new Error("No rows with a readable timestamp.");
  var stats=computeStats(rows);
  stats.costTotal=costTotal;
  // (V0.2 engine) jumlah baris yang dibuang karena timestamp tak
  // terbaca, untuk importReport adapter. Jalur cepat tidak pernah
  // sampai sini dengan epoch NULL (fallback dipicu lebih dulu),
  // jadi nilai ini hanya terisi dari jalur lambat.
  if(all.length>rows.length)stats._skippedTimestamp=all.length-rows.length;
  return stats;
}
/* OPENCODE-ADAPTER-START */
/* Adapter OpenCode untuk AI Wrapped V0.2 (work/v02-opencode/REPORT.md).
   Input: ArrayBuffer file opencode.db (SQLite) pengguna, dibaca lokal
   dengan sql.js yang sama seperti parseDB 9Router. BUKAN JSONL: OpenCode
   1.2+ menyimpan sesi di SQLite opencode.db; JSON tree storage/ lama
   tidak lagi dibaca/ditulis sejak 1.2.0.
   Bentuk terverifikasi (2.x): tabel session_v2 + session_message;
   baris type='assistant' membawa data JSON {model:{id,providerID},
   tokens:{input,output,reasoning,cache:{read,write}}, cost USD,
   time:{created: epoch ms}}. Baris type='compaction' yang selesai
   membawa field yang sama (satu request model). Bentuk 1.x (legacy):
   tabel message, data JSON {role, modelID, providerID,
   tokens:{input,output,reasoning,cache:{read,write}}, cost,
   time:{created: epoch ms}}.
   Rumus token (terdokumentasi, bukan klaim akurat): prompt =
   tokens.input + tokens.cache.read + tokens.cache.write (semua sisi
   input, actual); completion = tokens.output (tokens.reasoning TIDAK
   ditambah: provider umumnya sudah menghitung reasoning di dalam
   output; lihat REPORT.md §5 butir yang belum diketahui).
   Biaya: cost USD actual bila > 0; cost 0 adalah sentinel
   "cost unknown" menurut ccusage, bukan klaim gratis.
   Isi prompt/completion TIDAK dibaca (kolom data.content tidak
   disentuh). Satu baris assistant/compaction dengan token = 1 row.
   Baris tanpa timestamp terbaca atau tanpa token dibuang dan dihitung
   di report.skipped. Fork: salinan histori hasil fork BELUM
   di-dedup (aturan dedup belum terverifikasi dari sumber); lihat
   REPORT.md §5. */
function adaptOpenCode(input, importId){
  if(typeof SQL==="undefined"||!SQL)throw new Error("The SQLite engine is not ready yet, try again in a moment.");
  var db=new SQL.Database(new Uint8Array(input));
  try{
    var tables=db.exec("SELECT name FROM sqlite_master WHERE type='table'");
    var names=tables.length?tables[0].values.map(function(r){return r[0];}):[];
    var hasMsg=names.indexOf("session_message")>=0;
    var hasLegacy=names.indexOf("message")>=0;
    if(!hasMsg&&!hasLegacy)throw new Error("Neither the session_message nor the message table was found. Make sure this is the OpenCode opencode.db file.");
    var rows=[],skipped={},costTotal=0,costKnown=0,costZero=0;
    function bump(reason){skipped[reason]=(skipped[reason]||0)+1;}
    function num(v){return (typeof v==="number"&&isFinite(v))?v:0;}
    function hasNum(v){return typeof v==="number"&&isFinite(v);}
    function pushRow(d,model,provider,tokens,cost){
      var prompt=num(tokens.input)+num(tokens.cache&&tokens.cache.read)+num(tokens.cache&&tokens.cache.write);
      var completion=num(tokens.output);
      rows.push({d:d,model:(typeof model==="string"&&model!=="")?model:null,provider:(typeof provider==="string"&&provider!=="")?provider:null,prompt:prompt,completion:completion});
      if(hasNum(cost)){
        if(cost>0){costTotal+=cost;costKnown++;}
        else if(cost===0){costZero++;}
      }
    }
    /* Timestamp aturan Postel generator (parseTs): epoch detik/ms angka
       atau string digit, ISO Z/offset/tanpa Z. Lalu guard rentang:
       tolak tanggal tak terbaca dan tahun di luar 2000-2100 (junk
       seperti epoch 0 tidak boleh jadi baris 1970). */
    function readTs(raw){
      var d=parseTs(raw);
      if(!d||isNaN(d.getTime()))return null;
      var ms=d.getTime();
      if(ms<946684800000||ms>4102444800000)return null;
      return d;
    }
    function hasTokens(t){
      if(!t||typeof t!=="object")return false;
      return hasNum(t.input)||hasNum(t.output)||hasNum(t.reasoning)||(t.cache&&(hasNum(t.cache.read)||hasNum(t.cache.write)));
    }
    var layout="";
    if(hasMsg){
      layout="2.x (session_v2/session_message)";
      var res=db.exec("SELECT type, time_created, seq, data FROM session_message WHERE type IN ('assistant','compaction') ORDER BY time_created, seq");
      var vals=res.length?res[0].values:[];
      for(var i=0;i<vals.length;i++){
        var type=vals[i][0],colTs=vals[i][1],data;
        try{data=JSON.parse(vals[i][3]);}
        catch(e){bump("bad-json");continue;}
        if(!data||typeof data!=="object"){bump("bad-json");continue;}
        var tsRaw=(data.time&&data.time.created!=null)?data.time.created:colTs;
        var d=readTs(tsRaw);
        if(!d){bump("bad-timestamp");continue;}
        if(!hasTokens(data.tokens)){bump("no-tokens");continue;}
        var m=data.model||null;
        pushRow(d,m&&m.id,m&&m.providerID,data.tokens,data.cost);
      }
    }else{
      layout="1.x legacy (message)";
      var lres=db.exec("SELECT time_created, data FROM message ORDER BY time_created, id");
      var lvals=lres.length?lres[0].values:[];
      for(var j=0;j<lvals.length;j++){
        var lcolTs=lvals[j][0],ldata;
        try{ldata=JSON.parse(lvals[j][1]);}
        catch(e){bump("bad-json");continue;}
        if(!ldata||typeof ldata!=="object"){bump("bad-json");continue;}
        if(ldata.role!=="assistant"){bump("non-assistant");continue;}
        var ltsRaw=(ldata.time&&ldata.time.created!=null)?ldata.time.created:lcolTs;
        var ld=readTs(ltsRaw);
        if(!ld){bump("bad-timestamp");continue;}
        if(!hasTokens(ldata.tokens)){bump("no-tokens");continue;}
        pushRow(ld,ldata.modelID,ldata.providerID,ldata.tokens,ldata.cost);
      }
    }
    var skippedList=Object.keys(skipped).map(function(k){return {reason:k,count:skipped[k]};});
    var notes=[];
    notes.push("Detected layout: "+layout+".");
    notes.push("Token actual from the log (prompt = input + cache.read + cache.write; completion = output; reasoning is not added, see REPORT.md).");
    notes.push("Actual cost, USD total "+costTotal.toFixed(4)+" from "+costKnown+" rows with cost > 0; "+costZero+" rows with cost 0 (sentinel for unknown cost, not free).");
    if(hasMsg){
      try{
        var sv=db.exec("SELECT COUNT(*), COALESCE(SUM(cost),0), COALESCE(SUM(tokens_input),0), COALESCE(SUM(tokens_output),0), COALESCE(SUM(tokens_cache_read),0), COALESCE(SUM(tokens_cache_write),0) FROM session_v2");
        if(sv.length&&sv[0].values.length){
          var s=sv[0].values[0];
          var pSum=0,cSum=0;
          for(var k=0;k<rows.length;k++){pSum+=rows[k].prompt;cSum+=rows[k].completion;}
          /* Kolom session_v2 memisah input/cache: prompt adapter =
             tokens_input + tokens_cache_read + tokens_cache_write. */
          var svPrompt=(+s[2])+(+s[4])+(+s[5]);
          notes.push("Cross-check session_v2: "+s[0]+" sesi, cost "+(+s[1]).toFixed(4)+" USD, prompt(input+cache) "+svPrompt+", completion "+s[3]+" vs the adapter prompt row count "+pSum+", completion "+cSum+", cost "+costTotal.toFixed(4)+". The difference can come from title-generation (not assistant rows) and from sessions whose messages were deleted/reverted.");
        }
      }catch(e){/* session_v2 tidak ada: lewati cross-check */}
    }
    notes.push("Prompt/completion contents are not read. Forks are not deduped yet; a -wal file that has not been checkpointed can make the newest rows disappear if only opencode.db is uploaded (close OpenCode first or copy the -wal file too).");
    return {rows:rows,report:{platform:"opencode",records:rows.length,skipped:skippedList,notes:notes,costTotal:Math.round(costTotal*10000)/10000,costCurrency:"USD"}};
  }finally{db.close();}
}
/* OPENCODE-ADAPTER-END */
function parseDB(buf){
  if(!SQL)throw new Error("The SQLite engine is not ready yet, try again in a moment.");
  var db=new SQL.Database(new Uint8Array(buf));
  try{
    var tables=db.exec("SELECT name FROM sqlite_master WHERE type='table'");
    var names=tables.length?tables[0].values.map(function(r){return r[0];}):[];
    if(names.indexOf("usageHistory")<0)throw new Error("The usageHistory table was not found. Make sure this is the 9Router data.sqlite file.");
    var cols=db.exec("PRAGMA table_info(usageHistory)")[0].values.map(function(r){return r[1];});
    function has(c){return cols.indexOf(c)>=0;}
    var sel=[];
    sel.push(has("timestamp")?"timestamp":"NULL");
    sel.push(has("model")?"model":"NULL");
    sel.push(has("provider")?"provider":"NULL");
    sel.push(has("promptTokens")?"promptTokens":"0");
    sel.push(has("completionTokens")?"completionTokens":"0");
    sel.push(has("tokens")?"tokens":"0");
    sel.push(has("cost")?"cost":"0");
    var fastRes=null;
    try{
      fastRes=db.exec("SELECT "+fastEpochExpr(sel[0])+","+sel.slice(1).join(",")+" FROM usageHistory");
    }catch(e){fastRes=null;}
    if(fastRes&&fastRes.length&&fastRes[0].values.length){
      var vals=fastRes[0].values;
      var costTotal=0,i,ok=true;
      for(i=0;i<vals.length;i++){
        if(vals[i][0]===null||vals[i][0]===undefined){ok=false;break;}
        costTotal+=(+vals[i][6]||0);
      }
      if(ok){
        var st=computeStatsFast(vals,costTotal);
        if(st)return st;
      }
      return parseDBSlow(db,sel);
    }
    if(fastRes&&fastRes.length)throw new Error("usageHistory is empty, no requests are recorded.");
    return parseDBSlow(db,sel);
  }finally{db.close();}
}
/* Warmup jalur parse: sekali setelah mesin SQLite siap, jalankan parseDB
   pada DB sintetis 3 baris di memori (ISO Z, epoch detik int, epoch ms
   string) supaya JIT + jalur SQL/JS yang sama sudah hangat saat upload
   pertama pengguna. Tidak menyentuh DOM/upload/UI/skeleton; gagal
   diam-diam (parse pertama tetap jalan, hanya lebih lambat). */
function warmParsePath(){
  try{
    if(!SQL)return;
    var w=new SQL.Database();
    w.run("CREATE TABLE usageHistory(timestamp,model,provider,promptTokens,completionTokens,tokens,cost)");
    w.run("INSERT INTO usageHistory VALUES('2026-01-01T16:00:00Z','alpha','pa',1000,100,1100,0)");
    w.run("INSERT INTO usageHistory VALUES(1767225600,'beta','pb',2000,200,2200,0)");
    w.run("INSERT INTO usageHistory VALUES('1767225600000','alpha','pa',500,50,550,0)");
    var buf=w.export();
    w.close();
    parseDB(buf);
  }catch(e){/* warmup gagal: abaikan */}
}
/* IMPORT-ENGINE-START (work/v02-engine, V0.2)
   Import Manager: deteksi format dari ISI file (bukan nama/ekstensi),
   routing ke adapter yang tepat, dan metadata stats per adapter
   (kontrak DIAGNOSIS.md §3). Diagnosis + keputusan ZIP + alasan ada di
   work/v02-engine/REPORT.md §2-§3.
   - SQLite (.sqlite/.db/opencode.db, atau di dalam ZIP) TIDAK langsung
     berarti 9Router: detectSqlitePlatform memeriksa tabel. Ada
     usageHistory -> 9Router; ada session_message/message -> OpenCode;
     tidak ada keduanya -> error jelas menyebut tabel yang ada.
     (Koreksi dari worker OpenCode, work/v02-opencode/REPORT.md:
     premis DATA-SCHEMA §7 "OpenCode = log JSONL" salah; OpenCode
     modern memakai satu DB SQLite WAL opencode.db.)
   - ZIP dibaca dependency-free: parser central directory manual +
     DecompressionStream('deflate-raw') untuk method 8, stored untuk
     method 0. Tanpa JSZip, tanpa aset baru (REPORT.md §3).
   - Adapter adalah fungsi `adaptXxx(input, importId)` -> {rows, report},
     kecuali adapt9Router yang membungkus parseDB dan mengembalikan
     stats langsung (supaya tidak satu angka pun berubah). Input adapter
     selalu Uint8Array (bytes); adapter JSON men-decode UTF-8 sendiri.
   - Router memanggil adapter lain hanya bila fungsinya ada (typeof
     check); bila belum ada, gagal dengan pesan jelas, bukan fallback
     diam-diam ke 9Router.
   - JSONL TIDAK punya adapter di V0.2 (OpenCode ternyata SQLite, bukan
     JSONL; Codex baru V0.3 dan belum terverifikasi): file JSONL ditolak
     dengan pesan jelas.
   Titik sambung worker adapter lain: definisikan adaptChatGPT /
   adaptClaude sebagai function declaration di <script> yang sama
   (hoisted, urutan tidak penting). */
function importIdFor(platform){
  var d=new Date();
  function p(n){return String(n).padStart(2,"0");}
  return "imp_"+d.getFullYear()+p(d.getMonth()+1)+p(d.getDate())+"_"+platform+"_"+Math.random().toString(36).slice(2,6);
}
function detectFormat(buf){
  var b=new Uint8Array(buf);
  if(b.length>=16){
    var magic="SQLite format 3\0",ok=true;
    for(var i=0;i<16;i++){if(b[i]!==magic.charCodeAt(i)){ok=false;break;}}
    if(ok)return {kind:"sqlite"};
  }
  if(b.length>=4&&b[0]===0x50&&b[1]===0x4B&&((b[2]===0x03&&b[3]===0x04)||(b[2]===0x05&&b[3]===0x06)))return {kind:"zip"};
  if(b.length>=4&&b[0]===0x37&&b[1]===0x7F&&b[2]===0x06&&(b[3]===0x82||b[3]===0x83))
    throw new Error("This is an OpenCode -wal file (write-ahead log), not the main database. Upload the opencode.db file; close OpenCode first so the -wal contents are saved into the database, or copy the -wal file together with the .db.");
  var text=null;
  try{text=new TextDecoder("utf-8",{fatal:false}).decode(b);}catch(e){text=null;}
  if(text!==null){
    var t=text.replace(/^\uFEFF/,"").trim();
    if(t.charAt(0)==="{"||t.charAt(0)==="[")return {kind:"json",text:text};
    var ginScan=t.split(/\r?\n/);
    for(var gs=0;gs<ginScan.length;gs++){if(ginScan[gs].indexOf("[GIN]")===0)return {kind:"json",text:text};}
    var firstLine=t.split(/\r?\n/)[0]||"";
    if(firstLine.indexOf(",")>=0){
      var hdr=firstLine.split(",").map(function(x){return x.trim().replace(/^"|"$/g,"").toLowerCase().replace(/[_\s\-]/g,"");});
      var known=["date","timestamp","time","createdat","datetime","created","starttime","endtime","model","modelname","modelid","provider","providername","providerid","prompttokens","inputtokens","completiontokens","outputtokens","tokens","totaltokens","cachedtokens","cachetokens","cost","amount","totalcost","price","currency","currencycode","requests","count","requestcount","usage","byokusageinference","status","spend"];
      for(var hi=0;hi<hdr.length;hi++){if(known.indexOf(hdr[hi])>=0)return {kind:"csv",text:text};}
    }
  }
  throw new Error("File format is not recognized. Accepted: 9Router data.sqlite, OpenCode opencode.db, Cursor state.vscdb, ChatGPT/Claude/Gemini export ZIPs, ChatGPT/Gemini/OpenRouter/LiteLLM/generic JSON, Codex/Claude Code/generic JSONL, OpenRouter/LiteLLM/generic CSV, Ollama server.log, or LM Studio .conversation.json. This file is none of those (checked from file contents, not its name).");
}
/* Platform sebuah file SQLite dilihat dari TABEL-nya, bukan dari nama
   atau ekstensi: data.sqlite 9Router dan opencode.db OpenCode sama-sama
   SQLite. Prioritas bila dua-duanya ada (praktis tidak terjadi):
   usageHistory menang. */
function detectSqlitePlatform(buf){
  if(!SQL)throw new Error("The SQLite engine is not ready yet, try again in a moment.");
  var db=new SQL.Database(new Uint8Array(buf));
  try{
    var tables=db.exec("SELECT name FROM sqlite_master WHERE type='table'");
    var names=tables.length?tables[0].values.map(function(r){return r[0];}):[];
    if(names.indexOf("usageHistory")>=0)return "9router";
    if(names.indexOf("session_message")>=0||names.indexOf("message")>=0)return "opencode";
    if(names.indexOf("cursorDiskKV")>=0)return "cursor";
    if(isGenericSqlite(db,names))return "generic";
    throw new Error("This SQLite file contains no recognized table. Looked for: usageHistory (9Router), session_message/message (OpenCode), cursorDiskKV (Cursor), or a generic table (timestamp + model/provider/token columns). Tables present: "+(names.length?names.join(", "):"(none)")+".");
  }finally{db.close();}
}
/* CRC-32 (IEEE) untuk integritas entri ZIP. */
var CRC_TABLE=null;
function crc32(buf){
  if(!CRC_TABLE){
    CRC_TABLE=new Uint32Array(256);
    for(var n=0;n<256;n++){var c=n;for(var k=0;k<8;k++)c=(c&1)?(0xEDB88320^(c>>>1)):(c>>>1);CRC_TABLE[n]=c>>>0;}
  }
  var crc=0xFFFFFFFF;
  for(var i=0;i<buf.length;i++)crc=CRC_TABLE[(crc^buf[i])&0xFF]^(crc>>>8);
  return (crc^0xFFFFFFFF)>>>0;
}
function u16le(b,o){return b[o]|(b[o+1]<<8);}
function u32le(b,o){return (b[o]|(b[o+1]<<8)|(b[o+2]<<16)|(b[o+3]<<24))>>>0;}
function findEOCD(b){
  var min=Math.max(0,b.length-65557);
  for(var i=b.length-22;i>=min;i--){
    if(b[i]===0x50&&b[i+1]===0x4B&&b[i+2]===0x05&&b[i+3]===0x06)return i;
  }
  return -1;
}
async function inflateRaw(comp){
  if(typeof DecompressionStream==="undefined")throw new Error("This browser does not support DecompressionStream (needs Chrome 80+, Firefox 113+, Safari 16.4+). Use a newer browser to open ZIP files.");
  var out=await new Response(new Blob([comp]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer();
  return new Uint8Array(out);
}
/* Reader ZIP minimal dependency-free (REPORT.md §3): parser central
   directory manual; ukuran + CRC diambil dari central directory (bukan
   header lokal, supaya entri dengan data descriptor/flag bit 3 tetap
   benar); method 0 stored, method 8 deflate-raw; ZIP64, multi-disk,
   dan entri terenkripsi ditolak dengan pesan jelas; entri >256 MB
   ditolak (batas anti zip-bomb, didokumentasikan). */
async function unzip(buf){
  var b=new Uint8Array(buf);
  var e=findEOCD(b);
  if(e<0)throw new Error("ZIP is corrupt: end-of-archive marker (EOCD) not found.");
  var disk=u16le(b,e+4),cdDisk=u16le(b,e+6),countDisk=u16le(b,e+8),countTotal=u16le(b,e+10);
  var cdSize=u32le(b,e+12),cdOff=u32le(b,e+16);
  if(disk!==0||cdDisk!==0)throw new Error("Multi-disk ZIPs are not supported.");
  if(countDisk===0xFFFF||countTotal===0xFFFF||cdSize===0xFFFFFFFF||cdOff===0xFFFFFFFF)throw new Error("ZIP64 is not supported yet. Only exports under 4 GB can be opened.");
  if(countTotal===0)throw new Error("ZIP is empty, there are no files inside.");
  var entries=[],p=cdOff;
  for(var n=0;n<countTotal;n++){
    if(p+46>b.length||!(b[p]===0x50&&b[p+1]===0x4B&&b[p+2]===0x01&&b[p+3]===0x02))throw new Error("ZIP is corrupt: central directory cannot be read (entry "+(n+1)+").");
    var flags=u16le(b,p+8),method=u16le(b,p+10),crc=u32le(b,p+16),compSize=u32le(b,p+20),uncompSize=u32le(b,p+24);
    var nameLen=u16le(b,p+28),extraLen=u16le(b,p+30),commentLen=u16le(b,p+32),localOff=u32le(b,p+42);
    var name=new TextDecoder("utf-8",{fatal:false}).decode(b.slice(p+46,p+46+nameLen));
    p+=46+nameLen+extraLen+commentLen;
    if(name.charAt(name.length-1)==="/")continue;
    if(flags&0x01)throw new Error("Encrypted ZIP entries are not supported: "+name);
    if(uncompSize>268435456)throw new Error("ZIP entry too large (>256 MB): "+name);
    if(localOff+30>b.length||!(b[localOff]===0x50&&b[localOff+1]===0x4B&&b[localOff+2]===0x03&&b[localOff+3]===0x04))throw new Error("ZIP is corrupt: local header not found for "+name+".");
    var lhNameLen=u16le(b,localOff+26),lhExtraLen=u16le(b,localOff+28);
    var dataStart=localOff+30+lhNameLen+lhExtraLen;
    if(dataStart+compSize>b.length)throw new Error("ZIP is corrupt: entry data is truncated: "+name);
    var comp=b.slice(dataStart,dataStart+compSize),data;
    if(method===0)data=comp;
    else if(method===8)data=await inflateRaw(comp);
    else throw new Error("Metode kompresi ZIP "+method+" is not supported (only stored/deflate): "+name);
    if(data.length!==uncompSize)throw new Error("ZIP is corrupt: decompressed size does not match for "+name+".");
    if(crc32(data)!==crc)throw new Error("ZIP is corrupt: CRC does not match for "+name+" (file is corrupt or incomplete).");
    entries.push({name:name,data:data});
  }
  if(!entries.length)throw new Error("ZIP contains only folders, no files inside.");
  return entries;
}
/* Kenali conversations.json ChatGPT dari strukturnya (array percakapan,
   tiap elemen punya tree "mapping" + "title"). Marker lain (mis. Claude
   usage.json) TIDAK ditebak di sini: bentuknya belum terverifikasi
   (DATA-SCHEMA §7); worker Claude yang menambahkan markernya. */
function sniffJsonText(text){
  var t=text.replace(/^\uFEFF/,"").trim();
  try{
    var v=JSON.parse(t);
    if(Array.isArray(v)&&v.length&&v[0]&&typeof v[0]==="object"&&v[0].mapping&&typeof v[0].mapping==="object"&&typeof v[0].title==="string")return "chatgpt";
    return null;
  }catch(e){return null;}
}
function isJsonLines(text){
  var t=text.replace(/^\uFEFF/,"").trim();
  var lines=t.split(/\n/),total=0,ok=0;
  for(var i=0;i<lines.length;i++){
    var ln=lines[i].trim();
    if(!ln)continue;
    total++;
    try{JSON.parse(ln);ok++;}catch(e){return false;}
  }
  return total>0&&ok===total;
}
function adapterMissing(platform,what){
  return new Error("Adapter "+platform+" is not available in this build ("+what+"). File recognized as "+what+", but its adapter has not been written yet, this is not your file’s fault.");
}
/* Akurasi default per platform chat (DIAGNOSIS §3 + EXPORT-FORMATS.md).
   OpenCode TIDAK di sini: costAccuracy-nya kondisional (lihat
   routeOpenCode), dan 9Router punya jalurnya sendiri (adapt9Router).
   OpenRouter/LiteLLM/Generic membawa costAccuracy per file di report
   (statsFromAdapter menghormatinya, seperti tokensAccuracy); entri di
   sini hanya fallback bila report tidak menyebutkannya. */
var ADAPTER_META={
  chatgpt:{tokensAccuracy:"estimated",costAccuracy:"unavailable"},
  claude:{tokensAccuracy:"estimated",costAccuracy:"unavailable"},
  gemini:{tokensAccuracy:"estimated",costAccuracy:"unavailable"},
  codex:{tokensAccuracy:"actual",costAccuracy:"unavailable"},
  claudecode:{tokensAccuracy:"actual",costAccuracy:"unavailable"},
  openrouter:{tokensAccuracy:"actual",costAccuracy:"estimated"},
  litellm:{tokensAccuracy:"actual",costAccuracy:"actual"},
  cursor:{tokensAccuracy:"estimated",costAccuracy:"unavailable"},
  generic:{tokensAccuracy:"unavailable",costAccuracy:"unavailable"},
  ollama:{tokensAccuracy:"unavailable",costAccuracy:"unavailable"},
  lmstudio:{tokensAccuracy:"estimated",costAccuracy:"unavailable"}
};
function applyAdapterMeta(stats,platform,report,tokensAccuracy,costAccuracy){
  stats.source=platform;
  stats.tokensAccuracy=tokensAccuracy;
  stats.costAccuracy=costAccuracy;
  stats.importReport=report;
  stats.hasRealProviders=stats.uniqueProviders>0;
  if(costAccuracy==="unavailable")stats.costTotal=null;
  return stats;
}
function statsFromAdapter(platform,res){
  if(!res.rows||!res.rows.length)throw new Error("No rows could be imported from "+platform+".");
  var meta=ADAPTER_META[platform]||{};
  var tokAcc=(res.report&&res.report.tokensAccuracy&&(res.report.tokensAccuracy==="actual"||res.report.tokensAccuracy==="estimated"||res.report.tokensAccuracy==="unavailable"))?res.report.tokensAccuracy:meta.tokensAccuracy;
  var costAcc=(res.report&&res.report.costAccuracy&&(res.report.costAccuracy==="actual"||res.report.costAccuracy==="estimated"||res.report.costAccuracy==="unavailable"))?res.report.costAccuracy:meta.costAccuracy;
  var stats=computeStats(res.rows);
  applyAdapterMeta(stats,platform,res.report,tokAcc,costAcc);
  if((costAcc==="actual"||costAcc==="estimated")&&res.report&&typeof res.report.costTotal==="number")stats.costTotal=res.report.costTotal;
  return stats;
}
/* Adapter referensi 9Router: bungkus parseDB yang sudah jalan TANPA
   mengubah satu angka pun. Satu-satunya tambahan: metadata + laporan
   impor (skipped timestamp dari parseDBSlow, bila ada). */
function adapt9Router(buf,importId){
  var stats=parseDB(buf);
  var report={
    platform:"9router",
    records:stats.total,
    skipped:[],
    notes:[
      "Source: usageHistory table, SELECT only; the apiKeys table is never read.",
      "Token actual from the promptTokens/completionTokens columns; if both are 0 but the tokens column has a value, the whole tokens value counts as input.",
      "Cost is recorded with no currency unit (currency null); shown with no currency symbol.",
      "Failed requests are not recorded in this source, so there is no success rate."
    ]
  };
  if(stats._skippedTimestamp)report.skipped.push({reason:"timestamp cannot be read",count:stats._skippedTimestamp});
  delete stats._skippedTimestamp;
  return applyAdapterMeta(stats,"9router",report,"actual","actual");
}
/* Wiring OpenCode (work/v02-opencode/REPORT.md §8): tokens actual;
   cost actual USD bila report.costTotal > 0 (st.costTotal =
   report.costTotal), bila tidak ada cost > 0 maka costTotal = null +
   costAccuracy "unavailable" (bukan 0: 0 adalah sentinel biaya tak
   diketahui, bukan gratis). Baris kosong -> error jelas, bukan dataset
   kosong. */

/* V0.3 router helpers: deteksi platform dari ISI file, bukan nama atau
   ekstensi. Prioritas JSON: ChatGPT -> Gemini (time+titleUrl) ->
   LiteLLM (startTime/spend) -> OpenRouter (date+provider/requests) ->
   generic. Envelope {data:[...]} dipakai OpenRouter DAN LiteLLM, jadi
   dibedakan dari isi itemnya, bukan dari kunci data. CSV: LiteLLM
   (startTime/spend) -> OpenRouter (date+provider/requests) -> generic.
   JSONL: Codex -> Claude Code -> generic. */
function skippedSummary(rep){
  if(!rep||!Array.isArray(rep.skipped)||!rep.skipped.length)return "no rows";
  return rep.skipped.map(function(x){return x.reason+" "+x.count;}).join(", ");
}
function sniffJsonlPlatform(text){
  var lines=text.replace(/^\uFEFF/,"").split(/\n/),seen=0,codex=false,claude=false;
  for(var i=0;i<lines.length&&seen<50;i++){
    var ln=lines[i].trim();
    if(!ln)continue;
    seen++;
    var v;
    try{v=JSON.parse(ln);}catch(e){continue;}
    if(!v||typeof v!=="object")continue;
    if(v.type==="session_meta"&&v.payload&&typeof v.payload==="object"&&v.payload.model_provider)codex=true;
    if(v.type==="event_msg"&&v.payload&&typeof v.payload==="object"&&v.payload.type==="token_count")codex=true;
    if(v.type==="assistant"&&v.message&&typeof v.message==="object"&&v.message.usage)claude=true;
    if(v.type==="assistant"&&v.sessionId&&v.uuid&&v.parentUuid)claude=true;
  }
  if(codex&&!claude)return "codex";
  if(claude&&!codex)return "claudecode";
  return null;
}
function sniffJsonValue(v){
  var items=null,isEnvelope=false;
  if(Array.isArray(v))items=v;
  else if(v&&typeof v==="object"&&Array.isArray(v.data)){items=v.data;isEnvelope=true;}
  else if(v&&typeof v==="object"&&Array.isArray(v.activities))return "gemini";
  else if(v&&typeof v==="object"&&Array.isArray(v.messages)){
    /* LM Studio: objek percakapan punya messages + createdAt (epoch ms,
       level percakapan) + lastUsedModel. Ketiganya harus ada; objek yang
       hanya punya messages jatuh ke generic (DIAGNOSIS §5). */
    if(typeof v.createdAt==="number"&&v.lastUsedModel&&typeof v.lastUsedModel==="object")return "lmstudio";
    return "generic";
  }
  else return null;
  if(!items.length)return null;
  var f=items[0];
  if(!f||typeof f!=="object")return null;
  if(f.time&&f.titleUrl)return "gemini";
  if(f.startTime||f.endTime||f.custom_llm_provider||typeof f.spend==="number")return "litellm";
  if(f.date&&(f.provider_name||typeof f.requests==="number"||typeof f.usage==="number"||f.byok_usage_inference!==undefined))return "openrouter";
  return isEnvelope?null:"generic";
}
function sniffCsvHeaders(text){
  var lines=text.replace(/^\uFEFF/,"").split(/\r?\n/),first="";
  for(var i=0;i<lines.length;i++){if(lines[i].trim()){first=lines[i];break;}}
  if(!first||first.indexOf(",")<0)return null;
  var h=first.split(",").map(function(s){return s.trim().replace(/^"|"$/g,"").toLowerCase();});
  function has(n){return h.indexOf(n)>=0;}
  if(has("starttime")||has("endtime")||has("custom_llm_provider")||has("spend"))return "litellm";
  if(has("date")&&(has("provider_name")||has("requests")||has("usage")||has("byok_usage_inference")))return "openrouter";
  return "generic";
}
function detectTextPlatform(text){
  var t=text.replace(/^\uFEFF/,"").trim();
  if(!t)return null;
  if(sniffJsonText(text)==="chatgpt")return "chatgpt";
  var parsed=null,ok=false;
  try{parsed=JSON.parse(t);ok=true;}catch(e){ok=false;}
  if(ok){
    var pv=sniffJsonValue(parsed);
    if(pv)return pv;
    return null;
  }
  /* Ollama: baris [GIN] diawali "[" sehingga detectFormat
     mengarahkannya ke routeText, tapi JSON.parse gagal; deteksi eksplisit
     di sini, SEBELUM sniff JSONL/CSV (DIAGNOSIS §5). */
  var gl=text.split(/\r?\n/);
  for(var gi=0;gi<gl.length;gi++){if(gl[gi].indexOf("[GIN]")===0)return "ollama";}
  /* JSONL: sniffing Codex/Claude Code TIDAK boleh digate isJsonLines
     (semua baris harus ter-parse): file nyata bisa berisi satu baris
     rusak yang adapter-nya sendiri skip (bad-json). sniffJsonlPlatform
     mentolerir baris rusak dan hanya mencari marker spesifik. */
  var jl=sniffJsonlPlatform(text);
  if(jl)return jl;
  if(isJsonLines(text))return "generic";
  if(t.indexOf(",")>=0){
    var cp=sniffCsvHeaders(text);
    if(cp)return cp;
  }
  return null;
}
function callAdapter(platform,input){
  if(platform==="chatgpt"){
    if(typeof adaptChatGPT!=="function")throw adapterMissing("ChatGPT","conversations.json ChatGPT");
    return adaptChatGPT(input,importIdFor("chatgpt"));
  }
  if(platform==="gemini"){
    if(typeof adaptGemini!=="function")throw adapterMissing("Gemini","MyActivity.json Gemini (Google Takeout)");
    return adaptGemini(input,importIdFor("gemini"));
  }
  if(platform==="codex"){
    if(typeof adaptCodex!=="function")throw adapterMissing("Codex","rollout JSONL Codex (~/.codex/sessions/...)");
    return adaptCodex(input,importIdFor("codex"));
  }
  if(platform==="claudecode"){
    if(typeof adaptClaudeCode!=="function")throw adapterMissing("Claude Code","Claude Code JSONL transcript (~/.claude/projects/...)");
    return adaptClaudeCode(input,importIdFor("claudecode"));
  }
  if(platform==="openrouter"){
    if(typeof adaptOpenRouter!=="function")throw adapterMissing("OpenRouter","OpenRouter export (Activity JSON/CSV)");
    return adaptOpenRouter(input,importIdFor("openrouter"));
  }
  if(platform==="litellm"){
    if(typeof adaptLiteLLM!=="function")throw adapterMissing("LiteLLM","LiteLLM export (JSON/CSV /spend/logs/v2)");
    return adaptLiteLLM(input,importIdFor("litellm"));
  }
  if(platform==="ollama"){
    if(typeof adaptOllama!=="function")throw adapterMissing("Ollama","Ollama server.log (~/.ollama/logs/server.log)");
    return adaptOllama(input,importIdFor("ollama"));
  }
  if(platform==="lmstudio"){
    if(typeof adaptLMStudio!=="function")throw adapterMissing("LM Studio",".conversation.json LM Studio (~/.lmstudio/conversations/)");
    return adaptLMStudio(input,importIdFor("lmstudio"));
  }
  if(platform==="generic"){
    if(typeof adaptGeneric!=="function")throw adapterMissing("Generic file","generic CSV/JSON/JSONL/SQLite");
    return adaptGeneric(input,importIdFor("generic"));
  }
  throw new Error("Unknown platform: "+platform);
}
function emptyErrorMessage(platform){
  if(platform==="gemini")return "No Gemini requests could be imported";
  if(platform==="codex")return "No Codex requests could be imported";
  if(platform==="claudecode")return "No Claude Code replies could be imported";
  if(platform==="openrouter")return "No OpenRouter requests could be imported";
  if(platform==="litellm")return "No LiteLLM requests could be imported";
  if(platform==="cursor")return "No Cursor conversations could be imported";
  if(platform==="ollama")return "No Ollama requests could be imported";
  if(platform==="lmstudio")return "No LM Studio replies could be imported";
  if(platform==="generic")return "No generic rows could be imported";
  if(platform==="chatgpt")return "No ChatGPT conversations could be imported";
  return "No rows could be imported";
}
function statsFromAdapterChecked(platform,res,emptyMsg){
  if(!res.rows||!res.rows.length)throw new Error(emptyMsg+" ("+skippedSummary(res.report)+").");
  return statsFromAdapter(platform,res);
}
function routeText(text,fileName){
  var plat=detectTextPlatform(text);
  if(!plat)throw new Error("Text structure is not recognized. Accepted: ChatGPT conversations.json, Gemini MyActivity.json, Codex/Claude Code JSONL, OpenRouter/LiteLLM JSON/CSV exports, Ollama server.log, LM Studio .conversation.json, or generic CSV/JSON/JSONL (timestamp + model/provider/token columns).");
  var res=callAdapter(plat,text);
  return statsFromAdapterChecked(plat,res,emptyErrorMessage(plat));
}
/* Gabung hasil beberapa file satu platform (ZIP berisi folder sesi):
   rows digabung, records/skipped dijumlah, notes digabung, akurasi
   konservatif (estimated menang atas actual, actual atas unavailable),
   biaya dijumlah bila ada angka. */
function mergeAdapterResults(platform,results){
  var rows=[],skipped={},notes=[],records=0;
  var tokAcc=null,costAcc=null,costTotal=null,costCurrency=null,costKnown=false;
  results.forEach(function(res){
    rows=rows.concat(res.rows||[]);
    records+=(res.report&&typeof res.report.records==="number")?res.report.records:(res.rows||[]).length;
    if(res.report&&Array.isArray(res.report.skipped))res.report.skipped.forEach(function(s){skipped[s.reason]=(skipped[s.reason]||0)+(+s.count||0);});
    if(res.report&&Array.isArray(res.report.notes))notes=notes.concat(res.report.notes);
    if(res.report){
      var t=res.report.tokensAccuracy;
      if(t==="estimated")tokAcc="estimated";
      else if(t==="actual"&&tokAcc!=="estimated")tokAcc="actual";
      else if(t==="unavailable"&&!tokAcc)tokAcc="unavailable";
      var c=res.report.costAccuracy;
      if(c==="estimated")costAcc="estimated";
      else if(c==="actual"&&costAcc!=="estimated")costAcc="actual";
      else if(c==="unavailable"&&!costAcc)costAcc="unavailable";
      if(typeof res.report.costTotal==="number"){costTotal=(costTotal===null?0:costTotal)+res.report.costTotal;costKnown=true;}
      if(!costCurrency&&res.report.costCurrency)costCurrency=res.report.costCurrency;
    }
  });
  var skList=Object.keys(skipped).map(function(k){return {reason:k,count:skipped[k]};});
  return {rows:rows,report:{platform:platform,records:records,skipped:skList,notes:notes,tokensAccuracy:tokAcc,costAccuracy:costAcc,costTotal:costKnown?costTotal:null,costCurrency:costCurrency}};
}
function routeCursor(buf){
  if(typeof adaptCursor!=="function")throw adapterMissing("Cursor","Cursor state.vscdb (cursorDiskKV table)");
  var res=adaptCursor(buf,importIdFor("cursor"));
  if(!res.rows||!res.rows.length)throw new Error("No Cursor conversations could be imported ("+skippedSummary(res.report)+").");
  return statsFromAdapter("cursor",res);
}
function routeGeneric(buf){
  if(typeof adaptGeneric!=="function")throw adapterMissing("Generic file","Generic SQLite (table with timestamp + model/provider/token columns)");
  var res=adaptGeneric(buf,importIdFor("generic"));
  if(!res.rows||!res.rows.length)throw new Error("No generic rows could be imported ("+skippedSummary(res.report)+").");
  return statsFromAdapter("generic",res);
}
/* Satu tabel dengan kolom timestamp + satu kolom model/provider/token
   (normalisasi nama kolom sama seperti adaptGeneric: lowercase, buang
   _/spasi/-). Dipakai deteksi SQLite generik; adapter yang memutuskan
   tabel akhirnya. */
function isGenericSqlite(db,names){
  var tsSet={timestamp:1,time:1,date:1,createdat:1,datetime:1,created:1,starttime:1};
  var secondSet={model:1,modelname:1,modelid:1,provider:1,providername:1,providerid:1,prompttokens:1,inputtokens:1,completiontokens:1,outputtokens:1,tokens:1,totaltokens:1,cachedtokens:1,cachetokens:1,cost:1,amount:1,totalcost:1,price:1,currency:1,currencycode:1,requests:1,count:1,requestcount:1};
  for(var i=0;i<names.length;i++){
    var r;
    try{r=db.exec("PRAGMA table_info(\""+names[i].replace(/"/g,"\"\"")+"\")");}catch(e){continue;}
    var cols=r.length?r[0].values.map(function(row){return String(row[1]).trim().toLowerCase().replace(/[_\s\-]/g,"");}):[];
    var hasTs=false,hasSecond=false;
    cols.forEach(function(c){if(tsSet[c])hasTs=true;if(secondSet[c])hasSecond=true;});
    if(hasTs&&hasSecond)return true;
  }
  return false;
}

function routeOpenCode(buf){
  if(typeof adaptOpenCode!=="function")throw adapterMissing("OpenCode","opencode.db (session_message/message tables)");
  var res=adaptOpenCode(buf,importIdFor("opencode"));
  if(!res.rows||!res.rows.length){
    var sk=(res.report&&res.report.skipped)?res.report.skipped.map(function(s){return s.reason+" "+s.count;}).join(", "):"no assistant rows";
    throw new Error("No OpenCode requests could be imported ("+sk+").");
  }
  var stats=computeStats(res.rows);
  var costAcc=(res.report&&typeof res.report.costTotal==="number"&&res.report.costTotal>0)?"actual":"unavailable";
  applyAdapterMeta(stats,"opencode",res.report,"actual",costAcc);
  if(costAcc==="actual")stats.costTotal=res.report.costTotal;
  return stats;
}
function routeSqliteBytes(buf){
  var plat=detectSqlitePlatform(buf);
  if(plat==="9router")return adapt9Router(buf,importIdFor("9router"));
  if(plat==="cursor")return routeCursor(buf);
  if(plat==="generic")return routeGeneric(buf);
  return routeOpenCode(buf);
}
async function routeImport(buf,fileName){
  var det=detectFormat(buf);
  if(det.kind==="sqlite")return routeSqliteBytes(buf);
  if(det.kind==="zip"){
    var entries=await unzip(buf);
    var names=entries.map(function(e){return e.name;});
    var sqliteEntry=null;
    for(var i=0;i<entries.length;i++){
      if(/\.sqlite3?$|\.db$/i.test(entries[i].name)){
        try{if(detectFormat(entries[i].data).kind==="sqlite"){sqliteEntry=entries[i];break;}}catch(e){/* bukan sqlite, lanjut */}
      }
    }
    if(sqliteEntry)return routeSqliteBytes(sqliteEntry.data);
    var convEntries=[];
    for(var j=0;j<entries.length;j++){
      if(/(^|\/)conversations\.json$/.test(entries[j].name)||/(^|\/)conversations-\d+\.json$/.test(entries[j].name))convEntries.push(entries[j]);
    }
    if(convEntries.length){
      for(var cx=0;cx<entries.length;cx++){if(/\.conversation\.json$/i.test(entries[cx].name))throw new Error("This ZIP contains exports from two different platforms. Upload one platform per ZIP.");}
      if(typeof adaptChatGPT!=="function")throw adapterMissing("ChatGPT","ChatGPT export (conversations.json inside the ZIP)");
      var convInput;
      if(convEntries.length===1){convInput=new TextDecoder("utf-8").decode(convEntries[0].data);}
      else{convInput=convEntries.map(function(e){return JSON.parse(new TextDecoder("utf-8").decode(e.data));});}
      return statsFromAdapter("chatgpt",adaptChatGPT(convInput,importIdFor("chatgpt")));
    }
    var claudeHint=false;
    for(var k=0;k<entries.length;k++){
      if(/(^|\/)usage\.json$/.test(entries[k].name)||/(^|\/)conversations-\d+\.zip$/.test(entries[k].name)||/(^|\/)manifest.*\.json$/i.test(entries[k].name)){claudeHint=true;break;}
    }
    if(claudeHint){
      if(typeof adaptClaude!=="function")throw adapterMissing("Claude","Claude export (usage.json / conversations-000.zip inside the ZIP)");
      var filesMap={};
      entries.forEach(function(e){filesMap[e.name]=e.data;});
      for(var m=0;m<entries.length;m++){
        if(/(^|\/)conversations-\d+\.zip$/i.test(entries[m].name)){
          var inner=await unzip(entries[m].data);
          inner.forEach(function(e2){if(!(e2.name in filesMap))filesMap[e2.name]=e2.data;});
        }
      }
      return statsFromAdapter("claude",adaptClaude({files:filesMap},importIdFor("claude")));
    }
    var gemEntries=[];
    for(var g=0;g<entries.length;g++){
      if(/(^|\/)MyActivity\.json$/i.test(entries[g].name))gemEntries.push(entries[g]);
    }
    if(gemEntries.length){
      if(typeof adaptGemini!=="function")throw adapterMissing("Gemini","Gemini MyActivity.json inside the Takeout ZIP");
      var filesMapG={};
      entries.forEach(function(e){filesMapG[e.name]=e.data;});
      var resG2=adaptGemini(new Map(Object.entries(filesMapG)),importIdFor("gemini"));
      if(!resG2.rows||!resG2.rows.length)throw new Error("No Gemini requests could be imported ("+skippedSummary(resG2.report)+").");
      return statsFromAdapter("gemini",resG2);
    }
    var lmEntries=[];
    for(var lm=0;lm<entries.length;lm++){
      if(/\.conversation\.json$/i.test(entries[lm].name))lmEntries.push(entries[lm]);
    }
    if(lmEntries.length){
      for(var lx=0;lx<entries.length;lx++){if(/\.log$/i.test(entries[lx].name))throw new Error("This ZIP contains exports from two different platforms. Upload one platform per ZIP.");}
      if(typeof adaptLMStudio!=="function")throw adapterMissing("LM Studio",".conversation.json LM Studio inside the ZIP");
      var filesMapL={};
      lmEntries.forEach(function(e){filesMapL[e.name]=e.data;});
      var resL=adaptLMStudio(new Map(Object.entries(filesMapL)),importIdFor("lmstudio"));
      if(!resL.rows||!resL.rows.length)throw new Error("No LM Studio replies could be imported ("+skippedSummary(resL.report)+").");
      return statsFromAdapter("lmstudio",mergeAdapterResults("lmstudio",[resL]));
    }
    var textEntries=[];
    for(var t2=0;t2<entries.length;t2++){
      if(/\.(csv|json|jsonl|log)$/i.test(entries[t2].name))textEntries.push(entries[t2]);
    }
    if(textEntries.length){
      var textResults=[],textPlat=null,textMixed=false,lastTextErr=null;
      for(var t3=0;t3<textEntries.length;t3++){
        var tt;
        try{tt=new TextDecoder("utf-8").decode(textEntries[t3].data);}catch(e){continue;}
        var tp=detectTextPlatform(tt);
        if(!tp)continue;
        if(!textPlat)textPlat=tp;
        else if(textPlat!==tp){textMixed=true;break;}
        try{
          var tr=callAdapter(tp,tt);
          if(tr.rows&&tr.rows.length)textResults.push(tr);
        }catch(e){lastTextErr=e;}
      }
      if(textMixed)throw new Error("This ZIP contains exports from two different platforms. Upload one platform per ZIP.");
      if(textResults.length){
        if(textResults.length===1)return statsFromAdapterChecked(textPlat,textResults[0],emptyErrorMessage(textPlat));
        return statsFromAdapter(textPlat,mergeAdapterResults(textPlat,textResults));
      }
      if(lastTextErr)throw lastTextErr;
    }
    throw new Error("This ZIP contains no recognized export file. Looked for: 9Router data.sqlite, OpenCode opencode.db, Cursor state.vscdb, conversations.json (ChatGPT), Claude export (usage.json / conversations-000.zip), MyActivity.json (Gemini), LM Studio .conversation.json, Ollama server.log, Codex/Claude Code JSONL, or OpenRouter/LiteLLM/generic CSV/JSON. ZIP contents: "+names.slice(0,8).join(", ")+(names.length>8?" ...":""));
  }
  return routeText(det.text,fileName);
}
async function importFile(buf,fileName){
  return routeImport(buf,fileName);
}
function importSourceLabel(stats){
  if(stats.source==="9router")return "9Router";
  if(stats.source==="chatgpt")return "ChatGPT";
  if(stats.source==="claude")return "Claude";
  if(stats.source==="opencode")return "OpenCode";
  if(stats.source==="gemini")return "Gemini";
  if(stats.source==="codex")return "Codex";
  if(stats.source==="claudecode")return "Claude Code";
  if(stats.source==="openrouter")return "OpenRouter";
  if(stats.source==="litellm")return "LiteLLM";
  if(stats.source==="cursor")return "Cursor";
  if(stats.source==="ollama")return "Ollama";
  if(stats.source==="lmstudio")return "LM Studio";
  if(stats.source==="generic")return "Generic file";
  return stats.source||"file";
}
/* GEMINI-ADAPTER-START */
// Adapter Gemini untuk AI Wrapped V0.3 (worker v03-gemini).
// Fungsi murni: adaptGemini(input, importId) -> {rows, report}.
// rows dalam bentuk row computeStats: {d:Date, model, provider, prompt, completion}.
// Kontrak: sama seperti V0.2 (work/v02/merge/REPORT.md, kontrak FIXED).
// Isi prompt/respons TIDAK masuk schema, hanya dipakai untuk estimasi
// token lalu dibuang (DATA-SCHEMA.md §2 aturan 4).
// Blok ini disisipkan ke generator.html oleh koordinator sebelum
// computeStats; nama-nama berprefix gemini* supaya tidak bentrok.
// File standalone ini dipakai check-gemini.js lewat require (tanpa DOM);
// guard module.exports di akhir tidak jalan di browser (module undefined).

// Estimasi token, rumus yang sama seperti adapter ChatGPT V0.2:
//   tokens(text) = 0 bila teks kosong, selain itu ceil(len(text) / 4),
//   len = jumlah unit kode UTF-16 (String.length).
// Aturan kasar "1 token ~ 4 karakter" (OpenAI). Deterministik, O(n).
// Bukan klaim akurat; hasil selalu berlabel estimated (tokensAccuracy
// "estimated" di report, dihormati statsFromAdapter seperti Claude).
function geminiEstimateTokens(text){
  if(!text)return 0;
  return Math.ceil(text.length/4);
}

// Cerminan chatgptParseTs (adapter ChatGPT V0.2): epoch detik/milidetik
// sebagai number atau string digit, sisanya new Date(v). Takeout memakai
// ISO 8601 ("2026-11-20T18:42:07.311Z"), jadi jalur ISO yang dipakai di
// praktik; epoch diterima defensif. Nilai 0 / null / "" dianggap tak
// terbaca (bukan 1970-01-01).
function geminiParseTs(v){
  if(v===null||v===undefined||v===""||v===0)return new Date(NaN);
  if(typeof v==="number")return new Date(v<1e12?v*1000:v);
  if(typeof v==="string"){
    if(/^\d+$/.test(v)){var n=+v;return new Date(n<1e12?n*1000:n);}
    return new Date(v);
  }
  return new Date(NaN);
}

// Kupas tag HTML dari teks respons (varian safeHtmlItem). Hanya untuk
// estimasi panjang teks; markup, tabel, dan blok kode hilang di sini,
// jadi estimasi dari varian ini cenderung underestimate dibanding teks
// polos. Entitas yang umum di-decode; entitas numerik/unknown dibiarkan
// apa adanya (masih terhitung sebagai karakter, bukan crash).
function geminiStripHtml(html){
  if(!html)return "";
  var s=String(html).replace(/<[^>]*>/g,"");
  var entities={"&amp;":"&","&lt;":"<","&gt;":">","&quot;":'"',"&#39;":"'","&apos;":"'","&nbsp;":" "};
  return s.replace(/&[a-zA-Z#0-9]+;/g,function(e){return entities[e]!==undefined?entities[e]:e;});
}

// Ambil teks dari payload JSON string varian userInteractions (PAM:
// "parse JSON string, extract text", tanpa rincian struktur dalam).
// Best-effort defensif: kumpulkan string pada kunci "text"/"content"/
// "message", plus string polos di dalam array. Kunci lain (id, url,
// metadata) diabaikan supaya tidak menggelembungkan estimasi.
// Struktur dalam varian ini BELUM terverifikasi di ekspor nyata
// (lihat REPORT.md §7 butir 2); bila bentuknya berbeda, teks bisa
// undercount dan token jadi underestimate, tapi tidak crash.
function geminiExtractJsonText(value){
  var parsed=value;
  if(typeof value==="string"){
    try{parsed=JSON.parse(value);}
    catch(e){return value;}
  }
  var out=[];
  (function walk(node){
    if(typeof node==="string"){out.push(node);return;}
    if(Array.isArray(node)){node.forEach(walk);return;}
    if(node&&typeof node==="object"){
      Object.keys(node).forEach(function(k){
        var v=node[k];
        if((k==="text"||k==="content"||k==="message")&&typeof v==="string")out.push(v);
        else walk(v);
      });
    }
  })(parsed);
  return out.join(" ");
}

// Prompt dari satu entri aktivitas. Prioritas:
//   1. details[] dengan name "Request" (varian A, PAM)
//   2. title setelah awalan "Prompted " / "Asked: " / "Asked "
//      (varian C 2026: title = "Prompted <prompt>")
//   3. userInteractions[].userInteraction.request (varian B)
// Title "Used Gemini Apps" (tanpa prompt) -> "" di sini; entri itu
// nanti di-skip sebagai not_a_chat_activity, bukan jadi row kosong.
function geminiPromptOf(entry){
  if(Array.isArray(entry.details)){
    for(var i=0;i<entry.details.length;i++){
      var d=entry.details[i];
      if(d&&typeof d.name==="string"&&d.name.toLowerCase()==="request"
        &&typeof d.value==="string"&&d.value!=="")return d.value;
    }
  }
  if(Array.isArray(entry.userInteractions)){
    for(var j=0;j<entry.userInteractions.length;j++){
      var ui=entry.userInteractions[j];
      var inner=ui&&(ui.userInteraction||ui);
      if(inner&&inner.request!==undefined&&inner.request!==null){
        var txt=geminiExtractJsonText(inner.request);
        if(txt)return txt;
      }
    }
  }
  if(typeof entry.title==="string"){
    var t=entry.title;
    var m=/^(?:prompted\s+|asked:\s*|asked\s+)/i.exec(t);
    if(m)return t.slice(m[0].length);
    // Title tanpa awalan di atas adalah label aktivitas ("Used Gemini
    // Apps", "Viewed activity"), bukan prompt; tidak dipakai sebagai
    // prompt supaya label generik tidak jadi token prompt karangan.
    return "";
  }
  return "";
}

// Respons dari satu entri aktivitas. Prioritas:
//   1. details[] dengan name "Response" (varian A)
//   2. safeHtmlItem[].html digabung lalu dikupas tag-nya (varian C)
//   3. userInteractions[].userInteraction.response (varian B)
// Takeout kadang tidak menyertakan respons (Hansard: "Takeout sometimes
// leaves out responses, and Hansard does not rebuild them"); bila tidak
// ada, kembalikan "" dan pemanggil tetap membuat row dengan completion 0
// (prompt-nya terkirim, request-nya terjadi; preseden ChatGPT V0.2:
// row dengan completion 0 tetap dihitung).
function geminiResponseOf(entry){
  if(Array.isArray(entry.details)){
    for(var i=0;i<entry.details.length;i++){
      var d=entry.details[i];
      if(d&&typeof d.name==="string"&&d.name.toLowerCase()==="response"
        &&typeof d.value==="string"&&d.value!=="")return d.value;
    }
  }
  if(Array.isArray(entry.safeHtmlItem)){
    var parts=[];
    for(var j=0;j<entry.safeHtmlItem.length;j++){
      var h=entry.safeHtmlItem[j];
      if(h&&typeof h.html==="string"&&h.html!=="")parts.push(geminiStripHtml(h.html));
    }
    if(parts.length)return parts.join("\n");
  }
  if(Array.isArray(entry.userInteractions)){
    for(var k=0;k<entry.userInteractions.length;k++){
      var ui=entry.userInteractions[k];
      var inner=ui&&(ui.userInteraction||ui);
      if(inner&&inner.response!==undefined&&inner.response!==null){
        var txt=geminiExtractJsonText(inner.response);
        if(txt)return txt;
      }
    }
  }
  return "";
}

// ID percakapan dari titleUrl ("https://gemini.google.com/app/c/<id>"
// atau "/app/<id>"). Dipakai hanya untuk pengelompokan + catatan di
// report (berapa percakapan berbeda); tidak memengaruhi jumlah row,
// karena satu entri aktivitas = satu request apa pun link-nya.
// Entri tanpa titleUrl -> null (Hansard: prompt tanpa link chat tetap
// percakapan sendiri).
function geminiChatIdOf(entry){
  if(typeof entry.titleUrl!=="string")return null;
  var m=/\/app\/(?:c\/)?([A-Za-z0-9_-]+)/.exec(entry.titleUrl);
  return m?m[1]:null;
}

// Entri ini aktivitas Gemini Apps atau bukan? File di folder
// "Takeout/My Activity/Gemini Apps/" isinya sudah Gemini semua, tapi
// adapter defensif bila pemanggil mengoper MyActivity.json gabungan:
// header mengandung "Gemini"/"Bard" (legacy pra-rebrand), atau products
// mengandung "Gemini Apps". Entri lain -> skipped non_gemini_entry.
function geminiIsGeminiEntry(entry){
  var h=typeof entry.header==="string"?entry.header:"";
  if(/gemini|bard/i.test(h))return true;
  if(Array.isArray(entry.products)){
    for(var i=0;i<entry.products.length;i++){
      if(typeof entry.products[i]==="string"&&/gemini/i.test(entry.products[i]))return true;
    }
  }
  return false;
}

// Entri ini berbentuk aktivitas chat atau bukan? Bentuk chat = punya
// penanda chat (title berawalan "Prompted"/"Asked", atau ada field
// details/safeHtmlItem/userInteractions) ATAU ada teks prompt/respons.
// Entri dengan penanda chat tapi teksnya kosong tetap "chat" di sini,
// supaya pemanggil bisa membedakannya sebagai empty_entry (bukan
// not_a_chat_activity). Title generik ("Used Gemini Apps", "Opened
// Gemini", "Viewed activity") tanpa penanda lain -> bukan chat
// (Hansard: "Activity that is not a chat, such as opening Gemini, is
// skipped").
function geminiIsChatEntry(entry){
  if(geminiPromptOf(entry)!==""||geminiResponseOf(entry)!=="")return true;
  if(typeof entry.title==="string"&&/^(?:prompted|asked)/i.test(entry.title))return true;
  if(Array.isArray(entry.details)&&entry.details.length>0)return true;
  if(Array.isArray(entry.safeHtmlItem)&&entry.safeHtmlItem.length>0)return true;
  if(Array.isArray(entry.userInteractions)&&entry.userInteractions.length>0)return true;
  return false;
}

// Normalisasi input ke array entri aktivitas. Bentuk yang diterima
// (lihat REPORT.md §6, kontrak pemanggilan router):
// - string: teks JSON MyActivity.json (sudah di-decode pemanggil).
// - Uint8Array: byte JSON MyActivity.json (decode UTF-8 di sini).
//   SENGAJA diterima: insiden V0.2 adalah router mengoper Uint8Array
//   mentah ke adaptChatGPT yang tidak menerimanya -> throw.
// - array: isi MyActivity.json yang sudah di-parse.
// - objek {activities:[...]}: bentuk bundle gabungan (remnic).
// - Map<string, Uint8Array|string>: entri ZIP Takeout yang sudah
//   di-flatten pemanggil (pola adaptClaude {files}); adapter mencari
//   entri MyActivity.json (didahulukan yang jalurnya mengandung
//   "Gemini Apps"), decode lalu parse.
// Selain itu -> Error jelas. JSON rusak -> Error jelas, bukan dataset
// kosong. MyActivity.html TIDAK diterima (adapter ini JSON-only;
// HTML butuh parser DOM + label Inggris, di luar scope V0.3).
function geminiNormalizeInput(input){
  var data=input;
  if(typeof input==="string"){
    try{data=JSON.parse(input);}
    catch(e){throw new Error("Gemini: JSON is not valid: "+e.message);}
  }else if(input instanceof Uint8Array){
    var text=new TextDecoder("utf-8").decode(input);
    try{data=JSON.parse(text);}
    catch(e){throw new Error("Gemini: JSON is not valid: "+e.message);}
  }else if(input instanceof Map){
    var found=null,foundName=null;
    input.forEach(function(v,k){
      if(typeof k!=="string")return;
      if(/(^|\/)MyActivity\.json$/i.test(k)){
        if(found===null||/Gemini Apps/i.test(k)){found=v;foundName=k;}
      }
    });
    if(found===null)throw new Error("Gemini: no MyActivity.json in the ZIP entries (present: "+Array.from(input.keys()).slice(0,8).join(", ")+"). Make sure the Takeout My Activity / Gemini Apps export is included.");
    var s=typeof found==="string"?found:new TextDecoder("utf-8").decode(found);
    try{data=JSON.parse(s);}
    catch(e){throw new Error("Gemini: MyActivity.json ("+foundName+") is corrupt, JSON cannot be parsed: "+e.message);}
  }
  if(Array.isArray(data))return data;
  if(data&&typeof data==="object"){
    if(Array.isArray(data.activities))return data.activities;
  }
  throw new Error("Gemini: input shape is not recognized, expected MyActivity.json text/array, an {activities:[...]} object, or a Takeout ZIP entry Map");
}

function adaptGemini(input,importId){
  // importId diterima sesuai kontrak adaptXxx(input, importId) tapi tidak
  // dipakai per row: bentuk row computeStats tidak membawa import_id;
  // engine mencatatnya di st.importReport / envelope dataset (V0.2).
  void importId;
  var entries=geminiNormalizeInput(input);
  var rows=[];
  var skippedMap={};
  function skip(reason){skippedMap[reason]=(skippedMap[reason]||0)+1;}
  var notes=[];
  var chatIds={};
  var noLinkChats=0;
  var missingResponse=0;
  // Takeout mengurutkan terbaru dulu; urutkan kronologis supaya rows
  // deterministik (computeStats sendiri tidak peduli urutan, tapi
  // pengelompokan per link chat + laporan jadi bisa dibaca).
  var sorted=entries.slice().sort(function(a,b){
    var da=a&&typeof a==="object"?geminiParseTs(a.time).getTime():NaN;
    var db=b&&typeof b==="object"?geminiParseTs(b.time).getTime():NaN;
    if(isNaN(da)&&isNaN(db))return 0;
    if(isNaN(da))return 1;
    if(isNaN(db))return -1;
    return da-db;
  });
  sorted.forEach(function(entry){
    if(!entry||typeof entry!=="object"){skip("invalid_entry");return;}
    if(!geminiIsGeminiEntry(entry)){skip("non_gemini_entry");return;}
    var d=geminiParseTs(entry.time);
    if(isNaN(d.getTime())){skip("unreadable_timestamp");return;}
    if(!geminiIsChatEntry(entry)){skip("not_a_chat_activity");return;}
    var promptText=geminiPromptOf(entry);
    var responseText=geminiResponseOf(entry);
    if(promptText===""&&responseText===""){skip("empty_entry");return;}
    if(responseText==="")missingResponse++;
    var chatId=geminiChatIdOf(entry);
    if(chatId)chatIds[chatId]=true;
    else noLinkChats++;
    rows.push({
      d:d,
      model:null, // Takeout tidak mencatat model (Hansard: "Takeout
      // includes no models"). JANGAN isi dari subtitles atau tebakan.
      provider:null, // Gemini tidak mencatat provider; JANGAN isi "google".
      prompt:geminiEstimateTokens(promptText),
      completion:geminiEstimateTokens(responseText)
    });
  });
  var chatCount=Object.keys(chatIds).length+noLinkChats;
  if(chatCount>0)notes.push(chatCount+" percakapan ("+Object.keys(chatIds).length+" with a chat link, "+noLinkChats+" without a link) from "+entries.length+" entri aktivitas.");
  if(missingResponse>0)notes.push(missingResponse+" entries without a response in Takeout (completion 0, prompt still counted); Takeout sometimes omits responses and does not rebuild them.");
  notes.push("Token estimated from text (ceil(characters/4)); cost unavailable (Takeout records no cost).");
  notes.push("Model null in all rows: Takeout does not record a model, Model DNA cannot be shown for Gemini from this export.");
  notes.push("Provider null in all rows: Gemini does not record a provider.");
  var skipped=Object.keys(skippedMap).map(function(k){return {reason:k,count:skippedMap[k]};});
  return {rows:rows,report:{platform:"gemini",records:rows.length,skipped:skipped,notes:notes,tokensAccuracy:"estimated"}};
}
/* GEMINI-ADAPTER-END */

if(typeof module!=="undefined"&&module.exports)module.exports={adaptGemini:adaptGemini};
/* CODEX-ADAPTER-START */
/* Adapter Codex (OpenAI Codex CLI) untuk AI Wrapped V0.3
   (work/v03-codex-claudecode/REPORT.md).
   Input: string JSONL yang sudah di-decode (satu file rollout), atau
   array baris (string per baris). Satu file = satu sesi Codex.
   Format terverifikasi (REPORT.md §1): file rollout JSONL di
   ~/.codex/sessions/YYYY/MM/DD/rollout-<ts>-<thread_id>.jsonl
   (arsip di archived_sessions/ bentuknya sama). Tiap baris:
   {"timestamp": ISO 8601 Z, "ordinal": n (opsional, versi baru),
    "type": "<RolloutItem>", "payload": {...}}.
   Token usage HANYA dari event_msg token_count:
   payload.info.total_token_usage (KUMULATIF per sesi)
   {input_tokens, cached_input_tokens, output_tokens,
    reasoning_output_tokens, total_tokens}.
   Satu row = satu API call = satu delta positif total_token_usage
   terhadap event token_count sebelumnya. last_token_usage TIDAK
   dijumlahkan: Codex mengulang nilai stale-nya pada event
   rate-limit-only, jadi menjumlahkannya double-count (sumber:
   toolpath codex.md § token_count, openai/codex #14489/#17539).
   input_tokens SUDAH mencakup cached_input_tokens (bukan dijumlah
   lagi); reasoning_output_tokens adalah SUBSET dari output_tokens
   (bukan ditambah). Model = payload.model turn_context terbaru
   sebelum event (atau payload.model session_state bila ada);
   provider = payload.model_provider session_meta (null bila absen).
   Biaya: rollout TIDAK mencatat biaya (hanya rate_limits plan_type /
   used_percent) -> cost null / unavailable, BUKAN 0.
   Isi prompt/completion TIDAK dibaca (response_item message content,
   reasoning encrypted_content, dan function_call arguments tidak
   disentuh). Baris bukan token_count adalah struktural dan diabaikan
   tanpa dihitung skipped. Baris token_count yang tidak bisa dipakai
   dibuang dan dihitung di report.skipped. */
function adaptCodex(input, importId){
  var lines;
  if(typeof input==="string")lines=input.split(/\r\n|\n|\r/);
  else if(Array.isArray(input))lines=input;
  else throw new Error("adaptCodex: input must be a JSONL string or an array of rows.");
  /* parseTs verbatim dari generator.html + guard rentang 2000-2100
     (pola adaptOpenCode): epoch 0 / junk tidak boleh jadi baris 1970. */
  function readTs(raw){
    var d;
    if(typeof raw==="number")d=new Date(raw<1e12?raw*1000:raw);
    else if(typeof raw==="string"){
      if(/^\d+$/.test(raw)){var n=+raw;d=new Date(n<1e12?n*1000:n);}
      else d=new Date(raw);
    }else return null;
    if(!d||isNaN(d.getTime()))return null;
    var ms=d.getTime();
    if(ms<946684800000||ms>4102444800000)return null;
    return d;
  }
  function num(v){return (typeof v==="number"&&isFinite(v))?v:0;}
  function hasNum(v){return typeof v==="number"&&isFinite(v);}
  var rows=[],skipped={},resets=0,lineCount=0;
  function bump(reason){skipped[reason]=(skipped[reason]||0)+1;}
  var model=null,provider=null,prev=null;
  for(var i=0;i<lines.length;i++){
    var ln=lines[i];
    if(typeof ln!=="string")continue;
    if(ln.trim()==="")continue;
    lineCount++;
    var rec;
    try{rec=JSON.parse(ln);}
    catch(e){bump("bad-json");continue;}
    if(!rec||typeof rec!=="object"){bump("bad-json");continue;}
    var type=rec.type,payload=rec.payload;
    if(type==="session_meta"&&payload&&typeof payload==="object"){
      if(typeof payload.model_provider==="string"&&payload.model_provider!=="")provider=payload.model_provider;
      continue;
    }
    if(type==="turn_context"&&payload&&typeof payload==="object"){
      if(typeof payload.model==="string"&&payload.model!=="")model=payload.model;
      continue;
    }
    if(type==="session_state"&&payload&&typeof payload==="object"){
      /* Bentuk session_state saat model switch belum terverifikasi
         penuh (REPORT.md §5): hanya pakai bila membawa model string. */
      if(typeof payload.model==="string"&&payload.model!=="")model=payload.model;
      continue;
    }
    if(type!=="event_msg"||!payload||typeof payload!=="object")continue;
    if(payload.type!=="token_count")continue;
    var d=readTs(rec.timestamp);
    if(!d){bump("bad-timestamp");continue;}
    var info=payload.info;
    if(!info||typeof info!=="object"){bump("token-count-no-info");continue;}
    var tot=info.total_token_usage;
    if(!tot||typeof tot!=="object"||(!hasNum(tot.input_tokens)&&!hasNum(tot.output_tokens)&&!hasNum(tot.total_tokens))){
      bump("token-count-bad-usage");continue;
    }
    var cur={input:num(tot.input_tokens),cached:num(tot.cached_input_tokens),
      output:num(tot.output_tokens),reasoning:num(tot.reasoning_output_tokens),
      total:num(tot.total_tokens)};
    var dIn,dOut;
    if(prev===null){dIn=cur.input;dOut=cur.output;}
    else if(cur.total<prev.total){
      /* Counter kumulatif turun: sesi di-reset / file disambung dari
         sesi baru. Keputusan adapter (REPORT.md §3): delta = nilai
         kumulatif saat ini, bukan negatif. */
      resets++;dIn=cur.input;dOut=cur.output;
    }else{
      dIn=Math.max(0,cur.input-prev.input);
      dOut=Math.max(0,cur.output-prev.output);
    }
    prev=cur;
    if(dIn+dOut<=0){bump("token-count-zero-delta");continue;}
    rows.push({d:d,model:model,provider:provider,prompt:dIn,completion:dOut});
  }
  var skippedList=Object.keys(skipped).map(function(k){return {reason:k,count:skipped[k]};});
  var notes=[];
  notes.push("Source: one Codex rollout JSONL file ("+lineCount+" non-empty rows).");
  notes.push("Token actual from token_count events (delta of cumulative total_token_usage; last_token_usage is not summed, see the adapter header). Input already includes cached; reasoning is a subset of output, not added.");
  if(provider)notes.push("Provider detected from session_meta: "+provider+".");
  else notes.push("Provider is not recorded in session_meta (model_provider absent), provider null in all rows.");
  if(model)notes.push("Last model seen: "+model+" (from the newest turn_context/session_state).");
  else notes.push("Model is not recorded in any turn_context, model null in all rows.");
  if(resets)notes.push("Cumulative counter dropped "+resets+"x (session reset), the delta is computed from the cumulative value at that point.");
  notes.push("Cost is not recorded in Codex rollouts (only rate limit plan/used_percent): cost null, accuracy unavailable, not 0 and not free.");
  notes.push("Prompt/completion contents are not read. Rows other than token_count (response_item, task lifecycle, etc.) are structural and are not counted as skipped.");
  return {rows:rows,report:{platform:"codex",records:rows.length,skipped:skippedList,notes:notes,
    tokensAccuracy:"actual",costAccuracy:"unavailable",costTotal:null,costCurrency:null}};
}
/* CODEX-ADAPTER-END */
/* CLAUDECODE-ADAPTER-START */
/* Adapter Claude Code untuk AI Wrapped V0.3
   (work/v03-codex-claudecode/REPORT.md).
   Input: string JSONL yang sudah di-decode (satu file transkrip),
   atau array baris (string per baris). Satu file = satu percakapan.
   Format terverifikasi (REPORT.md §1): file transkrip JSONL di
   ~/.claude/projects/<cwd-slug>/<session-id>.jsonl. Tiap baris satu
   objek {type, timestamp, sessionId, uuid, parentUuid, message, ...}.
   Satu row = satu balasan asisten = satu message.id. Tiap balasan
   membawa message.usage ACTUAL {input_tokens, output_tokens,
   cache_read_input_tokens, cache_creation_input_tokens}.
   DEDUP WAJIB (dua sumber independen, REPORT.md §1): satu balasan
   ditulis di bawah beberapa uuid dengan message.id yang sama dan
   usage yang diulang di tiap salinan; resume/rewind menulis ulang
   record yang sama. Tanpa dedup, token terhitung 2-3x lipat.
   Aturan: lewati bila uuid sudah terlihat, lalu lewati bila
   message.id sudah terlihat (yang pertama dalam urutan file menang).
   prompt = input_tokens + cache_read_input_tokens +
   cache_creation_input_tokens (konteks yang dikirim per turn;
   cache_creation adalah token input yang ditulis ke cache di turn
   itu, analog dengan cache.write di OpenCode). completion =
   output_tokens. output_tokens_details.thinking_tokens adalah
   SUBSET dari output, tidak ditambah.
   Model = message.model; "<synthetic>" + isApiErrorMessage berarti
   panggilan API GAGAL, bukan balasan, jadi dibuang (skipped).
   Provider TIDAK tercatat di transkrip mana pun -> null.
   Biaya TIDAK tercatat di transkrip -> cost null / unavailable.
   Isi prompt/completion TIDAK dibaca (message.content tidak pernah
   disentuh; baris user/system/bookkeeping diabaikan tanpa dihitung
   skipped). File subagent (<session>/subagents/agent-*.jsonl)
   TIDAK termasuk bila hanya file utama yang diunggah; itu file
   terpisah, bukan baris di file ini. */
function adaptClaudeCode(input, importId){
  var lines;
  if(typeof input==="string")lines=input.split(/\r\n|\n|\r/);
  else if(Array.isArray(input))lines=input;
  else throw new Error("adaptClaudeCode: input must be a JSONL string or an array of rows.");
  /* parseTs verbatim dari generator.html + guard rentang 2000-2100
     (pola adaptOpenCode): epoch 0 / junk tidak boleh jadi baris 1970. */
  function readTs(raw){
    var d;
    if(typeof raw==="number")d=new Date(raw<1e12?raw*1000:raw);
    else if(typeof raw==="string"){
      if(/^\d+$/.test(raw)){var n=+raw;d=new Date(n<1e12?n*1000:n);}
      else d=new Date(raw);
    }else return null;
    if(!d||isNaN(d.getTime()))return null;
    var ms=d.getTime();
    if(ms<946684800000||ms>4102444800000)return null;
    return d;
  }
  function num(v){return (typeof v==="number"&&isFinite(v))?v:0;}
  function hasNum(v){return typeof v==="number"&&isFinite(v);}
  var rows=[],skipped={},lineCount=0;
  function bump(reason){skipped[reason]=(skipped[reason]||0)+1;}
  var seenUuid={},seenMsgId={};
  for(var i=0;i<lines.length;i++){
    var ln=lines[i];
    if(typeof ln!=="string")continue;
    if(ln.trim()==="")continue;
    lineCount++;
    var rec;
    try{rec=JSON.parse(ln);}
    catch(e){bump("bad-json");continue;}
    if(!rec||typeof rec!=="object"){bump("bad-json");continue;}
    if(rec.type!=="assistant")continue;
    if(typeof rec.uuid==="string"&&rec.uuid!==""){
      if(seenUuid[rec.uuid]){bump("duplicate-uuid");continue;}
      seenUuid[rec.uuid]=1;
    }
    var msg=rec.message;
    if(!msg||typeof msg!=="object"){bump("assistant-no-message");continue;}
    if(msg.model==="<synthetic>"||rec.isApiErrorMessage===true){bump("synthetic-failed-call");continue;}
    var mid=(typeof msg.id==="string"&&msg.id!=="")?msg.id:null;
    if(mid){
      if(seenMsgId[mid]){bump("duplicate-message-id");continue;}
      seenMsgId[mid]=1;
    }
    var u=msg.usage;
    if(!u||typeof u!=="object"||(!hasNum(u.input_tokens)&&!hasNum(u.output_tokens)&&!hasNum(u.cache_read_input_tokens)&&!hasNum(u.cache_creation_input_tokens))){
      bump("no-usage");continue;
    }
    var d=readTs(rec.timestamp);
    if(!d){bump("bad-timestamp");continue;}
    var prompt=num(u.input_tokens)+num(u.cache_read_input_tokens)+num(u.cache_creation_input_tokens);
    var completion=num(u.output_tokens);
    rows.push({d:d,
      model:(typeof msg.model==="string"&&msg.model!=="")?msg.model:null,
      provider:null,prompt:prompt,completion:completion});
  }
  var skippedList=Object.keys(skipped).map(function(k){return {reason:k,count:skipped[k]};});
  var notes=[];
  notes.push("Source: one Claude Code JSONL transcript file ("+lineCount+" non-empty rows).");
  notes.push("Token actual from message.usage per reply (prompt = input + cache_read + cache_creation; completion = output; thinking_tokens is a subset of output, not added).");
  notes.push("Double dedup: the same uuid (resume/rewind replay) and the same message.id (one reply under several uuids) are each counted only once, the first in file order wins.");
  notes.push("Failed API calls (model <synthetic> / isApiErrorMessage) are discarded, not counted as replies.");
  notes.push("Provider is not recorded in Claude Code transcripts, provider null in all rows. Cost is not recorded: cost null, accuracy unavailable, not 0 and not free.");
  notes.push("Prompt/completion contents are not read (message.content is untouched). Subagent files (subagents/agent-*.jsonl) are not included when only the main file is uploaded.");
  return {rows:rows,report:{platform:"claudecode",records:rows.length,skipped:skippedList,notes:notes,
    tokensAccuracy:"actual",costAccuracy:"unavailable",costTotal:null,costCurrency:null}};
}
/* CLAUDECODE-ADAPTER-END */
/* OPENROUTER-ADAPTER-START */
// Adapter OpenRouter untuk AI Wrapped V0.3 (worker v03-gateway).
// Fungsi murni: adaptOpenRouter(input, importId) -> {rows, report}.
// rows dalam bentuk row computeStats: {d:Date, model, provider, prompt,
// completion, requests}. Kontrak: work/v02/merge/REPORT.md (kontrak adapter
// V0.2). Isi prompt/completion TIDAK masuk schema (DATA-SCHEMA.md §2.4):
// sumber ini tidak membawa isi percakapan sama sekali.
// Blok ini disisipkan ke generator.html oleh koordinator; nama-nama
// berprefix openrouter* supaya tidak bentrok dengan kode yang ada.
// Versi standalone file ini dipakai check-gateway.js lewat vm (tanpa DOM).
//
// SUMBER FORMAT (terverifikasi, lihat REPORT.md §2):
//   - OpenRouter Docs, "Activity Export" (openrouter.ai/docs/cookbook/
//     administration/activity-export, diperbarui 2026-11-12): ekspor CSV/PDF
//     dari halaman Activity adalah data AGREGAT, dikelompokkan per model /
//     API key / creator dan per satuan waktu (menit/jam/hari/bulan). Metrik:
//     Spend (kredit OpenRouter + estimasi BYOK), Tokens (prompt+completion),
//     Requests.
//   - OpenRouter OpenAPI spec (github.com/openrouterteam/docs, openapi.yaml),
//     skema ActivityItem untuk GET /api/v1/activity: date (YYYY-MM-DD),
//     model, model_permaslug, provider_name, endpoint_id, requests,
//     prompt_tokens, completion_tokens, reasoning_tokens, cached_tokens,
//     usage ("Total cost in USD (OpenRouter credits spent)"),
//     byok_usage_inference ("BYOK inference cost in USD").
//   - OpenRouter Docs, "Activity" (openrouter.ai/docs/guides/features/
//     activity): GET /api/v1/activity mengembalikan pemakaian harian yang
//     dikelompokkan per model endpoint, hanya 30 hari UTC terakhir yang
//     selesai, butuh Management API key.
//
// BENTUK INPUT (diputuskan worker ini, didokumentasikan di REPORT.md §5):
//   - string JSON: isi respons GET /api/v1/activity yang disimpan sebagai
//     file, yaitu {"data":[ActivityItem,...]} atau array [ActivityItem,...]
//     polos. Ini impor FILE (respons yang disimpan), adapter tidak pernah
//     memanggil API dan tidak butuh API key.
//   - string CSV: teks CSV yang header-nya memakai nama field ActivityItem
//     (date, model, provider_name, requests, prompt_tokens,
//     completion_tokens, usage, byok_usage_inference, cached_tokens,
//     reasoning_tokens, ...). Daftar header kolom ekspor CSV dashboard
//     TIDAK dipublikasikan di docs resmi, jadi adapter hanya menerima
//     header dari field set yang terdokumentasi ini; header lain ditolak
//     dengan pesan jelas, bukan ditebak.
//   - objek ter-parse: {data:[...]} atau array ActivityItem.
//   - Uint8Array: diterima defensif (di-decode UTF-8 sendiri), supaya tidak
//     terulang insiden V0.2 (router mengoper bytes mentah ke adapter JSON).
//
// KEPUTUSAN MAPPING (alasan lengkap di REPORT.md §3):
//   - Satu baris ActivityItem = SATU baris agregat harian per model+endpoint,
//     dengan requests = jumlah request hari itu. Row membawa field requests
//     (DATA-SCHEMA.md §1: satu record boleh mewakili banyak request).
//     PERHATIAN ROUTER: computeStats yang ada menghitung total dari jumlah
//     baris; router/koordinator WAJIB menjumlah r.requests (lihat REPORT.md
//     §5), kalau tidak total request undercount.
//   - Timestamp = tanggal baris pada 00:00:00 UTC. Distribusi jam TIDAK
//     tersedia dari sumber agregat harian: semua baris jatuh di jam 00 UTC,
//     jadi peak hour / nightShare dari dataset ini tidak bermakna (dicatat
//     di notes, bukan disembunyikan).
//   - Token actual: prompt = prompt_tokens, completion = completion_tokens
//     apa adanya. reasoning_tokens SUDAH termasuk di completion_tokens untuk
//     penagihan (docs Activity Export), jadi tidak ditambah lagi.
//     cached_tokens adalah subset dari prompt_tokens (spec ActivityItem),
//     jadi tidak ditambah lagi dan tidak dipisah (computeStats tidak punya
//     field cached per row).
//   - Biaya actual USD: usage = "Total cost in USD (OpenRouter credits
//     spent)" menurut spec, jadi currency "USD". byok_usage_inference adalah
//     ESTIMASI menurut docs ("Estimated BYOK Spend ... estimated based on
//     market rates ... don't reflect any discounts"), jadi bila ada byok > 0,
//     costAccuracy keseluruhan jadi "estimated" (actual + estimated tidak
//     pernah dijumlah tanpa penanda, DATA-SCHEMA.md §3). Bila tidak ada
//     byok, costAccuracy "actual". Bila tidak ada satu pun baris membawa
//     usage, biaya unavailable (bukan 0).
//   - Provider = provider_name bila ada, else null. Model = model, else null.
//   - Request gagal: docs tidak menyebut apakah angka requests mencakup
//     request gagal. TIDAK ada klaim tingkat keberhasilan; adapter tidak
//     mengarangnya.

// Cerminan parseTs generator.html (baris 1663): epoch detik/milidetik sebagai
// number atau string digit, sisanya new Date(v). Tambahan adapter: bentuk
// tanggal "YYYY-MM-DD" (satu-satunya bentuk date di ActivityItem) dibaca
// sebagai 00:00:00 UTC; nilai 0 / null / "" dianggap tak terbaca, bukan
// 1970-01-01.
function openrouterParseTs(v){
  if(v===null||v===undefined||v===""||v===0)return new Date(NaN);
  if(typeof v==="number")return new Date(v<1e12?v*1000:v);
  if(typeof v==="string"){
    if(/^\d+$/.test(v)){var n=+v;return new Date(n<1e12?n*1000:n);}
    if(/^\d{4}-\d{2}-\d{2}$/.test(v))return new Date(v+"T00:00:00Z");
    return new Date(v);
  }
  return new Date(NaN);
}

// Guard rentang (pola adaptOpenCode): tolak tanggal tak terbaca dan tahun di
// luar 2000-2100.
function openrouterReadTs(raw){
  var d=openrouterParseTs(raw);
  if(!d||isNaN(d.getTime()))return null;
  var ms=d.getTime();
  if(ms<946684800000||ms>4102444800000)return null;
  return d;
}

function openrouterNum(v){
  return (typeof v==="number"&&isFinite(v))?v:0;
}
function openrouterHasNum(v){
  return typeof v==="number"&&isFinite(v);
}
function openrouterStr(v){
  return (typeof v==="string"&&v!=="")?v:null;
}

// Parser CSV minimal, dependency-free: dukung field ber-quote ("..."),
// koma di dalam quote, "" sebagai escape quote, CRLF/LF. Tanpa DOM.
function openrouterParseCsv(text){
  var rows=[],row=[],field="",quoted=false,i,c;
  for(i=0;i<text.length;i++){
    c=text[i];
    if(quoted){
      if(c==='"'){
        if(text[i+1]==='"'){field+='"';i++;}
        else quoted=false;
      }else field+=c;
    }else if(c==='"'&&field===""){quoted=true;}
    else if(c===","){row.push(field);field="";}
    else if(c==="\n"||c==="\r"){
      if(c==="\r"&&text[i+1]==="\n")i++;
      row.push(field);field="";
      rows.push(row);row=[];
    }else field+=c;
  }
  if(field!==""||row.length){row.push(field);rows.push(row);}
  // Buang baris kosong (mis. newline terakhir).
  return rows.filter(function(r){
    return r.some(function(f){return f.trim()!=="";});
  });
}

function openrouterCsvToItems(text){
  var grid=openrouterParseCsv(text);
  if(!grid.length)throw new Error("OpenRouter CSV file is empty.");
  var header=grid[0].map(function(h){return h.trim().toLowerCase();});
  function col(name){return header.indexOf(name);}
  var iDate=col("date");
  if(iDate<0)throw new Error("OpenRouter CSV has no date column. The accepted header uses the official ActivityItem field names (date, model, provider_name, requests, prompt_tokens, completion_tokens, usage, byok_usage_inference, ...). Header read: "+grid[0].join(", "));
  var iModel=col("model"),iProv=col("provider_name"),iReq=col("requests");
  var iPrompt=col("prompt_tokens"),iComp=col("completion_tokens");
  var iUsage=col("usage"),iByok=col("byok_usage_inference");
  if(iPrompt<0&&iComp<0)throw new Error("OpenRouter CSV has neither a prompt_tokens nor a completion_tokens column. This export carries no token counts.");
  var items=[];
  for(var r=1;r<grid.length;r++){
    var g=grid[r];
    function at(i){return (i<0||i>=g.length)?"":g[i].trim();}
    function numAt(i){
      var s=at(i);
      if(s==="")return null;
      var n=Number(s);
      return isFinite(n)?n:null;
    }
    items.push({
      date:at(iDate),
      model:at(iModel)||null,
      provider_name:at(iProv)||null,
      requests:numAt(iReq),
      prompt_tokens:numAt(iPrompt),
      completion_tokens:numAt(iComp),
      usage:numAt(iUsage),
      byok_usage_inference:numAt(iByok)
    });
  }
  return items;
}

function adaptOpenRouter(input, importId){
  var items;
  if(input instanceof Uint8Array){
    input=new TextDecoder("utf-8").decode(input);
  }
  if(typeof input==="string"){
    var t=input.trim();
    if(t==="")
      throw new Error("OpenRouter file is empty.");
    if(t[0]==="{"||t[0]==="["){
      var parsed;
      try{parsed=JSON.parse(t);}
      catch(e){throw new Error("OpenRouter JSON file cannot be parsed: "+e.message);}
      items=adaptOpenRouter._fromJson(parsed);
    }else{
      items=openrouterCsvToItems(t);
    }
  }else if(input&&typeof input==="object"){
    items=adaptOpenRouter._fromJson(input);
  }else{
    throw new Error("OpenRouter input shape is not recognized. Accepted: a JSON/CSV string, a {data:[...]} object or ActivityItem array, or a Uint8Array.");
  }
  var rows=[],skipped={},costUsage=0,costByok=0,costKnown=0,byokPositive=false;
  var totalRequests=0,defaultedRequests=0;
  function bump(reason){skipped[reason]=(skipped[reason]||0)+1;}
  for(var i=0;i<items.length;i++){
    var it=items[i];
    if(!it||typeof it!=="object"){bump("bad-row");continue;}
    var d=openrouterReadTs(it.date);
    if(!d){bump("bad-timestamp");continue;}
    var hasPrompt=openrouterHasNum(it.prompt_tokens);
    var hasComp=openrouterHasNum(it.completion_tokens);
    if(!hasPrompt&&!hasComp){bump("no-tokens");continue;}
    var req=it.requests;
    if(!openrouterHasNum(req)||req<1){req=1;defaultedRequests++;}
    else req=Math.floor(req);
    totalRequests+=req;
    rows.push({
      d:d,
      model:openrouterStr(it.model),
      provider:openrouterStr(it.provider_name),
      prompt:openrouterNum(it.prompt_tokens),
      completion:openrouterNum(it.completion_tokens),
      requests:req
    });
    if(openrouterHasNum(it.usage)){costUsage+=it.usage;costKnown++;}
    if(openrouterHasNum(it.byok_usage_inference)){
      costByok+=it.byok_usage_inference;
      if(it.byok_usage_inference>0)byokPositive=true;
    }
  }
  var skippedList=Object.keys(skipped).map(function(k){return {reason:k,count:skipped[k]};});
  var notes=[];
  notes.push("Source: daily aggregates per model+endpoint (ActivityItem GET /api/v1/activity): "+rows.length+" aggregate rows represent "+totalRequests+" request.");
  notes.push("Each row’s timestamp = its date at 00:00:00 UTC; no hourly distribution is available from this source, so peak hour / nightShare are meaningless.");
  notes.push("Token actual (prompt_tokens, completion_tokens); reasoning is already included in completion, cache is already included in prompt, nothing is added twice.");
  if(defaultedRequests>0)notes.push(defaultedRequests+" rows without a valid requests column count as 1 request per row.");
  var costTotal=null,costCurrency=null,costAccuracy="unavailable";
  if(costKnown>0){
    costTotal=Math.round((costUsage+costByok)*1000000)/1000000;
    costCurrency="USD";
    costAccuracy=byokPositive?"estimated":"actual";
    notes.push("Cost "+costAccuracy+" USD total "+costTotal+" (usage/kredit "+Math.round(costUsage*1000000)/1000000+" + BYOK "+Math.round(costByok*1000000)/1000000+"). BYOK is an estimate per the OpenRouter docs (market rates, no discounts), so when BYOK > 0 the overall accuracy is estimated.");
  }else{
    notes.push("No rows carry a usage number, so cost is unavailable (not 0).");
  }
  notes.push("The activity API source only keeps the last 30 UTC days; this file cannot represent a full year unless the user collects daily exports.");
  notes.push("The docs do not say whether the requests number includes failed requests; no success-rate claim is made.");
  return {rows:rows,report:{
    platform:"openrouter",
    records:rows.length,
    skipped:skippedList,
    notes:notes,
    costTotal:costTotal,
    costCurrency:costCurrency,
    tokensAccuracy:"actual",
    costAccuracy:costAccuracy,
    totalRequests:totalRequests
  }};
}

// Normalisasi nilai JSON ke array ActivityItem: envelope {data:[...]} atau
// array polos. Bentuk lain -> throw jelas.
adaptOpenRouter._fromJson=function(parsed){
  if(Array.isArray(parsed))return parsed;
  if(parsed&&typeof parsed==="object"&&Array.isArray(parsed.data))return parsed.data;
  throw new Error("OpenRouter JSON file is not recognized. Accepted: a GET /api/v1/activity response as a file, i.e. {\"data\":[ActivityItem,...]} or a plain [ActivityItem,...] array.");
};
/* OPENROUTER-ADAPTER-END */
/* LITELLM-ADAPTER-START */
// Adapter LiteLLM untuk AI Wrapped V0.3 (worker v03-gateway).
// Fungsi murni: adaptLiteLLM(input, importId) -> {rows, report}.
// rows dalam bentuk row computeStats: {d:Date, model, provider, prompt,
// completion, requests}. Kontrak: work/v02/merge/REPORT.md (kontrak adapter
// V0.2). Isi prompt/completion TIDAK masuk schema (DATA-SCHEMA.md §2.4):
// adapter ini TIDAK PERNAH membaca kolom messages/response (isi percakapan)
// yang ada di tabel spend log.
// Blok ini disisipkan ke generator.html oleh koordinator; nama-nama
// berprefix litellm* supaya tidak bentrok dengan kode yang ada.
// Versi standalone file ini dipakai check-gateway.js lewat vm (tanpa DOM).
//
// SUMBER FORMAT (terverifikasi, lihat REPORT.md §2):
//   - LiteLLM Docs, "Spend Tracking" (docs.litellm.ai/docs/proxy/
//     cost_tracking): tabel LiteLLM_SpendLogs, satu baris per request.
//     Contoh entri: api_key (hash), user, team_id, request_tags, end_user,
//     model_group, api_base, spend (dalam $), total_tokens,
//     completion_tokens, prompt_tokens, metadata {attempted_fallbacks,
//     original_model_group}. Endpoint GET /spend/logs/v2 adalah jalur yang
//     direkomendasikan untuk ekspor (paginasi, data tidak terpotong;
//     total count dibatasi 10.000, data-nya sendiri tidak).
//   - LiteLLM schema.prisma (github.com/berriai/litellm, schema.prisma),
//     model LiteLLM_SpendLogs: request_id @id, call_type, api_key, spend
//     Float @default(0.0), total_tokens / prompt_tokens / completion_tokens
//     Int @default(0), startTime / endTime DateTime, completionStartTime
//     DateTime?, model, model_id, model_group, custom_llm_provider,
//     api_base, user, metadata Json?, cache_hit, request_tags, team_id,
//     organization_id, end_user, status String?, dan kolom lain. Dokumen
//     cost_tracking juga mendefinisikan model = model yang dipakai,
//     model_group = grup routing, custom_llm_provider = provider.
//   - KOREKSI PREMIS (seperti koreksi OpenCode JSONL di V0.2): LiteLLM
//     TIDAK punya file SQLite. schema.prisma mem-pin provider postgresql
//     dan litellm/proxy/db/db_url_settings.py hanya mengizinkan skema
//     postgresql/postgres; pesan error-nya eksplisit menyebut SQLite tidak
//     didukung. Jadi adapter ini TIDAK menerima SQLite; yang diterima adalah
//     file JSON/CSV dari spend logs (lihat BENTUK INPUT).
//   - LiteLLM Docs, "Requests that price to $0" (cost_tracking): request
//     yang membawa usage tapi berharga $0 pada model yang tarifnya bukan nol
//     tetap ditulis spend = 0, dan LiteLLM menandainya lewat WARNING log +
//     counter Prometheus litellm_zero_cost_requests_total (alasan:
//     missing_pricing_key / pricing_not_applied / cost_calculation_error).
//     Model gratis (semua tarif 0) tidak ditandai. Jadi spend = 0 AMBIGU:
//     bisa benar-benar gratis, bisa tarif hilang. Diperlakukan sebagai
//     biaya tak diketahui (sentinel), sama seperti aturan cost: 0 di
//     adaptOpenCode V0.2, bukan sebagai gratis.
//
// BENTUK INPUT (diputuskan worker ini, didokumentasikan di REPORT.md §5):
//   - string JSON: isi respons GET /spend/logs/v2 yang disimpan sebagai
//     file, yaitu {"data":[...], "total":N, "page":1, ...} atau array
//     [spendLog,...] polos, atau array berisi beberapa envelope
//     {"data":[...]} (gabungan halaman ekspor, di-flatten). Ini impor FILE
//     (respons yang disimpan), adapter tidak pernah memanggil API dan tidak
//     butuh API key.
//   - string CSV: teks CSV yang header-nya memakai nama field spend log
//     (request_id, startTime, endTime, model, model_group,
//     custom_llm_provider, prompt_tokens, completion_tokens, spend,
//     status, ...). Daftar header kolom ekspor CSV Admin UI TIDAK
//     dipublikasikan di docs resmi, jadi adapter hanya menerima header dari
//     field set yang terdokumentasi ini; header lain ditolak dengan pesan
//     jelas, bukan ditebak.
//   - objek ter-parse: envelope / array / array envelope seperti di atas.
//   - Uint8Array: diterima defensif (di-decode UTF-8 sendiri), supaya tidak
//     terulang insiden V0.2 (router mengoper bytes mentah ke adapter JSON).
//
// KEPUTUSAN MAPPING (alasan lengkap di REPORT.md §3):
//   - Satu baris spend log = SATU request (requests: 1). LiteLLM mencatat
//     tiap upstream attempt secara terpisah (docs cost_tracking), jadi
//     retry/fallback bisa muncul sebagai baris sendiri; adapter tidak
//     men-dedup (tidak bisa membedakan retry dari request sah yang sama).
//   - Timestamp = startTime; bila kosong, fallback endTime. Bentuk
//     "YYYY-MM-DD HH:MM:SS" (format parameter /spend/logs/v2, tanpa zona)
//     dibaca sebagai UTC. Guard rentang 2000-2100 seperti adaptOpenCode.
//   - Model = kolom model (model yang benar-benar dipakai); bila kosong,
//     fallback model_group; bila keduanya kosong, null. Provider =
//     custom_llm_provider bila ada, else null. Provider TIDAK diturunkan
//     dari api_base atau dari prefix nama model.
//   - Token actual: prompt = prompt_tokens, completion = completion_tokens.
//     Tidak ada hitungan token cache di LiteLLM_SpendLogs (cache_hit hanya
//     string ya/tidak), jadi cached_tokens null di schema.
//   - Biaya actual USD: spend dalam $ menurut docs. spend > 0 dijumlah ke
//     costTotal, currency "USD", accuracy "actual" (precedent OpenCode:
//     biaya gateway yang dihitung dari cost map tetap actual; catatan di
//     notes menjelaskan ini biaya gateway dari model cost map, bukan
//     tagihan provider). spend = 0 atau hilang = biaya tak diketahui,
//     tidak masuk total, dihitung di notes (bukan gratis).
//   - Request gagal: kolom status mencatat 'success'/'failure' (docs +
//     view spend_daily_v1 menghitung failures). Baris status failure
//     DIBUANG dan dihitung di skipped reason "request-gagal" (keputusan
//     yang didokumentasikan, mengikuti 9Router yang hanya menghitung
//     request ok; jumlahnya tampil di laporan, tidak hilang diam-diam).
//     Baris tanpa status (null/kosong) tetap dihitung.

// Cerminan parseTs generator.html (baris 1663) + penanganan bentuk
// "YYYY-MM-DD HH:MM:SS" tanpa zona (parameter /spend/logs/v2) sebagai UTC.
function litellmParseTs(v){
  if(v===null||v===undefined||v===""||v===0)return new Date(NaN);
  if(typeof v==="number")return new Date(v<1e12?v*1000:v);
  if(typeof v==="string"){
    if(/^\d+$/.test(v)){var n=+v;return new Date(n<1e12?n*1000:n);}
    if(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/.test(v))
      return new Date(v.replace(" ","T")+"Z");
    return new Date(v);
  }
  return new Date(NaN);
}

// Guard rentang (pola adaptOpenCode): tolak tanggal tak terbaca dan tahun di
// luar 2000-2100.
function litellmReadTs(raw){
  var d=litellmParseTs(raw);
  if(!d||isNaN(d.getTime()))return null;
  var ms=d.getTime();
  if(ms<946684800000||ms>4102444800000)return null;
  return d;
}

function litellmNum(v){
  return (typeof v==="number"&&isFinite(v))?v:0;
}
function litellmHasNum(v){
  return typeof v==="number"&&isFinite(v);
}
function litellmStr(v){
  return (typeof v==="string"&&v!=="")?v:null;
}

// Parser CSV minimal, dependency-free: dukung field ber-quote ("..."),
// koma di dalam quote, "" sebagai escape quote, CRLF/LF. Tanpa DOM.
function litellmParseCsv(text){
  var rows=[],row=[],field="",quoted=false,i,c;
  for(i=0;i<text.length;i++){
    c=text[i];
    if(quoted){
      if(c==='"'){
        if(text[i+1]==='"'){field+='"';i++;}
        else quoted=false;
      }else field+=c;
    }else if(c==='"'&&field===""){quoted=true;}
    else if(c===","){row.push(field);field="";}
    else if(c==="\n"||c==="\r"){
      if(c==="\r"&&text[i+1]==="\n")i++;
      row.push(field);field="";
      rows.push(row);row=[];
    }else field+=c;
  }
  if(field!==""||row.length){row.push(field);rows.push(row);}
  return rows.filter(function(r){
    return r.some(function(f){return f.trim()!=="";});
  });
}

function litellmCsvToItems(text){
  var grid=litellmParseCsv(text);
  if(!grid.length)throw new Error("LiteLLM CSV file is empty.");
  var header=grid[0].map(function(h){return h.trim().toLowerCase();});
  function col(name){return header.indexOf(name);}
  var iStart=col("starttime"),iEnd=col("endtime");
  if(iStart<0&&iEnd<0)throw new Error("LiteLLM CSV has neither a startTime nor an endTime column. The accepted header uses the official spend log field names (request_id, startTime, endTime, model, model_group, custom_llm_provider, prompt_tokens, completion_tokens, spend, status, ...). Header read: "+grid[0].join(", "));
  var iModel=col("model"),iGroup=col("model_group"),iProv=col("custom_llm_provider");
  var iPrompt=col("prompt_tokens"),iComp=col("completion_tokens");
  var iSpend=col("spend"),iStatus=col("status");
  if(iPrompt<0&&iComp<0)throw new Error("LiteLLM CSV has neither a prompt_tokens nor a completion_tokens column. This export carries no token counts.");
  var items=[];
  for(var r=1;r<grid.length;r++){
    var g=grid[r];
    function at(i){return (i<0||i>=g.length)?"":g[i].trim();}
    function numAt(i){
      var s=at(i);
      if(s==="")return null;
      var n=Number(s);
      return isFinite(n)?n:null;
    }
    items.push({
      startTime:at(iStart)||null,
      endTime:at(iEnd)||null,
      model:at(iModel)||null,
      model_group:at(iGroup)||null,
      custom_llm_provider:at(iProv)||null,
      prompt_tokens:numAt(iPrompt),
      completion_tokens:numAt(iComp),
      spend:numAt(iSpend),
      status:at(iStatus)||null
    });
  }
  return items;
}

function adaptLiteLLM(input, importId){
  var items;
  if(input instanceof Uint8Array){
    input=new TextDecoder("utf-8").decode(input);
  }
  if(typeof input==="string"){
    var t=input.trim();
    if(t==="")
      throw new Error("LiteLLM file is empty.");
    if(t[0]==="{"||t[0]==="["){
      var parsed;
      try{parsed=JSON.parse(t);}
      catch(e){throw new Error("LiteLLM JSON file cannot be parsed: "+e.message);}
      items=adaptLiteLLM._fromJson(parsed);
    }else{
      items=litellmCsvToItems(t);
    }
  }else if(input&&typeof input==="object"){
    items=adaptLiteLLM._fromJson(input);
  }else{
    throw new Error("LiteLLM input shape is not recognized. Accepted: a JSON/CSV string, a {data:[...]} object / spend log array / envelope array, or a Uint8Array.");
  }
  var rows=[],skipped={},costTotal=0,costKnown=0,costZero=0,costMissing=0;
  function bump(reason){skipped[reason]=(skipped[reason]||0)+1;}
  for(var i=0;i<items.length;i++){
    var it=items[i];
    if(!it||typeof it!=="object"){bump("bad-row");continue;}
    if(typeof it.status==="string"&&it.status.toLowerCase()==="failure"){
      bump("request-gagal");continue;
    }
    var d=litellmReadTs(it.startTime!=null?it.startTime:it.endTime);
    if(!d){bump("bad-timestamp");continue;}
    var hasPrompt=litellmHasNum(it.prompt_tokens);
    var hasComp=litellmHasNum(it.completion_tokens);
    if(!hasPrompt&&!hasComp){bump("no-tokens");continue;}
    var model=litellmStr(it.model);
    if(model===null)model=litellmStr(it.model_group);
    rows.push({
      d:d,
      model:model,
      provider:litellmStr(it.custom_llm_provider),
      prompt:litellmNum(it.prompt_tokens),
      completion:litellmNum(it.completion_tokens),
      requests:1
    });
    if(litellmHasNum(it.spend)){
      if(it.spend>0){costTotal+=it.spend;costKnown++;}
      else if(it.spend===0){costZero++;}
      else costMissing++;
    }else costMissing++;
  }
  var skippedList=Object.keys(skipped).map(function(k){return {reason:k,count:skipped[k]};});
  var notes=[];
  notes.push("Source: per-request (LiteLLM_SpendLogs, GET /spend/logs/v2): "+rows.length+" rows, each row is 1 request. Retries/fallbacks are recorded as their own rows and are not deduped.");
  notes.push("Model = the model column (the one actually used), fallback model_group; provider = custom_llm_provider. Conversation contents (messages/response columns) are never read.");
  notes.push("Token actual (prompt_tokens, completion_tokens). The spend log has no cache token counts, so cached_tokens is null.");
  var costTotalOut=null,costCurrency=null,costAccuracy="unavailable";
  if(costKnown>0){
    costTotalOut=Math.round(costTotal*1000000)/1000000;
    costCurrency="USD";
    costAccuracy="actual";
    notes.push("Actual cost, USD total "+costTotalOut+" from "+costKnown+" rows with cost > 0. Cost is computed by the gateway from the model cost map, not the provider bill.");
  }else{
    notes.push("No rows with cost > 0, so cost is unavailable (not 0).");
  }
  notes.push(costZero+" rows with cost 0 (sentinel for unknown cost: could be a free model, could be a missing rate per the LiteLLM docs) and "+costMissing+" rows without a spend number; neither enters the total cost.");
  if(skipped["request-gagal"])notes.push(skipped["request-gagal"]+" failure-status rows discarded (only successful requests count, following 9Router); the count is recorded in skipped, not silently dropped.");
  notes.push("Total count for /spend/logs/v2 is capped at 10,000 (the data can still be fetched page by page); an export that only keeps the first page will undercount.");
  return {rows:rows,report:{
    platform:"litellm",
    records:rows.length,
    skipped:skippedList,
    notes:notes,
    costTotal:costTotalOut,
    costCurrency:costCurrency,
    tokensAccuracy:"actual",
    costAccuracy:costAccuracy
  }};
}

// Normalisasi nilai JSON ke array spend log: envelope {data:[...]}, array
// polos, atau array berisi beberapa envelope (gabungan halaman ekspor,
// di-flatten). Bentuk lain -> throw jelas.
adaptLiteLLM._fromJson=function(parsed){
  if(Array.isArray(parsed)){
    var out=[];
    for(var i=0;i<parsed.length;i++){
      var el=parsed[i];
      if(el&&typeof el==="object"&&Array.isArray(el.data)){
        for(var j=0;j<el.data.length;j++)out.push(el.data[j]);
      }else out.push(el);
    }
    return out;
  }
  if(parsed&&typeof parsed==="object"&&Array.isArray(parsed.data))return parsed.data;
  throw new Error("LiteLLM JSON file is not recognized. Accepted: a GET /spend/logs/v2 response as a file, i.e. {\"data\":[...]} or a plain [...] array (a combination of several envelopes is allowed).");
};
/* LITELLM-ADAPTER-END */
/* CURSOR-ADAPTER-START */
/* Adapter Cursor untuk AI Wrapped V0.3 (work/v03-local/REPORT.md).
   Input: file state.vscdb Cursor (SQLite) SATU workspace, dibaca lokal
   dengan sql.js yang sama seperti parseDB 9Router / adaptOpenCode.
   BUKAN ekspor resmi: Cursor tidak menyediakan ekspor pemakaian.
   Sumber format (kutipan lengkap di REPORT.md §2):
   lucifer1004/cursor-helper, src/commands/export_chat.rs + src/config.rs
   (tool pihak ketiga yang membaca state.vscdb Cursor asli):
   - DB: <config>/Cursor/User/workspaceStorage/<id>/state.vscdb
     (macOS ~/Library/Application Support/Cursor, Linux ~/.config/Cursor,
     Windows %APPDATA%/Cursor). Satu DB = satu workspace.
   - Tabel cursorDiskKV (key TEXT, value TEXT JSON).
   - Kunci composerData:{composer_id} -> JSON sesi, berisi
     fullConversationHeadersOnly: [{bubbleId, type}].
   - Kunci bubbleId:{composer_id}:{bubble_id} -> JSON bubble, berisi
     createdAt (string ISO), text, modelInfo.modelName,
     tokenCount {inputTokens, outputTokens}.
   - type header: 1 = user, 2 = assistant, lain = thinking/tool/dll.
   Satu bubble assistant = 1 row (1 request), mengikuti kontrak V0.2
   "one response = 1 request". Token ACTUAL bila tokenCount tercatat
   (input>0 atau output>0); bila tidak ada, token ESTIMATED dari teks
   (ceil(panjang/4), rumus yang sama dengan adaptChatGPT V0.2):
   prompt dari teks user bubble terakhir sebelumnya, completion dari
   teks bubble asisten itu sendiri. Bila keduanya kosong, bubble
   dibuang (no-tokens). Provider: null di semua row (Cursor tidak
   mencatat provider per bubble; nama model BUKAN provider, jangan isi).
   Biaya: null/unavailable (langganan, tidak ada biaya per request di
   file ini). Isi prompt/completion TIDAK masuk schema: teks hanya
   dipakai sesaat untuk estimasi, lalu dibuang.
   Caveat (REPORT.md §5): format internal Cursor, tidak
   didokumentasikan, bisa berubah antar versi; tokenCount kadang
   tidak ada; turn agent multi-bubble dihitung per bubble, bukan per
   turn user; sesi di luar kunci composerData:* (bila ada di versi
   Cursor lain) tidak terlihat adapter ini. WAL: tutup Cursor dulu
   atau salin state.vscdb beserta -wal-nya, kalau tidak baris
   terbaru bisa hilang (pola yang sama dengan opencode.db). */
function adaptCursor(input, importId){
  // importId diterima sesuai kontrak adaptXxx(input, importId) tapi tidak
  // dipakai per row: bentuk row computeStats tidak membawa import_id.
  void importId;
  var db = null, closeDb = false;
  if(input && typeof input.exec === "function"){
    db = input; // objek Database sql.js, pola yang diminta router.
  }else{
    if(typeof SQL === "undefined" || !SQL)throw new Error("The SQLite engine is not ready yet, try again in a moment.");
    var bytes = input;
    if(bytes instanceof ArrayBuffer)bytes = new Uint8Array(bytes);
    if(!bytes || typeof bytes.length !== "number")throw new Error("adaptCursor input is not recognized: pass a sql.js Database object or the state.vscdb file bytes.");
    db = new SQL.Database(bytes);
    closeDb = true;
  }
  try{
    var tables = db.exec("SELECT name FROM sqlite_master WHERE type='table'");
    var names = tables.length ? tables[0].values.map(function(r){ return r[0]; }) : [];
    if(names.indexOf("cursorDiskKV") < 0)throw new Error("The cursorDiskKV table was not found. Make sure this is the Cursor state.vscdb file (User/workspaceStorage/<id>/state.vscdb), not another file.");
    var kv = db.exec("SELECT key, value FROM cursorDiskKV WHERE key LIKE 'composerData:%' OR key LIKE 'bubbleId:%'");
    var kvRows = kv.length ? kv[0].values : [];
    var composers = {}, bubbles = {};
    kvRows.forEach(function(r){
      var k = r[0], v = r[1];
      if(typeof k !== "string")return;
      if(k.indexOf("composerData:") === 0)composers[k.slice("composerData:".length)] = v;
      else if(k.indexOf("bubbleId:") === 0)bubbles[k] = v;
    });
    var composerIds = Object.keys(composers);
    if(!composerIds.length)throw new Error("No Cursor sessions (composerData:* keys) in this file. Make sure this is the workspace state.vscdb that contains Cursor chats, and that Cursor was closed before the file was copied.");
    var rows = [], skipped = {};
    function bump(reason){ skipped[reason] = (skipped[reason] || 0) + 1; }
    function asText(v){
      if(typeof v === "string")return v;
      if(v && typeof v.length === "number"){
        try{ return new TextDecoder("utf-8").decode(v); }catch(e){ return null; }
      }
      return null;
    }
    function parseJson(v){
      var t = asText(v);
      if(t === null)return null;
      try{ return JSON.parse(t); }catch(e){ return null; }
    }
    /* Parser timestamp lokal (semantik sama dengan parseTs generator:
       epoch detik/ms angka atau string digit, ISO Z/offset/tanpa Z),
       plus guard rentang tahun 2000-2100 seperti adaptOpenCode. */
    function readTs(raw){
      var d = null;
      if(typeof raw === "number")d = new Date(raw < 1e12 ? raw * 1000 : raw);
      else if(typeof raw === "string"){
        if(/^\d+$/.test(raw)){ var n = +raw; d = new Date(n < 1e12 ? n * 1000 : n); }
        else d = new Date(raw);
      }
      if(!d || isNaN(d.getTime()))return null;
      var ms = d.getTime();
      if(ms < 946684800000 || ms > 4102444800000)return null;
      return d;
    }
    function estimateTokens(text){ if(!text)return 0; return Math.ceil(text.length / 4); }
    function strOrNull(v){ return (typeof v === "string" && v !== "") ? v : null; }
    var seenBubbles = {};
    var nUser = 0, nAssistant = 0, nOther = 0, nActual = 0, nEstimated = 0;
    composerIds.forEach(function(cid){
      var data = parseJson(composers[cid]);
      if(!data || typeof data !== "object"){ bump("bad-json"); return; }
      var headers = data.fullConversationHeadersOnly;
      if(!headers || !Array.isArray(headers)){ bump("no-headers"); return; }
      var lastUserText = "";
      headers.forEach(function(h){
        if(!h || typeof h !== "object")return;
        var bid = h.bubbleId;
        if(typeof bid !== "string" || bid === ""){ bump("no-bubble-id"); return; }
        var type = h.type;
        var key = "bubbleId:" + cid + ":" + bid;
        if(!(key in bubbles)){ bump("missing-bubble"); return; }
        if(seenBubbles[key]){ bump("duplicate-bubble"); return; }
        seenBubbles[key] = true;
        var bubble = parseJson(bubbles[key]);
        if(!bubble || typeof bubble !== "object"){ bump("bad-json"); return; }
        var text = (typeof bubble.text === "string") ? bubble.text : "";
        if(type === 1){ nUser++; lastUserText = text; return; }
        if(type !== 2){ nOther++; return; }
        nAssistant++;
        var d = readTs(bubble.createdAt);
        if(!d){ bump("bad-timestamp"); return; }
        var tc = bubble.tokenCount;
        var prompt, completion, actual = false;
        if(tc && typeof tc === "object"){
          var inp = tc.inputTokens, out = tc.outputTokens;
          if((typeof inp === "number" && isFinite(inp) && inp > 0) ||
             (typeof out === "number" && isFinite(out) && out > 0)){
            prompt = (typeof inp === "number" && isFinite(inp)) ? inp : 0;
            completion = (typeof out === "number" && isFinite(out)) ? out : 0;
            actual = true;
          }
        }
        if(!actual){
          /* Estimasi hanya bila bubble asisten itu sendiri punya teks:
             bubble kosong tanpa tokenCount bukan bukti ada respons,
             jadi dibuang (no-tokens) walau ada teks user sebelumnya.
             Prompt boleh 0 bila tidak ada teks user sebelumnya
             (preseden adaptChatGPT: pending kosong -> prompt 0). */
          completion = estimateTokens(text);
          if(completion === 0){ bump("no-tokens"); return; }
          prompt = estimateTokens(lastUserText);
        }
        if(actual)nActual++; else nEstimated++;
        var m = bubble.modelInfo;
        rows.push({
          d: d,
          model: (m && typeof m === "object") ? strOrNull(m.modelName) : null,
          provider: null, // Cursor tidak mencatat provider per bubble.
          prompt: prompt,
          completion: completion
        });
      });
    });
    rows.sort(function(a, b){ return a.d - b.d; });
    var skippedList = Object.keys(skipped).map(function(k){ return {reason: k, count: skipped[k]}; });
    var notes = [];
    notes.push("Source: Cursor state.vscdb, cursorDiskKV table, composerData:* + bubbleId:* keys (" + composerIds.length + " sesi composer, " + nUser + " bubble user, " + nAssistant + " bubble assistant, " + nOther + " other bubbles).");
    notes.push("Token actual from tokenCount on " + nActual + " rows; token estimated from text (ceil(characters/4)) on " + nEstimated + " rows.");
    notes.push("Provider null in all rows: Cursor does not record a provider per bubble. Cost unavailable: subscription, no per-request cost in this file.");
    notes.push("One assistant bubble = 1 request; a multi-bubble agent turn counts per bubble, not per user turn. Prompt/completion contents are not read into the schema.");
    notes.push("Close Cursor before copying state.vscdb; a -wal file that has not been checkpointed can make the newest rows disappear if only the .db is uploaded.");
    return {rows: rows, report: {platform: "cursor", records: rows.length, skipped: skippedList, notes: notes, tokensAccuracy: nEstimated > 0 ? "estimated" : "actual"}};
  }finally{
    if(closeDb && db){ try{ db.close(); }catch(e){ /* abaikan */ } }
  }
}
/* CURSOR-ADAPTER-END */
/* GENERIC-ADAPTER-START */
/* Adapter GENERIC (AI Wrapped V0.3) — CSV / JSON / JSONL / SQLite generik.
   Standalone, tanpa dependensi luar, tanpa DOM, tanpa network.
   Kontrak (sama seperti adapter V0.2, work/v02/merge/REPORT.md):
     adaptGeneric(input, importId) -> {rows, report}
   rows dalam bentuk row computeStats generator.html:
     {d: Date, model: string|null, provider: string|null,
      prompt: int, completion: int}
   importId diterima sesuai kontrak tapi tidak disimpan per row (bentuk row
   computeStats tidak membawa import_id; engine mencatatnya di importReport,
   sama seperti adaptChatGPT).
   report = {platform:"generic", records, skipped:[{reason,count}], notes[],
             tokensAccuracy, costTotal, costCurrency, costAccuracy}
   Field report di luar kontrak minimum mengikuti preseden adaptOpenCode
   (report.costTotal/costCurrency) supaya router bisa mengisi stats.costTotal
   dengan aturan yang sama seperti routeOpenCode.
   *
   * INPUT (diputuskan adapter ini, lihat REPORT.md §6 untuk cara router
   * memanggilnya):
   *   CSV / JSON / JSONL -> string teks yang sudah di-decode (Uint8Array /
   *     ArrayBuffer juga diterima, di-decode UTF-8).
   *   SQLite -> objek Database sql.js yang SUDAH dibuka (punya method
   *     exec), pola pemakaian db.exec seperti adaptOpenCode. Fallback:
   *     Uint8Array/ArrayBuffer mentah diterima bila global SQL (sql.js)
   *     tersedia; adapter yang membuka Database-nya sendiri.
   * Deteksi format dilakukan di dalam adapter: Database -> SQLite; string
   * diawali "[" -> JSON array; string diawali "{" -> JSONL (atau throw bila
   * ternyata satu objek JSON); sisanya -> CSV (header row wajib).
   *
   * ATURAN (DATA-SCHEMA.md §2-§4, §6-§8; REPORT.md §2-§3):
   * - Kolom minimum: satu kolom timestamp DAN satu kolom model / provider /
   *   token. Tanpa itu adapter THROW dengan pesan yang menyebut kolom
   *   minimum yang kurang, bukan dataset kosong diam-diam.
   * - Timestamp mengikuti Postel parseTs generator.html (epoch detik/ms
   *   angka atau string digit, batas 1e12; ISO Z / offset / tanpa Z / spasi)
   *   + guard tahun 2000-2100 dari adaptOpenCode.readTs (epoch 0/junk
   *   tidak boleh jadi baris 1970). Bentuk tanpa Z/spasi ditafsir zona
   *   waktu lokal runtime, sama seperti parseTs. Baris tanpa timestamp
   *   yang bisa dibaca dibuang, dihitung di skipped (unreadable_timestamp).
   * - Token dari kolom angka = actual. prompt = prompt_tokens/input_tokens
   *   (+ cached_tokens, mengikuti OpenCode: cache.read/write adalah sisi
   *   input; ASUMSI: cached belum termasuk di prompt_tokens, lihat
   *   REPORT.md §4). Bila prompt dan completion 0/kosong tapi kolom
   *   tokens ada isinya, seluruh tokens dihitung sebagai input (preseden
   *   9Router, DATA-SCHEMA.md §6). Kolom token tidak ada -> prompt dan
   *   completion 0 di row, tokensAccuracy "unavailable".
   * - Biaya dari kolom angka = actual bila ada. amount adalah TOTAL untuk
   *   baris sumber itu (bukan per request; asumsi, lihat REPORT.md §4).
   *   Bila tidak ada kolom currency berlabel, amount terisi, currency
   *   null, tanpa simbol mata uang. costTotal > 0 -> costAccuracy
   *   "actual"; bila tidak ada cost > 0 -> "unavailable" (aturan yang
   *   sama seperti routeOpenCode: cost 0 adalah sentinel tak diketahui,
   *   bukan klaim gratis).
   * - Kolom tidak ada -> null. Kolom tidak dikenal diabaikan + dicatat
   *   di notes.
   * - Satu baris sumber = 1 request, KECUALI kolom requests/count berisi
   *   bilangan bulat > 1: baris diekspansi ke N row computeStats dengan
   *   token dibagi rata (sisa pembagian ke row awal), supaya total
   *   request dan total token di computeStats tetap benar. requests >
   *   100000 ditolak per baris (skipped requests_too_large) supaya satu
   *   nilai raksasa tidak meledakkan memori.
   * - Isi prompt/completion tidak dibaca. Adapter ini tidak pernah
   *   membaca isi percakapan; kolom teks bebas (mis. prompt) tidak
   *   dikenali dan diabaikan.
   */
(function (global) {
"use strict";

/* Batas ekspansi requests per baris sumber (lihat header). */
var MAX_EXPAND = 100000;

/* Nama kolom yang dikenali. Kunci dinormalisasi: huruf kecil, tanpa
   _, spasi, dan -. Jadi "prompt_tokens", "promptTokens", "Prompt Tokens"
   semuanya jadi "prompttokens". Nilai = field schema kanonik. */
var COLUMN_MAP = {
  /* timestamp */
  "timestamp": "timestamp", "time": "timestamp", "date": "timestamp",
  "createdat": "timestamp", "datetime": "timestamp", "created": "timestamp",
  /* model */
  "model": "model", "modelname": "model", "modelid": "model",
  /* provider */
  "provider": "provider", "providername": "provider", "providerid": "provider",
  /* token masuk */
  "prompttokens": "prompt_tokens", "inputtokens": "prompt_tokens",
  /* token keluar */
  "completiontokens": "completion_tokens", "outputtokens": "completion_tokens",
  /* token total (fallback input, preseden 9Router) */
  "tokens": "tokens", "totaltokens": "tokens",
  /* token cache (dilipat ke prompt, preseden OpenCode) */
  "cachedtokens": "cached_tokens", "cachetokens": "cached_tokens",
  /* biaya */
  "cost": "cost", "amount": "cost", "totalcost": "cost", "price": "cost",
  /* mata uang */
  "currency": "currency", "currencycode": "currency",
  /* jumlah request per baris sumber */
  "requests": "requests", "count": "requests", "requestcount": "requests"
};

/* Nama kolom untuk pesan error (bentuk asli, bukan normalisasi). */
var TIMESTAMP_NAMES = "timestamp, time, date, created_at, datetime, created";
var SECOND_NAMES = "model, model_name, model_id, provider, provider_name, " +
  "provider_id, prompt_tokens, input_tokens, completion_tokens, " +
  "output_tokens, tokens, total_tokens, cached_tokens";

/* Field token: ada salah satunya berarti token actual. */
function isTokenField(f) {
  return f === "prompt_tokens" || f === "completion_tokens" ||
    f === "tokens" || f === "cached_tokens";
}

function normalizeKey(k) {
  return String(k).trim().toLowerCase().replace(/[_\s-]+/g, "");
}

/* Timestamp Postel: salinan semantik parseTs generator.html (baris 1663)
   + guard tahun 2000-2100 dari adaptOpenCode.readTs. Kembalikan Date
   atau null bila tidak bisa dibaca. */
function genericParseTs(v) {
  var d;
  if (typeof v === "number") {
    d = new Date(v < 1e12 ? v * 1000 : v);
  } else if (typeof v === "string") {
    var t = v.trim();
    if (t === "") return null;
    if (/^\d+$/.test(t)) {
      var n = +t;
      d = new Date(n < 1e12 ? n * 1000 : n);
    } else {
      d = new Date(t);
    }
  } else {
    return null;
  }
  if (!d || isNaN(d.getTime())) return null;
  var ms = d.getTime();
  if (ms < 946684800000 || ms > 4102444800000) return null;
  return d;
}

/* Angka atau null. String harus format angka JS (titik desimal);
   koma desimal Indonesia ("2,5") TIDAK didukung dan dibaca null. */
function toNum(v) {
  if (typeof v === "number") return isFinite(v) ? v : null;
  if (typeof v === "string") {
    var t = v.trim();
    if (t === "") return null;
    var n = Number(t);
    return isFinite(n) ? n : null;
  }
  return null;
}

/* Token: bilangan bulat >= 0, atau 0 bila hilang/bukan angka/negatif. */
function toInt(v) {
  var n = toNum(v);
  if (n === null || n < 0) return 0;
  return Math.floor(n);
}

/* Model/provider/currency: string yang sudah di-trim, atau null. */
function toStr(v) {
  if (typeof v === "number" && isFinite(v)) return String(v);
  if (typeof v !== "string") return null;
  var t = v.trim();
  return t === "" ? null : t;
}

/* Bagi bilangan bulat v ke n bagian, sisa pembagian ke bagian awal.
   Jumlah bagian selalu sama dengan v. */
function splitInt(v, n) {
  var parts = [];
  var base = Math.floor(v / n), rem = v - base * n;
  for (var i = 0; i < n; i++) parts.push(base + (i < rem ? 1 : 0));
  return parts;
}

/* Parser CSV minimal tanpa dependensi: koma, CRLF/LF, field ber-quote
   ("..."), quote ganda "" di dalam quote. Satu-satunya delimiter koma. */
function parseCsv(text) {
  var rows = [], row = [], field = "", inQ = false, i = 0;
  while (i < text.length) {
    var c = text[i];
    if (inQ) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i += 2; continue; }
        inQ = false; i++; continue;
      }
      field += c; i++; continue;
    }
    if (c === '"' && field === "") { inQ = true; i++; continue; }
    if (c === ",") { row.push(field); field = ""; i++; continue; }
    if (c === "\r") {
      if (text[i + 1] === "\n") i++;
      row.push(field); field = ""; rows.push(row); row = []; i++; continue;
    }
    if (c === "\n") {
      row.push(field); field = ""; rows.push(row); row = []; i++; continue;
    }
    field += c; i++;
  }
  if (field !== "" || row.length) { row.push(field); rows.push(row); }
  return rows;
}

/* Petakan daftar nama sumber (header CSV / kunci JSON / kolom SQLite)
   ke field kanonik. Kembalikan {mapped:{field:namaAsli},
   unmapped:[namaAsli], duplicates:[namaAsli]}. Bila dua nama berbeda
   ternormalisasi ke field yang sama, yang pertama menang. */
function mapNames(names) {
  var mapped = {}, unmapped = [], duplicates = [];
  for (var i = 0; i < names.length; i++) {
    var name = names[i];
    if (name === null || name === undefined) continue;
    var f = COLUMN_MAP[normalizeKey(name)];
    if (!f) { unmapped.push(String(name)); continue; }
    if (mapped[f]) { duplicates.push(String(name)); continue; }
    mapped[f] = String(name);
  }
  return { mapped: mapped, unmapped: unmapped, duplicates: duplicates };
}

/* Cek kolom minimum. sourceLabel dipakai di pesan error. Ada = daftar
   nama kolom yang ketemu, untuk pesan yang menyebut apa yang ada. */
function checkMinimum(mapping, sourceLabel, presentNames) {
  var missing = [];
  if (!mapping.mapped.timestamp) {
    missing.push("timestamp column not found (recognized: " +
      TIMESTAMP_NAMES + ")");
  }
  var m = mapping.mapped;
  if (!(m.model || m.provider || m.prompt_tokens || m.completion_tokens ||
      m.tokens || m.cached_tokens)) {
    missing.push("not a single model / provider / token column " +
      "(recognized: " + SECOND_NAMES + ")");
  }
  if (missing.length) {
    throw new Error("File " + sourceLabel + " cannot be imported: column " +
      "minimum is incomplete. " + missing.join(" ") +
      " Columns present: " +
      (presentNames.length ? presentNames.join(", ") : "(none)") + ".");
  }
}

/* Bangun rows dari daftar record yang kuncinya sudah field kanonik.
   ctx = {skipped:{}, costTotal, costKnown, currencies:{}, currencyOrder:[],
          expanded:0, fallbackTokens:0, cachedFolded:false}.
   Kembalikan {rows, sourceRows}. */
function buildRows(records, ctx) {
  var rows = [];
  for (var i = 0; i < records.length; i++) {
    var rec = records[i];
    var d = genericParseTs(rec.timestamp);
    if (!d) { bump(ctx, "unreadable_timestamp"); continue; }
    var n = 1;
    if (rec.requests !== undefined && rec.requests !== null) {
      var rn = toNum(rec.requests);
      if (rn !== null) {
        n = Math.floor(rn);
        if (n < 1) n = 1;
      }
    }
    if (n > MAX_EXPAND) { bump(ctx, "requests_too_large"); continue; }
    var prompt = toInt(rec.prompt_tokens);
    var completion = toInt(rec.completion_tokens);
    var tok = toInt(rec.tokens);
    if (prompt === 0 && completion === 0 && tok > 0) {
      prompt = tok;
      ctx.fallbackTokens++;
    }
    var cached = toInt(rec.cached_tokens);
    if (cached > 0) {
      prompt += cached;
      ctx.cachedFolded = true;
    }
    var amt = toNum(rec.cost);
    if (amt !== null) { ctx.costTotal += amt; ctx.costKnown++; }
    var cur = toStr(rec.currency);
    if (cur) {
      if (!ctx.currencies[cur]) ctx.currencyOrder.push(cur);
      ctx.currencies[cur] = (ctx.currencies[cur] || 0) + 1;
    }
    var pParts = splitInt(prompt, n), cParts = splitInt(completion, n);
    for (var j = 0; j < n; j++) {
      rows.push({
        d: new Date(d.getTime()),
        model: toStr(rec.model),
        provider: toStr(rec.provider),
        prompt: pParts[j],
        completion: cParts[j]
      });
    }
    if (n > 1) ctx.expanded++;
  }
  return rows;
}

function bump(ctx, reason) {
  ctx.skipped[reason] = (ctx.skipped[reason] || 0) + 1;
}

function newCtx() {
  return {
    skipped: {}, costTotal: 0, costKnown: 0,
    currencies: {}, currencyOrder: [],
    expanded: 0, fallbackTokens: 0, cachedFolded: false
  };
}

/* Mata uang yang dipakai: yang paling sering muncul; seri -> yang
   pertama terlihat. null bila tidak ada label mata uang sama sekali. */
function pickCurrency(ctx) {
  var best = null, bestCount = 0;
  for (var i = 0; i < ctx.currencyOrder.length; i++) {
    var c = ctx.currencyOrder[i];
    if (ctx.currencies[c] > bestCount) { best = c; bestCount = ctx.currencies[c]; }
  }
  return best;
}

/* Rakit report akhir dari ctx + mapping + notes format. */
function finishReport(mapping, ctx, rows, sourceRows, formatNote, extraNotes) {
  var skippedList = Object.keys(ctx.skipped).map(function (k) {
    return { reason: k, count: ctx.skipped[k] };
  });
  var notes = [formatNote];
  var used = Object.keys(mapping.mapped).map(function (f) {
    return f + " <- " + mapping.mapped[f];
  });
  notes.push("Columns used: " + used.join("; ") + ".");
  if (mapping.unmapped.length) {
    notes.push("Unmapped columns (ignored): " +
      mapping.unmapped.join(", ") + ".");
  }
  if (mapping.duplicates.length) {
    notes.push("Duplicate columns after normalization (the first is used, " +
      "sisanya diabaikan): " + mapping.duplicates.join(", ") + ".");
  }
  var hasTokenCol = Object.keys(mapping.mapped).some(isTokenField);
  if (hasTokenCol) {
    notes.push("Token actual from numeric columns; if prompt and completion " +
      "0/empty but the tokens column has a value, all tokens count " +
      "as input (following 9Router).");
  } else {
    notes.push("No token columns: prompt/completion 0 in all rows, " +
      "tokensAccuracy unavailable.");
  }
  if (ctx.cachedFolded) {
    notes.push("cached_tokens is added to prompt (following OpenCode: " +
      "cache tokens are on the input side; assumption: cached is not yet included in " +
      "prompt_tokens).");
  }
  if (ctx.fallbackTokens > 0) {
    notes.push(ctx.fallbackTokens + " rows use the tokens column as " +
      "input (prompt and completion empty/0).");
  }
  if (ctx.expanded > 0) {
    notes.push(ctx.expanded + " source rows have requests/count > 1 and " +
      "are expanded into several rows (tokens split evenly).");
  }
  var currency = pickCurrency(ctx);
  if (ctx.currencyOrder.length > 1) {
    var mix = ctx.currencyOrder.map(function (c) {
      return c + " (" + ctx.currencies[c] + " rows)";
    });
    notes.push("Mixed currencies: " + mix.join(", ") + "; using " +
      currency + " (most frequent).");
  }
  if (mapping.mapped.cost) {
    if (ctx.costKnown > 0 && Math.round(ctx.costTotal * 10000) / 10000 > 0) {
      notes.push("Actual cost total " +
        (Math.round(ctx.costTotal * 10000) / 10000) +
        (currency ? " " + currency : " (unit unknown, shown " +
        "with no currency symbol)") + " from " + ctx.costKnown + " rows.");
    } else {
      notes.push("A cost column exists but no value is > 0; costAccuracy " +
        "unavailable (cost 0 is an unknown sentinel, not free).");
    }
  } else {
    notes.push("No cost column: cost unavailable.");
  }
  for (var i = 0; i < extraNotes.length; i++) notes.push(extraNotes[i]);
  if (!rows.length) {
    var why = skippedList.length ?
      skippedList.map(function (s) { return s.reason + " " + s.count; }).join(", ") :
      "no source rows";
    throw new Error("No rows could be imported from generic file " +
      "(" + sourceRows + " source rows, skipped: " + why + ").");
  }
  var costTotal = Math.round(ctx.costTotal * 10000) / 10000;
  return {
    platform: "generic",
    records: rows.length,
    skipped: skippedList,
    notes: notes,
    tokensAccuracy: hasTokenCol ? "actual" : "unavailable",
    costTotal: costTotal,
    costCurrency: currency,
    costAccuracy: (ctx.costKnown > 0 && costTotal > 0) ? "actual" : "unavailable"
  };
}

/* Dekode input teks: string apa adanya, Uint8Array/ArrayBuffer -> UTF-8. */
function decodeText(input) {
  if (typeof input === "string") return input;
  if (typeof Uint8Array !== "undefined" &&
      (input instanceof Uint8Array || input instanceof ArrayBuffer)) {
    var bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
    if (typeof TextDecoder !== "undefined") {
      return new TextDecoder("utf-8").decode(bytes);
    }
    var s = "";
    for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return s;
  }
  throw new Error("Generic text input must be a string, Uint8Array, or " +
    "ArrayBuffer; accepted: " + Object.prototype.toString.call(input) +
    ". For SQLite, pass a sql.js Database object.");
}

/* --- CSV --- */
function adaptCsv(text) {
  var t = text.replace(/^\uFEFF/, "");
  if (t.trim() === "") throw new Error("CSV file is empty.");
  var parsed = parseCsv(t);
  var headerIdx = -1, header = null;
  for (var i = 0; i < parsed.length; i++) {
    var allEmpty = parsed[i].every(function (c) { return c.trim() === ""; });
    if (!allEmpty) { headerIdx = i; header = parsed[i]; break; }
  }
  if (!header) throw new Error("CSV file is empty (no header).");
  var headers = header.map(function (h) { return h.trim(); });
  var mapping = mapNames(headers);
  checkMinimum(mapping, "CSV", headers.filter(function (h) { return h !== ""; }));
  var ctx = newCtx();
  var records = [];
  var fieldByCol = headers.map(function (h) { return COLUMN_MAP[normalizeKey(h)] || null; });
  for (var r = headerIdx + 1; r < parsed.length; r++) {
    var line = parsed[r];
    if (line.every(function (c) { return c.trim() === ""; })) continue;
    var rec = {};
    for (var c = 0; c < line.length && c < fieldByCol.length; c++) {
      var f = fieldByCol[c];
      if (f && rec[f] === undefined) rec[f] = line[c];
    }
    records.push(rec);
  }
  var rows = buildRows(records, ctx);
  var report = finishReport(mapping, ctx, rows, records.length,
    "Detected format: CSV (" + records.length + " data rows, header: " +
    headers.join(", ") + ").", []);
  return { rows: rows, report: report };
}

/* --- JSON array / JSONL --- */
function adaptJson(text) {
  var t = text.replace(/^\uFEFF/, "").trim();
  if (t === "") throw new Error("JSON file is empty.");
  var ctx = newCtx();
  var objs = [];
  var formatNote = "";
  if (t.charAt(0) === "[") {
    var arr;
    try { arr = JSON.parse(t); }
    catch (e) {
      throw new Error("JSON file is not valid: " + e.message +
        ". The generic adapter accepts an array of objects or JSONL (one object " +
        "per row).");
    }
    if (!Array.isArray(arr)) {
      throw new Error("JSON file is not valid: an array of objects is accepted " +
        "or JSONL, not another value.");
    }
    objs = arr;
    formatNote = "Detected format: JSON array (" + objs.length + " objects).";
  } else {
    var whole;
    try { whole = JSON.parse(t); } catch (e) { whole = null; }
    if (whole !== null && typeof whole === "object" && !Array.isArray(whole)) {
      throw new Error("This JSON file is one object, not an array or JSONL. " +
        "The generic adapter accepts an array of objects or JSONL (one object per " +
        "rows).");
    }
    var lines = t.split(/\r?\n/);
    var badLine = -1;
    for (var i = 0; i < lines.length; i++) {
      var ln = lines[i].trim();
      if (ln === "") continue;
      var o;
      try { o = JSON.parse(ln); }
      catch (e) { badLine = i + 1; break; }
      if (!o || typeof o !== "object" || Array.isArray(o)) { badLine = i + 1; break; }
      objs.push(o);
    }
    if (badLine > 0) {
      throw new Error("JSONL file is not valid on row " + badLine +
        ": that row is not a JSON object. The generic adapter accepts an array " +
        "of objects or JSONL (one object per row).");
    }
    if (!objs.length) {
      throw new Error("JSONL file is empty (no objects).");
    }
    formatNote = "Detected format: JSONL (" + objs.length + " objects).";
  }
  var keySet = [];
  var seen = {};
  objs.forEach(function (o) {
    Object.keys(o).forEach(function (k) {
      if (!seen[k]) { seen[k] = true; keySet.push(k); }
    });
  });
  var mapping = mapNames(keySet);
  checkMinimum(mapping, "JSON", keySet);
  var records = objs.map(function (o) {
    var rec = {};
    Object.keys(o).forEach(function (k) {
      var f = COLUMN_MAP[normalizeKey(k)];
      if (f && rec[f] === undefined) rec[f] = o[k];
    });
    return rec;
  });
  var nonObjects = 0;
  var cleanRecords = [];
  objs.forEach(function (o, idx) {
    if (!o || typeof o !== "object" || Array.isArray(o)) { nonObjects++; return; }
    cleanRecords.push(records[idx]);
  });
  if (nonObjects > 0) bump(ctx, "invalid_row");
  var rows = buildRows(cleanRecords, ctx);
  var report = finishReport(mapping, ctx, rows, objs.length, formatNote, []);
  return { rows: rows, report: report };
}

/* --- SQLite --- */
function adaptSqlite(input) {
  var db = null, createdHere = false;
  if (input && typeof input.exec === "function") {
    db = input;
  } else if ((typeof Uint8Array !== "undefined" &&
      (input instanceof Uint8Array || input instanceof ArrayBuffer)) &&
      typeof SQL !== "undefined" && SQL) {
    db = new SQL.Database(new Uint8Array(input));
    createdHere = true;
  } else {
    throw new Error("Generic SQLite input must be a sql.js Database object " +
      "(has an exec method) or Uint8Array/ArrayBuffer when global SQL " +
      "is available; accepted: " +
      Object.prototype.toString.call(input) + ".");
  }
  try {
    var tableRes = db.exec(
      "SELECT name FROM sqlite_master WHERE type='table' " +
      "AND name NOT LIKE 'sqlite_%' ORDER BY name");
    var tableNames = tableRes.length ?
      tableRes[0].values.map(function (r) { return r[0]; }) : [];
    if (!tableNames.length) {
      throw new Error("Generic SQLite file contains no tables at all. " +
        "Minimum requirement: one table with a timestamp column (" +
        TIMESTAMP_NAMES + ") + one model / provider / token column (" +
        SECOND_NAMES + ").");
    }
    var candidates = [];
    var inspected = [];
    for (var ti = 0; ti < tableNames.length; ti++) {
      var name = tableNames[ti];
      var colRes = db.exec("PRAGMA table_info(\"" +
        String(name).replace(/"/g, '""') + "\")");
      var cols = colRes.length ?
        colRes[0].values.map(function (r) { return r[1]; }) : [];
      inspected.push(name + " (" + cols.join(", ") + ")");
      var mapping = mapNames(cols);
      var m = mapping.mapped;
      if (!m.timestamp) continue;
      if (!(m.model || m.provider || m.prompt_tokens || m.completion_tokens ||
          m.tokens || m.cached_tokens)) continue;
      var cntRes = db.exec("SELECT COUNT(*) FROM \"" +
        String(name).replace(/"/g, '""') + "\"");
      var count = cntRes.length ? (+cntRes[0].values[0][0] || 0) : 0;
      candidates.push({ name: name, cols: cols, mapping: mapping, count: count });
    }
    if (!candidates.length) {
      throw new Error("No matching table in the generic SQLite file " +
        "here. Minimum requirement: one timestamp column (" + TIMESTAMP_NAMES +
        ") + one model / provider / token column (" + SECOND_NAMES +
        "). Tables found: " + inspected.join("; ") + ".");
    }
    candidates.sort(function (a, b) { return b.count - a.count; });
    var chosen = candidates[0];
    var selCols = Object.keys(chosen.mapping.mapped).map(function (f) {
      return "\"" + String(chosen.mapping.mapped[f]).replace(/"/g, '""') + "\"";
    });
    var res = db.exec("SELECT " + selCols.join(",") + " FROM \"" +
      String(chosen.name).replace(/"/g, '""') + "\"");
    var ctx = newCtx();
    var records = [];
    if (res.length) {
      var fields = Object.keys(chosen.mapping.mapped);
      res[0].values.forEach(function (r) {
        var rec = {};
        for (var i = 0; i < fields.length; i++) rec[fields[i]] = r[i];
        records.push(rec);
      });
    }
    var rows = buildRows(records, ctx);
    var otherTables = candidates.length > 1 ?
      candidates.slice(1).map(function (c) {
        return c.name + " (" + c.count + " rows)";
      }).join(", ") : "none";
    var extraNotes = [
      "Table used: \"" + chosen.name + "\" (" + chosen.count +
      " rows, the most among matching tables" +
      (candidates.length > 1 ? ": " + otherTables : "") + ")."
    ];
    var nonMatching = tableNames.filter(function (n) {
      return candidates.every(function (c) { return c.name !== n; });
    });
    if (nonMatching.length) {
      extraNotes.push("Non-matching tables (ignored): " +
        nonMatching.join(", ") + ".");
    }
    var report = finishReport(chosen.mapping, ctx, rows, records.length,
      "Detected format: SQLite (table \"" + chosen.name + "\", " +
      records.length + " rows read).", extraNotes);
    return { rows: rows, report: report };
  } finally {
    if (createdHere && db) { try { db.close(); } catch (e) { /* abaikan */ } }
  }
}

/* --- Entry point --- */
function adaptGeneric(input, importId) {
  void importId;
  if (input && typeof input.exec === "function") return adaptSqlite(input);
  if ((typeof Uint8Array !== "undefined" &&
      (input instanceof Uint8Array || input instanceof ArrayBuffer))) {
    var head = input instanceof Uint8Array ? input : new Uint8Array(input);
    if (head.length >= 16 &&
        head[0] === 0x53 && head[1] === 0x51 && head[2] === 0x4C &&
        head[3] === 0x69 && head[4] === 0x74 && head[5] === 0x65) {
      return adaptSqlite(input);
    }
    return adaptJsonOrCsv(decodeText(input));
  }
  if (typeof input === "string") return adaptJsonOrCsv(input);
  throw new Error("Generic input is not recognized: must be a CSV/JSON/JSONL string, " +
    "Uint8Array/ArrayBuffer, or a sql.js Database object.");
}

function adaptJsonOrCsv(text) {
  var t = text.replace(/^\uFEFF/, "").trim();
  if (t === "") throw new Error("Generic file is empty.");
  if (t.charAt(0) === "[" || t.charAt(0) === "{") return adaptJson(text);
  return adaptCsv(text);
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { adaptGeneric: adaptGeneric };
}
if (global) global.adaptGeneric = adaptGeneric;

})(typeof window !== "undefined" ? window :
  (typeof globalThis !== "undefined" ? globalThis : this));
/* GENERIC-ADAPTER-END */

/* OLLAMA-ADAPTER-START */
/* Adapter Ollama (AI Wrapped V0.4) — fungsi murni, tanpa DOM, tanpa network.
   Kontrak: adaptOllama(input, importId) -> {rows, report}.
   rows dalam bentuk row computeStats: {d:Date, model, provider, prompt, completion}.
   Isi prompt/completion TIDAK masuk schema (DATA-SCHEMA.md §2.4): log server
   Ollama memang tidak membawa isi percakapan sama sekali.

   SUMBER (terverifikasi dari log nyata, REPORT.md §1):
   Ollama 0.40.19, Ubuntu 24.04.5 LTS, dijalankan di sandbox 4 Des 2026.
   Server HTTP Ollama memakai gin (server/routes.go, main: r := gin.Default(),
   gin.Default() memasang middleware Logger), sehingga tiap request HTTP
   menulis satu baris akses ke log:
     [GIN] 2026/12/03 - 23:09:49 | 200 |    5.33s |       127.0.0.1 | POST     "/api/generate"
   Baris itu membawa timestamp, status, durasi, IP, method, dan path, tapi
   TIDAK membawa nama model, TIDAK membawa token, dan TIDAK membawa isi
   request. Karena itu satu baris GIN 2xx ke /api/generate atau /api/chat
   hanya bisa jadi 1 row {d: timestamp baris itu, model: null,
   provider: null, prompt: 0, completion: 0}.

   TIMESTAMP: "YYYY/MM/DD - HH:MM:SS" adalah waktu lokal server tanpa
   offset. Adapter membacanya sebagai waktu lokal (new Date(y, m, d, ...)),
   sama seperti ISO tanpa Z di parseTs generator. Asumsi ini dicatat di
   notes laporan, karena bila log berasal dari server di zona waktu lain,
   jam/hari/streak mengikuti zona waktu server itu.

   PATH PEMAKAIAN (diputuskan di REPORT.md §3):
   - Dihitung: /api/generate, /api/chat (2xx = 1 row; non-2xx = skipped).
   - Bukan pemakaian: /api/tags, /api/ps, /api/version, /api/show,
     /api/embed, /api/pull, /, dan path lain. Baris GIN ke path itu bukan
     row dan TIDAK dihitung skipped (bagian yang diharapkan, pola Cursor);
     jumlahnya dicatat di notes supaya bisa direkonsiliasi.
   - /api/embed sengaja TIDAK dihitung: embedding bukan chat atau generate,
     jadi bukan pemakaian Wrapped (bukan request ke model percakapan).

   BARIS LAIN: baris timing llama-server ("slot print_timing: ... / N
   tokens") TIDAK dipakai sama sekali: tanpa timestamp, tanpa nama model,
   tidak bisa dikaitkan ke satu request antar slot konkuren. Token TIDAK
   PERNAH dikarang dari durasi. Baris log lain (slog, loader, dsb.)
   diabaikan diam-diam, bukan skipped.

   INPUT: string teks log, atau Buffer / Uint8Array / ArrayBuffer (decode
   UTF-8). Log kosong melempar error jelas. Log tanpa satu pun baris [GIN]
   melempar error jelas (salah file, bukan server.log Ollama). */
function adaptOllama(input, importId) {
  // importId diterima sesuai kontrak adaptXxx(input, importId) tapi tidak
  // dipakai per row: bentuk row computeStats tidak membawa import_id;
  // engine mencatatnya di st.importReport / envelope dataset (V0.2).
  void importId;
  var text;
  if (typeof input === "string") {
    text = input;
  } else if (input instanceof ArrayBuffer) {
    text = new TextDecoder("utf-8").decode(new Uint8Array(input));
  } else if (input && typeof input.length === "number" &&
      (typeof Buffer !== "undefined" && Buffer.isBuffer(input) ||
       input instanceof Uint8Array)) {
    text = new TextDecoder("utf-8").decode(input);
  } else {
    throw new Error("Ollama: input is not recognized, pass a server.log text string, Buffer, or Uint8Array.");
  }
  if (text.trim() === "") {
    throw new Error("Ollama: log is empty (no rows). Make sure this is the Ollama server.log file (macOS ~/.ollama/logs/server.log, Windows %LOCALAPPDATA%\\Ollama\\server.log, Linux journalctl -u ollama), not an empty file.");
  }
  var USAGE_PATHS = { "/api/generate": true, "/api/chat": true };
  // Baris GIN, format gin defaultLogFormatter:
  // [GIN] YYYY/MM/DD - HH:MM:SS | STATUS | DURASI | IP | METHOD "PATH"
  // Durasi TIDAK di-parse (bentuknya bervariasi: 132.639µs, 22.8ms, 5.33s,
  // 3m20s) dan tidak pernah dipakai untuk mengarang token. IP tidak dipakai.
  var GIN_RE = /^\[GIN\]\s+(\d{4})\/(\d{2})\/(\d{2}) - (\d{2}):(\d{2}):(\d{2}) \| (\d{3}) \| [^|]*\| [^|]*\| ([A-Za-z]+)\s+"([^"]*)"/;
  var rows = [];
  var skippedMap = {};
  function skip(reason) { skippedMap[reason] = (skippedMap[reason] || 0) + 1; }
  var ginLines = 0;
  var nonUsageCount = 0;
  var nonUsagePaths = {};
  var timingIgnored = 0;
  var embedSeen = 0;
  var notes = [];
  var lines = text.split("\n");
  lines.forEach(function (raw) {
    var line = raw.replace(/\r$/, "").replace(/\x1b\[[0-9;]*m/g, "");
    if (line.indexOf("print_timing") !== -1) { timingIgnored++; return; }
    if (line.indexOf("[GIN]") !== 0) return; // baris log lain: diabaikan diam-diam
    ginLines++;
    var m = GIN_RE.exec(line);
    if (!m) { skip("unparseable_gin_line"); return; }
    var y = +m[1], mo = +m[2], day = +m[3], hh = +m[4], mm = +m[5], ss = +m[6];
    var status = +m[7];
    var path = m[9].split("?")[0];
    if (path.length > 1 && path.charAt(path.length - 1) === "/") path = path.slice(0, -1);
    if (!USAGE_PATHS[path]) {
      nonUsageCount++;
      nonUsagePaths[path] = (nonUsagePaths[path] || 0) + 1;
      if (path === "/api/embed") embedSeen++;
      return;
    }
    if (y < 2000 || y > 2100 || mo < 1 || mo > 12 || day < 1 || day > 31 ||
        hh > 23 || mm > 59 || ss > 59) {
      skip("unreadable_timestamp");
      return;
    }
    var d = new Date(y, mo - 1, day, hh, mm, ss);
    if (isNaN(d.getTime()) || d.getFullYear() !== y || d.getMonth() !== mo - 1 ||
        d.getDate() !== day || d.getHours() !== hh || d.getMinutes() !== mm ||
        d.getSeconds() !== ss) {
      skip("unreadable_timestamp");
      return;
    }
    if (status < 200 || status >= 300) { skip("status is not 2xx"); return; }
    rows.push({ d: d, model: null, provider: null, prompt: 0, completion: 0 });
  });
  if (ginLines === 0) {
    throw new Error("Ollama: there is not a single [GIN] row in this log. Make sure this is the Ollama server.log file, not another log. GIN rows are written by the gin logger middleware of the Ollama HTTP server for each request.");
  }
  notes.push("GIN row timestamps (YYYY/MM/DD - HH:MM:SS) are the server’s local time with no offset; the adapter reads them as local time, the same as ISO without Z in parseTs. If the log comes from a server in another time zone, the hour, day, and streak follow that server’s time zone, not the user’s.");
  notes.push("Model null in all rows: GIN rows carry no model name, so Model DNA cannot be shown from this log.");
  notes.push("Provider null in all rows: GIN rows carry no provider.");
  notes.push("Token unavailable: the log records no tokens per request, and tokens are never invented from duration. Total tokens show as not available, not 0.");
  notes.push("Cost unavailable: the log records no cost.");
  if (nonUsageCount > 0) {
    var breakdown = Object.keys(nonUsagePaths).sort().map(function (p) {
      return p + " " + nonUsagePaths[p];
    }).join(", ");
    notes.push(nonUsageCount + " GIN rows to non-usage paths (" + breakdown + ") are ignored and not counted as skipped, so the numbers can be reconciled.");
  }
  if (embedSeen > 0) {
    notes.push("/api/embed is not counted as usage: embedding is not chat or generate, so it is not Wrapped usage.");
  }
  if (timingIgnored > 0) {
    notes.push(timingIgnored + " llama-server timing rows (slot print_timing) are ignored: with no timestamp and no model name, they cannot be tied to a single request.");
  }
  var skipped = Object.keys(skippedMap).map(function (k) {
    return { reason: k, count: skippedMap[k] };
  });
  return {
    rows: rows,
    report: {
      platform: "ollama",
      records: rows.length,
      skipped: skipped,
      notes: notes,
      tokensAccuracy: "unavailable",
      costAccuracy: "unavailable",
      costTotal: null,
      costCurrency: null
    }
  };
}

if (typeof module !== "undefined" && module.exports) module.exports = { adaptOllama: adaptOllama };
/* OLLAMA-ADAPTER-END */
/* LMSTUDIO-ADAPTER-START */
/* Adapter LM Studio untuk AI Wrapped V0.5 (worker v05-lmstudio).
   Revisi dari adapter V0.4 (work/v04-lmstudio/adapter-lmstudio.js):
   prompt/completion kini dihitung dari tokensCount, bukan 0.
   Fungsi murni: adaptLMStudio(input, importId) -> {rows, report}.
   Rows dalam bentuk row computeStats: {d:Date, model, provider, prompt,
   completion}. Kontrak: work/v05/DIAGNOSIS.md §3 (keputusan pemetaan
   koordinator, JANGAN diubah sepihak).
   Isi prompt/completion TIDAK masuk schema (DATA-SCHEMA.md §2.4):
   adapter ini membaca teks HANYA untuk panjangnya (estimasi token
   ceil(len/4)); isi teks tidak pernah disimpan di row.

   SUMBER FORMAT (terverifikasi, lihat REPORT.md §1-2 V0.4):
     - File nyata LM Studio 0.4.x
       (huggingface.co/aifeifei798/gemma-4-12B-it-qat-unquantized-test,
       1782325250071.conversation.json, dibaca utuh 3202 baris):
       {name, createdAt (epoch ms, LEVEL PERCAKAPAN), lastUsedModel:
       {identifier}, messages: [{versions: [...], currentlySelected}]},
       jalur baca messages[].versions[currentlySelected].
     - Timestamp per pesan TIDAK ADA di file nyata: "createdAt" muncul
       tepat 1x (level percakapan); tidak ada "updatedAt" atau
       "timestamp" di seluruh file. Satu-satunya waktu lain di level
       percakapan adalah userLastMessagedAt / assistantLastMessagedAt
       (waktu pesan terakhir tiap peran, bukan per pesan).
       stepIdentifier ("1782325313785-0.67...") memang berawalan
       angka mirip epoch ms, tapi itu IDENTIFIER, bukan field
       timestamp yang terdokumentasi; adapter TIDAK memakainya sebagai
       waktu (menebak arti ID = memalsukan timeline).
       Maka SEMUA row satu percakapan memakai createdAt percakapan,
       dengan label wajib di notes.
     - Model PER PESAN ADA dan dipakai: version.senderInfo.senderName
       (7x di file nyata, satu per balasan asisten), dikonfirmasi file
       nyata kedua (xt214, deepseek-r1-distill-qwen-7b) dan plugin
       export-chat LM Studio Hub ("For assistant messages, the heading
       uses the model (e.g., senderInfo.senderName)").
       Fallback: steps[].genInfo.identifier (per step jawaban, 7x di
       file nyata), lalu lastUsedModel.identifier, lalu null.
     - Bentuk versi: singleStep (user, content[]) / multiStep
       (assistant, steps[]); steps[].type "contentBlock", jawaban
       dibedakan dari thinking lewat style.type === "thinking".
       Role yang terlihat di file nyata: "user" dan "assistant".
     - Token (V0.5, DIAGNOSIS.md §3): file nyata membawa tokenCount
       (level percakapan) dan tokensCount per content block (541
       thinking, 705 jawaban di balasan pertama file nyata #1).
       Blok konten user TIDAK membawa tokensCount, jadi prompt TIDAK
       BISA diambil dari tokensCount (pemetaan contoh di brief
       DITOLAK di DIAGNOSIS.md §3a).
     - STATUS INFERENSI (wajib dicatat): "tokensCount = hitungan
       token teks blok itu" adalah INFERENSI KUAT, bukan fakta
       terdokumentasi. Tidak ada satu pun sumber resmi LM Studio,
       parser ThreadShelf, atau plugin export-chat yang mendefinisikan
       arti field ini (pencarian web 4 Des 2026, DIAGNOSIS.md §1/§4).
       Pembacaan ini bersandar pada posisi field (melekat pada item
       konten di samping text-nya) dan pada UI LM Studio yang
       menampilkan hitungan token per pesan. Bila LM Studio 0.5
       mengubah arti field ini, pemetaan ini harus diuji ulang.
       Bukti pendukung dari file nyata: blok jawaban 705 token
       untuk teks 79 karakter di fixture (teks disintesis) TIDAK
       BOLEH dipakai sebagai bukti arti tokensCount.

   KEPUTUSAN MAPPING (V0.5, dari DIAGNOSIS.md §3):
     - Satu row = satu balasan asisten (satu version terpilih, BUKAN
       per step). Langkah thinking bukan row. Pesan user / system /
       tool bukan row dan TIDAK dihitung skipped (bagian yang
       diharapkan, pola Cursor); jumlahnya dicatat di notes.
     - Timestamp = createdAt percakapan (epoch ms) untuk SEMUA row
       dari percakapan itu. Guard tahun 2000-2100 (pola adaptOpenCode):
       createdAt di luar rentang -> semua balasan percakapan itu
       skipped "unreadable-timestamp", bukan baris 1970.
     - Model = senderInfo.senderName per balasan; fallback
       genInfo.identifier step jawaban pertama yang memilikinya, lalu
       lastUsedModel.identifier; null bila ketiganya tidak ada.
     - Provider selalu null. Biaya tetap null/unavailable.
     - COMPLETION per balasan = jumlah tokensCount semua blok konten
       teks (type "text") pada version terpilih balasan itu, TERMASUK
       blok thinking (token penalaran adalah token keluar, preseden
       OpenRouter: reasoning dihitung di dalam completion).
       Blok tanpa tokensCount valid (bukan number, NaN/Infinity/
       negatif) diestimasi dari teks blok itu ceil(len(teks)/4),
       preseden adapter Cursor V0.3. tokensCount 0 yang valid
       diterima apa adanya. Blok non-teks diabaikan.
       fromDraftModel/isStructural tidak mengubah perlakuan.
     - PROMPT per balasan = estimasi dari teks pesan user yang
       LANGSUNG mendahului balasan itu, ceil(len(teks)/4). Bila
       tidak ada pesan user sebelumnya, prompt = 0 untuk row itu +
       dicatat di notes. Estimasi ini hanya dari pesan user tersebut,
       BUKAN konteks penuh (riwayat + system prompt + template tidak
       dihitung), jadi prompt sebenarnya lebih besar.
     - tokensAccuracy keseluruhan = "estimated" (prompt selalu
       estimasi; total mencampur completion aktual + prompt estimasi).
     - tokenCount level percakapan DIABAIKAN (artinya tidak
       terverifikasi, tidak bisa diatribusikan per balasan). Jangan
       dipakai sebagai total, jangan dipakai validasi.
     - Version kosong/rusak = skipped: versions hilang
       ("missing-versions"), versions array kosong ("empty-versions"),
       currentlySelected di luar jangkauan ("bad-selected-version"),
       version bukan objek ("invalid-version"), role hilang
       ("missing-role"), multiStep tanpa steps ("missing-steps"),
       balasan tanpa teks jawaban ("empty-response" bila ada step
       jawaban tapi teksnya kosong, "thinking-only" bila hanya ada
       langkah thinking).
     - Satu file = satu percakapan. Input Map (pola adaptGemini untuk
       ZIP) menggabungkan banyak percakapan; rows diurutkan kronologis
       (stabil) supaya deterministik.

   BENTUK INPUT:
     - objek JSON percakapan tunggal
     - string JSON percakapan tunggal (JSON rusak -> throw jelas)
     - Map nama-file -> Uint8Array/string (banyak percakapan; entri
       yang gagal parse dihitung skipped "bad-json", bukan throw)
     - array objek percakapan (elemen string JSON juga diterima)
     - defensif: Uint8Array/ArrayBuffer tunggal diterima sebagai satu
       file JSON. Field hilang -> null/skip, tidak crash. */
function adaptLMStudio(input, importId){
  /* importId diterima sesuai kontrak adaptXxx(input, importId) tapi
     tidak dipakai per row: bentuk row computeStats tidak membawa
     import_id; engine mencatatnya di st.importReport / envelope
     dataset (V0.2). */
  void importId;
  /* readTs: semantik sama dengan parseTs generator + guard rentang
     2000-2100 (pola adaptOpenCode/adaptClaudeCode). Epoch < 1e12
     dianggap detik, sisanya milidetik (DATA-SCHEMA.md §4). */
  function readTs(raw){
    var d;
    if(typeof raw==="number")d=new Date(raw<1e12?raw*1000:raw);
    else if(typeof raw==="string"){
      if(/^\d+$/.test(raw)){var n=+raw;d=new Date(n<1e12?n*1000:n);}
      else d=new Date(raw);
    }else return null;
    if(!d||isNaN(d.getTime()))return null;
    var ms=d.getTime();
    if(ms<946684800000||ms>4102444800000)return null;
    return d;
  }
  function decodeBytes(v){
    if(typeof v==="string")return v;
    if(v instanceof Uint8Array||(typeof ArrayBuffer!=="undefined"&&v instanceof ArrayBuffer)){
      var u8=v instanceof Uint8Array?v:new Uint8Array(v);
      if(typeof TextDecoder!=="undefined")return new TextDecoder("utf-8").decode(u8);
      if(typeof Buffer!=="undefined")return Buffer.from(u8).toString("utf8");
      throw new Error("adaptLMStudio: cannot decode bytes without TextDecoder/Buffer.");
    }
    return null;
  }
  function nonEmptyString(v){
    return (typeof v==="string"&&v!=="")?v:null;
  }
  /* Normalisasi input -> array percakapan (objek). Bad JSON pada input
     tunggal melempar; pada Map/array dihitung skipped di pemanggil. */
  var conversations=[];
  var skipped={};
  function bump(reason,n){skipped[reason]=(skipped[reason]||0)+(n||1);}
  function parseOne(text,fromMap){
    var obj;
    try{obj=JSON.parse(text);}
    catch(e){
      if(fromMap){bump("bad-json");return;}
      throw new Error("adaptLMStudio: conversation JSON is corrupt, cannot be parsed ("+e.message+").");
    }
    if(!obj||typeof obj!=="object"||Array.isArray(obj)){
      if(fromMap){bump("bad-json");return;}
      throw new Error("adaptLMStudio: conversation JSON must be an object, not "+(Array.isArray(obj)?"array":typeof obj)+".");
    }
    conversations.push(obj);
  }
  if(typeof input==="string"){
    parseOne(input,false);
  }else if(input instanceof Uint8Array||(typeof ArrayBuffer!=="undefined"&&input instanceof ArrayBuffer)){
    parseOne(decodeBytes(input),false);
  }else if(input instanceof Map){
    input.forEach(function(value){
      var text=decodeBytes(value);
      if(text===null){bump("bad-json");return;}
      parseOne(text,true);
    });
  }else if(Array.isArray(input)){
    input.forEach(function(item){
      if(typeof item==="string"){parseOne(item,true);return;}
      if(item&&typeof item==="object"&&!Array.isArray(item)){conversations.push(item);return;}
      bump("bad-json");
    });
  }else if(input&&typeof input==="object"){
    conversations.push(input);
  }else{
    throw new Error("adaptLMStudio: input is not recognized: pass a conversation object, JSON string, conversation array, or a filename -> Uint8Array/string Map.");
  }

  var rows=[];
  var notes=[];
  var userCount=0,otherCount=0,thinkingSteps=0;
  var modelFromSender=0,modelFromGenInfo=0,modelFromLastUsed=0,modelNull=0;
  var convCount=0;
  var estimatedBlocksTotal=0,promptZeroRows=0;

  function modelOf(version,lastUsedModel){
    var sender=version&&version.senderInfo;
    var m=sender?nonEmptyString(sender.senderName):null;
    if(m){modelFromSender++;return m;}
    /* Fallback 1: genInfo.identifier di step jawaban pertama yang
       memilikinya (singleStep: genInfo di version itu sendiri). */
    var steps=version&&Array.isArray(version.steps)?version.steps:null;
    if(steps){
      for(var i=0;i<steps.length;i++){
        var st=steps[i];
        if(!st||typeof st!=="object")continue;
        if(st.style&&st.style.type==="thinking")continue;
        var g=st.genInfo?nonEmptyString(st.genInfo.identifier):null;
        if(g){modelFromGenInfo++;return g;}
      }
    }else if(version&&version.genInfo){
      var g2=nonEmptyString(version.genInfo.identifier);
      if(g2){modelFromGenInfo++;return g2;}
    }
    /* Fallback 2: lastUsedModel percakapan (model terakhir, bukan
       model tiap balasan; dilabeli di notes bila terpakai). */
    if(lastUsedModel){modelFromLastUsed++;return lastUsedModel;}
    modelNull++;
    return null;
  }
  function hasAnswerText(version){
    /* true bila ada teks jawaban non-kosong di luar langkah thinking.
       Isi teks TIDAK dibaca ke schema; hanya keberadaannya dicek
       (balasan kosong bukan bukti ada respons, pola Cursor). */
    if(version.type==="singleStep"){
      var c=version.content;
      if(!Array.isArray(c))return false;
      for(var i=0;i<c.length;i++){
        var item=c[i];
        if(item&&typeof item==="object"&&item.type==="text"&&typeof item.text==="string"&&item.text.trim()!=="")return true;
      }
      return false;
    }
    var steps=version.steps;
    if(!Array.isArray(steps))return false;
    for(var j=0;j<steps.length;j++){
      var st=steps[j];
      if(!st||typeof st!=="object")continue;
      if(st.style&&st.style.type==="thinking")continue;
      if(st.type!=="contentBlock")continue;
      var sc=st.content;
      if(!Array.isArray(sc))continue;
      for(var k=0;k<sc.length;k++){
        var ci=sc[k];
        if(ci&&typeof ci==="object"&&ci.type==="text"&&typeof ci.text==="string"&&ci.text.trim()!=="")return true;
      }
    }
    return false;
  }
  function countThinking(version){
    if(!version||!Array.isArray(version.steps))return;
    for(var i=0;i<version.steps.length;i++){
      var st=version.steps[i];
      if(st&&typeof st==="object"&&st.style&&st.style.type==="thinking")thinkingSteps++;
    }
  }
  /* Estimator standar proyek: 1 token ~ 4 karakter (sama seperti
     ChatGPT/Gemini). Hanya panjang teks yang dipakai, isi tidak
     disimpan. */
  function estimateTokens(text){
    if(typeof text!=="string"||text.length===0)return 0;
    return Math.ceil(text.length/4);
  }
  function validTokensCount(v){
    return typeof v==="number"&&isFinite(v)&&v>=0;
  }
  /* Teks gabungan semua blok type "text" pada version (user:
     content[]; defensif juga steps[].content[] bila multiStep).
     Dipakai HANYA untuk estimasi prompt dari pesan user. */
  function userTextOf(version){
    var out="";
    if(version&&Array.isArray(version.content)){
      for(var i=0;i<version.content.length;i++){
        var item=version.content[i];
        if(item&&typeof item==="object"&&item.type==="text"&&typeof item.text==="string")out+=item.text;
      }
    }
    if(version&&Array.isArray(version.steps)){
      for(var j=0;j<version.steps.length;j++){
        var st=version.steps[j];
        if(!st||typeof st!=="object"||st.type!=="contentBlock"||!Array.isArray(st.content))continue;
        for(var k=0;k<st.content.length;k++){
          var ci=st.content[k];
          if(ci&&typeof ci==="object"&&ci.type==="text"&&typeof ci.text==="string")out+=ci.text;
        }
      }
    }
    return out;
  }
  /* Completion per balasan (DIAGNOSIS.md §3b/§3c): jumlah tokensCount
     semua blok type "text" pada version terpilih, TERMASUK blok
     thinking; blok tanpa tokensCount valid diestimasi dari teksnya.
     Mengembalikan {total, estimatedBlocks}. */
  function completionOf(version){
    var total=0,estimatedBlocks=0;
    function addBlock(item){
      if(!item||typeof item!=="object"||item.type!=="text"||typeof item.text!=="string")return;
      if(validTokensCount(item.tokensCount))total+=item.tokensCount;
      else{total+=estimateTokens(item.text);estimatedBlocks++;}
    }
    if(version.type==="singleStep"){
      if(!Array.isArray(version.content))return {total:0,estimatedBlocks:0};
      for(var i=0;i<version.content.length;i++)addBlock(version.content[i]);
      return {total:total,estimatedBlocks:estimatedBlocks};
    }
    if(!Array.isArray(version.steps))return {total:0,estimatedBlocks:0};
    for(var j=0;j<version.steps.length;j++){
      var st=version.steps[j];
      if(!st||typeof st!=="object"||st.type!=="contentBlock"||!Array.isArray(st.content))continue;
      for(var k=0;k<st.content.length;k++)addBlock(st.content[k]);
    }
    return {total:total,estimatedBlocks:estimatedBlocks};
  }

  conversations.forEach(function(conv){
    if(!conv||typeof conv!=="object"||!Array.isArray(conv.messages)){
      bump("not-a-conversation");return;
    }
    convCount++;
    var d=readTs(conv.createdAt);
    var lastUsed=conv.lastUsedModel?nonEmptyString(conv.lastUsedModel.identifier):null;
    /* Teks pesan user terakhir SEBELUM balasan yang sedang diproses,
       per percakapan (direset tiap percakapan). null = belum ada pesan
       user sama sekali di percakapan ini -> prompt 0 untuk row itu. */
    var lastUserText=null;
    conv.messages.forEach(function(msg){
      if(!msg||typeof msg!=="object"){bump("invalid-message");return;}
      if(!("versions" in msg)||msg.versions===undefined||msg.versions===null){bump("missing-versions");return;}
      if(!Array.isArray(msg.versions)){bump("missing-versions");return;}
      if(msg.versions.length===0){bump("empty-versions");return;}
      var sel=msg.currentlySelected;
      if(typeof sel!=="number"||!isFinite(sel)||Math.floor(sel)!==sel||sel<0||sel>=msg.versions.length){
        bump("bad-selected-version");return;
      }
      var version=msg.versions[sel];
      if(!version||typeof version!=="object"){bump("invalid-version");return;}
      var role=version.role;
      if(typeof role!=="string"||role===""){bump("missing-role");return;}
      if(role!=="assistant"){
        if(role==="user"){userCount++;lastUserText=userTextOf(version);}
        else otherCount++;
        return;
      }
      /* Balasan asisten. Timestamp dulu: tanpa createdAt yang valid,
         balasan ini tidak bisa diberi waktu (bukan diberi tebakan). */
      if(!d){bump("unreadable-timestamp");return;}
      countThinking(version);
      if(version.type==="multiStep"){
        if(!Array.isArray(version.steps)){bump("missing-steps");return;}
        if(version.steps.length===0){bump("empty-response");return;}
        var onlyThinking=true;
        for(var i=0;i<version.steps.length;i++){
          var st=version.steps[i];
          if(st&&typeof st==="object"&&!(st.style&&st.style.type==="thinking")){onlyThinking=false;break;}
        }
        if(onlyThinking){bump("thinking-only");return;}
      }else if(version.type==="singleStep"){
        /* singleStep asisten: bentuk tidak terlihat di file nyata
           (asisten selalu multiStep), diterima defensif. */
        if(!Array.isArray(version.content)){bump("empty-response");return;}
      }else{
        /* type versi tidak dikenal: bukan singleStep/multiStep. */
        bump("invalid-version");return;
      }
      if(!hasAnswerText(version)){bump("empty-response");return;}
      var comp=completionOf(version);
      estimatedBlocksTotal+=comp.estimatedBlocks;
      var prompt;
      if(lastUserText===null){prompt=0;promptZeroRows++;}
      else prompt=estimateTokens(lastUserText);
      rows.push({d:d,model:modelOf(version,lastUsed),provider:null,prompt:prompt,completion:comp.total});
    });
  });

  /* Urutkan kronologis (stabil) supaya hasil deterministik untuk
     input Map yang urutan entrinya tidak dijamin. */
  rows.sort(function(a,b){return a.d.getTime()-b.d.getTime();});

  notes.push("Source: "+convCount+" percakapan LM Studio ("+rows.length+" balasan asisten).");
  if(userCount>0)notes.push(userCount+" user messages are not rows and are not counted as skipped (the expected part).");
  if(otherCount>0)notes.push(otherCount+" non-user/non-assistant messages are not rows and are not counted as skipped.");
  if(thinkingSteps>0)notes.push(thinkingSteps+" thinking steps are skipped (not rows, not skipped).");
  /* LABEL WAJIB 1 (timestamp): selalu, karena createdAt percakapan
     selalu dipakai sebagai timestamp semua row. */
  notes.push("Timestamp is the conversation creation time, not each message’s time: all replies in one conversation share the same time, so daily/hour/streak patterns are rough estimates.");
  /* Model: sumber per balasan dinyatakan apa adanya. Label wajib 2
     (lastUsedModel) hanya bila fallback itu benar-benar terpakai. */
  var modelNote="Model per reply from senderInfo.senderName ("+modelFromSender+" balasan)";
  if(modelFromGenInfo>0)modelNote+=", fallback genInfo.identifier ("+modelFromGenInfo+" balasan)";
  if(modelFromLastUsed>0)modelNote+=", fallback lastUsedModel.identifier ("+modelFromLastUsed+" balasan)";
  if(modelNull>0)modelNote+=", with no model ("+modelNull+" balasan, model null)";
  modelNote+=".";
  notes.push(modelNote);
  if(modelFromLastUsed>0)notes.push("Model is the last model used by this conversation, not each reply’s model.");
  /* LABEL WAJIB (pemetaan token, DIAGNOSIS.md §3b): kalimat ini harus
     ada verbatim, menyatakan pemisahan completion aktual vs prompt
     estimasi. */
  notes.push("Actual completion from tokensCount per answer block (LM Studio); estimated prompt is 1 token ~ 4 characters from the previous user message text; the total is an estimate.");
  notes.push("Prompt estimate is only from that user message, not the full context (history, system prompt, template are not counted), so the real prompt is larger.");
  if(estimatedBlocksTotal>0)notes.push(estimatedBlocksTotal+" answer blocks without a valid tokensCount are estimated from their text (1 token ~ 4 characters).");
  if(promptZeroRows>0)notes.push(promptZeroRows+" replies without a previous user message: prompt 0 for that row.");
  notes.push("Conversation-level tokenCount is ignored (its meaning is unverified, it cannot be attributed per reply).");
  notes.push("Cost is not recorded: cost null, accuracy unavailable, not 0 and not free.");
  notes.push("Provider is not recorded in LM Studio conversation files, provider null in all rows.");
  notes.push("Text length is used only for token estimation (1 token ~ 4 characters); conversation text contents do not enter the schema.");

  var skippedList=Object.keys(skipped).map(function(k){return {reason:k,count:skipped[k]};});
  return {rows:rows,report:{platform:"lmstudio",records:rows.length,skipped:skippedList,notes:notes,
    tokensAccuracy:"estimated",costAccuracy:"unavailable",costTotal:null,costCurrency:null}};
}

if(typeof module!=="undefined"&&module.exports)module.exports={adaptLMStudio:adaptLMStudio};
/* LMSTUDIO-ADAPTER-END */

/* IMPORT-ENGINE-END */

/* --- V0.7 footer: API Node (no-op di browser) --- */
// Browser: bootstrap generator.html tetap memakai assignment SQL=s.
// Node/CLI: panggil setSQL(instanceSqlJs) sebelum parseDB/adapt* SQLite.
function setSQL(s){SQL=s;}
function getSQL(){return SQL;}
if(typeof module!=="undefined"&&module.exports){module.exports={fmtInt:fmtInt,fmtTokens:fmtTokens,parseTs:parseTs,claudeParseTs:claudeParseTs,claudeNum:claudeNum,claudePick:claudePick,claudeTextOf:claudeTextOf,claudeEstimateTokens:claudeEstimateTokens,claudeAsText:claudeAsText,claudeActivePath:claudeActivePath,claudeParseUsage:claudeParseUsage,adaptClaude:adaptClaude,keyOf:keyOf,shortLabel:shortLabel,topList:topList,powerFor:powerFor,PERSONALITY_ARCHETYPES:PERSONALITY_ARCHETYPES,PERSONALITY_ORDER:PERSONALITY_ORDER,personalityClamp:personalityClamp,personalityRound:personalityRound,computePersonality:computePersonality,powerFromPersonality:powerFromPersonality,chatgptEstimateTokens:chatgptEstimateTokens,chatgptParseTs:chatgptParseTs,chatgptExtractText:chatgptExtractText,chatgptModelOf:chatgptModelOf,chatgptRoleOf:chatgptRoleOf,chatgptNormalizeInput:chatgptNormalizeInput,chatgptCurrentPath:chatgptCurrentPath,chatgptWalkPath:chatgptWalkPath,adaptChatGPT:adaptChatGPT,reqCount:reqCount,computeStats:computeStats,ADAPTER_STATUS:ADAPTER_STATUS,SQL:SQL,fastEpochExpr:fastEpochExpr,computeStatsFast:computeStatsFast,parseDBSlow:parseDBSlow,adaptOpenCode:adaptOpenCode,parseDB:parseDB,warmParsePath:warmParsePath,importIdFor:importIdFor,detectFormat:detectFormat,detectSqlitePlatform:detectSqlitePlatform,CRC_TABLE:CRC_TABLE,crc32:crc32,u16le:u16le,u32le:u32le,findEOCD:findEOCD,inflateRaw:inflateRaw,unzip:unzip,sniffJsonText:sniffJsonText,isJsonLines:isJsonLines,adapterMissing:adapterMissing,ADAPTER_META:ADAPTER_META,applyAdapterMeta:applyAdapterMeta,statsFromAdapter:statsFromAdapter,adapt9Router:adapt9Router,skippedSummary:skippedSummary,sniffJsonlPlatform:sniffJsonlPlatform,sniffJsonValue:sniffJsonValue,sniffCsvHeaders:sniffCsvHeaders,detectTextPlatform:detectTextPlatform,callAdapter:callAdapter,emptyErrorMessage:emptyErrorMessage,statsFromAdapterChecked:statsFromAdapterChecked,routeText:routeText,mergeAdapterResults:mergeAdapterResults,routeCursor:routeCursor,routeGeneric:routeGeneric,isGenericSqlite:isGenericSqlite,routeOpenCode:routeOpenCode,routeSqliteBytes:routeSqliteBytes,routeImport:routeImport,importFile:importFile,importSourceLabel:importSourceLabel,geminiEstimateTokens:geminiEstimateTokens,geminiParseTs:geminiParseTs,geminiStripHtml:geminiStripHtml,geminiExtractJsonText:geminiExtractJsonText,geminiPromptOf:geminiPromptOf,geminiResponseOf:geminiResponseOf,geminiChatIdOf:geminiChatIdOf,geminiIsGeminiEntry:geminiIsGeminiEntry,geminiIsChatEntry:geminiIsChatEntry,geminiNormalizeInput:geminiNormalizeInput,adaptGemini:adaptGemini,adaptCodex:adaptCodex,adaptClaudeCode:adaptClaudeCode,openrouterParseTs:openrouterParseTs,openrouterReadTs:openrouterReadTs,openrouterNum:openrouterNum,openrouterHasNum:openrouterHasNum,openrouterStr:openrouterStr,openrouterParseCsv:openrouterParseCsv,openrouterCsvToItems:openrouterCsvToItems,adaptOpenRouter:adaptOpenRouter,litellmParseTs:litellmParseTs,litellmReadTs:litellmReadTs,litellmNum:litellmNum,litellmHasNum:litellmHasNum,litellmStr:litellmStr,litellmParseCsv:litellmParseCsv,litellmCsvToItems:litellmCsvToItems,adaptLiteLLM:adaptLiteLLM,adaptCursor:adaptCursor,adaptOllama:adaptOllama,adaptLMStudio:adaptLMStudio,adaptGeneric:adaptGeneric,setSQL:setSQL,getSQL:getSQL};}
