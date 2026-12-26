/*
 * WI Birds species: Great Blue Heron (GBHE).
 *
 * The tallest bird in the yard, spring through fall (its pond is frozen in
 * winter). Rows in from the right on slow wings, drops its long legs and
 * wades. Mostly it stands. It snoozes on one leg, preens, and suns itself
 * with its wings held like two shields. When a bullfrog (bufr.js) sits on
 * the big lily pad it stalks over one slow step at a time, coils its neck
 * and strikes. The frog is nearly always faster; the minnows it fishes for in
 * between mostly aren't. Leaves with a grumpy croak.
 */
(function () {
	'use strict';

	var WIB = window.WIBirds;
	if (!WIB || !WIB.addSpecies) return;
	var Y = WIB.yard;
	var W = Y.W;
	var rand = Y.rand, chance = Y.chance, pick = Y.pick;

	var FLOOR = 144; // where its feet are, on the bottom of the pond (yard y)
	var SURFACE = 139; // and the water above them
	var WADE = [W + 104, W + 146]; // where it wades
	var REACH = 42; // from its feet to its bill tip, at full stretch
	var HUNT_X = Y.SPOTS.lilyPad.x + REACH + 2; // facing left, its strike lands on the big lily pad
	var CATCHES = { frog: 0.15, minnow: 0.7 }; // how often it gets one
	var FISHING = [W + 126, WADE[1]]; // facing left from here, its strike lands in open water
	var BEAT = ['up', 'mid', 'down', 'mid'], BEAT_TIME = 0.16;
	var BODY = 27; // flying frames hang from the body, this far above the feet

	var splashArt = WIB.art ? WIB.art('gbhe-splash.png') : null; // 3 cells of 20 x 9
	var rippleArt = WIB.art ? WIB.art('gbhe-ripple.png') : null; // 2 cells of 16 x 3

	function spray(api, x, n) {
		for (var i = 0; i < n; i++) {
			api.particle({
				x: x + rand(-8, 8), y: SURFACE, vx: rand(-18, 18), vy: rand(-34, -12),
				color: chance(0.5) ? '#84b6d6' : '#cfe8f6', floor: SURFACE + 2, life: rand(0.3, 0.6)
			});
		}
	}

	// ---------------------------------------------------------------- flying

	// In on slow wings, a long glide, then legs down and wings wide.
	function flyIn(x, api) {
		var SPEED = 62, SETTLE = 0.9, DROP = 16, sx, sy, dir, tx, dur, wet = false;
		return {
			start: function (c) {
				sx = c.x;
				sy = c.y;
				dir = c.face = x > sx ? 1 : -1;
				tx = x - dir * 18;
				dur = Math.abs(tx - sx) / SPEED;
			},
			run: function (c, t) {
				if (t < dur) {
					var p = t / dur;
					c.x = sx + (tx - sx) * p;
					c.y = sy + (FLOOR - DROP - BODY - sy) * Math.pow(p, 1.4);
					c.frame = p < 0.6 ? BEAT[Math.floor(t / BEAT_TIME) % 4] : 'glide';
					return false;
				}
				var q = Math.min(1, (t - dur) / SETTLE);
				c.x = tx + dir * 18 * q * (2 - q);
				c.y = FLOOR - DROP * (1 - q) * (1 - q);
				c.frame = 'land';
				if (!wet && c.y > SURFACE) { wet = true; spray(api, c.x, 10); }
				if (q < 1) return false;
				c.aloft = false;
				c.frame = 'stand';
				return true;
			}
		};
	}

	// A push off the bottom, then a slow climb away, legs trailing.
	function flyOff(dir, api) {
		var RISE = 14, push, away, sx, sy, dripped;
		return {
			start: function (c) {
				push = c.aloft ? 0 : 0.35; // called off before it ever landed: already flying
				away = !push;
				dripped = 0;
				sx = c.x;
				sy = c.y;
				c.face = dir;
				c.aloft = true;
				if (push) spray(api, c.x, 8);
			},
			run: function (c, t) {
				if (t < push) {
					c.frame = 'launch';
					c.x = sx + dir * 14 * t;
					c.y = FLOOR - RISE * t / push;
					return false;
				}
				if (!away) {
					away = true;
					sx = c.x;
					sy = FLOOR - RISE - BODY;
				}
				var u = t - push;
				c.x = sx + dir * (u < 2 ? 25 * u + 11 * u * u : 94 + 69 * (u - 2)); // picks up speed for two seconds
				c.y = sy - 20 * u;
				c.frame = BEAT[Math.floor(u / BEAT_TIME) % 4];
				if (push && u < 1 && u - dripped > 0.12) { // water off its toes
					dripped = u;
					api.particle({ x: c.x - dir * 30, y: c.y + 5, vx: dir * 10, vy: 0, color: '#cfe8f6', floor: SURFACE, life: 1 });
				}
				return c.x < -60 || c.x > Y.WW + 60 || c.y < -Y.OY - 40;
			}
		};
	}

	function leave(c, api) {
		var dir = pick([-1, 1]);
		if (!c.aloft) {
			c.push(api.pose('alert', 0.6), api.pose('croak', 0.35), api.pose('stand', 0.15), api.pose('croak', 0.6),
				api.faceTo(dir), api.pose('stand', 0.3), api.pose('crouch', 0.45));
		}
		c.push(flyOff(dir, api), api.call(api.gone));
	}

	// ------------------------------------------------------------ in the pond

	// So slow you'd hardly notice: 3 px a step, half a second each.
	function stalkTo(c, api, x) {
		var dx = Math.round(x - c.x);
		if (Math.abs(dx) > 2) c.push(api.step(dx, 3, ['stalk_1', 'stalk_2', 'stalk_3', 'stalk_4'], 0.5));
		c.push(api.pose('stand', rand(0.4, 1)));
	}

	// the frog on the big lily pad, if it could be reached
	function frogOnPad(api) {
		return api.critters().filter(function (o) {
			return o.def.code === 'bufr' && o.seated && o.spot === 'lilyPad' && !o.leaving && !o.gone && Math.abs(o.x - Y.SPOTS.lilyPad.x) < 2;
		})[0];
	}

	// What it gets, in c.caught: 'frog', 'minnow' or nothing.
	function strike(api) {
		return {
			start: function (c) {
				var frog = frogOnPad(api);
				c.caught = '';
				if (c.school) {
					if (c.wantFish || chance(CATCHES.minnow)) c.caught = 'minnow';
					c.wantFish = false;
				} else if (frog && c.x === HUNT_X && chance(CATCHES.frog)) {
					c.caught = 'frog';
					api.gone(frog);
				} else if (frog) { // off it goes (see bufr.js)
					frog.dodge = true;
					frog.clear();
				}
				if (c.school) c.school.gone = true; // the rest of them dart away
				spray(api, c.x + c.face * REACH, 6);
			},
			run: function (c, t) { c.frame = 'strike'; return t >= 0.4; }
		};
	}

	function shakeOff(api) {
		var x, drops = 0;
		return {
			start: function (c) { x = c.x; },
			run: function (c, t) {
				c.frame = 'shake';
				c.x = t < 0.9 ? x + Math.floor(t / 0.07) % 2 : x;
				if (t > drops * 0.12) {
					drops++;
					api.particle({
						x: x + rand(-20, 20), y: FLOOR - rand(30, 62), vx: rand(-40, 40), vy: rand(-30, 0),
						color: '#cfe8f6', floor: SURFACE, life: rand(0.5, 1)
					});
				}
				return t >= 0.9;
			}
		};
	}

	function goStrike(c, api) {
		c.push(api.pose('look_down', rand(1, 2)), api.pose('coil', rand(1.2, 2.4)), strike(api), api.call(function (b) {
			if (b.caught === 'minnow') {
				// it wriggles, then goes down head first
				for (var i = 0, n = Math.floor(rand(4, 8)); i < n; i++) b.push(api.pose(i % 2 ? 'minnow_b' : 'minnow_a', rand(0.14, 0.24)));
				b.push(api.pose('minnow_toss', 0.4), api.pose('gulp_a', 0.35), api.pose('gulp_b', 0.4),
					api.pose('stand', rand(0.6, 1.2)), api.pose('blink', 0.2), api.pose('stand', rand(0.6, 1.4)));
			} else if (b.caught) {
				// down in one, and a frog-shaped lump goes the long way
				b.push(api.pose('catch', rand(1.2, 1.8)), api.pose('toss', 0.4), api.pose('gulp_a', 0.6), api.pose('gulp_b', 0.7),
					api.pose('stand', 0.8), api.pose('blink', 0.2), api.pose('alert', rand(1, 2)));
			} else {
				b.push(api.pose('miss', 0.9), api.pose('stand', 0.3), shakeOff(api), api.pose('stand', rand(0.8, 1.4)),
					api.pose('blink', 0.2), api.pose('stand', rand(0.6, 1.2)));
			}
			b.push(api.set('hunting', false));
		}));
	}

	function hunt(c, api, frog) {
		c.hunting = true;
		frog.visits = Math.max(frog.visits, 3); // it isn't going anywhere yet
		stalkTo(c, api, HUNT_X);
		c.push(api.faceTo(-1), api.call(function (b) {
			b.x = HUNT_X;
			if (frogOnPad(api)) { goStrike(b, api); return; }
			b.push(api.pose('look_down', 1), api.pose('alert', 1), api.set('hunting', false)); // where did it go?
		}));
	}

	// Minnows in the shallows: it walks up to them and stabs one out of the water.
	function fish(c, api) {
		c.hunting = true;
		stalkTo(c, api, rand(FISHING[0], FISHING[1]));
		c.push(api.faceTo(-1), api.call(function (b) {
			b.school = { x: b.x - REACH, t: 0, gone: false };
			goStrike(b, api);
		}));
	}

	function stand(c, api) {
		c.push(api.pose('stand', rand(1.5, 4)), api.pose('blink', 0.18), api.pose('stand', rand(0.8, 2)));
		if (chance(0.4)) c.push(api.pose('alert', rand(0.8, 2)), api.pose('stand', 0.5));
	}

	// on one leg, neck tucked in, one eye open at first
	function snooze(c, api) {
		c.push(api.pose('hunch', rand(1.5, 3)), api.pose('hunch_blink', 0.25), api.pose('hunch', rand(0.8, 2)));
		for (var i = 0, n = Math.floor(rand(1, 4)); i < n; i++) c.push(api.pose('hunch_blink', rand(2, 5)), api.pose('hunch', rand(0.5, 1.5)));
		c.push(api.pose('alert', rand(0.6, 1.2)), api.pose('stand', rand(0.5, 1)));
	}

	function preen(c, api) {
		for (var i = 0, n = Math.floor(rand(3, 6)); i < n; i++) c.push(api.pose('preen', rand(0.7, 1.4)), api.pose('stand', rand(0.2, 0.6)));
	}

	function decide(c, api) {
		if (!c.landed) {
			c.landed = true;
			c.push(flyIn(rand(W + 120, WADE[1]), api), api.pose('stand', rand(0.8, 1.6)), api.pose('alert', rand(0.6, 1.4)), api.pose('stand', 0.5));
			return;
		}
		var frog = frogOnPad(api);
		if (c.wantFrog) { // the event below
			if (!frog) { c.push(api.pose('stand', 0.8), api.pose(pick(['alert', 'blink']), 0.2)); return; }
			c.wantFrog = false;
			hunt(c, api, frog);
			return;
		}
		if (c.wantFish) { fish(c, api); return; } // the other event
		if (--c.visits < 0) { api.leave(c); return; }
		if (frog && chance(0.5)) { hunt(c, api, frog); return; }
		if (chance(0.35)) { fish(c, api); return; }
		var r = Math.random();
		if (r < 0.2) snooze(c, api);
		else if (r < 0.4) preen(c, api);
		else if (r < 0.5 && Y.timeOfDay() === 'day') c.push(api.pose('stand', 0.5), api.pose('sun', rand(5, 9)), api.pose('stand', 0.6));
		else if (r < 0.8) {
			stalkTo(c, api, rand(WADE[0], WADE[1]));
		} else stand(c, api);
	}

	// ---------------------------------------------------------------- drawing

	// The minnows it has its eye on: little shadows in the water, milling about
	// until it strikes.
	function drawSchool(ctx, s) {
		for (var i = 0; i < 5; i++) {
			ctx.fillStyle = Math.sin(s.t * 3 + i * 2) > 0.8 ? '#cfe8f6' : '#23455f'; // a flash of silver as one turns
			var a = s.t * (1.1 + i * 0.25) + i * 1.7, way = i % 2 ? 1 : -1;
			var x = s.x + Math.cos(a) * (4 + i) + (s.gone ? way * (s.t - s.left) * 60 : 0), y = SURFACE + 1 + (i * 3) % 5 + Math.sin(a * 1.3);
			ctx.fillRect(Math.round(x), Math.round(y), 3, 1);
		}
	}

	WIB.addAmbience({
		update: function (dt, api) {
			api.critters().forEach(function (c) {
				var s = c.school;
				if (!s) return;
				s.t += dt;
				if (s.gone && !s.left) s.left = s.t;
				if (c.leaving || (s.left && s.t - s.left > 0.4)) c.school = null;
			});
		}
	});

	function drawExtra(ctx, c, box) {
		if (c.school) drawSchool(ctx, c.school);
		if (!c.aloft && rippleArt) {
			// a ring round each leg, slowly widening
			var cell = Math.floor(performance.now() / 700) % 2;
			(c.frame === 'sun' ? [0] : c.frame.indexOf('hunch') === 0 ? [-1] : [-1, 3]).forEach(function (dx) {
				ctx.drawImage(rippleArt, cell * 16, 0, 16, 3, Math.round(c.x) + c.face * dx - 8, SURFACE - 1, 16, 3);
			});
		}
		if (c.frame === 'strike' && splashArt) {
			ctx.drawImage(splashArt, Math.min(2, Math.floor(c.t / 0.12)) * 20, 0, 20, 9, Math.round(c.x) + c.face * REACH - 10, SURFACE - 6, 20, 9);
		}
		if (c.frame === 'croak') {
			// "fraaank"
			var x = c.face > 0 ? box.x + 71 : box.x + c.def.w - 72, y = box.y + 14, shake = Math.floor(c.t * 12) % 2;
			ctx.fillStyle = '#ffffff';
			ctx.fillRect(x + c.face * shake, y - 4, 2, 1);
			ctx.fillRect(x + c.face * (2 + shake), y, 3, 1);
			ctx.fillRect(x + c.face * shake, y + 4, 2, 1);
		}
	}

	WIB.addSpecies({
		code: 'gbhe',
		name: 'Great Blue Heron',
		url: 'https://www.inaturalist.org/taxa/4956-Ardea-herodias',
		sheet: 'gbhe.png',
		w: 88, h: 78,
		frames: ['stand', 'blink', 'alert', 'look_down', 'stalk_1', 'stalk_2', 'stalk_3', 'stalk_4', 'coil', 'strike', 'miss',
			'catch', 'toss', 'gulp_a', 'gulp_b', 'croak', 'shake', 'hunch', 'hunch_blink', 'preen', 'sun', 'crouch', 'launch',
			'up', 'mid', 'down', 'glide', 'land', 'minnow_a', 'minnow_b', 'minnow_toss'],
		// between the feet; flying frames at the body
		anchor: {
			stand: [36, 78], blink: [36, 78], alert: [36, 78], look_down: [36, 78],
			stalk_1: [36, 78], stalk_2: [36, 78], stalk_3: [36, 78], stalk_4: [36, 78],
			coil: [36, 78], strike: [36, 78], miss: [36, 78], catch: [36, 78], toss: [36, 78], gulp_a: [36, 78], gulp_b: [36, 78],
			croak: [36, 78], shake: [36, 78], hunch: [36, 78], hunch_blink: [36, 78], preen: [36, 78], sun: [36, 78],
			crouch: [36, 78], launch: [36, 78], land: [36, 78], minnow_a: [36, 78], minnow_b: [36, 78], minnow_toss: [36, 78],
			up: [40, 51], mid: [40, 51], down: [40, 51], glide: [40, 51]
		},
		waterline: SURFACE, // its feet are out of sight
		kit: 'flier',
		scene: 1,
		fearless: true, // look at the size of it
		avoids: ['cago'], // one big bird on the pond at a time
		when: { seasons: ['spring', 'summer', 'fall'], times: ['dawn', 'day', 'dusk'], weight: 0.4, max: 1 },
		init: function (c) {
			c.x = Y.WW + 50;
			c.y = rand(0, 30);
			c.face = -1;
			c.frame = 'up';
			c.aloft = true;
			c.visits = Math.floor(rand(4, 8));
		},
		leave: leave,
		decide: decide,
		drawExtra: drawExtra,
		still: function (api, make) {
			var a = make();
			a.x = W + 128; a.y = FLOOR; a.frame = 'stand'; a.face = -1; a.aloft = false;
			return [a];
		}
	});

	function here(api, def) {
		return api.critters().filter(function (c) { return c.def === def && !c.gone && !c.leaving; });
	}

	// A heron for one of the scenes, awake and in no hurry to go.
	function volunteer(api) {
		var def = api.species('gbhe');
		if (!def) return null;
		var h = here(api, def)[0];
		if (!h && api.countOf(def) < api.maxOf(def)) h = api.spawn(def);
		if (!h) return null; // it's just flying off
		h.visits = Math.max(h.visits, 2);
		if (!h.hunting && !h.aloft) h.clear(); // nap's over
		return h;
	}

	WIB.addEvent({
		name: 'Heron eats a minnow',
		critter: 'gbhe',
		scene: 1,
		when: { seasons: ['spring', 'summer', 'fall'], times: ['dawn', 'day', 'dusk'] },
		every: [200, 500],
		start: function (api) {
			var h = volunteer(api);
			if (h) h.wantFish = true;
			return {};
		},
		update: function () { return true; }
	});

	WIB.addEvent({
		name: 'Heron vs. bullfrog',
		critter: 'gbhe',
		scene: 1,
		when: { seasons: ['spring', 'summer', 'fall'], times: ['dawn', 'day', 'dusk'] },
		every: [600, 1500],
		start: function (api) {
			var frogs = api.species('bufr'), h = frogs && volunteer(api);
			if (!h) return { over: true };
			if (!h.hunting) h.wantFrog = true;
			return { t: 0, heron: h, frogs: frogs };
		},
		update: function (s, dt, api) {
			var h = s.heron;
			if (s.over || h.gone || h.leaving || !(h.wantFrog || h.hunting)) return true;
			if (h.hunting) return false;
			s.t += dt;
			if (s.t > 45) h.wantFrog = false; // no frog today
			var frog = here(api, s.frogs).filter(function (f) { return f.spot === 'lilyPad'; })[0];
			if (!frog && !api.isTaken('lilyPad') && api.countOf(s.frogs) < api.maxOf(s.frogs)) frog = api.spawn(s.frogs);
			if (frog) frog.visits = Math.max(frog.visits, 2); // it stays until the heron is ready
			return false;
		}
	});
})();
