'use strict';

// Индекс банды один и тот же на карте, в раздаче и в сохранённых командах.
const journey = (() => {
  const gangs = [
    ['Бандиты бэклога', '#922826', 'M4 28L22 8M8 24L9 15 18 5 28 3 26 13 21 14 22 17 16 22Z'],
    ['Дикие кавычки', '#145653', 'M5 17Q5 9 14 7L10 16H14V25H5ZM19 17Q19 9 28 7L24 16H28V25H19Z'],
    ['Золотые тире', '#844307', 'M3 16L8 11V14H24V11L29 16 24 21V18H8V21Z'],
    ['Ночные ревьюеры', '#503765', 'M4 5L16 10 28 5 26 21 16 28 6 21ZM9 14H13V18H9ZM19 14H23V18H19Z'],
    ['Ловцы опечаток', '#2e5027', 'M13 4A9 9 0 1 0 13 22A9 9 0 1 0 13 4M13 8A5 5 0 1 0 13 18A5 5 0 1 0 13 8M20 18L29 26 26 29 18 20Z'],
    ['Охотники за багами', '#25466b', 'M19 2L5 19H14L12 30 28 12H18Z'],
    ['Всадники правок', '#79204b', 'M4 28L6 21 21 6 26 11 11 26ZM23 4L25 2 30 7 28 9Z'],
    ['Мстители дедлайна', '#433329', 'M16 2L20 12 31 12 22 19 25 30 16 23 7 30 10 19 1 12 12 12Z']
  ];

  function mark(i) {
    return `<svg class="sigil" viewBox="0 0 32 32" aria-hidden="true"><path d="${gangs[i][2]}" fill="currentColor" stroke="currentColor" fill-rule="evenodd" stroke-linejoin="round"/></svg>`;
  }

  function back(i) {
    return `<div class="card-back" aria-hidden="true"><i>${mark(i)}</i></div>`;
  }

  function seat(names, i) {
    // Перемещение от центра стола к ячейке сетки, с учётом промежутков.
    const x = 1.5 - i % 4;
    const y = i < 4 ? .5 : -.5;
    const people = names.map(name => {
      const link = document.createElement('button');
      link.className = 'team-link';
      link.dataset.action = 'person-card';
      link.dataset.name = link.textContent = name;
      return `<li>${link.outerHTML}</li>`;
    }).join('');
    return `<article class="team" style="--ink:${gangs[i][1]};--x:${x};--y:${y};--i:${i}">
      ${back(i)}
      <div class="team-face">
        <h3><b>${i+1}</b>${gangs[i][0]}${mark(i)}</h3>
        ${people ? `<ul>${people}</ul>` : '<p>Нет игроков</p>'}
      </div>
    </article>`;
  }

  function table(count, teams) {
    const deck = gangs.map((_,i) => `<div style="--i:${i}">${back(i)}</div>`).join('');
    return `<section class="view view--draw ${teams ? 'dealt' : 'waiting'}">
      <h2>${teams ? 'Банды в сборе' : 'Жеребьёвка'}</h2>
      ${teams ? `<div id="teams" class="teams">${teams.map(seat).join('')}</div>` :
        `<div class="deck" aria-hidden="true">${deck}</div>
         <p>Игроков за столом — ${count}. У каждой банды свой вагон.</p>`}
      <div class="row">
        ${count ? `<button class="btn ${teams ? '' : 'btn--primary'}" data-action="draw-teams">${teams ? 'Пересдать карты' : 'Раздать карты'}</button>` :
          '<button class="btn btn--primary" data-action="back">Отметить участников</button>'}
        <button class="btn btn--primary" data-action="to-map" ${teams ? '' : 'disabled hidden'}>К поезду</button>
      </div>
    </section>`;
  }

  function lineup(n, names) {
    const [name, ink] = gangs[n-1];
    const buttons = names.map((person, index) => {
      const button = document.createElement('button');
      button.dataset.name = button.textContent = person;
      button.dataset.action = 'person-card';
      button.dataset.number = String(index + 1).padStart(2, '0');
      return button.outerHTML;
    }).join('');
    return `<section class="view view--lineup" style="--ink:${ink}">
      <article class="lineup">
        <header>Вагон ${n} ${mark(n-1)} Банда ${n}</header>
        <h2>${name}</h2>
        <div class="lineup__names">${buttons || '<p>В этой банде нет игроков</p>'}</div>
      </article>
      <div class="row">
        ${names.length ? '<button class="btn" data-action="show-posters">Показать листовки</button>' : ''}
        <button class="btn btn--primary" data-action="to-task">К игре &nbsp; →</button>
      </div>
    </section>`;
  }

  function coach([name, ink], i, n) {
    const done = i+1 < n;
    const active = i+1 === n;
    const bulbs = Array.from({length:21}, (_,j) =>
      `<i style="left:${5+j*4.5}%;top:${Math.abs(Math.sin(j*Math.PI/10))*6+8}%;animation-delay:-${j*.23}s"></i>`).join('');
    return `<div class="wagon ${done ? 'wagon--done' : active ? 'wagon--current' : ''}" style="--ink:${ink}"
        ${active ? 'aria-current="step"' : ''} aria-label="Вагон ${i+1}, ${name}${done ? ', пройден' : ''}">
      <div class="coach">
        ${[11.6,23.4,69.2,81].map(x => `<i class="wheel" style="left:${x}%"></i>`).join('')}
        ${done ? `<span class="pennant">${mark(i)}</span>` : ''}
        <div class="garland">${active || done ? bulbs : ''}</div>
        <div class="plate"><span class="wagon__num">${i+1}</span>${mark(i)}</div>
      </div>
    </div>`;
  }

  function route(n, chapter, boarding, traveling) {
    const [name, ink] = gangs[n-1];
    // Нумерация идёт от хвоста к паровозу. CSS разворачивает весь состав.
    const fromEngine = gangs.length - n;
    const coaches = gangs.map((gang,i) => coach(gang,i,n)).reverse();
    const steps = gangs.map((g,i) => `<li class="${i+1<n ? 'past' : i+1===n ? 'present' : ''}" title="${g[0]}">${i+1}</li>`).join('');
    return `<section class="view view--map" style="--index:${fromEngine};--ink:${ink}">
      <div class="map__head">
        <h2>${boarding ? 'Банды в сборе' : mark(n-1) + name}</h2>
        <p>${boarding ? 'Головной вагон' : 'Вагон ' + n + ' · ' + chapter}</p>
      </div>
      <div class="railway">
        <div class="track"></div>
        <div class="train">
          <div class="engine" aria-hidden="true"><i></i><i></i><i></i></div>
          ${coaches.join('')}
        </div>
      </div>
      <div class="map-controls">
        ${traveling ? '<span></span>' : '<button class="btn" data-action="to-final">К финалу</button>'}
        <ol aria-label="Вагоны">${steps}</ol>
        ${traveling ? '<button class="btn" data-action="skip-ride">Пропустить · пробел</button>' :
          `<button class="btn btn--primary" data-action="to-story">${boarding ? 'В головной вагон' : 'К вагону'}</button>`}
      </div>
    </section>`;
  }

  return { table, route, lineup, gangName: n => gangs[n-1][0] };
})();
