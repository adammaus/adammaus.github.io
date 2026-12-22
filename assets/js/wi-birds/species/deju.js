/*
 * WI Birds species: Dark-eyed Junco (DEJU), the Slate-colored form.
 *
 * A winter bird in Madison (fall through spring). Juncos come in small
 * groups and work the ground under the feeder: hop, double-scratch (a hop
 * forward with both feet kicked back through the snow or leaves), peck.
 * Now and then one hops up to the tray or a branch and flicks its tail,
 * or drops onto the bird bath's rim for a few sips.
 * When they flush, the white outer tail feathers flash.
 *
 * Two of them sometimes settle a squabble (events/battle.js): a
 * head-forward threat with the tail fanned, then a flutter-up, breast to
 * breast, twirling round each other as they climb. The loser flies off;
 * the winner lands and wears the little crown for a moment.
 */
(function () {
	'use strict';

	var WIB = window.WIBirds;
	if (!WIB || !WIB.addSpecies) return;
	var Y = WIB.yard;
	var SPOTS = Y.SPOTS;
	var rand = Y.rand, chance = Y.chance, pick = Y.pick;

	var FEED_X; // ground the bird being decided for feeds on; set at the top of decide

	function bits(api, n, color) {
		return api.call(function (c) {
			for (var i = 0; i < n; i++) {
				api.particle({
					x: c.x - c.face * rand(3, 8), y: Y.GROUND - 1, vx: -c.face * rand(10, 30), vy: rand(-28, -12),
					color: color || (Y.isWinter() ? '#ffffff' : pick(['#8a6a44', '#6e5a3a', '#a68a5c'])),
					floor: Y.GROUND - 1, life: rand(0.3, 0.6)
				});
			}
		});
	}

	// Hop forward and kick back with both feet, twice. Snow or leaves fly.
	function doubleScratch(c, api, dir) {
		c.push(api.hop(dir * 3), api.pose('scratch', 0.12), bits(api, 3), api.pose('perch', 0.06),
			api.pose('scratch', 0.12), bits(api, 3), api.pose('perch', rand(0.15, 0.3)));
	}

	function peckAround(c, api) {
		var n = Math.floor(rand(1, 4));
		for (var i = 0; i < n; i++) c.push(api.pose('peck', 0.14), api.pose('perch', rand(0.12, 0.35)));
	}

	function lookAround(c, api) {
		var idle = Y.isWinter() && chance(0.5) ? 'puff' : 'front';
		c.push(api.pose(idle, rand(0.4, 1)));
		var n = Math.floor(rand(1, 4));
		for (var i = 0; i < n; i++) {
			c.push(pick([api.pose('look_l', rand(0.3, 0.7)), api.pose('look_r', rand(0.3, 0.7)),
				api.pose('blink', 0.12), api.pose(idle, rand(0.3, 0.8))]));
		}
		c.push(api.pose('perch', rand(0.2, 0.5)), api.pose('perch_blink', 0.12), api.pose('perch', 0.15));
	}

	function tailFlick(c, api) {
		c.push(api.pose('tail_flash', 0.18), api.pose('perch', 0.12), api.pose('tail_flash', 0.14), api.pose('perch', rand(0.2, 0.5)));
	}

	// One stretch of feeding on the ground, starting from x.
	function forage(c, api, x) {
		var face = pick([-1, 1]);
		var rounds = Math.floor(rand(3, 7));
		for (var i = 0; i < rounds; i++) {
			var r = Math.random();
			if (r < 0.4) {
				if (x + face * 3 < FEED_X[0] || x + face * 3 > FEED_X[1]) face = -face;
				doubleScratch(c, api, face);
				x += 3 * face;
				peckAround(c, api);
			} else if (r < 0.75) {
				var dir = pick([-1, 1]);
				var hops = Math.floor(rand(1, 4));
				for (var h = 0; h < hops; h++) {
					var dx = dir * Math.floor(rand(5, 10));
					if (x + dx < FEED_X[0] || x + dx > FEED_X[1]) dx = -dx;
					x += dx;
					face = dx > 0 ? 1 : -1;
					c.push(api.hop(dx));
				}
				peckAround(c, api);
			} else if (r < 0.88) {
				lookAround(c, api);
			} else {
				tailFlick(c, api);
			}
		}
	}

	// a few sips at the bird bath or the pond: tipped forward until the bill meets
	// the water, a ripple, head up to swallow
	function goBath(c, api) {
		var rims = api.freeSpots(Y.canDrink);
		if (!rims.length) return false;
		var rim = pick(rims);
		c.push(api.fly(rim), api.faceTo(Y.toWater(rim)), api.pose('perch', rand(0.3, 0.6)));
		var sips = Math.floor(rand(2, 5));
		for (var i = 0; i < sips; i++) {
			c.push(api.pose('drink', rand(0.35, 0.6)), ripple(api), api.pose('perch', rand(0.3, 0.6)));
			if (chance(0.25)) c.push(api.pose(pick(['look_l', 'look_r']), rand(0.3, 0.6)), api.pose('perch', 0.2));
		}
		if (chance(0.3)) tailFlick(c, api);
		return true;
	}

	function ripple(api) {
		return api.call(function (c) {
			for (var i = 0; i < 2; i++) {
				api.particle({
					x: c.x + c.face * rand(7, 10), y: c.y - 1, vx: rand(-8, 8), vy: rand(-18, -8),
					color: chance(0.5) ? '#7fc0ea' : '#bfe4f7', floor: Math.max(Y.GROUND - 1, c.y + 2), life: rand(0.25, 0.45)
				});
			}
		});
	}

	function takeOff(c, api) {
		c.push(api.pose('tail_flash', 0.15), api.pose('flush', 0.08));
		api.leave(c);
	}

	// Juncos travel in little flocks: whoever arrives first may bring friends,
	// short of filling the yard.
	function bringFriends(c, api) {
		var friends = Math.floor(rand(1, 5));
		for (var i = 0; i < friends && api.countOf(c.def) < api.maxOf(c.def) && !api.full(2); i++) {
			var f = api.spawn(c.def);
			f.groundX = c.groundX + pick([-1, 1]) * rand(10, 24);
			f.x = c.x - rand(8, 30);
			f.y = c.y + rand(-10, 10);
		}
	}

	// ------------------------------------------------ the battle (events/battle.js)
	// The event gives each bird c.battle = { ev, role: 'winner' | 'loser' | 'watch', x, face }
	// and runs the clock (ev.t). The fight itself is one shared script of
	// positions by time since lift-off, so the two birds stay in step.

	var UP = 1.3, TWIRL = 4.1, TOP = 4.9, FEATHER = 4.7; // seconds after lift-off
	var LOSER_OUT = 1.8, HOVER = 0.4, DROP = 1.2;

	function ease(p) { p = Math.max(0, Math.min(1, p)); return p * p * (3 - 2 * p); }
	function lerp(a, b, p) { return a + (b - a) * p; }

	// Where a fighter is T seconds after lift-off, or null once its part is over.
	function fightPose(s, role, T) {
		var G = Y.GROUND, CX = s.cx, win = role === 'winner';
		var tick = Math.floor(T / 0.1), flap = (tick % 2 === 0) !== !win; // wings out of step
		var ud = flap ? 'up' : 'down';
		if (T < UP) {
			// flutter-up: breast to breast, rising off the snow
			var p = T / UP, y = lerp(G - 11, G - 38, ease(p));
			var gap = lerp((s.lx0 - s.wx0) / 2, 10, ease(Math.min(1, p * 2)));
			var mid = lerp((s.wx0 + s.lx0) / 2, CX, ease(p)), jig = tick % 3 === 0 ? 1 : 0;
			return win ? { x: mid - gap + jig, y: y - 1, face: 1, frame: 'flutter_' + ud }
				: { x: mid + gap, y: y + 1 - jig, face: -1, frame: 'flutter_' + ud };
		}
		if (T < TWIRL) {
			// the twirl: two turns round each other as they climb. Side-on at the
			// edges, three-quarter on the way round, back (near) or face (far) in the middle.
			var q = (T - UP) / (TWIRL - UP), a = 4 * Math.PI * q + (win ? 0 : Math.PI);
			var x = CX - 10 * Math.cos(a), z = Math.sin(a), c = Math.abs(Math.cos(a));
			var yy = lerp(G - 38, G - 72, q) + (win ? -2 : 1) * Math.min(1, q * 3) + 5 * z; // the winner rides higher
			var face = x < CX ? 1 : -1, frame;
			if (c > 0.8) frame = 'flutter_' + ud;
			else if (c > 0.35) frame = (z > 0 ? 'hover_qback_' : 'hover_qfront_') + ud;
			else { frame = (z > 0 ? 'hover_back_' : 'hover_front_') + ud; face = 1; }
			return { x: x, y: yy, face: face, frame: frame };
		}
		if (T < TOP) {
			// one last scuffle at the top, the winner above
			var y2 = G - 72 + (T - TWIRL) * 5;
			return win ? { x: CX - 10 + tick % 2, y: y2 - 3, face: 1, frame: 'flutter_' + ud }
				: { x: CX + 10, y: y2 + 3, face: -1, frame: 'flutter_' + ud };
		}
		var t = T - TOP;
		if (!win) {
			// gives up: off to the right, up over the feeder roof and out of the yard
			var r = t / LOSER_OUT;
			if (r >= 1) return null;
			return {
				x: lerp(CX + 10, Y.W + 30, Math.pow(r, 1.3)),
				y: lerp(G - 62, G - 150, 1 - (1 - r) * (1 - r)) + 2 * Math.sin(r * 9),
				face: 1, frame: t < 0.2 ? 'flush' : (Math.floor(t / 0.07) % 2 ? 'down' : 'up')
			};
		}
		if (t < HOVER) return { x: CX - 10, y: G - 75, face: 1, frame: 'flutter_' + ud }; // watches it go
		var d = (t - HOVER) / DROP;
		if (d >= 1) return null;
		return {
			x: lerp(CX - 10, s.landX, ease(d)), y: lerp(G - 65, G, d * d), face: 1,
			frame: tick % 4 === 0 && d < 0.85 ? 'up' : 'glide'
		};
	}

	function fight(s, role, api) {
		var feather = false;
		return {
			start: function (c) { bits(api, 6).run(c); }, // snow flies at lift-off
			run: function (c) {
				var T = s.t - s.fightAt, p = fightPose(s, role, T);
				if (!feather && role === 'winner' && T >= FEATHER) {
					// a tuft of slate feather drifts down: some real damage was done
					feather = true;
					api.particle({
						x: s.cx + 2, y: c.y, vx: -2, vy: 9, leaf: true, w: 2, t: 0,
						color: '#545c67', floor: Y.GROUND - 1, life: 14
					});
				}
				if (!p) {
					if (role === 'winner') { c.x = s.landX; c.y = Y.GROUND; c.frame = 'perch'; }
					return true;
				}
				c.x = p.x; c.y = p.y; c.face = p.face; c.frame = p.frame;
				return false;
			}
		};
	}
	function battle(c, api) {
		var b = c.battle, s = b.ev;
		if (b.done) {
			// back to an ordinary day under the feeder
			c.battle = null;
			c.crown = false;
			c.summoned = b.wasSummoned;
			c.landed = true;
			c.visits = Math.max(c.visits, 1);
			if (c.y !== Y.GROUND || c.spot) { decide(c, api); return; }
			forage(c, api, c.x);
			return;
		}
		if (!b.placed) {
			b.placed = true;
			var onGround = c.y === Y.GROUND && !c.spot;
			if (b.role === 'watch' && onGround) b.x = c.x; // stays put and watches
			if (!onGround || Math.abs(c.x - b.x) > 1) c.push(api.fly(null, b.x, Y.GROUND), api.pose('perch', 0.2));
			c.push(api.faceTo(b.face), api.call(function () { b.ready = true; }));
			return;
		}
		if (b.role === 'watch') {
			// stops feeding to watch the fight
			if (s.phase === 'after') { b.done = true; battle(c, api); return; }
			var look = s.cx < c.x ? 'look_l' : 'look_r';
			c.push(api.pose('front', rand(0.3, 0.8)), api.pose(look, rand(0.6, 1.4)));
			if (chance(0.3)) c.push(api.pose('blink', 0.12));
			return;
		}
		if (s.phase === 'gather') { c.push(api.pose('perch', 0.1)); return; }
		if (s.phase === 'standoff' && !b.stood) {
			// head forward, tail fanned to flash the white, and a couple of lunges
			b.stood = true;
			if (b.role === 'winner') {
				c.push(api.pose('threat', 0.4), api.pose('perch', 0.2), api.pose('tail_flash', 0.2), api.pose('threat', 0.5),
					api.pose('perch', 0.1), api.pose('threat', 0.3), api.pose('tail_flash', 0.1), api.pose('perch', 0.1),
					api.pose('threat', 0.3), api.pose('hop_crouch', 0.2));
			} else {
				c.push(api.pose('threat', 0.2), api.pose('perch', 0.2), api.pose('threat', 0.3), api.hop(-3), api.faceTo(-1),
					api.pose('threat', 0.2), api.pose('tail_flash', 0.2), api.pose('threat', 0.3), api.pose('perch', 0.1),
					api.pose('threat', 0.2), api.hop(-3), api.faceTo(-1), api.pose('threat', 0.2), api.pose('hop_crouch', 0.1));
			}
			c.push(api.call(function () { b.squared = true; }));
			return;
		}
		if (s.phase !== 'fight') { c.push(api.pose('threat', 0.1)); return; }
		if (b.role === 'loser') {
			c.leaving = true;
			c.push(fight(s, 'loser', api), api.call(api.gone));
			return;
		}
		// the winner: up, round, down, and a moment of glory
		c.push(fight(s, 'winner', api), bits(api, 5), api.pose('perch', 0.2), api.pose('perch', 0.2),
			api.pose('tail_flash', 0.2), api.pose('tail_flash', 0.2), api.pose('perch', 0.1), api.pose('tail_flash', 0.1),
			api.pose('perch', 0.3), api.faceTo(1), api.pose('front', 0.2),
			api.call(function (w) { w.crown = true; s.phase = 'after'; }),
			api.pose('front', 1.2), api.pose('blink', 0.12), api.pose('front', 0.5), api.pose('look_l', 0.5),
			api.pose('front', 1.18), // 3.5 s of glory
			api.call(function (w) { w.crown = false; b.done = true; }));
	}

	// The winner's crown: the same tiny gold crown as the chickadees', on the front-facing frames.
	function drawCrown(ctx, c) {
		var x = Math.round(c.x) - 2, y = Math.round(c.y) - 21;
		ctx.fillStyle = '#f0c42e';
		ctx.fillRect(x, y, 1, 1);
		ctx.fillRect(x + 2, y, 1, 1);
		ctx.fillRect(x + 4, y, 1, 1);
		ctx.fillRect(x, y + 1, 5, 2);
		ctx.fillStyle = '#c82828';
		ctx.fillRect(x + 2, y + 1, 1, 1);
	}
	var CROWNED = { front: 1, blink: 1, look_l: 1, look_r: 1 };

	function decide(c, api) {
		FEED_X = Y.feedRange(c);
		if (c.battle) {
			battle(c, api);
			return;
		}
		if (!c.landed) {
			c.landed = true;
			if (c.groundX == null) {
				c.groundX = rand(FEED_X[0] + 20, FEED_X[1] - 20);
				bringFriends(c, api);
			}
			var x = Math.max(FEED_X[0], Math.min(FEED_X[1], c.groundX));
			c.push(api.fly(null, x, Y.GROUND), api.pose('perch', rand(0.2, 0.5)));
			if (chance(0.4)) tailFlick(c, api);
			forage(c, api, x);
			return;
		}

		var kind = c.spot ? SPOTS[c.spot].kind : null;

		if (kind === 'tray' || kind === 'branch') {
			// up off the ground for a moment
			if (kind === 'tray') peckAround(c, api);
			else lookAround(c, api);
			tailFlick(c, api);
			c.visits--;
			var back = rand(FEED_X[0], FEED_X[1]);
			c.push(api.fly(null, back, Y.GROUND), api.pose('perch', 0.3));
			forage(c, api, back);
			return;
		}

		if (kind === 'rim') {
			// done drinking: back down to the ground, or away
			c.visits--;
			if (c.visits <= 0) { takeOff(c, api); return; }
			var land = rand(FEED_X[0], FEED_X[1]);
			c.push(api.fly(null, land, Y.GROUND), api.pose('perch', 0.3));
			forage(c, api, land);
			return;
		}

		// on the ground
		c.visits--;
		if (c.visits <= 0) { takeOff(c, api); return; }
		var r = Math.random();
		if (r > 0.85 && goBath(c, api)) return;
		if (r < 0.15 && !api.groupBusy('feeder', c)) {
			var trays = api.freeSpots(function (s) { return s.kind === 'tray'; });
			if (trays.length) { c.push(api.fly(pick(trays))); return; }
		}
		if (r < 0.25) {
			var branches = api.freeSpots(function (s) { return s.kind === 'branch'; });
			if (branches.length) { c.push(api.fly(pick(branches))); return; }
		}
		forage(c, api, c.x);
	}

	WIB.addSpecies({
		code: 'deju',
		name: 'Dark-eyed Junco',
		url: 'https://www.inaturalist.org/taxa/10094-Junco-hyemalis',
		sheet: 'deju.png',
		w: 32, h: 28, // wide frames for the long tail
		frames: ['front', 'blink', 'look_l', 'look_r', 'puff', 'perch', 'peck', 'hop_crouch', 'hop_air',
			'scratch', 'tail_flash', 'up', 'down', 'glide', 'flush',
			// the battle (events/battle.js): threat, flutter-up and the twirl
			'threat', 'flutter_up', 'flutter_down', 'hover_front_up', 'hover_front_down', 'hover_back_up', 'hover_back_down',
			'hover_qfront_up', 'hover_qfront_down', 'hover_qback_up', 'hover_qback_down',
			// at the water: the peck, tipped further forward
			'drink',
			'tuck', 'perch_blink'],
		anchor: {
			front: [16, 28], blink: [16, 28], look_l: [16, 28], look_r: [16, 28], puff: [16, 28],
			perch: [16, 28], peck: [16, 28], drink: [20, 28], hop_crouch: [16, 28], hop_air: [16, 25], tail_flash: [16, 28],
			scratch: [16, 28], glide: [16, 26], up: [16, 26], down: [16, 11], flush: [16, 26],
			threat: [18, 28], flutter_up: [18, 15], flutter_down: [18, 15], // airborne: anchored at the body
			hover_front_up: [16, 15], hover_front_down: [16, 15], hover_back_up: [16, 15], hover_back_down: [16, 15],
			hover_qfront_up: [17, 15], hover_qfront_down: [17, 15], hover_qback_up: [17, 15], hover_qback_down: [17, 15],
			tuck: [16, 26], perch_blink: [16, 28]
		},
		kit: 'flier',
		flight: {
			frames: ['up', 'down'],
			tucked: 'tuck',
			undulate: { period: 0.5, flap: 0.6, amp: 2 },
			glide: 'glide',
			landFrame: function () { return 'perch'; }
		},
		// a winter bird here: fall through spring, dawn to dusk
		when: { seasons: ['fall', 'winter', 'spring'], times: ['dawn', 'day', 'dusk'], weight: 2, max: 5 },
		init: function (c) {
			c.frame = 'up';
			c.landed = false;
			c.groundX = null;
			c.visits = Math.floor(rand(2, 5));
		},
		onFlush: function (c, api) { c.push(api.pose('flush', 0.12)); },
		decide: decide,
		drawExtra: function (ctx, c) { if (c.crown && CROWNED[c.frame]) drawCrown(ctx, c); },
		still: function (api, make) {
			var a = make();
			a.x = Y.OX + 110; a.y = Y.GROUND; a.frame = 'perch'; a.face = 1;
			var b = make();
			b.x = Y.OX + 140; b.y = Y.GROUND; b.frame = 'front'; b.face = -1;
			return [a, b];
		}
	});
})();
