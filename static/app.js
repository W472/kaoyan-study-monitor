async function api(url, options = {}) {
  try {
    const res = await fetch(url, { headers: { 'Content-Type': 'application/json' }, ...options });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (e) {
    console.error('API Error:', url, e);
    return {};
  }
}
const today = () => new Date().toISOString().slice(0, 10);
let currentTaskType = 'lecture';
let taskSubjectFilter = '英语';
let focusSubject = '英语';
let wrongSubject = '英语';
let mockSubject = '英语';
let checkinSubject = '英语';
let vocabCategory = '核心词';
let dashTimer = null;

document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById('panel-' + btn.dataset.tab).classList.add('active');
      const t = btn.dataset.tab;
      if (t === 'dashboard') { loadDashboard(); loadFocusTrendChart(); loadProgressOverview(); startDashAutoRefresh(); }
      else { stopDashAutoRefresh(); }
      if (t === 'progress') { loadProgress(); loadCredit(); showProgressGroup('eng'); }
      if (t === 'wrong') { loadWrong(); loadWrongDistribution(); }
      if (t === 'mock') loadMocks();
      if (t === 'checkin') { loadReflection(); loadReflectionHistory(); }
      if (t === 'tasks') loadTasks();
      if (t === 'focus') { loadFocusStats(); loadFocusTrendChart('chartFocusTrendFocus'); }
      if (t === 'recite') { loadRecitations(); loadMindmaps(); }
      if (t === 'vocab') loadVocab();
      if (t === 'writing') loadWriting();
    });
  });
  document.querySelectorAll('.subj-btn[data-subject]').forEach(btn => {
    btn.addEventListener('click', () => {
      btn.parentElement.querySelectorAll('.subj-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      taskSubjectFilter = btn.dataset.subject;
      loadTasks();
    });
  });
  loadCountdown(); loadDashboard(); loadTasks(); loadPhases();
  initFocusTimer(); loadFocusStats();
  initTaskForm(); initPhaseForm(); initWrongForm(); initProblemForm();
  initMockForm(); initReflectionForm(); initProgressForm(); initExamSetup();
  initReciteForm(); initMindmapForm(); initVocabForm(); initWritingForm();
  window.addEventListener('beforeunload', () => {
    if (tmr.running) { const r = confirm('专注计时进行中，离开页面将丢失进度，确定离开？'); if (!r) return false; }
  });
});

function startDashAutoRefresh() { stopDashAutoRefresh(); dashTimer = setInterval(loadDashboard, 60000); }
function stopDashAutoRefresh() { if (dashTimer) { clearInterval(dashTimer); dashTimer = null; } }

async function loadCountdown() {
  const d = await api('/api/exam');
  const diff = Math.ceil((new Date(d.exam_date) - new Date()) / 86400000);
  document.getElementById('countdownBadge').textContent = `距考研: ${diff > 0 ? diff : 0}天`;
  const now = new Date();
  const weekDays = ['日','一','二','三','四','五','六'];
  document.getElementById('headerDate').textContent =
    `${now.getFullYear()}年${now.getMonth()+1}月${now.getDate()}日 星期${weekDays[now.getDay()]}`;
}
function initExamSetup() {
  document.getElementById('btnSaveExam').addEventListener('click', async () => {
    await api('/api/exam', { method: 'POST', body: JSON.stringify({ exam_date: document.getElementById('examDateInput').value }) });
    loadCountdown(); alert('已保存');
  });
}

async function loadDashboard() {
  const d = await api('/api/dashboard');
  document.getElementById('dashTaskDone').textContent = `${d.task_done}/${d.task_total}`;
  document.getElementById('dashFocusEng').textContent = d.focus_eng;
  document.getElementById('dashFocusMath').textContent = d.focus_math;
  document.getElementById('dashFocus408').textContent = d.focus_408;
  document.getElementById('dashFocusPol').textContent = d.focus_pol;
  document.getElementById('dashCredit').textContent = d.credit;
  document.getElementById('creditBadge').textContent = `信用分: ${d.credit} (${d.credit_level})`;
  const pct = d.task_total > 0 ? Math.round(d.task_done / d.task_total * 100) : 0;
  const bar = document.getElementById('dashTaskBar');
  bar.style.width = pct + '%';
  bar.style.background = pct < 50 ? '#e63946' : pct < 80 ? '#f4a261' : '#2a9d8f';
  const total = d.focus_total;
  let hint = `完成率${pct}% | 英${d.focus_eng}+数${d.focus_math}+408${d.focus_408}+政${d.focus_pol}分(共${total}分)`;
  if (total < 360) hint += ' | ⚠总专注<6h';
  if (d.wrong_today > 0) hint += ` | 今日错题${d.wrong_today}`;
  document.getElementById('dashHint').textContent = hint;
  const ft = total || 1;
  document.getElementById('focusDistBar').innerHTML =
    `<div class="dist-seg" style="width:${d.focus_eng/ft*100}%;background:#27ae60" title="英语${d.focus_eng}分"></div>` +
    `<div class="dist-seg" style="width:${d.focus_math/ft*100}%;background:#4361ee" title="数学${d.focus_math}分"></div>` +
    `<div class="dist-seg" style="width:${d.focus_408/ft*100}%;background:#e67e22" title="408${d.focus_408}分"></div>` +
    `<div class="dist-seg" style="width:${d.focus_pol/ft*100}%;background:#c0392b" title="政治${d.focus_pol}分"></div>`;
  document.getElementById('focusDistLabel').textContent =
    `英语${Math.round(d.focus_eng/ft*100)}% | 数学${Math.round(d.focus_math/ft*100)}% | 408${Math.round(d.focus_408/ft*100)}% | 政治${Math.round(d.focus_pol/ft*100)}%`;
}

