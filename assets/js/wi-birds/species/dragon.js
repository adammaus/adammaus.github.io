/*
 * WI Birds critter: Common Green Darner (Anax junius), male and female.
 *
 * Big dragonflies on warm days from spring through fall, and in feeding
 * swarms at dusk. A darner patrols back and forth over the yard: quick
 * darts, a moment hovering in place with its wings a blur, a banked turn
 * at the end of each beat. Now and then it rests the way darners really
 * do, hanging head-up on the oak trunk with its wings flat, or perches on
 * a twig of the branch for a bit.
 */
(function () {
	'use strict';

	var WIB = window.WIBirds;
	if (!WIB || !WIB.addSpecies) return;
	var Y = WIB.yard;
	var SPOTS = Y.SPOTS;
	var rand = Y.rand, chance = Y.chance, pick = Y.pick;

	var PATROL_X = [20, Y.OX + 240];
	var PATROL_Y = [-Y.OY + 6, 70]; // above the lawn, up into the open sky
	var DART = { frames: ['dart'], speed: 170 };

	// Hold still in the air, wings shimmering, drifting a pixel now and then.
	function hover(secs) {
		var sx, sy;
		return {
			start: function (c) { sx = c.x; sy = c.y; },
			run: function (c, t) {
				c.frame = Math.floor(t / 0.04) % 2 ? 'hover_b' : 'hover_a';
				c.x = sx + Math.round(Math.sin(t * 3.1) * 0.8);
				c.y = sy + Math.round(Math.sin(t * 4.3 + 1) * 0.8);
				return t >= secs;
			}
		};
	}

	// Beat back and forth over the yard: dart, hover, bank, dart back.
	function patrol(c, api) {
		var x = c.x;
		var legs = Math.floor(rand(3, 7));
		for (var i = 0; i < legs; i++) {
			var nx = Math.max(PATROL_X[0], Math.min(PATROL_X[1], x + pick([-1, 1]) * rand(30, 110)));
			var ny = rand(PATROL_Y[0], PATROL_Y[1]);
			c.push(api.pose('turn', 0.08), api.fly(null, nx, ny, DART), hover(rand(0.3, 1.4)));
			if (chance(0.3)) c.push(api.fly(null, nx + rand(-12, 12), ny + rand(-8, 8), DART), hover(rand(0.2, 0.8)));
			x = nx;
		}
	}

	// Rest hanging head-up on the oak trunk, wings flat on the bark.
	function hang(c, api) {
		var x = Y.TRUNK_X + Math.round(rand(-5, 4));
		var y = Math.round(rand(10, 70));
		c.push(api.pose('turn', 0.08), api.fly(null, x, y, DART), api.pose('hang', rand(4, 10)));
	}

	function perch(c, api) {
		var spots = api.freeSpots(function (s) { return s.kind === 'branch' && !s.roof; });
		if (!spots.length) return false;
		c.push(api.pose('turn', 0.08), api.fly(pick(spots), 0, 0, DART), api.pose('perch', rand(3, 8)));
		return true;
	}

	function decide(c, api) {
		if (c.spot) api.claim(c, null); // up off the branch
		c.visits--;
		if (c.visits <= 0) { api.leave(c); return; }
		var r = Math.random();
		if (r < 0.2) hang(c, api);
		else if (r < 0.35 && perch(c, api)) return;
		else patrol(c, api);
	}

	WIB.addSpecies({
		code: 'dragon',
		name: 'Common Green Darner',
		url: 'https://www.inaturalist.org/taxa/67731-Anax-junius',
		sheet: 'dragon.png',
		w: 16, h: 14,
		bird: false,
		sexes: ['m', 'f'], // atlas rows: blue-tailed male, reddish-brown female
		frames: ['hover_a', 'hover_b', 'dart', 'turn', 'perch', 'perch_top', 'hang'],
		// leg row under the thorax for side views; thorax centre for the top view and hanging
		anchor: {
			hover_a: [10, 12], hover_b: [10, 12], dart: [10, 12], turn: [9, 11],
			perch: [10, 12], perch_top: [10, 7], hang: [8, 5]
		},
		kit: 'flier',
		flight: {
			frames: ['hover_a', 'hover_b'],
			speed: 150,
			landFrame: function (kind) { return kind === 'branch' ? 'perch' : 'hover_a'; }
		},
		layer: 2, // flies in front of the birds
		fearless: true, // the hawk isn't after dragonflies
		when: { seasons: ['spring', 'summer', 'fall'], times: ['day', 'dusk'], weight: 0.6, max: 2 },
		init: function (c) {
			c.frame = 'hover_a';
			c.visits = Math.floor(rand(3, 6));
		},
		decide: decide,
		still: function (api, make) {
			var a = make();
			api.setSex(a, 'm');
			a.x = Y.TRUNK_X - 2; a.y = 40; a.frame = 'hang'; a.face = 1;
			return [a];
		}
	});
})();
