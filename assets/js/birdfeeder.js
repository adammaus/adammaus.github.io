/*
 * WI Birds: a pixel-art Wisconsin backyard.
 *
 * Draws a small yard (bird bath, feeder, suet cage, tree) on the WI Birds page
 * and lets Black-capped Chickadees visit it. Hovering a bird shows its name;
 * clicking it opens its iNaturalist page.
 *
 * - On phones it shrinks to fit; tap a bird once for its name, again for iNaturalist.
 * - Pause / Play button (remembered).
 * - Still image only when the visitor prefers reduced motion.
 * - Pauses on its own when the tab is hidden (requestAnimationFrame).
 */
(function () {
	'use strict';

	var script = document.currentScript;
	var SPRITE_URL = script && script.getAttribute('data-sprites');
	var STORAGE_KEY = 'birdfeeder';

	var W = 360; // scene size in art pixels
	var H = 190;
	var OX = 80; // feeder, suet and tree sit this far right, leaving room for the bath
	var OY = 40; // open sky above the yard; yard coordinates start below it
	var SCALE = 2; // CSS pixels per art pixel, fitted to the page in sizeCanvas()

	var canvas = document.getElementById('birdfeeder');
	var toggle = document.getElementById('birdfeeder-toggle');
	var tip = document.getElementById('birdfeeder-tip');
	var hint = document.getElementById('birdfeeder-hint');
	if (!canvas || !toggle || !tip || !SPRITE_URL) return;

	var noHover = window.matchMedia('(hover: none)');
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
		tray0: { x: OX + 97, y: TRAY_Y, kind: 'tray', group: 'feeder' },
		tray1: { x: OX + 145, y: TRAY_Y, kind: 'tray', group: 'feeder' },
		cling: { x: OX + 152, y: 94, kind: 'cling', group: 'suet' },
		hang: { x: OX + 164, y: 101, kind: 'hang', group: 'suet' },
		branch0: { x: OX + 182, y: BRANCH_Y, kind: 'branch' },
		branch1: { x: OX + 203, y: BRANCH_Y, kind: 'branch' },
		branch2: { x: OX + 226, y: BRANCH_Y, kind: 'branch' },
		trunk: { x: OX + 254, y: 84, kind: 'trunk' }
	};

	function isWinter() {
		var m = new Date().getMonth();
		return m === 11 || m === 0 || m === 1;
	}

	// What the oak looks like this month (Wisconsin timing). Oaks hold on to
	// some dead brown leaves all winter, so winter keeps a few.
	var FOLIAGE = {
		winter: { density: 0.05, colors: ['#8a6a44', '#7a5a38'] },
		bare: { density: 0, colors: [] },
		buds: { density: 0.14, colors: ['#9c5a48', '#b4c46c'], small: true },
		spring: { density: 0.6, colors: ['#a5d86e', '#8cc95a', '#74b34a'] },
		summer: { density: 1.05, colors: ['#5a9a44', '#4f8f3c', '#3f7a35', '#2f6129'] },
		earlyFall: { density: 1.0, colors: ['#c9a43a', '#4f8f3c', '#3f7a35', '#6b8a34'] },
		fall: { density: 0.9, colors: ['#e0a83a', '#d98a2e', '#c0612b', '#a8432a', '#8a5a2b'] },
		lateFall: { density: 0.3, colors: ['#8a5a2b', '#7a4a26', '#a0703a'] }
	};
	function foliage() {
		var m = new Date().getMonth();
		return ['winter', 'winter', 'bare', 'buds', 'spring', 'summer', 'summer', 'summer',
			'earlyFall', 'fall', 'lateFall', 'winter'][m];
	}
	// Leaves that drift down in fall, per second.
	function leafFallRate() {
		var f = foliage();
		return f === 'fall' ? 0.5 : f === 'lateFall' ? 0.2 : f === 'earlyFall' ? 0.05 : 0;
	}

	function drawScenery(c) {
		function R(x0, y0, x1, y1, color) {
			c.fillStyle = color;
			c.fillRect(x0, y0, x1 - x0 + 1, y1 - y0 + 1);
		}
		var x, y, i;
		var winter = isWinter();
		c.save();
		c.translate(0, OY);

		// ground, sloping down at the left end so it reads as a little mound
		for (x = 0; x < W; x++) {
			y = GROUND + Math.max(0, Math.ceil((14 - x) / 2));
			R(x, y, x, H - OY - 1, '#5a9440');
			if ((x * 13) % 29 < 3) R(x, y + 6 + (x * 5) % 9, x, y + 6 + (x * 5) % 9, '#4f8638');
			R(x, y, x, y + 1, '#6aa84f');
		}
		for (x = 15; x < W; x += 3) {
			if ((x * 7) % 11 < 4) R(x, GROUND - 2, x, GROUND - 1, '#6aa84f');
			if (winter && (x * 31) % 97 < 25) R(x, GROUND, x + 1, GROUND, '#f4f7fa');
		}

		drawBirdBath(R, winter);

		c.save();
		c.translate(OX, 0);

		drawTree(R, winter);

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

		c.restore(); // OX
		c.restore(); // OY
	}

	// A stone bird bath at the left of the yard.
	function drawBirdBath(R, winter) {
		var cx = 44;
		var rim = 100;
		var x, y;
		// basin: wide rim, bowl narrowing underneath
		R(cx - 18, rim, cx + 18, rim + 1, '#bdbab1');
		R(cx - 18, rim + 1, cx + 18, rim + 1, '#9d9a92');
		for (y = rim + 2; y <= rim + 6; y++) {
			var hw = 16 - (y - rim - 2) * 3;
			R(cx - hw, y, cx + hw, y, '#a9a69d');
			R(cx + hw - 2, y, cx + hw, y, '#8f8c84');
		}
		// water
		R(cx - 16, rim, cx + 16, rim, winter ? '#cfe3ea' : '#5fa8d8');
		R(cx - 9, rim, cx - 6, rim, winter ? '#eef6f8' : '#a9dcf5');
		R(cx + 5, rim, cx + 7, rim, winter ? '#eef6f8' : '#a9dcf5');
		// pedestal, a little wider in the middle
		for (y = rim + 7; y < GROUND - 3; y++) {
			var w = 3 + (y > rim + 12 && y < GROUND - 8 ? 1 : 0);
			R(cx - w, y, cx + w, y, '#b3b0a7');
			R(cx + w - 1, y, cx + w, y, '#8f8c84');
		}
		// base
		R(cx - 9, GROUND - 3, cx + 9, GROUND - 1, '#a9a69d');
		R(cx + 6, GROUND - 3, cx + 9, GROUND - 1, '#8f8c84');
		R(cx - 9, GROUND - 3, cx + 9, GROUND - 3, '#bdbab1');
		if (winter) {
			for (x = cx - 18; x <= cx + 18; x += 2) R(x, rim - 1, x + 1, rim - 1, '#f4f7fa');
			R(cx - 9, GROUND - 4, cx + 9, GROUND - 4, '#f4f7fa');
		}
	}

	// Draws a line one pixel wide (Bresenham).
	function line(R, x0, y0, x1, y1, color) {
		var dx = Math.abs(x1 - x0), sx = x0 < x1 ? 1 : -1;
		var dy = -Math.abs(y1 - y0), sy = y0 < y1 ? 1 : -1;
		var err = dx + dy;
		for (;;) {
			R(x0, y0, x0, y0, color);
			if (x0 === x1 && y0 === y1) return;
			var e2 = 2 * err;
			if (e2 >= dy) { err += dy; x0 += sx; }
			if (e2 <= dx) { err += dx; y0 += sy; }
		}
	}

	// A bare oak: tapered trunk with a root flare, furrowed bark lit from the
	// left, a tapering branch with forked twigs, a stub going up out of frame.
	// Coordinates are relative to OX.
	function drawTree(R, winter) {
		var cx = 266;
		var x, y;
		var BARK = '#5f4d3e', RIDGE = '#7b6853', FURROW = '#3a2e25', SHADE = '#4a3c30', EDGE = '#2e241d';

		for (y = -OY; y < GROUND; y++) {
			// taper from 10 to 13 px half-width, flaring into roots near the ground
			var hw = 10 + Math.round(3 * Math.max(0, y) / GROUND) - (y < -20 ? 1 : 0);
			var flare = y > GROUND - 12 ? Math.round(Math.pow((y - (GROUND - 12)) / 12, 2) * 9) : 0;
			// bark edges are never perfectly straight
			var left = cx - hw - flare + Math.round(Math.sin(y * 0.21) * 0.8);
			var right = cx + hw + flare + Math.round(Math.sin(y * 0.17 + 2) * 0.8);
			for (x = left; x <= right; x++) {
				var u = x - left;
				var f = (u + Math.round(Math.sin(y * 0.18 + u * 0.9) * 1.4) + 50) % 5;
				var color = f === 0 ? FURROW : f === 2 ? RIDGE : BARK;
				if (x > right - 4 && color === RIDGE) color = BARK; // shaded side
				if (x > right - 2) color = color === FURROW ? EDGE : SHADE;
				R(x, y, x, y, color);
			}
			R(left, y, left, y, EDGE);
			R(right, y, right, y, EDGE);
		}

		// lichen and a knot hole
		var lichen = [[258, 22], [261, 23], [259, 61], [272, 96], [257, 104], [264, 7]];
		lichen.forEach(function (p) { R(p[0], p[1], p[0] + 1, p[1], '#9aa781'); });
		R(263, 78, 266, 82, FURROW);
		R(264, 79, 265, 81, '#1c1510');
		R(262, 77, 267, 77, RIDGE);

		// branch: thick at the trunk, thin at the tip, top edge level where birds perch
		var tip = 152;
		for (x = tip; x < cx - 9; x++) {
			var t = (x - tip) / (cx - 9 - tip);
			var th = 3 + Math.round(t * 4);
			var lift = x < 172 ? Math.round((172 - x) / 5) : 0;
			var top = BRANCH_Y - lift;
			R(x, top, x, top + th - 1, BARK);
			R(x, top, x, top, RIDGE);
			R(x, top + th - 1, x, top + th - 1, SHADE);
			if (winter && x % 2 === 0) R(x, top - 1, x, top - 1, '#f4f7fa');
		}
		// collar where the branch meets the trunk
		R(cx - 12, BRANCH_Y - 1, cx - 9, BRANCH_Y + 6, BARK);
		R(cx - 12, BRANCH_Y + 6, cx - 9, BRANCH_Y + 6, SHADE);

		// twigs
		var twigs = [
			[164, 42, 158, 33], [158, 33, 154, 28], [158, 33, 160, 26],
			[176, 43, 172, 36], [172, 36, 170, 31],
			[214, 43, 218, 35], [218, 35, 216, 30], [218, 35, 222, 31],
			[238, 47, 242, 53]
		];
		twigs.forEach(function (tw) {
			line(R, tw[0], tw[1], tw[2], tw[3], SHADE);
			if (winter) R(tw[2], tw[3] - 1, tw[2], tw[3] - 1, '#f4f7fa');
		});

		// a second limb heading up out of frame
		for (y = -OY; y < 18; y++) {
			x = cx - 10 - Math.round((18 - y) * 0.75);
			R(x - 2, y, x + 2, y, BARK);
			R(x - 2, y, x - 2, y, RIDGE);
			R(x + 2, y, x + 2, y, SHADE);
		}

		drawLeaves(R);

		// roots meeting the ground
		R(cx - 22, GROUND - 1, cx - 17, GROUND - 1, SHADE);
		R(cx + 18, GROUND - 1, cx + 23, GROUND - 1, EDGE);
		if (winter) R(cx - 21, GROUND - 2, cx - 16, GROUND - 2, '#f4f7fa');
	}

	// Leafy clusters at the twig tips and a crown above, in tree coordinates.
	var CROWN = [
		[150, -30, 15], [178, -36, 17], [208, -28, 15], [240, -38, 13], [296, -32, 17],
		[326, -18, 13], [192, -12, 11], [160, -10, 9], [312, 2, 10], [282, -6, 9]
	];
	var TWIG_TUFTS = [[154, 27, 6], [161, 25, 5], [170, 30, 5], [218, 30, 6], [222, 29, 4], [243, 54, 4]];

	function drawLeaves(R) {
		var SHADE = '#4a3c30';
		// small branches up in the crown, there all year
		[[235, -10, 200, -22], [200, -22, 178, -33], [200, -22, 194, -40], [226, -24, 246, -40],
			[244, -28, 160, -12], [276, -20, 298, -31], [298, -31, 326, -20], [298, -31, 304, -40],
			[276, 0, 312, 2]].forEach(function (tw) { line(R, tw[0], tw[1], tw[2], tw[3], SHADE); });

		var look = FOLIAGE[foliage()];
		if (!look.density) return;
		var seen = {};
		CROWN.concat(TWIG_TUFTS).forEach(function (cl) {
			for (var dy = -cl[2]; dy <= cl[2]; dy++) {
				for (var dx = -cl[2]; dx <= cl[2]; dx++) {
					var d = Math.sqrt(dx * dx + dy * dy) / cl[2];
					if (d > 1) continue;
					var x = cl[0] + dx, y = cl[1] + dy;
					if (seen[x + ',' + y]) continue;
					// leaves come in little 2 x 2 clumps, thinner toward the edge
					var cell = ((((x >> 1) + 500) * 73856093) ^ (((y >> 1) + 500) * 19349663)) >>> 0;
					if ((cell % 1000) / 1000 > look.density * (1.2 - d * 0.7)) continue;
					var px = ((x * 2654435761) ^ (y * 40503)) >>> 0;
					if (look.small && px % 3) continue;
					if (px % 7 === 0) continue;
					seen[x + ',' + y] = true;
					var i = (cell >>> 10) % look.colors.length;
					// the first colour is the sunlit one: more of it on top
					if (dy < -cl[2] * 0.3 && px % 3 === 0) i = 0;
					R(x, y, x, y, look.colors[i]);
				}
			}
		});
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
		this.x = fromLeft ? -20 : rand(OX + 40, OX + 150);
		this.y = fromLeft ? rand(-20, 40) : -OY - 20;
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
		b.push(fly(null, right ? W + 20 : -20, rand(-OY, 30)), call(function (bb) {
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
	function sizeCanvas() {
		var avail = canvas.parentNode.clientWidth || W * SCALE;
		// whole-number scales keep pixels even; narrow phones get a fitted one
		SCALE = avail >= W ? Math.min(3, Math.floor(avail / W)) : avail / W;
		canvas.style.width = W * SCALE + 'px';
		canvas.style.height = H * SCALE + 'px';
	}
	sizeCanvas();
	window.addEventListener('resize', sizeCanvas);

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
		ctx.save();
		ctx.translate(0, OY);
		for (var i = 0; i < particles.length; i++) {
			var p = particles[i];
			ctx.fillStyle = p.color;
			ctx.fillRect(Math.round(p.x), Math.round(p.y), p.w || 1, 1);
		}
		for (var j = 0; j < birds.length; j++) drawBird(birds[j]);
		ctx.restore();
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

		if (Math.random() < leafFallRate() * dt) {
			var cl = pick(CROWN.concat(TWIG_TUFTS));
			particles.push({
				x: OX + cl[0] + rand(-cl[2], cl[2]) * 0.7, y: cl[1] + rand(-cl[2], cl[2]) * 0.5,
				vx: rand(-3, 3), vy: rand(7, 11), leaf: true, w: 2, t: rand(0, 6),
				color: pick(FOLIAGE[foliage()].colors), floor: GROUND - 1 - Math.floor(rand(0, 3)), life: 40
			});
		}

		particles.forEach(function (p) {
			if (p.leaf) {
				// flutter side to side on the way down, then rest on the grass
				if (p.y < p.floor) {
					p.t += dt;
					p.x += (p.vx + Math.sin(p.t * 2.2) * 10) * dt;
					p.w = Math.sin(p.t * 2.2) > 0.6 ? 1 : 2;
				}
				p.y = Math.min(p.floor, p.y + p.vy * dt);
				p.life -= dt;
				return;
			}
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
		var y = Math.floor((clientY - r.top) / r.height * H) - OY;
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

	function birdNear(clientX, clientY, reach) {
		var r = canvas.getBoundingClientRect();
		var x = (clientX - r.left) / r.width * W;
		var y = (clientY - r.top) / r.height * H - OY;
		var best = null, bestD = reach * reach;
		birds.forEach(function (b) {
			var box = frameBox(b);
			var dx = box.x + FS / 2 - x, dy = box.y + FS / 2 - y;
			if (dx * dx + dy * dy < bestD) { best = b; bestD = dx * dx + dy * dy; }
		});
		return best;
	}

	var hovered = null;
	var lastPointer = 'mouse';
	var tipTimer = 0;
	canvas.addEventListener('pointerdown', function (e) { lastPointer = e.pointerType; });
	canvas.addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse') lastPointer = 'mouse'; });

	canvas.addEventListener('mousemove', function (e) {
		if (lastPointer === 'touch' || lastPointer === 'pen') return; // taps are handled on click
		var b = birdAt(e.clientX, e.clientY);
		if (b) {
			tip.textContent = SPECIES[b.species].name;
			tip.style.left = e.clientX + 14 + 'px';
			tip.style.top = e.clientY - 28 + 'px';
			tip.hidden = false;
			canvas.style.cursor = 'pointer';
		} else if (hovered) {
			tip.hidden = true;
			canvas.style.cursor = '';
		}
		hovered = b;
	});

	canvas.addEventListener('mouseleave', function () {
		if (lastPointer === 'touch' || lastPointer === 'pen') return;
		tip.hidden = true;
		canvas.style.cursor = '';
		hovered = null;
	});

	// On touch screens there is no hover, so the first tap names the bird
	// and a second tap on the same bird opens iNaturalist.

	canvas.addEventListener('click', function (e) {
		var b = birdAt(e.clientX, e.clientY);
		if (lastPointer !== 'touch' && lastPointer !== 'pen') {
			if (b) window.open(SPECIES[b.species].url, '_blank', 'noopener');
			return;
		}
		clearTimeout(tipTimer);
		if (!b) b = birdNear(e.clientX, e.clientY, 14); // fingers are bigger than chickadees
		if (b && b === hovered && !tip.hidden) {
			tip.hidden = true;
			hovered = null;
			window.open(SPECIES[b.species].url, '_blank', 'noopener');
			return;
		}
		hovered = b;
		if (!b) { tip.hidden = true; return; }
		tip.textContent = SPECIES[b.species].name;
		tip.style.left = Math.max(4, Math.min(window.innerWidth - 180, e.clientX - 60)) + 'px';
		tip.style.top = e.clientY - 40 + 'px';
		tip.hidden = false;
		tipTimer = setTimeout(function () { tip.hidden = true; hovered = null; }, 3000);
	});

	// ------------------------------------------------------------ on and off

	function playing() {
		try { return localStorage.getItem(STORAGE_KEY) !== 'off'; } catch (err) { return true; }
	}

	function apply() {
		toggle.hidden = reducedMotion.matches;
		toggle.textContent = playing() ? 'Pause' : 'Play';
		toggle.setAttribute('aria-pressed', playing() ? 'false' : 'true');
		if (hint) {
			hint.textContent = noHover.matches
				? 'Tap a bird for its name, tap again for iNaturalist.'
				: 'Hover a bird for its name, click it for iNaturalist.';
		}
		if (reducedMotion.matches) { stop(); stillLife(); return; }
		if (playing()) start(); else { stop(); draw(); }
	}

	toggle.addEventListener('click', function () {
		try { localStorage.setItem(STORAGE_KEY, playing() ? 'off' : 'on'); } catch (err) { /* private mode */ }
		apply();
	});

	function listen(mq, fn) {
		if (mq.addEventListener) mq.addEventListener('change', fn);
		else if (mq.addListener) mq.addListener(fn);
	}
	listen(noHover, apply);
	listen(reducedMotion, apply);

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
