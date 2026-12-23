/*
 * WI Birds event: a junco chase.
 *
 * Two Dark-eyed Juncos feeding under the feeder want the same seed. One
 * threatens, both flush, and off they go, the chaser about a body length
 * behind: up past the suet, over the feeder roof, down the far side, under
 * the tray and back down to the snow. There they go on feeding as if nothing
 * had happened. No winner, no crown (that's events/battle.js).
 *
 * While it lasts each bird has c.chase = { ev, chaser, x, ready, squared },
 * and species/deju.js leaves its decisions to WIBirds.chase.
 */
(function () {
	'use strict';

	var WIB = window.WIBirds;
	if (!WIB || !WIB.addEvent) return;
	var Y = WIB.yard;
	var G = Y.GROUND, FX = Y.FEEDER_X;
	var rand = Y.rand;

	var SPEED = 118; // px a second
	var FLAP = 0.075;

	// The way round, in yard coordinates. Each bird starts and lands in its own place.
	var ROUND = [
		[FX + 22, 98], [FX + 52, 70], [FX + 78, 40], [FX + 72, 6], [FX + 36, -10], [FX - 16, -9], [FX - 62, 10],
		[FX - 78, 42], [FX - 58, 66], [FX - 18, 67], [FX + 24, 64], [FX + 50, 76], [FX + 30, 96]
	];
	var RUNAWAY = track([[FX - 6, G]].concat(ROUND, [[FX - 14, 113], [FX - 54, G]]));
	var CHASER = track([[FX - 38, G], [FX - 8, 116]].concat(ROUND, [[FX - 2, G]]));

	// A smooth line through the points, as steps of about a pixel or two, with
	// how far along it each one is.
	function track(pts) {
		var out = [], far = 0;
		for (var i = 0; i < pts.length - 1; i++) {
			var a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(pts.length - 1, i + 2)];
			for (var k = 0; k < 24; k++) {
				var t = k / 24;
				add(curve(a[0], b[0], c[0], d[0], t), curve(a[1], b[1], c[1], d[1], t));
			}
		}
		add(pts[pts.length - 1][0], pts[pts.length - 1][1]);
		function add(x, y) {
			var p = out[out.length - 1];
			if (p) far += Math.sqrt((x - p.x) * (x - p.x) + (y - p.y) * (y - p.y));
			out.push({ x: x, y: Math.min(G, y), far: far });
		}
		return out;
	}
	function curve(a, b, c, d, t) { // Catmull-Rom
		return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
	}

	function race(s, chaser) {
		var line = chaser ? CHASER : RUNAWAY, end = line[line.length - 1], i = 0;
		return {
			run: function (c) {
				var t = s.t - s.raceAt;
				var far = SPEED * t * Math.min(1, 0.55 + t); // quick off the ground
				if (chaser) far += 4 * Math.sin(t * 2.2) - 8 * Math.min(1, t); // gains a little, then drops back
				if (far >= end.far) {
					c.x = Math.round(end.x);
					c.y = G;
					c.frame = 'perch';
					return true;
				}
				while (line[i + 1].far < far) i++;
				var a = line[i], b = line[i + 1], k = Math.max(0, (far - a.far) / (b.far - a.far || 1));
				c.x = a.x + (b.x - a.x) * k;
				c.y = a.y + (b.y - a.y) * k;
				// tilt with the line, a few steps either side
				var p = line[Math.max(0, i - 4)], q = line[Math.min(line.length - 1, i + 5)];
				var dx = q.x - p.x, dy = q.y - p.y, steep = dy / (Math.abs(dx) + Math.abs(dy) || 1);
				if (Math.abs(dx) > 1) c.face = dx > 0 ? 1 : -1;
				var up = Math.floor(t / FLAP + (chaser ? 0.5 : 0)) % 2 === 0;
				if (t < 0.12) c.frame = 'flush';
				else if (end.far - far < 14) c.frame = 'glide';
				else if (steep > 0.3) c.frame = chaser ? 'chase_dive' : 'dive';
				else if (steep < -0.3) c.frame = up ? 'climb_up' : 'climb_down';
				else if (chaser) c.frame = up ? 'chase_up' : 'chase_down';
				else c.frame = t % 0.9 > 0.72 ? 'tuck' : up ? 'up' : 'down';
				return false;
			}
		};
	}

	function pecks(c, api, n) {
		for (var i = 0; i < n; i++) c.push(api.pose('peck', 0.14), api.pose('perch', rand(0.15, 0.4)));
	}

	// what a junco in the chase does next (called from its decide)
	WIB.chase = function (c, api) {
		var b = c.chase, s = b.ev;
		if (!b.ready) {
			if (c.y !== G || c.spot || Math.abs(c.x - b.x) > 1) c.push(api.fly(null, b.x, G), api.pose('perch', 0.2));
			c.push(api.faceTo(1), api.call(function () { b.ready = true; }));
		} else if (s.phase === 'gather') {
			pecks(c, api, 1);
		} else if (s.phase === 'squabble' && !b.squared) {
			if (b.chaser) {
				c.push(api.pose('perch', 0.6), api.pose('threat', 0.45), api.pose('perch', 0.2), api.pose('tail_flash', 0.15),
					api.pose('threat', 0.7));
			} else {
				pecks(c, api, 2);
				c.push(api.pose('peck', 0.3), api.pose('perch', 0.35), api.pose('tail_flash', 0.15), api.pose('perch', 0.1));
			}
			c.push(api.call(function () { b.squared = true; }));
		} else if (s.phase === 'race' && !b.raced) {
			b.raced = true;
			c.push(race(s, b.chaser), api.pose('perch', rand(0.4, 0.7)), api.pose('tail_flash', 0.15), api.pose('perch', rand(0.3, 0.6)));
			pecks(c, api, 3); // what seed?
			c.push(api.call(function () { release(c); }));
		} else {
			c.push(api.pose(b.chaser ? 'threat' : 'perch', 0.1)); // the other isn't ready yet
		}
	};

	// back to an ordinary day under the feeder
	function release(c) {
		if (c.gone || !c.chase) return;
		c.summoned = c.chase.wasSummoned;
		c.chase = null;
		if (c.leaving) return;
		c.visits = Math.max(c.visits, 2);
		if (c.y !== G) { // called off in midair
			c.landed = false;
			c.groundX = c.x;
		}
	}

	WIB.addEvent({
		name: 'Junco chase',
		critter: 'deju',
		scene: 0,
		when: { seasons: ['fall', 'winter', 'spring'], times: ['dawn', 'day', 'dusk'] },
		every: [500, 1500],
		start: function (api) {
			var def = api.species('deju'), s = { t: 0, phase: 'gather', birds: [] };
			if (!def) return s;
			// two on the ground by the feeder, else any two, else newcomers
			function rank(c) { return (c.y === G && !c.spot ? 0 : 1) + (Y.sceneOf(c.x) === 0 ? 0 : 2); }
			s.birds = api.critters().filter(function (c) {
				return c.def === def && !c.gone && !c.leaving && !c.battle && !c.ninja && !c.chase;
			}).sort(function (a, b) { return rank(a) - rank(b); }).slice(0, 2);
			while (s.birds.length < 2) s.birds.push(api.spawn(def));
			s.birds.sort(function (a, b) { return a.x - b.x; }); // whoever is on the left does the chasing
			s.birds.forEach(function (c, i) {
				c.clear();
				api.claim(c, null);
				c.landed = true;
				c.chase = { ev: s, chaser: i === 0, x: i === 0 ? CHASER[0].x : RUNAWAY[0].x, wasSummoned: c.summoned };
				c.summoned = true; // stays for it, whatever the hour
			});
			return s;
		},
		update: function (s, dt, api) {
			var a = s.birds[0], b = s.birds[1];
			if (!a || (!a.chase && !b.chase)) return true;
			api.calm(2); // nobody new drops in while this runs
			s.t += dt;
			// a scare (the hawk) or a missing bird calls it off
			if (a.gone || b.gone || a.leaving || b.leaving || s.t > 60) {
				s.birds.forEach(function (c) {
					if (c.chase && !c.gone && !c.leaving) c.clear();
					release(c);
				});
				return true;
			}
			if (s.phase === 'gather' && a.chase.ready && b.chase.ready) s.phase = 'squabble';
			else if (s.phase === 'squabble' && a.chase.squared && b.chase.squared) {
				s.phase = 'race';
				s.raceAt = s.t;
			}
			return false;
		}
	});
})();
