/*
 * WI Birds: "Who's around", the sticker shelf under the yard.
 *
 * Three tabs of tiles: the critters that visit in the season and time on
 * screen, the plants and other parts of the yard (things.js), and the
 * critters of other seasons and times. Clicking a tile, or a critter in the
 * yard, opens its card under that row: what it is, when it comes, a button
 * to call one in and the scenes it stars in.
 *
 * The list and the yard keep in step: tiles light up while their critter is
 * in the yard, and clicking a tile puts an arrow over the critter until the
 * next click elsewhere. Full screen has no room for the list, so there small
 * cards show who is on screen.
 *
 * engine.js calls WIBirds.list.update() when the season, time or pictures
 * change, and WIBirds.list.show(def) when a critter is clicked. While a card
 * is open (WIBirds.list.cardOpen()) the yard doesn't wander off by itself.
 */
(function () {
	'use strict';

	var WIB = window.WIBirds, E = WIB && WIB.engine;
	var shelf = document.getElementById('birdfeeder-who');
	if (!E || !shelf) return;
	var Y = WIB.yard;
	var stage = document.querySelector('.birdfeeder-stage');
	var still = E.reducedMotion;

	var SEASONS = ['spring', 'summer', 'fall', 'winter'];
	var TIMES = ['dawn', 'day', 'dusk', 'night'];
	// how readily a critter turns up, by its weight right now
	// from here up, with its symbol
	var HOW_OFTEN = [
		{ name: 'Regular', from: 0.9, color: '#4f9a4a',
			shape: ['..###..', '.#####.', '#######', '#######', '#######', '.#####.', '..###..'] },
		{ name: 'Now and then', from: 0.5, color: '#2f7fc4',
			shape: ['...#...', '..###..', '.#####.', '#######', '.#####.', '..###..', '...#...'] },
		{ name: 'Rare treat', from: 0, color: '#9a4fc4',
			shape: ['....#....', '....#....', '...###...', '#########', '.#######.', '..#####..', '.#######.', '.###.###.', '##.....##'] }
	];

	var tab = 'here';    // here, yard (plants and such) or away
	var open = null;     // key of the item whose card is open
	var pointing = false; // an arrow over that item's critter, until a click elsewhere
	var items = {};      // key -> item
	var drawnKey = '';
	var tileSync = [], cardSync = []; // functions that keep tiles and card in step with the yard

	function cap(word) { return word.charAt(0).toUpperCase() + word.slice(1); }

	function el(tag, cls, text) {
		var e = document.createElement(tag);
		if (cls) e.className = cls;
		if (text) e.textContent = text;
		return e;
	}

	function byKey(key) {
		return Array.prototype.filter.call(shelf.querySelectorAll('[data-key]'), function (b) { return b.dataset.key === key; })[0];
	}

	// A button that stays put under the pointer, and keeps the focus, when fn
	// draws the list again or closes a card higher up. If fn returns true the
	// page then goes up to the yard.
	function button(key, cls, text, fn) {
		var b = el('button', cls, text);
		b.type = 'button';
		b.dataset.key = key;
		b.addEventListener('click', function () {
			var top = b.getBoundingClientRect().top;
			var up = fn();
			var now = byKey(key);
			if (now && !now.offsetParent) now = null; // done its job and hidden
			if (now) window.scrollBy(0, now.getBoundingClientRect().top - top);
			if (now !== b && (now || (now = open && byKey(open)))) now.focus({ preventScroll: true });
			if (up && stage.getBoundingClientRect().bottom < 80) scrollTo(stage, 'start');
		});
		return b;
	}

	function scrollTo(e, block) { e.scrollIntoView({ behavior: still.matches ? 'auto' : 'smooth', block: block }); }

	function howOften(def) {
		var w = E.weight(def), i = 0;
		while (w < HOW_OFTEN[i].from) i++;
		return i;
	}

	// its little pixel symbol
	function mark(often) {
		var c = el('canvas', 'shelf-mark'), g = c.getContext('2d');
		c.width = often.shape[0].length;
		c.height = often.shape.length;
		c.style.width = c.width * 2 + 'px';
		c.style.height = c.height * 2 + 'px';
		c.setAttribute('aria-hidden', 'true');
		g.fillStyle = often.color;
		often.shape.forEach(function (row, y) {
			for (var x = 0; x < row.length; x++) if (row[x] === '#') g.fillRect(x, y, 1, 1);
		});
		return c;
	}

	function whenText(w) {
		var s = !w.seasons ? 'Year-round'
			: w.seasons.join() === 'fall,winter,spring' ? 'Fall to spring'
			: w.seasons.join() === 'spring,summer,fall' ? 'Spring to fall'
			: w.seasons.map(cap).join(', ');
		var t = !w.times ? 'any time'
			: w.times.join() === 'dawn,day,dusk' ? 'dawn to dusk'
			: w.times.join(' and ');
		return s + ', ' + t;
	}

	// ------------------------------------------------------------- the items

	function lists() {
		var L = { here: [], yard: [], away: [] };
		Object.keys(E.species).forEach(function (code) {
			var def = E.species[code];
			if (!E.loaded(def)) return;
			var away = !E.inSeason(def);
			L[away ? 'away' : 'here'].push({ key: code, name: def.name, url: def.url, note: def.note, def: def, away: away });
		});
		function byName(a, b) { return a.name.localeCompare(b.name); }
		L.here.sort(function (a, b) { return howOften(a.def) - howOften(b.def) || byName(a, b); });
		L.away.sort(byName);
		if (WIB.yardThings) {
			L.yard = WIB.yardThings().map(function (th) { return { key: 'yard-' + th.name, name: th.name, url: th.url, note: th.note, canvas: th.canvas }; });
		}
		return L;
	}

	// a side view of the critter: def.thumb if it names one, else its perch
	// or standing frame, else its first frame
	function sideFrame(def) {
		var names = [def.thumb, 'perch', 'stand'];
		for (var i = 0; i < names.length; i++) {
			var k = names[i] ? def.frames.indexOf(names[i]) : -1;
			if (k >= 0) return k;
		}
		return 0;
	}

	// where the drawing is in a frame: frames have room for raised wings
	function bounds(def, frame, row) {
		var alpha = def.sprite.alpha, stride = def.w * def.frames.length;
		var b = { x0: def.w, y0: def.h, x1: 0, y1: 0 };
		for (var y = 0; y < def.h; y++) {
			for (var x = 0; x < def.w; x++) {
				if (!alpha[((row * def.h + y) * stride + frame * def.w + x) * 4 + 3]) continue;
				b.x0 = Math.min(b.x0, x); b.x1 = Math.max(b.x1, x + 1);
				b.y0 = Math.min(b.y0, y); b.y1 = Math.max(b.y1, y + 1);
			}
		}
		return b;
	}

	function sideView(def) {
		var frame = sideFrame(def), b = bounds(def, frame, 0);
		var hat = WIB.hats && WIB.hats.worn({ def: def });
		if (hat) b.y0 = Math.max(0, b.y0 - hat.above);
		var c = copy(def.sprite.image, frame * def.w + b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0);
		if (hat) WIB.hats.draw(c.getContext('2d'), { def: def, frame: def.frames[frame], face: 1, stripes: 0 }, { x: -b.x0, y: -b.y0 });
		return def.haze ? outlined(c) : c;
	}

	// Critters in the distance are drawn small and without an outline, and a
	// white cow would get lost on a white card.
	function outlined(sprite) {
		var c = copy(sprite, -1, -1, sprite.width + 2, sprite.height + 2), ctx = c.getContext('2d');
		[[0, 1], [2, 1], [1, 0], [1, 2]].forEach(function (d) { ctx.drawImage(sprite, d[0], d[1]); });
		ctx.globalCompositeOperation = 'source-in';
		ctx.fillStyle = '#1c1c22';
		ctx.fillRect(0, 0, c.width, c.height);
		ctx.globalCompositeOperation = 'source-over';
		ctx.drawImage(sprite, 1, 1);
		return c;
	}

	function copy(image, x, y, w, h) {
		var c = el('canvas');
		c.width = w;
		c.height = h;
		c.setAttribute('aria-hidden', 'true');
		c.getContext('2d').drawImage(image, x, y, w, h, 0, 0, w, h);
		return c;
	}

	// the item's picture, as large as fits w x h, at most so many times its size
	function picture(it, w, h, most) {
		if (it.def && it.def.closeup) {
			var img = WIB.art(it.def.closeup);
			img.alt = '';
			img.style.height = Math.min(h, 20 * most) + 'px';
			return img;
		}
		var c = it.def ? sideView(it.def) : copy(it.canvas, 0, 0, it.canvas.width, it.canvas.height);
		if (it.def && it.def.haze) most *= 2;
		var k = Math.min(most, w / c.width, h / c.height);
		if (k > 2) k = Math.floor(k);
		c.style.width = Math.round(c.width * k) + 'px';
		c.style.height = Math.round(c.height * k) + 'px';
		return c;
	}

	// ------------------------------------------------------ the tabs and tiles

	function render() {
		var L = lists(), s = Y.season(), t = Y.timeOfDay();
		items = {};
		L.here.concat(L.yard, L.away).forEach(function (it) { items[it.key] = it; });
		if (!items[open]) open = null;
		tileSync = [];
		shelf.hidden = false;
		shelf.textContent = '';
		shelf.appendChild(el('h2', 'shelf-title', 'Who\u2019s around ' + (t === 'day' || t === 'night' ? 'during the ' : 'at ') + t + ' in ' + s));

		var tabs = shelf.appendChild(el('div', 'shelf-tabs'));
		[['here', 'Visitors'], ['yard', 'Plants and yard'], ['away', 'Other times']].forEach(function (x) {
			var b = tabs.appendChild(button('tab-' + x[0], null, x[1], function () { tab = x[0]; open = null; render(); }));
			b.setAttribute('aria-pressed', tab === x[0] ? 'true' : 'false');
			b.appendChild(el('span', null, String(L[x[0]].length)));
		});

		var tiles = shelf.appendChild(el('div', 'shelf-tiles'));
		L[tab].forEach(function (it) { tiles.appendChild(tile(it)); });
		if (tab === 'here') {
			var hint = shelf.appendChild(el('p', 'shelf-hint'));
			hint.appendChild(el('i'));
			hint.appendChild(document.createTextNode('In the yard right now'));
		}
		if (tab !== 'yard') {
			var key = shelf.querySelector('.shelf-hint') || shelf.appendChild(el('p', 'shelf-hint'));
			HOW_OFTEN.forEach(function (often) {
				var one = key.appendChild(el('span'));
				one.appendChild(mark(often));
				one.appendChild(document.createTextNode(often.name));
			});
		}
		// scenes that don't belong to one critter (or whose critter isn't on the page)
		if (tab === 'yard') {
			shelf.appendChild(sceneButtons(E.events.filter(function (ev) {
				return !items[ev.critter] && E.fits(ev.when, s, t);
			}), el('div', 'shelf-acts')));
		}
		placeCard();
	}

	function tile(it) {
		var b = button(it.key, 'shelf-tile' + (it.away ? ' away' : ''), null, function () {
			open = open === it.key ? null : it.key;
			pointing = true;
			placeCard();
		});
		b.setAttribute('aria-expanded', 'false');
		b.appendChild(el('span', 'shelf-pic')).appendChild(picture(it, 60, 40, 2));
		b.appendChild(el('span', null, it.name));
		if (it.def) {
			var often = HOW_OFTEN[howOften(it.def)];
			b.appendChild(mark(often));
			b.title = often.name;
		}
		if (it.def && !it.away) {
			var many = b.appendChild(el('span', 'shelf-many'));
			tileSync.push(function () {
				var n = E.countOf(it.def);
				b.classList.toggle('lit', n > 0);
				b.classList.toggle('found', E.hovered() === it.def);
				many.textContent = n > 1 ? '\u00d7' + n : '';
			});
		}
		return b;
	}

	function sceneButtons(events, box) {
		if (still.matches) return box; // nothing to play when nothing moves
		events.forEach(function (ev) {
			box.appendChild(button('scene-' + ev.name, null, ev.name, function () { E.play(ev); return true; }));
		});
		return box;
	}

	// -------------------------------------------------------------- the card

	// under the row that the open item's tile is in
	function placeCard() {
		var old = shownCard();
		if (old) old.remove();
		cardSync = [];
		var tiles = shelf.querySelectorAll('.shelf-tile'), last = null;
		Array.prototype.forEach.call(tiles, function (b) { b.setAttribute('aria-expanded', b.dataset.key === open ? 'true' : 'false'); });
		var mine = open && byKey(open);
		Array.prototype.forEach.call(tiles, function (b) { if (mine && b.offsetTop === mine.offsetTop) last = b; });
		if (last) last.after(card(items[open]));
		sync();
		E.redraw(); // the arrow
	}

	// The card on the page. There may be none for the open item: its critter can
	// have moved to another tab when the season or time changed.
	function shownCard() { return shelf.querySelector('.shelf-card'); }

	function card(it) {
		var def = it.def, box = el('div', 'shelf-card');
		box.appendChild(el('div', 'shelf-big')).appendChild(picture(it, window.innerWidth <= 640 ? 84 : 116, 96, 4));
		var text = box.appendChild(el('div'));
		var name = text.appendChild(el('p', 'shelf-name', it.name));
		if (def && def.bird !== false) name.appendChild(el('small', null, def.code.toUpperCase()));
		if (it.note) text.appendChild(el('p', null, cap(it.note)));

		var acts = el('div', 'shelf-acts');
		if (def && it.away) {
			text.appendChild(el('p', null, whenText(def.when)));
			acts.appendChild(button('main', 'shelf-main', 'Go see it', function () {
				tab = 'here';
				E.goWhen(def.when);
				return true;
			}));
		} else if (def) {
			var line = text.appendChild(el('p')), often = HOW_OFTEN[howOften(def)];
			line.appendChild(mark(often));
			line.appendChild(el('b', null, often.name)).style.color = often.color;
			var where = line.appendChild(el('span'));
			var call = button('main', 'shelf-main', 'Call one in', function () { E.callIn(def); sync(); return true; });
			if (!still.matches && !def.residents) acts.appendChild(call);
			var look = acts.appendChild(button('look', null, 'Look in the other scene', function () {
				E.setScene(1 - Y.view.scene);
				sync();
				return true;
			}));
			cardSync.push(function () {
				var them = E.membersOf(def), n = them.length;
				where.textContent = ' \u00b7 ' + (n ? n + ' in the yard now' : 'not here this minute');
				look.hidden = !n || them.some(function (c) { return Y.sceneOf(c.x) === Y.view.scene; });
				call.disabled = n >= E.maxOf(def) || E.packed();
			});
			sceneButtons(E.events.filter(function (ev) { return ev.critter === def.code; }), acts);
		}
		var link = acts.appendChild(el('a', null, 'iNaturalist'));
		link.href = it.url;
		link.target = '_blank';
		link.rel = 'noopener';
		text.appendChild(acts);
		if (def) box.appendChild(calendar(def));
		return box;
	}

	// seasons across, times down, green when it comes; a click goes there
	function calendar(def) {
		var table = el('table', 'shelf-when');
		var head = table.appendChild(el('thead')).appendChild(el('tr')), body = table.appendChild(el('tbody'));
		head.appendChild(el('td'));
		SEASONS.forEach(function (s) { head.appendChild(el('th', null, cap(s))); });
		TIMES.forEach(function (t) {
			var row = body.appendChild(el('tr'));
			row.appendChild(el('th', null, cap(t)));
			SEASONS.forEach(function (s) {
				var yes = E.fits(def.when, s, t), now = s === Y.season() && t === Y.timeOfDay();
				var b = button('when-' + s + t, (yes ? 'yes' : '') + (now ? ' now' : ''), null, function () {
					tab = yes ? 'here' : 'away';
					E.setView(s, t);
				});
				b.title = cap(s) + ' ' + t;
				b.setAttribute('aria-label', cap(s) + ' ' + t + (yes ? ', comes by' : ', not around') + (now ? ', showing now' : ''));
				row.appendChild(el('td')).appendChild(b);
			});
		});
		return table;
	}

	// --------------------------------------------------- in step with the yard

	function sync() { tileSync.concat(cardSync).forEach(function (fn) { fn(); }); }
	setInterval(sync, 400);
	document.getElementById('birdfeeder').addEventListener('mousemove', sync);

	WIB.list = {
		update: function () {
			var key = E.sceneryKey() + still.matches + !!(Y.art && Y.art.garden && Y.art.garden.complete);
			if (key !== drawnKey) { drawnKey = key; render(); }
		},
		cardOpen: function () { return !!shownCard(); },
		show: function (def) {
			tab = E.inSeason(def) ? 'here' : 'away'; // a night visitor may still be on its way out at dawn
			open = def.code;
			render();
			var box = shownCard();
			if (box) scrollTo(box, 'nearest');
		}
	};

	// The middle and top of the drawing in a critter's frame.
	var crowns = {};
	function crownOf(c) {
		var def = c.def, k = def.code + c.row + c.frame;
		if (crowns[k]) return crowns[k];
		var b = bounds(def, def.frames.indexOf(c.frame), c.row);
		return (crowns[k] = { x: (b.x0 + b.x1) / 2, y: b.y0 });
	}

	// an arrow over the critter whose tile was clicked (one will do for a herd)
	WIB.addAmbience({
		over: function (ctx) {
			var it = pointing && items[open], def = it && it.def;
			if (!def || it.away) return;
			E.membersOf(def).slice(0, def.residents ? 1 : undefined).forEach(function (c) {
				if (c.hidden) return;
				var box = E.frameBox(c), crown = crownOf(c);
				var mid = Math.round(c.upright ? c.x : box.x + (c.face < 0 ? def.w - crown.x : crown.x));
				var top = c.upright ? Math.round(c.y) - def.w + 4 : box.y + crown.y;
				var x = Math.max(Y.camera() + 5, Math.min(Y.camera() + Y.W - 6, mid));
				if (Math.abs(x - mid) > 40) return; // it's in the other scene
				var y = Math.max(1 - Y.OY, top - 11);
				if (!still.matches) y += Math.round(Math.sin(performance.now() / 180));
				for (var i = 0; i < 6; i++) { ctx.fillStyle = '#2b2410'; ctx.fillRect(x - 5 + i, y + i, 11 - 2 * i, 2); }
				for (i = 0; i < 4; i++) { ctx.fillStyle = '#ffd23f'; ctx.fillRect(x - 3 + i, y + 1 + i, 7 - 2 * i, 1); }
			});
		}
	});

	// The tile's own card counts as part of it: its buttons call critters in
	// and look for them in the other scene.
	document.addEventListener('click', function (e) {
		if (!pointing || e.target.closest('.shelf-tile, .shelf-card')) return;
		pointing = false;
		E.redraw();
	});

	// ---------------------------------------- who's on screen, in full screen

	// A small card for each kind in the scene on screen, in the order they
	// came. A card stays a moment after its critter left, so that one hopping
	// in and out of sight doesn't make it flicker.
	var guests = el('div', 'birdfeeder-guests');
	guests.setAttribute('aria-label', 'On screen now');
	stage.after(guests);
	var LINGER = 3000; // ms
	var cards = {}; // code -> { box, many, seen }

	function onScreen(c) {
		return !c.gone && !c.hidden && c.x > Y.camera() + 4 && c.x < Y.camera() + Y.W - 4 && c.y > 4 - Y.OY;
	}

	function guestCard(def) {
		var a = el('a', 'guest'), often = HOW_OFTEN[howOften(def)];
		a.href = def.url;
		a.target = '_blank';
		a.rel = 'noopener';
		a.appendChild(el('span', 'guest-pic')).appendChild(picture({ def: def }, 60, 36, 2));
		var name = a.appendChild(el('span', 'guest-name', def.name));
		var many = name.appendChild(el('b'));
		var line = name.appendChild(el('small'));
		line.appendChild(mark(often));
		line.appendChild(document.createTextNode(often.name));
		guests.appendChild(a);
		return { box: a, many: many, seen: 0 };
	}

	function welcome() {
		var now = performance.now();
		if (E.isFull()) {
			Object.keys(E.species).forEach(function (code) {
				var def = E.species[code];
				if (!E.loaded(def)) return;
				var n = E.membersOf(def).filter(onScreen).length;
				if (!n) return;
				var card = cards[code] || (cards[code] = guestCard(def));
				card.seen = now;
				card.many.textContent = n > 1 ? ' \u00d7' + n : '';
			});
		}
		Object.keys(cards).forEach(function (code) {
			if (E.isFull() && now - cards[code].seen < LINGER) return;
			cards[code].box.remove();
			delete cards[code];
		});
	}
	setInterval(welcome, 400);

	// Escape closes the card (in full screen it leaves full screen instead)
	document.addEventListener('keydown', function (e) {
		var shown = shownCard();
		if (e.key !== 'Escape' || !shown || !shelf.offsetParent) return;
		var mine = byKey(open), inside = shown.contains(document.activeElement);
		open = null;
		placeCard();
		if (inside) mine.focus({ preventScroll: true });
	});

	var wide = window.innerWidth;
	window.addEventListener('resize', function () {
		if (window.innerWidth === wide) return; // a phone's address bar coming and going
		wide = window.innerWidth;
		if (drawnKey) placeCard();
	});
})();
