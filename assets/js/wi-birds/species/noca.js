/*
 * WI Birds species: Northern Cardinal (NOCA), male and female.
 *
 * Year-round in Madison and busiest at dawn and dusk. Cardinals often come
 * as a pair. They sit on the tray cracking sunflower seeds (husks drop
 * away), hop about on the ground under the feeder, and perch on the oak
 * branch with the crest up, puffed into a red ball on cold days. In spring
 * and summer the male feeds the female beak to beak. Flight is a few quick
 * flaps between short glides, with a flared, tail-fanned landing.
 */
(function () {
	'use strict';

	var WIB = window.WIBirds;
	if (!WIB || !WIB.addSpecies) return;
	var Y = WIB.yard;
	var SPOTS = Y.SPOTS;
	var rand = Y.rand, chance = Y.chance, pick = Y.pick;

	var FEED_X = [Y.OX + 50, Y.OX + 170]; // ground under the feeder
	var HUSK = ['#d8cbb0', '#3a332c', '#8c7f6a'];
	var PASS_GAP = 31; // bills meet when the pair stands this far apart, facing each other

	function clampX(x) {
		return Math.max(FEED_X[0], Math.min(FEED_X[1], x));
	}

	function courting() {
		return Y.season() === 'spring' || Y.season() === 'summer';
	}

	// husk halves fall off the bill tip while it cracks a seed
	function husk(api, floor) {
		return api.call(function (c) {
			api.particle({
				x: c.x + c.face * rand(11, 14), y: c.y - rand(12, 14), vx: c.face * rand(-6, 10), vy: rand(-8, 2),
				color: pick(HUSK), floor: floor, life: rand(0.8, 1.6)
			});
		});
	}

	// pick up a seed and work it open, turning it in the bill
	function crackSeed(c, api, floor) {
		c.push(api.pose('peck', 0.16), api.pose('crack_a', rand(0.3, 0.6)));
		var turns = Math.floor(rand(2, 5));
		for (var i = 0; i < turns; i++) {
			c.push(api.pose('crack_b', 0.12), api.pose('crack_a', rand(0.15, 0.35)));
			if (i === 1) c.push(husk(api, floor));
		}
		c.push(husk(api, floor), api.pose('perch', rand(0.3, 0.7)));
	}

	function idle(c, api) {
		var still = Y.isWinter() && chance(0.5) ? 'puff' : 'front';
		c.push(api.pose(still, rand(0.6, 1.6)), api.pose('blink', 0.14), api.pose(still, rand(0.4, 1.2)));
		if (chance(0.5)) c.push(api.pose('crest', rand(0.5, 1.2)));
		c.push(api.pose('perch', rand(0.2, 0.5)));
	}

	function atTray(c, api) {
		c.push(api.pose('perch', rand(0.3, 0.6)));
		var seeds = Math.floor(rand(2, 5));
		for (var i = 0; i < seeds; i++) {
			crackSeed(c, api, Y.GROUND - 1);
			if (chance(0.3)) c.push(api.pose('crest', rand(0.4, 0.9)), api.pose('perch', 0.2));
		}
	}

	function onBranch(c, api) {
		c.push(api.pose('perch', rand(0.4, 0.8)));
		idle(c, api);
		if (chance(0.4)) c.push(api.faceTo(-c.face), api.pose('perch', rand(0.5, 1)));
	}

	// a few hops and pecks on the ground, now and then a seed to crack
	function forage(c, api) {
		var rounds = Math.floor(rand(3, 6));
		var x = c.x;
		var face = pick([-1, 1]);
		for (var i = 0; i < rounds; i++) {
			var hops = Math.floor(rand(1, 4));
			for (var h = 0; h < hops; h++) {
				var dx = face * Math.floor(rand(4, 7));
				if (clampX(x + dx) !== x + dx) { face = -face; dx = -dx; }
				x += dx;
				c.push(api.hop(dx));
			}
			c.push(api.pose('perch', rand(0.2, 0.5)));
			if (chance(0.5)) crackSeed(c, api, Y.GROUND - 1);
			else c.push(api.pose('peck', 0.15), api.pose('perch', rand(0.2, 0.4)), api.pose('peck', 0.15), api.pose('perch', 0.2));
			if (chance(0.25)) idle(c, api);
			if (chance(0.3)) face = -face;
		}
	}

	function goGround(c, api, x) {
		c.push(api.fly(null, clampX(x), Y.GROUND), api.call(function (b) { b.onGround = true; }),
			api.pose('perch', rand(0.3, 0.6)));
	}

	function goTray(c, api) {
		if (api.groupBusy('feeder', c) && chance(0.6)) return false; // cardinals are shy of a crowd
		var trays = api.freeSpots('tray');
		if (!trays.length) return false;
		c.push(api.fly(pick(trays)));
		c.onGround = false;
		return true;
	}

	function goBranch(c, api) {
		var spots = api.freeSpots(Y.onTree);
		if (!spots.length) return false;
		c.push(api.fly(pick(spots)));
		c.onGround = false;
		return true;
	}

	// The male feeds the female beak to beak: she crouches and begs with her
	// wings drooped, he leans in with the seed.
	function passSeed(male, api) {
		var f = male.mate;
		var right = clampX(f.x - PASS_GAP) === f.x - PASS_GAP; // room on her left?
		var mx = right ? f.x - PASS_GAP : f.x + PASS_GAP;
		male.passed = true;
		// she waits for him, looking around
		f.clear();
		f.busy = true;
		f.push(api.pose('perch', 0.6), api.pose('crest', 1), api.pose('perch', 6));
		male.push(api.fly(null, mx, Y.GROUND), api.faceTo(right ? 1 : -1), api.pose('perch', 0.3),
			api.pose('peck', 0.16), api.pose('crack_a', 0.5),
			api.call(function () {
				if (f.gone || f.leaving || !f.onGround) return;
				f.clear();
				f.face = right ? -1 : 1;
				f.push(api.pose('pass', 1.6), api.pose('crack_a', 0.8), api.pose('crack_b', 0.12), api.pose('crack_a', 0.5),
					husk(api, Y.GROUND - 1), api.pose('perch', 0.6));
			}),
			api.pose('pass', 1.4), api.pose('perch', 0.8), api.pose('crest', 0.8), api.pose('perch', 0.4));
	}

	// Cardinals often come as a pair, him and her.
	function bringMate(c, api) {
		if (api.countOf(c.def) >= api.maxOf(c.def) || api.full() || !chance(0.6)) return;
		var m = api.spawn(c.def);
		api.setSex(m, c.sex === 'm' ? 'f' : 'm');
		m.x = c.x - rand(15, 40);
		m.y = c.y + rand(-10, 10);
		m.mate = c;
		c.mate = m;
	}

	function takeOff(c, api) {
		c.onGround = false;
		api.leave(c);
	}

	function decide(c, api) {
		var kind = c.spot ? SPOTS[c.spot].kind : (c.onGround ? 'ground' : null);

		if (!kind) {
			// just arrived: the branch first to look things over, or straight to food
			if (!c.mate && !c.joined) { c.joined = true; bringMate(c, api); }
			if (api.goSnowman(c, 0.2)) return;
			if (chance(0.45) && goBranch(c, api)) return;
			if (chance(0.5) && goTray(c, api)) return;
			goGround(c, api, rand(FEED_X[0], FEED_X[1]));
			return;
		}

		if (!c.busy) {
			c.busy = true;
			if (kind === 'tray') atTray(c, api);
			else if (kind === 'branch' || kind === 'snowman') onBranch(c, api);
			else forage(c, api);
			return;
		}

		c.busy = false;
		c.visits--;
		var f = c.mate;
		if (c.sex === 'm' && f && !c.passed && courting() && !f.gone && !f.leaving && f.onGround && chance(0.7)) {
			passSeed(c, api);
			return;
		}
		if (c.visits <= 0) { takeOff(c, api); return; }
		var r = Math.random();
		if (kind !== 'snowman' && api.goSnowman(c, 0.2)) { c.onGround = false; return; }
		if (kind !== 'tray' && r < 0.35 && goTray(c, api)) return;
		if (kind !== 'branch' && r < 0.6 && goBranch(c, api)) return;
		if (kind !== 'ground') {
			goGround(c, api, f && f.onGround ? f.x + pick([-1, 1]) * rand(PASS_GAP + 4, 50) : rand(FEED_X[0], FEED_X[1]));
			return;
		}
		forage(c, api);
	}

	// where a party hat (hats.js) sits, for the New Year's party (events/party.js)
	var BRIM = {
		front: [14, 10], blink: [14, 10], perch: [17, 10], crest: [19, 9], pass: [18, 12],
		hop_crouch: [17, 12], hop_air: [17, 9],
		up: [22, 22], down: [22, 5], glide: [18, 10], tuck: [22, 22]
	};

	WIB.addSpecies({
		code: 'noca',
		name: 'Northern Cardinal',
		url: 'https://www.inaturalist.org/taxa/9083-Cardinalis-cardinalis',
		sheet: 'noca.png',
		w: 36, h: 32, // wide frames for the long tail
		sexes: ['m', 'f'], // atlas row 2 is the female
		frames: ['front', 'blink', 'puff', 'perch', 'crest', 'hop_crouch', 'hop_air', 'peck', 'crack_a', 'crack_b',
			'pass', 'up', 'down', 'glide', 'tuck'],
		// standing frames are anchored between the feet
		anchor: {
			front: [18, 31], blink: [18, 31], puff: [18, 31], perch: [18, 31], crest: [18, 31],
			crack_a: [18, 31], crack_b: [18, 31], hop_crouch: [17, 31], hop_air: [17, 31],
			peck: [15, 31], pass: [16, 31],
			up: [17, 31], down: [17, 14], tuck: [17, 31], glide: [20, 28]
		},
		brim: BRIM,
		kit: 'flier',
		haunts: 0,
		flight: {
			// quick flaps between short glides, then a flared landing
			frames: ['up', 'down'],
			tucked: 'tuck',
			undulate: { period: 0.55, flap: 0.6, amp: 2 },
			glide: 'glide',
			speed: 105,
			landFrame: function () { return 'perch'; }
		},
		// year-round, dawn to dusk, often a pair
		// first and last at the feeder: busiest at dawn and dusk, still around by day
		when: { times: ['dawn', 'day', 'dusk'], weight: 0.9, byTime: { dawn: 2.6, dusk: 2.6 }, max: 3 },
		init: function (c) {
			c.frame = 'up';
			c.busy = false;
			c.onGround = false;
			c.visits = Math.floor(rand(3, 6));
		},
		onFlush: function (c) { c.onGround = false; },
		decide: decide,
		still: function (api, make) {
			var m = make(), f = make();
			api.setSex(m, 'm');
			api.setSex(f, 'f');
			m.x = SPOTS.branch1.x; m.y = SPOTS.branch1.y; m.frame = Y.isWinter() ? 'puff' : 'perch'; m.face = -1;
			f.x = Y.OX + 120; f.y = Y.GROUND; f.frame = 'perch'; f.face = 1;
			return [m, f];
		}
	});
})();
