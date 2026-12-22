/*
 * WI Birds critter: Common Eastern Firefly (Photinus pyralis).
 *
 * Summer nights. A few drift by close up: every few seconds one dips and
 * swings up in a J, lighting up as it rises. Now and then one rests in the
 * grass and glows. The rest are sparks, blinking over the lawn farther off.
 */
(function () {
	'use strict';

	var WIB = window.WIBirds;
	if (!WIB || !WIB.addSpecies) return;
	var Y = WIB.yard, W = Y.W;
	var rand = Y.rand, chance = Y.chance;

	var GLOW = ['glow_1', 'glow_2', 'glow_3', 'glow_3', 'glow_2', 'glow_1'];

	function dark(t) { return Math.floor(t / 0.05) % 2 ? 'dark_b' : 'dark'; }

	function drift(x, y) {
		var sx, sy, dur, w;
		return {
			start: function (c) {
				sx = c.x;
				sy = c.y;
				if (Math.abs(x - sx) > 2) c.face = x > sx ? 1 : -1;
				dur = Math.max(1, Math.sqrt((x - sx) * (x - sx) + (y - sy) * (y - sy)) / 13);
				w = rand(0, 6);
			},
			run: function (c, t) {
				var p = Math.min(1, t / dur), ends = Math.max(0, Math.min(1, t, dur - t));
				c.x = sx + (x - sx) * p;
				c.y = sy + (y - sy) * p + Math.sin(t * 1.9 + w) * 2 * ends;
				c.frame = dark(t);
				return p >= 1;
			}
		};
	}

	// The J: a short dip, then up and forward with the lamp on.
	function flash() {
		var sx, sy, DUR = 0.95;
		return {
			start: function (c) { sx = c.x; sy = c.y; },
			run: function (c, t) {
				var p = Math.min(1, t / DUR);
				c.x = sx + c.face * 9 * Math.sin(p * Math.PI / 2);
				c.y = sy + (p < 0.3 ? 4 * Math.sin(p / 0.3 * Math.PI / 2) : 4 - 13 * Math.pow((p - 0.3) / 0.7, 1.4));
				c.frame = GLOW[Math.min(GLOW.length - 1, Math.floor(p * GLOW.length))];
				return p >= 1;
			}
		};
	}

	function decide(c, api) {
		if (--c.visits < 0) { api.leave(c); return; }
		var left = c.scene * W;
		if (chance(0.12)) {
			c.push(drift(c.x + c.face * 12, Y.GROUND + 2));
			for (var i = 0; i < 3; i++) c.push(api.pose('rest', rand(1.2, 2.5)), api.pose('rest_glow', 0.5));
			c.push(api.pose('rest', 0.8), api.call(function (b) { b.y -= 4; }));
			return;
		}
		var x = Math.max(left + 20, Math.min(left + W - 24, c.x + (chance(0.75) ? c.face : -c.face) * rand(15, 45)));
		c.push(drift(x, rand(78, 122)), flash());
	}

	WIB.addSpecies({
		code: 'firefly',
		bird: false,
		name: 'Common Eastern Firefly',
		url: 'https://www.inaturalist.org/taxa/129350-Photinus-pyralis',
		sheet: 'firefly.png',
		closeup: 'firefly-closeup.png',
		w: 19, h: 17,
		frames: ['dark', 'dark_b', 'glow_1', 'glow_2', 'glow_3', 'rest', 'rest_glow'],
		thumb: 'rest',
		anchor: {
			dark: [10, 8], dark_b: [10, 8], glow_1: [10, 8], glow_2: [10, 8], glow_3: [10, 8],
			rest: [10, 12], rest_glow: [10, 12]
		},
		kit: 'flier',
		layer: 1,
		fearless: true,
		when: { seasons: ['summer'], times: ['night'], weight: 1.5, max: 3 },
		init: function (c) {
			var right = chance(0.5);
			c.scene = Y.view.scene;
			c.x = c.scene * W + (right ? W + 10 : c.scene ? 14 : -10);
			c.y = rand(80, 118);
			c.face = right ? -1 : 1;
			c.frame = 'dark';
			c.visits = Math.floor(rand(8, 16));
		},
		leave: function (c, api) {
			var left = c.scene * W;
			c.push(drift(c.x < left + W / 2 ? left - 12 : left + W + 12, rand(60, 110)), api.call(api.gone));
		},
		decide: decide,
		still: function (api, make) {
			return [[Y.OX - 20, 104], [Y.OX + 150, 96], [W + 210, 100]].map(function (p) {
				var a = make();
				a.x = p[0]; a.y = p[1]; a.frame = 'glow_3'; a.face = 1;
				return a;
			});
		}
	});

	// ------------------------------------------------- sparks farther off

	var art = WIB.art ? WIB.art('firefly-far.png') : null;
	var SPARK = [0, 1, 2, 2, 1, 0], STEP = 0.11;
	var sparks = [];
	for (var i = 0; i < 26; i++) sparks.push(anew({}, true));

	function anew(s, first) {
		s.x = rand(10, Y.WW - 10);
		s.y = rand(72, 124);
		s.t = first ? rand(-6, 0.6) : -rand(1.5, 6); // dark until 0
		return s;
	}
	function out() { return Y.season() === 'summer' && Y.isNight(); }

	WIB.addAmbience({
		update: function (dt) {
			if (!out()) return;
			sparks.forEach(function (s) {
				s.t += dt;
				if (s.t > 0) s.y -= 9 * dt;
				if (s.t > SPARK.length * STEP) anew(s);
			});
		},
		under: function (ctx) {
			if (!art || !art.naturalWidth || !out()) return;
			sparks.forEach(function (s) {
				if (s.t < 0) return;
				ctx.drawImage(art, SPARK[Math.min(SPARK.length - 1, Math.floor(s.t / STEP))] * 9, 0, 9, 9, Math.round(s.x) - 4, Math.round(s.y) - 4, 9, 9);
			});
		}
	});
})();
