import { db, auth, storage } from "./firebase.js";
import { collection, doc, getDoc, getDocs, setDoc, deleteDoc } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";
import { ref, uploadBytes, getDownloadURL, deleteObject } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-storage.js";
import { signInWithEmailAndPassword, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

const $ = id => document.getElementById(id);
let current = null, currentLogoPath = "", currentLogoUrl = "", removeLogoRequested = false;
const base = location.origin + location.pathname.replace(/admin\.html$/, "");
const publicUrl = slug => base + "?b=" + encodeURIComponent(slug);
const msg = (id, text, error=false) => { $(id).textContent=text; $(id).className=error?"muted err":"muted status"; };
const esc = value => String(value ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const slugify = value => value.toLowerCase().trim().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,70);

function showLogo(url) {
  if(url){ $("logoPreview").src=url; $("logoPreview").classList.remove("hidden"); $("removeLogo").classList.remove("hidden"); }
  else { $("logoPreview").removeAttribute("src"); $("logoPreview").classList.add("hidden"); $("removeLogo").classList.add("hidden"); }
}
function clear() {
  current=null; currentLogoPath=""; currentLogoUrl=""; removeLogoRequested=false;
  $("editorTitle").textContent="Create a New Business";
  ["businessName","slug","description","googleUrl","instagramUrl","mapUrl","whatsapp"].forEach(id=>$(id).value="");
  $("slug").disabled=false; delete $("slug").dataset.manual; $("logoFile").value=""; showLogo("");
  $("selectedLink").textContent="Save or select a business first.";
  $("generatedLink").value=""; $("generatedLink").classList.add("hidden");
  $("copyLink").classList.add("hidden"); $("openLink").classList.add("hidden");
  $("profileStatus").textContent=""; $("linkStatus").textContent="";
}
async function list() {
  const snap=await getDocs(collection(db,"businessPages")); $("businessList").innerHTML="";
  const items=snap.docs.map(d=>({...d.data(),slug:d.id})).sort((a,b)=>(a.businessName||"").localeCompare(b.businessName||""));
  if(!items.length){$("businessList").textContent="No businesses yet. Create one below.";return;}
  items.forEach(x=>{
    const row=document.createElement("div"); row.className="businessrow";
    row.innerHTML=`<div><b>${esc(x.businessName||x.slug)}</b><small>${esc(publicUrl(x.slug))}</small></div>
    <div><button class="btn light" data-edit="${esc(x.slug)}">Edit</button>
    <button class="btn danger" data-delete="${esc(x.slug)}">Delete</button>
    <a href="${esc(publicUrl(x.slug))}" target="_blank" rel="noopener">Open Link ↗</a></div>`;
    $("businessList").append(row);
  });
}
async function load(slug) {
  try {
    msg("profileStatus","Loading business...");
    const snap=await getDoc(doc(db,"businessPages",slug));
    if(!snap.exists()){msg("profileStatus","Business not found.",true);return;}
    const d=snap.data(); current=slug; currentLogoUrl=d.logoUrl||""; currentLogoPath=d.logoPath||""; removeLogoRequested=false;
    $("editorTitle").textContent="Edit: "+(d.businessName||slug);
    $("businessName").value=d.businessName||""; $("slug").value=slug; $("slug").disabled=true;
    $("description").value=d.description||""; $("googleUrl").value=d.googleUrl||"";
    $("instagramUrl").value=d.instagramUrl||""; $("mapUrl").value=d.mapUrl||""; $("whatsapp").value=d.whatsapp||"";
    $("logoFile").value=""; showLogo(currentLogoUrl);
    $("selectedLink").innerHTML=`Master link: <a href="${esc(publicUrl(slug))}" target="_blank" rel="noopener">${esc(publicUrl(slug))}</a>`;
    $("generatedLink").classList.add("hidden"); $("copyLink").classList.add("hidden"); $("openLink").classList.add("hidden");
    msg("profileStatus","Business loaded successfully.");
  } catch(e){console.error(e);msg("profileStatus",(e.code||"Error")+": "+e.message,true);}
}
$("logoFile").onchange=()=>{
  const f=$("logoFile").files[0]; if(!f)return;
  if(!f.type.startsWith("image/")){$("logoFile").value="";msg("profileStatus","Select an image file.",true);return;}
  if(f.size>2*1024*1024){$("logoFile").value="";msg("profileStatus","Logo must be 2 MB or smaller.",true);return;}
  removeLogoRequested=false; showLogo(URL.createObjectURL(f)); msg("profileStatus","Logo selected. Save profile to upload it.");
};
$("removeLogo").onclick=()=>{removeLogoRequested=true;$("logoFile").value="";showLogo("");msg("profileStatus","Logo will be removed when you save.");};
$("loginBtn").onclick=async()=>{msg("loginStatus","Signing in...");try{await signInWithEmailAndPassword(auth,$("email").value.trim(),$("password").value);}catch(e){msg("loginStatus",e.message,true);}};
$("logoutBtn").onclick=async()=>{try{await signOut(auth);}catch(e){console.error(e);}};
onAuthStateChanged(auth,async user=>{
  if(!user){$("loginCard").classList.remove("hidden");$("dashboard").classList.add("hidden");return;}
  try{
    const a=await getDoc(doc(db,"admins",user.uid));
    if(!a.exists()||a.data().enabled!==true){await signOut(auth);msg("loginStatus","This account is not authorized as an admin.",true);return;}
    $("loginCard").classList.add("hidden");$("dashboard").classList.remove("hidden");await list();clear();
  }catch(e){msg("loginStatus",(e.code||"Error")+": "+e.message,true);}
});
$("businessList").onclick=async e=>{
  const edit=e.target.dataset.edit, del=e.target.dataset.delete;
  if(edit){await load(edit);return;}
  if(del){
    if(!confirm("Permanently delete this business profile and its logo? Its public link will stop working."))return;
    try{
      const r=doc(db,"businessPages",del), snap=await getDoc(r), path=snap.exists()?snap.data().logoPath:"";
      if(path){try{await deleteObject(ref(storage,path));}catch(se){if(se.code!=="storage/object-not-found")throw se;}}
      await deleteDoc(r); if(current===del)clear(); await list(); msg("profileStatus","Business and logo deleted.");
    }catch(err){console.error(err);msg("profileStatus",(err.code||"Error")+": "+err.message,true);}
  }
};
$("newBusiness").onclick=clear;
$("businessName").oninput=()=>{if(!current&&!$("slug").dataset.manual)$("slug").value=slugify($("businessName").value);};
$("slug").oninput=()=>{$("slug").dataset.manual="1";$("slug").value=slugify($("slug").value);};

$("saveProfile").onclick=async()=>{
  const btn=$("saveProfile");btn.disabled=true;msg("profileStatus","Saving business profile...");
  try{
    const name=$("businessName").value.trim(), slug=current||slugify($("slug").value||name);
    if(!name||!slug){msg("profileStatus","Enter business name and Short Link ID.",true);return;}
    if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)){msg("profileStatus","Invalid Short Link ID.",true);return;}
    if(!current){const old=await getDoc(doc(db,"businessPages",slug));if(old.exists()){msg("profileStatus","This Link ID already exists. Choose another.",true);return;}}
    const f=$("logoFile").files[0];let logoUrl=currentLogoUrl,logoPath=currentLogoPath;
    if(removeLogoRequested&&logoPath){
      try{await deleteObject(ref(storage,logoPath));}catch(se){if(se.code!=="storage/object-not-found")throw se;}
      logoUrl="";logoPath="";
    }
    if(f){
      const ext=(f.name.split(".").pop()||"png").toLowerCase();
      logoPath=`businessLogos/${slug}/logo.${ext}`;
      const fileRef=ref(storage,logoPath);
      await uploadBytes(fileRef,f,{contentType:f.type,cacheControl:"public,max-age=3600"});
      logoUrl=await getDownloadURL(fileRef);
    }
    const data={
      businessName:name,description:$("description").value.trim(),
      googleUrl:$("googleUrl").value.trim(),instagramUrl:$("instagramUrl").value.trim(),mapUrl:$("mapUrl").value.trim(),
      whatsapp:$("whatsapp").value.replace(/\D/g,""),logoUrl:logoUrl||"",logoPath:logoPath||"",active:true
    };
    await setDoc(doc(db,"businessPages",slug),data,{merge:true});
    current=slug;currentLogoUrl=logoUrl;currentLogoPath=logoPath;removeLogoRequested=false;
    $("slug").value=slug;$("slug").disabled=true;$("editorTitle").textContent="Edit: "+name;
    $("logoFile").value="";showLogo(currentLogoUrl);
    $("selectedLink").innerHTML=`Master link: <a href="${esc(publicUrl(slug))}" target="_blank" rel="noopener">${esc(publicUrl(slug))}</a>`;
    $("generatedLink").classList.add("hidden");$("copyLink").classList.add("hidden");$("openLink").classList.add("hidden");
    msg("profileStatus","Business profile and logo saved successfully!");await list();
  }catch(e){console.error(e);msg("profileStatus",(e.code||"Error")+": "+e.message,true);}
  finally{btn.disabled=false;}
};
$("makeLink").onclick=()=>{
  if(!current){alert("Pehle business profile save ya select karo.");return;}
  const u=publicUrl(current);$("generatedLink").value=u;$("generatedLink").classList.remove("hidden");
  $("copyLink").classList.remove("hidden");$("openLink").classList.remove("hidden");msg("linkStatus","Master link ready.");
};
$("copyLink").onclick=async()=>{
  const u=$("generatedLink").value;if(!u)return;
  try{await navigator.clipboard.writeText(u);msg("linkStatus","Master link copied!");}
  catch(e){$("generatedLink").select();msg("linkStatus","Link selected. Press Ctrl+C to copy.");}
};
$("openLink").onclick=()=>{const u=$("generatedLink").value;if(u)window.open(u,"_blank","noopener");};
