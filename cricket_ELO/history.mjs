const colors=['#007363','#b04028','#3556b4','#9050a3','#b07008','#087f9b','#be3578','#547718','#825445','#454073','#334956','#987600','#535759'];
const stamp=s=>Date.parse(s.length===7?s+'-01':s);
const format=d=>new Date(d).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});

export function chart(svg,legend,label) {
  let paths=[],range=5,hidden=new Set(),end;
  function draw() {
    const W=svg.clientWidth,H=svg.clientHeight;
    if (!W||!paths.length) return;
    const since=new Date(end);
    since.setUTCFullYear(since.getUTCFullYear()-range);
    const start=range?+since:Math.min(...paths.map(t=>t.points[0][0]));
    const x=d=>44+(W-59)*(d-start)/(end-start);
    const values=[];
    for (const t of paths) {
      const prior=t.points.filter(([d])=>d<start).at(-1);
      const slice=t.points.filter(([d])=>d>=start);
      if (prior && (slice.length || t.name!=='ICC World XI')) slice.unshift([start,prior[1]]);
      t.slice=slice;
      if (!hidden.has(t.name)) values.push(...slice.map(v=>v[1]));
    }
    const bottom=Math.floor(Math.min(...values,1500)/50)*50-25;
    const top=Math.ceil(Math.max(...values,1500)/50)*50+25;
    const step=Math.max(25,Math.ceil((top-bottom)/175)*25);
    const y=v=>H-32-(H-48)*(v-bottom)/(top-bottom);
    let html='';
    for(let v=Math.ceil(bottom/step)*step;v<=top;v+=step) {
      html+='<path stroke="#dce4dd" d="M41 '+y(v)+'H'+(W-12)+'"/><text x="0" y="'+(y(v)+4)+'">'+v+'</text>';
    }
    const ticks=Math.max(2,Math.min(range===5?5:10,Math.floor(W/90)));
    for(let i=0;i<=ticks;i++) {
      const d=start+(end-start)*i/ticks;
      const text=new Date(d).toLocaleDateString('en-GB',range===1?{month:'short',year:'2-digit',timeZone:'UTC'}:{year:'numeric',timeZone:'UTC'});
      html+='<text x="'+(x(d)-4)+'" text-anchor="'+(i===ticks?'end':'middle')+'" y="'+(H-7)+'">'+text+'</text>';
    }
    for (const t of paths) {
      if (hidden.has(t.name)||!t.slice.length) continue;
      const [[d,v],...rest]=t.slice;
      const last=t.slice.at(-1);
      const right=t.name==='ICC World XI'?x(last[0]):x(end);
      const line='M'+x(d)+' '+y(v)+rest.map(([date,r])=>'H'+x(date)+'V'+y(r)).join('')+'H'+right;
      html+='<g stroke="'+t.color+'" fill="none" stroke-width="2" stroke-linejoin="round"><path d="'+line+'"/><circle cx="'+right+'" cy="'+y(last[1])+'" r="3" fill="'+t.color+'"/></g>';
    }
    svg.innerHTML=html+'<path id="marker" stroke="#64786d" stroke-dasharray="3 4"/>';
    const buttons=[...legend.children];
    function inspect(d) {
      svg.lastElementChild.setAttribute('d','M'+x(d)+' 10V'+(H-28));
      label.textContent=format(d);
      paths.forEach((t,i)=>{
        const point=t.slice.findLast(p=>p[0]<=d);
        buttons[i].lastChild.textContent=point?Math.round(point[1]):'—';
      });
    }
    svg.onpointermove=e=>inspect(start+(end-start)*Math.min(1,Math.max(0,(e.clientX-svg.getBoundingClientRect().left-44)/(W-59))));
    svg.onpointerleave=()=>inspect(end);
    inspect(end);
    document.querySelectorAll('[data-years]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.years===range));
  }
  new ResizeObserver(draw).observe(svg);
  document.querySelectorAll('[data-years]').forEach(b=>b.onclick=()=>{range=+b.dataset.years;draw()});
  return (run,rows,reset)=>{
    if(reset){range=5;hidden.clear();}
    paths=[...run.teams.values()].sort((a,b)=>b.rating-a.rating).map((t,i)=>{
      const first=rows.find(r=>r.a===t.name||r.b===t.name);
      const points=[[stamp(first.date),t.path[0]],...t.timeline.map(([date,r])=>[stamp(date),r])];
      return {name:t.name,color:colors[[...run.teams.keys()].indexOf(t.name)%colors.length],points};
    });
    end=Math.max(...paths.map(t=>t.points.at(-1)[0]),...rows.map(r=>stamp(r.end)));
    legend.replaceChildren(...paths.map(t=>{
      const b=document.createElement('button');
      b.style.setProperty('--team',t.color);
      b.append(t.name,document.createElement('strong'));
      b.setAttribute('aria-pressed',!hidden.has(t.name));
      b.onclick=()=>{
        if (hidden.has(t.name)) hidden.delete(t.name);
        else if (hidden.size<paths.length-1) hidden.add(t.name);
        b.setAttribute('aria-pressed',!hidden.has(t.name));
        draw();
      };
      return b;
    }));
    draw();
  };
}