function initTaskForm() {
  document.querySelectorAll('.type-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.type-tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      currentTaskType = tab.dataset.type;
      document.querySelectorAll('.metrics-panel').forEach(p => p.classList.add('hidden'));
      document.getElementById('metrics-' + currentTaskType).classList.remove('hidden');
    });
  });
  document.getElementById('taskForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const title = document.getElementById('taskTitle').value.trim();
    if (!title) return;
    let m = {};
    if (currentTaskType === 'lecture') m = { lectureCount: +document.getElementById('lectureCount').value, notesDone: document.getElementById('lectureNotes').checked };
    else if (currentTaskType === 'practice') m = { exampleCount: +document.getElementById('exampleCount').value, exerciseCount: +document.getElementById('exerciseCount').value, wrongCount: +document.getElementById('wrongCount').value };
    else if (currentTaskType === 'review') m = { formulaCount: +document.getElementById('formulaCount').value, redoCount: +document.getElementById('redoCount').value };
    else m = { recitePages: +document.getElementById('recitePages').value, reciteCheck: document.getElementById('reciteCheck').checked };
    await api('/api/tasks', { method: 'POST', body: JSON.stringify({
      title, subject: document.getElementById('taskSubject').value, task_type: currentTaskType, metrics: m, priority: document.getElementById('taskPriority').checked ? 1 : 0,
    })});
    e.target.reset(); loadTasks(); loadDashboard();
  });
  document.getElementById('btnCopyYesterday').addEventListener('click', async () => {
    await api('/api/tasks/copy-yesterday', { method: 'POST', body: JSON.stringify({ subject: taskSubjectFilter }) });
    loadTasks(); alert('已复制');
  });
}

function metricsText(type, m) {
  if (type === 'lecture') return `${m.lectureCount || 0}节课 | 笔记${m.notesDone ? '✅' : '⬜'}`;
  if (type === 'practice') return `例题${m.exampleCount || 0}+习题${m.exerciseCount || 0} | 错题${m.wrongCount || 0}`;
  if (type === 'review') return `知识点${m.formulaCount || 0}条 | 重做${m.redoCount || 0}道`;
  if (type === 'recite') return `背诵${m.recitePages || 0}页 | 默写${m.reciteCheck ? '✅' : '⬜'}`;
  return '';
}

async function loadTasks() {
  const tasks = await api('/api/tasks?subject=' + encodeURIComponent(taskSubjectFilter));
  const cols = { lecture: [], practice: [], review: [], recite: [] };
  tasks.forEach(t => { (cols[t.task_type] || cols.lecture).push(t); });
  Object.keys(cols).forEach(type => {
    const ul = document.querySelector(`#col-${type} .taskList`);
    if (!ul) return;
    ul.innerHTML = '';
    cols[type].forEach(t => {
      const li = document.createElement('li');
      li.className = 'task-item' + (t.done ? ' done' : '');
      li.innerHTML = `<div class="task-main"><input type="checkbox" ${t.done ? 'checked' : ''} onchange="toggleTask(${t.id},this.checked)"><div class="task-info"><span class="task-title">${t.priority ? '⭐ ' : ''}${t.title}</span><span class="task-subject">${t.subject}</span><span class="task-metrics">${metricsText(t.task_type, t.metrics)}</span></div><button class="btn-del" onclick="deleteTask(${t.id})">🗑️</button></div>`;
      ul.appendChild(li);
    });
  });
}
async function toggleTask(id, done) { await api(`/api/tasks/${id}`, { method: 'PATCH', body: JSON.stringify({ done }) }); loadTasks(); loadDashboard(); }
async function deleteTask(id) { await api(`/api/tasks/${id}`, { method: 'DELETE' }); loadTasks(); }

function initPhaseForm() {
  document.getElementById('phaseForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    await api('/api/phases', { method: 'POST', body: JSON.stringify({ name: document.getElementById('phaseName').value, subject: document.getElementById('phaseSubject').value, start_date: document.getElementById('phaseStart').value, end_date: document.getElementById('phaseEnd').value }) });
    e.target.reset(); loadPhases();
  });
}
async function loadPhases() {
  const phases = await api('/api/phases');
  const el = document.getElementById('phaseList');
  if (!phases.length) { el.innerHTML = '<p class="empty-hint">暂无阶段规划</p>'; return; }
  el.innerHTML = phases.map(p => `<div class="phase-item ${p.done ? 'done' : ''}"><input type="checkbox" ${p.done ? 'checked' : ''} onchange="togglePhase(${p.id})"><span>[${p.subject}] ${p.name}</span><span class="phase-date">${p.start_date || '?'} ~ ${p.end_date || '?'}</span><button class="btn-del" onclick="deletePhase(${p.id})">🗑️</button></div>`).join('');
}
async function togglePhase(id) { await api(`/api/phases/${id}`, { method: 'PATCH' }); loadPhases(); }
async function deletePhase(id) { await api(`/api/phases/${id}`, { method: 'DELETE' }); loadPhases(); }

