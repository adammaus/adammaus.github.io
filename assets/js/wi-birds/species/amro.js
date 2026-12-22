/*
 * WI Birds species: American Robin (AMRO).
 *
 * Here from spring through fall. Hunts the lawn the robin way: a quick
 * run, a dead stop, head cocked to look (and listen) at the grass, then a
 * lunge, and over and over the lunge comes up empty. Only now and then
 * does it find a worm, and then there's a tug-of-war before it comes free
 * and gets gulped down. Robins love the bird bath: in they
 * hop, belly down, wings flicking water everywhere.
 *
 * In the nesting season two may fight over the lawn (events/battle.js): face
 * off, leap at each other feet first, and one gets on top of the other. The
 * loser flies off; the winner wears the little crown for a moment.
 */
(function () {
	'use strict';

	var WIB = window.WIBirds;
	if (!WIB || !WIB.addSpecies) return;
	var Y = WIB.yard;
	var SPOTS = Y.SPOTS;
	var rand = Y.rand, chance = Y.chance, pick = Y.pick;

	var LAWN = [Y.BATH_X + 30, Y.W - 30];
	var W = 36, H = 32;
	// the worm props sit in the atlas after the robin frames, 8x8 in the corner of each cell
	var WORM = { worm_in: [4, 7], worm_stretch: [5, 7], worm_free: [3, 0] };
	var BILL = { stand: [28, 13], cock: [28, 22], gulp: [28, 11] };

	function clampX(x) { return Math.max(LAWN[0], Math.min(LAWN[1], x)); }

	function set(key, val) {
		return { run: function (c) { c[key] = val; return true; } };
	}

	function splash(api, n) {
		return api.call(function (c) {
			for (var i = 0; i < n; i++) {
				api.particle({
					x: c.x + rand(-12, 12), y: Y.BATH_RIM - rand(1, 5), vx: rand(-35, 35), vy: rand(-55, -25),
					color: chance(0.5) ? '#7fc0ea' : '#bfe4f7', floor: Y.GROUND - 1, life: rand(0.4, 0.8)
				});
			}
		});
	}

	// The worm hunt, over and over: run, dead stop, cock the head to look
	// (and listen) at the grass, then lunge. Most lunges come up empty; only
	// now and then is there a worm and a tug-of-war.
	function hunt(c, api) {
		var x = c.x;
		var face = pick([-1, 1]);
		var rounds = Math.floor(rand(4, 8));
		var misses = 0;
		for (var i = 0; i < rounds; i++) {
			var dx = face * rand(10, 36);
			if (clampX(x + dx) !== x + dx) { face = -face; dx = -dx; }
			x += dx;
			c.push(chance(0.25) ? api.step(dx, 4, ['run_1', 'run_2', 'run_3'], 0.13) : api.step(dx, 4, ['run_1', 'run_2', 'run_3', 'run_4'], 0.07), api.pose('stand', rand(0.25, 0.6)),
				api.pose('cock', rand(0.6, 1.3)));
			var r = Math.random();
			if (!c.ate && misses >= 2 && r < 0.2) {
				// a worm! it shows at the bill tip, then the tug-of-war
				c.ate = true;
				c.push(set('worm', 'worm_in'), api.pose('cock', 0.4), api.pose('lunge', 0.25), set('worm', null),
					api.pose('tug_a', 0.35), api.pose('tug_b', 0.45), api.pose('tug_a', 0.25), api.pose('tug_b', 0.6),
					api.pose('tug_a', 0.2), set('worm', 'worm_free'), api.pose('stand', 0.6),
					set('worm', null), api.pose('gulp', 0.5), api.pose('stand', 0.3), api.pose('gulp', 0.3),
					api.pose('stand', rand(0.5, 1)));
			} else if (r < 0.8) {
				// lunge... and miss: back up, cock the head at the spot again
				misses++;
				c.push(api.pose('lunge', 0.25), api.pose('stand', rand(0.25, 0.5)));
				if (chance(0.5)) c.push(api.pose('cock', rand(0.4, 0.8)), api.pose('lunge', 0.22), api.pose('stand', rand(0.3, 0.6)));
			} else if (r < 0.9) {
				c.push(api.faceTo(-face), api.pose('front', rand(0.6, 1.4)), api.pose('blink', 0.12),
					api.pose('front', rand(0.3, 0.8)), api.faceTo(face), api.pose('stand', 0.2));
			}
			// otherwise nothing there: run on
		}
	}

	// Hop in from the rim, splash around, then out and off to dry.
	function goBath(c, api) {
		var rims = api.freeSpots(function (s) { return s.kind === 'rim' && !s.pond; }); // a bath, not the pond
		if (!rims.length || api.isTaken('bathIn')) return false;
		var rim = pick(rims);
		var rimX = SPOTS[rim].x, inX = SPOTS.bathIn.x;
		var toWater = rimX < inX ? 1 : -1;
		var into = { crouch: 'stand', air: 'stand', stand: 'bathe_dip' };
		var out = { crouch: 'bathe_flick', air: 'stand', stand: 'stand' };
		c.push(api.fly(rim), api.faceTo(toWater), api.pose('stand', rand(0.4, 0.8)), api.pose('cock', 0.6),
			api.call(function (b) { api.claim(b, 'bathIn'); }), api.hop(inX - rimX, into));
		var dunks = Math.floor(rand(5, 10));
		for (var j = 0; j < dunks; j++) {
			c.push(api.pose('bathe_dip', rand(0.2, 0.35)), splash(api, 3), api.pose('bathe_flick', 0.18), splash(api, 4));
			if (chance(0.2)) c.push(api.faceTo(-toWater));
		}
		c.push(api.pose('bathe_dip', 0.3), api.call(function (b) { api.claim(b, rim); }), api.faceTo(-toWater),
			api.hop(rimX - inX, out), api.faceTo(toWater), splash(api, 3), api.pose('stand', 0.3),
			api.pose('front', rand(0.6, 1.2)), api.pose('blink', 0.12), api.pose('stand', 0.3));
		c.bathed = true;
		return true;
	}

	// ------------------------------------------------ the battle (events/battle.js)
	// The event gives each bird c.battle = { ev, role: 'winner' | 'loser', x, face }
	// and runs the clock (ev.t). Both follow one script by time since the first leap.

	var LEAP = 0.9, AGAIN = 1.5, PIN = 2.7, FREE = 4.4, OUT = 1.7; // seconds

	function ease(p) { p = Math.max(0, Math.min(1, p)); return p * p * (3 - 2 * p); }
	function lerp(a, b, p) { return a + (b - a) * p; }

	// Where a fighter is T seconds in, or null once its part is over. lift
	// raises it off the ground it stands on.
	function fightPose(s, win, T) {
		var G = Y.GROUND, cx = s.cx, side = win ? -1 : 1, home = cx + (win ? -19 : 17);
		var tick = Math.floor(T / 0.1), leap = (tick % 2 === 0) === win ? 'leap_up' : 'leap_down'; // wings out of step
		if (T < LEAP) {
			// up off the grass at each other, feet first, and back down
			var h = Math.sin(Math.PI * T / LEAP);
			return { x: lerp(home, cx + side * 13, h), y: G - 9 - (win ? 16 : 21) * h, face: -side, frame: leap };
		}
		if (T < AGAIN) return { x: home, y: G, face: -side, frame: (tick % 4 < 2) === win ? 'threat' : 'threat_tall' };
		if (T < PIN) {
			// again, higher, and the winner comes down on top
			var p = (T - AGAIN) / (PIN - AGAIN), up = Math.sin(Math.PI * p), end = ease((p - 0.5) * 2);
			return {
				x: lerp(lerp(home, cx + side * 13, Math.min(1, up * 1.4)), cx + (win ? -4 : -2), end),
				y: G - 9 - 28 * up - (win ? 9 * end : 0), face: -side, frame: leap
			};
		}
		if (T < FREE) {
			// (the winner's y is a hair lower, so that it's drawn in front)
			return win ? { x: cx - 4, y: G + 0.4, lift: 9 + (tick % 5 ? 0 : 1), face: 1, frame: 'pin_top' }
				: { x: cx - 2 + (tick % 7 === 0 ? 1 : 0), y: G, face: 1, frame: 'pin_under' };
		}
		var t = T - FREE;
		if (win) return t < 0.3 ? { x: cx - 4, y: G - 9, lift: 9 * (1 - t / 0.3), face: 1, frame: 'leap_down' } : null;
		// wriggles out and away to the right, over the feeder
		var r = t / OUT;
		return r < 1 ? {
			x: lerp(cx - 2, Y.W + 30, Math.pow(r, 1.4)), y: lerp(G, G - 150, 1 - (1 - r) * (1 - r)),
			face: 1, frame: Math.floor(t / 0.07) % 2 ? 'down' : 'up'
		} : null;
	}

	function fight(s, win) {
		return {
			run: function (c) {
				var p = fightPose(s, win, s.t - s.fightAt);
				c.hopY = 0;
				if (!p) {
					c.y = Y.GROUND;
					c.frame = 'stand';
					return true;
				}
				c.x = p.x; c.y = p.y; c.face = p.face; c.frame = p.frame;
				c.hopY = -(p.lift || 0);
				return false;
			}
		};
	}

	function battle(c, api) {
		var b = c.battle, s = b.ev, win = b.role === 'winner';
		if (b.done) {
			// back to an ordinary day on the lawn
			c.battle = null;
			c.crown = false;
			c.summoned = b.wasSummoned;
			c.visits = Math.max(c.visits, 1);
			if (c.y !== Y.GROUND) c.push(api.fly(null, clampX(c.x), Y.GROUND));
			hunt(c, api);
		} else if (!b.placed) {
			b.placed = true;
			if (c.y !== Y.GROUND || c.spot || Math.abs(c.x - b.x) > 1) c.push(api.fly(null, b.x, Y.GROUND));
			c.push(api.faceTo(b.face), api.pose('stand', 0.3), api.call(function () { b.ready = true; }));
		} else if (s.phase === 'gather') c.push(api.pose('stand', 0.1));
		else if (s.phase === 'standoff' && !b.stood) {
			// bills open: one crouched, one drawn up tall, then the other way round
			b.stood = true;
			var one = win ? 'threat' : 'threat_tall', two = win ? 'threat_tall' : 'threat';
			c.push(api.pose(one, 0.7), api.pose('stand', win ? 0.2 : 0.3), api.pose(two, 0.6), api.pose(one, 0.5),
				api.call(function () { b.squared = true; }));
		} else if (s.phase !== 'fight') c.push(api.pose('threat', 0.1));
		else if (!win) {
			c.leaving = b.fighting = true;
			c.push(fight(s, false), api.call(api.gone));
		} else {
			c.push(fight(s, true), api.pose('stand', 0.8), api.pose('front', 0.2),
				api.call(function (w) { w.crown = true; s.phase = 'after'; }),
				api.pose('front', 1.6), api.pose('blink', 0.12), api.pose('front', 1.6),
				api.call(function (w) { w.crown = false; b.done = true; }));
		}
	}

	function decide(c, api) {
		if (c.battle) {
			c.landed = true;
			battle(c, api);
			return;
		}
		var kind = c.spot ? SPOTS[c.spot].kind : null;
		if (kind === 'rim') {
			// wet from the bath: off to the lawn or away
			if (c.visits > 0 && chance(0.5)) { c.push(api.fly(null, rand(LAWN[0], LAWN[1]), Y.GROUND)); return; }
			api.leave(c);
			return;
		}
		if (!c.landed) {
			c.landed = true;
			if (chance(0.25) && goBath(c, api)) return;
			c.push(api.fly(null, rand(LAWN[0], LAWN[1]), Y.GROUND), api.pose('stand', rand(0.4, 0.8)));
			hunt(c, api);
			return;
		}
		c.visits--;
		if (c.visits <= 0) { api.leave(c); return; }
		if (!c.bathed && chance(0.3) && goBath(c, api)) return;
		hunt(c, api);
	}

	// one worm prop from the atlas, its anchor at (x, y), mirrored to face
	function drawWorm(ctx, c, name, x, y) {
		var i = c.def.frames.indexOf(name), a = WORM[name];
		ctx.save();
		ctx.translate(Math.round(x), Math.round(y));
		if (c.face < 0) ctx.scale(-1, 1);
		ctx.drawImage(c.def.sprite.image, i * W, 0, 8, 8, -a[0], -a[1], 8, 8);
		ctx.restore();
	}

	function drawExtra(ctx, c, box, api) {
		if (c.crown && (c.frame === 'front' || c.frame === 'blink')) Y.drawCrown(ctx, Math.round(c.x) - 2, Math.round(c.y) - 27);
		if (c.worm === 'worm_in') drawWorm(ctx, c, 'worm_in', c.x + c.face * 12, Y.GROUND);
		if (c.worm === 'worm_free' && BILL[c.frame]) {
			var b = BILL[c.frame];
			drawWorm(ctx, c, 'worm_free', c.face > 0 ? box.x + b[0] : box.x + W - 1 - b[0], box.y + b[1] + 1);
		}
		if (c.frame === 'bathe_dip' || c.frame === 'bathe_flick') {
			// sitting in the water: the basin front goes back over the belly
			var bx = Y.BATH_X, rim = Y.BATH_RIM;
			ctx.drawImage(api.scenery, bx - 18, Y.OY + rim + 1, 37, 6, bx - 18, rim + 1, 37, 6);
			ctx.fillStyle = '#5fa8d8';
			ctx.fillRect(bx - 16, rim, 33, 1);
			ctx.fillRect(Math.round(c.x) - 9, rim - 1, 19, 1);
			ctx.fillStyle = '#a9dcf5';
			ctx.fillRect(Math.round(c.x) - 6 + (Math.floor(c.t * 8) % 4), rim - 1, 3, 1);
		}
	}

	WIB.addSpecies({
		code: 'amro',
		name: 'American Robin',
		url: 'https://www.inaturalist.org/taxa/12727-Turdus-migratorius',
		sheet: 'amro.png',
		w: W, h: H,
		frames: ['front', 'blink', 'stand', 'run_a', 'run_b', 'cock', 'lunge', 'tug_a', 'tug_b', 'gulp',
			'bathe_dip', 'bathe_flick', 'up', 'down', 'glide',
			'worm_in', 'worm_stretch', 'worm_free', // props, drawn by drawExtra
			'tuck', 'land',
			'run_1', 'run_2', 'run_3', 'run_4',
			'threat', 'threat_tall', 'leap_up', 'leap_down', 'pin_top', 'pin_under'],
		// standing frames between the feet; bathing frames at the water line
		anchor: {
			front: [18, 31], blink: [18, 31], stand: [18, 31], run_a: [17, 31], run_b: [17, 31],
			cock: [17, 31], lunge: [15, 31], tug_a: [15, 31], tug_b: [15, 31], gulp: [18, 31],
			bathe_dip: [17, 26], bathe_flick: [17, 26], up: [17, 31], down: [17, 13], glide: [17, 31],
			tuck: [17, 31], land: [22, 31],
			run_1: [17, 31], run_2: [17, 31], run_3: [17, 31], run_4: [17, 31],
			threat: [17, 31], threat_tall: [18, 31], leap_up: [18, 22], leap_down: [18, 22], pin_top: [17, 30], pin_under: [17, 31]
		},
		kit: 'flier',
		flight: {
			frames: ['up', 'down'],
			tucked: 'tuck',
			undulate: { period: 0.65, flap: 0.7, amp: 1.5 },
			glide: 'land', // feet out for the last stretch, on the lawn too
			flareToGround: true,
			speed: 110,
			landFrame: function () { return 'stand'; }
		},
		// spring through fall (a few stay the winter, but they keep to the fruit trees)
		when: { seasons: ['spring', 'summer', 'fall'], times: ['dawn', 'day', 'dusk'], weight: 1.3, max: 3 },
		init: function (c) {
			c.frame = 'up';
			c.landed = false;
			c.worm = null;
			c.visits = Math.floor(rand(2, 5));
		},
		onFlush: function (c) { c.worm = null; },
		decide: decide,
		drawExtra: drawExtra,
		still: function (api, make) {
			var a = make();
			a.x = Y.BATH_X + 50; a.y = Y.GROUND; a.frame = 'cock'; a.face = 1;
			return [a];
		}
	});
})();
