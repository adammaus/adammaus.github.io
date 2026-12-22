/*
 * WI Birds critter: Rusty-patched Bumble Bee (Bombus affinis).
 *
 * Summer, from dawn to dusk, in the garden. Bumbles from flower to flower on
 * a wobbly line, noses into each one, and carries off a load of orange
 * pollen after a few. Federally endangered, and still found around Madison.
 */
(function () {
	'use strict';

	var WIB = window.WIBirds;
	if (!WIB || !WIB.addSpecies) return;
	var Y = WIB.yard, SPOTS = Y.SPOTS;
	var rand = Y.rand, chance = Y.chance, pick = Y.pick;

	// the new plants' flower heads, and the coneflowers and milkweeds
	var FLOWERS = Y.BLOOMS.concat(Object.keys(SPOTS).filter(function (k) { return /^nectar/.test(k); }).map(function (k) { return SPOTS[k]; }));
	var HEAD = 5; // px from the body to the head

	function buzz(c, t) {
		c.frame = (c.pollen ? 'fly_pollen_' : 'fly_') + (Math.floor(t / 0.04) % 2 ? 'b' : 'a');
	}

	// To a point, weaving up and down and side to side.
	function bumble(x, y) {
		var sx, sy, dur, w;
		return {
			start: function (c) {
				sx = c.x;
				sy = c.y;
				if (Math.abs(x - sx) > 1) c.face = x > sx ? 1 : -1;
				dur = Math.max(0.35, Math.sqrt((x - sx) * (x - sx) + (y - sy) * (y - sy)) / 38);
				w = rand(0, 6);
			},
			run: function (c, t) {
				var p = Math.min(1, t / dur), e = p * p * (3 - 2 * p), ends = Math.max(0, Math.min(1, t * 2, (dur - t) * 2));
				c.x = sx + (x - sx) * e + Math.sin(t * 3.1 + w) * 4 * ends;
				c.y = sy + (y - sy) * e + (Math.sin(t * 4.3 + w) * 3 + Math.sin(t * 9) * 0.8) * ends;
				buzz(c, t);
				return p >= 1;
			}
		};
	}

	function decide(c, api) {
		if (--c.visits < 0) { api.leave(c); return; }
		// something near by, that no other bee is on
		var others = api.critters().filter(function (o) { return o !== c && o.def === c.def; });
		var free = FLOWERS.filter(function (f) {
			return f !== c.flower && !others.some(function (o) { return o.flower && Math.abs(o.flower.x - f.x) < 8; });
		}).sort(function (a, b) { return Math.abs(a.x - c.x) - Math.abs(b.x - c.x); });
		var f = c.flower = pick(free.slice(0, c.flower ? 6 : free.length));
		var dir = f.x > c.x ? 1 : -1;
		c.push(bumble(f.x - dir * (HEAD + 3), f.y - 3), api.faceTo(dir), api.call(function (b) { b.x = f.x; b.y = f.y; }));
		var n = Math.floor(rand(3, 8));
		for (var i = 0; i < n; i++) c.push(api.pose('nectar_a', rand(0.2, 0.6)), api.pose('nectar_b', rand(0.15, 0.4)));
		c.push(api.call(function (b) {
			b.x = f.x - dir * HEAD;
			b.y = f.y - 2;
			b.fed++;
			b.pollen = b.fed >= 3;
		}));
		if (chance(0.15)) c.push(bumble(f.x - dir * 14, f.y - 16)); // up for a look around
	}

	WIB.addSpecies({
		code: 'rpbb',
		bird: false,
		name: 'Rusty-patched Bumble Bee',
		note: 'federally endangered',
		url: 'https://www.inaturalist.org/taxa/121519-Bombus-affinis',
		sheet: 'rpbb.png',
		closeup: 'rpbb-closeup.png',
		w: 13, h: 12,
		frames: ['fly_a', 'fly_b', 'fly_pollen_a', 'fly_pollen_b', 'rest', 'nectar_a', 'nectar_b'],
		thumb: 'rest',
		// the body in flight; the head when it's in a flower
		anchor: {
			fly_a: [6, 8], fly_b: [6, 8], fly_pollen_a: [6, 8], fly_pollen_b: [6, 8], rest: [6, 12],
			nectar_a: [11, 10], nectar_b: [11, 11]
		},
		kit: 'flier',
		scene: 1,
		layer: 1, // in front of the birds
		fearless: true,
		when: { seasons: ['summer'], times: ['dawn', 'day', 'dusk'], weight: 1, max: 3 },
		init: function (c) {
			c.x = Y.WW + 10;
			c.y = rand(40, 90);
			c.fed = 0;
			c.flower = null;
			c.visits = Math.floor(rand(8, 16));
		},
		leave: function (c, api) {
			c.flower = null;
			c.push(bumble(Y.WW + 12, rand(20, 70)), api.call(api.gone));
		},
		decide: decide,
		still: function (api, make) {
			var a = make(), f = Y.BLOOMS[6];
			a.x = f.x; a.y = f.y; a.frame = 'nectar_a'; a.face = 1;
			return [a];
		}
	});
})();
