import asyncio,json,sys
from playwright.async_api import async_playwright
JS=r"""
(()=>{
const AREAS=['legs','chest','back','biceps','triceps','abs'];
const GROUPOK={legs:['squat','hinge'],chest:['push'],back:['pull'],biceps:['biceps'],triceps:['triceps']};
// which focus area each move counts toward
const AREA_OF={};Object.entries(PM_POOL).forEach(([loc,o])=>Object.entries(o).forEach(([a,l])=>l.forEach(m=>{(AREA_OF[m]=AREA_OF[m]||new Set()).add(a)})));
const fails=[];let n=0;
const save0=JSON.stringify(DB);
const combos=[];for(let mask=0;mask<64;mask++)combos.push(mask?AREAS.filter((a,i)=>mask&(1<<i)):['full']);
const gymsets={full:null,noCable:['cable'],noMachines:['leg-press','leg-extension','leg-curl','chest-press','lat-pulldown','cable','back-ext'],dbOnly:Object.keys(EQ_NAME).filter(x=>!['dumbbells','bench','mats'].includes(x)),empty:Object.keys(EQ_NAME)};
DB.pmos.swaps={};
for(const [gname,off] of Object.entries(gymsets)){
  const g=activeGym();const keep=JSON.stringify(g.equip);
  Object.keys(EQ_NAME).forEach(id=>g.equip[id]='likely');if(off)off.forEach(id=>g.equip[id]='no');
  for(const loc of ['gym','home'])for(const focus of combos)for(const stage of ['gentle','foundation','build'])for(const len of [15,20,30,45,60]){
    if(loc==='home'&&gname!=='full')continue;
    DB.pmos.loc=loc;DB.pmos.focus=focus;DB.pmos.stage=stage;DB.pmos.len=len;
    for(const key of ['a','b','cardio','core','walk']){
      n++;let w;
      try{w=pmWorkout(key);}catch(e){fails.push([gname,loc,focus.join('+'),stage,len,key,'THROW '+e.message]);continue;}
      const tag=[gname,loc,focus.join('+'),stage,len,key];
      if(!w.exercises.length)fails.push([...tag,'empty']);
      if(new Set(w.keys).size!==w.keys.length)fails.push([...tag,'duplicate: '+w.exercises.join(', ')]);
      w.keys.forEach(k=>{if(!Figures.get(k))fails.push([...tag,'unknown move '+k]);});
      if(!(w.min>0)||w.min>len+5&&key!=='walk')fails.push([...tag,'bad minutes '+w.min]);
      if(loc==='gym'&&gname!=='empty')w.keys.forEach(k=>{if(!canDo(k))fails.push([...tag,'needs missing equipment: '+k]);});
      if((key==='a'||key==='b')&&focus[0]!=='full'){
        w.keys.forEach(k=>{const ar=AREA_OF[k];if(!ar||!focus.some(f=>ar.has(f)))fails.push([...tag,'OFF-FOCUS move '+Figures.get(k).name+' in '+w.name]);});
        focus.forEach(f=>{if(!w.keys.some(k=>AREA_OF[k]&&AREA_OF[k].has(f)))fails.push([...tag,'area '+f+' missing']);});
        if(w.keys.length<2)fails.push([...tag,'too few moves '+w.keys.length]);
      }
    }
  }
  g.equip=JSON.parse(keep);
}
// A vs B should differ for focus days
DB.pmos.loc='gym';DB.pmos.stage='foundation';DB.pmos.len=30;
const same=[];combos.forEach(f=>{DB.pmos.focus=f;const a=pmWorkout('a').keys.join(),b=pmWorkout('b').keys.join();if(a===b)same.push(f.join('+'));});
const samples={};[['abs'],['biceps','abs'],['biceps'],['chest','biceps'],['biceps','triceps'],['legs'],['back','biceps'],['chest','back','biceps','triceps'],['legs','chest','back','biceps','triceps']].forEach(f=>{DB.pmos.focus=f;samples[f.join('+')]={A:pmWorkout('a').exercises,B:pmWorkout('b').exercises};});
DB.pmos.loc='home';[['biceps'],['chest','biceps'],['legs']].forEach(f=>{DB.pmos.focus=f;samples['HOME '+f.join('+')]={A:pmWorkout('a').exercises,B:pmWorkout('b').exercises};});
Object.assign(DB,JSON.parse(save0));
const byType={};fails.forEach(f=>{const t=f[f.length-1].split(':')[0].split(' ').slice(0,2).join(' ');byType[t]=(byType[t]||0)+1;});
return {checked:n,fails:fails.length,byType,firstFails:fails.filter((f,i,a)=>a.findIndex(x=>x[6]===f[6])===i).slice(0,14),sameAB:same,samples};
})()
"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        pg=await b.new_page()
        errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto('http://localhost:8765/index.html'); await pg.wait_for_timeout(500)
        r=await pg.evaluate(JS)
        print(json.dumps(r,indent=1)); print('page errors:',errs)
        await b.close()
asyncio.run(main())
