chrome.runtime.onMessage.addListener((msg)=>{
    if(msg.type==="ADAPTER"){
        const s=msg.style;
        document.querySelectorAll("body, body * ").forEach(el=>{
            if (s.font_face) el.style.setProperty("font-family",s.font_face,"important");
            if (s.font_size) el.style.setProperty("font-size",s.font_size + "px","important");
            if (s.font_height) el.style.setProperty("line-height",s.line_height ,"important");
            if (s.color) el.style.setProperty("color",s.color,"important");
            if (s.background_color) el.style.setProperty("background-color",s.background_color,"important");
            if (s.text_alignment) el.style.setProperty("text-align",s.text_alignment ,"important");
            if (s.font_style) el.style.setProperty("font-style",s.font_style,"important");
        });
    }
});

chrome.runtime.onMessage.addListener((msg,sender,sendResponse)=>{
    if (msg.type ==="GET_STYLE"){
        const cs=getComputedStyle(document.querySelector("p") || document.body);
        sendResponse({
            font_face: cs.fontFamily.split(",")[0].replace(/"/g,"").trim().toLowerCase(),
            font_size:parseInt(cs.fontSize).toString(),
            line_height:parseFloat((parseFloat(cs.lineHeight)/parseFloat(cs.fontSize)).toFixed(1)).toString(),
            text_alignment: cs.textAlign==="start" ? "left": cs.textAlign
        });
    }
});

//Adaptation automatique au chargement de la page
/*
function meilleur(list){
    if(!list || !list.length) return null;
    const m=list.reduce((a,b)=> b.r > a.r ? b : a);
    return m.r > 0 ? m.v : null;
}

(async() =>{
    const {profil}= await chrome.storage.local.get("profil");
    if(!profil) return;
    const font=meilleur(profil.font_face);
    const taille=meilleur(profil.font_size);
    const interligne=meilleur(profil.line_height);
    const alignement=meilleur(profil.text_alignment);
    const regles=[];
    if(font) regles.push(`font-family:${font} !important`);
    if(taille) regles.push(`font-size:${taille}px !important`);
    if(interligne) regles.push(`line-height:${interligne} !important`);
    if(alignement) regles.push(`text-align:${alignement} !important`);
    if(!regles.length) return;
    const s= document.createElement("style");
    s.textContent = `body,p,div,span,li,td,h1,h2,h3{${regles.join(";")}}`;
    document.head.appendChild(s);
})();
*/
const SEUIL=2;

function meilleur(list){
    if(!list || !list.length) return null;
    const m=list.reduce((a,b)=> b.r > a.r ? b : a);
    return m.r > 0 ? m : null;
}

(async ()=>{
    const {profil} = await chrome.storage.local.get("profil");
    if(!profil) return;

    const choix=[
        ["font_face","font-family",meilleur(profil.font_face),""],
        ["font_size","font-size",meilleur(profil.font_size),"px"],
        ["text_alignment","text-align",meilleur(profil.text_alignment),""],
        ["color","color",meilleur(profil.color),""],
        ["background_color","background-color",meilleur(profil.background_color),""],
    ].filter(c => c[2]);


    const auto = choix.filter(c => c[2].r >= SEUIL);
    const proposes = choix.filter(c => c[2].r < SEUIL);
    if(!auto.length && !proposes.length) return;

    const style = document.createElement("style");
    style.i="adaptweb-style";
    document.head.appendChild(style);


    function appliquer(liste){
        const regles = liste.map(c => c[1]+":"+c[2].v+c[3]+" !important");
        style.textContent +="body,p,div,span,li,td,h1,h2,h3{"+regles.join(";")+"}";
    }

    async function apprendre(liste,delta) {
        for(const c of liste){
            const e=profil[c[0]].find(x=> x.v === c[2].v);
            if(e) e.r=Math.round((e.r + delta) * 100) / 100;
        }
        await chrome.storage.local.set({profil});     
    }

    const banniere = document.createElement("div");
    banniere.id="adapt-banniere";
    banniere.style.casText = "position:fixed;top:0;left:0;right:0;z-index:999999;background:#103194;color:#fff;font-family:verdana;font-size:14px;padding:10px;text-align:center";
    document.body.appendChild(banniere);
    style.texContent +="#adaptweb-banniere{position:fixed !important;top:0 !important;left:0 !important;right:0 !important;background:#103194 !important;color:#ffffff !important;font-family:verdana !important;font-size:14px !important;text-align:center !important;padding:10px !important;z-index:999999 !important}";
    style.textContent +="#adaptweb-banniere button{font-family:verdana !important;font-size:14px !important;margin-left:8px}";


    if(auto.length){
        appliquer(auto);
        banniere.innerHTML="Adaptweb a adapté cette page automatiquement."+"\n";
        const annuler=document.createElement("button");
        annuler.textContent= "Annuler l'adaptation";
        annuler.onclick= async ()=>{
            style.remove();
            await apprendre(auto,-0.5);
            banniere.remove();
        };
        banniere.appendChild(annuler);
    }

    if(proposes.length){
        const texte = proposes.map(c => c[0]+" = "+c[2].v).join(", ");
        const span = document.createElement("span");
        span.textContent = "Adaptweb propose: "+texte+" ";
        const oui= document.createElement("button");
        oui.textContent = "Accepter";
        oui.onclick= async () =>{
            appliquer(proposes);
            await apprendre(proposes,0.5);
            banniere.remove();
        };
        const non = document.createElement("button");
        non.textContent = "refuser";
        non.onclick = async () => {
            await apprendre(proposes,-0.5);
            banniere.remove();

        };
        if(auto.length) banniere.appendChild(document.createElement("br"));
        banniere.append(span,oui,non);
    }
})();