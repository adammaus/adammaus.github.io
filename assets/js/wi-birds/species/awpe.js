/*
 * WI Birds species: American White Pelican (AWPE).
 *
 * Never comes near: a line of them passes over on the way between the lakes,
 * small and far off behind the oak, each one flapping just after the one in
 * front. The line is a single critter, the pelican in the lead, with the
 * others drawn along.
 */
(function () {
	'use strict';

	var WIB = window.WIBirds;
	if (!WIB || !WIB.addSpecies) return;
	var Y = WIB.yard;
	var W = Y.W, WW = Y.WW;
	var rand = Y.rand, chance = Y.chance;

	var SPEED = 24; // px a second
	var GAP = 24; // from one to the next
	var BEAT = ['far_up', 'far_mid', 'far_down', 'far_mid'], BEAT_TIME = 0.21;
	var FLAPS = 2 * 4 * BEAT_TIME, ROUND = 7; // two beats, and glide for the rest of the round
	var LAG = 0.4; // each one beats this much later than the one in front

	function wings(t) {
		t = (t % ROUND + ROUND) % ROUND;
		return t < FLAPS ? BEAT[Math.floor(t / BEAT_TIME) % 4] : 'far_glide';
	}

	function bob(t) { return Math.sin(t * 0.6) * 1.5; }

	// The ones behind the leader: one long line, or a V with one arm much
	// shorter than the other.
	function lineUp() {
		var n = Math.floor(rand(4, 9)), short = chance(0.5) ? Math.floor(rand(1, 3)) : 0, slope = rand(-2, 3), mates = [];
		for (var i = 1; i <= n; i++) {
			var other = i > n - short, rank = other ? i - (n - short) : i;
			mates.push({ back: rank * GAP + rand(-2, 2), dy: (other ? -7 : slope) * rank + rand(-1, 1), late: rank * LAG });
		}
		return mates;
	}

	// Task: straight on, until the last one is out of the yard too.
	function passOver() {
		return {
			run: function (c, t, dt) {
				c.clock += dt;
				c.x += c.face * SPEED * dt;
				c.y = c.level + bob(c.clock);
				c.frame = wings(c.clock);
				return c.face > 0 ? c.x > WW + c.tail : c.x < -c.tail;
			}
		};
	}

	function decide(c, api) { c.push(passOver(), api.call(api.gone)); }

	var def = {
		code: 'awpe',
		name: 'American White Pelican',
		url: 'https://www.inaturalist.org/taxa/4334-Pelecanus-erythrorhynchos',
		note: 'in a line, far off behind the oak',
		sheet: 'awpe.png',
		w: 80, h: 66,
		// close up for the list; the far-off ones are small, in the corner of the cell
		frames: ['near', 'far_up', 'far_mid', 'far_down', 'far_glide'],
		// the body
		anchor: { near: [42, 28], far_up: [12, 11], far_mid: [12, 11], far_down: [12, 6], far_glide: [12, 11] },
		thumb: 'near',
		kit: 'flier',
		behindOak: true,
		fearless: true,
		when: { seasons: ['spring', 'summer'], times: ['dawn', 'day', 'dusk'], weight: 0.4, bySeason: { summer: 0.5 }, max: 1 },
		init: function (c) {
			c.face = chance(0.5) ? 1 : -1;
			c.x = Y.view.scene * W + (c.face > 0 ? -16 : W + 16);
			c.mates = lineUp();
			c.tail = Math.max.apply(null, c.mates.map(function (m) { return m.back; })) + 16;
			// the whole line in the open sky, whichever way it slopes
			c.level = rand(-24, -8) - Math.min.apply(null, c.mates.map(function (m) { return Math.min(0, m.dy); }));
			c.y = c.level;
			c.clock = rand(0, ROUND);
			c.frame = wings(c.clock);
		},
		decide: decide,
		leave: decide, // already on its way
		drawUnder: function (ctx, c, box, api) {
			c.mates.forEach(function (m) {
				api.drawFrame(ctx, def, wings(c.clock - m.late), c.x - c.face * m.back, c.level + m.dy + bob(c.clock - m.late), c.face);
			});
		},
		still: function (api, make) {
			var a = make();
			a.x = a.face > 0 ? 200 : 60;
			return [a];
		}
	};
	WIB.addSpecies(def);
})();