const FOCUS_CFG = { '英语': { work: 45*60, short: 10*60, long: 20*60 }, '数学': { work: 50*60, short: 10*60, long: 30*60 }, '408': { work: 40*60, short: 10*60, long: 20*60 }, '政治': { work: 40*60, short: 10*60, long: 20*60 } };
const MAX_ROUND = 3, PENALTY = 10;
let tmr = { running:false, paused:false, phase:'focus', round:1, sec:45*60, iv:null, start:null };
function setFocusSubject(s) { focusSubject=s; document.querySelectorAll('[data-focus-subj]').forEach(b=>b.classList.toggle('active',b.dataset.focusSubj===s)); if(!tmr.running){tmr.sec=FOCUS_CFG[s].work;updateFocusUI();} }
function initFocusTimer() {
  document.getElementById('btnStart').onclick=startFocus; document.getElementById('btnPause').onclick=pauseFocus;
  document.getElementById('btnResume').onclick=resumeFocus; document.getElementById('btnSkip').onclick=skipBreak;
  document.getElementById('btnInterrupt').onclick=()=>{if(confirm(`中断？加练${PENALTY}题！`))interruptFocus();};
  updateFocusUI();
}
function fmtTime(s){return `${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`;}
function updateFocusUI(){
  document.getElementById('focusTimer').textContent=fmtTime(tmr.sec);
  document.getElementById('focusPhase').textContent={focus:'🔥 专注中',short_break:'☕ 短休息',long_break:'🛋️ 大休息'}[tmr.phase];
  document.getElementById('focusRing').className='focus-ring '+tmr.phase;
  document.querySelectorAll('.round-dot').forEach(d=>{const r=+d.dataset.round;d.className='round-dot'+(r<tmr.round?' completed':'')+(r===tmr.round&&tmr.phase==='focus'?' active':'');});
  const h=(...i)=>i.forEach(id=>document.getElementById(id).classList.add('hidden'));
  const s=(...i)=>i.forEach(id=>document.getElementById(id).classList.remove('hidden'));
  h('btnStart','btnPause','btnResume','btnInterrupt','btnSkip');
  if(!tmr.running&&tmr.phase==='focus'){s('btnStart');document.getElementById('btnStart').textContent=`▶ 第${tmr.round}轮`;}
  else if(tmr.phase==='focus'&&!tmr.paused)s('btnPause','btnInterrupt');
  else if(tmr.phase==='focus'&&tmr.paused)s('btnResume','btnInterrupt');
  else s('btnSkip');
}
function startFocus(){const c=FOCUS_CFG[focusSubject];tmr.running=true;tmr.paused=false;tmr.phase='focus';tmr.sec=c.work;tmr.start=Date.now();tmr.iv=setInterval(tick,1000);updateFocusUI();}
function pauseFocus(){clearInterval(tmr.iv);tmr.paused=true;updateFocusUI();}
function resumeFocus(){tmr.iv=setInterval(tick,1000);tmr.paused=false;updateFocusUI();}
function tick(){if(tmr.sec<=0){endPhase();return;}tmr.sec--;updateFocusUI();}
function endPhase(){
  clearInterval(tmr.iv);tmr.iv=null;const c=FOCUS_CFG[focusSubject];
  if(tmr.phase==='focus'){const dur=Math.round((Date.now()-tmr.start)/60000);
    api('/api/focus',{method:'POST',body:JSON.stringify({subject:focusSubject,round_num:tmr.round,duration:dur,category:document.getElementById('focusCategory').value,interrupted:false,penalty:0})});
    tmr.phase=tmr.round>=MAX_ROUND?'long_break':'short_break';tmr.sec=tmr.phase==='long_break'?c.long:c.short;tmr.running=false;updateFocusUI();loadFocusStats();loadDashboard();alert('专注结束！休息🎉');
  }else{tmr.round=(tmr.phase==='long_break'||tmr.round>=MAX_ROUND)?1:tmr.round+1;tmr.phase='focus';tmr.sec=c.work;tmr.running=false;updateFocusUI();alert('第'+tmr.round+'轮💪');}
}
function interruptFocus(){clearInterval(tmr.iv);tmr.iv=null;const dur=Math.round((Date.now()-tmr.start)/60000);
  api('/api/focus',{method:'POST',body:JSON.stringify({subject:focusSubject,round_num:tmr.round,duration:dur,category:document.getElementById('focusCategory').value,interrupted:true,penalty:PENALTY})});
  tmr.running=false;tmr.paused=false;tmr.phase='focus';tmr.sec=FOCUS_CFG[focusSubject].work;updateFocusUI();loadFocusStats();loadDashboard();
}
function skipBreak(){clearInterval(tmr.iv);tmr.iv=null;tmr.round=(tmr.phase==='long_break'||tmr.round>=MAX_ROUND)?1:tmr.round+1;tmr.phase='focus';tmr.sec=FOCUS_CFG[focusSubject].work;tmr.running=false;updateFocusUI();}
async function loadFocusStats(){const d=await api('/api/focus?subject='+encodeURIComponent(focusSubject));document.getElementById('statMinutes').textContent=d.today_minutes;document.getElementById('statInterrupted').textContent=d.today_interrupted;document.getElementById('statPenalty').textContent=d.today_penalty;}

function setWrongSubject(s){wrongSubject=s;document.querySelectorAll('[data-wrong-subj]').forEach(b=>b.classList.toggle('active',b.dataset.wrongSubj===s));loadWrong();loadWrongDistribution();}
function initWrongForm(){
  document.getElementById('wrongForm').addEventListener('submit',async(e)=>{e.preventDefault();
    await api('/api/wrong',{method:'POST',body:JSON.stringify({subject:wrongSubject,source:document.getElementById('wSource').value,chapter:document.getElementById('wChapter').value,q_type:document.getElementById('wType').value,error_type:document.getElementById('wErrorType').value,tags:document.getElementById('wTags').value,note:document.getElementById('wNote').value,redo_date:document.getElementById('wRedoDate').value})});
    e.target.reset();loadWrong();});
}
async function loadWrong(){
  const list=await api('/api/wrong?subject='+encodeURIComponent(wrongSubject));const el=document.getElementById('wrongList');
  if(!list.length){el.innerHTML='<p class="empty-hint">暂无错题</p>';return;}
  el.innerHTML=list.map(w=>`<div class="wrong-card ${w.mastered?'mastered':''}"><div class="wrong-header"><span class="wrong-source">${w.source} · ${w.chapter||''}</span><span class="wrong-type">${w.q_type}</span><span class="wrong-error">${w.error_type}</span>${w.mastered?'<span class="tag-pass">✅ 已攻克</span>':`<button class="btn-sm" onclick="masterWrong(${w.id})">攻克</button>`}<button class="btn-del" onclick="deleteWrong(${w.id})">🗑️</button></div>${w.tags?`<div class="wrong-tags">${w.tags.split(',').map(t=>`<span class="tag">${t}</span>`).join('')}</div>`:''}${w.note?`<p class="wrong-note">${w.note}</p>`:''}<div class="wrong-meta">重做${w.redo_count}次 ${w.redo_date?'| 重做:'+w.redo_date:''}</div></div>`).join('');
}
async function masterWrong(id){await api(`/api/wrong/${id}`,{method:'PATCH',body:JSON.stringify({mastered:true})});loadWrong();}
async function deleteWrong(id){await api(`/api/wrong/${id}`,{method:'DELETE'});loadWrong();}

