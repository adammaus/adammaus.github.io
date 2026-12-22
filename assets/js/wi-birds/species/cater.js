/*
 * WI Birds critter: an inchworm, the Fall Cankerworm's caterpillar.
 *
 * Summer days in the bur oak. Loops along the low limb, then lets itself
 * down on a silk thread, wriggles there a while, and climbs back up. If a
 * chickadee or a Yellow Warbler spots it, that's lunch (goWorm in bcch.js and
 * migrants.js).
 */
(function () {
	'use strict';

	var WIB = window.WIBirds;
	if (!WIB || !WIB.addSpecies) return;
	var Y = WIB.yard, W = Y.W;
	var rand = Y.rand, chance = Y.chance;

	var LOOP = ['crawl_a', 'crawl_c', 'crawl_b', 'crawl_c'];
	var LIMB = [[Y.OX + 172, Y.OX + 244], [W + 34, W + 92]];

	// the top of the limb at world x, in either scene
	function limbTop(x) {
		if (x < W) return Y.branchTop(x - Y.OX);
		var s = [[32, 58], [48, 55], [80, 57], [96, 59]], sx = x - W;
		for (var i = 1; i < s.length - 1 && sx > s[i][0]; i++);
		var a = s[i - 1], b = s[i];
		return Math.round(a[1] + (b[1] - a[1]) * (sx - a[0]) / (b[0] - a[0]));
	}

	// Loop along to x: the back end comes up, then the front reaches out.
	function inch(x) {
		var sx, n, STRIDE = 4, BEAT = 0.22;
		return {
			start: function (c) {
				sx = c.x;
				n = Math.max(1, Math.round(Math.abs(x - sx) / STRIDE));
				c.face = x > sx ? 1 : -1;
			},
			run: function (c, t) {
				var step = Math.floor(t / BEAT), loops = Math.min(n, Math.floor(step / 4) + (step % 4 >= 2 ? 0.5 : 0));
				c.x = sx + (x - sx) * loops / n;
				c.y = limbTop(c.x);
				c.frame = LOOP[step % 4];
				return step >= n * 4;
			}
		};
	}

	// Down (or up) the thread to y.
	function thread(y) {
		var sy;
		return {
			start: function (c) { sy = c.y; },
			run: function (c, t) {
				var dy = 9 * t;
				c.y = y > sy ? Math.min(y, sy + dy) : Math.max(y, sy - dy);
				// climbing is all wriggle
				c.frame = y > sy ? 'dangle' : Math.floor(t / 0.2) % 2 ? 'wiggle_a' : 'wiggle_b';
				return c.y === y;
			}
		};
	}

	function dangle(c, api) {
		var top = limbTop(c.x), low = top + rand(20, 34);
		c.push(api.pose('stretch', rand(0.5, 1)), api.call(function (b) {
			b.silk = top + 5; // the thread hangs from the underside of the limb
			b.y = top + 6;
			b.dangling = true;
		}), thread(low));
		var n = Math.floor(rand(3, 8));
		for (var i = 0; i < n; i++) {
			c.push(api.pose('dangle', rand(0.8, 2.2)));
			for (var j = 0; j < 3; j++) c.push(api.pose('wiggle_a', 0.14), api.pose('wiggle_b', 0.14));
		}
		c.push(thread(top + 6), api.call(function (b) {
			b.silk = null;
			b.dangling = false;
			b.y = limbTop(b.x);
		}), api.pose('crawl_a', 0.5));
	}

	function decide(c, api) {
		if (--c.visits < 0) { api.leave(c); return; }
		c.exposed = true;
		var limb = LIMB[c.scene];
		if (c.crawled && chance(0.45)) { dangle(c, api); c.crawled = false; return; }
		c.crawled = true;
		c.push(inch(Math.max(limb[0], Math.min(limb[1], c.x + (chance(0.7) ? c.face : -c.face) * rand(8, 24)))));
		c.push(api.pose('stretch', rand(0.4, 1.2)), api.pose('crawl_a', rand(0.4, 1.5)));
	}

	WIB.addSpecies({
		code: 'cater',
		bird: false,
		name: 'Inchworm',
		note: 'a Fall Cankerworm',
		url: 'https://www.inaturalist.org/taxa/215208-Alsophila-pometaria',
		sheet: 'cater.png',
		closeup: 'cater-closeup.png',
		w: 14, h: 11,
		frames: ['crawl_a', 'crawl_b', 'crawl_c', 'stretch', 'dangle', 'wiggle_a', 'wiggle_b'],
		thumb: 'crawl_b',
		// its feet on the bark; the thread when it hangs
		anchor: {
			crawl_a: [6, 11], crawl_b: [6, 11], crawl_c: [6, 11], stretch: [6, 11],
			dangle: [7, 0], wiggle_a: [6, 3], wiggle_b: [6, 3]
		},
		kit: 'walker',
		layer: 1,
		fearless: true,
		when: { seasons: ['summer'], times: ['dawn', 'day', 'dusk'], weight: 0.8, max: 2 },
		init: function (c) {
			c.scene = Y.view.scene;
			// out from the trunk's bark along the limb
			c.x = c.scene ? W + 20 : Y.OX + 252;
			c.y = limbTop(c.x);
			c.face = c.scene ? 1 : -1;
			c.visits = Math.floor(rand(8, 16));
		},
		leave: function (c, api) {
			c.push(inch(c.scene ? W + 18 : Y.OX + 254), api.call(api.gone));
		},
		decide: decide,
		drawUnder: function (ctx, c) {
			if (c.silk == null) return;
			ctx.fillStyle = 'rgba(240, 246, 250, 0.7)';
			ctx.fillRect(Math.round(c.x) - (c.face < 0 ? 1 : 0), Math.round(c.silk), 1, Math.max(0, Math.round(c.y - c.silk)));
		},
		still: function (api, make) {
			var a = make();
			a.x = Y.OX + 236; a.y = limbTop(a.x); a.frame = 'crawl_b'; a.face = -1;
			return [a];
		}
	});

	WIB.addEvent({
		name: 'Chickadee catches an inchworm',
		critter: 'cater',
		when: { seasons: ['summer'], times: ['dawn', 'day', 'dusk'] },
		every: [240, 600],
		start: function (api) {
			var worms = api.species('cater'), birds = api.species('bcch');
			if (!worms || !birds) return { over: true };
			var w = api.critters().filter(function (c) { return c.def === worms && !c.prey && !c.leaving && c.scene === Y.view.scene; })[0];
			if (!w && api.countOf(worms) < api.maxOf(worms)) w = api.spawn(worms);
			return { worm: w, t: 0, over: !w };
		},
		// once the worm is well out in the open, along comes the bird
		update: function (s, dt, api) {
			if (s.over || s.worm.gone || s.worm.prey) return true;
			s.t += dt;
			if (s.t < 9 || !s.worm.exposed) return false;
			var birds = api.species('bcch');
			var b = api.critters().filter(function (c) { return c.def === birds && !c.leaving && !c.mob && !c.gone; })[0];
			if (!b || api.countOf(birds) < api.maxOf(birds)) b = api.spawn(birds);
			b.wantWorm = true;
			return true;
		}
	});
})();
