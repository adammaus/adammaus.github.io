/*
 * WI Birds species: Sandhill Crane (SACR).
 *
 * Now and then from spring to fall, usually two together. They stalk in from
 * the edge of the yard, or sail in with their legs down, probe the lawn for
 * grubs and spilled corn, preen, look about and call. In spring a pair
 * dances, and one builds a nest of reeds in the pond; in summer a grown-up
 * brings a rusty colt or two. Others pass over with necks and legs straight
 * out.
 *
 * Males and females look alike, so the rows of the atlas are coats: gray, and
 * stained rusty with the mud that cranes rub into their feathers in spring.
 */
(function () {
	'use strict';

	var WIB = window.WIBirds;
	if (!WIB || !WIB.addSpecies) return;
	var Y = WIB.yard;
	var W = Y.W, WW = Y.WW, GROUND = Y.GROUND;
	var rand = Y.rand, chance = Y.chance, pick = Y.pick, ease = Y.ease;

	var LAWN = [[70, 134], [W + 136, W + 244]]; // where they feed, by scene
	var ELBOW = 62; // room between two of them
	var STEP = 0.5; // seconds
	// how far the body moves when one walking frame gives way to the next, so
	// that the foot on the ground stays put: out of a stand, walk_a to walk_b,
	// walk_b to walk_a, and into a stand
	var OUT = 6, STRIDE = [11.5, 15], IN = 5;
	var BEAT = ['up', 'mid', 'down', 'mid'], BEAT_TIME = 0.17;
	var BODY = 42; // how far the body is above the feet
	var CALL = 'garoo';

	// the nest in the pond, facing left: where the crane is on it, the yard y of
	// its underside, and the bank she builds it from
	var NEST = { x: W + 118, y: 143, bank: W + 190, rim: 11 };
	var SURFACE = 139; // of the water, around her legs
	var moundArt = WIB.art ? WIB.art('sacr-mound.png') : null; // the bottom 14 rows of the nest frame

	function outside(scene) { return scene ? WW + 50 : -50; } // they come and go by the yard's outer edges
	function outward(c) { return c.scene ? 1 : -1; }
	function others(c, api) { return api.critters().filter(function (o) { return o !== c && o.def === def && !o.gone; }); }

	// ------------------------------------------------------------- on foot

	// Task: a stately walk to x. The body goes ahead mostly as one foot takes
	// over from the other. at(x), if given: how high the ground is there.
	function stalk(x, at) {
		var sx, way, moves, scale;
		return {
			start: function (c) {
				sx = c.x;
				way = x > sx ? 1 : -1;
				var far = Math.abs(x - sx), sum = OUT + IN;
				if (far > 2) c.face = way;
				moves = [OUT];
				while (sum + STRIDE[(moves.length - 1) % 2] / 2 < far) {
					var next = STRIDE[(moves.length - 1) % 2];
					moves.push(next);
					sum += next;
				}
				moves.push(IN);
				scale = far / sum;
			},
			run: function (c, t) {
				var step = t / STEP, gone = moves.reduce(function (sum, d, i) { return sum + d * ease((step - i + 0.42) / 0.84); }, 0);
				c.x = sx + way * gone * scale;
				if (at) c.y = at(c.x);
				c.frame = Math.floor(step) % 2 ? 'walk_b' : 'walk_a';
				if (step < moves.length - 0.5) return false;
				c.x = x;
				c.frame = 'stand';
				return true;
			}
		};
	}

	function walkTo(c, x, api) {
		c.goal = x;
		if (Math.abs(x - c.x) > 3) c.push(stalk(x));
		c.push(api.pose('stand', rand(0.5, 1.2)));
	}

	// somewhere with elbow room for the other one
	function goodPlace(c, api) {
		var lawn = LAWN[c.scene], best = lawn[0], most = -1;
		var flock = others(c, api).filter(function (o) { return o.scene === c.scene; });
		for (var i = 0; i < 10; i++) {
			var x = rand(lawn[0], lawn[1]);
			var room = flock.reduce(function (least, o) { return Math.min(least, Math.abs(o.goal - x)); }, ELBOW);
			if (room > most) { best = x; most = room; }
		}
		return best;
	}

	function probe(c, api) {
		c.push(api.pose('probe_a', rand(0.4, 0.8)));
		for (var i = 0, n = Math.floor(rand(2, 6)); i < n; i++) c.push(api.pose('probe_b', rand(0.2, 0.4)), api.pose('probe_a', rand(0.2, 0.6)));
		c.push(api.pose('stand', rand(0.6, 1.4)));
	}
	function look(c, api) { c.push(api.pose('alert', rand(1.2, 2.6)), api.pose('stand', rand(0.6, 1.4))); }
	function rest(c, api) { c.push(api.pose('stand', rand(1, 2.4)), api.pose('blink', 0.18), api.pose('stand', rand(0.8, 2))); }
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
		var SPEED = 66, SETTLE = 0.9, DROP = 18, RUN = 20, sx, sy, dir, tx, dur;
		return {
			start: function (c) {
				sx = c.x;
				sy = c.y = rand(-24, 0);
				dir = c.face = x > sx ? 1 : -1;
				tx = x - dir * RUN;
				dur = Math.abs(tx - sx) / SPEED;
			},
			run: function (c, t) {
				if (t < dur) {
					var p = t / dur;
					c.x = sx + (tx - sx) * p;
					c.y = sy + (GROUND - DROP - BODY - sy) * Math.pow(p, 1.4);
					c.frame = p < 0.35 ? BEAT[Math.floor(t / BEAT_TIME) % 4] : 'glide';
					return false;
				}
				var q = Math.min(1, (t - dur) / SETTLE);
				c.x = tx + dir * RUN * q * (2 - q);
				c.y = GROUND - DROP * (1 - q) * (1 - q);
				c.frame = 'land';
				return q >= 1;
			}
		};
	}

	// A leap off the ground, then slow wingbeats up and away.
	function flyOff() {
		var PUSH = 0.4, sx, dir;
		return {
			start: function (c) {
				sx = c.x;
				dir = c.face = outward(c);
			},
			run: function (c, t) {
				var u = t - PUSH;
				if (u < 0) {
					c.x = sx + dir * 14 * t;
					c.hopY = LEAP - 24 * t / PUSH;
					c.frame = 'dance_leap';
					return false;
				}
				c.hopY = 0;
				c.x = sx + dir * (5.6 + (u < 2 ? 24 * u + 11 * u * u : 92 + 68 * (u - 2))); // picks up speed for two seconds
				c.y = GROUND - BODY - 14 - 20 * u;
				c.frame = BEAT[Math.floor(u / BEAT_TIME) % 4];
				return Math.abs(c.x - sx) > Math.abs(outside(c.scene) - sx) + 10;
			}
		};
	}

	// ------------------------------------------------------------ the dance

	var LEAP = 16; // the feet in the leaping frame are this far up already

	// up on spread wings and down again
	function leap() {
		return {
			run: function (c, t) {
				var p = Math.min(1, t / 0.6);
				c.frame = 'dance_leap';
				c.hopY = LEAP - (LEAP + 7) * Math.sin(Math.PI * p);
				if (p < 1) return false;
				c.hopY = 0;
				return true;
			}
		};
	}

	// picks up a twig (or a reed) and flings it: then(c), if given, as it goes
	function toss(c, api, then) {
		c.push(api.pose('probe_b', rand(0.3, 0.5)), api.pose('toss', 0.35), api.call(function (b) {
			api.particle({ x: b.x + b.face * 42, y: b.y - 80, vx: b.face * rand(10, 26), vy: -rand(14, 26), w: 4, color: '#78543a', floor: then ? NEST.y - 8 : GROUND - 1, life: 2.6 });
			if (then) then(b);
		}), api.pose('alert', rand(0.3, 0.5)));
	}

	var MOVES = [
		function (c, api) { c.push(api.pose('dance_wings', rand(0.4, 0.8))); },
		function (c, api) { c.push(api.pose('dance_bow', rand(0.4, 0.8)), api.pose('dance_wings', rand(0.2, 0.4))); },
		function (c, api) { c.push(api.pose('dance_wings', 0.2), leap(), api.pose('dance_wings', 0.2)); if (chance(0.4)) c.push(leap(), api.pose('dance_wings', 0.2)); },
		function (c, api) { toss(c, api); }
	];
	function dance(c, api) {
		var next = pick(MOVES.filter(function (m) { return m !== c.lastMove; }));
		c.lastMove = next;
		next(c, api);
		c.push(api.pose('stand', rand(0.12, 0.4)));
	}

	// ------------------------------------------------------------- the nest

	// The way from the bank to the top of the heap: down into the water and up again.
	function wade(x) {
		var into = ease((NEST.bank - 6 - x) / 20), up = ease((NEST.x + 42 - x) / 26);
		return GROUND + into * 13 - up * 9;
	}

	// Task: folds her legs under her (way 1), or gets up (-1). The heap hides
	// whatever is lower than its rim.
	function settle(way) {
		var DUR = 1.3, DOWN = NEST.y + 25; // where her feet would be if she sat with straight legs
		return {
			run: function (c, t) {
				var p = Math.min(1, t / DUR), top = wade(NEST.x);
				c.within = [[c.x - 90, -Y.OY, 180, Y.OY + NEST.y - NEST.rim]];
				c.frame = 'stand';
				c.y = top + (DOWN - top) * ease(way > 0 ? p : 1 - p);
				if (p < 1) return false;
				c.within = null;
				c.y = way > 0 ? NEST.y : top;
				c.frame = way > 0 ? 'nest' : 'stand';
				return true;
			}
		};
	}

	// One reed after the other from the bank until it's high enough; then she
	// tries it out.
	function build(c, api) {
		var n = c.nest;
		if (Math.abs(c.x - NEST.bank) > 1) { walkTo(c, NEST.bank, api); return; }
		c.push(api.faceTo(-1));
		if (n.reeds < n.wanted) {
			toss(c, api, function () { n.reeds++; });
			return;
		}
		c.push(api.pose('alert', 0.8), stalk(NEST.x, wade), api.pose('stand', 0.6), api.pose('probe_a', 0.7), api.pose('stand', 0.4), settle(1));
		for (var i = 0; i < 5; i++) c.push(api.pose('nest', rand(2.5, 4.5)), api.pose('nest_blink', i % 2 ? 0.2 : rand(0.6, 1.6)));
		c.push(api.pose('nest', 1.5), settle(-1), api.pose('alert', rand(0.8, 1.4)), stalk(NEST.bank, wade), api.call(function (b) {
			b.y = GROUND;
			b.nest = null;
			b.visits = 1;
		}), api.pose('stand', 0.6));
	}

	// ----------------------------------------------------- who comes along

	function setCoat(c, api) { api.setSex(c, chance(Y.season() === 'fall' ? 0.2 : 0.65) ? 'rusty' : 'gray'); }

	// often another one, or in summer a colt or two
	function bringCompany(c, api) {
		c.settled = true;
		if (others(c, api).length) return;
		if (Y.season() === 'summer' && chance(0.6)) { c.brood = newBrood(c); return; }
		if (api.full(1) || api.countOf(def) >= api.maxOf(def) || chance(0.35)) return;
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
		c.y = GROUND;
		c.frame = 'stand';
	}

	function newBrood(c) {
		var list = [];
		for (var i = 0, n = pick([1, 2, 2]); i < n; i++) list.push({ x: c.x - c.face * (32 + i * 20), face: c.face, t: rand(0, 1), pecks: rand(0.5, 2) });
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
		if (c.nest) { build(c, api); return; }
		if (c.dancing) { dance(c, api); return; }
		if (c.stand) { // for a scene: over there, and wait for the other one
			if (Math.abs(c.x - c.stand) > 2) walkTo(c, c.stand, api);
			else c.push(api.faceTo(c.looks), api.pose(pick(['stand', 'alert']), 0.4));
			return;
		}
		if (c.visits-- <= 0) { api.leave(c); return; }
		api.doOne(c, [[4, probe], [1.5, look], [1.5, rest], [1, preen], [2, wander], [0.3, function () { bugle(c, api, 2); }]]);
	}

	// off, and the other one soon after
	function leave(c, api) {
		others(c, api).forEach(function (o) { if (!o.nest && !o.stand) o.visits = 0; });
		if (c.brood || chance(0.4)) {
			// all of them out of sight
			c.push(stalk(outside(c.scene) + (c.brood ? outward(c) * 60 : 0)), api.call(api.gone));
			return;
		}
		c.push(api.faceTo(outward(c)), api.pose('alert', rand(0.5, 1)), flyOff(), api.call(api.gone));
	}

	// ------------------------------------------------------------ the bird

	WIB.addAmbience({
		update: function (dt, api) {
			api.critters().forEach(function (c) {
				if (c.def !== def || !c.brood) return;
				api.followOn(c, c.brood, [34, 20], 34, dt);
				c.brood.forEach(function (g) {
					if ((g.pecks -= dt) < -0.5) g.pecks = rand(0.6, 3);
				});
			});
		}
	});

	var FEET = [38, 84], COLT = [12, 24];
	var def = {
		code: 'sacr',
		name: 'Sandhill Crane',
		url: 'https://www.inaturalist.org/taxa/508048-Antigone-canadensis',
		sheet: 'sacr.png',
		w: 96, h: 84,
		sexes: ['gray', 'rusty'], // coats, not sexes
		// the colts, small ones in the corner of the cell, are only in the first row
		frames: ['stand', 'blink', 'alert', 'walk_a', 'walk_b', 'probe_a', 'probe_b', 'bugle', 'preen', 'toss',
			'dance_wings', 'dance_bow', 'dance_leap', 'nest', 'nest_blink', 'up', 'mid', 'down', 'glide', 'land',
			'colt_walk_a', 'colt_walk_b', 'colt_peck'],
		// between the feet; mid-body in the air
		anchor: {
			stand: FEET, blink: FEET, alert: FEET, walk_a: FEET, walk_b: FEET, probe_a: FEET, probe_b: FEET, bugle: FEET, preen: FEET, toss: FEET,
			dance_wings: FEET, dance_bow: FEET, dance_leap: FEET, nest: FEET, nest_blink: FEET,
			up: [46, 54], mid: [46, 48], down: [46, 26], glide: [46, 34], land: [42, 80],
			colt_walk_a: COLT, colt_walk_b: COLT, colt_peck: COLT
		},
		thumb: 'stand',
		waterline: SURFACE, // in the pond, its feet are out of sight
		kit: 'walker',
		fearless: true, // it's the tallest thing on the lawn
		avoids: ['gbhe', 'cago', 'witu'], // one kind of big bird at a time
		layer: -1, // the small ones go in front
		when: { seasons: ['spring', 'summer', 'fall'], times: ['dawn', 'day', 'dusk'], weight: 0.5, max: 2 },
		init: function (c) {
			c.scene = Y.view.scene;
			c.onFoot = chance(0.6);
			c.visits = Math.floor(rand(6, 11));
			setCoat(c, WIB.api);
			enter(c, 0);
		},
		decide: decide,
		leave: leave,
		drawExtra: function (ctx, c, box, api) {
			if (c.says) Y.spell(ctx, c.says, c.face > 0 ? c.x + 35 : c.x - 34 - c.says.length * 4, c.y - 85, '#5a3420');
			(c.brood || []).forEach(function (g) {
				var frame = g.moving ? (Math.floor(g.t / 0.16) % 2 ? 'colt_walk_b' : 'colt_walk_a') : g.pecks < 0 ? 'colt_peck' : 'colt_walk_b';
				api.drawFrame(ctx, def, frame, g.x, GROUND, g.face);
			});
		},
		still: function (api, make) {
			var a = make();
			a.x = 104; a.y = GROUND; a.face = 1; a.frame = 'stand';
			return [a];
		}
	};
	WIB.addSpecies(def);

	// -------------------------------------------------------------- scenes

	// One for a scene, called in from the edge if it isn't here yet.
	function cast(scene, api, not) {
		var c = api.cast(api.species('sacr'), function (o) { return o !== not && !o.brood && !o.nest; });
		if (!c) return null;
		c.settled = true; // nobody else comes along
		c.visits = Math.max(c.visits, 4);
		c.scene = scene;
		if (!c.landed) {
			c.onFoot = true;
			enter(c, not ? ELBOW : 0);
		}
		return c;
	}

	// Two of them side by side or face to face. on(s, c): what they do once both
	// are there, for secs seconds.
	function pair(o) {
		WIB.addEvent({
			name: o.name,
			critter: 'sacr',
			scene: 1,
			when: { seasons: o.seasons, times: ['dawn', 'day', 'dusk'] },
			every: o.every,
			start: function (api) {
				var a = cast(1, api), b = a && cast(1, api, a);
				if (!b) return { over: true };
				// whoever is further left stays there
				var birds = a.x < b.x ? [a, b] : [b, a];
				birds.forEach(function (c, i) { c.stand = o.at[i]; c.looks = o.looks[i]; });
				return { birds: birds, t: 0, on: 0 };
			},
			update: function (s, dt, api) {
				if (s.over) return true;
				s.t += dt;
				var lost = s.birds.some(function (c) { return c.gone || c.leaving; });
				if (!s.on && s.birds.every(function (c) { return c.landed && Math.abs(c.x - c.stand) < 2 && c.face === c.looks; })) {
					s.on = s.t;
					s.birds.forEach(function (c, i) { o.start(c, api, i); });
				}
				if (!lost && s.t < 60 && (!s.on || s.t < s.on + o.secs)) return false;
				s.birds.forEach(function (c, i) {
					c.stand = null;
					c.dancing = false;
					if (s.on && !lost && o.after) o.after(c, api, i);
				});
				return true;
			}
		});
	}

	// She gives two calls to each of his.
	function unison(c, api, i) {
		c.clear();
		c.push(api.wait(i * 0.4));
		bugle(c, api, i ? 5 : 3);
	}

	pair({
		name: 'The cranes dance', seasons: ['spring'], every: [250, 600],
		at: [W + 126, W + 208], looks: [1, -1], secs: 16,
		start: function (c, api) { c.clear(); c.dancing = true; },
		after: function (c, api, i) { c.push(api.call(function (b) { unison(b, api, i); })); }
	});
	pair({
		name: 'Two cranes call', seasons: ['spring', 'summer', 'fall'], every: [250, 600],
		at: [W + 142, W + 192], looks: [1, 1], secs: 6,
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

	// The heap grows with every reed she throws on it, and once she is done with
	// it, it slowly goes back to the pond.
	WIB.addEvent({
		name: 'A crane tries out her nest',
		critter: 'sacr',
		scene: 1,
		when: { seasons: ['spring'], times: ['dawn', 'day', 'dusk'] },
		every: [300, 700],
		start: function (api) {
			var c = cast(1, api);
			if (!c) return { over: true };
			c.stand = null;
			c.goal = NEST.bank;
			if (!c.landed) c.stand = NEST.bank;
			// she wants the pond to herself
			api.critters().forEach(function (o) {
				if (def.avoids.indexOf(o.def.code) < 0 || o.leaving || Y.sceneOf(o.x) !== 1) return;
				o.clear();
				api.leave(o);
			});
			c.nest = { reeds: 0, wanted: 5 };
			return { bird: c, nest: c.nest, high: 0, t: 0 };
		},
		update: function (s, dt) {
			if (s.over) return true;
			s.t += dt;
			var c = s.bird;
			if (c.stand === NEST.bank && c.landed) c.stand = null;
			if ((c.gone || c.leaving || c.nest !== s.nest || s.t > 110) && !s.done) {
				s.done = true;
				if (c.nest === s.nest && !c.within && c.y === GROUND) c.nest = null; // it took too long
			}
			var want = s.done ? 0 : 14 * s.nest.reeds / s.nest.wanted;
			s.high += Math.max(-1.2 * dt, Math.min(5 * dt, want - s.high));
			return s.done && s.high <= 0;
		},
		draw: function (ctx, s) {
			var rows = Math.min(14, Math.round(s.high || 0));
			if (!rows || !moundArt || !moundArt.naturalWidth) return;
			ctx.translate(NEST.x + 38, NEST.y - rows); // facing left, like her
			ctx.scale(-1, 1);
			ctx.drawImage(moundArt, 0, 0, 96, rows, 0, 0, 96, rows);
		}
	});

	// Two or three on their way somewhere, high up, with a call now and then.
	WIB.addEvent({
		name: 'Cranes pass over',
		critter: 'sacr',
		behindOak: true,
		when: { seasons: ['spring', 'summer', 'fall'], times: ['dawn', 'day', 'dusk'] },
		every: [250, 600],
		start: function (api) {
			if (!api.species('sacr')) return { over: true };
			var dir = pick([-1, 1]), left = Y.view.scene * W, n = pick([2, 2, 3]), birds = [];
			for (var i = 0; i < n; i++) birds.push({ dx: -dir * i * rand(74, 90), y: rand(-16, -10) + (i % 2) * 12, t: rand(0, 1) });
			return { dir: dir, left: left, x: left + (dir > 0 ? -50 : W + 50), t: 0, birds: birds, calls: rand(1, 3) };
		},
		update: function (s, dt) {
			if (s.over) return true;
			s.t += dt;
			s.x += s.dir * 52 * dt;
			if ((s.calls -= dt) < -0.9) s.calls = rand(1.5, 4);
			var last = s.x + s.birds[s.birds.length - 1].dx;
			return s.dir > 0 ? last > s.left + W + 50 : last < s.left - 50;
		},
		draw: function (ctx, s, api) {
			if (s.over) return;
			s.birds.forEach(function (b, i) {
				// a few slow beats, then a long glide; wings out of the way over the feeder
				var x = s.x + b.dx, y = b.y + Math.sin(s.t * 0.7 + i * 2) * 2, t = (s.t + b.t) % 4.6;
				var frame = t < 2.72 && Math.abs(x - Y.FEEDER_X) > 60 ? BEAT[Math.floor(t / BEAT_TIME) % 4] : 'glide';
				api.drawFrame(ctx, def, frame, x, y, s.dir);
				if (!i && s.calls < 0) Y.spell(ctx, CALL, s.dir > 0 ? x + 46 : x - 46 - CALL.length * 4, y - 14, '#5a3420');
			});
		}
	});
})();