function initProblemForm(){
  document.getElementById('problemForm').addEventListener('submit',async(e)=>{e.preventDefault();
    const t=+document.getElementById('pTotal').value,c=+document.getElementById('pCorrect').value,w=+document.getElementById('pWrong').value;
    await api('/api/problems',{method:'POST',body:JSON.stringify({subject:document.getElementById('pSubject').value,source:document.getElementById('pSource').value,chapter:document.getElementById('pChapter').value,q_type:document.getElementById('pType').value,total:t,correct:c,wrong:w,blank:t-c-w})});
    e.target.reset();});
}

function setMockSubject(s){mockSubject=s;document.querySelectorAll('[data-mock-subj]').forEach(b=>b.classList.toggle('active',b.dataset.mockSubj===s));loadMocks();}
function initMockForm(){
  const calc=()=>{document.getElementById('mockTotalDisplay').textContent=(+document.getElementById('mockChoice').value||0)+(+document.getElementById('mockBig').value||0);};
  document.getElementById('mockChoice').oninput=calc;document.getElementById('mockBig').oninput=calc;
  document.getElementById('mockForm').addEventListener('submit',async(e)=>{e.preventDefault();
    const cs=+document.getElementById('mockChoice').value||0,bs=+document.getElementById('mockBig').value||0;
    await api('/api/mocks',{method:'POST',body:JSON.stringify({subject:mockSubject,name:document.getElementById('mockName').value,choice_score:cs,big_score:bs,total_score:cs+bs,note:document.getElementById('mockNote').value})});
    e.target.reset();document.getElementById('mockTotalDisplay').textContent='0';loadMocks();});
}
async function loadMocks(){
  const list=await api('/api/mocks?subject='+encodeURIComponent(mockSubject));const el=document.getElementById('mockList'),chart=document.getElementById('mockChart');
  const maxScore={'英语':100,'数学':150,'408':150,'政治':100}[mockSubject]||100;
  document.getElementById('mockFullScore').textContent=maxScore;
  if(!list.length){el.innerHTML='<p class="empty-hint">暂无模考记录</p>';chart.innerHTML='';return;}
  el.innerHTML=list.map(m=>`<div class="mock-item"><span class="mock-name">${m.name}</span><span class="mock-score ${m.total_score<maxScore*0.6?'danger':m.total_score<maxScore*0.75?'warning':'good'}">${m.total_score}分</span><span class="mock-detail">选择${m.choice_score}+大题${m.big_score}</span><button class="btn-del" onclick="deleteMock(${m.id})">🗑️</button></div>`).join('');
  chart.innerHTML='<h3>📊 分数趋势</h3><div class="bar-chart">'+[...list].reverse().map(m=>`<div class="bar-item"><span class="bar-label">${m.name}</span><div class="bar-track"><div class="bar-fill ${m.total_score<maxScore*0.6?'danger':m.total_score<maxScore*0.75?'warning':'good'}" style="width:${m.total_score/maxScore*100}%"></div></div><span class="bar-val">${m.total_score}</span></div>`).join('')+'</div>';
}
async function deleteMock(id){await api(`/api/mocks/${id}`,{method:'DELETE'});loadMocks();}

