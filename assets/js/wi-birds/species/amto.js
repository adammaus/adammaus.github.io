/*
 * WI Birds critter: American Toad.
 *
 * Spring to fall, at dusk and after dark. Shuffles up out of the soil, sits
 * very still, makes a few short hops, and flicks its tongue at bugs. On
 * spring evenings it trills, throat puffed out, for many seconds at a time.
 * Digs itself back in when it's done.
 */
(function () {
	'use strict';

	var WIB = window.WIBirds;
	if (!WIB || !WIB.addSpecies) return;
	var Y = WIB.yard, W = Y.W;
	var rand = Y.rand, chance = Y.chance, pick = Y.pick;

	var LAWN = Y.GROUND + 5; // a little nearer than the birds
	var RANGE = [[Y.BATH_X + 30, Y.OX + 225], [W + 188, W + 236]];

	function hop(dx) {
		var sx;
		return {
			start: function (c) { sx = c.x; c.face = dx > 0 ? 1 : -1; },
			run: function (c, t) {
				if (t < 0.16) { c.frame = 'hop_crouch'; return false; }
				if (t < 0.42) {
					var p = (t - 0.16) / 0.26;
					c.frame = 'hop_air';
					c.x = sx + dx * p;
					c.hopY = -Math.sin(Math.PI * p) * 6;
					return false;
				}
				c.hopY = 0;
				c.x = sx + dx;
				c.frame = 'land';
				return t >= 0.55;
			}
		};
	}

	function digging(c, api, n) {
		for (var i = 0; i < n; i++) c.push(api.pose('dig', 0.22), api.pose('dig_b', 0.22));
	}

	function sit(c, api) {
		var n = Math.floor(rand(3, 8));
		for (var i = 0; i < n; i++) c.push(api.pose('sit', rand(0.5, 0.9)), api.pose('breathe', 0.35));
		c.push(api.pose('sit', 0.4), api.pose('blink', 0.18), api.pose('sit', rand(0.4, 1.4)));
	}

	// the tongue frame's tip is 15 px out and 10 up
	function snap(c, api) {
		c.push(api.call(function (b) { b.bug = { x: b.x + b.face * 15, y: b.y - 11 }; }), api.pose('sit', rand(0.6, 1.4)),
			api.pose('tongue_a', 0.06), api.pose('tongue_b', 0.08), api.call(function (b) { b.bug = null; }),
			api.pose('tongue_a', 0.06), api.pose('blink', 0.3), api.pose('sit', 0.6));
	}

	function trill(c, api) {
		var front = chance(0.35);
		c.push(api.pose(front ? 'front' : 'sit', 0.5));
		if (!front) c.push(api.pose('trill_a', 0.25));
		c.push(api.pose(front ? 'front_trill' : 'trill', rand(6, 10)));
		c.push(api.pose(front ? 'front' : 'trill_a', 0.25), api.pose('sit', rand(1.5, 3)));
	}

	function decide(c, api) {
		if (!c.up) {
			c.up = true;
			digging(c, api, 4);
			c.push(api.pose('sit', 1));
			return;
		}
		if (--c.visits < 0) { api.leave(c); return; }
		var r = Math.random(), range = RANGE[c.scene];
		sit(c, api);
		if (r < 0.45) {
			var dir = c.x < range[0] + 20 ? 1 : c.x > range[1] - 20 ? -1 : pick([-1, 1]);
			var hops = Math.floor(rand(1, 4)), x = c.x;
			for (var i = 0; i < hops; i++) {
				var dx = dir * rand(8, 13);
				if (x + dx < range[0] || x + dx > range[1]) break;
				x += dx;
				c.push(hop(dx), api.pose('sit', rand(0.2, 0.9)));
			}
		} else if (r < 0.75) snap(c, api);
		else if (Y.season() === 'spring') trill(c, api);
		else c.push(api.pose('front', rand(1.5, 3)));
	}

	WIB.addSpecies({
		code: 'amto',
		bird: false,
		name: 'American Toad',
		url: 'https://www.inaturalist.org/taxa/64968-Anaxyrus-americanus',
		sheet: 'amto.png',
		w: 26, h: 17,
		frames: ['sit', 'blink', 'breathe', 'hop_crouch', 'hop_air', 'land', 'tongue_a', 'tongue_b', 'trill_a', 'trill',
			'dig', 'dig_b', 'front', 'front_trill'],
		thumb: 'sit',
		anchor: {
			sit: [10, 17], blink: [10, 17], breathe: [10, 17], hop_crouch: [10, 17], hop_air: [10, 17], land: [10, 17],
			tongue_a: [10, 17], tongue_b: [10, 17], trill_a: [10, 17], trill: [10, 17], dig: [10, 17], dig_b: [10, 17],
			front: [13, 17], front_trill: [13, 17]
		},
		kit: 'walker',
		when: { seasons: ['spring', 'summer', 'fall'], times: ['dusk', 'night'], weight: 1, max: 2 },
		init: function (c) {
			c.scene = Y.view.scene;
			c.x = rand(RANGE[c.scene][0], RANGE[c.scene][1]);
			c.y = LAWN;
			c.frame = 'dig_b';
			c.visits = Math.floor(rand(5, 10));
		},
		leave: function (c, api) {
			digging(c, api, 6);
			c.push(api.call(api.gone));
		},
		flee: function (c, api) {
			c.hopY = 0;
			for (var i = 0; i < 3; i++) c.push(hop(c.face * 13));
			digging(c, api, 3);
			c.push(api.call(api.gone));
		},
		decide: decide,
		still: function (api, make) {
			var a = make();
			a.x = Y.OX + 60; a.y = LAWN; a.frame = 'sit'; a.face = 1;
			return [a];
		}
	});
})();
