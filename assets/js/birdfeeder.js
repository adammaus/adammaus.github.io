/*
 * Bird feeder background.
 *
 * Draws a small pixel-art yard (feeder, suet cage, tree) in the bottom-right
 * corner of the page, behind the content, and lets Black-capped Chickadees
 * visit it. Hovering a bird shows its name; clicking it opens its iNaturalist
 * page.
 *
 * - Off on small screens (phones).
 * - Off when the visitor turns it off with the "Hide birds" button (remembered).
 * - Still image only when the visitor prefers reduced motion.
 * - Pauses on its own when the tab is hidden (requestAnimationFrame).
 */
(function () {
	'use strict';

	var script = document.currentScript;
	var SPRITE_URL = script && script.getAttribute('data-sprites');
	var STORAGE_KEY = 'birdfeeder';

	var W = 280; // scene size in art pixels
	var H = 140;
	var SCALE = 2; // CSS pixels per art pixel

	var canvas = document.getElementById('birdfeeder');
	var toggle = document.getElementById('birdfeeder-toggle');
	var tip = document.getElementById('birdfeeder-tip');
	if (!canvas || !toggle || !tip || !SPRITE_URL) return;

	var smallScreen = window.matchMedia('(max-width: 800px)');
	var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

	// ---------------------------------------------------------------- species

	var SPECIES = {
		bcch: {
			name: 'Black-capped Chickadee',
			url: 'https://www.inaturalist.org/taxa/144815-Poecile-atricapillus'
		}
	};

	// Frames in the sprite sheet, left to right, 30 x 30 each.
	var FRAMES = ['front', 'blink', 'look_l', 'look_r', 'puff', 'perch', 'hop_crouch', 'hop_air',
		'peck', 'hammer', 'hang', 'cling', 'cling_peck', 'cling_seed', 'glide', 'up', 'down'];
	var FS = 30;

	// Where each frame touches its perch, in sprite pixels.
	var ANCHOR = {
		front: [15, 30], blink: [15, 30], look_l: [15, 30], look_r: [15, 30], puff: [15, 30],
		perch: [16, 30], hop_crouch: [16, 30], hop_air: [16, 30], peck: [16, 30], hammer: [17, 30],
		glide: [18, 30], up: [15, 28], down: [15, 28],
		hang: [17, 1],
		cling: [22, 22], cling_peck: [22, 22], cling_seed: [22, 22]
	};

	// Tip of the bill, in sprite pixels, for frames that can carry a seed.
	var BEAK = {
		perch: [28, 14], hop_crouch: [28, 17], hop_air: [27, 10], peck: [28, 20],
		glide: [27, 11], up: [28, 14], down: [28, 14]
	};

	// ------------------------------------------------------------------ scene

	var GROUND = 128;
	var TRAY_Y = 59;
	var BRANCH_Y = 44;

	// Places a bird can be. kind decides which frames it uses there.
	var SPOTS = {
		tray0: { x: 97, y: TRAY_Y, kind: 'tray', group: 'feeder' },
		tray1: { x: 145, y: TRAY_Y, kind: 'tray', group: 'feeder' },
		cling: { x: 152, y: 94, kind: 'cling', group: 'suet' },
		hang: { x: 164, y: 101, kind: 'hang', group: 'suet' },
		branch0: { x: 182, y: BRANCH_Y, kind: 'branch' },
		branch1: { x: 203, y: BRANCH_Y, kind: 'branch' },
		branch2: { x: 226, y: BRANCH_Y, kind: 'branch' },
		trunk: { x: 254, y: 84, kind: 'trunk' }
	};

	function isWinter() {
		var m = new Date().getMonth();
		return m === 11 || m === 0 || m === 1;
	}

	function drawScenery(c) {
		function R(x0, y0, x1, y1, color) {
			c.fillStyle = color;
			c.fillRect(x0, y0, x1 - x0 + 1, y1 - y0 + 1);
		}
		var x, y, i;
		var winter = isWinter();

		// ground, sloping down at the left end so it reads as a little mound
		for (x = 0; x < W; x++) {
			y = GROUND + Math.max(0, Math.ceil((14 - x) / 2));
			R(x, y, x, H - 1, '#5a9440');
			R(x, y, x, y + 1, '#6aa84f');
		}
		for (x = 15; x < W; x += 3) {
			if ((x * 7) % 11 < 4) R(x, GROUND - 2, x, GROUND - 1, '#6aa84f');
			if (winter && (x * 31) % 97 < 25) R(x, GROUND, x + 1, GROUND, '#f4f7fa');
		}

		// tree and branch
		R(254, 0, 272, GROUND - 1, '#5b4636');
		R(254, 0, 256, GROUND - 1, '#4a382b');
		R(269, 0, 272, GROUND - 1, '#4a382b');
		for (y = 6; y < 124; y += 9) R(259 + (y % 4), y, 260 + (y % 4), y + 3, '#3d2e23');
		R(160, BRANCH_Y, 253, BRANCH_Y + 3, '#5b4636');
		R(160, BRANCH_Y + 3, 253, BRANCH_Y + 3, '#4a382b');
		R(168, 40, 169, 43, '#5b4636');
		R(166, 37, 167, 39, '#5b4636');
		if (winter) for (x = 162; x < 252; x += 5) R(x, BRANCH_Y - 1, x + 1, BRANCH_Y - 1, '#f4f7fa');

		// pole
		R(118, 62, 122, GROUND - 1, '#4a4d52');
		R(121, 62, 122, GROUND - 1, '#2f3236');

		// suet arm and cage
		R(122, 66, 165, 67, '#2f3236');
		R(164, 68, 164, 70, '#2f3236');
		R(152, 71, 176, 101, '#2f3236');
		R(154, 73, 174, 99, '#e6cf86');
		var seed = 3;
		function rnd(n) {
			seed = (seed * 16807) % 2147483647;
			return seed % n;
		}
		var speck = ['#b8994e', '#8a5a3a', '#d9bd6a'];
		for (i = 0; i < 70; i++) R(154 + rnd(21), 73 + rnd(27), 154 + rnd(21), 73 + rnd(27), speck[rnd(3)]);
		for (x = 156; x < 175; x += 4) R(x, 72, x, 100, '#2f3236');
		for (y = 75; y < 100; y += 4) R(153, y, 175, y, '#2f3236');

		// tray
		R(88, TRAY_Y, 152, TRAY_Y + 2, '#7a4b2a');
		R(88, TRAY_Y + 3, 152, TRAY_Y + 3, '#5c381f');
		R(88, 56, 89, 58, '#7a4b2a');
		R(151, 56, 152, 58, '#7a4b2a');
		for (x = 91; x < 150; x += 3) R(x, 58, x + 1, 58, x % 2 ? '#3a2a1a' : '#e3c27a');

		// hopper
		R(102, 30, 138, 57, '#cfe6f0');
		R(102, 30, 103, 57, '#8fb3c2');
		R(137, 30, 138, 57, '#8fb3c2');
		for (y = 42; y < 57; y++) {
			for (x = 104; x < 137; x++) {
				if ((x + y) % 3 === 0) R(x, y, x, y, '#3a2a1a');
				else if ((x * y) % 5 === 0) R(x, y, x, y, '#e3c27a');
				else R(x, y, x, y, '#d8be7c');
			}
		}
		for (i = 0; i < 7; i++) R(98 + i * 2, 29 - i, 142 - i * 2, 29 - i, '#b23a2e');
		R(96, 29, 144, 29, '#8c2a20');
		R(119, 21, 121, 22, '#8c2a20');

		// spilled seed under the feeder
		for (i = 0; i < 16; i++) {
			x = 96 + ((i * 37) % 50);
			y = GROUND - 1 - (i % 3 === 0 ? 1 : 0);
			R(x, y, x, y, i % 2 ? '#3a2a1a' : '#e3c27a');
		}
	}

	// ------------------------------------------------------------------ birds

	function rand(a, b) { return a + Math.random() * (b - a); }
	function chance(p) { return Math.random() < p; }
	function pick(list) { return list[Math.floor(Math.random() * list.length)]; }

	var birds = [];
	var particles = [];
	var taken = {}; // spot name -> bird

	function freeSpots(filter) {
		return Object.keys(SPOTS).filter(function (k) { return !taken[k] && filter(SPOTS[k], k); });
	}

	function groupBusy(group, me) {
		return Object.keys(taken).some(function (k) {
			return taken[k] && taken[k] !== me && SPOTS[k].group === group;
		});
	}

	function claim(b, name) {
		if (b.spot) delete taken[b.spot];
		b.spot = name;
		if (name) taken[name] = b;
	}

	function Bird() {
		var fromLeft = chance(0.6);
		this.species = 'bcch';
		this.x = fromLeft ? -20 : rand(40, 150);
		this.y = fromLeft ? rand(10, 50) : -20;
		this.face = 1;
		this.frame = 'up';
		this.seed = false;
		this.spot = null;
		this.tasks = [];
		this.task = null;
		this.visits = Math.floor(rand(2, 6));
		this.gone = false;
	}

	// Each task is { run: function (bird, t, dt) -> true when finished, start?: fn }.
	Bird.prototype.push = function () {
		for (var i = 0; i < arguments.length; i++) this.tasks.push(arguments[i]);
	};

	Bird.prototype.update = function (dt) {
		if (!this.task) {
			if (!this.tasks.length) decide(this);
			this.task = this.tasks.shift();
			this.t = 0;
			if (this.task && this.task.start) this.task.start(this);
		}
		if (!this.task) return;
		this.t += dt;
		if (this.task.run(this, this.t, dt)) this.task = null;
	};

	// --- tasks

	function pose(frame, secs) {
		return { run: function (b, t) { b.frame = frame; return t >= secs; } };
	}

	function faceTo(dir) {
		return { run: function (b) { b.face = dir; return true; } };
	}

	function call(fn) {
		return { run: function (b) { fn(b); return true; } };
	}

	function fly(spotName, x, y) {
		var sx, sy, tx, ty, dur, arc;
		return {
			start: function (b) {
				if (spotName) {
					claim(b, spotName);
					tx = SPOTS[spotName].x;
					ty = SPOTS[spotName].y;
				} else {
					claim(b, null);
					tx = x;
					ty = y;
				}
				sx = b.x;
				sy = b.y;
				var dist = Math.sqrt((tx - sx) * (tx - sx) + (ty - sy) * (ty - sy));
				dur = Math.max(0.5, dist / 95);
				arc = Math.min(22, dist * 0.25);
				if (tx !== sx) b.face = tx > sx ? 1 : -1;
				if (spotName === 'trunk' || spotName === 'cling') b.face = 1;
			},
			run: function (b, t) {
				var p = Math.min(1, t / dur);
				var e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
				// chickadees fly in short bounding bursts
				var bounce = Math.sin(p * Math.PI * 5) * 2 * (1 - p);
				b.x = sx + (tx - sx) * e;
				b.y = sy + (ty - sy) * e - Math.sin(Math.PI * p) * arc + bounce;
				b.frame = p > 0.82 && spotName ? 'glide' : (Math.floor(t / 0.07) % 2 ? 'up' : 'down');
				if (p >= 1) {
					b.x = tx;
					b.y = ty;
					var kind = spotName ? SPOTS[spotName].kind : null;
					b.frame = kind === 'cling' || kind === 'trunk' ? 'cling' : kind === 'hang' ? 'hang' : 'perch';
					return true;
				}
				return false;
			}
		};
	}

	function hop(dx) {
		var sx;
		return {
			start: function (b) { sx = b.x; if (dx) b.face = dx > 0 ? 1 : -1; },
			run: function (b, t) {
				if (t < 0.1) { b.frame = 'hop_crouch'; return false; }
				if (t < 0.24) {
					var p = (t - 0.1) / 0.14;
					b.frame = 'hop_air';
					b.x = sx + dx * p;
					b.hopY = -Math.sin(Math.PI * p) * 3;
					return false;
				}
				b.hopY = 0;
				b.x = sx + dx;
				b.frame = t < 0.34 ? 'hop_crouch' : 'perch';
				return t >= 0.34;
			}
		};
	}

	function lookAround(b) {
		var idle = isWinter() && chance(0.4) ? 'puff' : 'front';
		var steps = [pose(idle, rand(0.5, 1.2))];
		var n = Math.floor(rand(2, 5));
		for (var i = 0; i < n; i++) {
			steps.push(pick([pose('look_l', rand(0.3, 0.8)), pose('look_r', rand(0.3, 0.8)),
				pose('blink', 0.12), pose(idle, rand(0.4, 1))]));
		}
		steps.push(pose('blink', 0.12), pose(idle, rand(0.3, 0.8)), pose('perch', 0.2));
		return steps;
	}

	function shell(b) {
		particles.push({
			x: b.x + (b.face > 0 ? 10 : -10), y: b.y - 3, vx: rand(-12, 12) * 0.5, vy: rand(-18, -6),
			color: pick(['#3a3a3c', '#e8e4da']), floor: GROUND - 1, life: 3
		});
	}

	function crumb(b) {
		particles.push({ x: b.x + rand(2, 8), y: b.y - rand(4, 14), vx: 0, vy: 0, color: '#d6be6e', floor: GROUND - 1, life: 3 });
	}

	// --- what to do next

	function goFeed(b) {
		var options = [];
		if (!groupBusy('feeder', b)) {
			freeSpots(function (s) { return s.kind === 'tray'; }).forEach(function (k) { options.push([k, 3]); });
		}
		freeSpots(function (s) { return s.kind === 'cling'; }).forEach(function (k) { options.push([k, isWinter() ? 2 : 1]); });
		freeSpots(function (s) { return s.kind === 'hang'; }).forEach(function (k) { options.push([k, 1]); });
		if (!options.length) return false;
		var total = options.reduce(function (s, o) { return s + o[1]; }, 0);
		var r = Math.random() * total;
		var spot = options[0][0];
		for (var i = 0; i < options.length; i++) {
			r -= options[i][1];
			if (r <= 0) { spot = options[i][0]; break; }
		}
		b.visits--;
		b.push(fly(spot));
		var kind = SPOTS[spot].kind;
		if (kind === 'tray') {
			b.push(pose('perch', rand(0.3, 0.6)));
			if (chance(0.5)) b.push(hop(spot === 'tray0' ? -4 : 4), hop(spot === 'tray0' ? 4 : -4));
			b.push(pose('peck', 0.15), pose('perch', rand(0.2, 0.5)), pose('peck', 0.15));
			if (chance(0.25)) {
				// weighs the seed, drops it, and picks another
				b.push(call(function (bb) { bb.seed = true; }), pose('perch', 0.5),
					call(function (bb) {
						bb.seed = false;
						particles.push({ x: bb.x + bb.face * 12, y: bb.y - 14, vx: 0, vy: 0, color: '#3a2a1a', floor: TRAY_Y - 1, life: 2 });
					}),
					pose('perch', 0.3), pose('peck', 0.15));
			}
			b.push(call(function (bb) { bb.seed = true; }), pose('perch', 0.25));
		} else if (kind === 'cling') {
			var pecks = Math.floor(rand(4, 10));
			for (var j = 0; j < pecks; j++) {
				b.push(pose('cling', rand(0.2, 0.6)), pose('cling_peck', 0.14), call(crumb));
			}
		} else {
			b.push(pose('hang', rand(2, 4.5)));
		}
		return true;
	}

	function goBranch(b) {
		var spots = freeSpots(function (s) { return s.kind === 'branch'; });
		if (!spots.length) return false;
		b.push(fly(pick(spots)));
		return true;
	}

	function leave(b) {
		var right = chance(0.3);
		b.push(fly(null, right ? W + 20 : -20, rand(-10, 40)), call(function (bb) {
			claim(bb, null);
			bb.gone = true;
		}));
	}

	function decide(b) {
		var kind = b.spot ? SPOTS[b.spot].kind : null;

		if (!kind) {
			// just arrived from off-screen
			if (!goFeed(b) && !goBranch(b)) leave(b);
			return;
		}

		if (kind === 'tray' || kind === 'cling' || kind === 'hang') {
			// done at the feeder: off to a branch (or straight to the trunk to cache)
			if (b.seed && chance(0.2) && !taken.trunk) {
				b.push(fly('trunk'), pose('cling', 0.3), pose('cling_peck', 0.15), pose('cling_seed', 0.6),
					pose('cling_peck', 0.15), pose('cling', 0.2), pose('cling_peck', 0.15),
					call(function (bb) { bb.seed = false; }), pose('cling', 0.4));
				return;
			}
			if (!goBranch(b)) leave(b);
			return;
		}

		if (kind === 'branch') {
			b.face = -1; // face the feeder
			if (!b.seed && b.lookedFrom !== b.spot) {
				// new perch, nothing to eat: have a look around first
				b.lookedFrom = b.spot;
				b.push.apply(b, lookAround(b));
				return;
			}
			if (b.seed) {
				var hits = Math.floor(rand(4, 8));
				for (var i = 0; i < hits; i++) {
					b.push(pose('perch', rand(0.12, 0.3)), pose('hammer', 0.1), call(shell));
				}
				b.push(call(function (bb) { bb.seed = false; bb.lookedFrom = bb.spot; }), pose('perch', 0.3));
				b.push.apply(b, lookAround(b));
				return;
			}
			if (b.visits > 0 && chance(0.75)) {
				if (goFeed(b)) return;
				b.push.apply(b, lookAround(b));
				return;
			}
			leave(b);
			return;
		}

		// trunk, after caching
		if (!goBranch(b)) leave(b);
	}

	// --------------------------------------------------------------- drawing

	var ctx = canvas.getContext('2d');
	var scenery = document.createElement('canvas');
	scenery.width = W;
	scenery.height = H;
	drawScenery(scenery.getContext('2d'));
	var sheet = new Image();
	var sheetAlpha = null;

	canvas.width = W;
	canvas.height = H;
	canvas.style.width = W * SCALE + 'px';
	canvas.style.height = H * SCALE + 'px';

	function frameBox(b) {
		var a = ANCHOR[b.frame];
		var x = Math.round(b.face > 0 ? b.x - a[0] : b.x - (FS - a[0]));
		var y = Math.round(b.y - a[1] + (b.hopY || 0));
		return { x: x, y: y };
	}

	function drawBird(b) {
		var i = FRAMES.indexOf(b.frame);
		var box = frameBox(b);
		ctx.save();
		if (b.face < 0) {
			ctx.translate(box.x + FS, box.y);
			ctx.scale(-1, 1);
			ctx.drawImage(sheet, i * FS, 0, FS, FS, 0, 0, FS, FS);
		} else {
			ctx.drawImage(sheet, i * FS, 0, FS, FS, box.x, box.y, FS, FS);
		}
		ctx.restore();
		var beak = BEAK[b.frame];
		if (b.seed && beak) {
			var bx = b.face > 0 ? box.x + beak[0] : box.x + FS - 1 - beak[0];
			ctx.fillStyle = '#3a3a3c';
			ctx.fillRect(bx, box.y + beak[1] + 1, 2, 1);
			ctx.fillStyle = '#e8e4da';
			ctx.fillRect(bx + (b.face > 0 ? 1 : 0), box.y + beak[1] + 1, 1, 1);
		}
	}

	function draw() {
		ctx.clearRect(0, 0, W, H);
		ctx.drawImage(scenery, 0, 0);
		for (var i = 0; i < particles.length; i++) {
			var p = particles[i];
			ctx.fillStyle = p.color;
			ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
		}
		for (var j = 0; j < birds.length; j++) drawBird(birds[j]);
	}

	// -------------------------------------------------------------- the loop

	var running = false;
	var last = 0;
	var nextSpawn = 1.5;

	function step(now) {
		if (!running) return;
		var dt = Math.min(0.1, (now - last) / 1000 || 0);
		last = now;

		nextSpawn -= dt;
		if (nextSpawn <= 0) {
			if (birds.length < 3) birds.push(new Bird());
			nextSpawn = rand(10, 40);
		}

		birds.forEach(function (b) { b.update(dt); });
		birds = birds.filter(function (b) { return !b.gone; });

		particles.forEach(function (p) {
			p.vy += 60 * dt;
			p.x += p.vx * dt;
			p.y = Math.min(p.floor, p.y + p.vy * dt);
			p.life -= dt;
		});
		particles = particles.filter(function (p) { return p.life > 0; });

		draw();
		requestAnimationFrame(step);
	}

	function stillLife() {
		// For reduced motion: one chickadee on the tray, one on the branch.
		birds = [];
		var a = new Bird();
		a.x = SPOTS.tray0.x; a.y = SPOTS.tray0.y; a.frame = 'front';
		var b = new Bird();
		b.x = SPOTS.branch1.x; b.y = SPOTS.branch1.y; b.frame = 'perch'; b.face = -1;
		birds.push(a, b);
		draw();
	}

	function start() {
		if (running || !sheetAlpha) return;
		if (reducedMotion.matches) { stillLife(); return; }
		running = true;
		last = performance.now();
		requestAnimationFrame(step);
	}

	function stop() {
		running = false;
	}

	// ----------------------------------------------------- hover and click

	function birdAt(clientX, clientY) {
		var r = canvas.getBoundingClientRect();
		if (clientX < r.left || clientX >= r.right || clientY < r.top || clientY >= r.bottom) return null;
		var x = Math.floor((clientX - r.left) / r.width * W);
		var y = Math.floor((clientY - r.top) / r.height * H);
		for (var i = birds.length - 1; i >= 0; i--) {
			var b = birds[i];
			var box = frameBox(b);
			var sx = x - box.x;
			var sy = y - box.y;
			if (sx < 0 || sy < 0 || sx >= FS || sy >= FS) continue;
			if (b.face < 0) sx = FS - 1 - sx;
			var fi = FRAMES.indexOf(b.frame);
			if (sheetAlpha[(sy * FS * FRAMES.length + fi * FS + sx) * 4 + 3] > 0) return b;
		}
		return null;
	}

	function overContent(target) {
		return !!(target && target.closest && target.closest('a, button, input, textarea, select, label, summary, [contenteditable]'));
	}

	var hovered = null;

	document.addEventListener('mousemove', function (e) {
		if (!isOn()) return;
		var b = overContent(e.target) ? null : birdAt(e.clientX, e.clientY);
		if (b) {
			tip.textContent = SPECIES[b.species].name;
			tip.style.left = e.clientX + 14 + 'px';
			tip.style.top = e.clientY - 28 + 'px';
			tip.hidden = false;
			document.documentElement.style.cursor = 'pointer';
		} else if (hovered) {
			tip.hidden = true;
			document.documentElement.style.cursor = '';
		}
		hovered = b;
	}, { passive: true });

	document.addEventListener('click', function (e) {
		if (!isOn() || overContent(e.target)) return;
		if (window.getSelection && String(window.getSelection()).length) return;
		var b = birdAt(e.clientX, e.clientY);
		if (b) window.open(SPECIES[b.species].url, '_blank', 'noopener');
	});

	// ------------------------------------------------------------ on and off

	function wantsOn() {
		try { return localStorage.getItem(STORAGE_KEY) !== 'off'; } catch (err) { return true; }
	}

	function isOn() {
		return wantsOn() && !smallScreen.matches;
	}

	function apply() {
		var on = isOn();
		canvas.hidden = !on;
		toggle.hidden = smallScreen.matches;
		toggle.textContent = wantsOn() ? 'Hide birds' : 'Show birds';
		toggle.setAttribute('aria-pressed', wantsOn() ? 'true' : 'false');
		if (!on) {
			tip.hidden = true;
			document.documentElement.style.cursor = '';
		}
		if (on) start(); else stop();
	}

	toggle.addEventListener('click', function () {
		try { localStorage.setItem(STORAGE_KEY, wantsOn() ? 'off' : 'on'); } catch (err) { /* private mode */ }
		apply();
	});

	function listen(mq, fn) {
		if (mq.addEventListener) mq.addEventListener('change', fn);
		else if (mq.addListener) mq.addListener(fn);
	}
	listen(smallScreen, apply);
	listen(reducedMotion, function () { stop(); apply(); });

	sheet.onload = function () {
		var c = document.createElement('canvas');
		c.width = sheet.width;
		c.height = sheet.height;
		var cc = c.getContext('2d');
		cc.drawImage(sheet, 0, 0);
		sheetAlpha = cc.getImageData(0, 0, c.width, c.height).data;
		apply();
	};
	sheet.src = SPRITE_URL;
})();
