/*
 * WI Birds species: Mourning Dove (MODO).
 *
 * Year-round in Madison, often in pairs. Doves feed on the ground under
 * the feeder: a slow walk with the head bobbing (head forward, then the
 * body catches up), pecking at spilled seed. They drink at the bath with
 * the bill down the whole time (no tipping the head back like other
 * birds), sit on the branch to coo, and puff up into a ball on cold days.
 * On a perch or resting on the lawn they preen, and now and then a loose
 * feather drifts down. Females are browner and leave the cooing to the males.
 * They take off in a burst with the tail fanned and the wings whistling.
 */
(function () {
	'use strict';

	var WIB = window.WIBirds;
	if (!WIB || !WIB.addSpecies) return;
	var Y = WIB.yard;
	var SPOTS = Y.SPOTS;
	var rand = Y.rand, chance = Y.chance, pick = Y.pick;

	var FEED_X; // ground the bird being decided for feeds on; set at the top of decide
	var GAIT = ['walk_a', 'walk_b'];

	function clampX(x) {
		return Math.max(FEED_X[0], Math.min(FEED_X[1], x));
	}

	function splash(api, n) {
		return api.call(function (c) {
			for (var i = 0; i < n; i++) {
				api.particle({
					x: c.x + c.face * rand(14, 18), y: c.y - rand(0, 2), vx: rand(-10, 10), vy: rand(-25, -10),
					color: chance(0.5) ? '#7fc0ea' : '#bfe4f7', floor: Math.max(Y.GROUND - 1, c.y + 2), life: rand(0.3, 0.5)
				});
			}
		});
	}

	var feather = WIB.art ? WIB.art('modo-feather.png') : null;

	// Fluffs up its breast, nibbles along the feathers, then does the tail.
	function preen(c, api) {
		var n = Math.floor(rand(2, 4)), loose = chance(0.3) ? Math.floor(rand(0, n)) : -1;
		c.push(api.pose('perch', rand(0.3, 0.6)));
		for (var i = 0; i < n; i++) {
			var tail = i && chance(0.5), k = Math.floor(rand(2, 5));
			for (var j = 0; j < k; j++) {
				if (tail) c.push(api.pose('preen_tail', rand(0.4, 0.8)), api.pose('preen', 0.15));
				else c.push(api.pose('preen', rand(0.2, 0.4)), api.pose('preen_b', rand(0.2, 0.4)));
			}
			if (i === loose) c.push(api.pose(tail ? 'preen_tail' : 'preen_b', 0.3), api.call(shed));
			c.push(api.pose('perch', rand(0.4, 1)));
		}
	}
	function shed(c) {
		var at = c.frame === 'preen_tail' ? [23, 9] : [21, 21];
		WIB.drop({
			art: feather, w: 9, h: 7, x: c.x + c.face * (at[0] - 25), y: c.y + at[1] - 37,
			falling: [0, 1, 2, 3], every: 0.35, atRest: 0, floats: true, life: 25
		});
	}

	function idle(c, api) {
		if (chance(0.25)) { preen(c, api); return; }
		var cold = Y.isWinter();
		var still = cold && chance(0.6) ? 'puff' : 'front';
		c.push(api.pose(still, rand(0.8, 2)), api.pose('blink', 0.14), api.pose(still, rand(0.6, 1.6)));
		if (chance(0.4)) c.push(api.pose('blink', 0.14), api.pose(still, rand(0.4, 1)));
		c.push(api.pose('perch', rand(0.2, 0.4)));
	}

	// Males coo from a perch or the ground, mostly in spring and summer.
	function coo(c, api) {
		if (c.sex === 'f') { idle(c, api); return; }
		var n = Math.floor(rand(2, 4));
		c.push(api.pose('perch', rand(0.2, 0.4)));
		for (var i = 0; i < n; i++) c.push(api.pose('coo', rand(0.5, 0.8)), api.pose('perch', rand(0.15, 0.3)));
	}

	function pecks(c, api) {
		var n = Math.floor(rand(1, 4));
		for (var i = 0; i < n; i++) c.push(api.pose('peck', 0.16), api.pose('perch', rand(0.15, 0.4)));
	}

	// A stretch of feeding on the ground from x: walk a little (head bobbing),
	// peck, now and then stop to look around or coo.
	function forage(c, api, x) {
		var rounds = Math.floor(rand(3, 7));
		var face = pick([-1, 1]);
		for (var i = 0; i < rounds; i++) {
			var r = Math.random();
			if (r < 0.6) {
				var dx = face * Math.floor(rand(6, 18));
				if (clampX(x + dx) !== x + dx) { dx = -dx; face = -face; }
				x += dx;
				c.push(api.walk(dx, rand(9, 13), GAIT, 0.14), api.pose('perch', rand(0.1, 0.3)));
				pecks(c, api);
				if (chance(0.3)) face = -face;
			} else if (r < 0.85) {
				idle(c, api);
			} else if (Y.season() === 'spring' || Y.season() === 'summer') {
				coo(c, api);
			} else {
				pecks(c, api);
			}
		}
		return x;
	}

	// Drink with the bill in the water the whole time, in long sips.
	function goBath(c, api) {
		var rims = api.freeSpots(Y.canDrink);
		if (!rims.length) return false;
		var rim = pick(rims);
		c.push(api.fly(rim), api.faceTo(Y.toWater(rim)), api.pose('perch', rand(0.4, 0.8)));
		var sips = Math.floor(rand(1, 4));
		for (var i = 0; i < sips; i++) {
			c.push(api.pose('drink', rand(0.9, 1.6)), splash(api, 1), api.pose('perch', rand(0.3, 0.7)));
		}
		return true;
	}

	function goBranch(c, api) {
		var spots = api.freeSpots('branch');
		if (!spots.length) return false;
		c.push(api.fly(pick(spots)));
		return true;
	}

	function goGround(c, api, x) {
		x = clampX(x);
		c.push(api.fly(null, x, Y.GROUND), api.pose('perch', rand(0.3, 0.6)));
		forage(c, api, x);
	}

	// Burst off with the tail fanned and the wings whistling.
	function takeOff(c, api) {
		c.push(api.pose('perch', 0.1), api.pose('burst', 0.14));
		api.leave(c);
	}

	// Doves often come in pairs.
	function bringMate(c, api) {
		if (api.countOf(c.def) >= api.maxOf(c.def) || api.full() || !chance(0.5)) return;
		var m = api.spawn(c.def);
		api.setSex(m, c.sex === 'm' ? 'f' : 'm');
		m.groundX = c.groundX + pick([-1, 1]) * rand(18, 34);
		m.x = c.x - rand(10, 30);
		m.y = c.y + rand(-8, 8);
	}

	function decide(c, api) {
		FEED_X = Y.feedRange(c);
		var kind = c.spot ? SPOTS[c.spot].kind : null;

		if (!c.landed) {
			// just arrived: usually straight down to the ground, sometimes the branch first
			c.landed = true;
			if (c.groundX == null) {
				c.groundX = rand(FEED_X[0] + 20, FEED_X[1] - 20);
				bringMate(c, api);
			}
			if (chance(0.25) && goBranch(c, api)) return;
			goGround(c, api, c.groundX);
			return;
		}

		if (kind === 'branch') {
			if (!c.sat) {
				c.sat = true;
				if (Y.season() === 'spring' || Y.season() === 'summer') coo(c, api);
				idle(c, api);
				return;
			}
			c.sat = false;
			c.visits--;
			if (c.visits > 0) { goGround(c, api, rand(FEED_X[0], FEED_X[1])); return; }
			takeOff(c, api);
			return;
		}

		if (kind === 'rim') {
			c.visits--;
			if (c.visits > 0 && chance(0.6)) { goGround(c, api, rand(FEED_X[0], FEED_X[0] + 60)); return; }
			if (chance(0.5) && goBranch(c, api)) return;
			takeOff(c, api);
			return;
		}

		// on the ground
		c.visits--;
		if (c.visits <= 0) { takeOff(c, api); return; }
		var r = Math.random();
		if (r < 0.2 && goBath(c, api)) return;
		if (r < 0.35 && goBranch(c, api)) return;
		forage(c, api, c.x);
	}

	// where a party hat (hats.js) sits, for the New Year's party (events/party.js)
	var BRIM = {
		front: [18, 15], blink: [18, 15], puff: [18, 18], perch: [28, 16], walk_a: [31, 18], walk_b: [26, 16], coo: [27, 18],
		up: [28, 28], down: [28, 6], glide: [28, 28], burst: [28, 25], tuck: [28, 28]
	};

	WIB.addSpecies({
		code: 'modo',
		name: 'Mourning Dove',
		url: 'https://www.inaturalist.org/taxa/3454-Zenaida-macroura',
		sheet: 'modo.png',
		sexes: ['m', 'f'],
		w: 44, h: 38, // wide frames for the long tail
		frames: ['front', 'blink', 'puff', 'perch', 'walk_a', 'walk_b', 'peck', 'drink', 'coo',
			'up', 'down', 'glide', 'burst',
			'tuck',
			'preen', 'preen_b', 'preen_tail'],
		// standing frames are anchored between the feet; peck and drink tip forward over planted feet
		anchor: {
			front: [22, 38], blink: [22, 38], puff: [22, 38],
			perch: [25, 37], walk_a: [25, 37], walk_b: [25, 37], coo: [25, 37],
			peck: [21, 37], drink: [21, 37],
			up: [22, 37], down: [22, 15], glide: [22, 37], burst: [23, 36],
			tuck: [22, 37],
			preen: [25, 37], preen_b: [25, 37], preen_tail: [25, 37]
		},
		brim: BRIM,
		kit: 'flier',
		flight: {
			frames: ['up', 'down'],
			// steady wingbeats, with a short fold now and then
			tucked: 'tuck',
			undulate: { period: 1, flap: 0.8, amp: 1 },
			glide: 'glide',
			speed: 120,
			landFrame: function () { return 'perch'; }
		},
		// year-round, dawn to dusk, often a pair, up to 3
		when: { times: ['dawn', 'day', 'dusk'], weight: 1, max: 3 },
		init: function (c) {
			c.frame = 'up';
			c.landed = false;
			c.groundX = null;
			c.visits = Math.floor(rand(2, 5));
		},
		onFlush: function (c, api) { c.push(api.pose('burst', 0.12)); },
		decide: decide,
		still: function (api, make) {
			var a = make();
			a.x = Y.OX + 70; a.y = Y.GROUND; a.frame = Y.isWinter() ? 'puff' : 'front'; a.face = 1;
			return [a];
		}
	});
})();