const DEFAULT_CH={
  '单词':['核心词汇A','核心词汇B','核心词汇C','核心词汇D','核心词汇E','核心词汇F','核心词汇G','核心词汇H'],
  '阅读':['完形填空','阅读理解A','阅读理解B','新题型','翻译'],
  '写作':['大作文-图画','大作文-图表','小作文-书信','小作文-通知','功能句模板'],
  '翻译':['长难句拆分','翻译技巧','历年真题翻译'],
  '高数':['极限与连续','导数与微分','中值定理','不定积分','定积分','多元函数微分','二重积分','级数','微分方程'],
  '线代':['行列式','矩阵','向量','线性方程组','特征值与特征向量','二次型'],
  '概率':['随机事件','随机变量','多维随机变量','数字特征','大数定律','数理统计','参数估计','假设检验'],
  '数据结构':['线性表','栈和队列','树与二叉树','图','查找','排序'],
  '计组':['计算机系统概述','数据的表示','存储系统','指令系统','CPU','总线','IO'],
  'OS':['操作系统概述','进程管理','内存管理','文件管理','IO管理'],
  '计网':['概述','物理层','数据链路层','网络层','传输层','应用层'],
  '马原':['唯物论','辩证法','认识论','唯物史观','政治经济学','科学社会主义'],
  '毛中特':['毛泽东思想','新民主主义','社会主义改造','社会主义本质','改革开放','中国特色社会主义','五位一体','四个全面'],
  '史纲':['近代中国国情','旧民主主义革命','新民主主义革命','抗日战争','解放战争','社会主义建设','改革开放'],
  '思修':['理想信念','中国精神','人生观','价值观','道德观','法治观'],
};
function showProgressGroup(g){
  document.getElementById('progressEngGroup').classList.toggle('hidden',g!=='eng');
  document.getElementById('progressMathGroup').classList.toggle('hidden',g!=='math');
  document.getElementById('progress408Group').classList.toggle('hidden',g!=='408');
  document.getElementById('progressPolGroup').classList.toggle('hidden',g!=='pol');
}
function initProgressForm(){
  document.getElementById('addChapterForm').addEventListener('submit',async(e)=>{e.preventDefault();
    await api('/api/progress',{method:'POST',body:JSON.stringify({subject:document.getElementById('acSubject').value,chapter:document.getElementById('acChapter').value,done:false})});
    e.target.reset();loadProgress();});
}
function renderChapters(elId,sub,allCh){
  const el=document.getElementById(elId);if(!el)return;
  const total=allCh.length,done=allCh.filter(c=>c.done).length;
  el.innerHTML=`<div class="progress-stat">${done}/${total} 完成</div>`+allCh.map(c=>`<label class="chapter-item ${c.done?'done':''}"><input type="checkbox" ${c.done?'checked':''} onchange="toggleChapter('${c.subject}','${c.chapter}',this.checked)"><span>${c.chapter}</span></label>`).join('');
}
async function loadProgress(){
  const data=await api('/api/progress');const map={};
  data.forEach(d=>{if(!map[d.subject])map[d.subject]=[];map[d.subject].push(d);});
  ['单词','阅读','写作','翻译'].forEach(sub=>{const ch=map[sub]||DEFAULT_CH[sub].map(c=>({subject:sub,chapter:c,done:0}));const id={'单词':'progressVocab','阅读':'progressReading','写作':'progressWriting','翻译':'progressTrans'}[sub];renderChapters(id,sub,ch);});
  ['高数','线代','概率'].forEach(sub=>{const ch=map[sub]||DEFAULT_CH[sub].map(c=>({subject:sub,chapter:c,done:0}));const id={'高数':'progressMath','线代':'progressLinear','概率':'progressProb'}[sub];renderChapters(id,sub,ch);});
  ['数据结构','计组','OS','计网'].forEach(sub=>{const ch=map[sub]||DEFAULT_CH[sub].map(c=>({subject:sub,chapter:c,done:0}));const id={'数据结构':'progressDS','计组':'progressCO','OS':'progressOS','计网':'progressCN'}[sub];renderChapters(id,sub,ch);});
  ['马原','毛中特','史纲','思修'].forEach(sub=>{const ch=map[sub]||DEFAULT_CH[sub].map(c=>({subject:sub,chapter:c,done:0}));const id={'马原':'progressMarx','毛中特':'progressMao','史纲':'progressHist','思修':'progressMoral'}[sub];renderChapters(id,sub,ch);});
}
async function toggleChapter(subject,chapter,done){await api('/api/progress',{method:'POST',body:JSON.stringify({subject,chapter,done})});loadProgress();}

async function loadCredit(){
  const d=await api('/api/credit');
  document.getElementById('creditScore').textContent=d.score;
  document.getElementById('creditLevel').textContent=d.level;
  document.getElementById('creditLevel').className='credit-level '+(d.score>=200?'lv-good':d.score>=100?'lv-ok':d.score>=0?'lv-warn':'lv-bad');
  document.getElementById('creditLog').innerHTML=d.logs.map(l=>`<div class="credit-log-item ${l.delta>0?'pos':'neg'}"><span class="cl-delta">${l.delta>0?'+':''}${l.delta}</span> ${l.reason} <span class="log-date">${(l.created_at||'').slice(0,10)}</span></div>`).join('');
}

function setCheckinSubject(s){checkinSubject=s;document.querySelectorAll('[data-checkin-subj]').forEach(b=>b.classList.toggle('active',b.dataset.checkinSubj===s));loadReflection();}
function initReflectionForm(){
  const sync=()=>{const p=document.getElementById('refPct').value||'--',r=document.getElementById('refReasonText').value||document.getElementById('refReason').value||'--',a=document.getElementById('refAdjustText').value||document.getElementById('refAdjust').value||'--',w=document.getElementById('refWrong').value||'0';
    document.getElementById('refTemplate').textContent=`${today()} [${checkinSubject}] | ${p}% | ${w}道 | ${r} | ${a}`;};
  ['refPct','refReason','refReasonText','refAdjust','refAdjustText','refWrong'].forEach(id=>{document.getElementById(id).addEventListener('input',sync);document.getElementById(id).addEventListener('change',sync);});
  document.getElementById('refReason').addEventListener('change',function(){document.getElementById('refReasonText').value=this.value;});
  document.getElementById('refAdjust').addEventListener('change',function(){document.getElementById('refAdjustText').value=this.value;});
  document.getElementById('reflectionForm').addEventListener('submit',async(e)=>{e.preventDefault();
    await api('/api/reflection',{method:'POST',body:JSON.stringify({subject:checkinSubject,completion_pct:+document.getElementById('refPct').value||0,reason:document.getElementById('refReasonText').value,adjustment:document.getElementById('refAdjustText').value,wrong_count:+document.getElementById('refWrong').value||0,note:document.getElementById('refNote').value})});
    alert('✅ 打卡成功！');loadReflection();loadReflectionHistory();loadDashboard();});
}
async function loadReflection(){const d=await api('/api/reflection?subject='+encodeURIComponent(checkinSubject));document.getElementById('refPct').value=d.completion_pct||'';document.getElementById('refReason').value=d.reason||'';document.getElementById('refReasonText').value=d.reason||'';document.getElementById('refAdjust').value=d.adjustment||'';document.getElementById('refAdjustText').value=d.adjustment||'';document.getElementById('refWrong').value=d.wrong_count||0;document.getElementById('refNote').value=d.note||'';}
async function loadReflectionHistory(){
  const list=await api('/api/reflections/history?subject='+encodeURIComponent(checkinSubject));const el=document.getElementById('reflectionHistory');
  if(!list.length){el.innerHTML='<p class="empty-hint">暂无打卡记录</p>';return;}
  el.innerHTML=list.map(r=>`<div class="history-item"><span class="history-date">${r.date}</span><span class="history-subj">[${r.subject}]</span><span class="history-pct ${r.completion_pct>=80?'good':r.completion_pct<50?'danger':'warn'}">${r.completion_pct}%</span><span class="history-reason">${r.reason||'--'}</span><span class="history-adj">${r.adjustment||'--'}</span><span class="history-wrong">错题${r.wrong_count}道</span></div>`).join('');
}

