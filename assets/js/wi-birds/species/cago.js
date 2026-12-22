/*
 * WI Birds species: Canada Goose (CAGO).
 *
 * Spring and fall. Comes in low over the garden, skids down on the pond,
 * and swims, dabbles and preens; climbs out to graze by the food pile, and
 * runs along the water to take off. In spring a goose may instead walk in
 * with a string of goslings, and since they can't fly yet, walk out again.
 * Geese stand their ground: hawks and owls don't scare them. Flocks pass
 * over high up in a V.
 */
(function () {
	'use strict';

	var WIB = window.WIBirds;
	if (!WIB || !WIB.addSpecies) return;
	var Y = WIB.yard;
	var W = Y.W, GROUND = Y.GROUND;
	var rand = Y.rand, chance = Y.chance, pick = Y.pick;

	var LANES = [138, 142]; // water lines, one goose to each
	var SWIM = [[W + 62, W + 146], [W + 108, W + 140]]; // the nearer lane stays clear of the frog's lily pad
	var BANK = W + 188, SHORE = W + 148; // where it steps out, and the water in front of that
	var GRASS = [W + 190, W + 250];
	var BEAT = ['up', 'mid', 'down', 'mid'];
	// how far the body rides above the anchor: flying 0, on the water, standing
	var AFLOAT = 6, ASTRIDE = 17;

	function onWater(x) { return x > W + 36 && x < W + 172; }

	function spray(c, api, n) {
		for (var i = 0; i < n; i++) {
			api.particle({
				x: c.x + rand(-14, 14), y: c.y, vx: rand(-18, 18), vy: rand(-36, -12),
				color: chance(0.5) ? '#84b6d6' : '#cfe8f6', floor: c.y + 1, life: rand(0.3, 0.6)
			});
		}
	}

	// ---------------------------------------------------------------- tasks

	// In on a long slant, then feet out, skidding to a stop on the pond.
	function splashDown(api, x, y) {
		var SPEED = 95, SKID = 40, sx, sy, dir, tx, dur, wet = 0;
		return {
			start: function (c) {
				sx = c.x;
				sy = c.y;
				dir = x > sx ? 1 : -1;
				c.face = dir;
				tx = x - dir * SKID;
				dur = Math.abs(tx - sx) / SPEED;
			},
			run: function (c, t) {
				if (t < dur) {
					var p = t / dur;
					c.x = sx + (tx - sx) * p;
					c.y = sy + (y - 14 - sy) * (1 - (1 - p) * (1 - p) * (1 - 0.3 * p));
					c.frame = p < 0.55 ? BEAT[Math.floor(t / 0.1) % 4] : 'glide';
					return false;
				}
				var q = Math.min(1, (t - dur) / (2 * SKID / SPEED));
				c.x = tx + dir * SKID * (2 * q - q * q);
				c.y = y + 5 * q * q;
				c.frame = 'land';
				if (t - wet > 0.05) { wet = t; spray(c, api, 3); }
				if (q < 1) return false;
				c.y = y;
				c.frame = 'swim';
				spray(c, api, 8);
				return true;
			}
		};
	}

	// Run, flapping, along the water or the grass, then up and off the edge.
	function takeOff(api) {
		var sx, sy, dir, wet, last = 0;
		return {
			start: function (c) {
				wet = onWater(c.x);
				dir = c.x > W + 120 ? -1 : 1; // the long way gives it room to climb
				if (!wet) dir = 1;
				c.face = dir;
				sx = c.x;
				sy = c.y - (wet ? AFLOAT : ASTRIDE);
			},
			run: function (c, t) {
				c.x = sx + dir * (t < 1.2 ? 40 * t * t : 57.6 + 96 * (t - 1.2));
				c.y = sy - (t < 0.7 ? 0 : 26 * (t - 0.7) * Math.min(1.6, t - 0.2));
				c.frame = BEAT[Math.floor(t / 0.09) % 4];
				if (wet && t < 0.9 && t - last > 0.06) {
					last = t;
					var water = { x: c.x, y: sy + AFLOAT };
					spray(water, api, 3);
				}
				return c.x > Y.WW + 30 || c.x < W - 30 || c.y < -Y.OY - 30;
			}
		};
	}

	function swim(x, y) {
		var sx, sy, dur;
		return {
			start: function (c) {
				sx = c.x;
				sy = c.y;
				dur = Math.max(0.2, Math.abs(x - sx) / 11);
				if (Math.abs(x - sx) > 1) c.face = x > sx ? 1 : -1;
			},
			run: function (c, t) {
				var p = Math.min(1, t / dur);
				c.x = sx + (x - sx) * p;
				c.y = sy + (y - sy) * p;
				c.frame = 'swim';
				return p >= 1;
			}
		};
	}

	// A flap and a hop over the stone rim, in or out.
	function hopTo(api, x, y) {
		var sx, sy;
		return {
			start: function (c) {
				sx = c.x;
				sy = c.y;
				c.face = x > sx ? 1 : -1;
				if (onWater(sx)) spray(c, api, 6);
			},
			run: function (c, t) {
				var p = Math.min(1, t / 0.6);
				c.x = sx + (x - sx) * p;
				c.y = sy + (y - sy) * p - Math.sin(Math.PI * p) * 9;
				c.frame = 'land';
				if (p < 1) return false;
				c.y = y;
				c.frame = onWater(x) ? 'swim' : 'stand';
				if (onWater(x)) spray(c, api, 8);
				return true;
			}
		};
	}

	function walkTo(c, api, from, to) {
		c.push(api.walk(to - from, 15, ['walk_a', 'stand', 'walk_b', 'stand'], 0.17), api.pose('stand', 0.3));
	}

	// ------------------------------------------------------------ what it does

	function honk(c, api) {
		var n = Math.floor(rand(1, 4));
		for (var i = 0; i < n; i++) c.push(api.pose('honk', 0.28), api.pose('stand', 0.22));
	}

	function onPond(c, api) {
		var lane = SWIM[c.lane], x = rand(lane[0], lane[1]), r = Math.random();
		// leave the other goose some room
		var other = api.critters().filter(function (o) { return o !== c && o.def === c.def && onWater(o.x); })[0];
		if (other && Math.abs(x - other.x) < 40) x = lane[0] + lane[1] - x;
		c.push(swim(x, LANES[c.lane]));
		if (r < 0.35) c.push(api.pose('swim_low', rand(0.8, 1.6)), api.pose('swim', rand(0.6, 1.5)));
		else if (r < 0.65) c.push(api.pose('preen', rand(1.4, 3)), api.pose('swim', rand(0.4, 1)));
		else if (r < 0.9 && !c.brood) {
			c.push(api.pose('swim_low', 0.3), api.pose('dabble', rand(1.2, 2.4)), api.call(function (b) { spray(b, api, 4); }), api.pose('swim', rand(0.6, 1.2)));
		} else c.push(api.pose('swim', rand(1, 2.5)));
	}

	function onGrass(c, api) {
		var x = rand(GRASS[0], GRASS[1]);
		walkTo(c, api, c.x, x);
		if (chance(0.25)) { honk(c, api); return; }
		var bites = Math.floor(rand(5, 12));
		for (var i = 0; i < bites; i++) c.push(api.pose('graze_a', 0.22), api.pose('graze_b', 0.18));
		c.push(api.pose('stand', rand(0.6, 1.4)), api.pose('blink', 0.13), api.pose('stand', rand(0.3, 1)));
		if (chance(0.2)) c.push(api.pose('front', rand(0.8, 1.6)));
	}

	function ashore(c, api) {
		c.push(swim(SHORE, LANES[c.lane]), hopTo(api, BANK, GROUND), api.pose('stand', 0.5));
	}

	function decide(c, api) {
		if (!c.landed) {
			c.landed = true;
			if (c.brood) {
				walkTo(c, api, c.x, BANK);
				c.push(hopTo(api, SHORE, LANES[c.lane]));
				return;
			}
			var lane = SWIM[c.lane];
			c.push(splashDown(api, c.face < 0 ? rand(lane[0], lane[0] + 20) : rand(W + 108, lane[1]), LANES[c.lane]), api.pose('swim', rand(0.6, 1.4)));
			if (!c.mate && !api.full() && api.countOf(c.def) < api.maxOf(c.def) && chance(0.5)) {
				var m = api.spawn(c.def); // they usually come in twos
				m.mate = true;
				m.brood = null;
				m.x = c.x - c.face * 60;
				m.y = c.y - 12;
				m.face = c.face;
			}
			return;
		}
		if (--c.visits < 0) { api.leave(c); return; }
		if (onWater(c.x)) {
			if (c.swims > 1 && chance(0.4)) ashore(c, api);
			else onPond(c, api);
			c.swims++;
		} else if (chance(0.35)) {
			c.swims = 0;
			walkTo(c, api, c.x, BANK);
			c.push(hopTo(api, SHORE, LANES[c.lane]));
		} else {
			onGrass(c, api);
		}
	}

	function leave(c, api) {
		if (c.brood) {
			// they can't fly yet: out past the garden on foot
			if (onWater(c.x)) ashore(c, api);
			c.push(api.call(function (b) { walkTo(b, api, b.x, Y.WW + 85); b.push(api.call(api.gone)); }));
			return;
		}
		if (!onWater(c.x)) honk(c, api);
		c.push(takeOff(api), api.call(api.gone));
	}

	// ------------------------------------------------------------- goslings

	function newBrood(c) {
		var list = [];
		for (var i = 0, n = Math.floor(rand(3, 6)); i < n; i++) list.push({ x: c.x + 24 + i * 10, y: c.y, face: -1, t: i * 0.13, moving: false });
		return list;
	}

	// single file, each keeping up with the one in front
	function followOn(c, dt) {
		var x = c.x, y = c.y, gap = 25;
		c.brood.forEach(function (g) {
			var dx = x - g.x, far = Math.abs(dx) - gap;
			g.moving = far > 0.5;
			if (g.moving) {
				g.x += (dx > 0 ? 1 : -1) * Math.min(far, 22 * dt);
				g.face = dx > 0 ? 1 : -1;
				g.t += dt;
			}
			var line = onWater(g.x) ? LANES[c.lane] + 2 : GROUND;
			g.y += Math.max(-24 * dt, Math.min(24 * dt, line - g.y));
			x = g.x;
			y = g.y;
			gap = 11;
		});
	}

	var def = {
		code: 'cago',
		name: 'Canada Goose',
		url: 'https://www.inaturalist.org/taxa/7089-Branta-canadensis',
		sheet: 'cago.png',
		w: 52, h: 44,
		frames: ['stand', 'blink', 'walk_a', 'walk_b', 'graze_a', 'graze_b', 'honk', 'swim', 'swim_low', 'preen', 'dabble',
			'up', 'mid', 'down', 'glide', 'land', 'front',
			// small ones in the corner of the cell: 18x10 for the V, 16x12 goslings
			'far_up', 'far_mid', 'far_down', 'far_glide', 'gosling_walk_a', 'gosling_walk_b', 'gosling_swim'],
		// feet on the ground; the water line when swimming; the body line in flight
		anchor: {
			stand: [25, 44], blink: [25, 44], walk_a: [25, 44], walk_b: [25, 44], graze_a: [25, 44], graze_b: [25, 44],
			honk: [25, 44], swim: [24, 36], swim_low: [24, 36], preen: [24, 36], dabble: [24, 36],
			up: [25, 33], mid: [25, 33], down: [25, 14], glide: [25, 24], land: [25, 40], front: [26, 44],
			far_up: [9, 5], far_mid: [9, 5], far_down: [9, 5], far_glide: [9, 5],
			gosling_walk_a: [8, 12], gosling_walk_b: [8, 12], gosling_swim: [8, 10]
		},
		kit: 'flier',
		scene: 1,
		fearless: true, // nothing in this yard argues with a goose
		when: { seasons: ['spring', 'fall'], times: ['dawn', 'day', 'dusk'], weight: 0.6, max: 2 },
		init: function (c) {
			var other = WIB.api.critters().filter(function (o) { return o !== c && o.def === c.def && !o.gone; })[0];
			c.swims = 0;
			c.lane = other ? 1 - other.lane : 0;
			c.visits = Math.floor(rand(4, 9));
			c.face = chance(0.7) ? -1 : 1;
			c.x = c.face < 0 ? Y.WW + 30 : W - 30;
			c.y = rand(-20, 10);
			c.frame = 'up';
			if (Y.season() === 'spring' && !(other && other.brood) && chance(0.4)) {
				c.x = Y.WW + 30;
				c.y = GROUND;
				c.face = -1;
				c.frame = 'stand';
				c.brood = newBrood(c);
			}
		},
		decide: decide,
		leave: leave,
		drawExtra: function (ctx, c) {
			(c.brood || []).forEach(function (g) {
				drawFrame(ctx, onWater(g.x) ? 'gosling_swim' : g.moving && Math.floor(g.t / 0.14) % 2 ? 'gosling_walk_b' : 'gosling_walk_a', g.x, g.y, g.face);
			});
		},
		still: function (api, make) {
			var a = make();
			a.brood = null;
			a.x = W + 122; a.y = LANES[0]; a.frame = 'swim'; a.face = 1;
			return [a];
		}
	};
	WIB.addSpecies(def);

	WIB.addAmbience({
		update: function (dt, api) {
			api.critters().forEach(function (c) { if (c.def === def && c.brood) followOn(c, dt); });
		}
	});

	// one frame straight from the atlas (goslings and far birds)
	function drawFrame(ctx, frame, x, y, face, alpha) {
		var w = def.w, h = def.h, i = def.frames.indexOf(frame), a = def.anchor[frame];
		ctx.save();
		ctx.globalAlpha = alpha || 1;
		ctx.translate(Math.round(x), Math.round(y));
		ctx.scale(face, 1);
		ctx.drawImage(def.sprite.image, i * w, 0, w, h, -a[0], -a[1], w, h);
		ctx.restore();
	}

	// ------------------------------------------------------- geese in a V

	WIB.addEvent({
		name: 'Geese in a V',
		critter: 'cago',
		behindOak: true,
		when: { seasons: ['spring', 'fall'], times: ['dawn', 'day', 'dusk'] },
		every: [180, 480],
		start: function (api) {
			if (!api.species('cago')) return { over: true };
			var dir = pick([-1, 1]), n = pick([5, 7, 9]), left = Y.view.scene * W; // over the scene on screen
			var s = { dir: dir, left: left, x: left + (dir > 0 ? -20 : W + 20), y: rand(-20, -8), t: 0, birds: [] };
			for (var i = 0; i < n; i++) {
				var rank = Math.ceil(i / 2), arm = i % 2 ? 1 : -1;
				// seen from below and to the side, so the far arm is flatter; never quite even
				s.birds.push({ dx: -dir * (rank * 17 + rand(-2, 2)), dy: rank * (arm > 0 ? 7 : -4) + rand(-1, 1), t: rand(0, 1), sway: rand(0, 6) });
			}
			s.tail = Math.ceil(n / 2) * 17 + 30;
			return s;
		},
		update: function (s, dt) {
			if (s.over) return true;
			s.t += dt;
			s.x += s.dir * 30 * dt;
			return s.dir > 0 ? s.x > s.left + W + s.tail : s.x < s.left - s.tail;
		},
		draw: function (ctx, s) {
			if (s.over) return;
			s.birds.forEach(function (b) {
				var k = Math.floor((s.t + b.t) / 0.13) % 4;
				drawFrame(ctx, 'far_' + BEAT[k], s.x + b.dx, s.y + b.dy + Math.sin(s.t * 0.8 + b.sway) * 1.2, s.dir, 0.85);
			});
		}
	});
})();
