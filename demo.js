'use strict';
const action = document.getElementById('action');
const caption = document.querySelector('section');
const steam = document.getElementById('steam');
let scene = 0, crossing = null;
const pictures = ['img/start.jpg', 'img/map.jpg'].map(src => {
  const img = new Image();
  img.src = src;
  return img;
});


action.onclick = () => {
  action.disabled = true;
  crossing = 0;
  steam.hidden = false;
};

effects.onFrame((age, dt, paused) => {
  if (crossing !== null) {
    if (crossing < .85 && crossing+dt >= .85) {
      scene = 1-scene;
      age = 0;
      document.querySelector('main').classList.toggle('arrival', !!scene);
      document.querySelector('h1').textContent = scene ? 'Станция Заря' : 'Ограбление поезда';
      action.textContent = scene ? 'Смотреть сначала' : 'Начать ограбление';
      effects.show(scene, pictures[scene].src);
      steam.hidden = false;
    }
    crossing += dt;
    if (crossing >= 1.95) {
      crossing = null;
      steam.hidden = true;
    } else effects.curtain(crossing);
  }
  const reveal = effects.ease((age-.32)/1.35);
  caption.style.opacity = reveal;
  caption.style.transform = 'translateY(' + (1-reveal)*1.7 + 'em)';
  action.style.opacity = effects.ease((age-1.07)/.72);
  action.disabled = paused || crossing !== null || age < 1.45;
});

Promise.all(pictures.map(img => img.decode())).then(() => {
  effects.show(0, pictures[0].src);
  document.getElementById('pause').disabled = false;
}).catch(() => {
  caption.style.opacity = 1;
  caption.textContent = 'Не удалось открыть иллюстрации. Проверьте папку img рядом с demo.html.';
});
