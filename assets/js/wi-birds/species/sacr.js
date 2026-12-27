/*
 * WI Birds species: Sandhill Crane (SACR).
 *
 * Small, in the distance: up close they would be the tallest thing in the
 * yard. Now and then from spring to fall, usually two together. They walk in
 * along the far edge of the lawn, or sail in with their legs down, probe the
 * ground, preen, look about and call. In spring a pair dances; in summer a
 * grown-up brings a rusty colt or two. Others pass over with necks and legs
 * straight out.
 *
 * Males and females look alike, so the rows of the atlas are coats: gray, and
 * stained rusty with the mud that cranes rub into their feathers in spring.
 */
(function () {
	'use strict';

	var WIB = window.WIBirds;
	if (!WIB || !WIB.addSpecies) return;
	var Y = WIB.yard;
	var W = Y.W, WW = Y.WW;
	var rand = Y.rand, chance = Y.chance, pick = Y.pick;

	var EDGE = Y.GROUND + 1; // they stand just behind the edge of the lawn, feet in the grass
	// where they feed, by scene: out in the open, so left of the oak, or between
	// the brush pile and the heap of seed
	var FIELD = [[72, 288], [W + 114, W + 196]];
	var ELBOW = 20; // room between two of them
	var STEPS = ['walk_a', 'walk_b', 'walk_c', 'walk_d'], STRIDE = 2.5, STEP = 0.24;
	var BEAT = ['up', 'mid', 'down', 'mid'], BEAT_TIME = 0.17;
	var BODY = 9; // how far the body is above the feet
	var CALL = 'garoo';

	function outside(scene) { return scene ? WW + 14 : -14; } // they come and go by the yard's outer edges
	function outward(c) { return c.scene ? 1 : -1; }
	function others(c, api) { return api.critters().filter(function (o) { return o !== c && o.def === def && !o.gone; }); }

	// ------------------------------------------------------------- on foot

	function walkTo(c, x, api) {
		c.goal = x;
		if (Math.abs(x - c.x) >= STRIDE) c.push(api.step(x - c.x, STRIDE, STEPS, STEP));
		c.push(api.pose('stand', rand(0.5, 1.2)));
	}

	// somewhere with elbow room for the other one
	function goodPlace(c, api) {
		var field = FIELD[c.scene], best = field[0], most = -1;
		var flock = others(c, api).filter(function (o) { return o.scene === c.scene; });
		for (var i = 0; i < 10; i++) {
			var x = rand(field[0], field[1]);
			var room = flock.reduce(function (least, o) { return Math.min(least, Math.abs(o.goal - x)); }, ELBOW);
			if (room > most) { best = x; most = room; }
		}
		return best;
	}

	function probe(c, api) {
		c.push(api.pose('probe_a', rand(0.4, 0.8)));
		for (var i = 0, n = Math.floor(rand(2, 6)); i < n; i++) c.push(api.pose('probe_b', rand(0.25, 0.5)), api.pose('probe_a', rand(0.25, 0.7)));
		c.push(api.pose('stand', rand(0.6, 1.4)));
	}
	function look(c, api) { c.push(api.pose('alert', rand(1.2, 2.6)), api.pose('stand', rand(0.8, 2))); }
	function preen(c, api) {
		for (var i = 0, n = Math.floor(rand(2, 4)); i < n; i++) c.push(api.pose('preen', rand(0.9, 1.8)), api.pose('stand', rand(0.3, 0.7)));
	}
	function wander(c, api) { walkTo(c, goodPlace(c, api), api); }

	// a rolling call that carries for miles
	function bugle(c, api, times) {
		c.push(api.pose('alert', rand(0.3, 0.7)));
		for (var i = 0; i < times; i++) c.push(api.set('says', CALL), api.pose('bugle', rand(0.7, 1)), api.set('says', null), api.pose('alert', rand(0.25, 0.5)));
		c.push(api.pose('stand', rand(0.4, 1)));
	}

	// ------------------------------------------------------------ in the air

	// In on a long glide, then legs down and wings wide.
	function flyIn(x) {
		var SPEED = 34, SETTLE = 0.8, DROP = 5, RUN = 7, sx, sy, dir, tx, dur;
		return {
			start: function (c) {
				sx = c.x;
				sy = c.y = rand(20, 60);
				dir = c.face = x > sx ? 1 : -1;
				tx = x - dir * RUN;
				dur = Math.abs(tx - sx) / SPEED;
			},
			run: function (c, t) {
				if (t < dur) {
					var p = t / dur;
					c.x = sx + (tx - sx) * p;
					c.y = sy + (EDGE - DROP - BODY - sy) * Math.pow(p, 1.4);
					c.frame = p < 0.35 ? BEAT[Math.floor(t / BEAT_TIME) % 4] : 'glide';
					return false;
				}
				var q = Math.min(1, (t - dur) / SETTLE);
				c.x = tx + dir * RUN * q * (2 - q);
				c.y = EDGE - DROP * (1 - q) * (1 - q);
				c.frame = 'land';
				return q >= 1;
			}
		};
	}

	// A leap off the ground, then slow wingbeats up and away.
	function flyOff() {
		var PUSH = 0.35, sx, dir;
		return {
			start: function (c) {
				sx = c.x;
				dir = c.face = outward(c);
			},
			run: function (c, t) {
				var u = t - PUSH;
				if (u < 0) {
					c.x = sx + dir * 6 * t;
					c.y = EDGE + LEAP - 5 * t / PUSH;
					c.frame = 'dance_leap';
					return false;
				}
				c.x = sx + dir * (2 + (u < 2 ? 12 * u + 5 * u * u : 44 + 32 * (u - 2))); // picks up speed for two seconds
				c.y = EDGE - BODY - 3 - 9 * u;
				c.frame = BEAT[Math.floor(u / BEAT_TIME) % 4];
				return Math.abs(c.x - sx) > Math.abs(outside(c.scene) - sx);
			}
		};
	}

	// ------------------------------------------------------------ the dance

	var LEAP = 3; // the feet in the leaping frame are this far up already

	// up on spread wings and down again
	function leap() {
		return {
			run: function (c, t) {
				var p = Math.min(1, t / 0.55);
				c.frame = 'dance_leap';
				c.hopY = LEAP - (LEAP + 6) * Math.sin(Math.PI * p);
				if (p < 1) return false;
				c.hopY = 0;
				return true;
			}
		};
	}

	var MOVES = [
		function (c, api) { c.push(api.pose('dance_wings', rand(0.4, 0.8))); },
		function (c, api) { c.push(api.pose('dance_bow', rand(0.4, 0.8)), api.pose('dance_wings', rand(0.2, 0.4))); },
		function (c, api) { c.push(api.pose('dance_wings', 0.2), leap(), api.pose('dance_wings', 0.2)); if (chance(0.4)) c.push(leap(), api.pose('dance_wings', 0.2)); }
	];
	function dance(c, api) {
		var next = pick(MOVES.filter(function (m) { return m !== c.lastMove; }));
		c.lastMove = next;
		next(c, api);
		c.push(api.pose('stand', rand(0.12, 0.4)));
	}

	// ----------------------------------------------------- who comes along

	function setCoat(c, api) { api.setSex(c, chance(Y.season() === 'fall' ? 0.2 : 0.65) ? 'rusty' : 'gray'); }

	// often another one, or in summer a colt or two
	function bringCompany(c, api) {
		c.settled = true;
		if (others(c, api).length) return;
		if (Y.season() === 'summer' && chance(0.6)) { c.brood = newBrood(c); return; }
		if (api.full(1) || chance(0.3)) return;
		var m = api.spawn(def);
		m.scene = c.scene;
		m.settled = true;
		m.onFoot = c.onFoot;
		m.visits = c.visits;
		enter(m, ELBOW);
	}

	function enter(c, back) {
		c.face = -outward(c);
		c.x = c.goal = outside(c.scene) - c.face * (back || 0);
		c.y = EDGE;
		c.frame = 'stand';
	}

	function newBrood(c) {
		var list = [];
		for (var i = 0, n = pick([1, 2, 2]); i < n; i++) list.push({ x: c.x - c.face * (10 + i * 6), face: c.face, t: rand(0, 1), pecks: rand(0.5, 2) });
		return list;
	}

	// --------------------------------------------------------- what to do

	function decide(c, api) {
		if (!c.settled) bringCompany(c, api);
		if (!c.landed) {
			c.landed = true;
			c.goal = c.stand || goodPlace(c, api);
			if (c.onFoot || c.brood) walkTo(c, c.goal, api);
			else c.push(flyIn(c.goal), api.pose('alert', rand(0.8, 1.6)), api.pose('stand', 0.5));
			return;
		}
		if (c.dancing) { dance(c, api); return; }
		if (c.stand) { // for a scene: over there, and wait for the other one
			if (Math.abs(c.x - c.stand) >= STRIDE) walkTo(c, c.stand, api);
			else c.push(api.faceTo(c.looks), api.pose(pick(['stand', 'alert']), 0.4));
			return;
		}
		if (c.visits-- <= 0) { api.leave(c); return; }
		api.doOne(c, [[4, probe], [2, look], [1, preen], [2, wander], [0.3, function () { bugle(c, api, 2); }]]);
	}

	// off, and the other one soon after
	function leave(c, api) {
		others(c, api).forEach(function (o) { if (!o.stand) o.visits = 0; });
		if (c.brood || chance(0.3)) {
			// all of them out of sight
			c.push(api.step(outside(c.scene) + (c.brood ? outward(c) * 20 : 0) - c.x, STRIDE, STEPS, STEP), api.call(api.gone));
			return;
		}
		c.push(api.faceTo(outward(c)), api.pose('alert', rand(0.5, 1)), flyOff(), api.call(api.gone));
	}

	// ------------------------------------------------------------ the bird

	WIB.addAmbience({
		update: function (dt, api) {
			api.critters().forEach(function (c) {
				if (c.def !== def || !c.brood) return;
				api.followOn(c, c.brood, [10, 6], 13, dt);
				c.brood.forEach(function (g) {
					if ((g.pecks -= dt) < -0.5) g.pecks = rand(0.6, 3);
				});
			});
		}
	});

	var FEET = [8, 20], AIR = [10, 11], COLT = [2, 5];
	var def = {
		code: 'sacr',
		name: 'Sandhill Crane',
		url: 'https://www.inaturalist.org/taxa/508048-Antigone-canadensis',
		note: 'in the distance, past the edge of the lawn',
		sheet: 'sacr.png',
		w: 22, h: 20,
		sexes: ['gray', 'rusty'], // coats, not sexes
		// the colts, in the corner of the cell, are only in the first row
		frames: ['stand', 'alert', 'walk_a', 'walk_b', 'walk_c', 'walk_d', 'probe_a', 'probe_b', 'bugle', 'preen',
			'dance_wings', 'dance_bow', 'dance_leap', 'up', 'mid', 'down', 'glide', 'land', 'colt_walk_a', 'colt_walk_b', 'colt_peck'],
		// between the feet; mid-body in the air
		anchor: {
			stand: FEET, alert: FEET, walk_a: FEET, walk_b: FEET, walk_c: FEET, walk_d: FEET, probe_a: FEET, probe_b: FEET, bugle: FEET, preen: FEET,
			dance_wings: FEET, dance_bow: FEET, dance_leap: FEET, up: AIR, mid: AIR, down: AIR, glide: AIR, land: FEET,
			colt_walk_a: COLT, colt_walk_b: COLT, colt_peck: COLT
		},
		thumb: 'stand',
		kit: 'walker',
		distant: true,
		haze: function () { return 0.12; },
		fearless: true, // whatever happens in the yard is far away
		when: { seasons: ['spring', 'summer', 'fall'], times: ['dawn', 'day', 'dusk'], weight: 0.5, max: 2 },
		init: function (c) {
			c.scene = Y.view.scene;
			c.onFoot = chance(0.5);
			c.visits = Math.floor(rand(7, 13));
			setCoat(c, WIB.api);
			enter(c, 0);
		},
		decide: decide,
		leave: leave,
		drawExtra: function (ctx, c, box, api) {
			if (c.says) Y.spell(ctx, c.says, c.face > 0 ? c.x + 9 : c.x - 8 - c.says.length * 4, c.y - 26, '#5a3420');
			(c.brood || []).forEach(function (g) {
				var frame = g.moving ? (Math.floor(g.t / 0.16) % 2 ? 'colt_walk_b' : 'colt_walk_a') : g.pecks < 0 ? 'colt_peck' : 'colt_walk_a';
				api.drawFrame(ctx, def, frame, g.x, EDGE, g.face);
			});
		},
		still: function (api, make) {
			return ['stand', 'probe_a'].map(function (frame, i) {
				var c = make();
				c.x = W + 162 - i * 22; c.y = EDGE; c.face = 1; c.frame = frame;
				return c;
			});
		}
	};
	WIB.addSpecies(def);

	// -------------------------------------------------------------- scenes

	// One for a scene, called in from the edge if it isn't here yet.
	function cast(scene, api, not) {
		var c = api.cast(api.species('sacr'), function (o) { return o !== not && !o.brood; });
		if (!c) return null;
		c.settled = true; // nobody else comes along
		c.visits = Math.max(c.visits, 4);
		if (!c.landed) {
			c.scene = scene;
			enter(c, not ? ELBOW : 0);
		}
		return c;
	}

	// Two of them side by side or face to face, in the scene on screen. start:
	// what they do once both are there, for secs seconds.
	function pair(o) {
		WIB.addEvent({
			name: o.name,
			critter: 'sacr',
			when: { seasons: o.seasons, times: ['dawn', 'day', 'dusk'] },
			every: o.every,
			start: function (api) {
				var scene = Y.view.scene, a = cast(scene, api), b = a && cast(scene, api, a);
				if (!b) return { over: true };
				// whoever is further left stays there
				var birds = a.x < b.x ? [a, b] : [b, a];
				birds.forEach(function (c, i) {
					c.scene = scene;
					c.stand = SPOT[scene] + (i - 0.5) * o.apart;
					c.looks = o.looks[i];
				});
				return { birds: birds, t: 0, on: 0 };
			},
			update: function (s, dt, api) {
				if (s.over) return true;
				s.t += dt;
				var lost = s.birds.some(function (c) { return c.gone || c.leaving; });
				if (!s.on && s.birds.every(function (c) { return c.landed && Math.abs(c.x - c.stand) < STRIDE && c.face === c.looks; })) {
					s.on = s.t;
					s.birds.forEach(function (c, i) { o.start(c, api, i); });
				}
				if (!lost && s.t < 70 && (!s.on || s.t < s.on + o.secs)) return false;
				s.birds.forEach(function (c, i) {
					c.stand = null;
					c.dancing = false;
					if (s.on && !lost && o.after) o.after(c, api, i);
				});
				return true;
			}
		});
	}
	var SPOT = [248, W + 148]; // out in the open, by scene

	// She gives two calls to each of his.
	function unison(c, api, i) {
		c.clear();
		c.push(api.wait(i * 0.4));
		bugle(c, api, i ? 5 : 3);
	}

	pair({
		name: 'The cranes dance', seasons: ['spring'], every: [250, 600],
		apart: 30, looks: [1, -1], secs: 16,
		start: function (c, api) { c.clear(); c.dancing = true; },
		after: function (c, api, i) { c.push(api.call(function (b) { unison(b, api, i); })); }
	});
	pair({
		name: 'Two cranes call', seasons: ['spring', 'summer', 'fall'], every: [250, 600],
		apart: 28, looks: [1, 1], secs: 6, // room for two words
		start: unison
	});

	WIB.addEvent({
		name: 'A crane and her colts',
		critter: 'sacr',
		when: { seasons: ['summer'], times: ['dawn', 'day', 'dusk'] },
		every: [250, 600],
		start: function (api) {
			var kind = api.species('sacr');
			if (!kind || api.countOf(kind) >= api.maxOf(kind) || api.critters().some(function (c) { return c.def === kind && c.brood; })) return { over: true };
			var c = api.spawn(kind);
			c.settled = true;
			c.brood = newBrood(c);
			return { bird: c, t: 0 };
		},
		update: function (s, dt) {
			s.t += dt;
			return s.over || s.bird.gone || s.t > 25;
		}
	});

	// A few on their way somewhere, high up, with a call now and then.
	WIB.addEvent({
		name: 'Cranes pass over',
		critter: 'sacr',
		behindOak: true,
		when: { seasons: ['spring', 'summer', 'fall'], times: ['dawn', 'day', 'dusk'] },
		every: [250, 600],
		start: function (api) {
			if (!api.species('sacr')) return { over: true };
			var dir = pick([-1, 1]), left = Y.view.scene * W, birds = [];
			// a loose V: one arm above the leader and one below
			for (var i = 0, n = Math.floor(rand(3, 8)); i < n; i++) {
				var rank = Math.ceil(i / 2);
				birds.push({ dx: -dir * (rank * 26 + (i % 2) * 8 + rand(-3, 3)), dy: (i % 2 ? -5 : 8) * rank + rand(-1, 1), t: rand(0, 4) });
			}
			return { dir: dir, left: left, x: left + (dir > 0 ? -14 : W + 14), y: rand(-20, -6), t: 0, birds: birds, calls: rand(1, 3) };
		},
		update: function (s, dt) {
			if (s.over) return true;
			s.t += dt;
			s.x += s.dir * 30 * dt;
			if ((s.calls -= dt) < -0.9) s.calls = rand(1.5, 4);
			return s.birds.every(function (b) { var x = s.x + b.dx; return s.dir > 0 ? x > s.left + W + 14 : x < s.left - 14; });
		},
		draw: function (ctx, s, api) {
			if (s.over) return;
			s.birds.forEach(function (b, i) {
				// a few slow beats, then a long glide
				var x = s.x + b.dx, y = s.y + b.dy + Math.sin(s.t * 0.7 + i * 2) * 1.5, t = (s.t + b.t) % 4.6;
				api.drawFrame(ctx, def, t < 2.72 ? BEAT[Math.floor(t / BEAT_TIME) % 4] : 'glide', x, y, s.dir);
				if (!i && s.calls < 0) Y.spell(ctx, CALL, s.dir > 0 ? x + 12 : x - 12 - CALL.length * 4, y - 9, '#5a3420');
			});
		}
	});
})();
