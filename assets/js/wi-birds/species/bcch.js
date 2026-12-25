/*
 * WI Birds species: Black-capped Chickadee (BCCH).
 *
 * Grabs one seed at the feeder, carries it to the branch and hammers it
 * open, looks around, then goes back for more or flies off. Sometimes caches
 * the seed in the bark. Clings to the suet cage or hangs under it and pecks.
 * Drinks at the bird bath and sometimes hops in for a bath. Hops on the
 * ground under the feeder for spilled seed. Roosts at night. At dawn it
 * sometimes joins a mob scolding the Great Horned Owl (events/mob.js).
 */
(function () {
	'use strict';

	var WIB = window.WIBirds;
	if (!WIB || !WIB.addSpecies) return;
	var Y = WIB.yard;
	var SPOTS = Y.SPOTS;
	var rand = Y.rand, chance = Y.chance, pick = Y.pick;

	// Tip of the bill, in sprite pixels, for frames that can carry a seed.
	var BEAK = {
		perch: [26, 16], perch_blink: [26, 16], hop_crouch: [26, 17], hop_air: [24, 16], peck: [26, 21],
		glide: [24, 16], up: [25, 18], down: [25, 18], tuck: [25, 15]
	};

	function lookAround(api) {
		var idle = Y.isWinter() && chance(0.4) ? 'puff' : 'front';
		var steps = [api.pose(idle, rand(0.5, 1.2))];
		var n = Math.floor(rand(2, 5));
		for (var i = 0; i < n; i++) {
			steps.push(pick([api.pose('look_l', rand(0.3, 0.8)), api.pose('look_r', rand(0.3, 0.8)),
				api.pose('blink', 0.12), api.pose(idle, rand(0.4, 1))]));
		}
		steps.push(api.pose('blink', 0.12), api.pose(idle, rand(0.3, 0.8)), api.pose('perch', rand(0.2, 0.6)),
			api.pose('perch_blink', 0.12), api.pose('perch', 0.2));
		return steps;
	}

	function shell(api) {
		return api.call(function (c) {
			api.particle({
				// off the bill tip, or the seed between the toes for the foot frames
				x: c.x + c.face * (/^foot_/.test(c.frame) ? 4 : /^front_/.test(c.frame) ? 1 : 7), y: c.y - 2, vx: rand(-12, 12) * 0.5, vy: rand(-18, -6),
				color: pick(['#3a3a3c', '#e8e4da']), floor: Y.GROUND - 1, life: 3
			});
		});
	}

	function crumb(api, dx, dy) {
		return api.call(function (c) {
			api.particle({ x: c.x + c.face * rand(dx[0], dx[1]), y: c.y + rand(dy[0], dy[1]), vx: 0, vy: 0, color: '#d6be6e', floor: Y.GROUND - 1, life: 3 });
		});
	}

	function splash(api, n) {
		return api.call(function (c) {
			for (var i = 0; i < n; i++) {
				api.particle({
					x: c.x + rand(-8, 8), y: c.y - rand(1, 4), vx: rand(-25, 25), vy: rand(-45, -20),
					color: chance(0.5) ? '#7fc0ea' : '#bfe4f7', floor: Math.max(Y.GROUND - 1, c.y + 2), life: rand(0.4, 0.7)
				});
			}
		});
	}

	function goFeed(c, api) {
		var options = [];
		if (!api.groupBusy('feeder', c)) {
			api.freeSpots('tray').forEach(function (k) { options.push([k, 3]); });
		}
		api.freeSpots('cling').forEach(function (k) { options.push([k, Y.isWinter() ? 2 : 1]); });
		api.freeSpots('hang').forEach(function (k) { options.push([k, 1]); });
		api.freeSpots('top').forEach(function (k) { options.push([k, 1]); });
		if (!options.length) return false;
		var total = options.reduce(function (s, o) { return s + o[1]; }, 0);
		var r = Math.random() * total;
		var spot = options[0][0];
		for (var i = 0; i < options.length; i++) {
			r -= options[i][1];
			if (r <= 0) { spot = options[i][0]; break; }
		}
		c.visits--;
		c.push(api.fly(spot));
		var kind = SPOTS[spot].kind;
		if (kind === 'tray') {
			c.push(api.pose('perch', rand(0.3, 0.6)));
			if (chance(0.5)) c.push(api.hop(spot === 'tray0' ? -4 : 4), api.hop(spot === 'tray0' ? 4 : -4));
			c.push(api.pose('peck', 0.15), api.pose('perch', rand(0.2, 0.5)), api.pose('peck', 0.15));
			if (chance(0.25)) {
				// weighs the seed, drops it, and picks another
				c.push(api.call(function (b) { b.seed = true; }), api.pose('perch', 0.5),
					api.call(function (b) {
						b.seed = false;
						api.particle({ x: b.x + b.face * 9, y: b.y - 11, vx: 0, vy: 0, color: '#3a2a1a', floor: Y.TRAY_Y - 1, life: 2 });
					}),
					api.pose('perch', 0.3), api.pose('peck', 0.15));
			}
			c.push(api.call(function (b) { b.seed = true; }), api.pose('perch', 0.25));
		} else if (kind === 'cling') {
			var pecks = Math.floor(rand(4, 10));
			for (var j = 0; j < pecks; j++) {
				c.push(api.pose('cling', rand(0.2, 0.6)), api.pose('cling_peck', 0.14), crumb(api, [0, 2], [-6, -4]));
			}
		} else if (kind === 'top') {
			// standing on top of the cage, pecking down through the bars
			c.push(api.faceTo(pick([-1, 1])));
			var jabs = Math.floor(rand(3, 8));
			for (var t = 0; t < jabs; t++) {
				c.push(api.pose('perch', rand(0.2, 0.6)), api.pose('peck', 0.14), crumb(api, [3, 6], [1, 3]));
			}
			c.push(api.pose('perch', rand(0.3, 0.6)));
		} else {
			var bites = Math.floor(rand(3, 7));
			for (var k = 0; k < bites; k++) {
				c.push(api.pose('hang', rand(0.3, 0.9)), api.pose('hang_peck', 0.16), crumb(api, [3, 7], [1, 5]));
			}
			c.push(api.pose('hang', rand(0.3, 0.8)));
		}
		return true;
	}

	// Drink from the rim: dip, then head up to swallow. Sometimes
	// hop in for a bath: belly down, wings flicking, then a fluffy shake.
	function goBath(c, api) {
		var rims = api.freeSpots(Y.canDrink);
		if (!rims.length) return false;
		var rim = pick(rims);
		var rimX = SPOTS[rim].x, inX = SPOTS.bathIn.x;
		var toWater = Y.toWater(rim);
		c.push(api.fly(rim), api.faceTo(toWater), api.pose('perch', rand(0.3, 0.6)));
		var sips = Math.floor(rand(2, 5));
		for (var i = 0; i < sips; i++) {
			c.push(api.pose('dip', 0.35), splash(api, 1), api.pose('sip', rand(0.8, 1.2)), api.pose('perch', rand(0.2, 0.5)));
		}
		if (!SPOTS[rim].pond && chance(0.55) && !api.isTaken('bathIn')) { // bathes in the bath, only sips at the pond
			c.push(api.take('bathIn'), api.hop(inX - rimX));
			var dunks = Math.floor(rand(4, 9));
			for (var j = 0; j < dunks; j++) {
				c.push(api.pose('bathe_dip', rand(0.18, 0.32)), splash(api, 2), api.pose('bathe_flick', 0.16), splash(api, 3));
			}
			c.push(api.pose('bathe_dip', 0.3), api.take(rim), api.faceTo(-toWater),
				api.hop(rimX - inX), api.faceTo(toWater),
				api.pose('puff', 0.25), splash(api, 4), api.pose('front', 0.15), api.pose('puff', 0.25), splash(api, 3),
				api.pose('blink', 0.12), api.pose('puff', rand(0.6, 1.2)), api.pose('perch', 0.2));
		}
		return true;
	}

	// Hop around on the ground under the feeder for spilled seed.
	function goGround(c, api) {
		var x = Y.OX + rand(100, 150);
		c.push(api.fly(null, x, Y.GROUND), api.pose('perch', 0.3));
		var hops = Math.floor(rand(3, 7));
		for (var i = 0; i < hops; i++) {
			c.push(api.hop(pick([-5, -4, 4, 5, 6])), api.pose('peck', 0.15), api.pose('perch', rand(0.2, 0.6)));
		}
		c.push(api.call(function (b) { b.seed = chance(0.5); }), api.pose('perch', 0.2));
		c.onGround = true;
		return true;
	}

	// In fall and winter, out in the garden: seeds picked from a coneflower or
	// black-eyed Susan head, or a goldenrod gall hammered open for the grub.
	// More likely when the garden is the scene on screen. Galls are the rarer
	// find: about one garden visit in eight.
	function goGarden(c, api, odds) {
		if (!Y.seedSeason() || !chance(Y.view.scene === 1 ? odds * 3 : odds)) return false;
		var galls = api.freeSpots('gall');
		var heads = api.freeSpots('seedHead');
		if (galls.length && chance(0.12)) {
			// up on top of the gall, head tucked to hammer straight down at it
			var gall = pick(galls);
			c.push(api.fly(gall, 0, 0, Object.assign({}, c.def.flight, { y: SPOTS[gall].y - 12 })), api.pose('perch', rand(0.3, 0.6)));
			var hits = Math.floor(rand(6, 12));
			for (var i = 0; i < hits; i++) c.push(api.pose('hammer', 0.12), chip(api), api.pose('perch', rand(0.1, 0.3)));
			c.push(api.pose('foot_hold', rand(0.5, 0.9)), api.pose('perch', 0.3));
			return true;
		}
		if (!heads.length) return false;
		c.push(api.fly(pick(heads)), api.pose('perch', rand(0.3, 0.5)));
		footPecks(c, api, Math.floor(rand(1, 3))); // the seed sits on the flower head
		if (chance(0.4)) c.push(api.pose(pick(['look_l', 'look_r']), rand(0.3, 0.6)), api.pose('perch', 0.2));
		return true;
	}
	// The approved seed-in-feet timing: hold, four quick pecks, a pause.
	function footPecks(c, api, rounds) {
		for (var r = 0; r < rounds; r++) {
			c.push(api.pose('foot_hold', 0.6));
			for (var i = 0; i < 4; i++) c.push(api.pose('foot_peck', 0.13), shell(api), api.pose('foot_hold', 0.17));
			c.push(api.pose('foot_hold', 0.7));
		}
	}
	function frontPecks(c, api) {
		c.push(api.pose('front_hold', 0.6));
		for (var i = 0; i < 3; i++) {
			c.push(api.pose('front_bow', 0.09), api.pose('front_peck', 0.12), shell(api), api.pose('front_bow', 0.09), api.pose('front_hold', 0.14));
		}
		c.push(api.pose('front_hold', 0.5));
	}

	// a fleck of gall flying off the bill
	function chip(api) {
		return api.call(function (c) {
			api.particle({
				x: c.x + c.face * 4, y: c.y - 1, vx: c.face * rand(-20, 5), vy: rand(-25, -10),
				color: pick(['#8c7048', '#ae9062']), floor: Y.GROUND + 4, life: 1
			});
		});
	}

	// An inchworm (cater.js): snatched off the limb or its silk thread, carried
	// to a perch, whacked a few times and swallowed.
	function goWorm(c, api) {
		var worms = api.critters().filter(function (o) {
			return o.def.code === 'cater' && !o.gone && !o.prey && !o.leaving && o.exposed;
		});
		if (!worms.length || !(c.wantWorm || chance(0.5))) return false;
		c.wantWorm = false;
		var w = worms[0], dir = c.x < w.x ? 1 : -1, from = c.x < w.x;
		var bite = w.dangling ? { x: w.x - dir * 9, y: w.y + 14 } : { x: w.x - dir * 12, y: w.y + 5 };
		w.prey = true;
		w.frozen = 12; // stays put; goes about its day if the bird never comes
		c.push(api.fly(null, bite.x, bite.y, Object.assign({}, c.def.flight, { landFrame: function () { return w.dangling ? 'up' : 'peck'; } })),
			api.faceTo(from ? 1 : -1), api.call(function (b) {
				b.gotWorm = !w.gone;
				if (b.gotWorm) api.gone(w);
			}), api.call(function (b) {
				var perches = api.freeSpots('branch');
				if (!perches.length) { api.leave(b); return; }
				if (!b.gotWorm) { b.push(api.fly(perches[0])); return; }
				if (!w.dangling) b.push(api.pose('grab', 0.3));
				b.push(api.fly(pick(perches), 0, 0, {
					frames: ['carry_fly', 'carry_fly_down'], tucked: 'carry_tuck', undulate: c.def.flight.undulate,
					landFrame: function () { return 'carry_perch'; }
				}), api.pose('carry_perch', rand(0.6, 1.2)));
				for (var i = 0; i < 5; i++) b.push(api.pose('carry_perch_b', 0.14), api.pose('carry_perch', rand(0.15, 0.3)));
				b.push(api.pose('front_bow', 0.12), api.pose('perch', 0.4), api.pose('perch_blink', 0.12), api.pose('perch', 0.4));
			}));
		return true;
	}

	function goBranch(c, api) {
		var spots = api.freeSpots('branch');
		if (!spots.length) return false;
		c.push(api.fly(pick(spots)));
		return true;
	}

	// ------------------------------------------------ mobbing the owl
	// events/mob.js gives each chickadee c.mob: a seat on the low branch
	// (x, face), the dive target when it's its turn, and chase when the
	// owl leaves. c.scold shows the "dee" marks while it calls.

	function scolding(on) {
		return { run: function (c) { c.scold = on; return true; } };
	}

	// Up and over the owl's head to the far side, then back to the seat.
	function dive(target) {
		var sx, sy, mx, dur = 1;
		return {
			start: function (c) {
				sx = c.x;
				sy = c.y;
				mx = target.x + (sx < target.x ? 20 : -20);
				c.scold = true;
			},
			run: function (c, t) {
				var p = Math.min(1, t / dur);
				var out = p < 0.5;
				var q = out ? p * 2 : (p - 0.5) * 2;
				c.x = out ? sx + (mx - sx) * q : mx + (sx - mx) * q;
				c.y = sy - 44 * Math.sin(Math.PI * p);
				c.face = (out ? mx - sx : sx - mx) > 0 ? 1 : -1;
				c.frame = Math.floor(t / 0.07) % 2 ? 'down' : 'up';
				if (p >= 1) {
					c.x = sx;
					c.y = sy;
					c.frame = 'perch';
				}
				return p >= 1;
			}
		};
	}

	function mob(c, api) {
		var m = c.mob, s = m.ev;
		var perchY = Y.branchTop(m.x - Y.OX);
		if (m.done) {
			// back to an ordinary day
			c.mob = null;
			c.scold = false;
			c.crown = false;
			c.summoned = m.wasSummoned;
			decide(c, api);
			return;
		}
		if (m.chase) {
			// see the owl off, come back, and enjoy it for a moment
			var x = Y.OX + rand(30, 60);
			c.push(scolding(true),
				api.fly(null, x, rand(5, 20), { frames: ['up', 'down'], speed: 130, undulate: { period: 0.5, flap: 0.3, amp: 4 }, tucked: 'tuck' }),
				api.fly(null, m.home, Y.branchTop(m.home - Y.OX)),
				scolding(false), api.faceTo(1), api.pose('front', 0.4),
				api.call(function (b) { b.crown = true; }), // who rules the roost
				api.pose('front', 1.4), api.pose('blink', 0.12), api.pose('front', 1.2),
				api.call(function (b) { b.crown = false; m.done = true; }));
			return;
		}
		if (m.victory) {
			// the owl is gone: every mobber gets a crown for a moment
			m.victory = false;
			if (Math.abs(c.x - m.x) > 1 || Math.abs(c.y - perchY) > 1) c.push(api.fly(null, m.x, perchY)); // back from a dive
			c.push(scolding(false), api.pose('front', rand(0.2, 0.6)),
				api.call(function (b) { b.crown = true; }),
				api.pose('front', rand(1.2, 1.8)), api.pose('blink', 0.12), api.pose('front', rand(1, 1.6)),
				api.call(function (b) { b.crown = false; m.done = true; }));
			return;
		}
		if (!m.settled) {
			m.settled = true;
			c.push(scolding(true), api.fly(null, m.x, perchY), api.faceTo(m.face));
			return;
		}
		if (m.dive) {
			var target = m.dive;
			m.dive = null;
			c.push(dive(target), api.faceTo(m.face));
			return;
		}
		// a bout of scolding: dee-dee-dee with wing and tail flicks
		c.push(scolding(true));
		var n = Math.floor(rand(2, 5));
		for (var i = 0; i < n; i++) c.push(api.pose('perch', rand(0.15, 0.3)), api.pose('hop_crouch', 0.1));
		// now and then it hops a little closer, but not too close
		var owlX = s.owl.x, gap = Math.abs(m.x - owlX);
		if (s.level >= 3 && gap > 30 && chance(0.4)) {
			var step = m.face * Math.floor(rand(3, 6));
			m.x += step;
			c.push(api.hop(step), api.faceTo(m.face));
		}
		c.push(scolding(false), api.pose(chance(0.3) ? (m.face > 0 ? 'look_r' : 'look_l') : 'perch', rand(0.2, 0.6)));
	}

	// Tuck the seed into the bark of the trunk for later.
	function cacheSeed(c, api) {
		c.push(api.fly('trunk'), api.climb(-rand(3, 9), ['cling', 'cling_peck']), api.pose('cling', 0.3),
			api.pose('cling_peck', 0.15), api.pose('cling_seed', 0.6),
			api.pose('cling_peck', 0.15), api.pose('cling', 0.2), api.pose('cling_peck', 0.15),
			api.call(function (b) { b.seed = false; }), api.pose('cling', 0.4));
	}

	// On a branch: eat the seed it carried here, else look around for what's next.
	function onBranch(c, api) {
		c.face = -1; // face the feeder
		if (!c.seed && goWorm(c, api)) return;
		if (!c.seed && c.lookedFrom !== c.spot) {
			// new perch, nothing to eat: have a look around first
			c.lookedFrom = c.spot;
			c.push.apply(c, lookAround(api));
			return;
		}
		if (c.seed) {
			// pin the seed under its toes and peck it open, side on or facing us
			if (chance(0.5)) footPecks(c, api, Math.floor(rand(1, 3)));
			else frontPecks(c, api);
			c.push(api.call(function (b) { b.seed = false; b.lookedFrom = b.spot; }), api.pose('perch', 0.3));
			c.push.apply(c, lookAround(api));
			return;
		}
		if (!c.bathed && chance(0.2) && goBath(c, api)) {
			c.bathed = true;
			return;
		}
		if (c.visits > 0 && chance(0.12) && goGround(c, api)) return;
		if (c.visits > 0 && (goGarden(c, api, 0.15) || api.goSnowman(c, 0.2))) return;
		if (c.visits > 0 && chance(0.75)) {
			if (goFeed(c, api)) return;
			c.push.apply(c, lookAround(api));
			return;
		}
		api.leave(c);
	}

	function decide(c, api) {
		if (c.mob) {
			mob(c, api);
			return;
		}
		var kind = c.spot ? SPOTS[c.spot].kind : null;

		if (c.onGround) {
			c.onGround = false;
			if (!goBranch(c, api)) api.leave(c);
			return;
		}

		if (!kind) {
			// just arrived from off-screen
			if (goWorm(c, api)) return;
			if (goGarden(c, api, 0.12) || api.goSnowman(c, 0.25)) return;
			if (!goFeed(c, api) && !goBranch(c, api)) api.leave(c);
			return;
		}

		if (kind === 'seedHead' || kind === 'gall') {
			c.visits--;
			if (c.visits > 0 && goGarden(c, api, 0.25)) return;
			if (!goBranch(c, api)) api.leave(c);
			return;
		}

		if (kind === 'rim' || kind === 'bath') {
			if (c.visits > 0 && chance(0.5) && goFeed(c, api)) return;
			if (!goBranch(c, api)) api.leave(c);
			return;
		}

		if (kind === 'tray' || kind === 'cling' || kind === 'hang' || kind === 'top') {
			// done at the feeder: off to a branch (or straight to the trunk to cache)
			if (c.seed && chance(0.2) && !api.isTaken('trunk')) {
				cacheSeed(c, api);
				return;
			}
			if (!goBranch(c, api)) api.leave(c);
			return;
		}

		if (kind === 'branch') {
			onBranch(c, api);
			return;
		}

		// the trunk, after caching, or the snowman
		if (!goBranch(c, api)) api.leave(c);
	}

	// The scold marks: little zigzag "dee" notes off the bill, more of them
	// as the alarm rises.
	function drawDees(ctx, c, n) {
		var flick = Math.floor(c.t * 6);
		for (var i = 0; i < n; i++) {
			var x = Math.round(c.x + c.face * (9 + i * 4)), y = Math.round(c.y - 15 - ((i + flick) % 2));
			ctx.fillStyle = i % 2 ? '#fae28c' : '#ffffff';
			ctx.fillRect(x, y, 1, 1);
			ctx.fillRect(x + 1, y - 1, 1, 1);
			ctx.fillRect(x, y - 2, 1, 1);
			ctx.fillRect(x + 1, y - 3, 1, 1);
		}
	}

	// ---------------------------------------------- Santa hats, December 24-25

	// Facing right, the tip flopping back. The two white rows are the brim.
	var HAT = [
		'.....ooo....',
		'...oorrRoo..',
		'..orrrrrrRo.',
		'.oorrrrrrrro',
		'oWWoWWWWWWWW',
		'oWWowwwwwwww',
		'.oo.........'
	];
	var HAT_COLORS = { o: '#6e0f18', r: '#c8202c', R: '#e8505a', W: '#ffffff', w: '#cfd8e2' };
	// Where the brim sits in each frame: its left end and upper row, in sprite
	// pixels. Upside down when the bird is (it must be on tight).
	var BRIM = {
		front: [10, 12], blink: [10, 12], look_l: [10, 12], look_r: [10, 12], puff: [10, 13],
		front_hold: [10, 13], front_bow: [10, 15], front_peck: [10, 16],
		perch: [17, 12], perch_blink: [17, 12], carry_perch: [17, 12], carry_perch_b: [17, 12],
		hop_crouch: [17, 13], foot_hold: [17, 13], hop_air: [16, 12], tuck: [16, 12], carry_tuck: [16, 12],
		peck: [18, 17], grab: [18, 17], hammer: [17, 17], foot_peck: [17, 17], dip: [18, 21], sip: [16, 11],
		cling: [11, 2], cling_seed: [11, 2], cling_peck: [11, 3],
		glide: [16, 13], up: [17, 14], down: [17, 14], carry_fly: [17, 14], carry_fly_down: [17, 14],
		bathe_dip: [17, 17], bathe_flick: [17, 14],
		hang: [17, 15, true], hang_peck: [17, 10, true]
	};

	// what it wears today, for the list too; above: rows over the head
	function hat() { return Y.specialDay() === 'christmas' ? { above: 4, draw: drawHat } : null; }

	function drawHat(ctx, c, box) {
		var brim = BRIM[c.frame];
		if (!brim) return;
		HAT.forEach(function (row, j) {
			var y = box.y + brim[1] + (brim[2] ? 4 - j : j - 4);
			for (var i = 0; i < row.length; i++) {
				if (row[i] === '.') continue;
				var x = brim[0] - 4 + i;
				ctx.fillStyle = HAT_COLORS[row[i]];
				ctx.fillRect(c.face > 0 ? box.x + x : box.x + c.def.w - 1 - x, y, 1, 1);
			}
		});
	}

	// Bathing birds sit in the water; a carried seed shows in the bill.
	function drawExtra(ctx, c, box, api) {
		if (c.scold && c.mob) drawDees(ctx, c, c.mob.ev.level);
		if (hat()) drawHat(ctx, c, box);
		if (c.crown && (c.frame === 'front' || c.frame === 'blink')) {
			if (hat()) Y.drawCrown(ctx, Math.round(c.x) - (c.face > 0 ? 4 : 1), Math.round(c.y) - 23); // on top of the hat
			else Y.drawCrown(ctx, Math.round(c.x) - 2, Math.round(c.y) - 20);
		}
		if (c.frame === 'bathe_dip' || c.frame === 'bathe_flick') {
			api.drawBathWater(ctx, c, 6, 2);
		}
		var beak = BEAK[c.frame];
		if (c.seed && beak) {
			var x = c.face > 0 ? box.x + beak[0] : box.x + c.def.w - 1 - beak[0];
			ctx.fillStyle = '#3a3a3c';
			ctx.fillRect(x, box.y + beak[1] + 1, 2, 1);
			ctx.fillStyle = '#e8e4da';
			ctx.fillRect(x + (c.face > 0 ? 1 : 0), box.y + beak[1] + 1, 1, 1);
		}
	}

	WIB.addSpecies({
		code: 'bcch',
		name: 'Black-capped Chickadee',
		url: 'https://www.inaturalist.org/taxa/144815-Poecile-atricapillus',
		sheet: 'bcch.png',
		// side views have room for the long tail on the left
		w: 32, h: 28, // and 4 on the right for an inchworm in the bill
		// frames in the sprite sheet, left to right
		frames: ['front', 'blink', 'look_l', 'look_r', 'puff', 'perch', 'hop_crouch', 'hop_air',
			'peck', 'hammer', 'hang', 'cling', 'cling_peck', 'cling_seed', 'glide', 'up', 'down',
			'hang_peck', 'sip', 'bathe_dip', 'bathe_flick', 'dip',
			// a seed held in the feet and pecked open (the seed is drawn in)
			'foot_hold', 'foot_peck', 'front_hold', 'front_bow', 'front_peck',
			'tuck', 'perch_blink',
			// with an inchworm in the bill
			'grab', 'carry_perch', 'carry_perch_b', 'carry_fly', 'carry_fly_down', 'carry_tuck'],
		// where each frame touches its perch, in sprite pixels
		anchor: {
			front: [14, 28], blink: [14, 28], look_l: [14, 28], look_r: [14, 28], puff: [14, 28],
			perch: [17, 28], hop_crouch: [17, 28], hop_air: [17, 28], peck: [15, 28], hammer: [17, 28],
			glide: [18, 28], up: [16, 27], down: [16, 27],
			hang: [17, 0], hang_peck: [15, 0],
			dip: [16, 28], sip: [17, 28],
			bathe_dip: [16, 25], bathe_flick: [16, 26], // sitting in the water
			cling: [22, 11], cling_peck: [22, 11], cling_seed: [22, 11],
			foot_hold: [17, 28], foot_peck: [17, 28], // same anchor: only the head bobs
			front_hold: [14, 28], front_bow: [14, 28], front_peck: [14, 28],
			tuck: [17, 26], perch_blink: [17, 28],
			grab: [15, 28], carry_perch: [17, 28], carry_perch_b: [17, 28],
			carry_fly: [16, 27], carry_fly_down: [16, 27], carry_tuck: [17, 26]
		},
		hat: hat,
		kit: 'flier',
		flight: {
			frames: ['up', 'down'],
			// bouncy: a quick burst of flaps, then a longer dive with wings tucked
			tucked: 'tuck',
			undulate: { period: 0.5, flap: 0.3, amp: 4 },
			glide: 'glide',
			landFrame: function (kind) {
				return kind === 'cling' || kind === 'trunk' ? 'cling' : kind === 'hang' ? 'hang' : 'perch';
			}
		},
		// out from dawn to dusk all year, up to three at once
		when: { times: ['dawn', 'day', 'dusk'], weight: 3, max: 3 },
		init: function (c) {
			c.frame = 'up';
			c.seed = false;
			c.visits = Math.floor(rand(2, 6));
		},
		decide: decide,
		drawExtra: drawExtra,
		still: function (api, make) {
			var a = make();
			a.x = SPOTS.tray0.x; a.y = SPOTS.tray0.y; a.frame = 'front'; a.face = 1;
			var b = make();
			b.x = SPOTS.branch1.x; b.y = SPOTS.branch1.y; b.frame = 'perch'; b.face = -1;
			return [a, b];
		}
	});
})();
