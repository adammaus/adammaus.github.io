/*
 * WI Birds critter: Common Green Darner (Anax junius), male and female.
 *
 * Summer days only. A big green dragonfly that zips low over the grass
 * hunting, stops dead to hover (the wings a shimmering blur), darts off
 * again with a quick banked turn, and checks out the bird bath. It rests
 * the way darners do: hanging head-up on the oak trunk, or perched on a
 * twig tip. Not a bird, so no banding code, and hawks don't scare it.
 */
(function () {
	'use strict';

	var WIB = window.WIBirds;
	if (!WIB || !WIB.addSpecies) return;
	var Y = WIB.yard;
	var rand = Y.rand, chance = Y.chance, pick = Y.pick;

	var LOW = [Y.GROUND - 26, Y.GROUND - 6]; // hunting height over the lawn
	// upward twig tips on the low branch, where the leg row can grip
	var TWIGS = [[Y.OX + 160, 26 + Y.branchTop(164) - Y.BRANCH_Y], [Y.OX + 222, 31 + Y.branchTop(214) - Y.BRANCH_Y]];

	// Hover in place: hover_a and hover_b swap every 45 ms, with a tiny drift.
	function hover(secs) {
		var x0, y0;
		return {
			start: function (c) { x0 = c.x; y0 = c.y; },
			run: function (c, t) {
				c.frame = Math.floor(t / 0.045) % 2 ? 'hover_b' : 'hover_a';
				c.x = x0 + Math.round(Math.sin(t * 3.1) * 0.6);
				c.y = y0 + Math.round(Math.sin(t * 4.7) * 1);
				return t >= secs;
			}
		};
	}

	// A fast straight dart, banking (turn frame) when it changes direction.
	// tx null keeps its x; dx moves relative to where it is then.
	function dart(x, y, then, dx) {
		var sx, sy, tx, ty, dur, bank;
		return {
			start: function (c) {
				sx = c.x;
				sy = c.y;
				tx = x == null ? sx + (dx || 0) : x;
				ty = y;
				var dir = tx === sx ? c.face : tx > sx ? 1 : -1;
				bank = dir !== c.face || ty < sy - 15 ? 0.08 : 0;
				c.face = dir;
				dur = bank + Math.max(0.15, Math.sqrt((tx - sx) * (tx - sx) + (ty - sy) * (ty - sy)) / 190);
			},
			run: function (c, t) {
				if (t < bank) { c.frame = 'turn'; return false; }
				var p = Math.min(1, (t - bank) / (dur - bank));
				var e = 1 - Math.pow(1 - p, 2); // quick off the mark, brakes at the end
				c.x = sx + (tx - sx) * e;
				c.y = sy + (ty - sy) * e;
				c.frame = p > 0.85 ? (Math.floor(t / 0.045) % 2 ? 'hover_b' : 'hover_a') : 'dart';
				if (p >= 1) c.frame = then || 'hover_a';
				return p >= 1;
			}
		};
	}

	function patrol(c, api) {
		var n = Math.floor(rand(3, 7));
		for (var i = 0; i < n; i++) {
			c.push(dart(rand(70, Y.W - 30), rand(LOW[0], LOW[1])), hover(rand(0.2, 1.1)));
		}
	}

	function visitBath(c) {
		var n = Math.floor(rand(2, 4));
		for (var i = 0; i < n; i++) {
			c.push(dart(Y.BATH_X + rand(-12, 12), Y.BATH_RIM - rand(6, 16)), hover(rand(0.6, 1.8)));
		}
		// a quick touch at the water, then back up
		if (chance(0.5)) c.push(dart(Y.BATH_X + rand(-6, 6), Y.BATH_RIM - 3), hover(0.15), dart(null, Y.BATH_RIM - 14));
	}

	function rest(c, api) {
		if (chance(0.65)) {
			// head-up on the oak trunk, wings flat
			var x = Y.TRUNK_X + rand(-5, 5), y = rand(60, 108);
			c.push(dart(x, y + 6), hover(0.3), dart(x, y, 'hang'), api.faceTo(1), api.pose('hang', rand(4, 10)));
		} else {
			var tw = pick(TWIGS);
			c.push(dart(tw[0], tw[1] - 8), hover(0.4), dart(tw[0], tw[1], 'perch'), api.pose('perch', rand(3, 8)));
		}
		c.push(dart(null, LOW[0], null, rand(-20, 20)), hover(0.3));
	}

	function decide(c, api) {
		c.visits--;
		if (c.visits < 0) {
			c.leaving = true;
			var right = chance(0.5);
			c.push(dart(right ? Y.W + 20 : -20, rand(LOW[0] - 30, LOW[1])), api.call(api.gone));
			return;
		}
		var r = Math.random();
		if (r < 0.5) patrol(c, api);
		else if (r < 0.75) visitBath(c);
		else rest(c, api);
	}

	WIB.addSpecies({
		code: 'cogd',
		name: 'Common Green Darner',
		url: 'https://www.inaturalist.org/taxa/48662-Anax-junius',
		sheet: 'cogd.png',
		bird: false,
		fearless: true, // hawks are no threat to it, and it doesn't care about jays
		w: 16, h: 14,
		sexes: ['m', 'f'], // row 2 is the female: reddish-brown abdomen
		frames: ['hover_a', 'hover_b', 'dart', 'turn', 'perch', 'perch_top', 'hang'],
		// the leg row under the thorax; the thorax for perch_top and hang
		anchor: {
			hover_a: [10, 12], hover_b: [10, 12], dart: [10, 12], turn: [9, 11],
			perch: [10, 12], perch_top: [10, 7], hang: [8, 5]
		},
		kit: 'flier',
		flight: { frames: ['dart'], speed: 190, landFrame: function () { return 'hover_a'; } },
		when: { seasons: ['summer'], times: ['day'], weight: 0.8, max: 2 },
		init: function (c) {
			c.frame = 'dart';
			c.x = chance(0.5) ? -20 : Y.W + 20; // comes in low from the side, not from the sky
			c.y = rand(LOW[0] - 20, LOW[1]);
			c.visits = Math.floor(rand(3, 7));
		},
		decide: decide,
		still: function (api, make) {
			var a = make();
			a.x = Y.TRUNK_X; a.y = 88; a.frame = 'hang'; a.face = 1;
			return [a];
		}
	});
})();
