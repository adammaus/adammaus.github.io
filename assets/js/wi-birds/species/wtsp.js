/*
 * WI Birds species: White-throated Sparrow (WTSP), white- and tan-striped.
 *
 * A migrant through Madison in spring and fall. Works the ground under the
 * feeder like the juncos (often right alongside them): hop, double-scratch
 * back through the leaves, peck. Now and then one flies up to a branch and
 * sings "Oh sweet Canada, Canada, Canada": a long clear note, then a run of
 * shorter ones. Comes in two forms, white-striped and tan-striped crowns.
 */
(function () {
	'use strict';

	var WIB = window.WIBirds;
	if (!WIB || !WIB.addSpecies) return;
	var Y = WIB.yard;
	var SPOTS = Y.SPOTS;
	var rand = Y.rand, chance = Y.chance, pick = Y.pick;

	var FEED_X; // ground the bird being decided for feeds on; set at the top of decide

	function clampX(x) { return Math.max(FEED_X[0], Math.min(FEED_X[1], x)); }

	function bits(api, n) {
		return api.call(function (c) {
			for (var i = 0; i < n; i++) {
				api.particle({
					x: c.x - c.face * rand(3, 8), y: Y.GROUND - 1, vx: -c.face * rand(10, 30), vy: rand(-28, -12),
					color: pick(['#8a6a44', '#6e5a3a', '#a68a5c']), floor: Y.GROUND - 1, life: rand(0.3, 0.6)
				});
			}
		});
	}

	// a hop forward and a kick back with both feet, twice
	function doubleScratch(c, api, dir) {
		c.push(api.hop(dir * 3), api.pose('scratch', 0.13), bits(api, 3), api.pose('perch', 0.06),
			api.pose('scratch', 0.13), bits(api, 3), api.pose('perch', rand(0.15, 0.3)));
	}

	function peckAround(c, api) {
		var n = Math.floor(rand(1, 4));
		for (var i = 0; i < n; i++) c.push(api.pose('peck', 0.14), api.pose('perch', rand(0.12, 0.35)));
	}

	function lookAround(c, api) {
		var idle = chance(0.3) ? 'puff' : 'front';
		c.push(api.pose(idle, rand(0.4, 1)));
		var n = Math.floor(rand(1, 4));
		for (var i = 0; i < n; i++) {
			c.push(pick([api.pose('look_l', rand(0.3, 0.7)), api.pose('look_r', rand(0.3, 0.7)),
				api.pose('blink', 0.12), api.pose(idle, rand(0.3, 0.8))]));
		}
		c.push(api.pose('perch', rand(0.2, 0.5)), api.pose('perch_blink', 0.12), api.pose('perch', 0.15));
	}

	function forage(c, api, x) {
		var face = pick([-1, 1]);
		var rounds = Math.floor(rand(3, 7));
		for (var i = 0; i < rounds; i++) {
			var r = Math.random();
			if (r < 0.45) {
				if (clampX(x + face * 3) !== x + face * 3) face = -face;
				doubleScratch(c, api, face);
				x += 3 * face;
				peckAround(c, api);
			} else if (r < 0.8) {
				var hops = Math.floor(rand(1, 4));
				var dir = pick([-1, 1]);
				for (var h = 0; h < hops; h++) {
					var dx = dir * Math.floor(rand(5, 9));
					if (clampX(x + dx) !== x + dx) dx = -dx;
					x += dx;
					c.push(api.hop(dx));
				}
				peckAround(c, api);
			} else {
				lookAround(c, api);
			}
		}
	}

	// "Oh sweet Canada, Canada, Canada": one long note, then the triplets.
	function sing(c, api) {
		var songs = Math.floor(rand(1, 4));
		c.push(api.pose('perch', rand(0.4, 0.9)));
		for (var i = 0; i < songs; i++) {
			c.push(api.call(function (b) { b.song = 1; }), api.pose('sing', 0.7), api.pose('perch', 0.08),
				api.call(function (b) { b.song = 2; }), api.pose('sing', 0.5), api.pose('perch', 0.06));
			for (var k = 0; k < 3; k++) {
				c.push(api.call(function (b) { b.song = 3; }), api.pose('sing', 0.22), api.pose('perch', 0.06));
			}
			c.push(api.call(function (b) { b.song = 0; }), api.pose('perch', rand(1.2, 2.5)));
			if (chance(0.4)) lookAround(c, api);
		}
	}

	// whoever arrives first may bring a friend or two
	function bringFriends(c, api) {
		var n = Math.floor(rand(0, 3));
		for (var i = 0; i < n && api.countOf(c.def) < api.maxOf(c.def) && !api.full(); i++) {
			var f = api.spawn(c.def);
			f.groundX = c.groundX + pick([-1, 1]) * rand(10, 24);
			f.x = c.x - rand(8, 30);
			f.y = c.y + rand(-10, 10);
		}
	}

	// Land near a junco on the ground if there is one: they forage together.
	function nearJunco(api) {
		var juncos = api.critters().filter(function (b) {
			return b.def.code === 'deju' && !b.leaving && !b.spot && b.y === Y.GROUND && Y.sceneOf(b.x) === Y.sceneOf(FEED_X[0]);
		});
		return juncos.length ? clampX(pick(juncos).x + pick([-1, 1]) * rand(14, 26)) : null;
	}

	function decide(c, api) {
		FEED_X = Y.feedRange(c);
		if (!c.landed) {
			c.landed = true;
			if (c.groundX == null) {
				c.groundX = nearJunco(api);
				if (c.groundX == null) c.groundX = rand(FEED_X[0] + 20, FEED_X[1] - 20);
				bringFriends(c, api);
			}
			var x = clampX(c.groundX);
			c.push(api.fly(null, x, Y.GROUND), api.pose('perch', rand(0.2, 0.5)));
			forage(c, api, x);
			return;
		}

		var kind = c.spot ? SPOTS[c.spot].kind : null;
		if (kind === 'branch') {
			c.face = -1;
			sing(c, api);
			c.visits--;
			if (c.visits <= 0) { api.leave(c); return; }
			var back = rand(FEED_X[0], FEED_X[1]);
			c.push(api.fly(null, back, Y.GROUND), api.pose('perch', 0.3));
			forage(c, api, back);
			return;
		}

		// on the ground
		c.visits--;
		if (c.visits <= 0) { api.leave(c); return; }
		if (chance(0.3)) {
			var branches = api.freeSpots(function (s) { return s.kind === 'branch' && !s.roof; });
			if (branches.length) { c.push(api.fly(pick(branches))); return; }
		}
		forage(c, api, c.x);
	}

	// little notes off the bill while it sings: a long one, then short ones
	function drawSong(ctx, c, box) {
		var x = c.face > 0 ? box.x + 28 : box.x + c.def.w - 29, y = box.y + 6;
		var dir = c.face, n = c.song === 1 ? 1 : c.song === 2 ? 2 : 3;
		ctx.fillStyle = '#ffffff';
		for (var i = 0; i < n; i++) {
			var nx = x + dir * (1 + i * 3), ny = y - (i % 2);
			if (c.song === 1) ctx.fillRect(Math.min(nx, nx + dir * 3), ny, 4, 1);
			else { ctx.fillRect(nx, ny, 1, 2); ctx.fillRect(nx + dir, ny, 1, 1); }
		}
	}

	WIB.addSpecies({
		code: 'wtsp',
		name: 'White-throated Sparrow',
		url: 'https://www.inaturalist.org/taxa/9184-Zonotrichia-albicollis',
		sheet: 'wtsp.png',
		w: 32, h: 28, // like the junco: wide frames for the tail
		sexes: ['white', 'tan'], // atlas rows: white-striped, then tan-striped crowns
		frames: ['front', 'blink', 'puff', 'perch', 'look_l', 'look_r', 'hop_crouch', 'hop_air', 'peck',
			'scratch', 'sing', 'up', 'down', 'glide', 'tuck',
			'perch_blink'],
		anchor: {
			front: [16, 28], blink: [16, 28], puff: [16, 28], look_l: [16, 28], look_r: [16, 28],
			perch: [16, 28], sing: [16, 28], peck: [16, 28], hop_crouch: [16, 28], hop_air: [16, 25],
			scratch: [16, 28], up: [16, 26], down: [16, 11], glide: [16, 26], tuck: [16, 26],
			perch_blink: [16, 28]
		},
		kit: 'flier',
		flight: {
			frames: ['up', 'down'],
			tucked: 'tuck',
			undulate: { period: 0.5, flap: 0.6, amp: 2 },
			glide: 'glide',
			landFrame: function () { return 'perch'; }
		},
		// passing through in spring and fall migration, dawn to dusk
		when: { seasons: ['spring', 'fall'], times: ['dawn', 'day', 'dusk'], weight: 1.2, max: 3 },
		init: function (c) {
			c.frame = 'up';
			c.landed = false;
			c.groundX = null;
			c.song = 0;
			c.visits = Math.floor(rand(2, 5));
		},
		onFlush: function (c) { c.song = 0; },
		decide: decide,
		drawExtra: function (ctx, c, box) { if (c.song && c.frame === 'sing') drawSong(ctx, c, box); },
		still: function (api, make) {
			var a = make(), b = make();
			api.setSex(a, 'white');
			api.setSex(b, 'tan');
			a.x = Y.OX + 70; a.y = Y.GROUND; a.frame = 'perch'; a.face = 1;
			b.x = SPOTS.branch2.x; b.y = SPOTS.branch2.y; b.frame = 'sing'; b.face = -1;
			return [a, b];
		}
	});
})();
