/*
 * WI Birds species: Dark-eyed Junco (DEJU), the Slate-colored form.
 *
 * A winter bird in Madison (fall through spring). Juncos come in small
 * groups and work the ground under the feeder: hop, double-scratch (a hop
 * forward with both feet kicked back through the snow or leaves), peck.
 * Now and then one hops up to the tray or a branch and flicks its tail.
 * When they flush, the white outer tail feathers flash.
 */
(function () {
	'use strict';

	var WIB = window.WIBirds;
	if (!WIB || !WIB.addSpecies) return;
	var Y = WIB.yard;
	var SPOTS = Y.SPOTS;
	var rand = Y.rand, chance = Y.chance, pick = Y.pick;

	var FEED_X = [Y.OX + 40, Y.OX + 175]; // ground under and around the feeder

	function bits(api, n, color) {
		return api.call(function (c) {
			for (var i = 0; i < n; i++) {
				api.particle({
					x: c.x - c.face * rand(3, 8), y: Y.GROUND - 1, vx: -c.face * rand(10, 30), vy: rand(-28, -12),
					color: color || (Y.isWinter() ? '#ffffff' : pick(['#8a6a44', '#6e5a3a', '#a68a5c'])),
					floor: Y.GROUND - 1, life: rand(0.3, 0.6)
				});
			}
		});
	}

	// Hop forward and kick back with both feet, twice. Snow or leaves fly.
	function doubleScratch(c, api, dir) {
		c.push(api.hop(dir * 3), api.pose('scratch', 0.12), bits(api, 3), api.pose('perch', 0.06),
			api.pose('scratch', 0.12), bits(api, 3), api.pose('perch', rand(0.15, 0.3)));
	}

	function peckAround(c, api) {
		var n = Math.floor(rand(1, 4));
		for (var i = 0; i < n; i++) c.push(api.pose('peck', 0.14), api.pose('perch', rand(0.12, 0.35)));
	}

	function lookAround(c, api) {
		var idle = Y.isWinter() && chance(0.5) ? 'puff' : 'front';
		c.push(api.pose(idle, rand(0.4, 1)));
		var n = Math.floor(rand(1, 4));
		for (var i = 0; i < n; i++) {
			c.push(pick([api.pose('look_l', rand(0.3, 0.7)), api.pose('look_r', rand(0.3, 0.7)),
				api.pose('blink', 0.12), api.pose(idle, rand(0.3, 0.8))]));
		}
		c.push(api.pose('perch', 0.15));
	}

	function tailFlick(c, api) {
		c.push(api.pose('tail_flash', 0.18), api.pose('perch', 0.12), api.pose('tail_flash', 0.14), api.pose('perch', rand(0.2, 0.5)));
	}

	// One stretch of feeding on the ground, starting from x.
	function forage(c, api, x) {
		var face = pick([-1, 1]);
		var rounds = Math.floor(rand(3, 7));
		for (var i = 0; i < rounds; i++) {
			var r = Math.random();
			if (r < 0.4) {
				if (x + face * 3 < FEED_X[0] || x + face * 3 > FEED_X[1]) face = -face;
				doubleScratch(c, api, face);
				x += 3 * face;
				peckAround(c, api);
			} else if (r < 0.75) {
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
			} else if (r < 0.88) {
				lookAround(c, api);
			} else {
				tailFlick(c, api);
			}
		}
	}

	function takeOff(c, api) {
		c.push(api.pose('tail_flash', 0.15), api.pose('flush', 0.08));
		api.leave(c);
	}

	// Juncos travel in little groups: whoever arrives first may bring friends.
	function bringFriends(c, api) {
		var all = api.critters();
		var mine = all.filter(function (o) { return o.def === c.def && !o.gone; }).length;
		var friends = Math.floor(rand(1, 3));
		for (var i = 0; i < friends && mine < 3 && all.length < 6; i++, mine++) {
			var f = api.spawn(c.def);
			f.groundX = c.groundX + pick([-1, 1]) * rand(10, 24);
			f.x = c.x - rand(8, 30);
			f.y = c.y + rand(-10, 10);
		}
	}

	function decide(c, api) {
		if (!c.landed) {
			c.landed = true;
			if (c.groundX == null) {
				c.groundX = rand(FEED_X[0] + 20, FEED_X[1] - 20);
				bringFriends(c, api);
			}
			var x = Math.max(FEED_X[0], Math.min(FEED_X[1], c.groundX));
			c.push(api.fly(null, x, Y.GROUND), api.pose('perch', rand(0.2, 0.5)));
			if (chance(0.4)) tailFlick(c, api);
			forage(c, api, x);
			return;
		}

		var kind = c.spot ? SPOTS[c.spot].kind : null;

		if (kind === 'tray' || kind === 'branch') {
			// up off the ground for a moment
			if (kind === 'tray') peckAround(c, api);
			else lookAround(c, api);
			tailFlick(c, api);
			c.visits--;
			var back = rand(FEED_X[0], FEED_X[1]);
			c.push(api.fly(null, back, Y.GROUND), api.pose('perch', 0.3));
			forage(c, api, back);
			return;
		}

		// on the ground
		c.visits--;
		if (c.visits <= 0) { takeOff(c, api); return; }
		var r = Math.random();
		if (r < 0.15 && !api.groupBusy('feeder', c)) {
			var trays = api.freeSpots(function (s) { return s.kind === 'tray'; });
			if (trays.length) { c.push(api.fly(pick(trays))); return; }
		}
		if (r < 0.25) {
			var branches = api.freeSpots(function (s) { return s.kind === 'branch'; });
			if (branches.length) { c.push(api.fly(pick(branches))); return; }
		}
		forage(c, api, c.x);
	}

	WIB.addSpecies({
		code: 'deju',
		name: 'Dark-eyed Junco',
		url: 'https://www.inaturalist.org/taxa/10094-Junco-hyemalis',
		sheet: 'deju.png',
		w: 30, h: 22, // wide frames for the long tail
		frames: ['front', 'blink', 'look_l', 'look_r', 'puff', 'perch', 'peck', 'hop_crouch', 'hop_air',
			'scratch', 'tail_flash', 'up', 'down', 'glide', 'flush'],
		anchor: {
			front: [15, 22], blink: [15, 22], look_l: [15, 22], look_r: [15, 22], puff: [15, 22],
			perch: [19, 22], peck: [19, 22], hop_crouch: [19, 22], hop_air: [18, 22], tail_flash: [19, 22],
			scratch: [17, 22], glide: [21, 22], up: [18, 21], down: [18, 21], flush: [18, 21]
		},
		kit: 'flier',
		flight: {
			frames: ['up', 'down'],
			glide: 'glide',
			landFrame: function () { return 'perch'; }
		},
		// a winter bird here: fall through spring, dawn to dusk
		when: { seasons: ['fall', 'winter', 'spring'], times: ['dawn', 'day', 'dusk'], weight: 2, max: 3 },
		init: function (c) {
			c.frame = 'up';
			c.landed = false;
			c.groundX = null;
			c.visits = Math.floor(rand(2, 5));
		},
		onFlush: function (c, api) { c.push(api.pose('flush', 0.12)); },
		decide: decide,
		still: function (api, make) {
			var a = make();
			a.x = Y.OX + 110; a.y = Y.GROUND; a.frame = 'perch'; a.face = 1;
			var b = make();
			b.x = Y.OX + 140; b.y = Y.GROUND; b.frame = 'front'; b.face = -1;
			return [a, b];
		}
	});
})();
