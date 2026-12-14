'use strict';

// Shared by the stand-alone preview and the game. Only the active scene runs.
const effects = (() => {
const get = id => document.getElementById(id);
const camera = get('camera'), pause = get('pause'), quality = get('quality');
const weather = get('weather').getContext('2d');
const steam = get('steam').getContext('2d');
const lamp = document.querySelector('.lamp'), lantern = document.querySelector('.window');
let scene = -1, age = 0, paused = false, light = false;
let last = 0, next = 0, frame, transition = null, update = null;

function ease(t) {
  t = Math.max(0, Math.min(1, t));
  return t*t*(3-2*t);
}

// Lamps and windows in the eight wagon paintings, then the open safe.
const lights = [
      [[756,162]],
      [[180,177],[341,187],[610,186],[735,203]],
      [[250,228],[306,227],[365,228],[426,227],[483,226],[541,227],[600,227],[659,227]],
      [[613,151]],
      [[282,200],[438,88],[517,88],[660,200],[755,171]],
      [[649,185]],
      [[391,191],[605,191]],
      [[75,180],[264,193],[450,193],[732,193],[888,180]],
      [[415,329],[468,89],[392,35]]
    ];

// Coordinates are in a 960 × 540 reference frame, independent of display DPI.
function resize() {
  for (const ctx of [weather, steam]) {
    const scale = light ? .5 : 1;
    ctx.canvas.width = 960 * scale;
    ctx.canvas.height = 540 * scale;
    ctx.scale(scale, scale);
  }
}

// Bake soft, irregular puffs once. Each frame only composites small sprites.
function sprite(color, cloud = false) {
  const tile = document.createElement('canvas');
  tile.width = tile.height = 128;
  const ctx = tile.getContext('2d');
  const count = cloud ? 38 : 1;
  for (let i = 0; i < count; i++) {
    const a = i * 2.4, d = 32 * Math.sqrt(i / count);
    const x = 64 + d * Math.cos(a), y = 64 + d * Math.sin(a);
    const r = cloud ? 18 + 13 * Math.random() : 64;
    const g = ctx.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0, color);
    g.addColorStop(.42, color + (cloud ? 'aa' : '42'));
    g.addColorStop(1, color + '00');
    ctx.fillStyle = g;
    ctx.fillRect(x-r,y-r,2*r,2*r);
  }
  return tile;
}
const smoke = sprite('#301c19', true), mist = sprite('#ffe4c7', true);
const gold = sprite('#ff9a2e'), white = sprite('#fff3ac');
const motes = Array.from({length: 120}, () => [Math.random(), Math.random(), Math.random()]);
const snow = sprite('#f5fbff');
const festiveLights = {
  ridge: [[715,128],[742,128],[774,128],[806,128],[829,126],[864,125]],
  bridge: [[835,37],[894,50],[751,36],[599,25],[785,305],[883,201],[527,99]],
  platform: [[25,77],[72,44],[165,456],[66,338],[107,405],[139,9]],
};
let winter = null, wagon = 1;

function snowfall(ctx, t) {
  ctx.globalCompositeOperation = 'lighter';
  for (const [x,y] of festiveLights[winter] || []) {
    const power = .52 + .32*Math.sin(2*t+x);
    draw(ctx,gold,x,y,50,50,power);
    draw(ctx,white,x,y,9,9,power);
  }
  ctx.globalCompositeOperation = 'source-over';
  const count = scene === 'pass' ? 22 + 12 * wagon : motes.length;
  for (let i=0; i<(light ? Math.floor(count*.4) : count); i++) {
    const [u,v,z] = motes[i];
    const x = (u*1020 + t*(15+34*z))%1020 - 30 + 14*Math.sin(t+v*60);
    const y = (v*580 + t*(26+58*z))%580 - 20;
    const size = 3+z*z*10;
    draw(ctx,snow,x,y,size,size,.55+.4*z);
  }
  ctx.globalAlpha = 1;
}

function draw(ctx, tile, x, y, w, h, alpha) {
  ctx.globalAlpha = alpha;
  ctx.drawImage(tile, x-w/2, y-h/2, w, h);
}

// Эпизоды идут на тех же часах, что погоня, снег и пауза.
function episodeWeather(ctx, t) {
  if ([2,6,7].includes(wagon)) snowfall(ctx,t);
  const power = .7 + .12*Math.sin(6*t) + .08*Math.sin(13*t);
  ctx.globalCompositeOperation = 'lighter';
  if (wagon === 1 || wagon === 4 || wagon === 5) {
    const [x,y] = wagon === 1 ? [224,76] : wagon === 4 ? [135,136] : [100,105];
    draw(ctx,gold,x,y,192,184,power*.62);
    draw(ctx,white,x,y,26,54,power*.8);
  } else if (wagon === 6) {
    draw(ctx,white,255,203,210,210,.48*ease((t-1)/.4));
  } else if (wagon === 7) {
    draw(ctx,gold,810,302,215,170,power);
    draw(ctx,white,810,302,328,8,power*.62);
  } else if (wagon === 3 || wagon === 8) {
    const vault = wagon === 8;
    for (let i=0; i<(light ? 23 : 65); i++) {
      const [u,v,z] = motes[i];
      const p = (u + t*(.23 + z*.32))%1;
      const x = vault ? 480+(v-.5)*(240+p*450) : 229+p*(172+v*285);
      const y = (vault ? 350 : 191) - p*(140+z*215);
      draw(ctx,gold,x,y,6+z*13,5+z*9,Math.sin(p*Math.PI));
      draw(ctx,white,x,y,5,5,Math.sin(p*Math.PI));
    }
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
}

function atmosphere(t) {
  const ctx = weather;
  ctx.clearRect(0,0,960,540);
  if (scene === 'episode') return episodeWeather(ctx,t);
  if (winter || scene === 'pass') return snowfall(ctx,t);
  if (scene === 'saloon') return;
  if (scene === 1) {
    const count = light ? 12 : 24;
    for (let i = 0; i < count; i++) {
      const p = (i/count + t/6) % 1;
      const size = 55 + 154*p;
      draw(ctx, smoke, 662-402*p*p, 65-56*Math.sin(p*3.9)+33*p+10*Math.sin(13*p+t),
        size*1.35, size, .33*(1-p)*24/count);
      const q = (i/count + t/3.4) % 1;
      draw(ctx, mist, 548-225*q, 321-36*q+12*Math.cos(i+q*5),
        51+92*q, 23+70*q, .16*Math.sin(Math.PI*q)*24/count);
    }
  }
  ctx.globalCompositeOperation = 'lighter';
  const flicker = .82 + .1*Math.sin(t*6) + .06*Math.sin(t*14);
  if (scene >= 2) {
    for (const [cx,cy] of lights[scene-2]) {
      const glow = .78+.18*Math.sin(t*4+cx)+.04*Math.sin(t*13);
      draw(ctx, gold,cx,cy,166,150,glow);
      draw(ctx, white,cx,cy,29,35,glow);
    }
    if (scene === 10) {
      for (let i=0; i<36; i++) {
        const [u,v,z] = motes[i];
        const p = (t*.23+u)%1;
        const x = 490+(v-.5)*(220+165*p), y = 350-p*(95+z*192);
        draw(ctx,white,x,y,10,10,.9*Math.sin(p*Math.PI));
      }
    }
  } else {
    const power = scene === 1 ? .82+.12*Math.sin(t*3) : .24+.7*ease(t/9);
    const x = scene === 1 ? 702 : 782, y = scene === 1 ? 126 : 264;
    const size = scene === 1 ? 155 : 40 + power*98;
    draw(ctx, gold,x,y,size,size,power*.85);
    draw(ctx, white,x,y,size*.25,size*.25,power);
    draw(ctx, gold,x,y,size*1.55,6,power*.45);
    if (scene === 1) {
      for (const [cx,cy,w] of [[505,192,69],[399,230,74],[340,241,52],[293,249,39],[254,253,35],[220,255,30]]) {
        draw(ctx,gold,cx,cy,w*1.55,w*.87,flicker*.48);
      }
    } else {
      lamp.style.opacity = flicker;
      lantern.style.opacity = .63+.14*Math.sin(t*8);
    }
  }
  for (let i = 0; i < (light ? 46 : 120); i++) {
    const [u,v,z] = motes[i];
    const px = (u*1000+t*(6+19*z))%1000-20;
    const py = (v*580+t*(3+4*z))%580-20 + 9*Math.cos(t+u*56);
    const r = 2+z*z*6;
    draw(ctx,white,px,py,r,r,.47+.41*Math.sin(t*1.7+i));
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
}

function curtain(t) {
  steam.clearRect(0,0,960,540);
  const amount = ease(t/.8)*(1-ease((t-.91)/1.03));
  steam.fillStyle = '#f5deca';
  steam.globalAlpha = ease((amount-.47)/.53);
  steam.fillRect(0,0,960,540);
  for (let i=0; i<18; i++) {
    const x = (i%6)*209-65+70*Math.sin(i+t*2);
    const y = 730-(240+Math.floor(i/6)*265)*ease(t/.86)-420*ease((t-.86)/1.2);
    draw(steam,mist,x,y,590,540,amount*.8);
  }
  steam.globalAlpha = 1;
}


function show(id, src, withSteam = false, festiveCover = null, number = 1) {
  wagon = number;
  winter = festiveCover;
  scene = id;
  age = 0;
  camera.classList.toggle('station', id === 0 && !winter);
  camera.classList.toggle('arrival', id === 1);
  camera.classList.toggle('second-frame', id === 'episode' && number % 2 === 0);
  get('land').src = src;
  if (!winter && typeof id === 'number') get('front').src = src;
  transition = withSteam && !paused ? .85 : null;
  steam.canvas.hidden = transition === null;
  paint();
}

function paint() {
  if (scene < 0) return;
  const zoom = scene === 'saloon' ? 0 : 1-Math.exp(-age/7);
  camera.style.transform = 'scale(' + (1 + zoom*(scene === 1 ? .105 : .065)) + ')';
  get('near').style.transform = 'scale(' + (1 + zoom*(scene === 1 ? .078 : .043)) + ')';
  atmosphere(age);
  if (transition !== null) curtain(transition);
}

function tick(now) {
  frame = requestAnimationFrame(tick);
  if (now < next-1) return;
  const dt = last ? Math.min((now-last)/1000,.1) : 0;
  last = now;
  next = (next && now-next < 1000/30 ? next : now) + 1000/30;
  age += dt;
  if (transition !== null) {
    transition += dt*1.9;
    if (transition >= 1.95) {
      transition = null;
      steam.canvas.hidden = true;
    }
  }
  paint();
  if (update) update(age, dt, paused);
}
let held = false;
function playback() {
  cancelAnimationFrame(frame);
  last = next = 0;
  if (!held && !paused && !document.hidden) frame = requestAnimationFrame(tick);
}
quality.onclick = () => {
  light = !light;
  quality.textContent = light ? 'Качество · Низкое' : 'Качество · Высокое';
  resize();
  paint();
  if (update) update(age, 0, paused);
};
pause.onclick = () => {
  paused = !paused;
  pause.title = paused ? 'Продолжить' : 'Пауза';
  pause.setAttribute('aria-label', pause.title);
  pause.querySelector('path').setAttribute('d', paused ? 'M4 3L13 8L4 13Z' : 'M5 2v12M11 2v12');
  paint();
  document.body.classList.toggle('still', paused);
  document.querySelector('.doors')?.classList.remove('opening');
  if (paused && transition !== null) {
    transition = null;
    steam.canvas.hidden = true;
  }
  if (update) update(age, 0, paused);
  playback();
};

resize();
document.addEventListener('visibilitychange', playback);
playback();
return {show, ease, curtain, onFrame(fn) { update = fn; }, hold(value) { held = value; playback(); }};
})();
