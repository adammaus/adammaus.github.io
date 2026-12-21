/*
 * WI Birds, part 1 of 3: the yard itself.
 *
 * Sky, far-off backdrop, bird bath, feeder, suet cage and the bur oak, drawn
 * for the visitor's season and time of day (or the ones picked with the
 * buttons). Also the shared places critters can stand (SPOTS).
 *
 * Everything is in art pixels. "Yard coordinates" start OY pixels below the
 * top of the canvas, so the sky can grow without moving anything else.
 */
(function () {
	'use strict';

	var WIB = window.WIBirds = window.WIBirds || {};

	var W = 360; // scene size in art pixels
	var H = 190;
	var OX = 80; // feeder, suet and tree sit this far right, leaving room for the bath
	var OY = 40; // open sky above the yard; yard coordinates start below it

	function rand(a, b) { return a + Math.random() * (b - a); }
	function chance(p) { return Math.random() < p; }
	function pick(list) { return list[Math.floor(Math.random() * list.length)]; }


	var GROUND = 128;
	var TRAY_Y = 59;
	var BRANCH_Y = 44;
	// The low branch is crooked: its top edge zigzags through these points
	// (tree x, rise or drop from BRANCH_Y), lifting at the thin tip.
	var BRANCH_BENDS = [[150, -8], [158, -5], [168, -1], [178, 1], [190, -1], [198, -2], [208, 1], [218, 2], [230, 0], [244, 2], [257, 0]];
	function branchTop(x) {
		var b = BRANCH_BENDS;
		if (x <= b[0][0]) return BRANCH_Y + b[0][1];
		for (var i = 1; i < b.length; i++) {
			if (x <= b[i][0]) {
				var t = (x - b[i - 1][0]) / (b[i][0] - b[i - 1][0]);
				return BRANCH_Y + Math.round(b[i - 1][1] + (b[i][1] - b[i - 1][1]) * t);
			}
		}
		return BRANCH_Y + b[b.length - 1][1];
	}
	var BATH_X = 44, BATH_RIM = 100;
	// The wren's nest box on its post, on the lawn just right of the bath.
	var BOX_X = 74, BOX_TOP = 70; // top-left of the box; the post stands on the ground

	// Places a critter can be. kind says what sort of place it is; group
	// lets a species keep, say, the whole feeder to one bird at a time.
	var SPOTS = {
		tray0: { x: OX + 97, y: TRAY_Y, kind: 'tray', group: 'feeder' },
		tray1: { x: OX + 145, y: TRAY_Y, kind: 'tray', group: 'feeder' },
		// a woodpecker clinging to either end of the tray, bill reaching over the lip
		trayEdgeL: { x: OX + 87, y: 64, kind: 'trayCling', group: 'feeder', faceRight: true },
		trayEdgeR: { x: OX + 153, y: 64, kind: 'trayCling', group: 'feeder', faceLeft: true },
		cling: { x: OX + 152, y: 94, kind: 'cling', group: 'suet', faceRight: true },
		hang: { x: OX + 164, y: 101, kind: 'hang', group: 'suet' },
		clingR: { x: OX + 176, y: 94, kind: 'cling', group: 'suet', faceLeft: true },
		suetTop: { x: OX + 170, y: 71, kind: 'top', group: 'suet' },
		branch0: { x: OX + 182, y: branchTop(182), kind: 'branch' },
		branch1: { x: OX + 203, y: branchTop(203), kind: 'branch' },
		branch2: { x: OX + 226, y: branchTop(226), kind: 'branch' },
		// on the bur oak limb above, where it levels out toward its tip
		upper0: { x: OX + 213, y: 0, kind: 'branch' },
		upper1: { x: OX + 229, y: 4, kind: 'branch' },
		// the knob on the very tip of the feeder roof (perched on like a branch)
		feederTop: { x: OX + 120, y: 21, kind: 'branch', roof: true },
		trunk: { x: OX + 254, y: 84, kind: 'trunk', faceRight: true },
		bathRim: { x: 30, y: BATH_RIM, kind: 'rim', faceRight: true },
		bathRim2: { x: 60, y: BATH_RIM, kind: 'rim', faceLeft: true },
		bathIn: { x: 44, y: BATH_RIM, kind: 'bath', group: 'bath' },
		// the nest box: on its roof, and feet on the rim of the entrance hole
		boxRoof: { x: BOX_X + 9, y: BOX_TOP, kind: 'boxRoof' },
		boxHole: { x: BOX_X + 9, y: BOX_TOP + 14, kind: 'boxHole', faceRight: true }
	};

	// The yard follows the visitor's date and clock unless they pick a
	// season or time of day with the buttons under the scene.
	var view = { season: null, time: null };

	function seasonNow() {
		return ['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer',
			'fall', 'fall', 'fall', 'winter'][new Date().getMonth()];
	}
	function season() { return view.season || seasonNow(); }
	function isWinter() { return season() === 'winter'; }

	// Sunrise and sunset at Madison's latitude for today, on the visitor's
	// own clock: the sun's declination and the equation of time, with solar
	// noon at 12:00 local standard time (13:00 in daylight time). Dawn runs
	// from civil twilight, when chickadees start calling, to a bit after
	// sunrise; dusk mirrors it.
	var LATITUDE = 43.07;
	function sunTimes(d) {
		var doy = (d - new Date(d.getFullYear(), 0, 0)) / 864e5;
		var g = 2 * Math.PI / 365 * (doy - 1);
		var decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) +
			0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
		var eqTime = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) -
			0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g)); // minutes
		var lat = LATITUDE * Math.PI / 180;
		var cosH = (Math.sin(-0.833 * Math.PI / 180) - Math.sin(lat) * Math.sin(decl)) / (Math.cos(lat) * Math.cos(decl));
		var halfDay = Math.acos(Math.max(-1, Math.min(1, cosH))) * 180 / Math.PI / 15; // hours
		var jan = new Date(d.getFullYear(), 0, 1).getTimezoneOffset();
		var jul = new Date(d.getFullYear(), 6, 1).getTimezoneOffset();
		var noon = 12 - eqTime / 60 + (d.getTimezoneOffset() < Math.max(jan, jul) ? 1 : 0);
		return { rise: noon - halfDay, set: noon + halfDay };
	}

	function timeNow() {
		var d = new Date();
		var sun = sunTimes(d);
		var h = d.getHours() + d.getMinutes() / 60;
		if (h >= sun.rise - 0.6 && h < sun.rise + 0.4) return 'dawn';
		if (h >= sun.set - 0.4 && h < sun.set + 0.6) return 'dusk';
		return h > sun.rise && h < sun.set ? 'day' : 'night';
	}
	function timeOfDay() { return view.time || timeNow(); }
	function isNight() { return timeOfDay() === 'night'; }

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
		if (view.season) return { spring: 'spring', summer: 'summer', fall: 'fall', winter: 'winter' }[view.season];
		var m = new Date().getMonth();
		return ['winter', 'winter', 'bare', 'buds', 'spring', 'summer', 'summer', 'summer',
			'earlyFall', 'fall', 'lateFall', 'winter'][m];
	}
	// Leaves that drift down in fall, per second.
	function leafFallRate() {
		var f = foliage();
		return f === 'fall' ? 0.5 : f === 'lateFall' ? 0.2 : f === 'earlyFall' ? 0.05 : 0;
	}

	// Sky bands (top to horizon), the far-off backdrop, and a wash over the
	// yard for each time of day.
	var SKY = {
		day: { bands: ['#8cc4ea', '#9ccdee', '#acd6f1', '#bddff4', '#cde7f6'], far: '#a9bccb', near: '#9cb2c2', tint: null },
		dawn: { bands: ['#7f8fc6', '#a59ac6', '#d9a6b8', '#f2b8a4', '#f8cf9c'], far: '#a493ab', near: '#94849d', tint: 'rgba(255, 160, 110, 0.1)' },
		dusk: { bands: ['#5f6fae', '#9a7fb3', '#d88fa0', '#f0a58a', '#f6c487'], far: '#8f7d9a', near: '#7f6e8c', tint: 'rgba(240, 120, 110, 0.14)' },
		night: { bands: ['#0c1428', '#111b33', '#16213d', '#1b2847', '#213052'], far: '#2a3552', near: '#232d48', tint: 'rgba(14, 22, 52, 0.55)' }
	};

	function painter(c) {
		return function (x0, y0, x1, y1, color) {
			c.fillStyle = color;
			c.fillRect(x0, y0, x1 - x0 + 1, y1 - y0 + 1);
		};
	}

	function drawScenery(c) {
		var time = timeOfDay();
		var look = SKY[time];
		var R = painter(c);
		c.clearRect(0, 0, W, H);

		// sky in flat bands with a dithered seam, the pixel-art way
		var horizon = OY + GROUND;
		var bandH = horizon / look.bands.length;
		for (var y = 0; y < H; y++) {
			var band = Math.min(look.bands.length - 1, Math.floor(y / bandH));
			var into = y - band * bandH;
			for (var x = 0; x < W; x += 1) {
				var b = band;
				if (band > 0 && into < 2 && (x + y) % 2 === 0) b = band - 1;
				R(x, y, x, y, look.bands[b]);
			}
		}
		if (time === 'night') drawNightSky(R);

		c.save();
		c.translate(0, OY);
		drawBackdrop(R, look, time);
		c.restore();

		// the yard on its own layer, washed with the light of the hour
		var layer = document.createElement('canvas');
		layer.width = W;
		layer.height = H;
		var lc = layer.getContext('2d');
		drawYard(lc);
		if (look.tint) {
			lc.globalCompositeOperation = 'source-atop';
			lc.fillStyle = look.tint;
			lc.fillRect(0, 0, W, H);
		}
		c.drawImage(layer, 0, 0);
	}

	function drawNightSky(R) {
		// stars, fixed in place
		// stars sprinkled at random (the same sprinkle every night)
		var seed = 20261218;
		var rnd = function () {
			seed = (seed + 0x6d2b79f5) | 0;
			var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
			t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
			return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
		};
		for (var i = 0; i < 90; i++) {
			var x = Math.floor(rnd() * W);
			var y = Math.floor(Math.pow(rnd(), 1.4) * (OY + GROUND - 12)); // thinner near the horizon
			var kind = rnd();
			if (Math.abs(x - 64) < 9 && Math.abs(y - 26) < 9) continue; // not on the moon
			if (kind < 0.12) {
				// a few bright ones with a little twinkle cross
				R(x, y, x, y, '#ffffff');
				R(x - 1, y, x - 1, y, '#6f80ad');
				R(x + 1, y, x + 1, y, '#6f80ad');
				R(x, y - 1, x, y - 1, '#6f80ad');
				R(x, y + 1, x, y + 1, '#6f80ad');
			} else {
				R(x, y, x, y, kind < 0.45 ? '#dfe6f7' : '#8494c0');
			}
		}
		// the moon in its real phase
		var age = ((Date.now() - Date.UTC(2000, 0, 6, 18, 14)) / 864e5) % 29.530588;
		var k = Math.cos(2 * Math.PI * age / 29.530588);
		var waxing = age < 29.530588 / 2;
		var mx = 64, my = 26, r = 6;
		for (var dy = -r; dy <= r; dy++) {
			for (var dx = -r; dx <= r; dx++) {
				if (dx * dx + dy * dy > r * r + 2) continue;
				var nx = dx / r, edge = k * Math.sqrt(Math.max(0, 1 - (dy / r) * (dy / r)));
				var lit = waxing ? nx > edge : nx < -edge;
				R(mx + dx, my + dy, mx + dx, my + dy, lit ? ((dx * 3 + dy * 5) % 7 === 0 ? '#d9d6c4' : '#f3f0dc') : '#26314f');
			}
		}
	}

	// A neighbor's house and trees, far off and flat, sitting on the horizon.
	// Yard coordinates.
	function drawBackdrop(R, look, time) {
		var g = GROUND;
		var winter = isWinter();
		var SNOW = time === 'night' ? '#7f8db0' : time === 'day' ? '#f4f7fa' : '#e9dde4';
		var x, y;

		// spruces
		[[14, 40], [32, 30], [214, 34], [228, 26]].forEach(function (sp) {
			var cx = sp[0], tall = sp[1];
			for (y = 0; y < tall; y++) {
				var w = Math.floor(y * 0.28) + (y % 6 < 3 ? 0 : 1);
				R(cx - w, g - tall + y, cx + w, g - tall + y, look.near);
			}
		});

		// small oaks: short trunk, a few crooked limbs, a broad lumpy crown
		// that is leafy from late spring to fall and bare otherwise
		var leafy = ['spring', 'summer', 'earlyFall', 'fall'].indexOf(foliage()) >= 0;
		var sparse = foliage() === 'lateFall';
		[[160, 13, 1], [190, 10, -1]].forEach(function (t) {
			var cx = t[0], trunk = t[1], dir = t[2];
			var fork = g - trunk;
			R(cx - 1, fork, cx + 1, g - 1, look.near);
			R(cx - 2, g - 2, cx + 2, g - 1, look.near);
			var limbs = [
				[cx, fork, cx - 9 * dir, fork - 8], [cx - 9 * dir, fork - 8, cx - 14 * dir, fork - 11],
				[cx, fork, cx + 2 * dir, fork - 11], [cx + 2 * dir, fork - 11, cx - 3 * dir, fork - 17],
				[cx + 2 * dir, fork - 11, cx + 7 * dir, fork - 16],
				[cx, fork + 2, cx + 10 * dir, fork - 5], [cx + 10 * dir, fork - 5, cx + 14 * dir, fork - 7]
			];
			limbs.forEach(function (l) { line(R, l[0], l[1], l[2], l[3], look.near); });
			if (!leafy && !sparse) return;
			// crown: overlapping lumps, wider than tall, like an open-grown oak
			var lumps = [[-11, -9, 5], [-4, -14, 6], [4, -15, 5], [10, -9, 5], [0, -9, 6], [-14, -6, 3], [14, -6, 3]];
			lumps.forEach(function (lp) {
				var lx = cx + lp[0] * dir, ly = fork + lp[1], r = lp[2];
				for (var dy = -r; dy <= r; dy++) {
					for (var dx = -r - 1; dx <= r + 1; dx++) {
						if ((dx * dx) / ((r + 1) * (r + 1)) + (dy * dy) / (r * r) > 1) continue;
						if (sparse && ((lx + dx) * 7 + (ly + dy) * 13) % 5 > 0) continue;
						if ((dx * dx) / ((r + 1) * (r + 1)) + (dy * dy) / (r * r) > 0.7 && ((lx + dx) * 3 + (ly + dy) * 5) % 4 === 0) continue;
						R(lx + dx, ly + dy, lx + dx, ly + dy, look.near);
					}
				}
			});
		});

		// the house: gable roof, chimney, two windows and a door
		var L = 80, Rt = 140, top = g - 28, peak = g - 48;
		R(L, top, Rt, g - 1, look.far);
		for (y = peak; y < top; y++) {
			var half = Math.round((y - peak) * 1.6) + 2;
			R(110 - half, y, 110 + half, y, look.near);
		}
		R(L - 3, top, Rt + 3, top + 1, look.near);
		R(127, peak + 2, 132, peak + 12, look.near);
		if (winter) {
			for (y = peak; y < top; y++) {
				var hw = Math.round((y - peak) * 1.6) + 2;
				R(110 - hw, y, 110 - hw, y, SNOW);
				R(110 + hw, y, 110 + hw, y, SNOW);
			}
			R(127, peak + 1, 132, peak + 1, SNOW);
		}
		var lit = time === 'night' || time === 'dusk';
		var win = function (wx, on) {
			R(wx, top + 7, wx + 7, top + 14, on ? '#f2cf6b' : look.near);
			R(wx + 3, top + 7, wx + 4, top + 14, on ? '#d9a94a' : look.far);
		};
		win(88, lit);
		win(124, time === 'night');
		R(105, g - 15, 114, g - 1, look.near);
		if (lit) R(107, g - 13, 112, g - 11, '#f2cf6b');
	}

	function drawYard(c) {
		var R = painter(c);
		var x, y, i;
		var winter = isWinter();
		c.save();
		c.translate(0, OY);

		// ground, edge to edge
		for (x = 0; x < W; x++) {
			y = GROUND;
			if (winter) {
				// a blanket of snow with soft drifts and blue-grey shadows
				var drift = Math.round(Math.sin(x * 0.09) + Math.sin(x * 0.23 + 1) * 0.6);
				var top = y - 1 - Math.max(0, drift);
				R(x, top, x, H - OY - 1, '#eef2f6');
				R(x, top, x, top, '#ffffff');
				if ((x * 13) % 29 < 4) R(x, y + 5 + (x * 5) % 11, x + 1, y + 5 + (x * 5) % 11, '#dbe3ec');
				if (drift < 0 && x % 3 === 0) R(x, top + 2, x, top + 2, '#dbe3ec');
				continue;
			}
			R(x, y, x, H - OY - 1, '#5a9440');
			if ((x * 13) % 29 < 3) R(x, y + 6 + (x * 5) % 9, x, y + 6 + (x * 5) % 9, '#4f8638');
			R(x, y, x, y + 1, '#6aa84f');
		}
		for (x = 15; x < W; x += 3) {
			// grass tufts; in winter only a few dry stalks poke through the snow
			if (!winter && (x * 7) % 11 < 4) R(x, GROUND - 2, x, GROUND - 1, '#6aa84f');
			if (winter && (x * 7) % 23 < 3) R(x, GROUND - 3, x, GROUND - 2, '#a39a7c');
		}

		drawBirdBath(R, winter);
		drawNestBox(R, winter);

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
	// The nest box: a wooden box with a round hole, on a post (18 x 58).
	var NEST_BOX = {
		colors: { a: '#2a1d14', b: '#7a5a3c', c: '#d9b27c', d: '#b88a55', e: '#160f0a', f: '#7a6042', g: '#543e28' },
		rows: [
			'..aaaaaaaaaaaaaaa.', '.abbbbbbbbbbbbbbba', 'abbbbbbbbbbbbbbbba', 'aaaaaaaaaaaaaaaaa.',
			'.acccccccccccccda.', '.acccccccccccccda.', '.acccccccccccccda.', '.acccccccccccccda.',
			'.acccccaaaaccccda.', '.accccaeeeeacccda.', '.accccaeeeeacccda.', '.accccaeeeeacccda.',
			'.acccccaaaaccccda.', '.acccccccccccccda.', '.acccccccccccccda.', '.acccccccccccccda.',
			'.acccccccccccccda.', '.acccccccccccccda.', '.acccccccccccccda.', '.acccccccccccccda.',
			'.acccccccccccccda.', '.adddddddddddddda.', '.aaaaaaaaaaaaaaaa.'
		],
		post: '......afffga......', foot: '....aafffggaa.....'
	};
	function drawNestBox(R, winter) {
		var rows = NEST_BOX.rows.slice();
		while (rows.length < GROUND - BOX_TOP - 1) rows.push(NEST_BOX.post);
		rows.push(NEST_BOX.foot);
		rows.forEach(function (row, y) {
			for (var x = 0; x < row.length; x++) {
				var k = row[x];
				if (k !== '.') R(BOX_X + x, BOX_TOP + y, BOX_X + x, BOX_TOP + y, NEST_BOX.colors[k]);
			}
		});
		if (winter) R(BOX_X + 2, BOX_TOP - 1, BOX_X + 16, BOX_TOP - 1, '#f4f7fa'); // snow on the roof
	}

	function drawBirdBath(R, winter) {
		var cx = BATH_X;
		var rim = BATH_RIM;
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
		// heated, so the water stays open all winter
		R(cx - 16, rim, cx + 16, rim, '#5fa8d8');
		R(cx - 9, rim, cx - 6, rim, '#a9dcf5');
		R(cx + 5, rim, cx + 7, rim, '#a9dcf5');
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
		// the heater's cord, down the pedestal and off through the grass
		var CORD = '#2b2b2e';
		R(cx + 2, rim + 6, cx + 5, rim + 6, CORD);
		R(cx + 5, rim + 6, cx + 5, GROUND - 4, CORD);
		R(cx + 6, GROUND - 4, cx + 10, GROUND - 4, CORD);
		if (!winter) {
			R(cx + 10, GROUND - 3, cx + 10, GROUND, CORD);
			R(cx + 11, GROUND, cx + 17, GROUND, CORD);
		} else {
			R(cx + 10, GROUND - 3, cx + 10, GROUND - 2, CORD);
		}
		if (winter) {
			// snow only on the outer lip: the heater melts the rest
			R(cx - 18, rim - 1, cx - 17, rim - 1, '#f4f7fa');
			R(cx + 17, rim - 1, cx + 18, rim - 1, '#f4f7fa');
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
			var top = branchTop(x);
			// knuckles where it bends
			var bend = BRANCH_BENDS.some(function (b) { return Math.abs(b[0] - x) < 2 && b[0] > 160 && b[0] < 250; });
			if (bend) R(x, top + th, x, top + th, SHADE);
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
		// twigs follow the bends of the branch they grow from
		var shiftAt = {};
		twigs = twigs.map(function (tw) {
			var dy = tw[1] >= BRANCH_Y - 2 ? branchTop(tw[0]) - BRANCH_Y : (shiftAt[tw[0] + ',' + tw[1]] || 0);
			shiftAt[tw[2] + ',' + tw[3]] = dy;
			return [tw[0], tw[1] + dy, tw[2], tw[3] + dy];
		});
		twigs.forEach(function (tw) {
			line(R, tw[0], tw[1], tw[2], tw[3], SHADE);
			if (winter) R(tw[2], tw[3] - 1, tw[2], tw[3] - 1, '#f4f7fa');
		});

		// the upper crown: stout, crooked bur oak limbs
		LIMBS.forEach(function (seg) {
			var steps = Math.max(1, Math.round(Math.sqrt((seg.x1 - seg.x0) * (seg.x1 - seg.x0) + (seg.y1 - seg.y0) * (seg.y1 - seg.y0))));
			for (var k = 0; k <= steps; k++) {
				var px = Math.round(seg.x0 + (seg.x1 - seg.x0) * k / steps);
				var py = Math.round(seg.y0 + (seg.y1 - seg.y0) * k / steps);
				var th = seg.t0 + (seg.t1 - seg.t0) * k / steps;
				var r = Math.max(0, Math.round(th / 2 - 0.5));
				R(px - r, py - r + 1, px + r, py + r + 1, SHADE); // underside
				R(px - r, py - r, px + r, py + r - (r > 0 ? 1 : 0), BARK);
				if (r > 0) R(px - r, py - r, px + r - 1, py - r, (px + py) % 3 ? RIDGE : BARK); // lit top, rough
				if (winter && r > 0 && Math.abs(seg.y1 - seg.y0) < Math.abs(seg.x1 - seg.x0) && (px % 3)) {
					R(px, py - r - 1, px, py - r - 1, '#f4f7fa');
				}
			}
		});
		// craggy knobs where limbs fork
		LIMBS.forEach(function (seg) {
			if (seg.t0 >= 3 && seg.knob) R(seg.x0 - 1, seg.y0 - 2, seg.x0, seg.y0 - 2, SHADE);
		});

		drawLeaves(R);

		// roots meeting the ground
		R(cx - 22, GROUND - 1, cx - 17, GROUND - 1, SHADE);
		R(cx + 18, GROUND - 1, cx + 23, GROUND - 1, EDGE);
		if (winter) R(cx - 21, GROUND - 2, cx - 16, GROUND - 2, '#f4f7fa');
	}

	// Leafy clusters at the twig tips and a crown above, in tree coordinates.
	// Bur oak limbs, built once from a fixed seed so the tree is the same on
	// every visit: each limb zigzags (bur oaks are famously crooked), tapers,
	// and forks into shorter, stubbier limbs. Leaf clusters go on the tips.
	var LIMBS = [];
	var LIMB_TIPS = [];
	(function growCrown() {
		var seed = 1918;
		function rnd() {
			seed = (seed + 0x6d2b79f5) | 0;
			var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
			t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
			return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
		}
		function limb(x, y, ang, len, th, depth) {
			var heading = ang;
			var left = len;
			while (left > 0) {
				// short crooked segments, turning back and forth
				var segLen = Math.min(left, 5 + rnd() * 6);
				heading = ang + (rnd() - 0.5) * 0.9;
				var nx = x + Math.cos(heading) * segLen;
				var ny = y + Math.sin(heading) * segLen;
				var nth = Math.max(1, th - (th - 1) * segLen / left * 0.55);
				LIMBS.push({ x0: Math.round(x), y0: Math.round(y), x1: Math.round(nx), y1: Math.round(ny), t0: th, t1: nth, knob: rnd() < 0.3 });
				if (depth < 3 && th > 1.6 && rnd() < 0.55) {
					var side = rnd() < 0.5 ? -1 : 1;
					limb(nx, ny, ang + side * (0.5 + rnd() * 0.5), left * (0.45 + rnd() * 0.25), Math.max(1, nth * 0.65), depth + 1);
				}
				x = nx; y = ny; th = nth; left -= segLen;
			}
			LIMB_TIPS.push([Math.round(x), Math.round(y), depth > 1 ? 8 : 10]);
		}
		// main leader going up and left out of frame, a big side limb to the
		// left above the feeder branch, and one off the right of the trunk
		limb(258, 6, -2.15, 80, 6, 0);
		limb(259, -18, -2.7, 115, 5, 0);
		limb(256, 22, -2.8, 55, 4, 1);
		limb(272, -12, -0.85, 30, 4, 1);
		limb(262, -30, -1.7, 20, 3, 2);
	})();

	// leaves: a cluster on every limb tip, and smaller ones along thin limbs
	var CROWN = LIMB_TIPS.concat(LIMBS.filter(function (seg, i) {
		return seg.t1 <= 2.6 && i % 2 === 0;
	}).map(function (seg) { return [seg.x1, seg.y1 - 2, 7]; }));	var TWIG_TUFTS = [[154, 27, 6], [161, 25, 5], [170, 30, 5], [218, 30, 6], [222, 29, 4], [243, 54, 4]];

	function drawLeaves(R) {
		var SHADE = '#4a3c30';
		// thin twigs off the limb tips, there all year
		LIMB_TIPS.forEach(function (tp, i) {
			line(R, tp[0], tp[1], tp[0] - 3 + (i % 3) * 3, tp[1] - 4, SHADE);
		});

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


	WIB.yard = {
		W: W, H: H, OX: OX, OY: OY, GROUND: GROUND, TRAY_Y: TRAY_Y, BRANCH_Y: BRANCH_Y,
		BATH_X: BATH_X, BATH_RIM: BATH_RIM, TRUNK_X: OX + 266,
		branchTop: branchTop, SPOTS: SPOTS,
		view: view, season: season, isWinter: isWinter, timeOfDay: timeOfDay, isNight: isNight,
		foliage: foliage, leafFallRate: leafFallRate, FOLIAGE: FOLIAGE, CROWN: CROWN, TWIG_TUFTS: TWIG_TUFTS,
		drawScenery: drawScenery, line: line, painter: painter,
		rand: rand, chance: chance, pick: pick
	};
})();