function initReciteForm(){
  document.getElementById('reciteForm').addEventListener('submit',async(e)=>{e.preventDefault();
    await api('/api/recitations',{method:'POST',body:JSON.stringify({subject:document.getElementById('recSubject').value,topic:document.getElementById('recTopic').value,content:document.getElementById('recContent').value})});
    e.target.reset();loadRecitations();});
}
async function loadRecitations(){
  const list=await api('/api/recitations?subject='+encodeURIComponent(document.getElementById('recSubject').value));const el=document.getElementById('reciteList');
  if(!list.length){el.innerHTML='<p class="empty-hint">暂无背诵项</p>';return;}
  el.innerHTML=list.map(r=>{const days=[['review_1','D+2'],['review_2','D+4'],['review_4','D+7']];const checks=days.map(([f,l])=>`<label class="rec-check"><input type="checkbox" ${r[f]?'checked':''} onchange="toggleRec(${r.id},'${f}')"> ${l}</label>`).join('');
    return `<div class="rec-card"><div class="rec-header"><strong>[${r.subject}]</strong> ${r.topic}<button class="btn-del" onclick="deleteRec(${r.id})">🗑️</button></div><p class="rec-content">${r.content||''}</p><div class="rec-reviews">${checks}</div></div>`;
  }).join('');
}
async function toggleRec(id,field){await api(`/api/recitations/${id}`,{method:'PATCH',body:JSON.stringify({field})});loadRecitations();}
async function deleteRec(id){await api(`/api/recitations/${id}`,{method:'DELETE'});loadRecitations();}

function initMindmapForm(){
  document.getElementById('mindmapForm').addEventListener('submit',async(e)=>{e.preventDefault();
    await api('/api/mindmaps',{method:'POST',body:JSON.stringify({subject:document.getElementById('mmSubject').value,chapter:document.getElementById('mmChapter').value})});
    e.target.reset();loadMindmaps();});
}
async function loadMindmaps(){
  const sub = document.getElementById('mmSubject').value;
  const list=await api('/api/mindmaps?subject='+encodeURIComponent(sub));const el=document.getElementById('mindmapList');
  if(!list.length){el.innerHTML='<p class="empty-hint">暂无导图记录</p>';return;}
  el.innerHTML=list.map(m=>`<div class="mm-item"><span>[${m.subject}] ${m.chapter}</span><span class="mm-date">${(m.created_at||'').slice(0,10)}</span><button class="btn-del" onclick="if(confirm('确定删除？'))deleteMm(${m.id})">🗑️</button></div>`).join('');
}
async function deleteMm(id){await api(`/api/mindmaps/${id}`,{method:'DELETE'});loadMindmaps();}

function initVocabForm(){
  document.getElementById('vocabForm').addEventListener('submit',async(e)=>{e.preventDefault();
    await api('/api/vocab',{method:'POST',body:JSON.stringify({category:vocabCategory,word:document.getElementById('vocabWord').value,meaning:document.getElementById('vocabMeaning').value,example:document.getElementById('vocabExample').value})});
    e.target.reset();loadVocab();});
  document.getElementById('btnStartVocabTest').addEventListener('click',startVocabTest);
}
async function loadVocab(){
  const list=await api('/api/vocab?category='+encodeURIComponent(vocabCategory));const el=document.getElementById('vocabList');
  if(!list.length){el.innerHTML='<p class="empty-hint">暂无单词</p>';return;}
  el.innerHTML=list.map(w=>{const revs=[['review_1','D+2'],['review_2','D+4'],['review_4','D+7'],['review_7','D+15']];
    const checks=revs.map(([f,l])=>`<label class="rec-check"><input type="checkbox" ${w[f]?'checked':''} onchange="toggleVocab(${w.id},'${f}')"> ${l}</label>`).join('');
    return `<div class="rec-card" style="border-left-color:#27ae60"><div class="rec-header"><strong>${w.word}</strong> ${w.meaning} ${w.mastered?'<span class="tag-pass">已掌握</span>':`<button class="btn-sm" onclick="masterVocab(${w.id})">掌握</button>`}<button class="btn-del" onclick="deleteVocab(${w.id})">🗑️</button></div>${w.example?`<p class="rec-content">${w.example}</p>`:''}<div class="rec-reviews">${checks}</div></div>`;
  }).join('');
}
async function toggleVocab(id,field){await api(`/api/vocab/${id}`,{method:'PATCH',body:JSON.stringify({field})});loadVocab();}
async function masterVocab(id){await api(`/api/vocab/${id}`,{method:'PATCH',body:JSON.stringify({mastered:true})});loadVocab();}
async function deleteVocab(id){await api(`/api/vocab/${id}`,{method:'DELETE'});loadVocab();}

