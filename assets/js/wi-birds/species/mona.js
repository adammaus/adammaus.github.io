/*
 * WI Birds critters: the Monarch (Danaus plexippus) and its caterpillar.
 *
 * Summer days: a monarch floats in on a wandering flap-flap-glide, drinks
 * from the milkweed and coneflowers with its wings slowly opening and
 * closing, and lays an egg on a milkweed leaf now and then. In early fall
 * they drift through on their way south, stopping to fuel up on goldenrod.
 * The caterpillar crawls out along the garden bed, climbs a milkweed, and
 * eats. Neither is a bird, so no banding codes, and hawks don't scare them.
 */
(function () {
	'use strict';

	var WIB = window.WIBirds;
	if (!WIB || !WIB.addSpecies) return;
	var Y = WIB.yard, SPOTS = Y.SPOTS;
	var rand = Y.rand, chance = Y.chance, pick = Y.pick;

	// ---------------------------------------------------------- the butterfly

	var BEAT = ['up', 'mid', 'down', 'mid']; // one wingbeat

	// Float to a point: a few beats, then a glide, wandering off the straight
	// line on the way. head: the last stretch comes straight at the viewer.
	function flutter(x, y, head) {
		var sx, sy, dur, w1, w2, glideAt, beatFrom = 0, flaps;
		return {
			start: function (c) {
				sx = c.x;
				sy = c.y;
				if (Math.abs(x - sx) > 2) c.face = x > sx ? 1 : -1;
				dur = Math.max(0.6, Math.sqrt((x - sx) * (x - sx) + (y - sy) * (y - sy)) / 44);
				w1 = rand(0, 6);
				w2 = rand(0, 6);
				flaps = Math.floor(rand(2, 5));
			},
			run: function (c, t) {
				var p = Math.min(1, t / dur), ends = Math.min(1, t * 1.2, (dur - t) * 1.2); // settle down near both ends
				c.x = sx + (x - sx) * p + Math.sin(t * 1.3 + w1) * 5 * Math.max(0, ends);
				c.y = sy + (y - sy) * p + (Math.sin(t * 2.1 + w2) * 6 + Math.sin(t * 5) * 1.5) * Math.max(0, ends);
				var b = t - beatFrom;
				glideAt = flaps * 0.36;
				if (b > glideAt + 0.7) { beatFrom = t; flaps = Math.floor(rand(2, 5)); b = 0; }
				if (head && dur - t < 0.8) c.frame = 'front_glide';
				else c.frame = b < glideAt ? BEAT[Math.floor(b / 0.09) % 4] : 'glide';
				return p >= 1;
			}
		};
	}

	function free(api, test) {
		return api.freeSpots(test);
	}

	function flowers(api) {
		if (Y.season() === 'fall') return free(api, function (s) { return s.kind === 'plume'; });
		if (Y.season() !== 'summer') return [];
		return free(api, function (s) { return s.kind === 'nectar' && !s.favorite; }); // the cardinal flowers are the hummingbirds'
	}

	function nectar(c, api, name) {
		var s = SPOTS[name], y = s.y - 1, head = chance(0.3);
		api.claim(c, name);
		c.push(flutter(s.x, y - 10, head), flutter(s.x, y, head));
		var n = Math.floor(rand(3, 6));
		for (var i = 0; i < n; i++) {
			if (head) c.push(api.pose('front', rand(1.2, 2.5)));
			else c.push(api.pose('perch', rand(0.8, 2)), api.pose('perch_open', rand(0.4, 1)));
		}
		// warming up in the sun: wings flat open, seen from above
		if (chance(0.4)) c.push(api.pose('open_half', 0.3), api.pose('spread', rand(1.5, 3)), api.pose('open_half', 0.3));
	}

	// One pale egg on a milkweed leaf.
	function layEgg(c, api, name) {
		var s = SPOTS[name];
		api.claim(c, name);
		c.push(flutter(s.x, s.y - 8), flutter(s.x, s.y), api.pose('perch', rand(0.6, 1.2)), api.pose('perch_open', 0.5),
			api.call(function (b) {
				api.particle({ x: b.x - b.face * 3, y: s.y - 1, vx: 0, vy: 0, color: '#fdf6d0', floor: s.y - 1, life: 25 });
			}), api.pose('perch', rand(0.5, 1)));
	}

	function away(c, api) {
		var cam = Y.camera(), left = c.south || chance(0.5);
		api.claim(c, null);
		c.push(flutter(left ? cam - 25 : cam + Y.W + 25, rand(0, 70)), api.call(api.gone));
	}

	function decide(c, api) {
		c.visits--;
		if (c.visits < 0) { api.leave(c); return; }
		var fl = flowers(api);
		if (Y.season() === 'summer' && c.fed && chance(0.3)) {
			var leaves = free(api, function (s) { return s.kind === 'milkLeaf'; });
			if (leaves.length) { layEgg(c, api, pick(leaves)); return; }
		}
		if (fl.length && chance(0.85)) {
			c.fed = true;
			nectar(c, api, pick(fl));
			return;
		}
		// just floating around
		api.claim(c, null);
		var mid = Y.camera() + Y.W / 2;
		c.push(flutter(mid + rand(-130, 130), rand(20, 100)));
	}

	var MONARCH_WHEN = {
		// here all summer and gone south before the oak drops the last of its leaves
		get seasons() { return Y.foliage() === 'lateFall' ? ['summer'] : ['summer', 'fall']; },
		times: ['day'], weight: 0.8, max: 3
	};

	WIB.addSpecies({
		code: 'mona',
		name: 'Monarch',
		url: 'https://www.inaturalist.org/taxa/48662-Danaus-plexippus',
		sheet: 'mona.png',
		bird: false,
		fearless: true,
		w: 25, h: 18,
		frames: ['up', 'mid', 'down', 'glide', 'perch', 'perch_open', 'open_half', 'spread', 'front', 'front_glide'],
		thumb: 'perch',
		// the feet; under the thorax in flight; the body's middle seen from above
		anchor: {
			up: [17, 15], mid: [17, 14], down: [17, 11], glide: [17, 14], perch: [17, 18], perch_open: [17, 18],
			open_half: [12, 12], spread: [12, 12], front: [12, 17], front_glide: [12, 14]
		},
		kit: 'flier',
		leave: away,
		when: MONARCH_WHEN,
		init: function (c) {
			c.frame = 'glide';
			c.south = Y.season() === 'fall';
			c.visits = c.south ? Math.floor(rand(1, 3)) : Math.floor(rand(3, 7));
			// from the side, low and unhurried; in fall always from the same one
			c.x = Y.camera() + (c.south || chance(0.5) ? Y.W + 20 : -20);
			c.y = rand(10, 80);
		},
		decide: decide,
		still: function (api, make) {
			var name = flowers(api)[0];
			if (!name) return [];
			var a = make();
			a.x = SPOTS[name].x; a.y = SPOTS[name].y - 1; a.frame = 'perch'; a.face = 1;
			return [a];
		}
	});

	WIB.addEvent({
		name: 'Monarchs heading south',
		critter: 'mona',
		when: { get seasons() { return Y.foliage() === 'lateFall' ? [] : ['fall']; }, times: ['day'] },
		every: [150, 400],
		start: function () { return { n: 3, wait: 0 }; },
		update: function (s, dt, api) {
			s.wait -= dt;
			if (s.wait > 0) return false;
			var def = api.species('mona');
			if (!def || !s.n || api.countOf(def) >= api.maxOf(def)) return true;
			s.n--;
			s.wait = rand(1.2, 3);
			var c = api.spawn(def);
			c.south = true;
			c.x = Y.camera() + Y.W + 20;
			c.visits = 0; // straight on through
			return false;
		}
	});

	// -------------------------------------------------------- the caterpillar

	var CRAWL = ['crawl_a', 'crawl_b'];
	var SOIL = Y.GROUND + 3; // the top of the raised bed
	var BED_END = Y.WW + 10;

	// Inch along to x (keeping y) or up and down to y (keeping x).
	function crawl(x, y) {
		var sx, sy, dur;
		return {
			start: function (c) {
				sx = c.x;
				sy = c.y;
				if (x != null && x !== sx) c.face = x > sx ? 1 : -1;
				if (y != null) c.face = y < sy ? 1 : -1; // upright: head up or head down
				dur = Math.max(0.01, (Math.abs(x == null ? 0 : x - sx) + Math.abs(y == null ? 0 : y - sy)) / 8);
			},
			run: function (c, t) {
				var p = Math.min(1, t / dur);
				if (x != null) c.x = sx + (x - sx) * p;
				if (y != null) c.y = sy + (y - sy) * p;
				c.frame = CRAWL[Math.floor(t / 0.3) % 2];
				return p >= 1;
			}
		};
	}

	// Get on or off a stem: on end or level, with its feet at y.
	function stand(up, y) {
		return { run: function (c) { c.upright = up; c.y = y; c.frame = 'crawl_a'; return true; } };
	}

	function climbDown(c, api) {
		if (c.spot) {
			c.push(crawl(SPOTS[c.spot].x), stand(true, SPOTS[c.spot].y + 8), crawl(null, SOIL - 8),
				stand(false, SOIL), api.call(function (b) { api.claim(b, null); }));
		}
		c.push(crawl(BED_END), api.call(api.gone));
	}

	function munch(c, api) {
		if (!c.spot) {
			var leaves = free(api, function (s) { return s.kind === 'milkLeaf'; });
			if (!leaves.length || c.bites <= 0) { api.leave(c); return; }
			// the nearest milkweed in from the end of the bed
			var name = leaves.sort(function (a, b) { return SPOTS[b].x - SPOTS[a].x; })[chance(0.7) ? 0 : leaves.length - 1];
			var s = SPOTS[name];
			api.claim(c, name);
			c.push(crawl(s.x), api.pose('front', 0.8), stand(true, SOIL - 8), crawl(null, s.y + 8), stand(false, s.y));
			return;
		}
		if (c.bites-- <= 0) { api.leave(c); return; }
		var n = Math.floor(rand(5, 12));
		for (var i = 0; i < n; i++) c.push(api.pose('eat', 0.28), api.pose('crawl_a', 0.22));
		if (chance(0.4)) c.push(api.pose('front', rand(0.8, 1.8)));
		else c.push(api.pose('crawl_a', rand(0.5, 1.5)));
		// shuffle along the leaf for a fresh bit
		c.push(crawl(SPOTS[c.spot].x + pick([-3, 3])));
	}

	WIB.addSpecies({
		code: 'monacat',
		name: 'Monarch Caterpillar',
		url: 'https://www.inaturalist.org/taxa/48662-Danaus-plexippus',
		sheet: 'mona-caterpillar.png',
		bird: false,
		fearless: true, // all that milkweed makes it taste terrible, and it knows it
		w: 16, h: 8,
		frames: ['crawl_a', 'crawl_b', 'eat', 'front'],
		thumb: 'crawl_a',
		anchor: { crawl_a: [8, 8], crawl_b: [8, 8], eat: [8, 8], front: [8, 8] },
		kit: 'walker',
		leave: climbDown,
		when: { seasons: ['summer'], weight: 0.5, max: 2 },
		init: function (c) {
			c.x = BED_END;
			c.y = SOIL;
			c.face = -1;
			c.bites = Math.floor(rand(6, 12));
		},
		decide: munch,
		still: function (api, make) {
			var name = free(api, function (s) { return s.kind === 'milkLeaf'; })[1], a = make();
			if (!name) return [];
			a.x = SPOTS[name].x; a.y = SPOTS[name].y; a.frame = 'eat'; a.face = 1;
			return [a];
		}
	});
})();
