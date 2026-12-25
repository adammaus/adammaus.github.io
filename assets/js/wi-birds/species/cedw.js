/*
 * WI Birds species: Cedar Waxwing (CEDW), adults and streaky young ones.
 *
 * Here all year and never alone: a flock of three lands together and lines
 * up on a limb. They fetch fruit from the crabapple by the bird bath and
 * pass a berry back and forth until somebody eats it. In spring they nibble
 * its petals; in summer they catch bugs over the pond. Males and females look
 * alike, so the rows of the atlas are ages: the young come along from late
 * summer into fall.
 */
(function () {
	'use strict';

	var WIB = window.WIBirds;
	if (!WIB || !WIB.addSpecies) return;
	var Y = WIB.yard;
	var W = Y.W, SPOTS = Y.SPOTS;
	var rand = Y.rand, chance = Y.chance, pick = Y.pick;

	var FLOCK = 3;
	// where they line up, in either scene
	var ROW = [
		['branch0', 'branch1', 'branch2'].map(function (k) { return { spot: k, x: SPOTS[k].x, y: SPOTS[k].y }; }),
		[{ spot: 'limb1', x: W + 50, y: 54 }, { spot: 'limb2', x: W + 73, y: 56 }, { spot: 'limb3', x: W + 96, y: 59 }]
	];
	var REACH = 29; // how far apart two stand to pass a berry
	var TURN = 1.1; // seconds a berry stays in one bill
	var TWIG = { x: Y.CRAB.x + 14, y: Y.CRAB.y + 5 }; // where one hangs to pick
	// bill tip in sprite pixels (facing right), for a berry carried in flight
	var BILL = { up: [31, 20], mid: [31, 19], down: [31, 11], glide: [31, 15], tuck: [31, 15], land: [30, 13] };
	var RESTING = ['perch', 'front', 'blink', 'sleek', 'call', 'crest_up'];
	var berryArt = WIB.art('cedw-berry.png');

	function adult(c) { return c.sex === 'adult'; }
	function flockOf(f, api) { return api.critters().filter(function (o) { return o.flock === f && !o.gone && !o.leaving; }); }
	// which seat of its flock's row it's in (-1: elsewhere)
	function seat(c) { return ROW[c.flock.scene].map(function (at) { return at.spot; }).indexOf(c.spot); }
	function resting(c) { return !c.sharing && c.y === c.homeY && RESTING.indexOf(c.frame) >= 0; } // free for company
	// this year's young are out from July until they look like the rest
	function youngAbout() { return Y.lateSummer() || /^(earlyFall|fall)$/.test(Y.foliage()); }

	// ---------------------------------------------------------- on the limb

	function sit(c, api) {
		c.push(api.pose('perch', rand(0.8, 2)));
		if (chance(0.6)) c.push(api.pose('front', rand(0.6, 1.4)), api.pose('blink', 0.12), api.pose('front', rand(0.3, 0.8)));
		if (chance(0.3)) c.push(api.faceTo(-c.face));
		c.push(api.pose('perch', rand(0.4, 1)));
	}

	// thin, high whistles
	function trill(c, api) {
		for (var i = 0, n = Math.floor(rand(2, 4)); i < n; i++) c.push(api.pose('call', rand(0.4, 0.7)), api.pose('perch', rand(0.3, 0.8)));
	}

	function catchBug(c, api) {
		c.face = SPOTS[c.spot].x < W ? -1 : 1; // out over the open yard, or the pond
		api.sally(c, { out: rand(26, 44), drop: rand(0, 18), catchFrame: 'hawk', glide: 'land', speed: 34 });
	}

	function drink(c, api) {
		var rims = api.freeSpots(Y.canDrink);
		if (!rims.length) { sit(c, api); return; }
		var rim = pick(rims);
		c.push(api.pose('sleek', 0.4), api.fly(rim), api.faceTo(Y.toWater(rim)), api.pose('perch', rand(0.4, 0.8)));
		for (var i = 0, n = Math.floor(rand(2, 5)); i < n; i++) c.push(api.pose('drink', rand(0.4, 0.7)), api.pose('sleek', rand(0.4, 0.8)));
	}

	// ------------------------------------------------------- the crabapple

	// Over to the twig for a bite or two, and back with one in the bill.
	function toTwig(c, api) {
		if (api.isTaken('crab')) { sit(c, api); return; }
		if (c.spot) c.push(api.pose('sleek', rand(0.3, 0.6)));
		c.push(api.fly('crab'), api.pose('perch', rand(0.3, 0.6)));
		var i, n = Math.floor(rand(1, 4));
		if (!Y.fruitSeason()) { // petals in spring, and whatever is under the leaves
			for (i = 0; i <= n; i++) c.push(api.pose('drink', rand(0.2, 0.4)), petal(api), api.pose('perch', rand(0.3, 0.8)));
			return;
		}
		if (chance(0.5)) {
			c.push(api.pose('hop_crouch', 0.12), api.call(function (b) { b.x = TWIG.x; b.y = TWIG.y; }), api.pose('hang', rand(1.4, 2.6)),
				api.call(function (b) { b.x = SPOTS.crab.x; b.y = SPOTS.crab.y; }), api.pose('hop_crouch', 0.12));
		}
		for (i = 0; i < n; i++) c.push(api.pose('perch', rand(0.2, 0.5)), api.pose('pluck', rand(0.2, 0.35)), api.pose('berry', 0.3), api.pose('gulp', rand(0.35, 0.6)));
		c.push(api.pose('perch', 0.3), api.pose('pluck', 0.3), api.pose('berry', rand(0.4, 0.8)), api.set('berry', true));
	}

	function petal(api) {
		return api.call(function (c) {
			if (Y.season() !== 'spring') return;
			api.particle({ x: c.x + rand(12, 18), y: c.y, vx: rand(-4, 6), vy: -rand(2, 8), color: pick(['#f7c9d9', '#fdeef3']), floor: Y.GROUND - 1, life: rand(1.5, 2.5) });
		});
	}

	// Back on the limb with a berry: it goes to a neighbor, who gives it back,
	// and so on. A young one just eats it.
	function share(c, api) {
		c.berry = c.errand = false;
		var mine = seat(c), next = flockOf(c.flock, api).filter(function (o) {
			return mine >= 0 && seat(o) >= 0 && Math.abs(seat(o) - mine) === 1 && !o.berry && resting(o);
		});
		if (!next.length || !adult(c)) {
			c.push(api.pose('berry', rand(0.6, 1.2)), api.pose('gulp', 0.6), api.pose('perch', rand(0.4, 0.8)));
			return;
		}
		var o = pick(next), turns = adult(o) ? Math.floor(rand(2, 6)) : 1;
		var s = { t: 0, turns: turns, drops: turns > 2 && chance(0.2), birds: [c, o] };
		// the one at the end of the row makes room, or closes up
		var end = mine === 1 ? o : c, other = end === c ? o : c;
		var side = seat(end) ? 1 : -1, dx = other.x + side * REACH - end.x;
		o.clear();
		if (Math.abs(dx) >= 1) {
			end.push(api.hop(dx, end === c ? BERRY_HOP : null), api.call(function (b) {
				if (b.x < W) b.y = b.homeY = Y.branchTop(b.x - Y.OX); // the low branch is crooked
			}));
		}
		s.birds.forEach(function (b) {
			b.sharing = true;
			b.push(api.faceTo(b === end ? -side : side), pass(s, api));
		});
	}
	var BERRY_HOP = { crouch: 'berry', air: 'berry', stand: 'berry' };

	// Task: one bird's half of it.
	function pass(s, api) {
		return {
			run: function (c, t, dt) {
				var giver = s.birds[0], taker = s.birds[1], other = c === giver ? taker : giver;
				if (c === giver) s.t += dt;
				var turn = Math.floor(s.t / TURN), holds = s.birds[turn % 2] === c;
				var over = turn >= s.turns || t > 9;
				if (!over && !other.gone && !other.leaving) {
					var due = s.t % TURN > TURN * 0.55; // here it comes
					c.frame = holds ? 'pass_a' : !adult(c) ? 'call' : due ? 'pass_b' : 'crest_up';
					if (!holds || !s.drops || turn < s.turns - 1 || s.t % TURN < TURN * 0.7) return false;
					// oops
					s.t = s.turns * TURN;
					s.lost = true;
					WIB.drop({ art: berryArt, w: 5, h: 5, x: c.x + c.face * 14, y: c.y - 14, falling: [0], every: 1, atRest: 0, life: 14 });
				}
				if (holds && !s.lost) c.push(api.pose('berry', 0.4), api.pose('gulp', rand(0.5, 0.8)));
				else if (adult(c) && s.lost) c.push(api.pose('crest_up', rand(0.8, 1.4)));
				c.push(api.pose('perch', rand(0.4, 0.9)));
				c.sharing = c.flock.playing = false; // the scene is over
				return true;
			}
		};
	}

	// --------------------------------------------------------- the flock

	function join(c, api) {
		var mates = api.critters().filter(function (o) { return o !== c && o.def === def && o.flock && !o.gone && !o.leaving; });
		var f = mates.length && mates.length < FLOCK && mates[0].flock;
		if (f && !f.going) {
			c.flock = f;
			c.seat = 1;
			f.left += 3;
			return;
		}
		c.flock = { scene: Y.view.scene, left: rand(14, 22), right: chance(0.4) };
		c.seat = 1;
		api.setSex(c, 'adult');
		[0, 2].forEach(function (i) {
			if (api.packed() || api.countOf(def) >= FLOCK || (api.full(-1) && !c.summoned && !c.inScene)) return;
			var m = api.spawn(def);
			api.setSex(m, i && youngAbout() && chance(0.6) ? 'young' : 'adult');
			m.flock = c.flock;
			m.seat = i;
			m.x = c.x + (i ? -20 : 18) + rand(-4, 4);
			m.y = c.y + rand(-12, -4) * (i ? 1 : -1);
		});
	}

	// To its own place in the row, or another one if somebody is there. With
	// the whole row taken, any limb will do for a while.
	function toSeat(c, api) {
		var row = ROW[c.flock.scene];
		var at = [row[c.seat]].concat(row).filter(function (s) { return !api.isTaken(s.spot); })[0];
		if (at) {
			c.push(api.fly(at.spot, at.x, at.y), api.call(function (b) { b.homeY = b.y; greet(b, api); }), api.pose('perch', rand(0.3, 0.9)));
			return true;
		}
		var limbs = api.freeSpots(Y.onTree);
		if (!limbs.length || onLimb(c)) return false;
		c.push(api.fly(pick(limbs)), api.pose('perch', rand(0.6, 1.4)));
		return true;
	}
	function onLimb(c) { return c.spot && Y.onTree(SPOTS[c.spot]); }

	// the crest goes up when another one lands close by
	function greet(c, api) {
		flockOf(c.flock, api).forEach(function (o) {
			if (o === c || !adult(o) || !resting(o) || Math.abs(o.x - c.x) > 40) return;
			o.clear();
			o.push(api.faceTo(c.x < o.x ? -1 : 1), api.pose('crest_up', rand(0.6, 1.2)), api.pose('perch', rand(0.3, 0.6)));
		});
	}

	function decide(c, api) {
		if (!c.flock) join(c, api);
		var f = c.flock, summer = Y.season() === 'summer';
		if (f.playing && c.errand && !c.berry && !api.isTaken('crab')) { toTwig(c, api); return; } // for the scene
		if (f.going) { c.push(api.pose(c.spot ? 'sleek' : 'up', c.spot ? rand(0.2, 0.7) : 0.05), api.call(api.leave)); return; }
		if (seat(c) < 0 && toSeat(c, api)) return;
		if (!onLimb(c)) { api.leave(c); return; } // no room at all
		if (c.berry) { share(c, api); return; }
		if (f.playing) { pick([sit, trill])(c, api); return; } // waiting for that berry
		if (--f.left < 0) { f.going = true; return; }
		var near = f.scene === 0 ? 1 : 0.35; // it's a long way from the pond to the twig
		api.doOne(c, [
			[3, sit], [1.5, trill], [0.7, drink],
			[(Y.fruitSeason() ? 3 : Y.season() === 'spring' ? 1.5 : 0.3) * near, toTwig],
			[summer ? 2.5 : 0, catchBug]
		]);
	}

	// off together, the way they came
	function leave(c, api) {
		var cam = Y.camera(), right = c.flock && c.flock.right;
		c.push(api.fly(null, cam + (right ? W + 24 : -24), rand(-20, 6)), api.call(api.gone));
	}

	// ------------------------------------------------------------ the bird

	var def = {
		code: 'cedw',
		name: 'Cedar Waxwing',
		url: 'https://www.inaturalist.org/taxa/7428-Bombycilla-cedrorum',
		sheet: 'cedw.png',
		w: 34, h: 30,
		sexes: ['adult', 'young'], // ages, not sexes; crest_up and the passes are blank for the young
		frames: ['front', 'blink', 'perch', 'crest_up', 'sleek', 'call', 'hop_crouch', 'hop_air', 'pluck', 'berry', 'gulp', 'pass_a', 'pass_b',
			'hang', 'drink', 'up', 'mid', 'down', 'glide', 'tuck', 'hawk', 'land'],
		// between the feet; the claws when hanging; mid-body in the air
		anchor: {
			front: [17, 28], blink: [17, 28], perch: [17, 27], crest_up: [17, 27], sleek: [18, 27], call: [17, 27],
			hop_crouch: [17, 27], hop_air: [17, 27], pluck: [17, 27], berry: [17, 27], gulp: [17, 27], pass_a: [17, 27], pass_b: [17, 27],
			hang: [16, 2], drink: [17, 27],
			up: [17, 20], mid: [17, 19], down: [17, 11], glide: [17, 15], tuck: [17, 15], hawk: [17, 20], land: [21, 26]
		},
		thumb: 'perch',
		kit: 'flier',
		flight: {
			frames: ['up', 'mid', 'down', 'mid'],
			tucked: 'tuck',
			undulate: { period: 0.8, flap: 0.7, amp: 2 },
			glide: 'land',
			flareToGround: true,
			speed: 105,
			landFrame: function () { return 'perch'; }
		},
		when: { times: ['dawn', 'day', 'dusk'], weight: 0.5, max: FLOCK },
		init: function (c) {
			c.frame = 'up';
			c.row = 0; // young ones only come with the grown-ups, see join()
			c.sex = 'adult';
		},
		onFlush: function (c) { c.berry = false; if (c.flock) c.flock.going = true; },
		decide: decide,
		leave: leave,
		drawExtra: function (ctx, c, box) {
			var b = c.berry && BILL[c.frame];
			if (!b) return;
			var x = c.face > 0 ? box.x + b[0] : box.x + c.def.w - 3 - b[0], y = box.y + b[1] - 1;
			ctx.fillStyle = '#c8202c';
			ctx.fillRect(x, y, 3, 3);
			ctx.fillStyle = '#f08078';
			ctx.fillRect(x, y, 1, 1);
		},
		still: function (api, make) {
			return ROW[0].map(function (at, i) {
				var a = make();
				a.x = at.x; a.y = at.y; a.face = i ? -1 : 1;
				a.frame = Y.fruitSeason() ? ['berry', 'crest_up', 'perch'][i] : ['perch', 'front', 'perch'][i];
				return a;
			});
		}
	};
	WIB.addSpecies(def);

	WIB.addEvent({
		name: 'Waxwings pass a berry',
		critter: 'cedw',
		scene: 0,
		when: { seasons: ['fall', 'winter'], times: ['dawn', 'day', 'dusk'] },
		every: [300, 700],
		start: function (api) {
			var c = api.cast(api.species('cedw'), adult);
			if (!c) return { over: true };
			c.inScene = true; // friends come along, however busy it is
			if (!c.flock) join(c, api);
			c.flock.scene = 0;
			c.flock.playing = true;
			c.flock.going = false;
			c.flock.left = Math.max(c.flock.left, 6);
			return { flock: c.flock, t: 0 };
		},
		update: function (s, dt, api) {
			if (s.over) return true;
			s.t += dt;
			var f = s.flock, birds = flockOf(f, api);
			if (!birds.length || s.t > 60) f.playing = false;
			// somebody goes for a berry; if it gets eaten on the way, another does
			else if (!birds.some(function (c) { return c.errand || c.berry || c.spot === 'crab' || c.sharing; })) pick(birds.filter(adult)).errand = true;
			return !f.playing;
		}
	});
})();
