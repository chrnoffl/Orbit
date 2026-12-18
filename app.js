'use strict';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const KEY='orbit-data-v2',DAYS=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const COLORS=['#7955ed','#3fb68b','#e0a43a','#5b9ee0','#ef6b7b','#c78ae0','#4cc3c9','#d9805a'];
const attendanceTarget=()=>state.semester?.target===75?75:85;
const warningTarget=()=>attendanceTarget()-10;
const iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const today=()=>iso(new Date());
const plus=(s,n)=>{const d=new Date(s+'T12:00:00');d.setDate(d.getDate()+n);return iso(d)};
const at=s=>new Date(s+'T12:00:00');
const dateLabel=s=>at(s).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'});
const timeLabel=t=>t?new Date('2000-01-01T'+t).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'}):'';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>crypto.randomUUID();
const emptySemesterData=()=>({subjects:[],classes:[],attendance:{},assignments:[],semester:{start:'',end:'',holidays:[],target:85,saturdayOverrides:{}},history:{}});
const defaultSemester=()=>({id:uid(),name:'Semester 1',...emptySemesterData()});
const blank=()=>({v:3,studentName:'',activeSemesterId:'',semesters:[],...emptySemesterData()});
function cleanSemester(d){const b=emptySemesterData();if(!d||typeof d!=='object')return b;
 const arr=x=>Array.isArray(x)?x.filter(o=>o&&typeof o==='object'&&/^[\w-]{1,64}$/.test(o.id)):[];
 b.subjects=arr(d.subjects);b.classes=arr(d.classes);b.assignments=arr(d.assignments);
 const sm=d.semester||{},dv=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x);
 b.semester={start:dv(sm.start)?sm.start:'',end:dv(sm.end)?sm.end:'',holidays:(Array.isArray(sm.holidays)?sm.holidays:[]).filter(dv),target:Number(sm.target)===75?75:85,saturdayOverrides:Object.fromEntries(Object.entries(sm.saturdayOverrides&&typeof sm.saturdayOverrides==='object'&&!Array.isArray(sm.saturdayOverrides)?sm.saturdayOverrides:{}).filter(([date,day])=>dv(date)&&at(date).getDay()===6&&([1,2,3,4,5,6,'off'].includes(day))))};
 if(d.history&&typeof d.history==='object')for(const [k,v]of Object.entries(d.history))if(/^\d{4}-\d{2}-\d{2}_[\w-]+_h\d+$/.test(k)&&v&&typeof v.subjectId==='string')b.history[k]={subjectId:v.subjectId};
 if(d.attendance&&typeof d.attendance==='object')for(const[k,v]of Object.entries(d.attendance))if(['present','absent','od','cancelled'].includes(v))b.attendance[k]=v;
 return b;
}
function clean(d){const b=blank();if(!d||typeof d!=='object'){const s=defaultSemester();b.semesters=[s];b.activeSemesterId=s.id;return {...b,...cleanSemester(s)}}
 b.studentName=String(d.studentName||'').slice(0,60);
 if(Array.isArray(d.semesters)&&d.semesters.length){b.semesters=d.semesters.filter(s=>s&&/^[\w-]{1,64}$/.test(s.id)).slice(0,60).map(s=>({id:s.id,name:String(s.name||'Untitled semester').slice(0,60),...cleanSemester(s)}));}
 // Upgrade the old single-semester schema without dropping any data.
 if(!b.semesters.length){const s={id:uid(),name:'Semester 1',...cleanSemester(d)};b.semesters=[s];}
 b.activeSemesterId=b.semesters.some(s=>s.id===d.activeSemesterId)?d.activeSemesterId:b.semesters[0].id;
 const active=b.semesters.find(s=>s.id===b.activeSemesterId);
 return {...b,...cleanSemester(active)};
}
let state=(()=>{try{const r=localStorage.getItem(KEY)||localStorage.getItem('orbit-student-planner-v1');if(r)return clean(JSON.parse(r))}catch{}return clean(null)})();
function persistActiveSemester(){const s=state.semesters.find(s=>s.id===state.activeSemesterId);if(s)Object.assign(s,JSON.parse(JSON.stringify({subjects:state.subjects,classes:state.classes,attendance:state.attendance,assignments:state.assignments,semester:state.semester,history:state.history})));}
function syncActiveSemester(){const s=state.semesters.find(s=>s.id===state.activeSemesterId);if(!s)return;Object.assign(state,cleanSemester(s));}
function switchSemester(id){if(id===state.activeSemesterId)return;if(!state.semesters.some(s=>s.id===id))return;
 persistActiveSemester();state.activeSemesterId=id;syncActiveSemester();lastSaturdayPrompt=null;resetSemesterDateControls();save();toast('Switched to '+activeSemesterName());}
function activeSemesterName(){return state.semesters.find(s=>s.id===state.activeSemesterId)?.name||'Semester';}
function semesterReferenceDay(){const sm=state.semester,t=today();return sm.start&&t<sm.start?sm.start:sm.end&&t>sm.end?sm.end:t;}
function resetSemesterDateControls(){if(!$('#attDate'))return;const d=semesterReferenceDay();$('#attDate').value=d;$('#monthPick').value=d.slice(0,7);}
function save(){persistActiveSemester();try{localStorage.setItem(KEY,JSON.stringify(state));if(!window.Cloud)$('#syncText').textContent='Saved on this device'}catch{$('#syncText').textContent='Could not save: storage is full or blocked'}renderAll();if(window.Cloud)Cloud.changed()}
let tt;function toast(msg,undo){const t=$('#toast');t.innerHTML=esc(msg)+(undo?'<button data-act="undo">Undo</button>':'');t.onclick=undo?e=>{if(e.target.dataset.act==='undo'){undo();t.classList.remove('show')}}:null;t.classList.add('show');clearTimeout(tt);tt=setTimeout(()=>t.classList.remove('show'),undo?5000:2400)}
const subj=id=>state.subjects.find(s=>s.id===id),subjName=id=>subj(id)?.name||'Unknown subject';
const color=id=>COLORS[Math.max(0,state.subjects.findIndex(s=>s.id===id))%COLORS.length];
const pctClass=p=>p===null?'':p>=attendanceTarget()?'green':p>=warningTarget()?'amber':'red';
const fmt=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
function sessionsFor(date){const sm=state.semester;if(sm&&((sm.start&&date<sm.start)||(sm.end&&date>sm.end)))return[];const originalDay=at(date).getDay();if(sm?.holidays.includes(date)&&!(originalDay===6&&typeof sm.saturdayOverrides?.[date]==='number'))return[];const out=[];let day=originalDay;if(day===6){const override=sm?.saturdayOverrides?.[date];if(override==='off')return[];if(typeof override==='number')day=override;else return [];}
 state.classes.filter(c=>Number(c.day)===day).sort((a,b)=>a.start.localeCompare(b.start)).forEach(c=>{
  const[sh,sm]=c.start.split(':').map(Number),[eh,em]=c.end.split(':').map(Number),s=sh*60+sm,e=eh*60+em;
  for(let i=0,a=s;a<e;i++,a+=60)out.push({...c,date,hourIndex:i,start:fmt(a),end:fmt(Math.min(a+60,e)),key:`${date}_${c.id}_h${i}`})});return out}
