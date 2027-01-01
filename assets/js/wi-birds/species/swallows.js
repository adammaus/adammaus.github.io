/*
 * WI Birds species: the two swallows.
 *
 *   BARS  Barn Swallow: spring and summer. Picks up mud at the pond's rim and
 *         carries it off to a nest under some eave.
 *   TRES  Tree Swallow: mostly in spring. Catches a feather out of the air
 *         and takes it to the nest box, when the wren isn't using it.
 *
 * Otherwise they do the same things, and like each other's company. In the air
 * most of the time: long, low sweeps over the lawn and the pond, up and around
 * at the end of each, snapping up bugs on the way, and right through the
 * midges when they dance (midges.js). They even drink in flight, the bill just
 * touching the water. In between they line up on a limb and twitter.
 */
(function () {
	'use strict';

	var WIB = window.WIBirds;
	if (!WIB || !WIB.addSpecies) return;
	var Y = WIB.yard;
	var W = Y.W, SPOTS = Y.SPOTS, BOX_X = Y.BOX_X;
	var rand = Y.rand, chance = Y.chance, pick = Y.pick, ease = Y.ease;

	var SPEED = 112; // px a second
	var BEAT = ['up', 'mid', 'down', 'mid'];
	var BODY = 9, LANDING = 12; // how far the body is above the feet: perched, and with the legs out
	var EDGE = [[26, W - 64], [26, W - 26]]; // how far out they turn, by scene (scene x); the trunk is in the way in the first
	var ROOM = 70; // less than that ahead of them and they turn
	var LOW = [82, 106], HIGH = [8, 60]; // how high a sweep ends (yard y)
	var SKIM = 136; // body height with the bill in the water
	var BILL = 13; // from the body to the bill tip

	var ROW = Y.ROWS; // where they line up, in either scene
	// the round hole in the nest box, in rows of pixels, and where a swallow
	// stands to have its face in it
	var HOLE = [[-1, 62, 4, 1], [-2, 63, 6, 1], [-3, 64, 8, 4], [-2, 68, 6, 1], [-1, 69, 4, 1]].map(function (r) { return [BOX_X + r[0], r[1], r[2], r[3]]; });
	var INSIDE = { x: BOX_X + 1, y: 85 };

	// what they carry, in pixels from the bill tip; and the tip in flight, in
	// sprite pixels (facing right)
	var MUD = [[0, -1, '#70503a'], [1, -1, '#70503a'], [0, 0, '#967052'], [1, 0, '#70503a']];
	var FEATHER = [[3, -4, '#fafaf6'], [1, -3, '#fafaf6'], [2, -3, '#fafaf6'], [0, -2, '#fafaf6'], [1, -2, '#fafaf6'], [2, -2, '#c4c8ce'],
		[-1, -1, '#fafaf6'], [0, -1, '#c4c8ce'], [-1, 0, '#c4c8ce']];
	var TIP = { up: [35, 20], mid: [35, 18], down: [35, 12], glide: [35, 15], tuck: [35, 15], snap: [35, 20], bank: [30, 8], land: [34, 13] };

	function swallow(c) { return c.def.swallow; }
	function draws(ctx, pixels, x, y, face) {
		pixels.forEach(function (p) {
			ctx.fillStyle = p[2];
			ctx.fillRect(Math.round(x) + (face > 0 ? p[0] : -p[0]), Math.round(y) + p[1], 1, 1);
		});
	}

	// ---------------------------------------------------------- in the air

	function flap(t) { return BEAT[Math.floor(t / 0.06) % 4]; }
	// a burst of flaps, then a glide, or with wings folded on the way down
	function wings(t, sinking) { return t % 1.5 < 0.55 ? flap(t) : t % 1.5 > 1.2 || !sinking ? 'glide' : 'tuck'; }

	// from its feet to its body, the first time it moves off
	function takeWing(c) {
		var fresh = !c.aloft;
		if (fresh) c.y -= BODY;
		c.aloft = true;
		c.perched = false;
		return fresh;
	}

	// Task: straight on to x, y in one long curve, level at both ends. catches:
	// 'bug' or 'feather', something to snap up along the way.
	function sweep(api, x, y, catches) {
		var sx, sy, dir, long, sag, slow, at;
		function height(q) { return sy + (y - sy) * ease(q) + sag * Math.pow(Math.sin(Math.PI * q), 2); }
		return {
			start: function (c) {
				slow = takeWing(c) ? 0.35 : 0; // up to speed
				if (c.spot) api.claim(c, null);
				sx = c.x;
				sy = c.y;
				dir = c.face = x > sx ? 1 : -1;
				long = Math.max(1, Math.abs(x - sx));
				sag = Math.min(rand(-8, 14), Math.max(0, 112 - Math.max(sy, y)));
				if (!catches) return;
				at = rand(0.45, 0.7);
				c[catches] = { x: sx + dir * (at * long + BILL), y: height(at) };
			},
			run: function (c, t) {
				var far = SPEED * (t < slow ? t * t / (2 * slow) : t - slow / 2), q = Math.min(1, far / long);
				c.x = sx + dir * far;
				c.y = height(q);
				c.frame = slow && t < 0.6 ? flap(t) : wings(t, y > sy + 12);
				if (catches && Math.abs(q - at) * long < 10) c.frame = 'snap';
				if (catches && c[catches] && q >= at) {
					c[catches] = null;
					if (catches === 'feather') c.carries = FEATHER;
				}
				return q >= 1;
			}
		};
	}

	// Task: up and around, and back the way it came, showing its back halfway.
	function turn() {
		var sx, sy, r, rise, dir, dur;
		return {
			start: function (c) {
				takeWing(c);
				sx = c.x;
				sy = c.y;
				dir = c.face;
				r = rand(13, 18);
				rise = Math.min(2 * r, Math.max(8, sy + 32)); // not out of the top
				dur = Math.PI * r * 1.15 / SPEED;
			},
			run: function (c, t) {
				var p = Math.min(1, t / dur), a = p * Math.PI;
				c.x = sx + dir * Math.sin(a) * r;
				c.y = sy - rise * (1 - Math.cos(a)) / 2;
				c.face = p < 0.5 ? dir : -dir;
				c.frame = p > 0.26 && p < 0.74 ? 'bank' : flap(t);
				return p >= 1;
			}
		};
	}

	// Task: up from below to a place to stand at x, y, slowing down, legs out at
	// the end.
	function alight(api, spot, x, y) {
		var from, by, to, dir, dur;
		function along(k, q) { return (1 - q) * (1 - q) * (1 - q) * from[k] + 3 * (1 - q) * (1 - q) * q * by[0][k] + 3 * (1 - q) * q * q * by[1][k] + q * q * q * to[k]; }
		return {
			start: function (c) {
				if (api.isTaken(spot) && c.spot !== spot) { dur = 0; c.tasks = []; return; } // somebody was faster
				takeWing(c);
				api.claim(c, spot);
				dir = c.face = x > c.x ? 1 : -1;
				from = [c.x, c.y];
				to = [x, y - LANDING];
				var dx = Math.abs(x - c.x), far = Math.sqrt(dx * dx + (to[1] - c.y) * (to[1] - c.y));
				by = [[c.x + dir * dx * 0.4, c.y], [x - dir * dx * 0.25, to[1] + 9]];
				dur = far * 1.5 / SPEED;
			},
			run: function (c, t) {
				if (!dur) return true;
				var p = Math.min(1, t / dur), q = 1 - Math.pow(1 - p, 1.5);
				c.x = along(0, q);
				c.y = along(1, q);
				c.frame = p < 0.3 ? wings(t + 0.6) : p < 0.86 ? flap(t) : 'land';
				if (p >= 0.86) c.y += LANDING;
				if (p < 1) return false;
				c.y = y;
				c.aloft = false;
				c.perched = true;
				return true;
			}
		};
	}

	// ------------------------------------------------------------ a drink

	// nobody in the way on the open water
	function calmWater(api) {
		return !api.critters().some(function (o) { return !o.gone && !swallow(o) && o.y > 130 && o.x > W + 78 && o.x < W + 172; });
	}

	// Down to the pond on a long slant, along it with the bill in the water, and
	// up again. Only with the room for it: true when it's on its way.
	function drink(c, api) {
		var dir = c.face, from = W + (dir > 0 ? 112 : 146), out = dir > 0 ? W + 320 : W + 40;
		var far = (from - c.x) * dir;
		if (c.scene !== 1 || far < 80 || SKIM - c.y > far * 0.6 || !calmWater(api)) return false;
		c.push(sweep(api, from, SKIM), touch(api, rand(28, 40)), sweep(api, out, rand(50, 84)));
		return true;
	}
	function touch(api, long) {
		var sx, rings = 0;
		function splash(c) {
			var x = c.x + c.face * (BILL - 1);
			WIB.ripple(x, SKIM + 4);
			for (var i = 0; i < 4; i++) {
				api.particle({ x: x, y: SKIM + 3, vx: c.face * rand(-10, 24), vy: rand(-26, -12), color: chance(0.5) ? '#84b6d6' : '#cfe8f6', floor: SKIM + 4, life: rand(0.3, 0.5) });
			}
		}
		return {
			start: function (c) { sx = c.x; },
			run: function (c, t) {
				var far = SPEED * 0.85 * t;
				c.x = sx + c.face * far;
				c.y = SKIM;
				c.frame = 'skim';
				if (far >= rings * long / 2) { rings++; splash(c); }
				return far >= long;
			}
		};
	}

	// ------------------------------------------------------------- midges

	// Down to the swarm and through the middle of it with the bill open. Only
	// with the room for it: true when it's on its way.
	function hunt(c, api) {
		var swarm = WIB.midges && WIB.midges.swarm(c.scene);
		if (!swarm) return false;
		var from = swarm.x - c.face * (BILL + 14), far = (from - c.x) * c.face;
		if (far < 36 || Math.abs(swarm.y - c.y) > far * 0.6) return false;
		c.push(sweep(api, from, swarm.y + rand(-7, 7)), gulp(28));
		return true;
	}
	function gulp(long) {
		var sx;
		return {
			start: function (c) { sx = c.x; },
			run: function (c, t) {
				c.x = sx + c.face * SPEED * t;
				c.frame = 'snap';
				WIB.midges.snap(c.x + c.face * BILL, c.y);
				return SPEED * t >= long;
			}
		};
	}

	// ------------------------------------------------------------- perched

	function twitter(c, api) {
		for (var i = 0, n = Math.floor(rand(3, 8)); i < n; i++) c.push(api.pose('sing', rand(0.12, 0.3)), api.pose('perch', rand(0.06, 0.16)));
		c.push(api.pose('perch', rand(0.6, 1.4)));
	}
	function look(c, api) { c.push(api.pose('look_up', rand(0.6, 1.4)), api.pose('perch', rand(0.6, 1.4))); }
	function face(c, api) {
		c.push(api.pose('front', rand(0.8, 1.6)), api.pose('blink', 0.12), api.pose('front', rand(0.4, 1)));
		if (chance(0.4)) c.push(api.faceTo(-c.face));
		c.push(api.pose('perch', rand(0.6, 1.4)));
	}

	function sit(c, api) {
		if (c.sits-- > 0) { api.doOne(c, [[3, twitter], [2, look], [2, face]]); return; }
		if (ahead(c) < ROOM) c.push(api.pose('front', 0.3), api.faceTo(-c.face), api.pose('perch', rand(0.2, 0.5)));
		c.laps = Math.floor(rand(3, 7));
		c.perched = false; // off it goes
	}

	// a limb further on, next to another swallow if there's one sitting there,
	// but not in its feathers
	function perchAhead(c, api) {
		var others = api.critters().filter(function (o) { return o !== c && swallow(o) && o.spot && !o.leaving; });
		var free = api.freeSpots(function (s) { return s.kind === 'branch' && Y.sceneOf(s.x) === c.scene && (s.x - c.x) * c.face > 40; });
		function company(name) { return others.reduce(function (least, o) { return Math.min(least, Math.abs(o.x - SPOTS[name].x) + Math.abs(o.y - SPOTS[name].y)); }, 999); }
		free = free.filter(function (name) { return company(name) > 20; });
		return others.length ? free.sort(function (a, b) { return company(a) - company(b); })[0] : pick(free);
	}

	// --------------------------------------------------------- mud, feathers

	// Down on the pond's rim for a billful of mud, and off with it.
	function gatherMud(c, api) {
		var rims = api.freeSpots(function (s) { return s.pond && s.x > W + 80 && (s.x - c.x) * c.face > 30; });
		if (c.scene !== 1 || !rims.length) return false;
		var rim = pick(rims), s = SPOTS[rim];
		c.push(alight(api, rim, s.x, s.y), api.pose('perch', rand(0.3, 0.6)), api.pose('front', 0.25), api.faceTo(Y.toWater(rim)), api.pose('perch', rand(0.3, 0.6)));
		for (var i = 0, n = Math.floor(rand(3, 6)); i < n; i++) c.push(api.pose('peck', rand(0.2, 0.4)), api.pose('perch', rand(0.2, 0.5)));
		c.push(api.pose('peck', 0.4), api.pose('carry', rand(0.8, 1.6)), api.call(function (b) {
			b.carries = MUD;
			b.errand = null;
			if (ahead(b) < ROOM) b.face = -b.face;
			api.leave(b); // the nest is somewhere else
		}));
		return true;
	}

	function boxFree(api) {
		return !['boxRoof', 'boxHole'].some(api.isTaken);
	}

	// With the feather to the roof of the nest box, around and in, and some time
	// later out again.
	function furnish(c, api) {
		if (c.scene !== 1 || (BOX_X - c.x) * c.face < 60 || !boxFree(api)) return false;
		c.push(alight(api, 'boxRoof', BOX_X, SPOTS.boxRoof.y), api.pose('carry', rand(0.6, 1.2)), api.faceTo(-1), api.pose('carry', rand(0.6, 1)),
			sweep(api, BOX_X - 70, 84), turn(), alight(api, 'boxHole', BOX_X - 3, SPOTS.boxHole.y),
			api.call(function (b) {
				b.hidden = true;
				b.carries = b.errand = null;
			}), api.wait(rand(2.5, 5)), api.call(function (b) {
				b.hidden = false;
				b.within = HOLE;
				b.x = INSIDE.x;
				b.y = INSIDE.y;
			}));
		for (var i = 0, n = Math.floor(rand(2, 4)); i < n; i++) c.push(api.pose('front', rand(0.6, 1.6)), api.pose('blink', 0.12));
		c.push(api.pose('front', 0.5), api.call(function (b) {
			b.within = null;
			b.x = BOX_X - 6;
			b.y = 66;
			b.face = -1;
			b.aloft = true;
			b.perched = false;
			b.laps = Math.max(b.laps, 2);
		}), sweep(api, W + rand(110, 180), rand(70, 100)));
		return true;
	}

	// --------------------------------------------------------- what to do

	// how much further it can go before it has to turn
	function ahead(c) {
		var edge = EDGE[c.scene][c.face > 0 ? 1 : 0] + c.scene * W;
		return (edge - c.x) * c.face;
	}

	// The errands. Each gets on with it if it can from where the bird is now, or
	// returns false for another lap first.
	var ERRANDS = {
		row: function (c, api) { // a seat next to the others
			var seat = ROW[c.scene][c.seat];
			if ((seat.x - c.x) * c.face <= 40 || api.isTaken(seat.spot)) return false;
			c.errand = null;
			c.sits = Math.floor(rand(5, 8));
			c.push(alight(api, seat.spot, seat.x, seat.y), api.pose('perch', rand(0.4, 1)));
			return true;
		},
		drink: function (c, api) {
			if (!drink(c, api)) return false;
			c.errand = null;
			return true;
		},
		mud: gatherMud,
		midges: function (c, api) {
			WIB.midges.gather(c.scene);
			if (!hunt(c, api)) return false;
			if (--c.bites <= 0) c.errand = null;
			return true;
		},
		feather: function (c, api) {
			if (c.carries) return furnish(c, api);
			var room = ahead(c);
			if (room <= 150) return false;
			c.push(sweep(api, c.x + c.face * rand(130, room), rand(70, 96), 'feather'));
			return true;
		}
	};

	// Its laps are done: to a limb for a rest, or home.
	function windDown(c, api) {
		if (c.visits <= 0) { api.leave(c); return true; }
		var limb = perchAhead(c, api);
		c.visits -= limb ? 1 : 0.25; // it doesn't look for a place forever
		if (!limb) return false;
		c.sits = Math.floor(rand(2, 5));
		c.push(alight(api, limb, SPOTS[limb].x, SPOTS[limb].y), api.pose('perch', rand(0.5, 1.2)));
		return true;
	}

	// One more sweep over the lawn or high up, or a turn.
	function lap(c, api) {
		if (c.swept && chance(0.4)) { // around already
			c.swept = false;
			c.push(turn());
			return;
		}
		c.swept = true;
		var room = ahead(c), to = chance(0.65) ? LOW : HIGH;
		c.push(sweep(api, c.x + c.face * rand(ROOM, room), rand(to[0], to[1]), !c.carries && room > 120 && chance(0.4) ? 'bug' : null));
	}

	function decide(c, api) {
		if (!c.settled) bringMate(c, api);
		if (c.perched) { sit(c, api); return; }
		if (c.scene !== Y.view.scene && !c.errand && (Y.view.scene - c.scene) * c.face > 0 && chance(0.5)) c.scene = Y.view.scene; // over to the other side
		if (ahead(c) < ROOM) { c.push(turn()); return; }
		if (c.errand && ++c.tries > 14) { // no luck today
			c.errand = null;
			if (c.carries) { api.leave(c); return; }
		}
		var busy = c.errand ? ERRANDS[c.errand](c, api)
			: --c.laps < 0 ? windDown(c, api)
			: (chance(0.2) && drink(c, api)) || (chance(0.7) && hunt(c, api));
		if (!busy) lap(c, api);
	}

	// half the time two of them
	function bringMate(c, api) {
		c.settled = true;
		if (api.full(1) || api.countOf(c.def) >= api.maxOf(c.def) || chance(0.5)) return;
		var m = api.spawn(c.def);
		m.settled = true;
		m.scene = c.scene;
		m.face = c.face;
		m.x = c.x - c.face * rand(30, 50);
		m.y = c.y + rand(-20, 10);
	}

	function leave(c, api) {
		var right = c.face > 0, seen = Y.view.scene;
		// past the edge of what's on screen
		var x = right ? (Math.max(c.scene, seen) ? Y.WW : W) + 26 : (Math.min(c.scene, seen) ? W : 0) - 26;
		c.push(sweep(api, x, rand(-14, 40)), api.call(api.gone));
	}

	// ------------------------------------------------------------- drawing

	function drawSong(ctx, c, box) {
		var x = c.face > 0 ? box.x + 35 : box.x + 4, y = box.y + 5, step = Math.floor(c.t * 14) % 2;
		ctx.fillStyle = '#ffffff';
		ctx.fillRect(x, y - step, 1, 2);
		ctx.fillRect(x + c.face * 3, y - 2 + step, 1, 1);
	}

	function drawExtra(ctx, c, box) {
		if (c.feather) draws(ctx, FEATHER, c.feather.x + Math.sin(performance.now() / 260) * 2, c.feather.y, 1);
		if (c.frame === 'sing') drawSong(ctx, c, box);
		var tip = c.carries && TIP[c.frame];
		if (tip) draws(ctx, c.carries, WIB.api.frameX(c, box, tip[0]), box.y + tip[1], c.face);
	}

	// ------------------------------------------------------------ the birds

	var FEET = [23, 23], FRONT = [20, 25];

	[{
		code: 'bars',
		name: 'Barn Swallow',
		url: 'https://www.inaturalist.org/taxa/11901-Hirundo-rustica',
		summer: 0.9,
		avoids: 'tres', // four of them in the air is a lot; they do line up together
		chores: { spring: ['mud', 'drink'], summer: ['drink', 'drink', 'mud'] },
		stillAt: 'limb3'
	}, {
		code: 'tres',
		name: 'Tree Swallow',
		url: 'https://www.inaturalist.org/taxa/11935-Tachycineta-bicolor',
		summer: 0.5,
		chores: { spring: ['feather', 'drink'], summer: ['drink'] },
		stillAt: 'limb2'
	}].forEach(function (o) {
		WIB.addSpecies({
			code: o.code,
			name: o.name,
			url: o.url,
			sheet: o.code + '.png',
			w: 40, h: 32,
			// the barn swallow has one more, on the nest
			frames: ['front', 'blink', 'perch', 'look_up', 'sing', 'carry', 'peck', 'up', 'mid', 'down', 'glide', 'tuck',
				'snap', 'skim', 'bank', 'land'].concat(o.code === 'bars' ? ['sit'] : []),
			// between the feet; mid-body in the air
			anchor: {
				front: FRONT, blink: FRONT, perch: FEET, look_up: FEET, sing: FEET, carry: FEET, peck: [21, 25],
				up: [22, 20], mid: [22, 18], down: [22, 12], glide: [22, 15], tuck: [22, 15], snap: [22, 20], skim: [22, 20],
				bank: [21, 16], land: [26, 27], sit: [20, 21]
			},
			swallow: true,
			kit: 'flier',
			flight: { frames: BEAT, speed: 150 }, // only when something scares them
			layer: 1,
			holdStill: function (c) { return c.hidden || c.within; }, // safe in there
			when: { seasons: ['spring', 'summer'], times: ['dawn', 'day', 'dusk'], weight: 0.6, bySeason: { summer: o.summer }, max: 2 },
			avoids: o.avoids,
			init: function (c) {
				var right = chance(0.5);
				c.scene = Y.view.scene;
				c.face = right ? -1 : 1;
				c.x = c.scene * W + (right ? W + 24 : -24);
				c.y = rand(0, 50);
				c.frame = 'up';
				c.aloft = true;
				c.laps = Math.floor(rand(3, 6));
				c.visits = Math.floor(rand(1, 4));
				c.tries = 0;
				if (chance(0.5)) c.errand = pick(o.chores[Y.season()] || ['drink']);
				if (c.errand === 'feather' && !boxFree(WIB.api)) c.errand = null;
			},
			onFlush: function (c) {
				c.feather = c.errand = null;
				takeWing(c);
			},
			decide: decide,
			leave: leave,
			drawExtra: drawExtra,
			still: function (api, make) {
				var a = make(), at = SPOTS[o.stillAt];
				a.x = at.x; a.y = at.y; a.frame = 'perch'; a.face = 1;
				return [a];
			}
		});
	});

	// -------------------------------------------------------------- scenes

	// One of a kind, with something to do. In no hurry to leave.
	function send(code, errand, api) {
		var c = api.cast(api.species(code), function (o) { return !o.hidden && !o.within && !o.carries && !o.errand; });
		if (!c) return null;
		c.settled = true;
		c.errand = errand;
		c.tries = 0;
		c.bites = 3; // how often it goes through the midges
		c.visits = Math.max(c.visits, 2);
		c.laps = Math.max(c.laps, 1);
		c.sits = 0;
		return c;
	}

	// A scene for one swallow, over once it has done what it came for.
	function chore(name, code, scene, errand, seasons, every) {
		WIB.addEvent({
			name: name,
			critter: code,
			scene: scene,
			when: { seasons: seasons, times: ['dawn', 'day', 'dusk'] },
			every: every,
			start: function (api) {
				var c = send(code, errand, api);
				if (c) c.scene = scene;
				return { bird: c, t: 0 };
			},
			update: function (s, dt) {
				s.t += dt;
				var c = s.bird;
				if (c && !c.gone && !c.leaving && c.errand === errand && s.t < 60) return false;
				if (c && c.errand === errand) c.errand = null; // it didn't work out
				return true;
			}
		});
	}
	chore('A drink on the wing', 'bars', 1, 'drink', ['spring', 'summer'], [300, 700]);
	chore('Mud for a nest', 'bars', 1, 'mud', ['spring', 'summer'], [400, 900]);
	chore('Midges for lunch', 'bars', 1, 'midges', ['spring', 'summer'], [400, 900]);
	chore('A mouthful of midges', 'tres', 1, 'midges', ['spring', 'summer'], [400, 900]);
	chore('A feather for the nest box', 'tres', 1, 'feather', ['spring'], [400, 900]);

	WIB.addEvent({
		name: 'Swallows line up',
		critter: 'tres',
		when: { seasons: ['spring', 'summer'], times: ['dawn', 'day', 'dusk'] },
		every: [400, 900],
		start: function (api) {
			var birds = ['bars', 'tres', chance(0.5) ? 'bars' : 'tres'].map(function (code, i) {
				var c = send(code, 'row', api);
				if (!c) return null;
				if (!c.task) c.x -= c.face * i * 44; // new here: not all through the same door
				c.scene = Y.view.scene;
				c.seat = i;
				return c;
			}).filter(Boolean);
			return { birds: birds, t: 0 };
		},
		update: function (s, dt) {
			s.t += dt;
			var over = s.t > 40;
			return s.birds.every(function (c) {
				if (over && c.errand === 'row') c.errand = null;
				return c.gone || c.leaving || c.errand !== 'row';
			});
		}
	});
})();
