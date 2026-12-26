/*
 * WI Birds species: American White Pelican (AWPE).
 *
 * Never lands here: they pass over on their way between the lakes, mostly in
 * spring. One to three big ones sail by behind the oak, hardly moving a wing,
 * or a whole line of them goes over far off, each one flapping just after the
 * one in front. The rows of the atlas are the bill: plain, and with the horn
 * that grown-ups have on it in spring.
 */
(function () {
	'use strict';

	var WIB = window.WIBirds;
	if (!WIB || !WIB.addSpecies) return;
	var Y = WIB.yard;
	var W = Y.W, WW = Y.WW;
	var rand = Y.rand, chance = Y.chance, pick = Y.pick;

	var SPEED = 44; // px a second
	var BEAT = ['up', 'mid', 'down', 'mid'], BEAT_TIME = 0.21;
	var FLAPS = 2 * 4 * BEAT_TIME, ROUND = 7; // two beats, and glide for the rest of the round
	var LAG = 0.4; // each one beats this much later than the one in front

	function wings(t) {
		t = (t % ROUND + ROUND) % ROUND;
		return t < FLAPS ? BEAT[Math.floor(t / BEAT_TIME) % 4] : 'glide';
	}

	// Task: across the yard and out at the other side, dipping a little in the
	// glides. Over the feeder it keeps its wings out of the way.
	function sail() {
		var sy;
		return {
			start: function (c) { sy = c.y; },
			run: function (c, t, dt) {
				c.x += c.face * SPEED * dt;
				c.y = sy + Math.sin((t + c.beat) * 2 * Math.PI / ROUND) * 2.5;
				c.frame = Math.abs(c.x - Y.FEEDER_X) < 60 ? 'glide' : wings(t + c.beat);
				return c.face > 0 ? c.x > WW + 45 : c.x < -45;
			}
		};
	}

	// up to two more, behind and a little to the side
	function bringMates(c, api) {
		var side = pick([-1, 1]);
		for (var i = 1, n = Math.floor(rand(0, 3)); i <= n; i++) {
			if (api.packed() || api.countOf(def) >= api.maxOf(def)) return;
			var m = api.spawn(def);
			m.settled = true;
			m.face = c.face;
			m.x = c.x - c.face * i * rand(64, 76);
			m.y = Math.max(-28, Math.min(0, c.y + side * i * rand(9, 13)));
			m.beat = c.beat - i * LAG;
		}
	}

	var def = {
		code: 'awpe',
		name: 'American White Pelican',
		url: 'https://www.inaturalist.org/taxa/4334-Pelecanus-erythrorhynchos',
		sheet: 'awpe.png',
		w: 80, h: 66,
		sexes: ['plain', 'horned'], // the bill, not sexes
		// the far-off ones, small in the corner of the cell, are only in the first row
		frames: ['up', 'mid', 'down', 'glide', 'far_up', 'far_mid', 'far_down', 'far_glide'],
		// the body
		anchor: {
			up: [42, 48], mid: [42, 42], down: [42, 20], glide: [42, 28],
			far_up: [12, 11], far_mid: [12, 11], far_down: [12, 6], far_glide: [12, 11]
		},
		thumb: 'glide',
		kit: 'flier',
		behindOak: true,
		fearless: true,
		when: { seasons: ['spring', 'summer'], times: ['dawn', 'day', 'dusk'], weight: 0.4, bySeason: { summer: 0.5 }, max: 3 },
		init: function (c) {
			var other = WIB.api.critters().filter(function (o) { return o !== c && o.def === c.def; })[0];
			c.face = other ? other.face : chance(0.5) ? 1 : -1; // all the same way
			c.x = Y.view.scene * W + (c.face > 0 ? -45 : W + 45);
			c.y = rand(-20, -6);
			c.beat = rand(0, ROUND);
			c.frame = 'glide';
			WIB.api.setSex(c, Y.season() === 'spring' ? 'horned' : 'plain');
		},
		decide: function (c, api) {
			if (!c.settled) bringMates(c, api);
			c.settled = true;
			c.push(sail(), api.call(api.gone));
		},
		leave: function (c, api) { c.push(sail(), api.call(api.gone)); }, // already on its way
		still: function (api, make) {
			var a = make();
			a.x = 92; a.y = -10; a.face = 1; a.frame = 'glide';
			return [a];
		}
	};
	WIB.addSpecies(def);

	WIB.addEvent({
		name: 'Pelicans in a line',
		critter: 'awpe',
		behindOak: true,
		when: { seasons: ['spring', 'summer'], times: ['dawn', 'day', 'dusk'] },
		every: [250, 600],
		start: function (api) {
			if (!api.species('awpe')) return { over: true };
			var dir = pick([-1, 1]), left = Y.view.scene * W, birds = [], slope = rand(-3, 3), y = rand(-6, 10) - slope * 3;
			// one long line, or a V with one arm much shorter than the other
			var n = Math.floor(rand(5, 10)), short = chance(0.5) ? Math.floor(rand(1, 3)) : 0;
			for (var i = 0; i < n; i++) {
				var other = i >= n - short, rank = other ? i - (n - short) + 1 : i;
				birds.push({ dx: -dir * (rank * 24 + rand(-2, 2)), dy: (other ? -7 : slope) * rank + rand(-1, 1), late: rank * LAG });
			}
			return { dir: dir, left: left, x: left + (dir > 0 ? -16 : W + 16), y: y, t: rand(0, ROUND), birds: birds, tail: (n - short) * 24 + 16 };
		},
		update: function (s, dt) {
			if (s.over) return true;
			s.t += dt;
			s.x += s.dir * 24 * dt;
			return s.dir > 0 ? s.x > s.left + W + s.tail : s.x < s.left - s.tail;
		},
		draw: function (ctx, s, api) {
			if (s.over) return;
			s.birds.forEach(function (b) {
				api.drawFrame(ctx, def, 'far_' + wings(s.t - b.late), s.x + b.dx, s.y + b.dy + Math.sin(s.t * 0.6 - b.late) * 1.5, s.dir, 0.9);
			});
		}
	});
})();
