/*
 * WI Birds: drawing the yard.
 *
 * Sky, far forest, house, bird bath, feeder, suet cage, bur oak, pond and
 * garden, for the season and time of day. The engine asks for the whole
 * picture once (drawScenery) and again only when the light or season changes.
 *
 * yard.js says where things are. Functions here draw on the canvas, whose y
 * counts from the top of the sky, unless they say yard coordinates.
 */
(function () {
	'use strict';

	var WIB = window.WIBirds, Y = WIB && WIB.yard;
	if (!Y) return;
	var W = Y.W, WW = Y.WW, H = Y.H, OX = Y.OX, OY = Y.OY, GROUND = Y.GROUND;
	var FEEDER_X = Y.FEEDER_X, BRANCH_Y = Y.BRANCH_Y, BATH_X = Y.BATH_X, BATH_RIM = Y.BATH_RIM, BOX_X = Y.BOX_X;
	var POND = Y.POND, PILE_X = Y.PILE_X, BED_X = Y.BED_X;
	var seeded = Y.seeded, season = Y.season, isWinter = Y.isWinter, foliage = Y.foliage, timeOfDay = Y.timeOfDay;

	// Sky bands (top to horizon), the far-off backdrop, and a wash over the
	// yard for each time of day.
	var SKY = {
		day: { bands: ['#8cc4ea', '#9ccdee', '#acd6f1', '#bddff4', '#cde7f6'], far: '#a9bccb', near: '#9cb2c2', tint: null },
		dawn: { bands: ['#7f8fc6', '#a59ac6', '#d9a6b8', '#f2b8a4', '#f8cf9c'], far: '#a493ab', near: '#94849d', tint: 'rgba(255, 160, 110, 0.1)' },
		dusk: { bands: ['#5f6fae', '#9a7fb3', '#d88fa0', '#f0a58a', '#f6c487'], far: '#8f7d9a', near: '#7f6e8c', tint: 'rgba(240, 120, 110, 0.14)' },
		night: { bands: ['#0c1428', '#111b33', '#16213d', '#1b2847', '#213052'], far: '#2a3552', near: '#232d48', tint: 'rgba(14, 22, 52, 0.55)' }
	};

	// Fills a box of pixels, inclusive. Setting fillStyle parses the color, so
	// it is only set when the color changes.
	function painter(c) {
		var last = null;
		return function (x0, y0, x1, y1, color) {
			if (color !== last) { c.fillStyle = color; last = color; }
			c.fillRect(x0, y0, x1 - x0 + 1, y1 - y0 + 1);
		};
	}

	var art = { garden: null, brush: null, stem: null, nest: null, treats: null, crabapple: null }; // pictures, set by the engine
	// drawn over critters behind them; the snowman's nose, which may go missing;
	// and props, every look of the things that change while you watch (see engine.js)
	var layers = { yard: null, oak: null, bed: null, props: null, reeds: null, nose: null };

	// a canvas the size of the world with something drawn on it
	function drawnOn(draw) {
		var cv = document.createElement('canvas');
		cv.width = WW;
		cv.height = H;
		draw(cv.getContext('2d'));
		return cv;
	}

	// The oak in plain daylight. It's a third of the drawing time, so it's kept
	// until its leaves or bark change.
	var oakKept = null, oakKey = '';
	function unlitOak() {
		var key = season() + foliage() + Y.lateSummer();
		if (key !== oakKey) {
			oakKey = key;
			oakKept = drawnOn(drawOak);
		}
		return oakKept;
	}

	function drawScenery(c) {
		var time = timeOfDay();
		var look = SKY[time];
		var R = painter(c);
		c.clearRect(0, 0, WW, H);

		// sky in flat bands with a dithered seam, the pixel-art way
		var horizon = OY + GROUND;
		var bandH = horizon / look.bands.length;
		for (var y = 0; y < H; y++) {
			var band = Math.min(look.bands.length - 1, Math.floor(y / bandH));
			var into = y - band * bandH;
			// one fill per row; the two seam rows get every other pixel from the band above
			R(0, y, WW - 1, y, look.bands[band]);
			if (band > 0 && into < 2) {
				for (var x = y % 2; x < WW; x += 2) R(x, y, x, y, look.bands[band - 1]);
			}
		}
		if (time === 'night') drawNightSky(R);

		// (translate back rather than save/restore, which would undo the
		// painter's fillStyle behind its back)
		c.translate(0, OY);
		drawFarForest(R, look, time);
		drawBackdrop(R, look);
		c.translate(0, -OY);

		// The house, the farm and the yard are drawn apart from the sky and washed
		// with the light of the hour. The yard is a layer of its own, for cows and
		// cranes in the distance behind it. The oak and the garden bed get a layer
		// each as well, so that far crows can pass behind the one and a mouse
		// behind the other.
		function wash(cv) {
			if (!look.tint) return cv;
			var lc = cv.getContext('2d');
			lc.globalCompositeOperation = 'source-atop';
			lc.fillStyle = look.tint;
			lc.fillRect(0, 0, WW, H);
			return cv;
		}
		var oak = unlitOak();
		layers.oak = wash(drawnOn(function (lc) { lc.drawImage(oak, 0, 0); }));
		layers.yard = wash(drawnOn(function (lc) { drawYard(lc, oak); }));
		if (Y.specialDay() === 'pumpkin') drawPumpkinFace(painter(layers.yard.getContext('2d')), time === 'night' || time === 'dusk');
		layers.bed = wash(drawnOn(function (lc) { drawBed(painter(lc), isWinter(), lc); }));
		layers.props = wash(drawnOn(drawProps));
		layers.reeds = wash(drawnOn(function (lc) { drawReeds(painter(lc)); }));
		layers.nose = wash(drawnOn(function (lc) { if (isWinter()) drawCarrot(painter(lc)); }));
		c.drawImage(wash(drawnOn(function (lc) {
			var far = painter(lc);
			drawHouse(far, look);
			drawFarmHill(far, look);
		})), 0, 0);
		drawHouseLights(R, time);
		c.drawImage(layers.yard, 0, 0);
		c.drawImage(layers.bed, 0, 0);
		c.drawImage(layers.reeds, 0, 0);
	}

	function drawNightSky(R) {
		// stars sprinkled at random (the same sprinkle every night)
		var rnd = seeded(20261218);
		for (var i = 0; i < 180; i++) {
			// the first 90 are scene 1's sky, the next 90 scene 2's
			var x = Math.floor(rnd() * W) + (i < 90 ? 0 : W);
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

	// The neighbors' spruces and small oaks, flat and hazy on the horizon.
	// Yard coordinates.
	function drawBackdrop(R, look) {
		var g = GROUND;
		var y;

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
	}

	// ---------------------------------------------------- small drawing helpers

	function hexRGB(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
	function css(c) { return 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')'; }
	// t of the way from color a to color b
	function mixRGB(a, b, t) { return [0, 1, 2].map(function (i) { return Math.round(a[i] + (b[i] - a[i]) * t); }); }
	function shadeRGB(c, k) { return c.map(function (v) { return Math.max(0, Math.min(255, v + k)); }); }

	function dot(R, x, y, color) { x = Math.round(x); y = Math.round(y); R(x, y, x, y, color); }
	// a filled ellipse inside the box x0..x1, y0..y1
	function ellipse(R, x0, y0, x1, y1, color) {
		var cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rx = Math.max(0.5, (x1 - x0) / 2), ry = Math.max(0.5, (y1 - y0) / 2);
		for (var y = Math.ceil(y0); y <= Math.floor(y1); y++) {
			var k = 1 - ((y - cy) / ry) * ((y - cy) / ry);
			if (k < 0) continue;
			var hw = rx * Math.sqrt(k);
			R(Math.round(cx - hw), y, Math.round(cx + hw), y, color);
		}
	}
	// a filled polygon, row by row through pixel centers
	function polygon(R, pts, color) {
		var ys = pts.map(function (p) { return p[1]; });
		for (var y = Math.floor(Math.min.apply(null, ys)); y <= Math.ceil(Math.max.apply(null, ys)); y++) {
			var xs = [];
			for (var i = 0; i < pts.length; i++) {
				var a = pts[i], b = pts[(i + 1) % pts.length];
				if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y)) xs.push(a[0] + (y - a[1]) / (b[1] - a[1]) * (b[0] - a[0]));
			}
			xs.sort(function (p, q) { return p - q; });
			for (var j = 0; j + 1 < xs.length; j += 2) R(Math.round(xs[j]), y, Math.round(xs[j + 1]), y, color);
		}
	}
	// part of a circle's outline; angles in degrees, clockwise from 3 o'clock
	function arc(R, cx, cy, r, a0, a1, color) {
		for (var a = a0; a <= a1; a += 6) dot(R, cx + Math.cos(a * Math.PI / 180) * r, cy + Math.sin(a * Math.PI / 180) * r, color);
	}
	function lineF(R, x0, y0, x1, y1, color) { line(R, Math.round(x0), Math.round(y0), Math.round(x1), Math.round(y1), color); }

	// A sound spelled out in little letters, for a voice with nobody to see.
	var LETTERS = {
		h: ['1..', '1..', '111', '1.1', '1.1'], o: ['...', '...', '111', '1.1', '111'],
		g: ['...', '...', '111', '1.1', '111', '..1', '11.'], b: ['1..', '1..', '111', '1.1', '111'],
		l: ['1', '1', '1', '1', '1'], e: ['...', '...', '111', '11.', '.11'],
		p: ['...', '...', '111', '1.1', '111', '1..', '1..'], u: ['...', '...', '1.1', '1.1', '111'], t: ['1.', '11', '1.', '1.', '11'],
		a: ['...', '...', '11.', '.11', '111'], r: ['..', '..', '11', '1.', '1.']
	};
	function spell(ctx, word, x, y, color) {
		ctx.fillStyle = color;
		x = Math.round(x);
		word.split('').forEach(function (letter) {
			var rows = LETTERS[letter];
			rows.forEach(function (row, r) {
				for (var k = 0; k < row.length; k++) if (row[k] === '1') ctx.fillRect(x + k, Math.round(y) + r, 1, 1);
			});
			x += rows[0].length + 1;
		});
	}

	// The little gold crown a squabble's winner wears, its corner at x, y. The
	// dark outline keeps it from getting lost against yellow leaves or a dawn sky.
	function drawCrown(ctx, x, y) {
		ctx.fillStyle = '#4a2c10';
		ctx.fillRect(x - 1, y, 7, 3);
		[0, 2, 4].forEach(function (i) { ctx.fillRect(x + i, y - 1, 1, 1); });
		ctx.fillStyle = '#f0c42e';
		ctx.fillRect(x, y, 1, 1);
		ctx.fillRect(x + 2, y, 1, 1);
		ctx.fillRect(x + 4, y, 1, 1);
		ctx.fillRect(x, y + 1, 5, 2);
		ctx.fillStyle = '#c82828';
		ctx.fillRect(x + 2, y + 1, 1, 1);
	}

	// ---------------------------------------------------- the far forest

	// What the far treeline looks like by day in each season.
	var FAR = { spring: [150, 186, 170], summer: [128, 170, 160], fall: [150, 176, 168], winter: [160, 190, 212] };

	function farSpruce(R, x, base, h, col) {
		var dark = css(shadeRGB(col, -14)), lite = css(shadeRGB(col, 10)), mid = css(col);
		R(x, base - h, x, base, dark);
		for (var i = 1; i < h; i++) {
			// tiered, droopy boughs
			var w = Math.floor(i * 0.34) + (i % 4 === 3 ? 1 : 0) - (i % 4 === 0 && i > 4 ? 1 : 0);
			var y = base - h + i;
			R(x - w, y, x, y, i % 4 === 1 || i % 4 === 2 ? lite : mid);
			if (w > 0) R(x + 1, y, x + w, y, dark);
		}
	}
	function farTwigs(R, x, y, ang, len, color, rnd, depth) {
		if (!depth || len < 2) return;
		var x2 = x + Math.cos(ang) * len, y2 = y - Math.sin(ang) * len;
		lineF(R, x, y, x2, y2, color);
		[-0.45, 0.4].forEach(function (da) {
			farTwigs(R, x2, y2, ang + da + (rnd() - 0.5) * 0.4, len * (0.6 + rnd() * 0.15), color, rnd, depth - 1);
		});
	}
	function farRoundTree(R, x, base, h, col, rnd, winter, detail) {
		detail = detail || 0.6;
		var trunk = css(shadeRGB(col, -40)), mid = css(col);
		if (winter) {
			// bare: a forked trunk and fine twigs
			lineF(R, x, base, x, base - h * 0.35, trunk);
			[1.2, 1.6, 1.95].forEach(function (a0) { farTwigs(R, x, base - h * 0.35, a0 + (rnd() - 0.5) * 0.2, h * 0.32, mid, rnd, 4); });
			return;
		}
		lineF(R, x, base, x, base - h * 0.4, trunk);
		lineF(R, x, base - h * 0.3, x - h * 0.15, base - h * 0.5, trunk);
		lineF(R, x, base - h * 0.32, x + h * 0.17, base - h * 0.52, trunk);
		var cw = h * 0.42, ch = h * 0.36, cy = base - h * 0.62, k;
		// a crown of leafy clumps, lit from the upper left
		for (k = 0; k < Math.floor(9 * detail) + 3; k++) {
			var ox = (rnd() * 2 - 1) * cw * 0.8, oy = (rnd() * 2 - 1) * ch * 0.8, rr = h * (0.12 + rnd() * 0.08);
			ellipse(R, x + ox - rr, cy + oy - rr * 0.8, x + ox + rr, cy + oy + rr * 0.8, mid);
		}
		var lit = css(shadeRGB(col, 16)), dim = css(shadeRGB(col, -18));
		for (k = 0; k < h * h * 0.25 * detail; k++) {
			var px = (rnd() * 2 - 1) * cw, py = (rnd() * 2 - 1) * ch;
			if ((px / cw) * (px / cw) + (py / ch) * (py / ch) > 1) continue;
			var l = -px / cw - py / ch;
			if (l > 0.5) dot(R, x + px, cy + py, lit);
			else if (l < -0.4) dot(R, x + px, cy + py, dim);
		}
	}

	// One far-off treeline of spruces and round trees behind both scenes,
	// paler than the yard's own backdrop trees. Yard coordinates.
	function drawFarForest(R, look, time) {
		var horizon = hexRGB(look.bands[look.bands.length - 1]);
		var base = FAR[season()];
		if (time !== 'day') base = mixRGB(base, hexRGB(look.far), 0.75);
		var col = mixRGB(base, horizon, 0.35);
		var winter = isWinter(), g = GROUND, rnd = seeded(21), x = 2;
		while (x < WW) {
			var h = 12 + Math.floor(rnd() * 19);
			if (rnd() < 0.45) farSpruce(R, x, g - 4, h + 8, col);
			else farRoundTree(R, x, g - 4, h + 6, col, rnd, winter);
			x += 7 + Math.floor(rnd() * 8);
		}
		R(0, g - 6, WW - 1, g - 1, css(col));
	}

	// ---------------------------------------------------- the house

	// A modest one-story house across the street: side-gable roof, a small
	// porch and a chimney, hazy with distance. Canvas coordinates.
	var HOUSE = { x0: 82, x1: 146, wall: 150, base: 167 };
	function drawHouse(R, look) {
		var sky = hexRGB(look.bands[look.bands.length - 1]);
		var hz = function (c, t) { return css(mixRGB(c, sky, 0.28 + (t || 0))); };
		var x0 = HOUSE.x0, x1 = HOUSE.x1, yw = HOUSE.wall, yb = HOUSE.base, x, y;
		var s = season(), SNOW = '#fafcff';
		var trim = hz([240, 242, 244]), win = hz([88, 104, 128]), roof = hz([96, 104, 120]), roof2 = hz([80, 88, 104]);
		R(x0, yw, x1, yb, hz([214, 220, 226]));
		for (y = yw + 2; y < yb; y += 2) R(x0, y, x1, y, hz([192, 200, 210])); // clapboards
		polygon(R, [[x0 - 3, yw], [x0 + 9, 138], [x1 - 9, 138], [x1 + 3, yw]], roof);
		for (y = 140; y < yw; y += 2) R(Math.round(x0 + 9 - (y - 138) * 0.9), y, Math.round(x1 - 9 + (y - 138) * 0.9), y, roof2);
		R(x0 - 3, yw, x1 + 3, yw, roof2);
		R(128, 131, 131, 140, hz([150, 110, 100])); // chimney
		R(127, 130, 132, 131, hz([120, 96, 90]));
		[88, 100, 133].forEach(function (wx) {
			R(wx - 1, 153, wx + 7, 161, trim);
			R(wx, 154, wx + 6, 160, win);
			R(wx + 3, 154, wx + 3, 160, trim);
			R(wx + 1, 155, wx + 1, 155, hz([128, 148, 172]));
		});
		R(118, 154, 124, yb - 1, hz([118, 92, 84])); // door
		R(123, 160, 123, 160, trim);
		polygon(R, [[112, 153], [130, 153], [127, 149], [115, 149]], roof); // porch roof
		R(113, 153, 113, yb, trim);
		R(129, 153, 129, yb, trim);
		R(114, yb - 1, 128, yb, hz([170, 172, 176]));
		if (s === 'winter') {
			lineF(R, x0 - 3, yw - 1, x0 + 9, 137, SNOW);
			R(x0 + 9, 137, x1 - 9, 137, SNOW);
			lineF(R, x1 - 9, 137, x1 + 3, yw - 1, SNOW);
			R(x0 + 10, 138, x1 - 10, 138, '#f2f6fa');
			R(115, 148, 127, 148, SNOW);
			arc(R, 121, 157, 2, 0, 360, hz([70, 120, 80])); // wreath
			R(121, 159, 121, 159, hz([200, 60, 60]));
		}
		if (s === 'fall') [115, 126].forEach(function (px) { R(px, yb - 3, px + 2, yb - 1, hz([220, 130, 50])); }); // pumpkins
		if (s === 'spring' || s === 'summer') {
			for (x = 86; x < 110; x += 3) {
				R(x, yb - 1, x, yb - 1, hz([120, 160, 100]));
				R(x + 1, yb - 2, x + 1, yb - 2, hz(s === 'spring' ? [236, 170, 190] : [250, 214, 110]));
			}
		}
	}
	// lamps on in the evening, drawn over the dusk or night wash
	function drawHouseLights(R, time) {
		if (time !== 'night' && time !== 'dusk') return;
		[88, 100].concat(time === 'night' ? [133] : []).forEach(function (wx) {
			R(wx, 154, wx + 6, 160, '#d9a94a');
			R(wx, 154, wx + 2, 160, '#f2cf6b');
			R(wx + 4, 154, wx + 6, 160, '#f2cf6b');
		});
	}

	// ---------------------------------------------------- the feeder

	// Cedar hopper with seed windows under a green standing-seam roof, a tray
	// with a lip, an iron pole with a torpedo baffle, and a scrolled arm that
	// holds the suet cage. Canvas coordinates; cx is the pole's center.
	function drawFeeder(R, winter) {
		var cx = FEEDER_X, GY = OY + GROUND, rnd = seeded(3), x, y, k;
		var cedar = '#b0764a', cedar2 = '#925e3a', cedar3 = '#cc9664';
		var green = '#2e5c46', green2 = '#224636', green3 = '#54886a';
		var iron = '#282a30', iron2 = '#4e525c';
		var glass = '#c4dee8', seed = '#d6ba7e', seed2 = '#3c3632', SNOW = '#fafcff';
		// pole with a ground stake and a highlight
		R(cx - 2, 104, cx + 1, GY - 1, iron);
		R(cx - 1, 104, cx - 1, GY - 1, iron2);
		polygon(R, [[cx - 4, GY], [cx - 2, GY - 4], [cx + 1, GY - 4], [cx + 3, GY]], iron);
		// torpedo squirrel baffle
		R(cx - 7, 124, cx + 6, 142, green2);
		R(cx - 5, 125, cx - 5, 141, green3);
		ellipse(R, cx - 7, 121, cx + 6, 127, green);
		R(cx - 7, 142, cx + 6, 142, iron);
		// scrolled arm and the suet cage on two chains
		[[cx + 1, 108, cx + 14, 106], [cx + 14, 106, cx + 28, 106], [cx + 28, 106, cx + 40, 108]].forEach(function (l) {
			lineF(R, l[0], l[1], l[2], l[3], iron);
			lineF(R, l[0], l[1] + 1, l[2], l[3] + 1, iron);
		});
		arc(R, cx + 10, 111, 4, 180, 360, iron);
		arc(R, cx + 13, 112, 3, 0, 180, iron);
		arc(R, cx + 40, 109, 2, 0, 360, iron);
		var sx = cx + 31, sy = 116;
		lineF(R, cx + 40, 111, sx + 2, sy, iron2);
		lineF(R, cx + 40, 111, sx + 16, sy, iron2);
		R(sx, sy, sx + 18, sy + 22, '#e6c46e');
		var crumbs = ['#c49650', '#966e3c', '#f0d68c'];
		for (k = 0; k < 20; k++) R(sx + 1 + Math.floor(rnd() * 17), sy + 1 + Math.floor(rnd() * 21), sx + 1 + Math.floor(rnd() * 17), sy + 1 + Math.floor(rnd() * 21), crumbs[Math.floor(rnd() * 3)]);
		for (x = sx; x <= sx + 18; x += 3) R(x, sy, x, sy + 22, iron);
		for (y = sy; y <= sy + 22; y += 3) R(sx, y, sx + 18, y, iron);
		R(sx - 1, sy - 2, sx + 19, sy, green);
		R(sx - 1, sy + 22, sx + 19, sy + 23, iron);
		// tray with a lip, seed scattered on it, braces from the pole
		R(cx - 30, 98, cx + 29, 104, cedar);
		R(cx - 30, 98, cx + 29, 98, cedar3);
		R(cx - 30, 104, cx + 29, 104, cedar2);
		R(cx - 30, 95, cx - 28, 98, cedar2);
		R(cx + 27, 95, cx + 29, 98, cedar2);
		var bits = [seed2, seed, '#f0ece2'];
		for (k = 0; k < 18; k++) dot(R, cx - 27 + Math.floor(rnd() * 54), 97, bits[Math.floor(rnd() * 3)]);
		lineF(R, cx - 13, 105, cx - 1, 113, iron);
		lineF(R, cx + 12, 105, cx, 113, iron);
		// hopper: a cedar frame with two windows full of seed
		var hx0 = cx - 18, hx1 = cx + 17, hy0 = 70, hy1 = 97;
		R(hx0, hy0, hx1, hy1, cedar);
		[[hx0 + 3, cx - 2], [cx + 2, hx1 - 3]].forEach(function (w) {
			R(w[0], hy0 + 4, w[1], hy1 - 4, glass);
			for (y = hy0 + 11; y < hy1 - 4; y++) {
				for (x = w[0]; x <= w[1]; x++) if (rnd() < 0.55) R(x, y, x, y, rnd() < 0.7 ? seed : seed2);
			}
			R(w[0], hy0 + 4, w[0], hy1 - 4, '#e8f4f8');
		});
		R(hx0, hy0, hx0 + 2, hy1, cedar2);
		R(hx1 - 2, hy0, hx1, hy1, cedar2);
		R(cx - 1, hy0, cx + 1, hy1, cedar2);
		R(hx0 - 1, hy1 - 2, hx1 + 1, hy1, cedar3); // seed slot rail
		R(hx0 - 4, hy1 - 3, hx0, hy1 - 3, iron2); // perch pegs
		R(hx1, hy1 - 3, hx1 + 4, hy1 - 3, iron2);
		R(hx0 - 3, hy1 - 3, hx0 - 3, hy1, iron2);
		R(hx1 + 3, hy1 - 3, hx1 + 3, hy1, iron2);
		// green standing-seam roof with an overhang, ridge cap and a brass finial
		polygon(R, [[cx - 25, hy0 + 1], [cx - 8, hy0 - 9], [cx + 7, hy0 - 9], [cx + 24, hy0 + 1]], green);
		for (x = cx - 20; x <= cx + 20; x += 5) lineF(R, x, hy0, cx + (x - cx) * 0.4, hy0 - 8, green3);
		R(cx - 25, hy0 + 1, cx + 24, hy0 + 1, green2);
		R(cx - 8, hy0 - 9, cx + 7, hy0 - 9, green2);
		R(cx - 1, hy0 - 13, cx, hy0 - 10, '#c4a046');
		R(cx - 1, hy0 - 13, cx - 1, hy0 - 13, '#f0d278');
		if (winter) {
			polygon(R, [[cx - 22, hy0 - 1], [cx - 8, hy0 - 10], [cx + 7, hy0 - 10], [cx + 21, hy0 - 1], [cx + 7, hy0 - 8], [cx - 8, hy0 - 8]], SNOW);
			R(cx - 28, 97, cx + 27, 97, SNOW);
			R(sx, sy - 3, sx + 18, sy - 3, SNOW);
			R(cx - 6, 120, cx + 5, 120, SNOW);
		}
		if (Y.isDecked()) drawWreath(R, cx, 83);
	}

	// Hangs on the front of the feeder along with the Santa hats: an evergreen
	// ring with berries and a red bow.
	function drawWreath(R, cx, cy) {
		var greens = ['#1f4a2c', '#2f6b3c', '#3f8248', '#2f6b3c'], rnd = seeded(1224), x, y;
		for (y = -7; y <= 7; y++) {
			for (x = -7; x <= 7; x++) {
				var d = Math.sqrt(x * x + y * y);
				if (d < 3.2 || d > 7.3) continue;
				dot(R, cx + x, cy + y, d > 6.6 ? greens[0] : greens[Math.floor(rnd() * 4)]);
			}
		}
		[[-4, -4], [4, -4], [0, -6], [-6, 1], [6, 1]].forEach(function (p) { dot(R, cx + p[0], cy + p[1], '#e0343c'); });
		// the bow: two loops, a knot and two tails
		var bow = ['rrr...rrr', 'rRRr.rRRr', '.rrrRrrr.', '...rrr...', '..rr.rr..', '..r...r..'];
		bow.forEach(function (row, j) {
			for (var i = 0; i < row.length; i++) {
				if (row[i] !== '.') dot(R, cx - 4 + i, cy + 4 + j, row[i] === 'R' ? '#ee5058' : '#b81e28');
			}
		});
	}

	// ---------------------------------------------------- scene 2: garden & pond

	// Scene 2's own colors by season: the farm hill, its field rows, the hill trees.
	var HILL = {
		spring: { hill: [166, 200, 148], rows: [[172, 150, 124], [150, 188, 128]], trees: [[176, 208, 150], [190, 214, 160], [232, 232, 236]] },
		summer: { hill: [150, 188, 140], rows: [[128, 176, 108], [108, 156, 92]], trees: [[132, 176, 138], [146, 186, 146], [124, 166, 130]] },
		fall: { hill: [196, 186, 144], rows: [[222, 198, 124], [196, 170, 106]], trees: [[222, 168, 104], [214, 140, 96], [226, 200, 120]] },
		winter: { hill: [224, 232, 242], rows: [[236, 240, 246], [212, 220, 232]], trees: [[178, 176, 192], [186, 184, 198], [170, 170, 186]] }
	};
	var HILL_FADE = 0.35; // the hill and farm fade this far toward the sky, so the garden pops
	var S2 = W; // scene 2 starts at this world x; its art below uses scene x (0 to W)

	function toRGB(c) {
		if (c.charAt(0) === '#') return hexRGB(c);
		return c.slice(4, -1).split(',').map(Number);
	}
	// a painter for scene 2 in scene x, optionally faded toward a color
	function scene2Painter(R, fadeTo, t) {
		return function (x0, y0, x1, y1, color) {
			R(x0 + S2, y0, x1 + S2, y1, fadeTo ? css(mixRGB(toRGB(color), fadeTo, t)) : color);
		};
	}

	// The small hill on scene 2's right with field rows, a dairy barn, two
	// silos, cows or hay bales, and trees on its shoulders. Canvas coordinates.
	function drawFarmHill(R0, look) {
		var s = season(), winter = s === 'winter', p = HILL[s], GY = OY + GROUND, x, y, k;
		var sky = hexRGB(look.bands[look.bands.length - 1]);
		var R = scene2Painter(R0, sky, HILL_FADE);
		var hx = 262, hw = 120, hh = 34;
		var hy = function (px) { var c = Math.cos(Math.min(1, Math.abs(px - hx) / hw) * Math.PI / 2); return GY - hh * c * c; };
		for (x = hx - hw; x < W; x++) {
			var y0 = Math.floor(hy(x));
			R(x, y0, x, GY, css(p.hill));
			if (Math.abs(x - hx) >= hw * 0.85) continue;
			for (k = 0; k < 7; k++) { // field rows follow the slope
				var yy = Math.floor(y0 + (GY - y0) * (0.18 + k * (0.82 / 6)));
				R(x, yy, x, yy + 1, css(p.rows[k % 2]));
			}
		}
		// the farm, a little hazier still
		var hz = function (c, t) { return css(mixRGB(c, sky, 0.22 + (t || 0))); };
		var red = hz([178, 62, 52]), red2 = hz([150, 48, 42]), white = hz([240, 238, 232]);
		var roof = winter ? hz([246, 248, 252]) : hz([92, 96, 108]), roof2 = winter ? hz([220, 228, 238]) : hz([76, 80, 92]);
		var bx = 232, by = Math.floor(hy(bx + 14)) + 3;
		R(bx, by - 14, bx + 28, by, red); // gambrel-roofed dairy barn
		for (x = bx + 1; x < bx + 28; x += 2) R(x, by - 14, x, by, red2);
		polygon(R, [[bx - 2, by - 14], [bx + 3, by - 22], [bx + 14, by - 27], [bx + 25, by - 22], [bx + 30, by - 14]], roof);
		R(bx + 3, by - 22, bx + 25, by - 22, roof2);
		R(bx + 12, by - 31, bx + 16, by - 27, white); // cupola
		polygon(R, [[bx + 11, by - 31], [bx + 14, by - 34], [bx + 17, by - 31]], roof2);
		R(bx + 9, by - 9, bx + 19, by, red2); // the X door
		[[bx + 9, by - 9, bx + 19, by - 9], [bx + 9, by, bx + 19, by], [bx + 9, by - 9, bx + 9, by], [bx + 19, by - 9, bx + 19, by],
			[bx + 9, by - 9, bx + 19, by], [bx + 19, by - 9, bx + 9, by]].forEach(function (l) { line(R, l[0], l[1], l[2], l[3], white); });
		R(bx + 12, by - 20, bx + 16, by - 16, white); // hayloft
		R(bx + 13, by - 19, bx + 15, by - 17, red2);
		[bx + 3, bx + 23].forEach(function (wx) { R(wx, by - 11, wx + 2, by - 9, white); });
		R(bx, by - 14, bx, by, white);
		R(bx + 28, by - 14, bx + 28, by, white);
		var sx = bx + 31; // a concrete stave silo and a blue glass-lined one
		R(sx, by - 34, sx + 6, by, hz([206, 204, 198]));
		for (y = by - 32; y < by; y += 3) R(sx, y, sx + 6, y, hz([186, 184, 178]));
		ellipse(R, sx, by - 37, sx + 6, by - 31, winter ? hz([248, 250, 252]) : hz([150, 156, 164]));
		R(sx + 8, by - 28, sx + 13, by, hz([44, 70, 110]));
		ellipse(R, sx + 8, by - 31, sx + 13, by - 25, winter ? hz([248, 250, 252]) : hz([44, 70, 110]));
		R(sx + 9, by - 26, sx + 9, by, hz([70, 98, 140]));
		// (the cows are in species/cows.js: they move)
		if (s === 'fall') {
			[284, 294, 304].forEach(function (cx) { // round hay bales
				var cy = Math.floor(hy(cx)) + 8;
				ellipse(R, cx, cy, cx + 4, cy + 3, hz([214, 182, 110]));
				R(cx + 2, cy + 1, cx + 2, cy + 1, hz([180, 150, 90]));
			});
		}
		// trees on the hill's shoulders (spring has a few in blossom)
		var rnd = seeded(4);
		[[160, 20], [171, 26], [331, 24], [344, 18], [300, 15]].forEach(function (t) {
			var col = p.trees[Math.floor(rnd() * p.trees.length)];
			if (s === 'spring' && rnd() < 0.5) col = [236, 228, 232];
			farRoundTree(R, t[0], Math.floor(hy(t[0])) + 3, t[1], col, rnd, winter, 1);
		});
	}

	// Goldenrod: narrow leaves up the stem and an arching plume (green buds
	// in summer, gold in fall, dry tan in winter), and in fall and winter the
	// round gall a goldenrod gall fly's grub spends the winter in.
	function drawGoldenrod(R, pl, x, y, s) {
		var winter = s === 'winter', d = pl.lean;
		var leaf = s === 'spring' || s === 'summer' ? '#5e9440' : s === 'fall' ? '#8a8a46' : '#9c8460';
		for (var k = 6; k < pl.h - 4; k += 5) R(x + (k % 10 ? d : -d), 172 - k, x + (k % 10 ? 2 * d : -2 * d), 172 - k - 1, leaf);
		if (s !== 'spring') {
			var plume = s === 'summer' ? ['#9aae5a', '#b4c46c'] : s === 'fall' ? ['#f2c230', '#e0a826', '#fad856'] : ['#b8a07a', '#a68e68', '#cfbd98'];
			for (var j = 0; j < 9; j++) { // the spray arches over to one side
				var px = x + d * Math.round(j * 0.7), py = y - 1 + Math.round(j * j * 0.06);
				R(px, py, px, py, plume[j % plume.length]);
				if (j > 1) R(px, py + 1, px, py + 1, plume[(j + 1) % plume.length]);
				if (j % 2 && j > 2) R(px + d, py - 1, px + d, py - 1, plume[(j + 2) % plume.length]);
			}
			if (winter) R(x, y - 2, x + d * 2, y - 2, '#fafcff');
		}
		if (s === 'fall' || winter) {
			var gy = pl.gallY;
			ellipse(R, x - 2, gy - 2, x + 2, gy + 2, winter ? '#7a6248' : '#8c7048');
			R(x - 1, gy - 1, x - 1, gy - 1, winter ? '#9c8264' : '#ae9062'); // lit side
			R(x + 1, gy + 1, x + 2, gy + 1, '#5c4632');
			if (winter) R(x - 1, gy - 3, x + 1, gy - 3, '#fafcff');
		}
	}

	// A cardinal flower: R, r and d are its reds, g and k the stem, L and l leaves.
	var CARDINAL = [
		'...R....',
		'..rRd...',
		'...gr...',
		'Rr.g.rR.',
		'drrgrrd.',
		'.d.gd...',
		'...g.Rr.',
		'Rr.grrd.',
		'drrg.d..',
		'.d.g....',
		'...gRr..',
		'.l.grrd.',
		'lL.g.d..',
		'.lLg.ll.',
		'..kgLl..',
		'...gk...',
		'..lg....',
		'...g....'
	];

	// Red spikes in summer, a tuft of leaves in spring, dry stalks after that.
	function drawCardinalFlower(R, x, s, winter) {
		var colors = s === 'summer' ? { r: '#ce1a28', R: '#fa4e4e', d: '#96101e', g: '#3e7032', l: '#4e8c3e', L: '#70aa4e', k: '#2c5628' } :
			s === 'spring' ? { g: '#4e8038', l: '#4e8c3e', L: '#70aa4e', k: '#2c5628' } :
			{ d: '#5c4632', g: '#8a6e4c', k: '#6e5638' }; // seed pods where the flowers were
		CARDINAL.forEach(function (row, j) {
			if (s === 'spring' && j < 11) return;
			for (var i = 0; i < row.length; i++) {
				var c = colors[row[i]];
				if (c) R(x - 3 + i, 155 + j, x - 3 + i, 155 + j, c);
			}
		});
		if (winter) R(x, 155, x, 155, '#fafcff');
	}

	function drawLilyPad(R, x, y) {
		ellipse(R, x - 5, y - 2, x + 5, y + 2, '#468a40');
		R(x + 4, y - 1, x + 4, y - 1, '#346084'); // the notch
	}
	// the bullfrog's seat, browning in fall
	function drawBigPad(R, x, y, s) {
		var fall = s === 'fall';
		ellipse(R, x - 13, y - 2, x + 13, y + 3, fall ? '#5c5a2c' : '#2f6632'); // the edge, in shade
		ellipse(R, x - 13, y - 2, x + 13, y + 2, fall ? '#8a8440' : '#468a40');
		line(R, x - 8, y - 1, x + 4, y - 1, fall ? '#a39a50' : '#5ea04e');
		polygon(R, [[x + 6, y], [x + 13, y - 1], [x + 13, y + 1]], '#40749a'); // the notch
	}
	function drawLilyFlower(R, x, y) {
		R(x - 1, y - 1, x + 1, y, '#f6d6e2');
		R(x, y - 1, x, y - 1, '#fadc5a');
	}

	// every lily on the pond: only the big pad is left in fall (scene x)
	function drawLilies(R, s) {
		if (s !== 'fall') {
			[[116, 182], [128, 180], [56, 179]].forEach(function (l) { drawLilyPad(R, l[0], l[1]); });
		}
		drawBigPad(R, 66, 183, s);
		if (s === 'summer') drawLilyFlower(R, 128, 180);
	}

	function drawCattail(R, x, i, s) {
		var h = (s === 'spring' ? 14 : 22) + (i * 7) % 9, tx = x + (i % 2);
		line(R, x, 182, tx, 182 - h, s === 'spring' || s === 'summer' ? '#708046' : '#96825a');
		if (s === 'spring') return;
		R(tx - 1, 182 - h + 2, tx + 1, 182 - h + 8, '#684228');
		if (s === 'winter') R(tx - 1, 182 - h + 2, tx + 1, 182 - h + 2, '#fafcff');
	}

	// cattails at the pond's left end
	function drawReeds(R0) {
		var R = scene2Painter(R0), s = season();
		for (var i = 0, x = 26; x < 44; x += 3, i++) drawCattail(R, x, i, s);
	}

	// A heap of mixed seed on the grass, some of it scattered: sunflower,
	// millet and cracked corn. In winter it sits in a scraped-out patch of snow.
	var SEED_MIX = ['#e3c27a', '#2e2620', '#d4a94e', '#f0cf6a', '#4a3a2c', '#c89858', '#e3c27a'];
	function drawFoodPile(R, x, winter) {
		var rnd = seeded(9), base = 170;
		if (winter) ellipse(R, x - 25, base - 3, x + 25, base + 4, '#cdd8e4');
		for (var i = 0; i < 46; i++) { // the scatter, thinning outward
			var a = rnd() * 6.283, r = 12 + rnd() * rnd() * 16;
			dot(R, x + Math.cos(a) * r, base + 1 + Math.sin(a) * r * 0.16, SEED_MIX[Math.floor(rnd() * SEED_MIX.length)]);
		}
		for (var dx = -15; dx <= 15; dx++) {
			var t = dx / 15.5, top = Math.round(7 * Math.sqrt(1 - t * t) * (1 - 0.25 * Math.abs(t)) + (rnd() < 0.3 ? 1 : 0));
			for (var dy = 0; dy <= top; dy++) {
				var c = SEED_MIX[Math.floor(rnd() * SEED_MIX.length)];
				if (dy === 0 || dx > 9 && rnd() < 0.5) c = '#7a5c38'; // the shaded side
				R(x + dx, base + 1 - dy, x + dx, base + 1 - dy, c);
			}
		}
	}

	// The pond with its stone rim, the food pile, the wren's nest
	// box on a pole and the stepping stones. Canvas coordinates.
	function drawGarden(R0, winter, c) {
		var R = scene2Painter(R0), s = season(), rnd = seeded(4), y, i;
		var SNOW = '#fafcff';
		// pond
		var px0 = POND.x0, py0 = POND.y0, px1 = POND.x1, py1 = POND.y1, cx = (px0 + px1) / 2, cy = (py0 + py1) / 2;
		ellipse(R, px0 - 4, py0 - 3, px1 + 4, py1 + 3, winter ? '#e2e8f0' : '#969692');
		var stones = ['#807e7a', '#a8a49c', '#6e6c68'];
		for (i = 0; i < 40; i++) {
			var a = i / 40 * 6.283, sx = Math.round(cx + Math.cos(a) * ((px1 - px0) / 2 + 3)), sy = Math.round(cy + Math.sin(a) * ((py1 - py0) / 2 + 2));
			var sc = stones[Math.floor(rnd() * 3)];
			if (winter && Math.sin(a) < 0.2) sc = SNOW;
			R(sx - 2, sy - 1, sx + 2, sy + 1, sc);
		}
		if (winter) {
			ellipse(R, px0, py0, px1, py1, '#bad6e8');
			ellipse(R, px0 + 10, py0 + 3, px1 - 30, py1 - 6, '#cee4f2');
			[[90, 176, 108, 179], [108, 179, 116, 183], [140, 176, 152, 180], [152, 180, 170, 178], [108, 179, 104, 184]].forEach(function (l) {
				line(R, l[0] - 16, l[1], l[2] - 16, l[3], '#96b8d2'); // cracks in the ice
			});
		} else {
			ellipse(R, px0, py0, px1, py1, '#346084');
			ellipse(R, px0 + 8, py0 + 2, px1 - 8, py1 - 4, '#40749a');
			[[64, 177], [104, 180], [134, 176], [86, 183]].forEach(function (r) { R(r[0], r[1], r[0] + 8, r[1], '#84b6d6'); });
			drawLilies(R, s);
			if (s === 'fall') [[94, 178], [122, 182], [144, 176]].forEach(function (l) { R(l[0], l[1], l[0] + 1, l[1], '#d68c46'); });
		}
		// the brush pile: in leaf, oak leaves caught in it, bare, or under snow
		if (drawn(art.brush)) {
			var bw = 62, bh = 34;
			var look = winter ? 3 : s !== 'fall' ? 0 : foliage() === 'lateFall' ? 2 : 1;
			c.drawImage(art.brush, look * bw, 0, bw, bh, W + Y.BRUSH_X, 169 - bh, bw, bh);
		}
		drawFoodPile(R, PILE_X, winter);
		// the wren's nest box on a pole with a cone baffle
		var bx = BOX_X - W;
		R(bx, 113, bx + 1, 183, '#5a5e64');
		polygon(R, [[bx - 9, 153], [bx + 10, 153], [bx + 4, 145], [bx - 3, 145]], '#787e86');
		R(bx - 9, 153, bx + 10, 153, '#565a62');
		R(bx - 9, 97, bx + 10, 121, '#b29165');
		for (y = 99; y < 121; y += 4) R(bx - 8, y, bx + 9, y, '#8c713c');
		polygon(R, [[bx - 12, 98], [bx + 13, 93], [bx + 13, 96], [bx - 12, 101]], '#71646c');
		if (winter) polygon(R, [[bx - 12, 97], [bx + 13, 92], [bx + 13, 93], [bx - 12, 98]], SNOW);
		ellipse(R, bx - 3, 102, bx + 4, 109, '#241a14');
		R(bx, 113, bx, 113, '#613c28');
		// stepping stones from the pond to the garden
		[[190, 187], [203, 185], [217, 184], [231, 183], [245, 181]].forEach(function (st) {
			ellipse(R, st[0] - 5, st[1] - 2, st[0] + 5, st[1] + 2, winter ? '#e2e8f0' : '#a09c96');
		});
	}

	// The raised garden bed: coneflower, black-eyed Susan, goldenrod, grasses,
	// milkweed, the five NATIVES among them, and cardinal flowers in front.
	// Canvas coordinates.
	function drawBed(R0, winter, c) {
		var R = scene2Painter(R0), s = season(), gx0 = BED_X, gx1 = W - 1; // it carries on past the edge
		R(gx0, 175, gx1, 183, '#7c5c3e');
		R(gx0, 175, gx1, 175, '#ab7652');
		R(gx0 + 1, 171, gx1 - 1, 174, winter ? '#f6f8fc' : '#543c2c');
		Y.NATIVES.forEach(function (n) { drawNative(c, n.row, s, W + n.x, 173); });
		Y.GARDEN.forEach(function (pl, i) { if (i || !Y.seedSeason()) drawPlant(R, pl, s, winter); }); // see stem
		Y.CARDINAL_X.forEach(function (x) { drawCardinalFlower(R, x, s, winter); });
	}

	// The props that change while you watch, their looks side by side, each in
	// rows (or, for the orange, columns) of its own.
	function drawProps(c) {
		drawStem(c);
		if (Y.nest.up && drawn(art.nest) && !isWinter()) drawNests(c);
		var o = Y.orange;
		if (drawn(art.treats) && Y.orioleSeason()) c.drawImage(art.treats, 0, 0, 2 * o.w, o.h, o.from, o.y, 2 * o.w, o.h);
	}

	// The oriole's nest, look by look, with the bough's leaves hanging over it.
	function drawNests(c) {
		var R = painter(c), n = Y.nest, colors = (Y.FOLIAGE[foliage()] || {}).colors, looks = art.nest.width / n.w;
		c.drawImage(art.nest, 0, n.y);
		var leaves = { buds: 4, spring: 14, summer: 34, earlyFall: 30, fall: 24, lateFall: 6 }[foliage()] || 0;
		for (var look = 0; look < looks; look++) {
			var rnd = seeded(31); // the same leaves in every look
			for (var i = 0; i < leaves; i++) dot(R, look * n.w + rnd() * (n.w - 1), n.y + rnd() * rnd() * 13, colors[Math.floor(rnd() * colors.length)]);
		}
	}

	// the bending coneflower: upright, then the three steps down to the grass
	function drawStem(c) {
		if (!Y.seedSeason()) return;
		var R = painter(c), pl = Y.GARDEN[0];
		drawPlant(R, { x: 34, kind: pl.kind, h: pl.h, lean: pl.lean }, season(), isWinter());
		if (!drawn(art.stem)) return;
		for (var k = 1; k < 4; k++) {
			c.drawImage(art.stem, k * 40, 0, 40, 34, k * 40, 136, 40, 34);
			R(k * 40 + 34, 170, k * 40 + 34, 170, '#8a6e4c');
		}
	}

	function drawPlant(R, pl, s, winter) {
		var SNOW = '#fafcff', green = s === 'spring' || s === 'summer';
		var x = pl.x, kind = pl.kind, ph = pl.h, y;
		if (s === 'spring') ph = Math.floor(ph / 3) + 3;
		var stalk = green ? '#4e8038' : '#8a6e4c';
		if (kind === 'grass') {
			for (var g = -3; g < 4; g += 2) line(R, x, 172, x + g * 2, 172 - ph + Math.abs(g) * 3, green ? '#a5af5a' : '#c4aa78');
			return;
		}
		line(R, x, 172, x, 172 - ph, stalk);
		y = 172 - ph;
		if (kind === 'gold') {
			drawGoldenrod(R, pl, x, y, s);
			return;
		}
		line(R, x, 165 - Math.floor(ph / 3), x - 3, 162 - Math.floor(ph / 3), stalk);
		if (s === 'spring') {
			R(x - 1, y, x - 1, y, '#6eaa50');
			R(x + 1, y, x + 1, y, '#6eaa50');
		} else if (!green) { // seed heads
			R(x - 1, y - 1, x + 1, y + 1, '#3a281e');
			if (winter) R(x, y - 2, x, y - 2, SNOW);
			if (kind === 'milk') { polygon(R, [[x - 2, y + 6], [x, y + 1], [x + 2, y + 6]], '#aaa56e'); R(x + 3, y + 2, x + 3, y + 2, '#fafafa'); }
		} else if (kind === 'cone') {
			[[-3, 1], [3, 1], [-2, 2], [2, 2], [-4, 0], [4, 0]].forEach(function (d) { R(x + d[0], y + d[1], x + d[0], y + d[1], '#c86eaa'); });
			R(x - 1, y - 1, x + 1, y, '#be6028');
		} else if (kind === 'susan') {
			[[-3, 0], [3, 0], [-2, -1], [2, -1], [-2, 1], [2, 1], [0, -2], [0, 2]].forEach(function (d) { R(x + d[0], y + d[1], x + d[0], y + d[1], '#fac428'); });
			R(x, y, x, y, '#462c1a');
		} else { // milkweed blossom and its leaves
			ellipse(R, x - 3, y - 2, x + 3, y + 2, '#de8caa');
			R(x, y, x, y, '#f0b4c8');
			R(x - 3, y + 8, x + 3, y + 10, '#548c46');
		}
	}

	// one of the yard's Y.NATIVES, from the garden picture; x is its middle, y its foot
	var NATIVE_W = 30, NATIVE_H = 50, NATIVE_COLUMNS = ['spring', 'summer', 'fall', 'winter'];
	function drawn(img) { return img && img.complete && img.naturalWidth; }
	function drawNative(c, row, s, x, y) {
		var img = art.garden;
		if (!drawn(img)) return;
		c.drawImage(img, NATIVE_COLUMNS.indexOf(s) * NATIVE_W, row * NATIVE_H, NATIVE_W, NATIVE_H, x - 15, y - NATIVE_H, NATIVE_W, NATIVE_H);
	}

	// ---------------------------------------------------- the oak's reach

	// The bur oak is one tree across both scenes: a big lower limb grows out
	// of the trunk's far side (past scene 1's right edge, x 359) and reaches
	// over the pond, and a top branch spreads out above it. Canvas coordinates.
	function drawOakReach(R, winter) {
		var rnd = seeded(11);
		var bark = ['#5f4d3e', '#7b6853', '#5f4d3e', '#3a2e25', '#5f4d3e', '#7b6853', '#4a3c30', '#5f4d3e', '#6b5846'];
		var OUT = '#2e241d', SNOW = '#fafcff';
		var tips = [];
		// root: the trunk edge a limb grows out of; it swells into a collar there
		function limb(x0, y0, x1, y1, w0, w1, bend, root) {
			if (bend === undefined) bend = 1.2;
			var n = Math.max(1, Math.floor(Math.sqrt((x1 - x0) * (x1 - x0) + (y1 - y0) * (y1 - y0))));
			for (var i = 0; i <= n; i++) {
				var t = i / n, x = Math.round(x0 + (x1 - x0) * t), y = y0 + (y1 - y0) * t + Math.sin(t * 4) * bend, w = w0 + (w1 - w0) * t;
				var outline = true;
				if (root) {
					var d = x - root;
					if (d < 9) w += Math.pow((9 - d) / 9, 2) * w0 * 0.9; // the collar
					outline = d > 0;
				}
				for (var yy = Math.round(y - w / 2); yy <= Math.round(y + w / 2); yy++) {
					var c = bark[(Math.floor(x / 3) * 7 + yy * 3 + (rnd() < 0.5 ? 0 : 1)) % bark.length];
					if (yy > y + w / 4) c = c === '#7b6853' ? '#5f4d3e' : '#4a3c30'; // the underside in shade
					R(x, yy, x, yy, c);
				}
				if (outline) {
					dot(R, x, Math.round(y - w / 2) - 1, winter ? SNOW : OUT);
					dot(R, x, Math.round(y + w / 2) + 1, OUT);
				}
			}
			return [x1, y1];
		}
		// lower limb: out of the trunk's far side, just past scene 1's edge
		var c = limb(trunkRight(104) - 5, 104, 422, 96, 11, 6, 2, trunkRight(104)), e = limb(c[0], c[1], 470, 102, 6, 2);
		tips.push(e, limb(c[0], c[1], 444, 78, 3, 1), limb(e[0], e[1], 492, 92, 2, 1), limb(390, 99, 404, 112, 2, 1));
		// upper limb: the crown's top branch carries on and forks
		var a = limb(trunkRight(17) - 5, 17.5, 404, 12, 9, 5, 1.2, trunkRight(17)), b = limb(a[0], a[1], 446, 20, 5, 2, 2);
		tips.push(b, limb(a[0], a[1], 432, 2, 3, 1), limb(b[0], b[1], 486, 14, 2, 1), limb(b[0], b[1], 468, 32, 2, 1));
		tips.forEach(function (tp) {
			for (var j = 0; j < 3; j++) lineF(R, tp[0], tp[1], tp[0] - 5 + Math.floor(rnd() * 15), tp[1] - 3 - Math.floor(rnd() * 7), bark[Math.floor(rnd() * bark.length)]);
		});
		// a leafy bough droops from the upper limb: the oriole's nest hangs near its end
		var nx = Y.nest.x, ny = Y.nest.y;
		var bough = [[466, 31], [nx - 17, ny - 29], [nx - 8, ny - 15], [nx + 1, ny - 3], [nx + 9, ny + 2], [nx + 17, ny + 3], [nx + 24, ny + 9]];
		var sprays = [
			[bough[1], [nx - 6, ny - 29], [nx + 2, ny - 24]], [bough[2], [nx - 14, ny - 6], [nx - 15, ny + 1]],
			[bough[3], [nx + 9, ny - 8], [nx + 17, ny - 7]], [bough[2], [nx + 2, ny - 18], [nx + 9, ny - 17]]
		];
		sprays.concat([bough]).forEach(function (twig) {
			twig.forEach(function (to, i) {
				var from = twig[i - 1];
				if (!from) return;
				var thick = twig === bough && i < 4;
				if (thick) lineF(R, from[0] - 1, from[1] + 1, to[0] - 1, to[1] + 1, OUT);
				lineF(R, from[0], from[1], to[0], to[1], '#5f4d3e');
				if (thick && i < 3) lineF(R, from[0] + 1, from[1], to[0] + 1, to[1], '#7b6853');
				if (winter) lineF(R, from[0] + 1, from[1] - 1, to[0] + 1, to[1] - 1, SNOW);
			});
		});
		// leaves, as many as the season's oak carries
		var look = Y.FOLIAGE[foliage()];
		var n = { buds: 40, spring: 120, summer: 260, earlyFall: 240, fall: 190, lateFall: 70 }[foliage()];
		if (!n) return;
		var sprig = seeded(12);
		bough.slice(1).concat(sprays.map(function (twig) { return twig[2]; })).forEach(function (p) {
			for (var j = 0; j < n / 3; j++) {
				var ang = sprig() * 6.28, rad = sprig() * 9;
				dot(R, p[0] + Math.cos(ang) * rad * 1.3, p[1] + Math.sin(ang) * rad * 0.8 - 2, look.colors[Math.floor(sprig() * look.colors.length)]);
			}
		});
		tips.concat([[370, 6], [390, 8], [420, 10], [380, 2], [460, 12], [400, 92], [430, 90], [455, 98]]).forEach(function (tp) {
			for (var j = 0; j < n; j++) {
				var ang = rnd() * 6.28, rad = rnd() * 12;
				dot(R, tp[0] + Math.cos(ang) * rad * 1.4, tp[1] + Math.sin(ang) * rad * 0.8 - 3, look.colors[Math.floor(rnd() * look.colors.length)]);
			}
		});
	}

	// The whole oak by itself: trunk, crown and the limbs that reach scene 2.
	function drawOak(c) {
		var R = painter(c);
		c.translate(OX, OY);
		drawTree(R, isWinter());
		c.translate(-OX, -OY);
		drawOakReach(R, isWinter());
	}

	function drawYard(c, oak) {
		var R = painter(c);
		var x, y, i;
		var winter = isWinter();
		c.translate(0, OY);

		// ground, edge to edge
		for (x = 0; x < WW; x++) {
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
		for (x = 15; x < WW; x += 3) {
			// grass tufts; in winter only a few dry stalks poke through the snow
			if (!winter && (x * 7) % 11 < 4) R(x, GROUND - 2, x, GROUND - 1, '#6aa84f');
			if (winter && (x * 7) % 23 < 3) R(x, GROUND - 3, x, GROUND - 2, '#a39a7c');
		}

		drawBirdBath(R, winter);
		drawCrabapple(R, c, winter);

		// spilled seed under the feeder
		for (i = 0; i < 16; i++) {
			x = FEEDER_X - 24 + ((i * 37) % 50);
			y = GROUND - 1 - (i % 3 === 0 ? 1 : 0);
			R(x, y, x, y, i % 2 ? '#3a2a1a' : '#e3c27a');
		}

		c.translate(0, -OY);

		// these are drawn in canvas coordinates (y counts from the top of the sky)
		c.drawImage(oak, 0, 0);
		drawFeeder(R, winter);
		drawGarden(R, winter, c);
		drawTufts(R, winter);
		if (Y.specialDay() === 'pumpkin') drawPumpkin(R);
		if (winter) drawSnowman(R);
		if (Y.orioleSeason()) drawOrangeFeeder(R, c);
	}

	// A crabapple reaches in over the left edge: in blossom, with green fruit,
	// red fruit, and red fruit under snow. The lower twig is a seat for whoever
	// picks it. Yard coordinates.
	var CRAB_LEAVES = {
		spring: ['#fdeef3', '#f7c9d9', '#e8a2bd', '#8cc95a'], summer: ['#5a9a44', '#4f8f3c', '#3f7a35'], fall: ['#d98a2e', '#c0612b', '#8a5a2b']
	};
	function drawCrabapple(R, c, winter) {
		var x = Y.CRAB.x, y = Y.CRAB.y, bark = '#685446', dark = '#4a3c30';
		// one twig with the fruit, and one to sit on
		polygon(R, [[0, y + 4], [x + 1, y + 2], [x + 1, y + 5], [0, y + 9]], bark);
		line(R, 0, y + 8, x, y + 4, dark);
		polygon(R, [[0, y + 17], [x - 3, y + 12], [x + 11, y + 12], [x + 11, y + 14], [x - 1, y + 15], [0, y + 22]], bark);
		line(R, 0, y + 21, x - 1, y + 14, dark);
		R(x - 1, y + 14, x + 8, y + 14, dark);
		R(x + 11, y + 12, x + 17, y + 13, bark);
		line(R, x + 17, y + 12, x + 24, y + 15, bark);
		if (winter) {
			var snow = '#fafcff';
			line(R, 0, y + 4, x, y + 2, snow);
			line(R, 0, y + 17, x - 3, y + 12, snow);
			R(x - 3, y + 11, x + 14, y + 11, snow);
		} else {
			var rnd = seeded(5), colors = CRAB_LEAVES[season()];
			[[2, 2], [9, 0], [4, 14], [x + 6, 0], [x + 17, 0], [x + 24, 16], [x + 30, 0]].forEach(function (at) {
				for (var i = 0; i < 9; i++) {
					var lx = Math.round(at[0] - 5 + rnd() * 10), ly = Math.round(y + at[1] - 2 + rnd() * 4);
					R(lx, ly, lx + 1, ly, colors[Math.floor(rnd() * colors.length)]);
				}
			});
		}
		var look = winter ? 3 : season() === 'spring' ? 0 : Y.fruitSeason() ? 2 : 1;
		if (drawn(art.crabapple)) c.drawImage(art.crabapple, look * 44, 0, 44, 20, x, y, 44, 20);
	}

	// The orange feeder by the pond: a cedar post in the grass with a crossbar
	// to stand on, a cup of grape jelly at one end of it and half an orange at
	// the other (the orange is a prop, see drawProps). Canvas coordinates.
	function drawOrangeFeeder(R, c) {
		var x = Y.ORANGE_X, y = OY + Y.SPOTS.treatL.y, foot = OY + GROUND + 5;
		var light = '#cc9664', wood = '#b0764a', dark = '#925e3a';
		R(x - 3, foot, x + 5, foot, '#4a8038'); // its shadow on the lawn
		R(x - 1, y + 3, x + 1, foot, wood);
		R(x - 1, y + 3, x - 1, foot, light);
		R(x + 1, y + 3, x + 1, foot, dark);
		[-1, 1].forEach(function (side) { // the braces under the crossbar
			line(R, x + side * 2, y + 9, x + side * 8, y + 3, dark);
			line(R, x + side * 2, y + 8, x + side * 7, y + 3, wood);
		});
		R(x - 29, y, x + 33, y + 2, wood);
		R(x - 29, y, x + 33, y, light);
		R(x - 29, y + 2, x + 33, y + 2, dark);
		var blades = season() === 'spring' ? ['#4f8f3c', '#78b85a'] : ['#478a34', '#6aa84f'];
		[-4, -2, 0, 2, 4].forEach(function (dx, i) { R(x + dx, foot - 1 - i % 2, x + dx, foot, blades[i % 2]); });
		if (drawn(art.treats)) c.drawImage(art.treats, 2 * Y.orange.w, 0, 11, 11, x - 29, y - 11, 11, 11);
	}

	// Tufts of longer grass on the lawn: [x, y of the foot, size 1 to 3, has seed
	// heads]. Canvas coordinates, back to front; they keep clear of the pond,
	// the stepping stones, the seed pile and the burrows.
	var TUFTS = [
		[52, 175, 1], [160, 175, 1], [262, 175, 1], [W + 24, 176, 1], [90, 177, 1], [345, 177, 1], [W + 218, 177, 1],
		[W + 184, 178, 2, true], [139, 178, 1], [206, 178, 2, true], [W + 254, 178, 1], [14, 180, 2], [W + 10, 182, 2], [228, 182, 2],
		[76, 183, 2], [118, 184, 3, true], [322, 184, 2], [33, 186, 1], [182, 186, 2], [286, 186, 3, true], [W + 250, 186, 1],
		[246, 187, 1], [W + 230, 187, 1]
	];
	var TUFT_COLORS = { // shade, middle, light
		spring: ['#478a34', '#78b85a', '#94cf70'], summer: ['#3f7a2e', '#6aa84f', '#86c063'],
		fall: ['#6f7a34', '#a89a4c', '#c9b468'], winter: ['#8a8060', '#b3a67c', '#cfc49c']
	};

	function drawTufts(R, winter) {
		var rnd = seeded(5), colors = TUFT_COLORS[season()];
		function dot(x, y, color) { R(x, y, x, y, color); }
		TUFTS.forEach(function (tuft) {
			var x = tuft[0], y = tuft[1], size = tuft[2];
			var half = size, tall = size * 2 + (winter ? 1 : 2), i, k;
			if (winter) R(x - half - 1, y + 1, x + half + 1, y + 1, '#d3dde8');
			for (i = -half; i <= half; i++) {
				// tallest in the middle, the outer blades bending outward
				var h = Math.max(2, tall - Math.abs(i) + Math.floor(rnd() * 3) - 1), out = i > 0 ? 1 : i < 0 ? -1 : 0;
				if (winter && size > 1 && (i + half) % 2) h = Math.max(1, h - 3); // pressed down by the snow
				var color = colors[(i + half + Math.floor(rnd() * 2)) % 3];
				for (k = 0; k < h; k++) dot(x + i + (k > h * 0.55 ? out : 0), y - k, color);
			}
			if (tuft[3] && season() !== 'spring') {
				[-1, 1].forEach(function (side) {
					var top = tall + (side < 0 ? 4 : 2);
					for (k = 0; k < top; k++) dot(x + side * (k > 5 ? 2 : 1), y - k, colors[1]);
					R(x + side * 2, y - top - 2, x + side * 2, y - top, season() === 'summer' ? '#b9b06a' : colors[2]);
				});
			}
			// snow around the foot
			if (winter) for (i = -half; i <= half; i++) if (rnd() < 0.7) dot(x + i, y, '#ffffff');
		});
	}

	// Its hats: an old felt one, or one for the day it is. Pixel by pixel, each
	// with the column over the middle of its head. The second row is where a bird
	// on top has its feet (Y.SPOTS.snowHat). They all have seed on them.
	var SNOWMAN_HATS = {
		felt: {
			middle: 9,
			rows: [
				'....es.dc.sd.ce....',
				'....fffffffffff....',
				'....fffffffffff....',
				'....fffffffffff....',
				'....rrrrrrrrrrr....',
				'cse.rrrrrrrrrrr.dcs',
				'ggggggggggggggggggg',
				'hhhhhhhhhhhhhhhhhhh'
			],
			colors: { f: '#3a4a3c', r: '#a83238', g: '#4c5f4e', h: '#2c392e' }
		},
		christmas: {
			middle: 7,
			rows: [
				'.....oooooo.......',
				'...oorrrrrroo.....',
				'..orRRrrrrrrroo...',
				'..orRrrrrrrrrrro..',
				'.orRrrrrrrrrrorro.',
				'.orrrrrrrrrrro.oro',
				'.orrrrrrrrrrro.wWw',
				'wcsWdeWWsWdcWsw.WWv',
				'WWWWWWWWWWWWWWv.vv.',
				'wWwWWWwWWWwWWwv....',
				'.vvvvvvvvvvvvv.....'
			],
			colors: { o: '#6e0f18', r: '#c8202c', R: '#e8505a', W: '#ffffff', w: '#cfd8e2', v: '#9fb2c8' }
		},
		newyear: {
			middle: 7,
			rows: [
				'......yYy......',
				'.....yYYYy.....',
				'......yyy......',
				'......ppp......',
				'......ppp......',
				'.....bbbbb.....',
				'.....bbbbb.....',
				'....ppppppp....',
				'....ppppppP....',
				'...bbbbbbbbB...',
				'...bbbbbbbbB...',
				'..pppppppppPP..',
				'..pppppppppPP..',
				'.bbbbbbbbbbbBB.',
				'esdcsedcsedcsde'
			],
			colors: { y: '#ffe27a', Y: '#fff7d0', p: '#e0407a', P: '#b02c5e', b: '#4fc3e8', B: '#2f93b8' }
		}
	};
	var SEED = { c: '#e3c27a', s: '#3a2a1a', d: '#d6be6e', e: '#c98a3c' };
	function drawSnowmanHat(R, x) {
		var hat = SNOWMAN_HATS[Y.specialDay()] || SNOWMAN_HATS.felt, top = OY + Y.SPOTS.snowHat.y - 1;
		hat.rows.forEach(function (row, j) {
			for (var i = 0; i < row.length; i++) {
				if (row[i] !== '.') dot(R, x - hat.middle + i, top + j, hat.colors[row[i]] || SEED[row[i]]);
			}
		});
	}

	// The snowman, dressed for the birds: seed on its hat, a string of popcorn
	// and cranberries for a scarf, sunflower seeds down its front. Canvas
	// coordinates.
	var SNOW = { edge: '#9fb2c8', shade: '#d3deea', body: '#f1f5f9', light: '#ffffff' };
	function snowball(R, x, y0, y1, half) {
		ellipse(R, x - half, y0, x + half, y1, SNOW.edge);
		ellipse(R, x - half + 1, y0 + 1, x + half - 1, y1 - 1, SNOW.shade);
		ellipse(R, x - half + 1, y0 + 1, x + half - 3, y1 - 2, SNOW.body);
		ellipse(R, x - half + 3, y0 + 2, x + half - 7, y1 - 7, SNOW.light);
	}
	function drawSnowman(R) {
		var x = Y.SNOWMAN.x, top = OY + Y.SNOWMAN.top, i;
		snowball(R, x, top + 25, top + 48, 13);
		[-1, 1].forEach(function (side) { // twig arms, before the body they're stuck in
			line(R, x + side * 7, top + 21, x + side * 21, top + 16, '#5f4d3e');
			line(R, x + side * 7, top + 22, x + side * 16, top + 19, '#4a3c30');
			line(R, x + side * 21, top + 16, x + side * 24, top + 12, '#5f4d3e');
			line(R, x + side * 21, top + 16, x + side * 25, top + 17, '#5f4d3e');
		});
		snowball(R, x, top + 14, top + 31, 10);
		snowball(R, x, top + 4, top + 18, 7);
		// blueberry eyes and a cranberry smile
		R(x - 4, top + 9, x - 3, top + 10, '#232a48');
		R(x + 2, top + 9, x + 3, top + 10, '#232a48');
		R(x - 4, top + 9, x - 4, top + 9, '#6f7fc0');
		R(x + 2, top + 9, x + 2, top + 9, '#6f7fc0');
		[[-3, 13], [-2, 14], [0, 15], [2, 14], [3, 13]].forEach(function (p) { dot(R, x + p[0], top + p[1], '#b3202c'); });
		// popcorn and cranberries round its neck, one end hanging down
		for (i = -7; i <= 7; i++) dot(R, x + i, top + 18 + (Math.abs(i) < 4 ? 1 : 0), i % 2 ? '#c8202c' : '#fff3cf');
		for (i = -6; i <= 6; i += 2) dot(R, x + i, top + 17 + (Math.abs(i) < 4 ? 1 : 0), '#f2dfa4');
		for (i = 0; i < 7; i++) dot(R, x + 5 + (i > 3 ? 1 : 0), top + 20 + i, i % 2 ? '#c8202c' : '#fff3cf');
		[23, 27, 32].forEach(function (y) { // buttons
			R(x - 1, top + y, x, top + y + 1, '#2b2622');
			dot(R, x, top + y, '#e8e4da');
		});
		drawSnowmanHat(R, x);
		R(x - 11, top + 47, x + 11, top + 48, SNOW.light); // settled into the lawn
		R(x - 14, top + 48, x + 14, top + 48, SNOW.body);
		for (i = 0; i < 14; i++) dot(R, x - 26 + (i * 37) % 53, top + 46 + i % 2, i % 2 ? '#3a2a1a' : '#e3c27a'); // and what they dropped
	}
	function drawCarrot(R) {
		var x = Y.SNOWMAN.x, y = OY + Y.SNOWMAN.top + 11;
		R(x - 5, y, x, y + 1, '#e8792b');
		R(x - 8, y + 1, x - 6, y + 1, '#d9661c');
		R(x - 3, y, x, y, '#f6a052');
		R(x - 2, y + 1, x - 2, y + 1, '#c2550f');
	}

	// October's jack-o'-lantern in the grass beside the oak. Canvas coordinates.
	var PUMPKIN_X = 303;
	function drawPumpkin(R) {
		var x = PUMPKIN_X, y = OY + GROUND + 2;
		ellipse(R, x - 9, y - 12, x + 9, y, '#7a3a12');
		ellipse(R, x - 8, y - 11, x + 8, y - 1, '#d9701e');
		ellipse(R, x - 5, y - 11, x + 5, y - 1, '#e98a2c');
		R(x - 5, y - 9, x - 5, y - 3, '#b85a18'); // ribs
		R(x + 5, y - 9, x + 5, y - 3, '#b85a18');
		R(x, y - 11, x, y - 10, '#b85a18');
		R(x - 3, y - 10, x - 2, y - 10, '#f6ad55');
		R(x, y - 15, x + 1, y - 12, '#5c7a34'); // stem and a curl of vine
		R(x + 2, y - 15, x + 2, y - 15, '#5c7a34');
	}
	// The face, carved dark by day and candlelit after sunset (painted after
	// the evening wash so it glows).
	function drawPumpkinFace(R, lit) {
		var x = PUMPKIN_X, y = OY + GROUND + 2, c = lit ? '#ffd75e' : '#4a2410', hot = lit ? '#fff2b0' : '#4a2410';
		[-1, 1].forEach(function (side) { // triangle eyes
			R(x + side * 3, y - 9, x + side * 3, y - 9, c);
			R(x + side * 3 - 1, y - 8, x + side * 3 + 1, y - 8, c);
		});
		R(x, y - 6, x, y - 6, c);
		R(x - 5, y - 5, x - 5, y - 5, c); // a grin with two teeth
		R(x + 5, y - 5, x + 5, y - 5, c);
		R(x - 4, y - 4, x + 4, y - 4, hot);
		R(x - 3, y - 3, x + 3, y - 3, c);
		R(x - 2, y - 4, x - 2, y - 4, '#d9701e');
		R(x + 2, y - 3, x + 2, y - 3, '#d9701e');
	}

	// A stone bird bath at the left of the yard.
	function drawBirdBath(R, winter) {
		var cx = BATH_X;
		var rim = BATH_RIM;
		var y;
		// basin: wide rim, bowl narrowing underneath
		R(cx - 18, rim, cx + 18, rim + 1, '#bdbab1');
		R(cx - 18, rim + 1, cx + 18, rim + 1, '#9d9a92');
		for (y = rim + 2; y <= rim + 6; y++) {
			var hw = 16 - (y - rim - 2) * 3;
			R(cx - hw, y, cx + hw, y, '#a9a69d');
			R(cx + hw - 2, y, cx + hw, y, '#8f8c84');
		}
		// the water, heated, so it stays open all winter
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
	var TRUNK_REACH = 14; // extra trunk width on the right (scene 2's) side
	// x of the trunk's right edge at canvas row y (for the limbs that leave it)
	function trunkRight(y) {
		var yy = y - OY, hw = 10 + Math.round(3 * Math.max(0, yy) / GROUND) - (yy < -20 ? 1 : 0);
		return OX + 266 + hw + TRUNK_REACH;
	}
	// and of its left edge, at yard row y, above the roots
	function trunkLeft(y) {
		return OX + 256 - Math.round(3 * Math.max(0, y) / GROUND) + (y < -20 ? 1 : 0);
	}
	// moss by season: lush in spring and summer, dull the rest of the year
	var MOSS = {
		spring: ['#6fa53c', '#86bd4c', '#557f30'], summer: ['#5f9636', '#79ae46', '#4a742b'],
		fall: ['#6f7f3c', '#83924a', '#56632f'], winter: ['#5f6b41', '#717d50', '#4c5636']
	};
	// a round gall on an oak twig, there all year
	function drawGall(R, x, y) {
		R(x - 1, y, x + 1, y + 2, '#a8683c');
		R(x, y, x + 1, y, '#d39a62');
		R(x - 1, y + 2, x - 1, y + 2, '#7c4a2a');
		R(x + 1, y + 2, x + 1, y + 2, '#7c4a2a');
	}
	// The big branch's twigs, which follow the bends of the branch they grow
	// from, and where the galls sit on them. Tree coordinates.
	var TWIGS = (function () {
		var shiftAt = {};
		return [
			[164, 42, 158, 33], [158, 33, 154, 28], [158, 33, 160, 26],
			[176, 43, 172, 36], [172, 36, 170, 31],
			[214, 43, 218, 35], [218, 35, 216, 30], [218, 35, 222, 31],
			[238, 47, 242, 53]
		].map(function (tw) {
			var dy = tw[1] >= BRANCH_Y - 2 ? Y.branchTop(tw[0]) - BRANCH_Y : (shiftAt[tw[0] + ',' + tw[1]] || 0);
			shiftAt[tw[2] + ',' + tw[3]] = dy;
			return [tw[0], tw[1] + dy, tw[2], tw[3] + dy];
		});
	})();
	var GALLS = [[TWIGS[0], 0.7], [TWIGS[3], 0.8], [TWIGS[5], 0.4]].map(function (g) {
		var tw = g[0];
		return [Math.round(tw[0] + (tw[2] - tw[0]) * g[1]), Math.round(tw[1] + (tw[3] - tw[1]) * g[1])];
	});

	var OAK_X = 266; // the middle of the trunk
	var BARK = '#5f4d3e', RIDGE = '#7b6853', FURROW = '#3a2e25', SHADE = '#4a3c30', EDGE = '#2e241d', FROST = '#f4f7fa';

	function drawTree(R, winter) {
		drawTrunk(R);
		drawHollow(R);
		drawBigBranch(R, winter);
		drawLimbs(R, winter);
		drawLeaves(R);
		GALLS.forEach(function (g) { drawGall(R, g[0], g[1]); });
		if (Y.lateSummer()) drawHusk(R);

		// roots meeting the ground
		R(OAK_X - 22, GROUND - 1, OAK_X - 17, GROUND - 1, SHADE);
		R(OAK_X + 18 + TRUNK_REACH, GROUND - 1, OAK_X + 23 + TRUNK_REACH, GROUND - 1, EDGE);
		if (winter) R(OAK_X - 21, GROUND - 2, OAK_X - 16, GROUND - 2, FROST);
	}

	function drawTrunk(R) {
		for (var y = -OY; y < GROUND; y++) {
			// taper from 10 to 13 px half-width, flaring into roots near the ground
			var hw = 10 + Math.round(3 * Math.max(0, y) / GROUND) - (y < -20 ? 1 : 0);
			var flare = y > GROUND - 12 ? Math.round(Math.pow((y - (GROUND - 12)) / 12, 2) * 9) : 0;
			// bark edges are never perfectly straight
			var left = OAK_X - hw - flare + Math.round(Math.sin(y * 0.21) * 0.8);
			// the far side bulges past scene 1's right edge, so the big limbs
			// that reach into scene 2 grow out of it there
			var right = OAK_X + hw + TRUNK_REACH + flare + Math.round(Math.sin(y * 0.17 + 2) * 0.8);
			for (var x = left; x <= right; x++) {
				var u = x - left;
				var f = (u + Math.round(Math.sin(y * 0.18 + u * 0.9) * 1.4) + 50) % 5;
				var color = f === 0 ? FURROW : f === 2 ? RIDGE : BARK;
				if (x > right - 4 && color === RIDGE) color = BARK; // shaded side
				if (x > right - 2) color = color === FURROW ? EDGE : SHADE;
				R(x, y, x, y, color);
			}
			R(left, y, left, y, EDGE);
			R(right, y, right, y, EDGE);
			drawMoss(R, y, left, right);
		}
		// lichen
		[[258, 22], [261, 23], [259, 61], [272, 96], [257, 104], [264, 7]].forEach(function (p) { R(p[0], p[1], p[0] + 1, p[1], '#9aa781'); });
	}

	// One row of the moss creeping up from the roots, thickest at the trunk's edges.
	function drawMoss(R, y, left, right) {
		var creep = (y - (GROUND - 20)) / 20, moss = MOSS[season()];
		if (creep <= 0) return;
		for (var x = left; x <= right; x++) {
			var clump = ((((x >> 1) + 500) * 73856093) ^ (((y >> 1) + 500) * 19349663)) >>> 0;
			var inFrom = Math.min(x - left, right - x);
			if (clump % 100 < creep * 105 - inFrom * 5) R(x, y, x, y, moss[(clump >>> 8) % 5 === 0 ? 1 : (x + y) % 3 === 0 ? 2 : 0]);
		}
	}

	// A hollow big enough for a small owl (SPOTS.knot is its middle), the bark
	// swollen around it, light catching the lower lip inside.
	function drawHollow(R) {
		[5, 4, 2, 1, 1, 0, 0, 0, 0, 0, 1, 1, 2, 4, 5].forEach(function (inset, i) {
			var y = 73 + i, l = 257 + inset, r = 272 - inset;
			R(l - 1, y, r + 1, y, i < 8 ? RIDGE : SHADE);
			R(l, y, r, y, '#1c1510');
			if (i > 0 && i < 14) R(l + 1, y, r - 1, y, '#0d0a0a');
			if (i > 10 && i < 14) R(l + 1, y, r - 1, y, '#3a2e25');
			if (i === 11) R(l + 4, y, r - 4, y, '#0d0a0a');
		});
		R(262, 72, 267, 72, RIDGE);
		R(262, 88, 267, 88, SHADE);
	}

	// The branch by the feeder and its twigs: thick at the trunk, thin at the
	// tip, top edge level where birds perch.
	function drawBigBranch(R, winter) {
		for (var x = 152; x < OAK_X - 9; x++) {
			var th = Y.branchThick(x), top = Y.branchTop(x);
			// knuckles where it bends
			var bend = Y.BRANCH_BENDS.some(function (b) { return Math.abs(b[0] - x) < 2 && b[0] > 160 && b[0] < 250; });
			if (bend) R(x, top + th, x, top + th, SHADE);
			R(x, top, x, top + th - 1, BARK);
			R(x, top, x, top, RIDGE);
			R(x, top + th - 1, x, top + th - 1, SHADE);
			if (winter && x % 2 === 0) R(x, top - 1, x, top - 1, FROST);
		}
		// collar where it meets the trunk
		R(OAK_X - 12, BRANCH_Y - 1, OAK_X - 9, BRANCH_Y + 6, BARK);
		R(OAK_X - 12, BRANCH_Y + 6, OAK_X - 9, BRANCH_Y + 6, SHADE);

		TWIGS.forEach(function (tw) {
			line(R, tw[0], tw[1], tw[2], tw[3], SHADE);
			if (winter) R(tw[2], tw[3] - 1, tw[2], tw[3] - 1, FROST);
		});
	}

	// The upper crown: stout, crooked bur oak limbs.
	function drawLimbs(R, winter) {
		LIMBS.forEach(function (seg) {
			var dx = seg.x1 - seg.x0, dy = seg.y1 - seg.y0;
			var level = Math.abs(dy) < Math.abs(dx); // enough for snow to lie on
			var steps = Math.max(1, Math.round(Math.sqrt(dx * dx + dy * dy)));
			for (var k = 0; k <= steps; k++) {
				var x = Math.round(seg.x0 + dx * k / steps), y = Math.round(seg.y0 + dy * k / steps);
				var thick = seg.t0 + (seg.t1 - seg.t0) * k / steps;
				var r = Math.max(0, Math.round(thick / 2 - 0.5));
				R(x - r, y - r + 1, x + r, y + r + 1, SHADE); // underside
				R(x - r, y - r, x + r, y + r - (r > 0 ? 1 : 0), BARK);
				if (r > 0) R(x - r, y - r, x + r - 1, y - r, (x + y) % 3 ? RIDGE : BARK); // lit top, rough
				if (winter && r > 0 && level && x % 3) R(x, y - r - 1, x, y - r - 1, FROST);
			}
		});
		// craggy knobs where limbs fork
		LIMBS.forEach(function (seg) {
			if (seg.t0 >= 3 && seg.knob) R(seg.x0 - 1, seg.y0 - 2, seg.x0, seg.y0 - 2, SHADE);
		});
	}

	// A dog-day cicada's empty husk, still gripping the bark.
	function drawHusk(R) {
		R(272, 57, 274, 63, '#c88a3a');
		R(272, 56, 274, 56, '#8a5420'); // head
		R(271, 57, 271, 57, '#8a5420'); // eyes
		R(275, 57, 275, 57, '#8a5420');
		R(273, 57, 273, 60, '#5a3412'); // the split it climbed out of
		R(272, 61, 274, 61, '#a46a28');
		R(273, 64, 273, 64, '#a46a28');
		R(270, 59, 271, 59, '#a46a28'); // legs
		R(275, 59, 276, 59, '#a46a28');
		R(270, 62, 271, 62, '#a46a28');
		R(275, 62, 276, 62, '#a46a28');
	}

	// Leafy clusters at the twig tips and a crown above, in tree coordinates.
	// Bur oak limbs, built once from a fixed seed so the tree is the same on
	// every visit: each limb zigzags (bur oaks are famously crooked), tapers,
	// and forks into shorter, stubbier limbs. Leaf clusters go on the tips.
	var LIMBS = [];
	var LIMB_TIPS = [];
	(function growCrown() {
		var rnd = seeded(1918);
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
	}).map(function (seg) { return [seg.x1, seg.y1 - 2, 7]; }));
	var TWIG_TUFTS = [[154, 27, 6], [161, 25, 5], [170, 30, 5], [218, 30, 6], [222, 29, 4], [243, 54, 4]];

	function drawLeaves(R) {
		var SHADE = '#4a3c30';
		// thin twigs off the limb tips, there all year
		LIMB_TIPS.forEach(function (tp, i) {
			line(R, tp[0], tp[1], tp[0] - 3 + (i % 3) * 3, tp[1] - 4, SHADE);
		});

		var look = Y.FOLIAGE[foliage()];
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

	// Added to the yard for the engine and the species, event and list files.
	Object.assign(Y, {
		drawScenery: drawScenery, layers: layers, art: art, SKY: SKY, hillFade: HILL_FADE,
		painter: painter, line: line, spell: spell, drawCrown: drawCrown,
		// the oak's trunk and leaves (yard coordinates)
		trunkLeft: trunkLeft, trunkRight: trunkRight, CROWN: CROWN, TWIG_TUFTS: TWIG_TUFTS, GALLS: GALLS,
		// single pieces of scenery, for the names and pictures in things.js; canvas coordinates
		draw: {
			native: drawNative, oakGall: drawGall, plant: drawPlant, cardinal: drawCardinalFlower, cattail: drawCattail, crabapple: drawCrabapple,
			lilyPad: drawLilyPad, lilyFlower: drawLilyFlower, lilies: drawLilies, foodPile: drawFoodPile
		}
	});
})();
