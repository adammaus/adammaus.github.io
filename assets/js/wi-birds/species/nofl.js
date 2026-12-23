/*
 * WI Birds species: Northern Flicker (NOFL), male (black whisker) or female.
 *
 * Spring through fall. A woodpecker that feeds on the ground: it hops
 * about the lawn and digs for ants, bill in the dirt, then up comes the
 * tongue. When it takes off its wings flash yellow. Now and then it clings
 * to the oak for a look around. Bounding flight.
 */
(function () {
	'use strict';

	var WIB = window.WIBirds;
	if (!WIB || !WIB.addSpecies) return;
	var Y = WIB.yard;
	var rand = Y.rand, chance = Y.chance;

	// open lawn: left of the feeder pole and toward the oak, or by the garden path
	var LAWN = [[[70, 150], [212, 290]], [Y.FEED[1]]];
	var HOP = { crouch: 'perch', air: 'perch', stand: 'perch' };

	function scene() { return Y.sceneOf(Y.camera() + Y.W / 2); }

	// Dirt flies, and a few ants run for it.
	function dirt(api) {
		return api.call(function (c) {
			var x = c.x + c.face * 11;
			for (var i = 0; i < 2; i++) {
				api.particle({
					x: x, y: Y.GROUND - 1, vx: rand(-14, 14), vy: rand(-22, -8),
					color: chance(0.5) ? '#6b4e34' : '#4c3726', floor: Y.GROUND - 1, life: rand(0.4, 0.8)
				});
			}
			if (chance(0.5)) {
				api.particle({ x: x, y: Y.GROUND - 1, vx: pickSide() * rand(4, 9), vy: 0, color: '#1a1410', floor: Y.GROUND - 1, life: rand(1, 2) });
			}
		});
	}
	function pickSide() { return chance(0.5) ? 1 : -1; }

	function dig(c, api) {
		var n = Math.floor(rand(4, 9));
		for (var i = 0; i < n; i++) {
			c.push(api.pose('dig', rand(0.16, 0.3)), dirt(api), api.pose('dig_b', rand(0.2, 0.4)));
		}
		c.push(api.pose('perch', rand(0.4, 1)));
		if (chance(0.5)) c.push(api.pose('perch_blink', 0.12), api.pose('perch', rand(0.3, 0.8)));
	}

	function forage(c, api) {
		var stretch = c.lawn, x = c.x;
		var n = Math.floor(rand(1, 5));
		var dir = x < stretch[0] + 12 ? 1 : x > stretch[1] - 12 ? -1 : pickSide();
		for (var i = 0; i < n && x + dir * 7 > stretch[0] && x + dir * 7 < stretch[1]; i++) {
			c.push(api.hop(dir * 7, HOP));
			x += dir * 7;
		}
		if (chance(0.25)) c.push(api.pose('front', rand(0.8, 1.6)), api.pose('blink', 0.12), api.pose('front', rand(0.4, 1)));
		dig(c, api);
	}

	// Wings up, all that yellow showing, and away.
	function flash(c, api) {
		c.push(api.pose('perch', 0.2), api.pose('up', 0.2), api.pose('down', 0.09), api.pose('up', 0.12));
	}

	function onTrunk(c, api) {
		c.push(api.pose('cling', rand(0.6, 1.2)), api.climb(-Math.round(rand(8, 24)), ['cling', 'hitch'], 3),
			api.pose('cling', rand(0.5, 1)), api.pose('look', rand(0.8, 1.6)), api.pose('cling', rand(0.4, 1)));
		if (chance(0.5)) c.push(api.pose('look', rand(0.5, 1)), api.pose('cling', rand(0.3, 0.8)));
	}

	function toLawn(c, api) {
		var stretches = LAWN[scene()], s = stretches[Math.floor(rand(0, stretches.length))];
		c.lawn = s;
		c.push(api.fly(null, rand(s[0], s[1]), Y.GROUND), api.pose('perch', rand(0.5, 1)));
	}

	function decide(c, api) {
		if (c.spot) {
			// clinging to the oak
			if (!c.looked) { c.looked = true; onTrunk(c, api); return; }
			if (c.visits > 0 && !c.lawn) { toLawn(c, api); return; }
			api.leave(c);
			return;
		}
		if (!c.lawn) {
			if (chance(0.25) && !api.isTaken('trunk')) c.push(api.fly('trunk'));
			else toLawn(c, api);
			return;
		}
		if (c.visits-- > 0) { forage(c, api); return; }
		var toTrunk = !c.looked && chance(0.35) && !api.isTaken('trunk') && Y.sceneOf(c.x) === 0;
		if (toTrunk) api.claim(c, 'trunk'); // before someone else heads there
		flash(c, api);
		c.push(toTrunk ? api.fly('trunk') : api.call(function (b) { api.leave(b); }));
	}

	WIB.addSpecies({
		code: 'nofl',
		name: 'Northern Flicker',
		url: 'https://www.inaturalist.org/taxa/18236-Colaptes-auratus',
		sheet: 'nofl.png',
		w: 38, h: 32,
		thumb: 'perch',
		sexes: ['m', 'f'],
		frames: ['front', 'blink', 'perch', 'perch_blink', 'dig', 'dig_b', 'cling', 'look', 'hitch', 'up', 'down', 'glide', 'tuck'],
		// the feet; clinging frames are anchored where they grip the bark
		anchor: {
			front: [19, 32], blink: [19, 32], perch: [18, 32], perch_blink: [18, 32], dig: [19, 32], dig_b: [19, 32],
			cling: [24, 15], look: [24, 15], hitch: [24, 15],
			up: [18, 27], down: [18, 15], glide: [18, 27], tuck: [18, 27]
		},
		kit: 'climber',
		flight: {
			frames: ['up', 'up', 'down'], // wings up longer: that's where the yellow is
			tucked: 'tuck',
			undulate: { period: 0.75, flap: 0.5, amp: 5 },
			glide: 'glide',
			flareToGround: true,
			speed: 105,
			landFrame: function (kind) { return kind === 'trunk' ? 'cling' : 'perch'; }
		},
		when: { seasons: ['spring', 'summer', 'fall'], times: ['dawn', 'day', 'dusk'], weight: 0.5, max: 3 },
		init: function (c) {
			c.frame = 'up';
			c.visits = Math.floor(rand(4, 8));
		},
		decide: decide,
		still: function (api, make) {
			var a = make();
			a.x = Y.W + 246; a.y = Y.GROUND; a.frame = 'dig'; a.face = 1;
			return [a];
		}
	});
})();
