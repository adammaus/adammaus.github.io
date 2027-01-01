/*
 * WI Birds critter: Eastern Chipmunk.
 *
 * Spring to fall, by day; it sleeps through the winter. Lives in a burrow in
 * the lawn (one by the feeder, one at the foot of the oak in the garden
 * scene, from where it runs behind the pond to the food pile). Pops up, checks the
 * sky, darts out tail in the air, stuffs its cheeks with seed, and dives
 * back in to put it away. Anything scary sends it straight down the hole.
 * Not a bird, so no banding code.
 */
(function () {
	'use strict';

	var WIB = window.WIBirds;
	if (!WIB || !WIB.addSpecies) return;
	var Y = WIB.yard;
	var rand = Y.rand, chance = Y.chance;

	var LAWN = Y.GROUND + 6; // a little nearer than the birds, so the hole is in the grass
	var HOLES = [Y.FEEDER_X + 92, Y.W + 23];
	// its way to the food pile, up behind the pond: [x, y] corners
	var ROUND_POND = [[Y.W + 32, LAWN], [Y.W + 46, Y.GROUND], [Y.W + 180, Y.GROUND], [Y.W + 194, LAWN]];
	var SEED_X = [[Y.FEEDER_X - 24, Y.FEEDER_X + 58], [Y.W + 192, Y.W + 232]];
	var SEASONS = ['spring', 'summer', 'fall'];
	var RUN = ['run_a', 'run_b'];

	function hide(on) {
		return { run: function (c) { c.hidden = on; return true; } };
	}

	function lawnAt(x) {
		if (x < Y.W) return LAWN;
		for (var i = 1; i < ROUND_POND.length; i++) {
			var a = ROUND_POND[i - 1], b = ROUND_POND[i];
			if (x > a[0] && x < b[0]) return Math.round(Y.lerp(a[1], b[1], (x - a[0]) / (b[0] - a[0])));
		}
		return LAWN;
	}

	function run(api, dx, speed, frameTime) {
		var walk = api.walk(dx, speed, RUN, frameTime);
		return {
			start: walk.start,
			run: function (c, t) {
				var there = walk.run(c, t);
				c.y = lawnAt(c.x);
				return there;
			}
		};
	}

	// Run to x in quick darts, stopping dead in between.
	function dart(c, api, from, to, frame) {
		var x = from;
		while (Math.abs(to - x) > 1) {
			var left = to - x, step = Math.abs(left) > 45 ? (left > 0 ? 1 : -1) * rand(22, 42) : left;
			c.push(run(api, step, 85, 0.07));
			x += step;
			if (Math.abs(to - x) > 1) c.push(api.pose(frame || (chance(0.6) ? 'stand' : 'alert'), rand(0.12, 0.6)));
		}
	}

	// Head out, duck, further out, all clear?
	function emerge(c, api) {
		c.hidden = true;
		c.push(api.wait(rand(0.3, 1)), hide(false), api.pose('peek_a', rand(0.6, 1.3)));
		if (chance(0.5)) c.push(hide(true), api.wait(rand(0.4, 1)), hide(false), api.pose('peek_a', 0.4));
		c.push(api.pose('peek_b', rand(0.6, 1.4)));
	}

	function dive(c, api) {
		c.push(api.pose('dive', 0.22), hide(true));
	}

	function decide(c, api) {
		if (c.trips-- <= 0) { api.leave(c); return; }
		var range = SEED_X[c.home], x = rand(range[0], range[1]), hole = HOLES[c.home];
		emerge(c, api);
		dart(c, api, hole, x);
		// fill up, one seed at a time
		c.push(api.pose('stand', 0.2));
		var seeds = Math.floor(rand(6, 14));
		for (var i = 0; i < seeds; i++) c.push(api.pose('stuff_a', 0.1), api.pose('stuff_b', 0.12));
		if (chance(0.5)) {
			for (i = 0; i < 6; i++) c.push(api.pose('eat_a', 0.11), api.pose('eat_b', 0.11));
		}
		c.push(api.pose('cheeks', rand(0.8, 1.6)));
		if (chance(0.3)) c.push(api.pose('front', rand(0.6, 1.2)));
		// home with full cheeks, and a while below to unload
		dart(c, api, x, hole, 'cheeks');
		dive(c, api);
		c.push(api.wait(rand(3, 9)));
	}

	// where a party hat (hats.js) sits, for the New Year's party (events/party.js)
	var BRIM = {
		stand: [23, 9], cheeks: [20, 8], front: [13, 2], alert: [16, 3], run_a: [24, 9], run_b: [25, 10],
		blink: [23, 9]
	};

	WIB.addSpecies({
		code: 'chip',
		bird: false,
		name: 'Eastern Chipmunk',
		url: 'https://www.inaturalist.org/taxa/46217-Tamias-striatus',
		sheet: 'chip.png',
		w: 34, h: 24,
		frames: ['stand', 'blink', 'eat_a', 'eat_b', 'cheeks', 'front', 'alert', 'stuff_a', 'stuff_b', 'run_a', 'run_b',
			'peek_a', 'peek_b', 'dive', 'burrow'],
		anchor: {
			stand: [17, 24], blink: [17, 24], eat_a: [17, 24], eat_b: [17, 24], cheeks: [17, 24], front: [17, 24],
			alert: [17, 24], stuff_a: [17, 24], stuff_b: [17, 24], run_a: [17, 24], run_b: [17, 24],
			peek_a: [17, 24], peek_b: [17, 24], dive: [17, 24], burrow: [17, 24]
		},
		brim: BRIM,
		kit: 'walker',
		// one to a burrow
		when: { seasons: SEASONS, times: ['dawn', 'day', 'dusk'], weight: 0.9, max: 2 },
		init: function (c) {
			var other = WIB.api.critters().filter(function (o) { return o !== c && o.def === c.def && !o.gone; })[0];
			c.home = other ? 1 - other.home : Y.view.scene;
			c.x = HOLES[c.home];
			c.y = LAWN;
			c.face = c.home ? 1 : (chance(0.7) ? -1 : 1);
			c.frame = 'peek_a';
			c.hidden = true;
			c.trips = Math.floor(rand(2, 5));
		},
		decide: decide,
		// it's always underground when it has nothing left to do
		leave: function (c, api) {
			c.hidden = true;
			c.push(api.call(api.gone));
		},
		flee: function (c, api) {
			var hole = HOLES[c.home];
			if (Math.abs(c.x - hole) > 1) c.push(run(api, hole - c.x, 150, 0.05));
			dive(c, api);
			c.push(api.call(api.gone));
		},
		still: function (api, make) {
			var a = make();
			a.x = HOLES[0]; a.y = LAWN; a.frame = 'peek_b'; a.face = -1; a.hidden = false;
			return [a];
		}
	});

	// The burrows are there as long as chipmunks are up and about.
	WIB.addAmbience({
		under: function (ctx) {
			var def = WIB.api.species('chip');
			if (!def || SEASONS.indexOf(Y.season()) < 0) return;
			var i = def.frames.indexOf('burrow');
			HOLES.forEach(function (x) {
				ctx.drawImage(def.sprite.image, i * def.w, 0, def.w, def.h, x - 17, LAWN - 24, def.w, def.h);
			});
		}
	});
})();
