/** 在衣服的静止坐标里织边，纹样不会在行走时滑动。复用原有凹凸图的布料蒙版。 */
export const TOWN_CLOTH = `
  varying vec2 vTownCloth;
  uniform float uGown;

  // 布纹只用静止坐标，走动、换视角时不会相对衣身漂移。
  float braid(float x,float y,float pixel) {
    float diamond=abs(abs(fract(x)-.5)+abs(y)-.4);
    return (1.-smoothstep(.036,.065+pixel,diamond))*(1.-smoothstep(.12,.36,pixel));
  }
  float petal(vec2 q,float aa) {
    q=fract(q)-.5;
    float radius=length(q), a=atan(q.y,q.x+.00001);
    float rim=.247+.056*cos(5.*a);
    return ((1.-smoothstep(rim-aa,rim+aa,radius))*.72+.28*(1.-smoothstep(.03,.082+aa,radius)))
        *(1.-smoothstep(.065,.19,aa));
  }
  // 男装的附加布片与底衣共用原来的蒙皮批次，u 的整数位由 npc_coats.py 约定。
  vec3 streetCoat(vec3 clothColor, vec3 p, vec2 uv, vec3 dye, float fabric, float mainDye) {
    float era=floor(uGown*.1)-10., cut=mod(uGown,10.), seed=fract(vTownCloth.x);
    float y=p.y, phi=atan(p.x,p.z+.0001);
    float px=max(.0009,max(fwidth(p.y),fwidth(p.x)));
    float fine=1.-smoothstep(.004,.011,px);
    float tone=dot(dye,vec3(.27,.57,.16));
    vec3 ink=vec3(.023,.035,.054), boneWhite=vec3(.74,.64,.485);
    vec3 iron=vec3(.072,.047,.035), brass=vec3(.65,.365,.097);
    vec3 indigo=vec3(.053,.119,.171), cedar=vec3(.042,.139,.121);
    vec3 wine=vec3(.255,.051,.035), ochre=vec3(.365,.182,.073);
    vec3 face=dye*1.13, edge=ink, belt=iron;
    vec3 accent=seed<.25?wine:seed<.48?indigo:seed<.74?cedar:ochre;
    vec3 lining=mix(boneWhite,accent,.26), brocade=accent;
    if (era==1.) {
      edge=seed>.58?vec3(.103,.019,.018):ink;
      accent=seed>.42?wine:iron;
      belt=mix(ink,wine,.25);
    } else if (era==2.) {
      face=mix(face,lining,.34);
      edge=mix(ink,accent,.50);
      boneWhite=mix(vec3(.661,.675,.565),lining,.31);
      accent=seed>.52?indigo:cedar;
    } else if (era==3.) {
      belt=mix(wine,iron,.72);
      accent=seed<.55?ochre:vec3(.057,.20,.179);
      edge=iron*.63;
      brocade=seed>.48?wine:indigo;
    } else if (era==4.) {
      edge=mix(ink,seed<.45?indigo:cedar,.64);
      face=mix(face,vec3(.24,.318,.303),.27);
      accent=mix(iron,indigo,seed);
    } else if (era==5.) {
      edge=mix(ink,seed>.5?iron:indigo,.42);
      brocade=seed<.56?wine:indigo;
      boneWhite=vec3(.555,.425,.28);
    } else if (era==6.) {
      edge=mix(ink,iron,.32);
      boneWhite=vec3(.81,.765,.642);
      accent=seed<.31?vec3(.079,.142,.19):seed<.64?vec3(.093,.15,.128):vec3(.174,.063,.063);
    } else {
      edge=mix(ink,seed<.54?indigo:iron,.47);
      accent=seed<.48?vec3(.052,.099,.124):vec3(.152,.097,.055);
      brocade=mix(accent,ink,.44);
      brass=vec3(.455,.306,.139);
    }
    float part=floor(uv.x);
    if (part>=2.) {
      vec2 st=vec2((fract(uv.x)-.04)/.92,uv.y);
      float lip=min(st.y,1.-st.y), side=min(st.x,1.-st.x);
      bool gold=part==6., knot=part==9.;
      bool plate=part==4. || (part==8. && era==5.);
      bool tails=(era==1. && cut!=1. && part!=3. && part!=5.) ||
                 (era==2. && cut==0.) || (era==4. && cut==0.) || (era==6. && cut==0. && part==3.) ||
                 (era==5. && cut==2. && part==3.) || (era==3. && cut==1. && part==3.);
      bool openFront=(era==2. && cut==1. && part==5.) || (era==2. && cut==2. && part==7.) ||
          (era==3. && cut==2.) || (era==4. && cut!=0.) || (era==5. && cut==1. && part==3.) ||
          (era==6. && cut==1.) || (era>=7. && cut==1.);
      vec3 cloth=part==2.?face:part==3.?edge:part==4.?belt:part==5.?boneWhite:
          gold?brass:part==7.?accent:part==8.?brocade:mix(iron,boneWhite,.28);
      if (gold || knot) {
        float gleam=smoothstep(.025,.13,min(side,lip));
        return cloth*(.71+.38*gleam+.32*sin(3.14159*st.y)) + (gold?.095:.023)*gleam;
      }
      float weave=sin(21.*phi+y*3.3), fold=.928+.058*weave;
      float trim=0., detail=0.;
      if (plate) {
        trim=1.-smoothstep(.055,.095,lip);
        if (era==5. && part==8.) {
          float braidLines=sin(st.y*91.+1.1*sin(phi*52.));
          cloth*=.91+.18*braidLines*fine;
          detail=.46*braid(phi*6.7,(st.y-.5)*1.12,px*15.);
        }
      } else if (openFront) {
        // 门襟留窄滚边，背缝不镶边。
        float width=era==2.?.078:era==6.?.065:.039;
        float d=min(st.x,st.y*1.6);
        trim=1.-smoothstep(width,width+.009,d);
        detail=1.-smoothstep(.002,.006+px,abs(d-width-.014));
        if (era==3. || era==8.) {
          vec2 tile=vec2(phi*1.94+.5,y*6.65);
          tile.x+=.5*mod(floor(tile.y),2.);
          float disk=length(fract(tile)-.5);
          detail+=.23*petal(tile,px*9.)+.19*(1.-smoothstep(.012,.02+px*7.,abs(disk-.37)));
        }
        fold-=.22*(1.-smoothstep(0.,.18,st.x));
      } else if (tails) {
        trim=1.-smoothstep(.046,.075,min(side,st.y));
        detail=.31*(1.-smoothstep(.005,.013+px,abs(st.y-.092)));
      } else {
        trim=1.-smoothstep(.049,.078,st.y);
        if (era==1. && cut==1. && part==3.) detail=braid(phi*4.1,(st.y-.5)*1.29,px*17.);
        if (era==5. && part==2. || era==6. && part==2.) {
          float gathered=era==5.?1.:smoothstep(.066,.154,abs(p.x));
          fold+=.105*cos(phi*22.)*gathered;
          detail=.33*(1.-smoothstep(.002,.009+px,abs(st.y-.103)));
        }
      }
      vec3 piping=part==3.?lining*.64:part==4.?iron:edge;
      if (era==2. && part==5.) piping=mix(cedar,indigo,seed);
      return (mix(cloth,piping,trim*.83)+brass*detail*fine*(era==1.?.50:.31))*fold;
    }
    // 仅重染布料，保留皮肤、冠帽、靴底和原有褶皱的明暗。
    // 部分短衣的裤子未写布料蒙版。只有两膝以下、鞋面以上的区域是绑腿。
    if (cut==2. && y>.112 && y<.36 && (era==1. || era==3. || era==5.)) fabric=1.;
    if (fabric<.01 || y>1.46) return clothColor;
    vec3 c=clothColor;
    bool shortCoat=cut==2. || era==9.;
    float hem=era==1.?.164:era==2.?.108:era==3.?.308:era==4.?.299:era==5.?.248:era==6.?.165:.123;
    float width=era==1.?.052:era==4.?.022:era==3.?.031:era==6.?.033:.014;
    float lum=dot(c,vec3(.26,.58,.16));
    float value=clamp(lum/max(.052,mix(.35,tone,mainDye)),.34,1.26);
    if (era==2. || era==4.) c=mix(c,face*value,mainDye*(era==2.?.50:.33));
    if (shortCoat) {
      if (era==3. && abs(p.x)>.155 && y>1.102) {
        float sleeve=smoothstep(.155,.195,abs(p.x))*smoothstep(1.106,1.124,y);
        float rim=1.-smoothstep(.011,.016,abs(y-1.132));
        c=mix(c,mix(brocade,ink,rim*.87)*value,sleeve*.92);
      }
      // 泥地劳作穿窄腿裤，脚踝上方露一截绑腿。
      float leg=1.-smoothstep(.53,.67,y);
      c=mix(c,(seed>.51?indigo:iron)*value,.49*leg);
      if (era==1. || era==3. || era==5. || era==9.) {
        float h=y+.014*cos(phi*2.)*sign(p.x);
        float puttee=smoothstep(.113,.132,h)*(1.-smoothstep(.325,.34,h));
        float ridge=smoothstep(.79,.93,cos(h*173.+phi*2.));
        c=mix(c,mix(edge,lining,era==5.?.15:.32)*(.97-.28*ridge*fine)*(.47+.54*value),puttee*.88);
      }
    } else {
      float distanceToHem=abs(y-hem);
      float stripe=1.-smoothstep(width,width+px,distanceToHem);
      float line=1.-smoothstep(.002,.003+px,abs(distanceToHem-width-.009));
      vec3 border=era==4.?mix(face,edge,.5):edge;
      c=mix(c,border*value,stripe*(era==2.?.4:.80));
      if (fine>.0) {
        c+=line*(era==1. || era==6.?brass:lining)*.27*fine;
        if (era==1.) c+=brass*.39*braid(phi*4.,(y-hem)*9.,px*16.)*fine;
        if ((era==3. && cut==1.) || (era==6. && cut==0. && seed>.53)) {
          vec2 tile=vec2(phi*2.72,y*7.);
          tile.x+=.5*mod(floor(tile.y),2.);
          c+=petal(tile,px*8.)*lining*.092*mainDye*fine;
        }
      }
    }
    return mix(clothColor,c,fabric);
  }


  // 十位是朝代衣身，个位是外搭。普通衣身的 UV 在单位方形内，外搭用各自的布面坐标。
  vec3 periodCloth(vec3 c,vec3 p,vec2 uv,vec3 dye,float cloth,float mainDye) {
    float era=floor(uGown*.1), model=mod(uGown,10.), seed=fract(vTownCloth.x);
    float angle=atan(p.x,p.z+.0001), y=p.y;
    float pixel=max(.0008,max(fwidth(p.y),fwidth(p.x)));
    float nearThread=1.-smoothstep(.0035,.012,pixel);
    float d=dot(dye,vec3(.25,.58,.17));
    vec3 base=dye*1.22;
    vec3 dark=vec3(.022,.034,.052), silk=vec3(.73,.61,.42);
    vec3 cinnabar=vec3(.355,.047,.038), leaf=vec3(.037,.162,.146);
    vec3 gold=vec3(.72,.43,.138);
    vec3 lining=mix(vec3(.76,.655,.507),vec3(.50,.636,.594),seed);
    vec3 contrast=seed<.24?cinnabar:seed<.50?leaf:seed<.76?vec3(.074,.115,.194):vec3(.295,.131,.17);
    vec3 skirt=contrast, edge=dark, coatColor=base, sash=cinnabar;
    float waist=1.02;
    if (era==1.) {
      edge=seed<.48?dark:vec3(.15,.033,.027);
      skirt=mix(base,model==1.?base:seed<.55?cinnabar:leaf,.45);
      sash=seed<.54?cinnabar:vec3(.43,.202,.052);
    } else if (era==2.) {
      skirt=mix(lining,contrast,.51); coatColor=mix(base,lining,.38);
      edge=contrast*.64; sash=contrast;
    } else if (era==3.) {
      waist=1.19; skirt=seed<.3?cinnabar:seed<.6?vec3(.036,.226,.18):vec3(.455,.138,.052);
      edge=seed<.6?vec3(.238,.055,.043):leaf; sash=seed<.48?gold:vec3(.103,.042,.11);
      lining=vec3(.865,.625,.361);
    } else if (era==4.) {
      skirt=mix(vec3(.26,.34,.33),lining,.37);
      if (seed>.53) skirt=vec3(.112,.175,.213);
      edge=mix(leaf,base,.40)*.80; sash=seed<.48?leaf:vec3(.288,.069,.06);
      coatColor=mix(base,vec3(.18,.269,.241),.32);
    } else if (era==5.) {
      skirt=base*.88; edge=seed<.5?vec3(.043,.077,.12):vec3(.155,.061,.034);
      sash=vec3(.285,.129,.051);
    } else if (era==6.) {
      waist=.96; skirt=seed<.43?vec3(.275,.026,.032):seed<.75?vec3(.035,.082,.147):leaf*.74;
      edge=mix(contrast,dark,.62); sash=vec3(.17,.066,.034);
    } else {
      // 清代保留袄裙分色及旗装原有的滚边，另给绦边和团纹分疏密。
      edge=seed<.5?vec3(.027,.051,.108):vec3(.092,.033,.066);
      sash=seed<.6?edge:gold;
      if (model==2.) { lining=vec3(.82,.69,.47); contrast=seed<.52?leaf:cinnabar; }
    }
    float part=floor(uv.x);
    if (part>=2.) {
      vec2 st=vec2((fract(uv.x)-.05)/.90,uv.y);
      float span=min(st.x,1.-st.x), ends=min(st.y,1.-st.y);
      vec3 outDye=part==2.?coatColor:part==3.?skirt:part==4.?sash:part==5.?lining:
                  part==6.?gold:part==7.?edge:mix(lining,contrast,.52);
      bool cloud=(era==5. && model==2. && part==8.) || (era==7. && model==2. && part==5.);
      bool banded=part==7. && (model==0. || (era==1. && model==1.) ||
                   (era==5. && model==2.) || era==7.);
      if (banded || cloud || part==4.) span=.5;
      float shadow=1.-.21*(1.-smoothstep(.0,.12,span));
      float rim=0., thread=0.;
      if (part==4. || banded) {
        rim=1.-smoothstep(.06,.115,ends);
        if (nearThread>.0) thread=braid(angle*3.6,(st.y-.5)*1.16,pixel*17.)*.54;
      } else if (part==6.) {
        outDye*=.76+.55*sin(st.y*3.14159);
      } else if (part==3.) {
        // 前后裙门留平面，两侧褶裥仍在。裙襕与底裙在同一高度接续。
        float k=abs(y-.184);
        rim=1.-smoothstep(.050,.055+pixel,k);
        thread=1.-smoothstep(.002,.0035+pixel,abs(k-.06));
        if (nearThread>.0) thread+=petal(vec2(st.x*3.,(y-.184)*10.+.5),pixel*11.)*rim;
      } else {
        float width=cloud?.094:part==8.?.075:.045;
        rim=1.-smoothstep(width,width+.012,min(span,st.y));
        thread=1.-smoothstep(.004,.01+pixel,abs(span-width-.017));
        if (cloud) {
          float line=abs(st.y-.145);
          thread=1.-smoothstep(.009,.024+pixel,line);
          thread+=petal(vec2(angle*3.18+.5,st.y*2.15-.32),pixel*9.);
          outDye=mix(edge,contrast,.47);
        }
        if (nearThread>.0 && (era==5. || era==6. || era>=7. || (era==3. && part!=8.))) {
          float flower=petal(vec2(angle*2.8,y*8.),pixel*10.);
          outDye+=gold*flower*.12*nearThread;
        }
      }
      vec3 piping=(part==7. || part==4.)?lining*.69:edge;
      vec3 layer=mix(outDye,piping,rim*.88);
      layer+=gold*min(1.,thread)*nearThread*(era==4.?.21:.52);
      if (part==3.) layer*=.96+.04*cos(st.x*12.57);
      return layer*shadow*(.92+.065*cos(21.*angle+y*2.2));
    }
    if (cloth<.01) return c;
    float x=abs(p.x), lum=dot(c,vec3(.25,.58,.17));
    float skirtPart=1.-smoothstep(waist-.007,waist+.005,y);
    // 下垂袖角、披帛外侧不跟裙片换色。
    skirtPart*=1.-smoothstep(.138,.183,x*smoothstep(.47,.85,y));
    vec3 worn=c;
    if (era<7.) {
      float shade=clamp(lum/max(.048,mix(.40,d,mainDye)),.32,1.24);
      worn=mix(c,skirt*shade,skirtPart*.89);
      if (era==2. || era==4.) worn=mix(worn,lining*shade,(1.-skirtPart)*mainDye*(era==2.?.29:.15));
      if (era==3. && model==0. && x>.218 && y<1.17) worn=lining*shade;
      float height=era==1.?.116:era==6.?.184:era==5.?.137:.094;
      float wide=era==1.?.042:era==6.?.052:era==5.?.033:.013;
      float k=abs(y-height);
      float band=1.-smoothstep(wide,wide+pixel,k);
      if (era==3. || (era==2. && model!=1.)) {
        float sectors=era==3.?14.:22.;
        float stripe=smoothstep(-.14,.14,cos(angle*sectors));
        vec3 alt=era==3.?mix(lining,skirt,.24):mix(lining,skirt,.57);
        worn=mix(worn,alt*shade,stripe*skirtPart*(model==0.?.18:model==1.?.50:.81));
      }
      worn=mix(worn,edge*(shade+.1),band*.8);
      if (nearThread>.0) {
        float line=1.-smoothstep(.002,.002+pixel,abs(k-wide-.008));
        float motif=0.;
        if (era==1.) motif=braid(angle*3.7,(y-height)*11.,pixel*16.);
        if (era==6.) motif=petal(vec2(angle*2.6,(y-height)*10.+.5),pixel*11.)*band;
        if (era==5. || (era==3. && model==0.) || (era==4. && seed>.65)) {
          vec2 cell=vec2(angle*(era==5.?2.:3.),y*7.);
          cell.x+=.5*mod(floor(cell.y),2.);
          float flower=petal(cell,pixel*9.);
          worn+=flower*nearThread*(era==4.?lining*.038:gold*.105);
        }
        worn+=gold*(line*.33+motif*.53)*nearThread;
      }
    } else {
      float hem=era==7.?.132:.106;
      float band=1.-smoothstep(.014,.014+pixel,abs(y-hem));
      float trim=1.-smoothstep(.003,.003+pixel,abs(abs(y-hem)-.024));
      worn=mix(worn,edge,band*.76);
      if (nearThread>.0) {
        float wanted=era==7.?smoothstep(.70,.73,y):1.;
        vec2 tile=vec2(angle*2.26,y*6.7);
        tile.x+=.5*mod(floor(tile.y),2.);
        float bloom=petal(tile,pixel*8.);
        float ring=1.-smoothstep(.018,.028+pixel*6.,abs(length(fract(tile)-.5)-.367));
        float motif=seed<.32?0.:seed<.63?bloom*.38:ring*.48+bloom;
        worn+=nearThread*(trim*gold*.39+motif*lining*.153*mainDye*wanted);
      }
    }
    return mix(c,worn,cloth);
  }

  vec3 marketCloth(vec3 c, vec3 p, float cloth, float mainDye) {
    float cut=floor(vTownCloth.x), style=fract(vTownCloth.x), age=vTownCloth.y;
    // 保留甲胄、袈裟和礼服的等级色。只在常服上做分片配色。
    float edge = max(fwidth(p.y),.0009);
    float aa = max(edge, fwidth(p.x));
    if (cut==8. || cut==5. || cut==6. || cut==7.) return c;
    // 劳作衣着在膝、袖口、下摆略微褪色，礼服和甲胄保留原本的配色。
    float hard = cut==2. || cut==4. ? .9 : (.16+.42*style);
    float hem = 1.-smoothstep(.09,.43,p.y);
    float sun = smoothstep(1.14,1.42,p.y);
    float wear = hard*(hem*.25 + sun*.11 + .11*(1.-smoothstep(0.,.16,abs(p.y-.49))));
    vec3 worn = mix(c, vec3(.10,.071,.045)+c*.81, wear);
    worn *= 1.-.20*hem*hard;
    float waist = cut==1. ? .992 : 1.018;
    float dy = p.y-waist;
    float across = 1.-smoothstep(.132,.18,abs(p.x));
    vec3 border = style<.3 ? vec3(.12,.22,.27) : style<.58 ? vec3(.41,.17,.13) :
                  style<.81 ? vec3(.25,.32,.23) : vec3(.39,.28,.17);
    if (cut==1. || cut==0. || cut==3. || cut==9.) {
      // 保留原有襟领、腰带、绣花的明暗，只给下裳加一层独立的染色。
      float body = (1.-smoothstep(-.024,.004,dy))*(1.-smoothstep(.157,.21,abs(p.x)*smoothstep(.59,.91,p.y)));
      // 腰以下的裙片随布褶弯曲，保留烘焙明暗，襟边和主布分染。
      float skirt = body*(1.-smoothstep(.82,.97,p.y));
      float lum = dot(worn,vec3(.26,.60,.14));
      vec3 second = style<.18 ? vec3(.37,.70,.81) : style<.36 ? vec3(1.25,.91,.55) :
                    style<.56 ? vec3(.38,.65,.52) : style<.76 ? vec3(1.16,.51,.37) : vec3(.64,.48,.76);
      float contrast = (cut==1. || cut==9.) ? .84 : .47;
      worn = mix(worn,lum*second,skirt*contrast*(1.-.62*mainDye));
      // 一部分常服做间色条裙；另外两款保留素面，只绣裙襕。
      float nearDetail = 1.-smoothstep(.004,.014,aa);
      if (nearDetail>.0 && cut==1. && style>.69) {
        float phi = atan(p.x,p.z+.0001)*9.;
        float stripe = smoothstep(-.15,.15,cos(phi));
        worn *= 1.-.32*stripe*skirt*nearDetail;
        worn += vec3(.10,.077,.042)*(1.-smoothstep(.0,.23,abs(cos(phi))))*skirt*nearDetail;
      }
      if (style<.33 && (cut==1. || cut==3.)) {
        float panel = smoothstep(.047,.056,abs(p.x))*(1.-smoothstep(.134,.169,abs(p.x)));
        float jacket = panel*smoothstep(.72,.74,p.y)*(1.-smoothstep(1.33,1.392,p.y));
        worn *= mix(vec3(1.),vec3(.60,.66,.65),jacket*mainDye);
      }
      float band = abs(p.y-(.071+.037*style));
      float line = 1.-smoothstep(.008,.008+edge,band);
      float piping = 1.-smoothstep(.0015,.0015+edge,abs(band-.014));
      float textile = (1.-smoothstep(.005,.024,edge))*step(.19,style);
      worn *= mix(vec3(1.),vec3(.35)+border*1.1,textile*line);
      worn += vec3(.09,.059,.024)*textile*piping;
      if (nearDetail>.0 && style>.38) {
        float height = cut==1. ? .17 : .245;
        float y = p.y-height;
        float x = abs(fract(atan(p.x,p.z+.0001)*4.46+.5)-.5);
        float lozenge = abs(x + abs(y)*12. - .41);
        float brocade = 1.-smoothstep(.040,.062+aa*10.,lozenge);
        float rim = 1.-smoothstep(.002,.002+edge,abs(abs(y)-.038));
        float visible = skirt*nearDetail;
        worn *= 1.-.34*(1.-smoothstep(.034,.037+edge,abs(y)))*visible;
        worn += vec3(.135,.091,.04)*(rim+brocade)*visible;
      }
      // 束带和两道窄滚边，朝服、里衣、手和皮带不另行着色。
      float sash = (1.-smoothstep(.023,.023+edge,abs(dy)))*across;
      if (cut==3. || (cut==1. && style>.54)) {
        worn = mix(worn,border*(.43+dot(c,vec3(.5))),.86*sash);
        worn += vec3(.096,.071,.038)*sash*smoothstep(.016,.021,abs(dy));
      }
    }
    return mix(c,worn,cloth);
  }
`;

// 远处用大色块区分身份，近处才算原有织纹与滚边。
export const TOWN_DYE = `
  {
    float mainDye = smoothstep(.34,.94,texture2D(normalMap,vNormalMapUv).b);
    if (uGown>.5) {
      #ifdef USE_COLOR
        vec3 threadDye = vColor.rgb;
      #else
        #ifdef QING_DYE
          vec3 threadDye = vDyeA;
        #else
          vec3 threadDye = vec3(.31,.29,.27);
        #endif
      #endif
      if (vMapUv.x>1.5) { clothMotif=0.; clothOn=1.; clothHigh=0.; clothGold=0.; }
      if (uGown>=110.) diffuseColor.rgb=streetCoat(diffuseColor.rgb,vThread,vMapUv,threadDye,clothOn,mainDye);
      else diffuseColor.rgb=periodCloth(diffuseColor.rgb,vThread,vMapUv,threadDye,clothOn,mainDye);
    } else {
      diffuseColor.rgb=marketCloth(diffuseColor.rgb,vThread,clothOn,mainDye);
    }
  }`;
