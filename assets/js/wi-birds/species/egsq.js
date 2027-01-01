/*
 * WI Birds critter: Eastern Gray Squirrel (now and then a black one).
 *
 * Here all year. Bounds in from the edge, cleans up spilled seed, and in fall
 * buries acorns in the lawn (in winter it digs them up again). It tries the
 * feeder pole and is stopped by the baffle every time. It also leaps for the
 * tray, from the lawn or off the oak's low limb, and misses. In winter it
 * eats the seed off the snowman's hat, or runs off with its carrot nose. It
 * goes up the oak and out along the low limb, where the birds make way for
 * it, and comes back down head first. Two of them chase each other along the
 * limb. In the garden it often goes home into the brush pile, rump last.
 * Not a bird, so no banding code.
 */
(function () {
	'use strict';

	var WIB = window.WIBirds;
	if (!WIB || !WIB.addSpecies) return;
	var Y = WIB.yard;
	var SPOTS = Y.SPOTS, W = Y.W, GROUND = Y.GROUND;
	var rand = Y.rand, chance = Y.chance, pick = Y.pick;

	var SEED_X = [[Y.FEEDER_X - 45, Y.FEEDER_X + 55], [W + 190, W + 248]]; // spilled seed, the food pile
	var LAWN_X = [[Y.BATH_X + 26, Y.OX + 225], [W + 188, W + 252]]; // soft ground for acorns
	var POLE_FOOT = GROUND - 18; // y with its hind feet at the bottom of the pole
	var BAFFLE = { reach: 7, y: 101 }; // hugging the side of the baffle

	// The oak's trunk from either scene: its bark at height y, which way a
	// climber faces, and where on the ground to jump from.
	var TREE = [
		{ x: Y.trunkLeft, face: 1, base: Y.trunkLeft(GROUND) - 26 },
		{ x: function (y) { return Y.trunkRight(y + Y.OY) + 1; }, face: -1, base: Y.trunkRight(GROUND + Y.OY) + 30 }
	];
	function treeFor(c) { return TREE[Y.sceneOf(c.x)]; }
	function limbTop(x) { return Y.branchTop(x - Y.OX); }

	// ---------------------------------------------------------------- tasks

	// Bound along to x, over the lawn or (footing given) along a limb.
	function run(x, speed, footing) {
		var sx, dur;
		return {
			start: function (c) {
				sx = c.x;
				dur = Math.abs(x - sx) / (speed || 75);
				if (x !== sx) c.face = x > sx ? 1 : -1;
			},
			run: function (c, t) {
				var p = dur ? Math.min(1, t / dur) : 1, stride = (t / 0.26) % 1;
				c.x = sx + (x - sx) * p;
				if (footing) c.y = footing(c.x);
				c.frame = stride < 0.5 ? 'run_a' : 'run_b';
				c.hopY = p < 1 && stride < 0.5 ? -Math.sin(stride * 2 * Math.PI) * 2 : 0;
				return p >= 1;
			}
		};
	}

	// Jump to a point, stretched out.
	function leap(x, y) {
		var sx, sy, dur, arc;
		return {
			start: function (c) {
				sx = c.x;
				sy = c.y;
				var dist = Math.sqrt((x - sx) * (x - sx) + (y - sy) * (y - sy));
				dur = Math.max(0.22, dist / 170);
				arc = Math.min(12, 4 + dist * 0.1);
				c.hopY = 0;
				if (x !== sx) c.face = x > sx ? 1 : -1;
			},
			run: function (c, t) {
				var p = Math.min(1, t / dur);
				c.x = sx + (x - sx) * p;
				c.y = sy + (y - sy) * p - Math.sin(Math.PI * p) * arc;
				c.frame = 'run_a';
				if (p >= 1) c.y = y;
				return p >= 1;
			}
		};
	}

	// Up the trunk, or down it head first, in quick hitches with pauses.
	function scramble(tree, toY, speed) {
		var sy, dur;
		return {
			start: function (c) {
				sy = c.y;
				dur = Math.abs(toY - sy) / (speed || 60);
				c.face = tree.face;
				c.hopY = 0;
			},
			run: function (c, t) {
				var p = dur ? Math.min(1, t / dur) : 1;
				var up = toY < sy;
				// down comes in little steps, a grip at a time
				var q = up ? p : Math.min(1, Math.floor(t / 0.09) * 0.09 / dur);
				if (p >= 1) q = 1;
				c.y = sy + (toY - sy) * q;
				c.x = tree.x(c.y);
				c.frame = up ? (Math.floor(t / 0.09) % 2 ? 'climb_b' : 'climb_a') : 'hang';
				return p >= 1;
			}
		};
	}

	// ----------------------------------------------------------- on the lawn

	function lookAround(c, api) {
		c.push(api.pose('alert', rand(0.6, 1.4)));
		if (chance(0.5)) flick(c, api);
	}

	// the nervous tail
	function flick(c, api) {
		var n = Math.floor(rand(2, 5));
		for (var i = 0; i < n; i++) c.push(api.pose('tail_up', 0.12), api.pose('stand', 0.14));
	}

	function eat(c, api) {
		var bites = Math.floor(rand(8, 18));
		for (var i = 0; i < bites; i++) c.push(api.pose('eat_a', 0.13), api.pose('eat_b', 0.13));
		if (chance(0.3)) c.push(api.pose('front', rand(0.8, 1.6)));
		c.push(api.pose('stand', rand(0.3, 0.7)), api.pose('blink', 0.12), api.pose('stand', rand(0.2, 0.6)));
	}

	// There in a bound or two, with stops to check for trouble.
	function boundTo(c, api, from, to) {
		var x = from;
		while (Math.abs(to - x) > 1) {
			var left = to - x, step = Math.abs(left) > 80 ? (left > 0 ? 1 : -1) * rand(45, 75) : left;
			x += step;
			c.push(run(x));
			if (Math.abs(to - x) > 1) c.push(api.pose(chance(0.6) ? 'stand' : 'alert', rand(0.2, 0.7)));
		}
	}

	function digging(c, api, n) {
		function scrape(b) {
			for (var i = 0; i < 2; i++) {
				api.particle({
					x: b.x + b.face * rand(14, 19), y: GROUND - 1, vx: b.face * -rand(4, 18), vy: -rand(10, 24),
					color: Y.isWinter() ? '#e8eef6' : pick(['#5a4030', '#6e5038']), floor: GROUND, life: rand(0.3, 0.6)
				});
			}
		}
		for (var i = 0; i < n; i++) c.push(api.call(scrape), api.pose('dig_a', 0.13), api.pose('dig_b', 0.13));
	}

	// An acorn goes in the ground in fall and comes back out in winter.
	function acorn(c, api, range) {
		boundTo(c, api, c.x, rand(range[0], range[1]));
		digging(c, api, Math.floor(rand(5, 9)));
		if (Y.season() === 'fall') {
			for (var i = 0; i < 3; i++) c.push(api.pose('dig_b', 0.2), api.pose('stand', 0.1)); // pat it down
			c.push(api.pose('alert', rand(0.8, 1.4))); // did anyone see that?
		} else {
			eat(c, api);
		}
	}

	// -------------------------------------------------------- the feeder pole

	function goPole(c, api) {
		var side = c.x < Y.FEEDER_X ? -1 : 1;
		// one squirrel per side
		if (api.critters().some(function (o) { return o !== c && o.pole === side; })) side = -side;
		c.pole = side;
		var pole = Y.FEEDER_X + side * 2, wide = Y.FEEDER_X + side * BAFFLE.reach;
		boundTo(c, api, c.x, pole + side * 20);
		c.push(api.faceTo(-side), api.pose('alert', rand(0.7, 1.2)));
		flick(c, api);
		var tries = Math.floor(rand(2, 4));
		for (var i = 0; i < tries; i++) {
			c.push(leap(pole, POLE_FOOT), api.faceTo(-side), {
				// up the bare pole, then out around the baffle, scrabbling at it
				run: function (b, t) {
					var p = Math.min(1, t / 0.45), q = Math.max(0, Math.min(1, (t - 0.45) / 0.2)), s = Math.max(0, t - 0.65);
					b.x = pole + (wide - pole) * q;
					b.y = POLE_FOOT - 6 * p + (BAFFLE.y - POLE_FOOT + 6) * q - Math.min(4, s * 6);
					b.frame = Math.floor(t / (s ? 0.06 : 0.1)) % 2 ? 'climb_b' : 'climb_a';
					return t > 1.6;
				}
			}, api.pose('slip', 0.35), slide(pole, POLE_FOOT), api.call(function (b) {
				b.x = pole + side * 20;
				b.y = GROUND;
			}), api.pose('stand', rand(0.3, 0.6)));
			if (i < tries - 1) c.push(api.pose('alert', rand(0.5, 0.9)));
		}
		c.push(api.call(function (b) { b.pole = 0; }), api.pose('front', rand(1, 1.6)));
		flick(c, api);
	}

	// down the baffle, then down the pole
	function slide(pole, foot) {
		var sx, sy;
		return {
			start: function (c) { sx = c.x; sy = c.y; },
			run: function (c, t) {
				c.frame = 'slip';
				c.y = Math.min(foot, sy + 70 * t * t);
				c.x = sx + (pole - sx) * Math.max(0, Math.min(1, (c.y - 100) / 8));
				return c.y >= foot;
			}
		};
	}

	// ----------------------------------------------- the leap for the feeder

	// Two ways to miss the tray: where it jumps from, which way, and the feet's
	// x and y as it swipes at the tray and x where it comes down.
	var LEAPS = {
		lawn: { x: Y.FEEDER_X - 87, dir: 1, miss: { x: Y.FEEDER_X - 51, y: 84 }, land: Y.FEEDER_X - 53, up: 0 },
		limb: { x: SPOTS.branch0.x, dir: -1, miss: { x: Y.FEEDER_X + 50, y: 80 }, land: Y.FEEDER_X + 46, up: 6 }
	};
	var PULL = 380; // px/s2, what goes up...

	// Through the air, up to l.miss and down to the grass. l.up is how much
	// higher than both its start and the tray it goes.
	function flight(l, api) {
		var sx, sy, vy, atMiss, down, swiped = false;
		function timeTo(y) { return (vy + Math.sqrt(Math.max(0, vy * vy + 2 * PULL * (y - sy)))) / PULL; }
		return {
			start: function (c) {
				sx = c.x + 10 * l.dir; // it pushed off from its hind feet
				sy = c.y;
				vy = Math.sqrt(2 * PULL * (sy - Math.min(sy, l.miss.y) + l.up));
				atMiss = timeTo(l.miss.y);
				down = timeTo(GROUND);
			},
			run: function (c, t) {
				var q = Math.min(1, t / atMiss), r = Math.max(0, Math.min(1, (t - atMiss) / (down - atMiss)));
				c.x = sx + (l.miss.x - sx) * q + (l.land - l.miss.x) * r;
				c.y = Math.min(GROUND, sy - vy * t + PULL * t * t / 2);
				if (t < atMiss - 0.08) c.frame = PULL * t - vy > 40 ? 'soar_down' : 'soar';
				else if (t < atMiss + 0.14) c.frame = 'miss';
				else c.frame = Math.floor(t / 0.08) % 2 ? 'fall_b' : 'fall_a';
				if (!swiped && t >= atMiss) {
					swiped = true;
					clearOut(l, api);
				}
				return t >= down;
			}
		};
	}

	// Whoever was eating at that side of the feeder leaves.
	function clearOut(l, api) {
		api.critters().forEach(function (o) {
			var kind = o.spot && SPOTS[o.spot].kind;
			if (/^(tray|trayCling|cling|top|hang)$/.test(kind) && Math.abs(o.x - l.miss.x) < 34 && !o.leaving && !o.gone) api.scare(o);
		});
	}

	// It's where it jumps from already. All goes well until the tray.
	function goLeap(c, api, l) {
		c.push(api.faceTo(l.dir), api.pose('alert', rand(0.5, 0.9)), api.pose('crouch', rand(0.5, 0.8)), api.pose('stand', 0.25), api.pose('crouch', rand(0.4, 0.7)),
			api.call(function (b) {
				api.claim(b, null);
				b.limb = false;
				b.pole = -l.dir; // busy at this side of the feeder
			}), api.pose('launch', 0.12), flight(l, api), api.call(function (b) {
				for (var i = 0; i < 6; i++) {
					api.particle({
						x: b.x + rand(-14, 14), y: GROUND - 1, vx: rand(-20, 20), vy: -rand(8, 22),
						color: Y.isWinter() ? '#e8eef6' : '#8a9a6a', floor: GROUND, life: rand(0.3, 0.6)
					});
				}
			}), api.pose('land', 0.16), api.pose('flop', rand(1.2, 2)), api.pose('land', 0.2), api.call(function (b) { b.pole = 0; }),
			api.pose('stand', rand(0.4, 0.7)), api.pose('front', rand(0.9, 1.5))); // nobody saw that
		flick(c, api);
	}

	function leapFromLawn(c, api) {
		boundTo(c, api, c.x, LEAPS.lawn.x);
		goLeap(c, api, LEAPS.lawn);
	}

	// ----------------------------------------------------------- the snowman

	var MAN = Y.SNOWMAN;
	// where the carrot goes, in its teeth or its paws, in sprite pixels
	var MOUTH = { stand: [41, 26], run_a: [41, 25], run_b: [42, 26], alert: [33, 14], eat_a: [35, 26], eat_b: [35, 27], land: [41, 26] };

	// Everyone off the snowman. It's a big squirrel, for a snowman.
	function clearSnowman(c, api) {
		api.critters().forEach(function (o) {
			if (o !== c && o.spot && SPOTS[o.spot].kind === 'snowman') api.scare(o);
		});
		api.claim(c, 'snowHat');
	}

	function goSnowman(c, api) {
		var steal = MAN.nose && (c.wantNose || chance(0.4)), side = steal || c.x < MAN.x ? -1 : 1; // the nose is on the left
		c.wantNose = false;
		boundTo(c, api, c.x, MAN.x + side * 34);
		c.push(api.faceTo(-side), api.pose('alert', rand(0.6, 1.1)), api.call(function (b) { clearSnowman(b, api); }));
		if (steal) stealNose(c, api);
		else eatHat(c, api, side);
		c.push(api.pose('stand', rand(0.3, 0.6)));
	}

	// Up on top, for the seed on the hat.
	function eatHat(c, api, side) {
		c.push(leap(MAN.x, SPOTS.snowHat.y), api.pose('stand', rand(0.3, 0.6)));
		eat(c, api);
		if (chance(0.5)) { c.push(api.faceTo(side)); eat(c, api); }
		c.push(leap(MAN.x + side * 32, GROUND), api.call(function (b) { api.claim(b, null); }));
	}

	// Up its front, a good tug, and away across the lawn to eat it.
	function stealNose(c, api) {
		var x = MAN.x - 9, y = MAN.top + 30, away = MAN.x - rand(70, 100);
		c.push(leap(x, y), api.faceTo(1), {
			run: function (b, t) {
				b.x = x;
				b.y = y - Math.min(8, Math.floor(t / 0.12) * 3) + (t > 0.8 ? Math.floor(t / 0.1) % 2 : 0);
				b.frame = t > 0.8 || Math.floor(t / 0.12) % 2 ? 'climb_b' : 'climb_a';
				return t > 1.5;
			}
		}, api.call(function (b) {
			b.carrot = MAN.nose ? 7 : 0; // unless another squirrel just had it
			MAN.nose = false;
			MAN.since = 0;
			api.claim(b, null);
		}), leap(MAN.x - 36, GROUND), run(away, 120), api.pose('stand', 0.3), api.pose('alert', rand(0.5, 0.9)));
		for (var i = 0; i < 7; i++) {
			for (var k = 0; k < 4; k++) c.push(api.pose('eat_a', 0.13), api.pose('eat_b', 0.13));
			c.push(api.call(function (b) { b.carrot--; }));
		}
		c.push(api.pose('front', rand(1, 1.8))); // what carrot?
		flick(c, api);
	}

	function drawCarrot(ctx, c, box) {
		var at = c.carrot > 0 && MOUTH[c.frame];
		if (!at) return;
		for (var i = 0; i < c.carrot; i++) { // the thick end in its teeth
			var x = at[0] + i;
			ctx.fillStyle = i % 3 === 2 ? '#c2550f' : '#e8792b';
			ctx.fillRect(c.face > 0 ? box.x + x : box.x + c.def.w - 1 - x, box.y + at[1], 1, i < 4 ? 2 : 1);
		}
	}

	// Somebody always finds the snowman a new nose, when nobody's looking or
	// after a minute or so.
	WIB.addAmbience({
		update: function (dt, api) {
			if (MAN.nose) return;
			MAN.since += dt;
			if (MAN.since < (Y.view.scene === 0 && Y.isWinter() ? 75 : 20)) return;
			if (!api.critters().some(function (c) { return c.carrot > 0; })) MAN.nose = true;
		}
	});

	// ------------------------------------------------------------ in the oak

	function hunter(api) {
		return api.critters().some(function (o) { return (o.def.code === 'ghow' || o.def.code === 'coha') && !o.gone; });
	}

	function ontoTrunk(c, tree, from) {
		c.push(run(tree.base), leap(tree.x(from), from));
	}

	// Up the trunk and out along the low limb to a free place.
	function goLimb(c, api) {
		var spots = ['branch0', 'branch1', 'branch2'].filter(function (s) { return !api.isTaken(s); });
		if (!spots.length || hunter(api) || api.critters().some(function (o) { return o !== c && o.limb; })) return false;
		var spot = pick(spots), step = Y.OX + 240;
		api.claim(c, spot);
		c.limb = true;
		boundTo(c, api, c.x, TREE[0].base);
		ontoTrunk(c, TREE[0], 96);
		c.push(scramble(TREE[0], 58), leap(step, limbTop(step)), run(SPOTS[spot].x, 55, limbTop), api.pose('stand', 0.4));
		return true;
	}

	function onLimb(c, api) {
		if (c.wantLeap || chance(0.25)) {
			c.wantLeap = null;
			c.push(run(LEAPS.limb.x, 55, limbTop));
			goLeap(c, api, LEAPS.limb);
			return;
		}
		eat(c, api);
		lookAround(c, api);
		if (chance(0.5)) eat(c, api);
		downTrunk(c, api);
	}

	function downTrunk(c, api) {
		var step = Y.OX + 240;
		c.push(run(step, 55, limbTop), leap(Y.trunkLeft(58), 58), api.faceTo(1), api.pose('hang', 0.3),
			scramble(TREE[0], 76, 45), api.pose('hang', rand(0.3, 0.8)), scramble(TREE[0], 100, 45),
			leap(TREE[0].base, GROUND), api.call(function (b) {
				api.claim(b, null);
				b.limb = false;
			}), api.pose('stand', 0.3));
	}

	// ------------------------------------------------------- coming and going

	function upAndAway(c, api, fast) {
		var tree = treeFor(c);
		c.push(scramble(tree, -Y.OY - 22, fast ? 120 : 55), api.call(api.gone));
	}

	function offEdge(c, api) {
		// in the garden always to the right: the brush pile is in the way on the left
		var garden = Y.sceneOf(c.x) === 1, to = garden ? Y.WW + 30 : c.x < W / 2 ? -30 : W + 30;
		c.push(run(to), api.call(api.gone));
	}

	// Home into the brush pile, for one on the lawn to either side of it.
	var DOOR = { near: 21, half: 2, in: -30, sniff: 'crouch', stuck: ['dig_a', 'dig_b'], crawl: 'flop' };
	function toDoor(doorway) { return doorway.jamb + DOOR.near * doorway.out; } // where it stops first
	function homeToBrush(c, api, doorway) {
		boundTo(c, api, c.x, toDoor(doorway));
		c.push(api.faceTo(-doorway.out));
		api.squeezeIn(c, doorway, DOOR);
	}

	function leave(c, api) {
		if (c.limb) { downTrunk(c, api); c.push(api.call(function (b) { offEdge(b, api); })); return; }
		if (c.x > toDoor(Y.DOORWAY.right) && chance(0.6)) { homeToBrush(c, api, Y.DOORWAY.right); return; }
		if (!hunter(api) && chance(0.5)) {
			ontoTrunk(c, treeFor(c), 96);
			upAndAway(c, api);
		} else {
			offEdge(c, api);
		}
	}

	// Up the oak, from wherever it is.
	function flee(c, api) {
		var tree = treeFor(c), inTree = c.y < GROUND && !c.pole && Math.abs(c.x - tree.x(c.y)) < 110;
		c.hopY = 0;
		if (!inTree) {
			if (c.y < GROUND) c.push(leap(c.x + (c.x < Y.FEEDER_X ? -14 : 14), GROUND));
			c.push(run(tree.base, 130));
		}
		c.pole = 0;
		if (inTree && Math.abs(c.y - limbTop(c.x)) < 5 && c.x < Y.OX + 236 && c.x > Y.OX + 150) c.push(run(Y.OX + 240, 120, limbTop));
		var onBark = inTree && Math.abs(c.x - tree.x(c.y)) < 3;
		if (!onBark) c.push(leap(tree.x(inTree ? 50 : 96), inTree ? 50 : 96));
		c.push(api.call(function (b) { api.claim(b, null); }));
		upAndAway(c, api, true);
	}

	function decide(c, api) {
		if (!c.landed) {
			c.landed = true;
			// just in from the oak's side of the garden: often it's only on its way home
			if (c.face > 0 && Y.sceneOf(c.x + 30) === 1 && c.x < toDoor(Y.DOORWAY.left) && chance(0.4)) { homeToBrush(c, api, Y.DOORWAY.left); return; }
		}
		if (c.limb) { onLimb(c, api); return; }
		var scene = Y.sceneOf(Math.max(1, Math.min(Y.WW - 1, c.x + c.face * 30))), s = Y.season();
		if (c.wantPole) {
			c.wantPole = false;
			goPole(c, api);
			return;
		}
		if (c.wantLeap) {
			if (c.wantLeap === 'limb' && goLimb(c, api)) return;
			c.wantLeap = null;
			leapFromLawn(c, api);
			return;
		}
		if (c.wantNose && s === 'winter' && !api.isTaken('snowHat')) { goSnowman(c, api); return; }
		if (--c.visits < 0) { api.leave(c); return; }
		if (!scene && s === 'winter' && chance(0.3) && !api.isTaken('snowHat')) { goSnowman(c, api); return; }
		var r = Math.random();
		if (!scene && r < 0.2) { (chance(0.6) ? goPole : leapFromLawn)(c, api); return; }
		if (!scene && r < 0.45 && goLimb(c, api)) return;
		if (r > (s === 'fall' ? 0.65 : 0.85) && (s === 'fall' || s === 'winter')) { acorn(c, api, LAWN_X[scene]); return; }
		boundTo(c, api, c.x, rand(SEED_X[scene][0], SEED_X[scene][1]));
		if (chance(0.4)) lookAround(c, api);
		eat(c, api);
	}

	// where a party hat (hats.js) sits, for the New Year's party (events/party.js)
	var BRIM = {
		stand: [33, 19], tail_up: [33, 19], alert: [25, 10], front: [19, 10], run_a: [34, 19], run_b: [34, 20],
		blink: [33, 19]
	};

	WIB.addSpecies({
		code: 'egsq',
		bird: false,
		name: 'Eastern Gray Squirrel',
		url: 'https://www.inaturalist.org/taxa/46017-Sciurus-carolinensis',
		sheet: 'egsq.png', // second row: the black form
		w: 44, h: 36,
		frames: ['stand', 'blink', 'tail_up', 'eat_a', 'eat_b', 'alert', 'front', 'run_a', 'run_b', 'dig_a', 'dig_b',
			'climb_a', 'climb_b', 'hang', 'slip',
			// leaping for the feeder
			'crouch', 'launch', 'soar', 'soar_down', 'miss', 'fall_a', 'fall_b', 'land', 'flop'],
		// between the feet on the ground, and below the body in the air; the hind
		// feet when it pushes off; where the feet touch the bark when climbing
		anchor: {
			stand: [23, 36], blink: [23, 36], tail_up: [23, 36], eat_a: [23, 36], eat_b: [23, 36], alert: [23, 36],
			front: [22, 36], run_a: [23, 36], run_b: [23, 36], dig_a: [23, 36], dig_b: [23, 36],
			climb_a: [26, 18], climb_b: [26, 18], hang: [26, 18], slip: [26, 18],
			crouch: [23, 36], launch: [13, 36], soar: [23, 36], soar_down: [23, 36], miss: [23, 36],
			fall_a: [23, 36], fall_b: [23, 36], land: [23, 36], flop: [23, 36]
		},
		brim: BRIM,
		kit: 'walker',
		when: { times: ['dawn', 'day', 'dusk'], weight: 1.2, max: 2 },
		init: function (c) {
			c.frame = 'run_a';
			c.row = chance(0.1) ? 1 : 0; // about one in ten is black
			c.visits = Math.floor(rand(3, 7));
		},
		leave: leave,
		flee: flee,
		decide: decide,
		drawExtra: drawCarrot,
		still: function (api, make) {
			var a = make();
			a.x = Y.BATH_X + 50; a.y = GROUND; a.frame = 'eat_a'; a.face = 1; a.row = 0;
			return [a];
		}
	});

	// Up in the oak: small birds get out of its way, and it gets out of the
	// way of an owl or a hawk.
	WIB.addAmbience({
		update: function (dt, api) {
			var all = api.critters();
			all.forEach(function (c) {
				if (c.def.code !== 'egsq' || c.pole || c.y > GROUND - 20) return;
				all.forEach(function (o) {
					if (o === c || o.leaving || o.gone) return;
					var dx = Math.abs(o.x - c.x), dy = Math.abs(o.y - c.y);
					if ((o.def.code === 'ghow' || o.def.code === 'coha') && !c.leaving && dx < 90 && dy < 70) { api.scare(c); return; }
					var kind = o.spot && SPOTS[o.spot].kind;
					if (/^(branch|trunk|sap|snowman)$/.test(kind) && !o.mob && !o.battle && o.def !== c.def && dx < 18 && dy < 22) api.scare(o);
				});
			});
		}
	});

	// A squirrel for one of the two feeder scenes: one that's on the lawn, or a
	// new one.
	function volunteer(api) {
		var def = api.species('egsq');
		if (!def) return null;
		var here = api.critters().filter(function (c) { return c.def === def && !c.gone && !c.leaving && !c.pole; });
		var c = here.filter(function (o) { return !o.limb && o.x < W; })[0];
		if (!c && api.countOf(def) < api.maxOf(def)) {
			c = api.spawn(def);
			if (c.x > W) { c.x = W + 20; c.face = -1; } // called in from the garden's side
		}
		if (!c && here.length) { // or one from up in the oak or over in the garden
			c = here[0];
			if (!c.limb) { c.clear(); c.push(run(W + 20, 130)); }
		}
		return c || null;
	}

	WIB.addEvent({
		name: 'Squirrel vs. baffle',
		critter: 'egsq',
		scene: 0,
		when: { times: ['dawn', 'day', 'dusk'] },
		every: [240, 600],
		start: function (api) {
			var c = volunteer(api);
			if (c) c.wantPole = true;
			return {};
		},
		update: function () { return true; }
	});

	WIB.addEvent({
		name: 'Squirrel\u2019s big leap',
		critter: 'egsq',
		scene: 0,
		when: { times: ['dawn', 'day', 'dusk'] },
		every: [300, 800],
		start: function (api) {
			var c = volunteer(api);
			if (c) c.wantLeap = pick(['lawn', 'limb']);
			return {};
		},
		update: function () { return true; }
	});

	WIB.addEvent({
		name: 'Squirrel steals the snowman\u2019s nose',
		critter: 'egsq',
		scene: 0,
		when: { seasons: ['winter'], times: ['dawn', 'day', 'dusk'] },
		every: [300, 700],
		start: function (api) {
			var c = volunteer(api);
			if (c) c.wantNose = MAN.nose = true;
			return {};
		},
		update: function () { return true; }
	});

	// Follow another squirrel's every move, a little way behind it.
	function chasing(lead) {
		var trail = [], held = 0;
		return {
			run: function (c, t, dt) {
				if (!lead.gone) trail.push({ x: lead.x, y: lead.y, face: lead.face, frame: lead.frame, hopY: lead.hopY });
				var near = !lead.gone && Math.abs(lead.x - c.x) + Math.abs(lead.y - c.y) < 40;
				held = near ? held + dt : 0;
				if (trail.length && !near && Math.abs(trail[0].x - c.x) > 6 && c.y === GROUND && trail[0].y === GROUND) {
					// first over to where the other one set off from
					c.face = trail[0].x > c.x ? 1 : -1;
					c.x += c.face * 110 * dt;
					c.frame = Math.floor(t / 0.13) % 2 ? 'run_b' : 'run_a';
				} else if (trail.length && !near) {
					var m = trail.shift();
					c.x = m.x; c.y = m.y; c.face = m.face; c.frame = m.frame; c.hopY = m.hopY;
				} else if (held > 0.2) {
					c.frame = 'stand';
				}
				return lead.gone && !trail.length;
			}
		};
	}

	WIB.addEvent({
		name: 'Squirrel chase',
		critter: 'egsq',
		scene: 0,
		when: { times: ['dawn', 'day', 'dusk'] },
		every: [300, 800],
		start: function () { return { t: 0 }; },
		// nobody plays while there's an owl or a hawk about: wait it out a while
		update: function (s, dt, api) {
			s.t += dt;
			if (hunter(api)) return s.t > 60;
			chase(api);
			return true;
		}
	});

	// Up the oak, out along the limb and back, down and away. A squirrel on
	// the lawn by the feeder joins in; any others clear off.
	function chase(api) {
		var def = api.species('egsq');
		if (!def) return;
		var here = api.critters().filter(function (c) { return c.def === def && !c.gone && !c.leaving; });
		var free = here.filter(function (c) { return !c.limb && !c.pole && c.y === GROUND && c.x < TREE[0].base; });
		here.forEach(function (c) { if (free.indexOf(c) < 0) api.scare(c); });
		free.sort(function (p, q) { return q.x - p.x; }); // nearest the oak leads
		while (free.length < 2) {
			var fresh = api.spawn(def);
			fresh.x = -30;
			fresh.y = GROUND;
			fresh.face = 1;
			free.push(fresh);
		}
		var a = free[0], b = free[1], tree = TREE[0], step = Y.OX + 240, tip = Y.OX + 172;
		[a, b].forEach(function (c) { c.clear(); c.visits = 0; c.summoned = true; });
		a.limb = b.limb = true; // keeps others off the limb
		a.push(api.pose('alert', a.x > 0 ? 0.6 : 0), run(tree.base, 95), leap(tree.x(96), 96), scramble(tree, 58, 80), leap(step, limbTop(step)),
			run(tip, 75, limbTop), api.pose('stand', 0.35), api.pose('tail_up', 0.15), api.pose('stand', 0.2),
			run(step - 12, 85, limbTop), leap(step - 6, GROUND), run(-30, 100), api.call(api.gone));
		b.push(chasing(a), api.call(api.gone));
	}
})();
