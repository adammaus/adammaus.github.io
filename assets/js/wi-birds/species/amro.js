/*
 * WI Birds species: American Robin (AMRO), adult male.
 *
 * Mostly away in a Wisconsin winter, back on the lawn from spring through
 * fall. A robin runs a few steps, stops, cocks its head to eye the ground,
 * and lunges. Sometimes it comes up with an earthworm and has a tug-of-war
 * before the worm pulls free and gets gulped down. Robins also love a
 * vigorous bath: belly down in the water, wings flicking, splashing
 * everywhere.
 */
(function () {
	'use strict';

	var WIB = window.WIBirds;
	if (!WIB || !WIB.addSpecies) return;
	var Y = WIB.yard;
	var SPOTS = Y.SPOTS;
	var rand = Y.rand, chance = Y.chance, pick = Y.pick;

	var LAWN_X = [Y.OX - 10, Y.OX + 215]; // open lawn from the bath to the oak
	var W = 36, H = 26;

	// earthworm prop: its own small atlas next to the robin's
	var WORM = {
		image: new Image(), w: 8, h: 8, frames: ['worm_in', 'worm_stretch', 'worm_free'],
		anchor: { worm_in: [4, 7], worm_stretch: [5, 7], worm_free: [3, 0] }
	};
	var canvas = document.getElementById('birdfeeder');
	if (canvas) {
		var version = canvas.getAttribute('data-version');
		WORM.image.src = (canvas.getAttribute('data-sprites') || '') + 'amro-worm.png' + (version ? '?v=' + version : '');
	}

	// where the bill tip sits in each frame (frame pixels, facing right)
	var BILL = {
		stand: [28, 7], cock: [28, 16], lunge: [26.5, 24], gulp: [28, 5]
	};

	function clampX(x) {
		return Math.max(LAWN_X[0], Math.min(LAWN_X[1], x));
	}

	function splash(api, n) {
		return api.call(function (c) {
			for (var i = 0; i < n; i++) {
				api.particle({
					x: c.x + rand(-11, 11), y: Y.BATH_RIM - rand(1, 5), vx: rand(-35, 35), vy: rand(-55, -25),
					color: chance(0.5) ? '#7fc0ea' : '#bfe4f7', floor: Y.GROUND - 1, life: rand(0.4, 0.8)
				});
			}
		});
	}

	function dirt(api) {
		return api.call(function (c) {
			for (var i = 0; i < 2; i++) {
				api.particle({
					x: c.x + c.face * rand(9, 12), y: Y.GROUND - 1, vx: c.face * rand(-10, 10), vy: rand(-20, -8),
					color: pick(['#6e5a3a', '#5a4630']), floor: Y.GROUND - 1, life: rand(0.3, 0.5)
				});
			}
		});
	}

	function lookAround(c, api) {
		c.push(api.pose('front', rand(0.6, 1.4)), api.pose('blink', 0.14), api.pose('front', rand(0.3, 0.8)),
			api.pose('stand', rand(0.3, 0.7)));
	}

	// Run, stop, cock the head, maybe lunge. Some lunges come up with a worm.
	function hunt(c, api) {
		var x = c.x;
		var face = pick([-1, 1]);
		var rounds = Math.floor(rand(3, 6));
		for (var i = 0; i < rounds; i++) {
			var dx = face * Math.floor(rand(10, 30));
			if (clampX(x + dx) !== x + dx) { face = -face; dx = -dx; }
			x += dx;
			c.push(api.walk(dx, 55, ['run_a', 'run_b'], 0.08), api.pose('stand', rand(0.4, 1.2)));
			if (chance(0.7)) {
				c.push(api.pose('cock', rand(0.6, 1.4)));
				if (chance(0.6)) {
					if (chance(0.5)) worm(c, api);
					else c.push(api.pose('lunge', 0.18), dirt(api), api.pose('stand', rand(0.3, 0.6)));
				} else {
					c.push(api.pose('stand', rand(0.2, 0.5)));
				}
			}
			if (chance(0.2)) lookAround(c, api);
			if (chance(0.3)) face = -face;
		}
	}

	// It spots a worm, lunges, tugs it free a little at a time, and gulps it.
	function worm(c, api) {
		c.push(api.call(function (b) { b.worm = 'in'; }), api.pose('cock', rand(0.3, 0.6)),
			api.pose('lunge', 0.2), dirt(api), api.call(function (b) { b.worm = null; }));
		var tugs = Math.floor(rand(2, 5));
		for (var i = 0; i < tugs; i++) c.push(api.pose('tug_a', rand(0.25, 0.5)), api.pose('tug_b', rand(0.2, 0.35)));
		c.push(dirt(api), api.call(function (b) { b.worm = 'free'; }), api.pose('stand', rand(0.4, 0.8)),
			api.call(function (b) { b.worm = null; }), api.pose('gulp', 0.5), api.pose('stand', rand(0.4, 0.8)));
	}

	// Hop down off the rim into the basin for a splashy bath, then back out.
	function goBath(c, api) {
		var rims = api.freeSpots(function (s) { return s.kind === 'rim'; });
		if (!rims.length || api.isTaken('bathIn')) return false;
		var rim = pick(rims);
		var rimX = SPOTS[rim].x, inX = SPOTS.bathIn.x;
		var toWater = rimX < inX ? 1 : -1;
		var step = { crouch: 'stand', air: 'run_b', stand: 'stand' };
		c.push(api.fly(rim), api.faceTo(toWater), api.pose('stand', rand(0.4, 0.8)),
			api.call(function (b) { api.claim(b, 'bathIn'); }), api.hop(inX - rimX, step));
		var dunks = Math.floor(rand(5, 10));
		for (var j = 0; j < dunks; j++) {
			c.push(api.pose('bathe_dip', rand(0.18, 0.3)), splash(api, 3), api.pose('bathe_flick', 0.16), splash(api, 4));
		}
		c.push(api.pose('bathe_dip', 0.3), api.call(function (b) { api.claim(b, rim); }), api.faceTo(-toWater),
			api.hop(rimX - inX, step), api.faceTo(toWater), splash(api, 3), api.pose('front', rand(0.5, 1)),
			api.pose('blink', 0.14), api.pose('stand', rand(0.4, 0.8)));
		c.onGround = false;
		return true;
	}

	function goGround(c, api) {
		c.push(api.fly(null, rand(LAWN_X[0] + 20, LAWN_X[1] - 20), Y.GROUND), api.pose('stand', rand(0.3, 0.6)));
		c.onGround = true;
	}

	function goBranch(c, api) {
		var spots = api.freeSpots(function (s) { return s.kind === 'branch' && !s.roof; });
		if (!spots.length) return false;
		c.push(api.fly(pick(spots)));
		c.onGround = false;
		return true;
	}

	function decide(c, api) {
		var kind = c.spot ? SPOTS[c.spot].kind : (c.onGround ? 'ground' : null);
		if (!kind) {
			if (chance(0.2) && goBranch(c, api)) return;
			goGround(c, api);
			return;
		}
		if (!c.busy) {
			c.busy = true;
			if (kind === 'ground') hunt(c, api);
			else lookAround(c, api);
			return;
		}
		c.busy = false;
		c.visits--;
		if (c.visits <= 0) { c.onGround = false; api.leave(c); return; }
		var r = Math.random();
		if (!c.bathed && r < 0.3 && goBath(c, api)) { c.bathed = true; return; }
		if (kind !== 'branch' && r < 0.45 && goBranch(c, api)) return;
		if (kind !== 'ground') { goGround(c, api); return; }
		hunt(c, api);
	}

	function framePoint(c, box, p) {
		return { x: c.face > 0 ? box.x + p[0] : box.x + W - 1 - p[0], y: box.y + p[1] };
	}

	function drawWorm(ctx, frame, x, y, face) {
		var i = WORM.frames.indexOf(frame), a = WORM.anchor[frame], w = WORM.w, h = WORM.h;
		if (!WORM.image.complete || !WORM.image.naturalWidth) return;
		x = Math.round(x);
		y = Math.round(y);
		if (face < 0) {
			ctx.save();
			ctx.translate(x + a[0] + 1, y - a[1]);
			ctx.scale(-1, 1);
			ctx.drawImage(WORM.image, i * w, 0, w, h, 0, 0, w, h);
			ctx.restore();
		} else {
			ctx.drawImage(WORM.image, i * w, 0, w, h, x - a[0], y - a[1], w, h);
		}
	}

	function drawExtra(ctx, c, box, api) {
		// sitting in the bath: the basin's front edge covers the belly
		if (c.frame === 'bathe_dip' || c.frame === 'bathe_flick') {
			var bx = Y.BATH_X, rim = Y.BATH_RIM;
			ctx.drawImage(api.scenery, bx - 18, Y.OY + rim + 1, 37, 6, bx - 18, rim + 1, 37, 6);
			ctx.fillStyle = '#5fa8d8';
			ctx.fillRect(bx - 16, rim, 33, 1);
			ctx.fillRect(Math.round(c.x) - 9, rim - 1, 19, 1);
			ctx.fillStyle = '#a9dcf5';
			ctx.fillRect(Math.round(c.x) - 6 + (Math.floor(c.t * 8) % 4), rim - 1, 2, 1);
		}
		// the worm poking out of the lawn as it lunges
		if (c.worm === 'in' && (c.frame === 'cock' || c.frame === 'lunge')) {
			var t = framePoint(c, box, BILL.lunge);
			drawWorm(ctx, 'worm_in', t.x, c.y, c.face);
		}
		// pulled free and dangling from the bill
		if (c.worm === 'free' && c.frame === 'stand') {
			var b = framePoint(c, box, BILL.stand);
			drawWorm(ctx, 'worm_free', b.x, b.y + 1, c.face);
		}
	}

	WIB.addSpecies({
		code: 'amro',
		name: 'American Robin',
		url: 'https://www.inaturalist.org/taxa/12727-Turdus-migratorius',
		sheet: 'amro.png',
		w: W, h: H, // wide frames for the long tail
		frames: ['front', 'blink', 'stand', 'run_a', 'run_b', 'cock', 'lunge', 'tug_a', 'tug_b', 'gulp',
			'bathe_dip', 'bathe_flick', 'up', 'down', 'glide'],
		// standing frames are anchored between the feet; bathing ones at the water line
		anchor: {
			front: [18, 25], blink: [18, 25], stand: [18, 25], run_a: [17, 25], run_b: [17, 25],
			cock: [17, 25], lunge: [15, 25], tug_a: [15, 25], tug_b: [15, 25], gulp: [18, 25],
			bathe_dip: [16, 19], bathe_flick: [16, 19], up: [16, 19], down: [16, 19], glide: [19, 21]
		},
		kit: 'flier',
		flight: {
			frames: ['up', 'down'],
			glide: 'glide',
			speed: 110,
			landFrame: function () { return 'stand'; }
		},
		// mostly away in a Wisconsin winter
		when: { seasons: ['spring', 'summer', 'fall'], times: ['dawn', 'day', 'dusk'], weight: 1.2, max: 3 },
		init: function (c) {
			c.frame = 'up';
			c.busy = false;
			c.onGround = false;
			c.bathed = false;
			c.worm = null;
			c.visits = Math.floor(rand(3, 6));
		},
		onFlush: function (c) { c.onGround = false; c.worm = null; },
		decide: decide,
		drawExtra: drawExtra,
		still: function (api, make) {
			var a = make();
			a.x = Y.OX + 30; a.y = Y.GROUND; a.frame = 'cock'; a.face = 1;
			return [a];
		}
	});
})();
