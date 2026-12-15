/* UI routing and API transport. Game rules live in static/python/. */
'use strict';
const $ = (q, root=document) => root.querySelector(q);
const state = {csrf:'',user:null,games:{},pending:null,stats:null,google_enabled:false,local_mail:false};
let routeVersion=0, noticeTimer, gameLoader=null, currentGame='sudoku', shortsObserver=null;
const esc = s => String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const date = s => new Date(s*1000).toLocaleDateString(undefined,{month:'short',day:'numeric'});
const when = s => {const d=new Date(s*1000),now=new Date();return d.toDateString()===now.toDateString()?'Today':date(s);};
function pauseAllVideos(){document.querySelectorAll('video').forEach(v=>{try{v.pause();}catch{}});}
function cleanupMedia(){if(shortsObserver){shortsObserver.disconnect();shortsObserver=null;}pauseAllVideos();}
function notify(message){const el=$('#notice');el.textContent=message;el.hidden=false;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>el.hidden=true,7000);}
async function api(path, body, method='POST'){
  let res;
  try {res=await fetch('/api/'+path,{method:body===undefined?'GET':method,credentials:'same-origin',headers:body===undefined?{}:{'Content-Type':'application/json','X-CSRF-Token':state.csrf},body:body===undefined?undefined:JSON.stringify(body)});}
  catch {throw new Error('Cannot reach Infinitrix. Check that the Python server is running.');}
  let data;try{data=await res.json();}catch{throw new Error('The server returned an unexpected response. Please try again.');}
  if(!res.ok){if(res.status===401&&state.user){state.user=null;go('/login');}throw new Error(typeof data.detail==='string'?data.detail:'Please check your input and try again.');}
  return data;
}
async function session(){Object.assign(state,await api('session'));applyPrefs();}
function applyPrefs(){const p=state.user?.settings||{};document.documentElement.classList.toggle('reduced-motion',p.reduced_motion!==false);document.documentElement.classList.toggle('large-text',p.text_size==='large');document.body.classList.toggle('visual-effects',p.visual_effects===true);}
function brand(){return '<a class="brand" href="/dashboard" data-link><img src="/static/mark.svg" alt="">INFINITRIX</a>';}
function footer(auth=false){return `<footer class="footer ${auth?'auth-footer':''}"><span>Infinitrix / Browser arcade</span><div class="row"><a href="/terms" data-link>Terms of Service</a><a href="/privacy" data-link>Privacy Policy</a></div></footer>`;}
function preview(game){
  const labels={sudoku:'1 2 3',word:'Aa',pokemon:'Guess'};if(labels[game])return '<span class="preview"><span class="mini-text">'+labels[game]+'</span></span>';
  const head='<svg viewBox="0 0 120 76" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2">';
  const shapes={snake:'<path d="M19 51h42V32h24" stroke-width="9"/><rect x="83" y="26" width="12" height="12" fill="currentColor"/><rect x="91" y="50" width="6" height="6" fill="currentColor" stroke="none"/>',memory:'<rect x="19" y="10" width="22" height="24"/><rect x="49" y="10" width="22" height="24" fill="currentColor"/><rect x="79" y="10" width="22" height="24"/><rect x="19" y="42" width="22" height="24" fill="currentColor"/><rect x="49" y="42" width="22" height="24" fill="currentColor"/><rect x="79" y="42" width="22" height="24" fill="currentColor"/>','tic-tac-toe':'<path d="M40 6v64M80 6v64M10 27h100M10 49h100M15 8l16 16m0-16L15 24M85 54l16 16m0-16L85 70"/><circle cx="60" cy="38" r="9"/><circle cx="95" cy="16" r="9"/>',trivia:'<text x="60" y="58" text-anchor="middle" fill="currentColor" stroke="none" font-size="60" font-family="Arial">?</text>',typing:'<path d="M12 18h96v43H12zM12 32h96M12 46h96M28 18v28M44 18v28M60 18v28M76 18v28M92 18v28M33 55h54"/>'};
  return `<span class="preview">${head}${shapes[game]||shapes.snake}</svg></span>`;
}
function shell(title,section,content){
  const path=location.pathname;
  return `<div class="shell"><aside class="sidebar">${brand()}<nav class="nav" aria-label="Main navigation">${[['Dashboard','/dashboard'],['Games','/games'],['Arcade extras','/arcade'],['Media','/media'],['Leaderboard','/leaderboard'],['Profile','/profile'],['Settings','/settings']].map(([name,url])=>`<a href="${url}" data-link ${path===url?'aria-current="page"':''}>${name}</a>`).join('')}</nav><div class="sidebar-bottom"><button id="logout">Log out</button><p>Reduced motion: ${state.user.settings.reduced_motion?'On':'Off'}</p></div></aside><div class="workspace"><header class="topbar"><button class="sound-control" id="toggle-sound" aria-pressed="${state.user.settings.sound}">Sound: ${state.user.settings.sound?'on':'off'}</button><span>${esc(section)} / ${esc(title)}</span><div class="row"><a href="/profile" data-link>${esc(state.user.display_name)}</a><button class="link-button" id="mobile-logout">Log out</button></div></header><main id="main" class="content" tabindex="-1">${content}</main>${footer()}</div></div>`;
}
function authShell(content){return `<header class="auth-header">${brand()}<span class="muted">Browser arcade</span></header><main class="auth-layout" id="main"><section class="auth-story"><h1>Our games.<br>Yours to play.</h1><p class="muted">Play, build your records, and find your next challenge.</p><div class="preview-strip">${preview('sudoku')}${preview('memory')}${preview('word')}</div><p class="quiet">Switch off. Focus on play.</p></section><section class="auth-form">${content}</section></main>${footer(true)}`;}
const field=(label,name,type='text',placeholder='',extra='')=>`<div><label for="${name}">${label}</label><input id="${name}" name="${name}" type="${type}" placeholder="${esc(placeholder)}" ${extra} required></div>`;
const formError='<p class="error" role="alert" data-error hidden></p>';
const googleButton=()=>`<a class="button google" href="/auth/google">Continue with Google</a>${!state.google_enabled?'<p class="hint">Google sign-in will be available after your team adds its OAuth credentials.</p>':''}`;
const localMail=()=>state.local_mail?'<p class="local-mail">Local development: emails are saved to <code>instance/mailbox.log</code>. No real email is sent.</p>':'';
function authView(path){
  if(path==='/signup')return authShell(`<h1>Create your account</h1><p class="subtitle">Save your progress across all five games.</p>${googleButton()}<div class="divider">or sign up with email</div><form data-api="signup">${field('Display name','display_name','text','','maxlength="50" autocomplete="name"')}${field('Username','username','text','','minlength="3" maxlength="24" pattern="[a-z0-9_]{3,24}" title="Use 3 to 24 lowercase letters, numbers, or underscores. No spaces." autocomplete="username"')}${field('Email address','email','email','you@example.com','autocomplete="email" maxlength="254"')}${field('Password','password','password','Create a password','minlength="12" maxlength="128" autocomplete="new-password"')}<p class="hint">Use 12 or more characters. Email sign-ups require a verification code.</p><p class="terms-note">By creating an account, you agree to our <a href="/terms" data-link>Terms of Service</a> and <a href="/privacy" data-link>Privacy Policy</a>.</p>${formError}<button class="primary full">Create account</button></form><p class="form-bottom">Already have an account? <a href="/login" data-link>Log in</a></p>`);
  if(path==='/verify')return authShell(`<h1>Check your email</h1><p class="subtitle">${state.pending?'Enter the six-digit code for '+esc(state.pending.email)+'.':'Start sign-up or recovery to receive a code.'}</p>${localMail()}<form data-api="verify">${field('Verification code','code','text','000000','class="code-input" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="one-time-code"')}${formError}<button class="primary full">Verify code</button></form><p class="hint">Codes expire after 10 minutes. Five incorrect attempts lock a code.</p><p class="form-bottom"><button class="link-button" id="resend">Resend code</button> <span class="muted">(60-second cooldown)</span></p><p class="form-bottom"><a href="/login" data-link>Back to log in</a></p>`);
  if(path==='/forgot-password')return authShell(`<h1>Forgot your password?</h1><p class="subtitle">If your email belongs to a verified account, we will send a recovery code.</p>${localMail()}<form data-api="forgot">${field('Email address','email','email','you@example.com','autocomplete="email"')}${formError}<button class="primary full">Send recovery code</button></form><p class="form-bottom"><a href="/login" data-link>Back to log in</a></p>`);
  if(path==='/reset-password')return authShell(`<h1>Choose a new password</h1><p class="subtitle">Use a long, unique password for Infinitrix.</p><form data-api="reset-password">${field('New password','password','password','At least 12 characters','minlength="12" maxlength="128" autocomplete="new-password"')}${formError}<button class="primary full">Save new password</button></form>`);
  return authShell(`<h1>Welcome back</h1><p class="subtitle">Log in to continue playing.</p>${googleButton()}<div class="divider">or log in with email</div><form data-api="login">${field('Email address','email','email','you@example.com','autocomplete="username"')}${field('Password','password','password','Enter your password','maxlength="128" autocomplete="current-password"')}<p class="small" style="text-align:right"><a href="/forgot-password" data-link>Forgot password?</a></p>${formError}<button class="primary full">Log in</button></form><p class="form-bottom">New to Infinitrix? <a href="/signup" data-link>Create an account</a></p>`);
}
function metric(game,r){if(!r)return 'No record yet';if(game==='sudoku')return r.score+' seconds';if(['memory','sudoku'].includes(game))return r.score+' moves';return r.score+' of '+(r.detail.total||10);}
function statsTable(profile=false){const s=state.stats;return `<div class="table-wrap"><table><thead><tr><th>Game</th><th>Personal best</th><th>${profile?'Last played':'Played'}</th></tr></thead><tbody>${Object.entries(state.games).map(([key,g])=>{let record=s.records[key];const last=s.results.find(r=>r.game===key);return `<tr><td>${esc(g.name)}</td><td>${esc(metric(key,record))}</td><td>${profile?(last?when(last.created_at):'Not played'):(s.counts[key]||0)}</td></tr>`;}).join('')}</tbody></table></div>`;}
function recentTable(){const rows=state.stats.results.slice(0,4);return rows.length?`<div class="table-wrap"><table><thead><tr><th>Game</th><th>Result</th><th>When</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${esc(state.games[r.game].name)}</td><td>${esc(metric(r.game,r))}</td><td>${when(r.created_at)}</td></tr>`).join('')}</tbody></table></div>`:'<div class="empty">Your finished games will appear here.</div>';}
function gameSelect(id='rank-game',value='sudoku'){return `<select id="${id}" aria-label="Select game">${Object.entries(state.games).map(([key,g])=>`<option value="${key}" ${key===value?'selected':''}>${esc(g.name)}</option>`).join('')}</select>`;}
async function smallLeaderboard(game='sudoku',id='top-list'){
  const target=document.getElementById(id);if(!target)return;
  target.innerHTML='<div class="skeleton"></div><div class="skeleton short"></div>';
  try{const data=await api('leaderboard?game='+encodeURIComponent(game));if(!target.isConnected)return;target.innerHTML=data.players.length?`<ol class="top-players">${data.players.slice(0,3).map(p=>`<li><span>${p.rank}.</span><span class="player">${esc(p.display_name)}${p.you?' <small class="accent">You</small>':''}</span><strong>${p.score}</strong></li>`).join('')}</ol>`:'<p class="empty">No scores yet. Play a round to set the first record.</p>';}
  catch(e){target.textContent=e.message;}
}
function dashboard(){
  const s=state.stats;const recents=[...new Map(s.results.map(r=>[r.game,r])).keys()].slice(0,2);
  return shell('Dashboard','Overview',`<h1>Welcome back, ${esc(state.user.display_name)}.</h1><p class="subtitle">${s.total?'Pick up where you left off.':'Your first record starts here.'}</p><div class="columns"><div><section class="section"><h2>Recently played</h2>${recents.length?recents.map(k=>`<div class="recent-row">${preview(k)}<div class="grow"><h3>${esc(state.games[k].name)}</h3><p>Last played ${when(s.results.find(r=>r.game===k).created_at).toLowerCase()}</p></div><a class="button" href="/games?game=${k}" data-link>Play again</a></div>`).join(''):'<div class="empty"><p>You have not played a game yet.</p><a href="/games" class="button" data-link>Explore the games</a></div>'}</section><section class="section"><h2>Your progress</h2>${statsTable()}</section><section class="section"><h2>Recent results</h2>${recentTable()}</section></div><aside class="rail"><section class="section"><h2>At a glance</h2><div class="stats-line"><span>Games played</span><strong>${s.total}</strong></div><div class="stats-line"><span>Games explored</span><strong>${s.explored} of 5</strong></div></section><section class="section"><h2>Top players</h2><label for="top-game">Game</label>${gameSelect('top-game')}<div id="top-list"></div><a class="small accent" href="/leaderboard" data-link>View leaderboard</a></section><section class="section"><h2>Find your next game</h2><p class="muted small">Explore the full arcade and try a new challenge.</p><a class="button" href="/games" data-link>Browse games</a></section></aside></div>`);
}
let rankGame='sudoku',rankPeriod='all';
function leaderboardView(){return shell('Leaderboard','Arcade',`<h1>Leaderboard</h1><p class="subtitle">Personal bests, ranked by game.</p><div class="filters"><div><label for="rank-game">Game</label>${gameSelect('rank-game',rankGame)}</div><div class="segmented" aria-label="Ranking period"><button data-period="all" aria-pressed="${rankPeriod==='all'}">All time</button><button data-period="week" aria-pressed="${rankPeriod==='week'}">This week</button></div></div><p class="hint" id="rank-explainer"></p><div id="rank-results"><div class="skeleton"></div><div class="skeleton"></div></div>`);}
async function loadRankings(){const version=routeVersion;const game=rankGame,period=rankPeriod;const target=$('#rank-results');$('#rank-explainer').textContent=['memory','sudoku'].includes(game)?(game==='sudoku'?'Less time ranks higher.':'Fewer moves rank higher.'):game==='tic-tac-toe'?'Computer-opponent wins qualify. Each player appears once; ties go to the earlier record.':game==='typing'?'Higher WPM ranks first. Accuracy is included in your saved record.':'Your highest score qualifies. Ties go to the earlier record.';
  try{const d=await api(`leaderboard?game=${game}&period=${period}`);if(version!==routeVersion||game!==rankGame||period!==rankPeriod)return;target.innerHTML=`${d.players.length?`<div class="table-wrap"><table><thead><tr><th>Rank</th><th>Player</th><th>${['memory','sudoku'].includes(game)?(game==='sudoku'?'Seconds':'Fewest moves'):game==='typing'?'WPM':'Best score'}</th><th>Achieved</th></tr></thead><tbody>${d.players.map(p=>`<tr ${p.you?'class="you"':''}><td class="rank-number">${String(p.rank).padStart(2,'0')}</td><td><a href="/players/${encodeURIComponent(p.username)}" data-link>${esc(p.display_name)}</a>${p.you?' <small class="accent">You</small>':''}</td><td class="mono">${p.score}</td><td>${when(p.created_at)}</td></tr>`).join('')}</tbody></table></div>`:'<div class="empty"><h2>No qualifying scores yet.</h2><p>Finish a round and enable leaderboard participation to appear here.</p></div>'}<div class="row between small muted" style="margin-top:15px"><span>Showing ${d.players.length} of ${d.total} players</span><span>This week starts Monday (UTC).</span></div><section class="position"><div><p class="eyebrow">Your position</p><strong>${d.position?d.position.rank+' of '+d.total:'Not ranked yet'}</strong></div><div><span class="small muted">Personal best</span><strong>${d.position?d.position.score:'No qualifying score'}</strong></div><a class="button primary" href="/games?game=${game}" data-link>Play ${esc(state.games[game].name)}</a></section><p class="hint">Only players who enable leaderboard participation appear here. Profiles may remain private. Sudoku scores use seconds across provider-assigned difficulties; these are casual rankings.</p>`;}
  catch(e){if(target.isConnected)target.innerHTML=`<p class="error">${esc(e.message)}</p><button id="retry-rank">Try again</button>`;}
}
function profileView(){const u=state.user,s=state.stats;return shell('Profile','Account',`<h1>Your profile</h1><div class="profile-header"><div class="avatar" aria-label="Default avatar">${esc(u.display_name[0].toUpperCase())}</div><div><h2>${esc(u.display_name)}</h2><p class="accent">@${esc(u.username)}</p><p class="small">Joined ${new Date(u.created_at*1000).toLocaleDateString(undefined,{month:'long',year:'numeric'})}</p></div><button id="edit-profile">Edit profile</button></div><div class="columns"><div><section class="section"><h2>Personal records</h2><p class="muted small">Your best result in each game.</p>${statsTable(true)}</section><section class="section"><h2>Recent activity</h2>${recentTable()}</section></div><aside class="rail"><section class="section"><h2>Player summary</h2><div class="stats-line"><span>Games played</span><strong>${s.total}</strong></div><div class="stats-line"><span>Games explored</span><strong>${s.explored} of 5</strong></div><div class="stats-line"><span>Favorite game</span><strong>${s.favorite?esc(state.games[s.favorite].name):'Not yet'}</strong></div></section><section class="section"><h2>Account details</h2><strong class="small">Email</strong><p style="overflow-wrap:anywhere">${esc(u.email)}<br><small class="muted">Visible only to you</small></p><strong class="small">Verification status</strong><p>Verified</p><a href="/settings" class="accent small" data-link>Manage account</a></section><section class="section"><h3>Profile visibility</h3><p>${u.settings.public_profile?'Public to signed-in players':'Private'}</p><a href="/settings" class="accent small" data-link>Change in Settings</a></section></aside></div>`);}
function toggle(key,label,help){const checked=state.user.settings[key];return `<div class="setting-row"><span>${label}</span><div><label class="toggle-label"><input type="checkbox" name="${key}" ${checked?'checked':''}><span data-toggle-label>${checked?'On':'Off'}</span><span class="small muted">${label}</span></label>${help?`<p class="hint">${help}</p>`:''}</div></div>`;}
function settingsView(){const u=state.user;return shell('Settings','Account',`<h1>Settings</h1><p class="subtitle">Make Infinitrix comfortable for you.</p><form id="settings-form"><div class="columns setting-columns"><div><section class="section"><h2>Account</h2><p class="small" style="overflow-wrap:anywhere">${esc(u.email)} <span class="accent">Verified</span></p><div class="row wrap"><button type="button" id="change-email">Change email</button><button type="button" id="change-password">Change password</button></div><p class="hint">${u.google_linked?'Google is linked.':'Google is not linked.'}</p><a class="small accent" href="/auth/google?link=true">${u.google_linked?'Link / verify Google':'Link Google account'}</a></section><section class="section"><h2>Display</h2><div class="setting-row"><label for="text_size">Text size</label><select name="text_size" id="text_size"><option value="standard" ${u.settings.text_size==='standard'?'selected':''}>Standard</option><option value="large" ${u.settings.text_size==='large'?'selected':''}>Large</option></select></div>${toggle('reduced_motion','Reduced motion','Limits nonessential movement. Game movement remains under your control.')}${toggle('visual_effects','Visual effects','Adds a subtle static accent to the brand. No flashing or animated backgrounds.')}</section><section class="section"><h2>Audio</h2>${toggle('sound','Sound','Click, move, answer and completion sounds. No autoplay.')}<div class="setting-row"><label for="volume">Volume</label><div><input name="volume" id="volume" type="range" min="0" max="100" value="${u.settings.volume}"><output for="volume" id="volume-value">${u.settings.volume} percent</output></div></div></section></div><div class="rail"><section class="section"><h2>Privacy</h2>${toggle('public_profile','Public profile','Allows signed-in players to see your display name, username, and join date. Your email stays private.')}${toggle('leaderboard','Leaderboard participation','Shows your display name, username, and qualifying scores.')}<p class="hint">Preferences apply to all five games.</p></section><section class="section"><h2>Legal</h2><div class="legal-links"><a href="/terms" data-link>Terms of Service</a><a href="/privacy" data-link>Privacy Policy</a></div></section><section class="section"><h2>Account actions</h2><button type="button" class="danger" id="delete-account">Delete account</button><p class="hint">You will be asked to confirm. Your account and results will be permanently deleted.</p></section></div></div><div class="settings-actions"><span class="hint">Changes apply after saving.</span><button type="reset">Cancel</button><button class="primary">Save changes</button></div>${formError}</form>`);}
function gamesView(){return shell('Games','Arcade',`<h1>Choose your next game.</h1><p class="subtitle">Our games. Yours to play.</p><div class="columns"><div><p class="eyebrow" id="game-number">01 / Selected game</p><h2 id="game-title">Sudoku</h2><section class="game-stage" aria-label="Game area"><div class="game-meta"><span id="game-score">Score: 0</span><span id="game-best">Best: none</span></div><div id="playfield" class="playfield"><div class="loading-game"><p>Loading the Python game engine.</p><div class="skeleton"></div><div class="skeleton short"></div><p class="hint">The first visit downloads PyScript. This can take a moment.</p></div></div></section><p id="game-message" class="game-message" role="status" aria-live="polite"></p><div class="game-controls"><button class="primary" id="game-start" disabled>Start game</button><button id="game-help">How to play</button><button id="game-pause" hidden>Pause</button><select id="game-option" aria-label="Game option" hidden></select><small id="game-instructions">Game controls will appear here.</small></div><div class="game-list" aria-label="Game library">${Object.entries(state.games).map(([key,g])=>`<button class="game-item" data-game="${key}" aria-pressed="${key===currentGame}">${preview(key)}<span class="grow"><strong>${esc(g.name)}</strong><small>${esc(g.genre)} / ${esc(g.description)}</small></span><span>Play</span></button>`).join('')}</div></div><aside class="rail"><section class="section"><h2>Leaderboard</h2><div id="game-top"></div><a href="/leaderboard" class="small accent" data-link>View all rankings</a></section><section class="section"><h2>Your progress</h2><div class="stats-line"><span>Games played</span><strong>${state.stats.total}</strong></div><div class="stats-line"><span>Personal best</span><strong id="side-best">No record yet</strong></div></section><section class="section"><h2>Display</h2><div class="stats-line small"><span>Reduced motion</span><strong>${state.user.settings.reduced_motion?'On':'Off'}</strong></div><div class="stats-line small"><span>Visual effects</span><strong>${state.user.settings.visual_effects?'On':'Off'}</strong></div><p class="hint">No flashing, pulsing, or screen shake. Start each round when you are ready.</p><a class="accent small" href="/settings" data-link>Display preferences</a></section></aside></div>`);}
const legal={terms:`<h1>Terms of Service</h1><p class="subtitle">Infinitrix student project / Version 1</p><h2>Using the arcade</h2><p>Infinitrix is an educational browser arcade. Keep your account credentials private, use a respectful display name, and play fairly. Do not automate scores, exploit the service, or access another person's account.</p><h2>Accounts and records</h2><p>Email accounts require verification. Google sign-in is optional. Scores belong to the account used during play. Leaderboards are for casual play and have no prizes or monetary value.</p><h2>Availability</h2><p>This student project is provided as available. Updates, maintenance, or database resets may interrupt access or affect saved records. Keep a backup of anything your team needs for assessment.</p><h2>Your choices</h2><p>You can change your preferences, hide your profile, opt out of the leaderboard, or delete your account in Settings.</p><h2>Project operator</h2><p>This installation is operated by the student team hosting it. Contact that team through your class or project repository for support. Before public deployment, the team must add its operator name and support contact and review these terms for its intended audience.</p><h2>Third-party services</h2><p>Optional Google sign-in is subject to Google's terms. External trivia comes from <a href="https://opentdb.com/" target="_blank" rel="noopener">Open Trivia DB</a> under <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">CC BY-SA 4.0</a>. Games show provider errors when external content is unavailable. Dictionary data and Pokémon content may carry their own licenses and rights; preserve provider attribution and review their terms before publishing.</p>`,privacy:`<h1>Privacy Policy</h1><p class="subtitle">Infinitrix student project / Version 1</p><h2>What this installation stores</h2><p>Your display name, username, email, salted password hash (for email accounts), verification status, join date, preferences, game records, and temporary game data are stored in SQLite on the operator's server. Google sign-in additionally stores your Google account identifier. Infinitrix never receives your Google password.</p><h2>How the data is used</h2><p>These records support authentication, saved progress, and optional rankings. The default avatar is the first letter of your display name. No advertising or analytics trackers are included.</p><h2>Visibility</h2><p>Email addresses are private. A public profile shows your display name, username, and join date to signed-in players. Leaderboard participation separately exposes your display name, username, and qualifying scores to signed-in players.</p><h2>Sessions and security</h2><p>An essential HTTP-only session cookie keeps you signed in for up to eight hours. Security rate limits store keyed identifiers derived from network addresses rather than raw addresses. The hosting server may keep operational access logs according to its own configuration.</p><h2>Email and external services</h2><p>Your configured mail provider receives the destination address and verification message. Google processes its sign-in flow if you choose it. Game requests go from the server to Open Trivia DB, Deck of Cards API, Dosuku, Free Dictionary API, and PokéAPI without your account details. Pokémon sprites load from the image host provided by PokéAPI. PyScript's public CDN receives your browser's network request when the Python game engine loads.</p><h2>Retention and deletion</h2><p>Account records remain until you delete your account or the operator removes them. Deletion removes the live account, sessions, challenges, game runs, and results. Operator backups and local development mail logs must be managed separately. Temporary security records are pruned during requests.</p><h2>Local development mode</h2><p>When console email mode is enabled, verification codes and destination addresses are written to a local mailbox log instead of being emailed. Use this only on a private development computer. Do not publish or commit that log.</p><h2>Questions and public deployment</h2><p>Contact the student team operating this installation through your class or project repository. Before public deployment, the operator must add its identity, support contact, actual retention periods, and any hosting-specific disclosures, then review this policy for its users.</p>`};
function modal(title,content){const el=$('#modal');el.innerHTML=`<button class="dialog-close" aria-label="Close dialog" type="button">Close</button><h2 id="modal-title">${esc(title)}</h2>${content}`;el.showModal();$('.dialog-close',el).onclick=()=>el.close();bindForms(el);}
function editProfile(){modal('Edit profile',`<p class="hint">Your avatar uses the first letter of your display name.</p><form data-api="profile">${field('Display name','display_name','text','','maxlength="50"')}${field('Username','username','text','','pattern="[a-z0-9_]{3,24}" title="Use 3 to 24 lowercase letters, numbers, or underscores. No spaces." maxlength="24"')}${formError}<button class="primary">Save profile</button></form>`);$('#display_name').value=state.user.display_name;$('#username').value=state.user.username;}
function changePassword(){modal('Change password',`<form data-api="change-password">${field('Current password','current_password','password','','autocomplete="current-password"')}${field('New password','password','password','At least 12 characters','minlength="12" maxlength="128" autocomplete="new-password"')}${formError}<button class="primary">Change password</button></form><p class="hint">Google-only account? <a href="/forgot-password" data-link>Use password recovery</a> to set a password.</p>`);}
function changeEmail(){modal('Change email',`<p class="hint">We will send a code to the new address. Your email changes only after verification.</p><form data-api="change-email">${field('New email','email','email','you@example.com','autocomplete="email"')}${field('Current password','password','password','','autocomplete="current-password"')}${formError}<button class="primary">Send verification code</button></form>`);}
function deleteAccount(){modal('Delete your account?',`<p>This permanently deletes your account and saved results from the live database.</p>${!state.user.has_password?'<p class="hint">Google-only accounts: <a href="/auth/google?link=true">verify Google</a> first, then return here within five minutes.</p>':''}<form data-api="delete-account">${field('Type DELETE to confirm','confirmation','text','DELETE','pattern="DELETE"')}${state.user.has_password?field('Current password','password','password','','autocomplete="current-password"'):''}${formError}<button class="danger">Permanently delete account</button></form>`);}
function bindForms(root=document){root.querySelectorAll('form[data-api]').forEach(form=>form.onsubmit=async event=>{event.preventDefault();const error=$('[data-error]',form),button=$('button[type=submit],button.primary,button.danger',form);error.hidden=true;button.disabled=true;try{const d=await api(form.dataset.api,Object.fromEntries(new FormData(form)));await session();$('#modal').close();if(d.message)notify(d.message);if(d.next)go(d.next);else render();}catch(e){error.textContent=e.message;error.hidden=false;}finally{button.disabled=false;}});}
function bind(){bindForms();for(const id of ['logout','mobile-logout'])if(document.getElementById(id))document.getElementById(id).onclick=async()=>{try{cleanupMedia();await api('logout',{});await session();go('/login');}catch(e){notify(e.message);}};
  if($('#resend'))$('#resend').onclick=async e=>{e.target.disabled=true;try{const d=await api('resend',{});await session();notify(d.message);}catch(err){notify(err.message);}finally{e.target.disabled=false;}};
  if($('#top-game')){$('#top-game').onchange=e=>smallLeaderboard(e.target.value);smallLeaderboard();}
  if($('#rank-game')){$('#rank-game').onchange=e=>{rankGame=e.target.value;loadRankings();};document.querySelectorAll('[data-period]').forEach(b=>b.onclick=()=>{rankPeriod=b.dataset.period;document.querySelectorAll('[data-period]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));loadRankings();});loadRankings();}
  if($('#edit-profile'))$('#edit-profile').onclick=editProfile;
  if($('#settings-form')){
    $('#change-email').onclick=changeEmail;$('#change-password').onclick=changePassword;$('#delete-account').onclick=deleteAccount;
    const form=$('#settings-form');const update=()=>{form.querySelectorAll('input[type=checkbox]').forEach(x=>x.nextElementSibling.textContent=x.checked?'On':'Off');$('#volume-value').textContent=$('#volume').value+' percent';};
    form.oninput=update;form.onreset=()=>setTimeout(update,0);
    form.onsubmit=async e=>{e.preventDefault();const button=$('button.primary',form),error=$('[data-error]',form);button.disabled=true;error.hidden=true;const data={text_size:form.elements.text_size.value,volume:Number(form.elements.volume.value)};for(const k of ['reduced_motion','visual_effects','sound','public_profile','leaderboard'])data[k]=form.elements[k].checked;try{const d=await api('settings',data);await session();notify(d.message);render();}catch(err){error.textContent=err.message;error.hidden=false;}finally{button.disabled=false;}};
  }
  if(location.pathname==='/games')bindGames();
}
function go(path){cleanupMedia();$('#modal').close();history.pushState({},'',path);render();}
window.addEventListener('popstate',()=>{cleanupMedia();if(window.arcadeLeave)window.arcadeLeave();render();});
document.addEventListener('click',e=>{const a=e.target.closest('a[data-link]');if(a&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&e.button===0){e.preventDefault();cleanupMedia();if(window.arcadeLeave)window.arcadeLeave();go(a.getAttribute('href'));}if(e.target.id==='retry-rank')loadRankings();});
async function render(){
  const version=++routeVersion,path=location.pathname;
  cleanupMedia();
  if(window.arcadeLeave)window.arcadeLeave();
  document.title=(path.split('/')[1]||'Infinitrix').replaceAll('-',' ')+' / Infinitrix';
  const legalKey=path.slice(1);
  if(legal[legalKey]){$('#app').innerHTML=state.user?shell(legalKey==='terms'?'Terms of Service':'Privacy Policy','Legal',`<article class="legal-page">${legal[legalKey]}</article>`):`<header class="auth-header">${brand()}<a href="/login" data-link>Back to log in</a></header><main id="main" class="legal-page" style="padding:40px 24px;margin:auto">${legal[legalKey]}</main>${footer(true)}`;bind();return;}
  const auth=['/login','/signup','/verify','/forgot-password','/reset-password'].includes(path);
  if(auth){if(state.user&&['/login','/signup'].includes(path)){go('/dashboard');return;}$('#app').innerHTML=authView(path);bind();return;}
  if(!state.user){go('/login');return;}
  if(path==='/'){go('/dashboard');return;}
  $('#app').innerHTML=shell('Loading','Arcade','<h1>Loading your records.</h1><div class="skeleton"></div><div class="skeleton short"></div>');
  try{
    if(['/dashboard','/profile','/games'].includes(path))state.stats=await api('stats');
    if(version!==routeVersion)return;
    let content;
    if(path==='/dashboard')content=dashboard();else if(path==='/profile')content=profileView();else if(path==='/settings')content=settingsView();else if(path==='/leaderboard')content=leaderboardView();else if(path==='/arcade'){content=extrasView();}else if(path==='/media'){content=shortsView();}else if(path==='/games'){
      const query=new URLSearchParams(location.search).get('game');if(query&&state.games[query])currentGame=query;content=gamesView();
    }else if(path.startsWith('/players/')){
      try{const p=await api('players/'+encodeURIComponent(decodeURIComponent(path.split('/')[2])));content=shell('Player profile','Community',`<h1>${esc(p.display_name)}</h1><p class="accent">@${esc(p.username)}</p><p class="muted">Joined ${date(p.created_at)}</p><p>This player shares their profile identity. Game records remain private.</p><a class="button" href="/leaderboard" data-link>Back to leaderboard</a>`);}catch(e){content=shell('Player profile','Community',`<h1>This profile is private.</h1><p class="muted">${esc(e.message)}</p><a class="button" href="/leaderboard" data-link>Back to leaderboard</a>`);}
    }else content=shell('Page not found','Arcade','<h1>Page not found.</h1><a href="/dashboard" class="button" data-link>Go to dashboard</a>');
    if(version!==routeVersion)return;$('#app').innerHTML=content;bind();if(path==='/media')initShortsFeed();window.scrollTo(0,0);
  }catch(e){if(version!==routeVersion)return;$('#app').innerHTML=shell('Connection','Arcade',`<h1>Could not load this page.</h1><p class="error">${esc(e.message)}</p><button id="retry-page">Try again</button>`);bind($('#retry-page').onclick=render);}
}
window.gameAPI=async (path,json)=>JSON.stringify(await api(path,JSON.parse(json)));
let audioContext;
function unlockAudio(){if(!state.user?.settings.sound)return;try{audioContext ||= new (window.AudioContext||window.webkitAudioContext)();if(audioContext.state==='suspended')audioContext.resume().catch(()=>{});}catch{}}
window.gameSound=(kind='success')=>{
 if(!state.user?.settings.sound||document.hidden)return;unlockAudio();const ctx=audioContext;if(!ctx||ctx.state!=='running')return;
 const notes={click:[520],input:[400],start:[330,440],success:[523,659,784],correct:[660,880],wrong:[220,180],match:[600,800],flip:[440],error:[180]};
 const volume=Math.max(0,Math.min(100,Number(state.user.settings.volume)||0))/100;
 (notes[kind]||notes.click).forEach((freq,i)=>{const o=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime+i*.075;o.type='sine';o.frequency.value=freq;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(volume*.055,t+.006);g.gain.exponentialRampToValueAtTime(.0001,t+.065);o.connect(g);g.connect(ctx.destination);o.start(t);o.stop(t+.075);o.onended=()=>{o.disconnect();g.disconnect();};});
};
document.addEventListener('pointerdown',unlockAudio,{passive:true});document.addEventListener('keydown',unlockAudio);
document.addEventListener('click',e=>{if(e.target.closest('#toggle-sound')){state.user.settings.sound=!state.user.settings.sound;document.querySelectorAll('#toggle-sound').forEach(b=>{b.textContent='Sound: '+(state.user.settings.sound?'on':'off');b.setAttribute('aria-pressed',state.user.settings.sound);});window.gameSound('click');api('settings',state.user.settings).catch(e=>notify(e.message));return;}if(e.target.closest('button,a,select')&&!e.target.closest('[data-ext-tile],[data-ext-answer],#ext-check'))window.gameSound('click');});
document.addEventListener('input',e=>{if(e.target.matches('[data-cell]')&&/^[1-9]$/.test(e.target.value))window.gameSound('input');});
window.gameSaved=async()=>{try{state.stats=await api('stats');if(location.pathname==='/games'){$('#side-best').textContent=metric(currentGame,state.stats.records[currentGame]);$('#game-best').textContent='Best: '+metric(currentGame,state.stats.records[currentGame]);smallLeaderboard(currentGame,'game-top');}}catch(e){notify(e.message);}};
window.gameStarted=()=>window.gameSound('start');
function loadPython(){
  if(window.arcadeSelect)return Promise.resolve();
  if(gameLoader)return gameLoader;
  gameLoader=new Promise((resolve,reject)=>{
    let complete=false;
    const ready=()=>{complete=true;clearTimeout(timeout);resolve();};
    window.pythonArcadeReady=ready;
    const failed=()=>{if(complete)return;complete=true;clearTimeout(timeout);gameLoader=null;reject(new Error('The Python game engine could not load. Check your internet connection and allow pyscript.net and cdn.jsdelivr.net, then reload.'));};
    const timeout=setTimeout(failed,90000);
    const core=document.createElement('script');core.type='module';core.src='https://pyscript.net/releases/2026.7.3/core.js';core.onerror=failed;
    const py=document.createElement('script');py.type='py';py.src='/static/python/arcade.py';py.setAttribute('config','/static/python/pyscript.json');py.onerror=failed;
    document.head.append(core);document.body.append(py);
  });return gameLoader;
}
function selectGame(key){currentGame=key;const g=state.games[key];document.querySelectorAll('[data-game]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.game===key)));$('#game-title').textContent=g.name;$('#game-number').textContent=String(Object.keys(state.games).indexOf(key)+1).padStart(2,'0')+' / Selected game';$('#game-best').textContent='Best: '+metric(key,state.stats.records[key]);$('#side-best').textContent=metric(key,state.stats.records[key]);smallLeaderboard(key,'game-top');if(window.arcadeSelect)window.arcadeSelect(key);}
async function bindGames(){
  document.querySelectorAll('[data-game]').forEach(b=>b.onclick=()=>selectGame(b.dataset.game));
  $('#game-help').onclick=()=>modal('How to play','<p>Start a round to request content from the named external API. Memory: match pairs and press Continue after a mismatch. Sudoku: fill every empty cell, then check the board. Other games: choose an answer and press Next. Finish a round to save your score.</p>');
  try{await loadPython();if(location.pathname!=='/games')return;selectGame(currentGame);$('#game-start').disabled=false;}
  catch(e){if(location.pathname==='/games'){$('#playfield').innerHTML=`<p class="error">${esc(e.message)}</p><button id="reload-engine">Reload page</button>`;$('#reload-engine').onclick=()=>location.reload();}}
}
(async()=>{try{await session();const notice=new URLSearchParams(location.search).get('notice');if(notice)notify(notice);await render();}catch(e){$('#app').innerHTML=`<main id="main" class="boot"><h1>Infinitrix is offline.</h1><p>${esc(e.message)}</p><button id="reload">Try again</button></main>`;$('#reload').onclick=()=>location.reload();}})();

function extrasView(){
 const key=new URLSearchParams(location.search).get('game');
 const items={bird:['Clumsy Bird','Tap or Space to fly between pipes.'],platformer:['Pixel Platformer','Collect coins. Move with arrows and jump with Space, or use touch buttons.']};
 const selected=items[key];
 return shell('Arcade extras','Arcade',`<h1>More ways to play.</h1><p class="subtitle">Independent HTML5 games. Play here, inside Infinitrix.</p><div class="game-list">${Object.entries(items).map(([id,g])=>`<a class="game-item" href="/arcade?game=${id}" data-link><strong>${g[0]}</strong><span>${g[1]}</span></a>`).join('')}</div>${selected?`<h2>${selected[0]}</h2><p>${selected[1]} Sound starts off; enable it inside the game. Restart reloads the game.</p><a class="button" href="/arcade?game=${key}" data-link>Restart game</a><div class="vendor-wrap"><iframe title="${selected[0]}" src="/static/vendor/${key}/index.html" sandbox="allow-scripts allow-same-origin" allow="autoplay; fullscreen" allowfullscreen></iframe></div>`:'<p>Choose a game to begin.</p>'}<p class="hint">These games do not submit scores to the API-game leaderboard. Platformer needs access to the jsDelivr engine CDN.</p><details><summary>Game credits and source</summary><p>Clumsy Bird by Ellison Leão, GPL-3.0. Platformer tutorial by the melonJS contributors, MIT code; included assets retain their own notices. Read THIRD_PARTY_GAMES.md in the project for credits, modifications, and source files.</p></details>`);
}

function shortsView(){
  return shell('Media','Media',`
    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.75rem;margin-bottom:1rem;">
      <div>
        <h1>Media Hub</h1>
        <p class="subtitle">Switch between randomized YouTube videos and random music tracks.</p>
      </div>
      <div style="display:flex;gap:0.5rem;">
        <button id="tab-media-videos" class="button" type="button">Videos</button>
        <button id="tab-media-sounds" class="button secondary" type="button">Music</button>
        <button id="refresh-shorts" class="button" type="button">Randomize Feed</button>
      </div>
    </div>
    <div id="media-videos-panel">
      <div id="shorts-container"><div class="skeleton"></div><div class="skeleton short"></div></div>
    </div>
    <div id="media-sounds-panel" style="display:none;flex-direction:column;gap:1.25rem;max-width:720px;margin:0 auto;width:100%;">
      <section style="width:100%;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.5rem;margin-bottom:0.75rem;">
          <div>
            <h2 style="font-size:1.2rem;margin:0;color:#ff0000;">🎵 YouTube Music Tracks</h2>
            <p id="music-active-title" class="muted small" style="margin:0.15rem 0 0;">Loading music track...</p>
          </div>
          <button id="music-random" class="button secondary" type="button">Random Track</button>
        </div>
        <div id="music-presets" style="display:flex;gap:0.4rem;flex-wrap:wrap;margin-bottom:0.75rem;"></div>
        <div style="border-radius:12px;overflow:hidden;background:#111827;padding:0.5rem;">
          <iframe
            id="music-frame"
            style="border-radius:12px;width:100%;height:352px;border:none;background:#000;"
            src="https://www.youtube.com/embed/JdFKzUuvoHU?enablejsapi=1"
            title="Music Player"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowfullscreen>
          </iframe>
        </div>
      </section>
    </div>
  `);
}

function renderShortMedia(v){
  if(v.youtube_id){
    return `<iframe src="https://www.youtube.com/embed/${esc(v.youtube_id)}?enablejsapi=1&autoplay=0&controls=1" title="${esc(v.title)}" style="width:100%;height:315px;border:none;border-radius:8px;background:#000;" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>`;
  }
  return `<div class="empty">Unable to load YouTube player.</div>`;
}

function setupMediaTabs(){
  const videosTab = document.getElementById('tab-media-videos');
  const soundsTab = document.getElementById('tab-media-sounds');
  const videosPanel = document.getElementById('media-videos-panel');
  const soundsPanel = document.getElementById('media-sounds-panel');
  const randomizeBtn = document.getElementById('refresh-shorts');

  if(!videosTab || !soundsTab || !videosPanel || !soundsPanel) return;

  videosTab.onclick = () => {
    videosPanel.style.display = '';
    soundsPanel.style.display = 'none';
    videosTab.classList.remove('secondary');
    soundsTab.classList.add('secondary');
    if(randomizeBtn) randomizeBtn.style.display = '';
  };

  soundsTab.onclick = () => {
    videosPanel.style.display = 'none';
    soundsPanel.style.display = 'flex';
    soundsTab.classList.remove('secondary');
    videosTab.classList.add('secondary');
    if(randomizeBtn) randomizeBtn.style.display = 'none';
  };
}

async function loadRandomMusicTrack(autoplay = true) {
  const frame = document.getElementById('music-frame');
  const titleEl = document.getElementById('music-active-title');
  if(!frame) return;

  try {
    const res = await fetch('/api/music/random?_=' + Date.now(), {
      credentials: 'same-origin',
      cache: 'no-store'
    });
    const data = await res.json();
    const track = data.track;
    if(track && track.youtube_id){
      const vid = encodeURIComponent(track.youtube_id);
      const auto = autoplay ? '&autoplay=1' : '&autoplay=0';
      frame.src = `https://www.youtube.com/embed/${vid}?enablejsapi=1${auto}`;
      if(titleEl){
        titleEl.textContent = `${track.title || 'Track'} (${track.tag || 'YouTube Music • Track'})`;
      }
    }
  } catch(e) {
    console.error('Failed to load random track:', e);
  }
}

function setupMusicSection(){
  const randomBtn = document.getElementById('music-random');
  if(randomBtn){
    randomBtn.onclick = () => loadRandomMusicTrack(true);
  }
  loadRandomMusicTrack(false);
}

async function initShortsFeed(){
  setupMediaTabs();
  setupMusicSection();

  const container = document.getElementById('shorts-container');
  const refreshBtn = document.getElementById('refresh-shorts');
  if(refreshBtn){
    refreshBtn.onclick = () => initShortsFeed();
  }
  if(!container) return;

  container.innerHTML = '<div class="skeleton"></div><div class="skeleton short"></div>';
  try{
    const res = await fetch('/api/videos?_=' + Date.now(), {
      credentials: 'same-origin',
      cache: 'no-store'
    });
    const data = await res.json();
    const videos = (data.videos || []).filter(v => Boolean(v.youtube_id)).slice(0, 3);
    if(!videos.length){
      container.innerHTML = '<div class="empty">No videos found.</div>';
      return;
    }
    container.innerHTML = `
      <div style="display:grid;gap:1.5rem;max-width:640px;margin:0 auto;">
        ${videos.map(v => `
          <article class="short-card" style="border-radius:12px;background:#111827;color:#fff;padding:0.75rem;">
            ${renderShortMedia(v)}
            <p style="margin-top:0.5rem;font-weight:600;">${esc(v.title)}</p>
          </article>
        `).join('')}
      </div>
    `;
  }catch(e){
    container.innerHTML = `<p class="error">${esc(e.message)}</p>`;
  }
}