function setVocabCat(btn, cat) {
  vocabCategory = cat;
  btn.parentElement.querySelectorAll('.subj-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  loadVocab();
}

function startVocabTest(){
  api('/api/vocab?category='+encodeURIComponent(vocabCategory)).then(list=>{
    if(!list.length){alert('暂无单词可测试');return;}
    const shuffled=[...list].sort(()=>Math.random()-0.5).slice(0,10);
    const area=document.getElementById('vocabTestArea');
    area.innerHTML=`<p class="rule-hint">点击翻转查看释义，认识点✅，不认识点❌</p>`+
      shuffled.map(w=>`<div class="vocab-flip" onclick="this.classList.toggle('flipped')">
      <div class="vocab-front"><strong>${w.word}</strong><br><small>点击翻转</small></div>
      <div class="vocab-back">${w.meaning}<br>${w.example||''}<br>
        <button class="btn-sm" onclick="event.stopPropagation();markVocabTest(this,${w.id},true)">✅ 认识</button>
        <button class="btn-danger btn-sm" onclick="event.stopPropagation();markVocabTest(this,${w.id},false)">❌ 不认识</button>
      </div></div>`).join('')+
      `<button class="btn-primary" style="margin-top:10px" onclick="showVocabTestResult()">📊 查看结果</button>`;
    window._vocabTestList = shuffled;
    window._vocabTestResult = {};
  });
}
function markVocabTest(btn, id, known){
  window._vocabTestResult[id] = known;
  const card = btn.closest('.vocab-flip');
  card.style.borderLeft = known ? '4px solid #2a9d8f' : '4px solid #e63946';
  card.style.opacity = known ? '0.6' : '1';
  api(`/api/vocab/${id}`,{method:'PATCH',body:JSON.stringify({field:'review_1'})});
}
function showVocabTestResult(){
  const r = window._vocabTestResult || {};
  const total = Object.keys(r).length;
  if (total === 0) { alert('请先标记单词再查看结果'); return; }
  const known = Object.values(r).filter(v=>v).length;
  const pct = Math.round(known/total*100);
  const area = document.getElementById('vocabTestArea');
  area.innerHTML = `<div class="vocab-result">
    <h3>📊 自测结果</h3>
    <p>总计 ${total} 词 | ✅认识 ${known} | ❌不认识 ${total-known}</p>
    <p>正确率: <strong style="color:${pct>=80?'#2a9d8f':pct>=50?'#f4a261':'#e63946'}">${pct}%</strong></p>
    <p class="rule-hint">${total-known>0?`建议将${total-known}个不熟词汇加入重点复习！`:'全部掌握，太棒了！🎉'}</p>
  </div>`;
}

function initWritingForm(){
  document.getElementById('writingForm').addEventListener('submit',async(e)=>{e.preventDefault();
    await api('/api/writing',{method:'POST',body:JSON.stringify({
      w_type:document.getElementById('writingType').value,topic:document.getElementById('writingTopic').value,
      content:document.getElementById('writingContent').value,word_count:+document.getElementById('writingWordCount').value,
      note:document.getElementById('writingNote').value})});
    e.target.reset();loadWriting();});
}
async function loadWriting(){
  const list=await api('/api/writing');const el=document.getElementById('writingList');
  if(!list.length){el.innerHTML='<p class="empty-hint">暂无写作记录</p>';}
  else{el.innerHTML=list.map(w=>`<div class="writing-item"><div class="writing-header"><span class="writing-type">${w.w_type}</span><span class="writing-topic">${w.topic}</span><span class="writing-wc">${w.word_count}字</span><button class="btn-del" onclick="if(confirm('确定删除？'))deleteWriting(${w.id})">🗑️</button></div>${w.note?`<p class="writing-note">${w.note}</p>`:''}<div class="writing-date">${(w.created_at||'').slice(0,10)}</div></div>`).join('');}
  const now=new Date(),weekAgo=new Date(now);weekAgo.setDate(now.getDate()-7);
  const recent=list.filter(w=>new Date(w.created_at)>=weekAgo);
  const big=recent.filter(w=>w.w_type==='大作文').length,small=recent.filter(w=>w.w_type==='小作文').length,trans=recent.filter(w=>w.w_type==='翻译').length;
  document.getElementById('writingStats').textContent=`本周: 大作文${big}篇 | 小作文${small}篇 | 翻译${trans}次`+(big<1?' ⚠缺大作文':'')+(small<1?' ⚠缺小作文':'');
}
async function deleteWriting(id){await api(`/api/writing/${id}`,{method:'DELETE'});loadWriting();}

async function loadFocusTrendChart(containerId) {
  containerId = containerId || 'chartFocusTrend';
  const data = await api('/api/stats/focus-trend');
  const el = document.getElementById(containerId);
  if (!el || !data.length) return;
  const subjects = [
    { key: '英语', color: '#27ae60' },
    { key: '数学', color: '#4361ee' },
    { key: '408', color: '#e67e22' },
    { key: '政治', color: '#c0392b' },
  ];
  let maxVal = 1;
  data.forEach(d => { let sum = 0; subjects.forEach(s => sum += +(d[s.key] || 0)); if (sum > maxVal) maxVal = sum; });
  const chartW = 500, chartH = 200, barW = 40, gap = (chartW - subjects.length * 0 - barW * data.length) / (data.length + 1);
  let svg = `<svg viewBox="0 0 ${chartW} ${chartH + 40}" class="chart-svg">`;
  svg += `<line x1="0" y1="${chartH}" x2="${chartW}" y2="${chartH}" stroke="#e2e8f0" stroke-width="1"/>`;
  for (let i = 1; i <= 4; i++) {
    const y = chartH - (chartH * i / 4);
    svg += `<line x1="0" y1="${y}" x2="${chartW}" y2="${y}" stroke="#f0f0f0" stroke-width="1" stroke-dasharray="4"/>`;
    svg += `<text x="4" y="${y - 4}" font-size="10" fill="#aaa">${Math.round(maxVal * i / 4)}分</text>`;
  }
  data.forEach((d, i) => {
    const x = gap + i * (barW + gap);
    let yOffset = chartH;
    subjects.forEach(s => {
      const val = +(d[s.key] || 0);
      const h = (val / maxVal) * chartH;
      if (h > 0) {
        yOffset -= h;
        svg += `<rect x="${x}" y="${yOffset}" width="${barW}" height="${h}" rx="3" fill="${s.color}" opacity="0.85">
          <title>${s.key}: ${val}分</title></rect>`;
      }
    });
    const label = d.date.slice(5);
    svg += `<text x="${x + barW / 2}" y="${chartH + 16}" font-size="11" fill="#888" text-anchor="middle">${label}</text>`;
  });
  let legendX = 10;
  subjects.forEach(s => {
    svg += `<rect x="${legendX}" y="${chartH + 28}" width="10" height="10" rx="2" fill="${s.color}"/>`;
    svg += `<text x="${legendX + 14}" y="${chartH + 37}" font-size="11" fill="#666">${s.key}</text>`;
    legendX += 60;
  });
  svg += '</svg>';
  el.innerHTML = svg;
}

async function loadWrongDistribution() {
  const data = await api('/api/stats/wrong-distribution?subject=' + encodeURIComponent(wrongSubject));
  const el = document.getElementById('chartWrongDist');
  if (!el) return;
  if (!data.length) { el.innerHTML = '<p class="empty-hint">暂无错题数据</p>'; return; }
  const colors = ['#e63946', '#4361ee', '#e67e22', '#2a9d8f', '#9b59b6', '#f4a261', '#1abc9c', '#e74c3c', '#3498db', '#f39c12', '#d35400', '#c0392b', '#8e44ad', '#27ae60', '#2980b9'];
  const total = data.reduce((s, d) => s + d.count, 0);
  const size = 200, cx = size / 2, cy = size / 2, r = 70, innerR = 40;
  let svg = `<svg viewBox="0 0 ${size + 160} ${size}" class="chart-svg">`;
  let startAngle = -Math.PI / 2;
  data.forEach((d, i) => {
    const angle = (d.count / total) * Math.PI * 2;
    const endAngle = startAngle + angle;
    const largeArc = angle > Math.PI ? 1 : 0;
    const x1 = cx + r * Math.cos(startAngle), y1 = cy + r * Math.sin(startAngle);
    const x2 = cx + r * Math.cos(endAngle), y2 = cy + r * Math.sin(endAngle);
    const ix1 = cx + innerR * Math.cos(endAngle), iy1 = cy + innerR * Math.sin(endAngle);
    const ix2 = cx + innerR * Math.cos(startAngle), iy2 = cy + innerR * Math.sin(startAngle);
    const path = `M${x1},${y1} A${r},${r} 0 ${largeArc} 1 ${x2},${y2} L${ix1},${iy1} A${innerR},${innerR} 0 ${largeArc} 0 ${ix2},${iy2} Z`;
    svg += `<path d="${path}" fill="${colors[i % colors.length]}" opacity="0.85"><title>${d.type}: ${d.count}道 (${Math.round(d.count/total*100)}%)</title></path>`;
    startAngle = endAngle;
  });
  svg += `<text x="${cx}" y="${cy - 4}" text-anchor="middle" font-size="16" font-weight="bold" fill="#333">${total}</text>`;
  svg += `<text x="${cx}" y="${cy + 14}" text-anchor="middle" font-size="10" fill="#888">错题总数</text>`;
  let legendY = 16;
  data.slice(0, 8).forEach((d, i) => {
    const lx = size + 10;
    svg += `<rect x="${lx}" y="${legendY - 8}" width="10" height="10" rx="2" fill="${colors[i % colors.length]}"/>`;
    svg += `<text x="${lx + 15}" y="${legendY}" font-size="11" fill="#555">${d.type}</text>`;
    svg += `<text x="${lx + 15}" y="${legendY + 13}" font-size="10" fill="#aaa">${d.count}道 (${Math.round(d.count/total*100)}%)</text>`;
    legendY += 26;
  });
  svg += '</svg>';
  el.innerHTML = svg;
}

async function loadProgressOverview() {
  const data = await api('/api/stats/overall-progress');
  const el = document.getElementById('chartProgressGrid');
  if (!el || !data) return;
  const subjects = [
    { key: '英语', color: '#27ae60', emoji: '📗' },
    { key: '数学', color: '#4361ee', emoji: '📐' },
    { key: '408', color: '#e67e22', emoji: '💻' },
    { key: '政治', color: '#c0392b', emoji: '📕' },
  ];
  el.innerHTML = subjects.map(s => {
    const info = data[s.key] || { pct: 0, done: 0, total: 0 };
    const pct = info.pct;
    const r = 36, cx = 44, cy = 44, stroke = 7;
    const circumference = 2 * Math.PI * r;
    const offset = circumference - (pct / 100) * circumference;
    return `<div class="chart-progress-card">
      <svg viewBox="0 0 88 88" class="progress-ring-svg">
        <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#eef1f5" stroke-width="${stroke}"/>
        <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${s.color}" stroke-width="${stroke}"
          stroke-dasharray="${circumference}" stroke-dashoffset="${offset}"
          stroke-linecap="round" transform="rotate(-90 ${cx} ${cy})" class="progress-ring-circle"/>
        <text x="${cx}" y="${cy - 2}" text-anchor="middle" font-size="16" font-weight="bold" fill="${s.color}">${pct}%</text>
        <text x="${cx}" y="${cy + 12}" text-anchor="middle" font-size="8" fill="#aaa">${info.done}/${info.total}</text>
      </svg>
      <span class="chart-progress-label">${s.emoji} ${s.key}</span>
    </div>`;
  }).join('');
}
