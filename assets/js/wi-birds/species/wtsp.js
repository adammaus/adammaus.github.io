/*
 * WI Birds species: White-throated Sparrow (WTSP), white-striped and
 * tan-striped forms.
 *
 * A spring and fall migrant through Madison. White-throats work the leaf
 * litter under the feeder with the double-scratch (a hop forward and a
 * kick back with both feet, twice), often next to the juncos, and now and
 * then fly up to the oak branch to sing "Oh sweet Canada, Canada, Canada".
 */
(function () {
	'use strict';

	var WIB = window.WIBirds;
	if (!WIB || !WIB.addSpecies) return;
	var Y = WIB.yard;
	var SPOTS = Y.SPOTS;
	var rand = Y.rand, chance = Y.chance, pick = Y.pick;

	var FEED_X = [Y.OX + 35, Y.OX + 180]; // ground under and around the feeder
	var LEAVES = ['#8a6a44', '#6e5a3a', '#a68a5c', '#b07a3a'];

	function bits(api, n) {
		return api.call(function (c) {
			for (var i = 0; i < n; i++) {
				api.particle({
					x: c.x - c.face * rand(3, 8), y: Y.GROUND - 1, vx: -c.face * rand(10, 30), vy: rand(-28, -12),
					color: Y.isWinter() ? '#ffffff' : pick(LEAVES), floor: Y.GROUND - 1, life: rand(0.3, 0.6)
				});
			}
		});
	}

	// Hop forward and kick back with both feet, twice. Leaves fly.
	function doubleScratch(c, api, dir) {
		c.push(api.hop(dir * 3), api.pose('scratch', 0.12), bits(api, 3), api.pose('perch', 0.06),
			api.pose('scratch', 0.12), bits(api, 3), api.pose('perch', rand(0.15, 0.3)));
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
		c.push(api.pose('perch', 0.15));
	}

	// "Oh sweet Canada, Canada, Canada": a long first note, then the triplets.
	function sing(c, api) {
		var songs = Math.floor(rand(2, 4));
		for (var i = 0; i < songs; i++) {
			c.push(api.pose('perch', rand(0.8, 1.8)), api.pose('sing', 0.9), api.pose('perch', 0.1));
			for (var j = 0; j < 3; j++) c.push(api.pose('sing', 0.22), api.pose('perch', 0.08));
			if (chance(0.4)) c.push(api.pose('blink', 0.12));
		}
		c.push(api.pose('perch', rand(0.5, 1)));
	}

	function forage(c, api, x) {
		var face = pick([-1, 1]);
		var rounds = Math.floor(rand(3, 7));
		for (var i = 0; i < rounds; i++) {
			var r = Math.random();
			if (r < 0.45) {
				if (x + face * 3 < FEED_X[0] || x + face * 3 > FEED_X[1]) face = -face;
				doubleScratch(c, api, face);
				x += 3 * face;
				peckAround(c, api);
			} else if (r < 0.8) {
				var dir = pick([-1, 1]);
				var hops = Math.floor(rand(1, 4));
				for (var h = 0; h < hops; h++) {
					var dx = dir * Math.floor(rand(5, 10));
					if (x + dx < FEED_X[0] || x + dx > FEED_X[1]) dx = -dx;
					x += dx;
					face = dx > 0 ? 1 : -1;
					c.push(api.hop(dx));
				}
				peckAround(c, api);
			} else {
				lookAround(c, api);
			}
		}
	}

	function goGround(c, api) {
		c.push(api.fly(null, rand(FEED_X[0], FEED_X[1]), Y.GROUND), api.pose('perch', rand(0.2, 0.5)));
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
			if (chance(0.25) && goBranch(c, api)) return;
			goGround(c, api);
			return;
		}
		if (!c.busy) {
			c.busy = true;
			if (kind === 'branch') { lookAround(c, api); if (chance(0.7)) sing(c, api); }
			else if (kind === 'tray') { peckAround(c, api); lookAround(c, api); }
			else forage(c, api, c.x);
			return;
		}
		c.busy = false;
		c.visits--;
		if (c.visits <= 0) { c.onGround = false; api.leave(c); return; }
		var r = Math.random();
		if (kind !== 'branch' && r < 0.25 && goBranch(c, api)) return;
		if (kind === 'ground' && r < 0.35 && !api.groupBusy('feeder', c)) {
			var trays = api.freeSpots(function (s) { return s.kind === 'tray'; });
			if (trays.length) { c.push(api.fly(pick(trays))); c.onGround = false; return; }
		}
		if (kind !== 'ground') { goGround(c, api); return; }
		forage(c, api, c.x);
	}

	WIB.addSpecies({
		code: 'wtsp',
		name: 'White-throated Sparrow',
		url: 'https://www.inaturalist.org/taxa/9184-Zonotrichia-albicollis',
		sheet: 'wtsp.png',
		w: 30, h: 22, // wide frames for the long tail, like the junco
		sexes: ['white', 'tan'], // atlas rows: white-striped and tan-striped forms
		frames: ['front', 'blink', 'puff', 'perch', 'look_l', 'look_r', 'hop_crouch', 'hop_air', 'peck',
			'scratch', 'sing', 'up', 'down', 'glide', 'tuck'],
		anchor: {
			front: [15, 22], blink: [15, 22], puff: [15, 22], look_l: [15, 22], look_r: [15, 22],
			perch: [19, 22], sing: [19, 22], peck: [19, 22], hop_crouch: [19, 22], hop_air: [18, 22],
			scratch: [17, 22], up: [17, 20], down: [17, 20], glide: [17, 20], tuck: [17, 20]
		},
		kit: 'flier',
		flight: {
			frames: ['up', 'down'],
			tucked: 'tuck',
			undulate: { period: 0.5, flap: 0.6, amp: 1.5 },
			glide: 'glide',
			landFrame: function () { return 'perch'; }
		},
		// spring and fall migrant, dawn to dusk
		when: { seasons: ['spring', 'fall'], times: ['dawn', 'day', 'dusk'], weight: 1.2, max: 3 },
		init: function (c) {
			c.frame = 'up';
			c.busy = false;
			c.onGround = false;
			c.visits = Math.floor(rand(2, 5));
		},
		onFlush: function (c) { c.onGround = false; },
		decide: decide,
		still: function (api, make) {
			var a = make(), b = make();
			api.setSex(a, 'white');
			api.setSex(b, 'tan');
			a.x = Y.OX + 90; a.y = Y.GROUND; a.frame = 'perch'; a.face = 1;
			b.x = SPOTS.branch2.x; b.y = SPOTS.branch2.y; b.frame = 'sing'; b.face = -1;
			return [a, b];
		}
	});
})();
