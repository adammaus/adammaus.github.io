/*
 * WI Birds critter: American Bullfrog.
 *
 * Spring to fall, day and night, in the garden's pond; it spends the winter
 * under the ice. Surfaces, swims over, and hops up on the big lily pad (or
 * the bank, if that's taken). Sits, blinks, calls with its yellow throat
 * puffed out, most of all at dusk and after dark, and snaps up a passing bug.
 * The heron (gbhe.js) would like a word with it.
 * Not a bird, so no banding code.
 */
(function () {
	'use strict';

	var WIB = window.WIBirds;
	if (!WIB || !WIB.addSpecies) return;
	var Y = WIB.yard;
	var SPOTS = Y.SPOTS, W = Y.W;
	var rand = Y.rand, chance = Y.chance;

	var WATER = { x0: W + 92, x1: W + 142, y0: 141, y1: 144 }; // open water to surface in

	function splash(api, n) {
		return api.call(function (c) {
			for (var i = 0; i < n; i++) {
				api.particle({
					x: c.x + rand(-9, 9), y: c.y - 1, vx: rand(-16, 16), vy: rand(-34, -12),
					color: chance(0.5) ? '#84b6d6' : '#cfe8f6', floor: c.y + 1, life: rand(0.3, 0.6)
				});
			}
		});
	}

	// Kick and glide to a point, eyes above the water.
	function swim(x, y) {
		var sx, sy, dur;
		return {
			start: function (c) {
				sx = c.x;
				sy = c.y;
				dur = Math.max(0.3, Math.abs(x - sx) / 13);
				if (Math.abs(x - sx) > 1) c.face = x > sx ? 1 : -1;
			},
			run: function (c, t) {
				var p = Math.min(1, t / dur), kick = (t % 1) < 0.45;
				// most of the way in the kick, a slow glide after it
				var e = Math.min(1, (Math.floor(t) + Math.min(1, (t % 1) / 0.45) * 0.75 + Math.max(0, (t % 1) - 0.45) / 0.55 * 0.25) / dur);
				c.x = sx + (x - sx) * e;
				c.y = sy + (y - sy) * e;
				c.frame = kick ? 'swim' : 'float';
				return p >= 1;
			}
		};
	}

	function leap(x, y) {
		var sx, sy;
		return {
			start: function (c) {
				sx = c.x;
				sy = c.y;
				if (x !== sx) c.face = x > sx ? 1 : -1;
			},
			run: function (c, t) {
				var p = Math.min(1, t / 0.38);
				c.x = sx + (x - sx) * p;
				c.y = sy + (y - sy) * p - Math.sin(Math.PI * p) * 13;
				c.frame = 'leap';
				if (p >= 1) c.y = y;
				return p >= 1;
			}
		};
	}

	function sink(c, api) {
		c.push(api.pose('float', rand(0.3, 0.8)), api.pose('float_low', rand(0.5, 1)), splash(api, 2), api.call(api.gone));
	}

	// off its seat and into the water with a plop
	function plop(c, api) {
		c.push(leap(c.x + 30, 142), api.call(function (b) {
			api.claim(b, null);
			b.seated = false;
		}), splash(api, 12), api.pose('float_low', 0.4));
	}

	// the heron struck: a flying leap into the cattails, and it stays down
	function dodge(c, api) {
		c.dodge = c.seated = false;
		c.lick = 0;
		c.bug = null;
		api.claim(c, null);
		c.push(leap(W + 52, 143), splash(api, 12), api.pose('float_low', rand(2.5, 4)));
		api.leave(c);
	}

	function sit(c, api) {
		c.push(api.pose('sit', rand(1.2, 3.5)), api.pose('blink', 0.16), api.pose('sit', rand(0.6, 2)));
		if (chance(0.3)) c.push(api.pose('front', rand(1, 2.5)));
	}

	// jug-o-rum, jug-o-rum
	function croak(c, api) {
		var n = Math.floor(rand(2, 5)), front = chance(0.25);
		for (var i = 0; i < n; i++) {
			if (front) c.push(api.pose('front', 0.35), api.pose('front_call', 0.55));
			else c.push(api.pose('sit', 0.2), api.pose('call_a', 0.12), api.pose('call_b', 0.5), api.pose('call_a', 0.12));
		}
		c.push(api.pose('sit', rand(0.6, 1.4)));
	}

	// A bug wanders past, once.
	function snap(c, api) {
		c.push(api.call(function (b) { b.bug = { x: b.x + b.face * 26, y: b.y - 18 }; }), api.pose('sit', rand(0.8, 1.6)), {
			run: function (b, t) {
				b.frame = 'tongue';
				b.lick = Math.sin(Math.PI * Math.min(1, t / 0.2));
				if (t > 0.1) b.bug = null;
				if (t < 0.2) return false;
				b.lick = 0;
				return true;
			}
		}, api.pose('blink', 0.25), api.pose('sit', 0.6));
	}

	function decide(c, api) {
		if (c.dodge) { dodge(c, api); return; }
		if (!c.seated) {
			if (c.sat) { // been up already: a swim, and that's it
				c.push(swim(rand(WATER.x0, WATER.x1), 142));
				api.leave(c);
				return;
			}
			c.sat = c.seated = true;
			c.push(api.pose('float_low', rand(0.8, 1.8)), api.pose('float', rand(0.8, 2)));
			var s = SPOTS[c.spot];
			if (!s) { c.seated = false; return; } // both seats taken: just floats and swims
			c.push(swim(s.x + 26, 142), api.pose('float', 0.5), leap(s.x, s.y), api.faceTo(1), api.pose('sit', 0.8));
			return;
		}
		if (--c.visits < 0) {
			plop(c, api);
			return;
		}
		var r = Math.random(), dark = Y.timeOfDay() === 'night' || Y.timeOfDay() === 'dusk';
		sit(c, api);
		if (r < (dark ? 0.6 : 0.3)) croak(c, api);
		else if (r < 0.75) snap(c, api);
	}

	WIB.addSpecies({
		code: 'bufr',
		bird: false,
		name: 'American Bullfrog',
		url: 'https://www.inaturalist.org/taxa/65979-Lithobates-catesbeianus',
		sheet: 'bufr.png',
		w: 28, h: 18,
		frames: ['sit', 'blink', 'call_a', 'call_b', 'tongue', 'front', 'front_call', 'leap', 'float', 'float_low', 'swim'],
		// under the feet; at the water line when it's in the pond
		anchor: {
			sit: [13, 18], blink: [13, 18], call_a: [13, 18], call_b: [13, 18], tongue: [13, 18],
			front: [14, 18], front_call: [14, 18], leap: [13, 18],
			float: [14, 16], float_low: [14, 16], swim: [14, 16]
		},
		kit: 'walker',
		scene: 1,
		when: { seasons: ['spring', 'summer', 'fall'], weight: 0.7, byTime: { dusk: 1.1, night: 1.1 }, max: 2 },
		init: function (c) {
			var api = WIB.api;
			c.x = rand(WATER.x0, WATER.x1);
			c.y = rand(WATER.y0, WATER.y1);
			c.face = -1;
			c.frame = 'float_low';
			c.lick = 0;
			c.visits = Math.floor(rand(4, 9));
			var seat = ['lilyPad', 'pondL'].filter(function (s) { return !api.isTaken(s); })[0];
			if (seat) api.claim(c, seat);
		},
		decide: decide,
		leave: function (c, api) {
			if (c.seated) plop(c, api);
			sink(c, api);
		},
		flee: function (c, api) {
			c.lick = 0;
			if (c.seated && c.frame !== 'swim' && c.frame.indexOf('float')) plop(c, api);
			c.push(api.pose('float_low', 0.2), splash(api, 3), api.call(api.gone));
		},
		drawExtra: function (ctx, c) {
			if (!c.lick) return;
			// the rest of the tongue, out to where the bug was
			var n = Math.round(12 * c.lick), x = Math.round(c.x) + c.face * 13;
			ctx.fillStyle = '#e8788a';
			for (var i = 0; i < n; i++) ctx.fillRect(x + c.face * i, Math.round(c.y) - 12 - Math.round(i / 2), 1, 1);
		},
		still: function (api, make) {
			var a = make();
			a.x = SPOTS.lilyPad.x; a.y = SPOTS.lilyPad.y; a.frame = 'sit'; a.face = 1;
			return [a];
		}
	});
})();