const subjectOfKey=k=>{if(state.history?.[k])return state.history[k].subjectId;const r=k.slice(11),id=r.slice(0,r.lastIndexOf('_h'));return state.classes.find(c=>c.id===id)?.subjectId||null};
function freezeAttendance(){for(const k of Object.keys(state.attendance)){const sid=subjectOfKey(k);if(sid)state.history[k]={subjectId:sid}}}
const isFuture=k=>k.slice(0,10)>today() || (k.slice(0,10)===today()&&sessionsFor(today()).some(s=>s.key===k&&s.start>new Date().toTimeString().slice(0,5)));
const hasLocalData=()=>!!(state.studentName||state.semesters.some(s=>s.subjects.length||s.classes.length||Object.keys(s.attendance).length||s.assignments.length)||state.subjects.length||state.classes.length||Object.keys(state.attendance).length||state.assignments.length);
function totals(subjectId=null,month=null){let c=0,a=0;
 for(const[k,v]of Object.entries(state.attendance)){const s=subjectOfKey(k);if(!s||(subjectId&&s!==subjectId)||(month&&k.slice(0,7)!==month))continue;if(v==='present'){c++;a++}else if(v==='absent')c++}
 return{conducted:c,attended:a,pct:c?a/c*100:null}}
const dueDays=t=>Math.round((new Date(t.due+'T00:00:00')-new Date(today()+'T00:00:00'))/864e5);
const tstatus=t=>t.status==='submitted'?'submitted':dueDays(t)<0?'overdue':'pending';
const dueTag=t=>{const s=tstatus(t),d=dueDays(t);return s==='submitted'?['Submitted','green']:s==='overdue'?[`${-d}d overdue`,'red']:d===0?['Due today','amber']:d===1?['Tomorrow',d<=2?'amber':'']:[`${d} days`,d<=2?'amber':'']};
function greeting(){const h=new Date().getHours(),g=h>=5&&h<12?'Good morning':h<17&&h>=12?'Good afternoon':h>=17&&h<22?'Good evening':'Late night';return g+(state.studentName?', '+state.studentName:'')+'.'}
const TITLES={attendance:'Attendance',assignments:'Assignments',timetable:'Timetable',settings:'Settings'};
let view='dashboard';
function header(){const sw=$('#activeSemester');if(sw){if(sw.options.length!==state.semesters.length||sw.value!==state.activeSemesterId||[...sw.options].some((o,i)=>o.text!==state.semesters[i]?.name)){sw.innerHTML=state.semesters.map(s=>`<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('');sw.value=state.activeSemesterId}}$('#todayLabel').textContent=new Date().toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'});$('#pageTitle').textContent=view==='dashboard'?greeting():TITLES[view];document.title=(view==='dashboard'?'Orbit':TITLES[view]+' · Orbit')}
function show(v){if(!$('#view-'+v))v='dashboard';view=v;$$('.view').forEach(x=>x.classList.toggle('on',x.id==='view-'+v));
 $$('[data-act=nav]').forEach(b=>b.dataset.v===v?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));header();renderAll();window.scrollTo(0,0)}
const marks=(key,st)=>`<div class="marks" role="group" aria-label="Mark attendance">${[['present','P','Present'],['absent','A','Absent'],['od','OD','On duty'],['cancelled','Off','Class cancelled']].map(([v,l,n])=>`<button class="${v}" data-act="mark" data-key="${esc(key)}" data-status="${v}" aria-pressed="${st===v}" aria-label="${n}" ${isFuture(key)?'disabled title="This class has not started"':''}>${l}</button>`).join('')}</div>`;
const empty=m=>`<div class="empty">${m}</div>`;
function renderDashboard(){onboard();renderWeekRibbon();const m=semesterReferenceDay().slice(0,7),t=totals(null,m),ts=sessionsFor(semesterReferenceDay()),open=state.assignments.filter(a=>tstatus(a)==='pending'),over=state.assignments.filter(a=>tstatus(a)==='overdue').length,wk=open.filter(a=>dueDays(a)<=7).length;
 $('#stats').innerHTML=`<div class="stat ${t.pct!==null&&t.pct<warningTarget()?'red':t.pct!==null&&t.pct<attendanceTarget()?'amber':''}"><span class="muted">Attendance this month</span><b class="${pctClass(t.pct)}">${t.pct===null?'—':t.pct.toFixed(1)+'%'}</b><span class="muted">${t.conducted?`${t.attended}/${t.conducted} hours · target ${attendanceTarget()}%`:'Nothing recorded yet'}</span></div>
 <div class="stat"><span class="muted">Marked selected day</span><b>${ts.filter(s=>state.attendance[s.key]).length}/${ts.length}</b><span class="muted">class hours</span></div>
 <div class="stat ${over?'red':''}"><span class="muted">Pending assignments</span><b>${open.length+over}</b><span class="muted">${over} overdue</span></div>
 <div class="stat"><span class="muted">Due in 7 days</span><b>${wk}</b><span class="muted">still to submit</span></div>`;
 $('#todayList').innerHTML=ts.length?ts.map(s=>`<div class="row att"><span class="bar" style="background:${color(s.subjectId)}"></span><div class="main-i"><strong>${esc(subjName(s.subjectId))}</strong><span class="sub">${timeLabel(s.start)}–${timeLabel(s.end)}${s.room?' · '+esc(s.room):''}</span></div>${marks(s.key,state.attendance[s.key])}</div>`).join(''):empty('No classes today. <br><button class="btn" data-act="nav" data-v="timetable" style="margin-top:10px">Set up your timetable</button>');
 const tasks=state.assignments.filter(a=>tstatus(a)!=='submitted').sort((a,b)=>a.due.localeCompare(b.due)).slice(0,5);
 $('#deadlineList').innerHTML=tasks.length?tasks.map(taskRow).join(''):empty('No pending deadlines.');
 $('#subjectOverview').innerHTML=state.subjects.length?state.subjects.map(s=>{const x=totals(s.id,m);return`<div><div class="sline"><strong>${esc(s.name)}</strong><span class="${pctClass(x.pct)}">${x.pct===null?'—':x.pct.toFixed(1)+'%'}</span></div><div class="progress"><span style="width:${x.pct||0}%;background:${color(s.id)}"></span></div></div>`}).join(''):empty('Add subjects in Settings to start tracking.');
 const up=[];for(let i=1;i<=6;i++)up.push(...sessionsFor(plus(semesterReferenceDay(),i)));
 $('#upcomingList').innerHTML=up.length?up.slice(0,4).map(s=>`<div class="row"><span class="bar" style="background:${color(s.subjectId)}"></span><div class="main-i"><strong>${esc(subjName(s.subjectId))}</strong><span class="sub">${at(s.date).toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'})} · ${timeLabel(s.start)}</span></div></div>`).join(''):empty('Add recurring classes to see your week.')}

function renderWeekRibbon(){
 const host=$('#weekRibbon');if(!host)return;
 host.innerHTML=Array.from({length:7},(_,i)=>{
  const day=plus(today(),i),sessions=sessionsFor(day),marked=sessions.filter(c=>state.attendance[c.key]).length;
  const pending=state.assignments.filter(t=>t.due===day&&t.status!=='submitted').length;
  const label=i===0?'Today':at(day).toLocaleDateString(undefined,{weekday:'short'});
  return `<button class="week-tile ${i===0?'current':''}" data-act="week-day" data-date="${day}" title="See attendance on ${dateLabel(day)}"><span class="day-name">${label}</span><span class="day-number">${at(day).getDate()}</span><span class="day-detail">${sessions.length?`${sessions.length} ${sessions.length===1?'hour':'hours'}`:(at(day).getDay()===6&&!Object.hasOwn(state.semester.saturdayOverrides||{},day)?'Choose day':'No classes')}</span><span class="week-dots">${sessions.length?'<i></i>':''}${pending?'<i style="background:var(--amber)"></i>':''}${marked?'<i style="background:var(--green)"></i>':''}</span></button>`;
 }).join('');
}

function taskRow(t){const[l,c]=dueTag(t),p=t.priority==='High'?'var(--red)':t.priority==='Low'?'#5b9ee0':'var(--amber)';
 return`<div class="row"><span class="bar" style="background:${p}"></span><div class="main-i"><strong>${esc(t.title)}</strong><span class="sub">${esc(subjName(t.subjectId))} · ${dateLabel(t.due)}${t.priority?' · '+esc(t.priority)+' priority':''}${t.link&&/^https?:\/\//i.test(t.link)?` · <a href="${esc(t.link)}" target="_blank" rel="noopener">Link</a>`:''}</span>${(t.subtasks||[]).length?`<div class="subs">${t.subtasks.map((x,i)=>`<label><input type="checkbox" data-act="sub" data-id="${esc(t.id)}" data-i="${i}"${x.done?' checked':''}> ${esc(x.t)}</label>`).join('')}</div>`:''}</div><span class="tag ${c}">${l}</span>${t.status!=='submitted'?`<button class="btn" data-act="submit-task" data-id="${esc(t.id)}">Submit</button>`:''}<button class="btn" data-act="edit-task" data-id="${esc(t.id)}">Edit</button><button class="btn danger" data-act="del-task" data-id="${esc(t.id)}" aria-label="Delete assignment ${esc(t.title)}">×</button></div>`}
let lastSaturdayPrompt=null;
function openSaturdayDialog(date){
 if(at(date).getDay()!==6)return;
 const dialog=$('#satDialog');if(dialog.open)return;
 $('#satDateLabel').textContent=at(date).toLocaleDateString(undefined,{weekday:'long',day:'numeric',month:'long',year:'numeric'});
 const current=state.semester.saturdayOverrides?.[date];
 const select=$('#satWeekday');select.value=current===undefined?'':String(current);
 $('#satDialogHelp').textContent='Choose the timetable the college is following on this specific Saturday. Regular weekly classes will not be changed.';
 dialog.dataset.date=date;
 dialog.showModal();
}
function saveSaturdayOverride(){
 const dialog=$('#satDialog'),date=dialog.dataset.date,raw=$('#satWeekday').value;
 if(!date||at(date).getDay()!==6)return;
 if(raw==='')return toast('Choose a weekday or No classes');
 const value=raw==='off'?'off':Number(raw);
 if(!(['off',1,2,3,4,5,6].includes(value)))return;
 const before=state.semester.saturdayOverrides?.[date];
 if(before!==value){
  const existing=Object.keys(state.attendance).filter(k=>k.startsWith(date+'_'));
  if(existing.length&&!confirm(`Changing the timetable will clear ${existing.length} attendance mark(s) recorded for ${date}. Export a backup first if needed. Continue?`))return;
  for(const k of existing){delete state.attendance[k];delete state.history[k];}
 }
 state.semester.saturdayOverrides??={};state.semester.saturdayOverrides[date]=value;
 dialog.close();save();toast(value==='off'?'Saturday marked as no classes':`Saturday now follows ${DAYS[value]}'s timetable`);
}
function renderAttendance(){const date=$('#attDate').value||today();$('#attDate').value=date;const saturday=at(date).getDay()===6;const configured=Object.hasOwn(state.semester.saturdayOverrides||{},date);const satNote=$('#saturdaySchedule');if(satNote){satNote.hidden=!saturday;if(saturday){const d=state.semester.saturdayOverrides[date];satNote.innerHTML=`<div><strong>${configured?(d==='off'?'No classes scheduled':`${DAYS[d]} timetable on Saturday`):'Which timetable applies this Saturday?'}</strong><p>${configured?'This selection applies only to '+esc(date)+'. Your normal weekly timetable is unchanged.':'Choose Monday–Friday to generate the corresponding class hours for this Saturday.'}</p></div><button type="button" class="btn primary" data-act="sat-config">${configured?'Change timetable':'Choose timetable'}</button>`;}}const sub=$('#attSubject').value,ss=sessionsFor(date).filter(s=>!sub||s.subjectId===sub);
 const liveKeys=new Set(ss.map(s=>s.key));
 const archived=Object.keys(state.attendance).filter(k=>k.slice(0,10)===date&&!liveKeys.has(k)&&subjectOfKey(k)&&(!sub||subjectOfKey(k)===sub)).sort();
 const liveHTML=ss.map(s=>`<div class="row att"><span class="bar" style="background:${color(s.subjectId)}"></span><div class="main-i"><strong>${esc(subjName(s.subjectId))}</strong><span class="sub">Hour ${s.hourIndex+1} · ${timeLabel(s.start)}–${timeLabel(s.end)}${s.room?' · '+esc(s.room):''}</span></div>${marks(s.key,state.attendance[s.key])}</div>`).join('');
 const oldHTML=archived.map(k=>`<div class="row att"><span class="bar" style="background:${color(subjectOfKey(k))}"></span><div class="main-i"><strong>${esc(subjName(subjectOfKey(k)))}</strong><span class="sub">Saved attendance · previous timetable · hour ${Number(k.match(/_h(\d+)$/)?.[1]||0)+1}</span></div>${marks(k,state.attendance[k])}</div>`).join('');
 $('#attList').innerHTML=liveHTML+oldHTML||empty(saturday&&!configured?'Choose a weekday timetable above to display Saturday classes.':'No classes on this date. Pick another date or add classes in the timetable.');if(saturday&&!configured&&!$('#tab-daily').hidden&&lastSaturdayPrompt!==date){lastSaturdayPrompt=date;openSaturdayDialog(date)}
 const mo=$('#monthPick').value||today().slice(0,7);$('#monthPick').value=mo;const all=totals(null,mo);
 const range=$('#trendRange').value||'month';
 const monthTotal=totals(null,mo),semesterTotal=totals();
 const hoursLeft=remaining(mo);
 $('#monthly').innerHTML=`<div class="monthly-summary"><div class="monthly-metric" style="flex-flow:row wrap;align-items:center;gap:14px"><div style="display:flex;flex-direction:column;gap:6px;flex:1.25 1 148px;min-width:0"><span class="muted">${at(mo+'-01').toLocaleDateString(undefined,{month:'long',year:'numeric'})} attendance</span><strong class="${pctClass(monthTotal.pct)}">${monthTotal.pct===null?'—':monthTotal.pct.toFixed(1)+'%'}</strong><span class="muted">${monthTotal.attended}/${monthTotal.conducted} hours recorded</span></div>${leavePanel(mo,monthTotal)}</div><div class="monthly-metric"><span class="muted">Semester attendance</span><strong class="${pctClass(semesterTotal.pct)}">${semesterTotal.pct===null?'—':semesterTotal.pct.toFixed(1)+'%'}</strong><span class="muted">${semesterTotal.attended}/${semesterTotal.conducted} hours recorded</span></div><div class="monthly-metric"><span class="muted">Your target</span><strong>${attendanceTarget()}%</strong><span class="muted">Change in Settings</span></div></div><div class="card trend-card"><div class="head"><div><span class="eyebrow">ATTENDANCE ANALYTICS</span><h2>Attendance trend</h2></div><span class="muted">${range==='month'?'Selected month':'Full semester'}</span></div>${trend($('#trendSub').value,range==='month'?mo:null)}<p class="muted trend-caption">Cumulative attendance within the selected range · Dashed line = ${attendanceTarget()}% target</p></div><div class="card subject-breakdown"><div class="head"><h2>By subject</h2><span class="muted">Monthly attendance & skip limits</span></div><div class="subject-breakdown-list">${state.subjects.length?state.subjects.map(s=>{const x=totals(s.id,mo),y=totals(s.id);
  return`<div class="subject-breakdown-item"><div class="sline"><strong>${esc(s.name)}</strong><span class="${pctClass(x.pct)}">${x.pct===null?'—':x.pct.toFixed(1)+'%'}</span></div><div class="progress"><span style="width:${x.pct||0}%;background:${color(s.id)}"></span></div><span class="muted">${x.attended}/${x.conducted} attended this month · semester ${y.pct===null?'—':y.pct.toFixed(1)+'%'}</span><p class="muted">${skipInfo(x,hoursLeft.get(s.id)||0)}</p></div>`}).join(''):empty('Add subjects in Settings first.')}</div></div>`}

function renderAssignments(){const q=$('#taskSearch').value.toLowerCase(),f=$('#taskFilter').value,sb=$('#taskSubject').value;
 const a=state.assignments.filter(t=>(!q||(t.title+' '+(t.description||'')).toLowerCase().includes(q))&&(!sb||t.subjectId===sb)&&(f==='all'||f===tstatus(t))).sort((x,y)=>x.due.localeCompare(y.due));
 $('#taskList').innerHTML=a.length?a.map(taskRow).join(''):empty('No assignments match. Add your first deadline.')}
function renderTimetable(){const order=[1,2,3,4,5,6,0];
 $('#weekGrid').innerHTML=order.map(n=>{const cs=state.classes.filter(c=>Number(c.day)===n).sort((a,b)=>a.start.localeCompare(b.start));return`<div class="day"><h3>${DAYS[n].slice(0,3)}</h3>${cs.map(c=>`<button class="chip" style="border-left-color:${color(c.subjectId)}" data-act="edit-class" data-id="${esc(c.id)}">${esc(subjName(c.subjectId))}<small>${timeLabel(c.start)}</small></button>`).join('')||'<span class="muted">Free</span>'}</div>`}).join('');
 const all=[...state.classes].sort((a,b)=>((Number(a.day)+6)%7)-((Number(b.day)+6)%7)||a.start.localeCompare(b.start));
 $('#classList').innerHTML=all.length?all.map(c=>`<div class="row"><span class="bar" style="background:${color(c.subjectId)}"></span><div class="main-i"><strong>${esc(subjName(c.subjectId))}</strong><span class="sub">${DAYS[c.day]} · ${timeLabel(c.start)}–${timeLabel(c.end)}${c.room?' · '+esc(c.room):''}</span></div><button class="btn" data-act="edit-class" data-id="${esc(c.id)}">Edit</button><button class="btn danger" data-act="del-class" data-id="${esc(c.id)}">Delete</button></div>`).join(''):empty('No classes yet. Add your weekly classes to create daily attendance sessions.')}
function renderSettings(){const sm=state.semester;$$('[data-act=set-target]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.target)===attendanceTarget())));$('#targetDescription').textContent=`Current target: ${attendanceTarget()}% · Applies only to ${activeSemesterName()}.`; $('#semName').value=activeSemesterName();$('#subjectCount').textContent=state.subjects.length?'· '+state.subjects.length:'';$('#semesterList').innerHTML=state.semesters.map(s=>`<div class="semester-entry ${s.id===state.activeSemesterId?'selected':''}"><div><strong>${esc(s.name)}</strong><span>${s.semester.start?dateLabel(s.semester.start):'Dates not set'} ${s.semester.end?'– '+dateLabel(s.semester.end):''}</span></div><div class="semester-entry-actions">${s.id===state.activeSemesterId?'<span class="active-pill">Active</span>':`<button class="btn" data-act="switch-sem" data-id="${esc(s.id)}">Open</button>`}${state.semesters.length>1?`<button class="btn danger icon-button" data-act="del-sem" data-id="${esc(s.id)}" aria-label="Delete ${esc(s.name)}" title="Delete semester">×</button>`:''}</div></div>`).join('');$('#semStart').value=sm.start;$('#semEnd').value=sm.end;$('#semHol').value=sm.holidays.join('\n');if(window.Cloud)Cloud.render();autoGrow($('#semHol'));$('#studentName').value=state.studentName;$('#subjectList').innerHTML=state.subjects.length?state.subjects.map(s=>`<div class="row"><span class="bar" style="background:${color(s.id)}"></span><div class="main-i"><strong>${esc(s.name)}</strong><span class="sub">${esc(s.code||'No code')}</span></div><button class="btn" data-act="edit-sub" data-id="${esc(s.id)}">Edit</button><button class="btn danger" data-act="del-sub" data-id="${esc(s.id)}">Delete</button></div>`).join(''):empty('No subjects yet. Add one, then build your timetable.')}
function renderAll(){const opts=(first)=>'<option value="">All subjects</option>'+state.subjects.map(s=>`<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('');
 ['#attSubject','#taskSubject','#trendSub'].forEach(s=>{const el=$(s),v=el.value;el.innerHTML=opts();el.value=v});
 ({dashboard:renderDashboard,attendance:renderAttendance,assignments:renderAssignments,timetable:renderTimetable,settings:renderSettings})[view]();header();if(window.updateOrbitPickerLabels)window.updateOrbitPickerLabels()}
const field=(n,l,type='text',v='',o=null,req=true,full=false)=>`<label${full?' class="full"':''}>${l}${type==='select'?`<select name="${n}"${req?' required':''}>${o.map(x=>`<option value="${esc(x[0])}"${String(x[0])===String(v)?' selected':''}>${esc(x[1])}</option>`).join('')}</select>`:type==='textarea'?`<textarea name="${n}" rows="3">${esc(v)}</textarea>`:`<input name="${n}" type="${type}" value="${esc(v)}"${req?' required':''}>`}</label>`;
function modal(title,desc,html,onSave){$('#mTitle').textContent=title;$('#mDesc').textContent=desc;$('#mFields').innerHTML=html;$('#modal').showModal();$$('#mFields textarea').forEach(autoGrow);
 $('#modalForm').onsubmit=e=>{e.preventDefault();if(onSave(Object.fromEntries(new FormData(e.target)))!==false){$('#modal').close();save()}}}
const needSubject=()=>{if(state.subjects.length)return false;toast('Add a subject first in Settings');show('settings');return true};
const subOpts=()=>state.subjects.map(s=>[s.id,s.name]);
function openSubject(s){modal(s?'Edit subject':'Add subject','Subjects are shared by attendance, timetable and assignments.',field('name','Subject name','text',s?.name)+field('code','Course code (optional)','text',s?.code,null,false),d=>{d.name=d.name.trim();d.code=d.code.trim();if(!d.name)return false;s?Object.assign(s,d):state.subjects.push({id:uid(),...d});toast('Subject saved')})}
function openClass(c){if(needSubject())return;modal(c?'Edit class':'Add class','Repeats every week. Attendance is tracked per hour of this block.',field('subjectId','Subject','select',c?.subjectId||state.subjects[0].id,subOpts())+field('day','Weekday','select',c?.day??1,DAYS.map((d,i)=>[i,d]))+field('start','Start time','time',c?.start||'09:00')+field('end','End time','time',c?.end||'10:00')+field('room','Room (optional)','text',c?.room,null,false),d=>{if(d.end<=d.start){toast('End time must be after start time');return false}d.day=Number(d.day);const overlap=state.classes.some(x=>x.id!==c?.id&&Number(x.day)===d.day&&x.start<d.end&&d.start<x.end);if(overlap){toast('This class overlaps another class on the same day');return false}if(c){freezeAttendance();if(c.subjectId!==d.subjectId||c.day!==d.day||c.start!==d.start||c.end!==d.end){Object.keys(state.attendance).forEach(k=>{if(k.includes('_'+c.id+'_h')&&k.slice(0,10)>=today())delete state.attendance[k]})}}c?Object.assign(c,d):state.classes.push({id:uid(),...d});toast('Class saved')})}
function openTask(t){if(needSubject())return;modal(t?'Edit assignment':'New assignment','Set the subject, due date and priority.',field('title','Title','text',t?.title,null,true,true)+field('subjectId','Subject','select',t?.subjectId||state.subjects[0].id,subOpts())+field('due','Due date','date',t?.due||today())+field('priority','Priority','select',t?.priority||'Medium',['High','Medium','Low'].map(x=>[x,x]))+field('description','Notes (optional)','textarea',t?.description,null,false,true)+field('link','Link (optional)','url',t?.link,null,false,true)+field('subtasks','Subtasks, one per line','textarea',(t?.subtasks||[]).map(x=>x.t).join('\n'),null,false,true),d=>{d.title=d.title.trim();if(!d.title)return false;if(d.link&&!/^https?:\/\//i.test(d.link)){toast('Link must start with http:// or https://');return false}const old=t?.subtasks||[];d.subtasks=d.subtasks.split('\n').map(x=>x.trim()).filter(Boolean).slice(0,30).map(x=>({t:x,done:!!old.find(o=>o.t===x&&o.done)}));t?Object.assign(t,d):state.assignments.push({id:uid(),...d,status:'pending'});toast('Assignment saved')})}
const byId=(arr,id)=>arr.find(x=>x.id===id);
function activateAttendanceTab(t){const bulk=$('#view-attendance .page-intro [data-act=markall]');if(bulk)bulk.hidden=t==='monthly';$$('[data-act=tab]').forEach(x=>{const on=x.dataset.t===t;x.classList.toggle('on',on);x.setAttribute('aria-selected',String(on))});$('#tab-daily').hidden=t!=='daily';$('#tab-monthly').hidden=t!=='monthly';}
const ACT={
 nav:b=>{location.hash=b.dataset.v;if(location.hash==='#'+b.dataset.v)show(b.dataset.v)},
 monthly:()=>{location.hash='attendance';show('attendance');activateAttendanceTab('monthly')},
 'set-target':b=>{state.semester.target=Number(b.dataset.target)===75?75:85;save();toast('Attendance target set to '+attendanceTarget()+'%')},
 'week-day':b=>{$('#attDate').value=b.dataset.date;lastSaturdayPrompt=null;location.hash='attendance';show('attendance');activateAttendanceTab('daily');renderAll()},
 'sat-config':()=>openSaturdayDialog($('#attDate').value),
 'sat-close':()=>$('#satDialog').close(),
 'sat-save':()=>saveSaturdayOverride(),
 mark:b=>{const k=b.dataset.key,v=b.dataset.status;if(isFuture(k))return toast('You cannot mark a future class');const sid=subjectOfKey(k);if(sid)state.history[k]={subjectId:sid};state.attendance[k]===v?delete state.attendance[k]:state.attendance[k]=v;save()},
 tab:b=>{activateAttendanceTab(b.dataset.t);if(b.dataset.t==='daily')renderAll()},
 markall:()=>{const d=$('#attDate').value||today(),n=sessionsFor(d).filter(s=>!isFuture(s.key)&&!state.attendance[s.key]);if(!n.length)return toast('Nothing unmarked on this date');if(confirm(`Mark ${n.length} unmarked hour(s) on ${dateLabel(d)} as present?`)){const keys=n.map(s=>s.key);keys.forEach(k=>{state.history[k]={subjectId:subjectOfKey(k)};state.attendance[k]='present'});save();toast(`Marked ${keys.length} as present`,()=>{keys.forEach(k=>delete state.attendance[k]);save()})}},
 close:()=>$('#modal').close(),
 'add-sub':()=>openSubject(),'edit-sub':b=>openSubject(byId(state.subjects,b.dataset.id)),
 'del-sub':b=>{const id=b.dataset.id;if(confirm('Delete this subject, its classes and its assignments? Attendance history for this subject will also be removed.')){const snap=JSON.stringify(state);freezeAttendance();for(const [k,v] of Object.entries(state.history)){if(v.subjectId===id){delete state.history[k];delete state.attendance[k]}}state.subjects=state.subjects.filter(s=>s.id!==id);freezeAttendance();state.classes=state.classes.filter(c=>c.subjectId!==id);state.assignments=state.assignments.filter(t=>t.subjectId!==id);save();toast('Subject deleted',()=>{state=clean(JSON.parse(snap));save()})}},
 'add-class':()=>openClass(),'edit-class':b=>openClass(byId(state.classes,b.dataset.id)),
 'del-class':b=>{if(confirm('Delete this recurring class? Historical attendance already recorded will be preserved.')){const snap=JSON.stringify(state);freezeAttendance();state.classes=state.classes.filter(c=>c.id!==b.dataset.id);save();toast('Class deleted',()=>{state=clean(JSON.parse(snap));save()})}},
 'add-task':()=>openTask(),'edit-task':b=>openTask(byId(state.assignments,b.dataset.id)),
 'submit-task':b=>{const t=byId(state.assignments,b.dataset.id);if(t){t.status='submitted';save();toast('Marked as submitted',()=>{t.status='pending';save()})}},
 'del-task':b=>{const t=byId(state.assignments,b.dataset.id);if(!t||!confirm('Delete this assignment?'))return;const snapshot=JSON.stringify(t);state.assignments=state.assignments.filter(x=>x.id!==t.id);save();toast('Assignment deleted',()=>{state.assignments.push(JSON.parse(snapshot));save()})},
 'save-name':()=>{state.studentName=$('#studentName').value.trim();save();toast('Name saved')},
 export:()=>{persistActiveSemester();const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:'application/json'}));a.download='orbit-backup-'+today()+'.json';a.click();URL.revokeObjectURL(a.href);toast('Backup exported')},
 import:()=>$('#importFile').click()};
function remaining(month){
 const counts=new Map(),now=new Date(),date=iso(now),time=now.toTimeString().slice(0,5);
 for(let d=month+'-01';d.startsWith(month+'-');d=plus(d,1)){
  if(d<date)continue;
  for(const s of sessionsFor(d)){
   if(state.attendance[s.key]||(d===date&&s.start<time))continue;
   counts.set(s.subjectId,(counts.get(s.subjectId)||0)+1);
  }
 }
 return counts;
}
function wholeClasses(month){
 const now=new Date(),date=iso(now),time=now.toTimeString().slice(0,5),bySubject=new Map();
 for(let d=month+'-01';d.startsWith(month+'-');d=plus(d,1)){
  if(d<date)continue;
  // Each timetable entry on each date is indivisible, even if recorded hourly.
  const groups=new Map();
  for(const slot of sessionsFor(d)){
   if(!groups.has(slot.id))groups.set(slot.id,[]);
   groups.get(slot.id).push(slot);
  }
  for(const slots of groups.values()){
   const {subjectId,start}=slots[0];
   if((d===date&&start<=time)||slots.some(s=>state.attendance[s.key]))continue;
   if(!bySubject.has(subjectId))bySubject.set(subjectId,[]);
   bySubject.get(subjectId).push({date:d,start,hours:slots.length});
  }
 }
 return bySubject;
}
function leavePlan(month,overall,classes){
 const allowance=({attended,conducted},pct)=>Math.max(0,Math.floor(100*attended/pct)-conducted);
 const budget=allowance(overall,85);
 const plans=new Map([[0,[]]]);
 for(const {id,name} of state.subjects){
  if(!classes.has(id))continue;
  const cap=Math.min(budget,allowance(totals(id,month),75),allowance(totals(id),75));
  // Keep one feasible set for each reachable total, using each class only once.
  const options=new Map([[0,[]]]);
  for(const block of classes.get(id)){
   for(const [n,chosen] of [...options]){
    const sum=n+block.hours;
    if(sum<=cap&&!options.has(sum))options.set(sum,[...chosen,{...block,name}]);
   }
  }
  for(const [used,chosen] of [...plans]){
   for(const [n,blocks] of options){
    if(used+n<=budget&&!plans.has(used+n))plans.set(used+n,[...chosen,...blocks]);
   }
  }
 }
 const hours=Math.max(...plans.keys());
 return {hours,split:plans.get(hours).sort((a,b)=>(a.date+a.start).localeCompare(b.date+b.start))};
}
function leavePanel(month,overall){
 const classes=wholeClasses(month);
 const {hours,split}=leavePlan(month,overall,classes);
 const detail=split.map(row=>`<div style="margin-top:4px"><b>${esc(row.name)} · ${row.hours} h</b><br><span class="muted">${at(row.date).toLocaleDateString(undefined,{day:'numeric',month:'short'})} · ${esc(row.start)}</span></div>`).join('');
 const reason=!overall.conducted?'No attendance recorded':!classes.size?'No full classes left':'No full class fits the limits';
 return `<div style="flex:1 1 130px;min-width:0;overflow-wrap:anywhere;font-size:12px;line-height:1.5">
 <span class="muted">Leave available · full classes</span>
 <div><strong class="${hours?'green':''}">${hours} h</strong></div>
 ${detail||reason}
 <div class="muted">85% monthly · 75% per subject</div></div>`;
}
function skipInfo({attended,conducted},left){
 if(!left)return 'No scheduled hours left this month.';
 const target=attendanceTarget();
 // Use integer percentages so an exact target is counted consistently.
 const safe=Math.min(left,Math.max(0,Math.floor(100*attended/target)-conducted));
 const limit=Math.min(left,attended+left-Math.ceil(target*(conducted+left)/100));
 if(limit<0)return '0 hours to skip. Even attending all '+left+' remaining hours falls short of '+target+'% this month.';
 return '<strong>Safe to skip now: '+safe+' h</strong> · '+left+' h left this month.<br>To finish at or above '+target+'%, you can miss up to '+limit+' h total if you attend the rest.';
}
function trend(sid,month=null){
 const keys=Object.keys(state.attendance).filter(k=>{const subject=subjectOfKey(k);return subject&&(!sid||subject===sid)&&(!month||k.slice(0,7)===month)&&['present','absent'].includes(state.attendance[k])}).sort();
 if(!keys.length)return empty('No recorded attendance for this period. Choose another month or the entire semester.');
 let conducted=0,attended=0;const dates={};keys.forEach(k=>{conducted++;if(state.attendance[k]==='present')attended++;dates[k.slice(0,10)]=attended/conducted*100});
 const entries=Object.entries(dates),W=800,H=260,L=50,R=22,T=22,B=44;
 const x=i=>L+(entries.length===1?(W-L-R)/2:i*(W-L-R)/(entries.length-1));
 const y=v=>T+(100-v)*(H-T-B)/100;
 const grid=[0,25,50,75,100].map(v=>`<line x1="${L}" x2="${W-R}" y1="${y(v)}" y2="${y(v)}" stroke="#302d40"/><text x="${L-12}" y="${y(v)+4}" fill="#89849c" font-size="12" text-anchor="end">${v}</text>`).join('');
 const path=entries.map(([,pct],i)=>`${i?'L':'M'}${x(i).toFixed(1)},${y(pct).toFixed(1)}`).join(' ');
 const t=attendanceTarget();
 const line=`<line x1="${L}" x2="${W-R}" y1="${y(t)}" y2="${y(t)}" stroke="#78cbb0" stroke-dasharray="6 7" stroke-width="1.5"/><text x="${W-R}" y="${y(t)-9}" text-anchor="end" fill="#78cbb0" font-size="12">Target ${t}%</text>`;
 const start=entries[0][0],end=entries[entries.length-1][0];
 const marks=entries.length<=18?entries.map(([,v],i)=>`<circle cx="${x(i)}" cy="${y(v)}" r="4" fill="#b59aff"/>`).join(''):`<circle cx="${x(entries.length-1)}" cy="${y(entries[entries.length-1][1])}" r="5" fill="#b59aff"/>`;
 return`<div class="trend-plot"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Cumulative attendance trend from ${dateLabel(start)} to ${dateLabel(end)}. Latest ${entries[entries.length-1][1].toFixed(1)} percent" preserveAspectRatio="xMidYMid meet">${grid}${line}<path d="${path}" fill="none" stroke="#a68aff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>${marks}<text x="${L}" y="${H-12}" fill="#aca6bc" font-size="13">${dateLabel(start)}</text><text x="${W-R}" y="${H-12}" text-anchor="end" fill="#aca6bc" font-size="13">${dateLabel(end)} · ${entries[entries.length-1][1].toFixed(1)}%</text></svg></div>`;
}

function onboard(){const el=$('#onboard'),st=[['Add your subjects',state.subjects.length,'settings'],['Add your weekly classes',state.classes.length,'timetable'],['Set semester dates',state.semester.start&&state.semester.end,'settings'],['Mark your first class',Object.keys(state.attendance).length,'attendance'],['Add an assignment',state.assignments.length,'assignments'],['Connect cloud sync',localStorage.getItem('orbit-cloud-cfg'),'settings']],n=st.filter(s=>s[1]).length;
 if(n===st.length||localStorage.getItem('orbit-onboard-off')){el.innerHTML='';return}
 el.innerHTML=`<div class="card" style="margin-bottom:16px"><div class="head"><h2>Get started: ${n} of ${st.length} done</h2><button class="btn" data-act="onboard-off">Hide</button></div><div class="list">${st.map(s=>`<button class="row" data-act="nav" data-v="${s[2]}" style="text-align:left;color:inherit"><span class="tag ${s[1]?'green':''}">${s[1]?'Done':'To do'}</span>${s[0]}</button>`).join('')}</div></div>`}
Object.assign(ACT,{'onboard-off':()=>{localStorage.setItem('orbit-onboard-off','1');renderAll()},
 sub:b=>{const t=byId(state.assignments,b.dataset.id);if(t?.subtasks?.[b.dataset.i]){t.subtasks[b.dataset.i].done=b.checked;save()}},
 'save-sem':()=>{const oldOverrides=state.semester.saturdayOverrides||{};const s=$('#semStart').value,e=$('#semEnd').value,name=$('#semName').value.trim();if(!name)return toast('Enter a semester name');if(s&&e&&e<s)return toast('End date must be after start date');if(state.semesters.some(x=>x.id!==state.activeSemesterId&&x.name.toLowerCase()===name.toLowerCase()))return toast('Use a unique semester name');state.semesters.find(x=>x.id===state.activeSemesterId).name=name;state.semester={start:s,end:e,holidays:[...new Set($('#semHol').value.split(/[\s,]+/).filter(x=>/^\d{4}-\d{2}-\d{2}$/.test(x)))].sort(),target:attendanceTarget(),saturdayOverrides:oldOverrides};resetSemesterDateControls();save();toast('Semester saved')},
 'switch-sem':b=>switchSemester(b.dataset.id),
 'new-sem':()=>{const name=prompt('Name the new semester (for example: M.Des Semester 2)');if(name===null)return;const label=name.trim().slice(0,60);if(!label)return toast('Enter a semester name');if(state.semesters.some(s=>s.name.toLowerCase()===label.toLowerCase()))return toast('A semester with that name already exists');persistActiveSemester();const s={id:uid(),name:label,...emptySemesterData()};state.semesters.push(s);state.activeSemesterId=s.id;syncActiveSemester();resetSemesterDateControls();save();toast('Semester created: '+label)},
 'del-sem':b=>{if(state.semesters.length<=1)return toast('Keep at least one semester');const s=state.semesters.find(x=>x.id===b.dataset.id);if(!s||!confirm(`Permanently delete ${s.name} and all its subjects, attendance and assignments? Export a backup first.`))return;persistActiveSemester();state.semesters=state.semesters.filter(x=>x.id!==s.id);if(state.activeSemesterId===s.id){state.activeSemesterId=state.semesters[0].id;syncActiveSemester();resetSemesterDateControls()}save();toast('Semester deleted')}});
$('#activeSemester').addEventListener('change',e=>switchSemester(e.target.value));
function autoGrow(el){el.style.height='auto';el.style.height=Math.max(74,el.scrollHeight+2)+'px'}
document.addEventListener('input',e=>{if(e.target.matches('textarea'))autoGrow(e.target)});
document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(b&&ACT[b.dataset.act])ACT[b.dataset.act](b)});
['#attDate','#attSubject','#monthPick','#trendSub','#trendRange'].forEach(s=>$(s).addEventListener('change',()=>{if(s==='#attDate')lastSaturdayPrompt=null;renderAll()}));
['#taskSearch','#taskFilter','#taskSubject'].forEach(s=>$(s).addEventListener('input',renderAll));
$('#importFile').addEventListener('change',async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{const d=JSON.parse(await f.text());if(!['subjects','classes','attendance','assignments'].every(k=>k in d))throw 0;if(confirm('Replace your current data with this backup?')){state=clean(d);resetSemesterDateControls();save();toast('Backup imported')}}catch{toast('That file is not a valid Orbit backup')}});
window.addEventListener('hashchange',()=>show(location.hash.slice(1)));
document.addEventListener('visibilitychange',()=>{if(!document.hidden)renderAll()});
setInterval(()=>{header();if(view==='dashboard')renderDashboard()},60000);
$('#attDate').value=today();$('#monthPick').value=today().slice(0,7);
show(location.hash.slice(1)==='insights'?'attendance':location.hash.slice(1)||'dashboard');
initOrbitPickers();

// Custom date/month picker: maintains native inputs as the single source of truth.
function initOrbitPickers(){
 const host=$('#orbitPicker');if(!host)return;
 let active=null,year=0,month=0;
 const fmtDate=value=>value?at(value).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'}):'Choose date';
 const fmtMonth=value=>value?new Date(value+'-01T12:00:00').toLocaleDateString(undefined,{month:'long',year:'numeric'}):'Choose month';
 function refreshLabel(input){const btn=input.parentNode.querySelector('.picker-trigger');if(btn)btn.querySelector('.picker-text').textContent=input.type==='month'?fmtMonth(input.value):fmtDate(input.value)}
 function close(){host.hidden=true;if(active){active.querySelector('.picker-trigger').setAttribute('aria-expanded','false');active=null}}
 function position(){if(!active)return;const r=active.querySelector('.picker-trigger').getBoundingClientRect();const w=Math.min(320,innerWidth-24);host.style.width=w+'px';host.style.left=Math.max(12,Math.min(r.left,innerWidth-w-12))+'px';host.style.top=(r.bottom+8+300>innerHeight&&r.top>320?Math.max(8,r.top-308):r.bottom+8)+'px'}
 function draw(){if(!active)return;const input=active.querySelector('input');const first=new Date(year,month,1),days=new Date(year,month+1,0).getDate(),before=(first.getDay()+6)%7;
 const title=first.toLocaleDateString(undefined,{month:'long',year:'numeric'});
 let html=`<div class="picker-header"><button type="button" data-pick="prev" aria-label="Previous month">‹</button><strong>${title}</strong><button type="button" data-pick="next" aria-label="Next month">›</button></div>`;
 if(input.type==='month'){html+=`<div class="picker-months">${Array.from({length:12},(_,i)=>`<button type="button" data-pick="month" data-index="${i}" class="${input.value===`${year}-${String(i+1).padStart(2,'0')}`?'selected':''}">${new Date(year,i,1).toLocaleDateString(undefined,{month:'short'})}</button>`).join('')}</div>`}
 else{html+='<div class="picker-weekdays">'+['Mo','Tu','We','Th','Fr','Sa','Su'].map(x=>`<span>${x}</span>`).join('')+'</div><div class="picker-days">';for(let i=0;i<before;i++)html+='<span></span>';for(let d=1;d<=days;d++){const value=`${year}-${String(month+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;html+=`<button type="button" data-pick="day" data-value="${value}" class="${input.value===value?'selected':''} ${value===today()?'is-today':''}">${d}</button>`}html+='</div>'}
 host.innerHTML=html+`<div class="picker-footer"><button type="button" data-pick="today">${input.type==='month'?'This month':'Today'}</button><button type="button" data-pick="close">Close</button></div>`;position()}
 $$('input[type=date],input[type=month]').forEach(input=>{const wrap=document.createElement('span');wrap.className='picker-wrap';input.parentNode.insertBefore(wrap,input);wrap.appendChild(input);input.classList.add('picker-source');const btn=document.createElement('button');btn.type='button';btn.className='picker-trigger';btn.setAttribute('aria-haspopup','dialog');btn.setAttribute('aria-expanded','false');btn.setAttribute('aria-label',input.getAttribute('aria-label')||'Select '+input.type);btn.innerHTML='<span class="picker-text"></span><span aria-hidden="true" class="picker-icon">▦</span>';wrap.appendChild(btn);refreshLabel(input);
 btn.addEventListener('click',()=>{if(active===wrap&&!host.hidden){close();return}if(active)close();active=wrap;const v=input.value||today(),parts=v.split('-');year=Number(parts[0]);month=Number(parts[1])-1;host.hidden=false;btn.setAttribute('aria-expanded','true');draw()});input.addEventListener('change',()=>refreshLabel(input));
 });
 host.addEventListener('click',e=>{const b=e.target.closest('[data-pick]');if(!b||!active)return;const input=active.querySelector('input');switch(b.dataset.pick){case 'prev':month--;if(month<0){month=11;year--}draw();break;case 'next':month++;if(month>11){month=0;year++}draw();break;case 'month':input.value=`${year}-${String(Number(b.dataset.index)+1).padStart(2,'0')}`;input.dispatchEvent(new Event('change',{bubbles:true}));close();break;case 'day':input.value=b.dataset.value;input.dispatchEvent(new Event('change',{bubbles:true}));close();break;case 'today':input.value=input.type==='month'?today().slice(0,7):today();input.dispatchEvent(new Event('change',{bubbles:true}));close();break;case 'close':close()}});
 document.addEventListener('pointerdown',e=>{if(active&&!host.contains(e.target)&&!active.contains(e.target))close()});document.addEventListener('keydown',e=>{if(e.key==='Escape')close()});window.addEventListener('resize',()=>{if(active)position()});window.addEventListener('scroll',()=>{if(active)position()},true);
 // Values update programmatically on semester switch, so keep labels synchronized after renders.
 const update=()=>$$('.picker-wrap input').forEach(refreshLabel);
 window.updateOrbitPickerLabels=update;
}
