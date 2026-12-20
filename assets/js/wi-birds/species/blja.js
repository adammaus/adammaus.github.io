/*
 * WI Birds species: Blue Jay (BLJA).
 *
 * Year-round in Madison. A jay barges in to the feeder tray and the small
 * birds there scatter. It stuffs several seeds down its throat (you can
 * see the bulge), then flies off to cache them somewhere. It hops about
 * under the oak, raises and lowers its crest, and once in a while gives
 * its hawk call: everyone in the yard freezes for a moment.
 */
(function () {
	'use strict';

	var WIB = window.WIBirds;
	if (!WIB || !WIB.addSpecies) return;
	var Y = WIB.yard;
	var SPOTS = Y.SPOTS;
	var rand = Y.rand, chance = Y.chance, pick = Y.pick;

	var GROUND_X = [Y.OX + 40, Y.OX + 230]; // under the feeder and the oak

	function clampX(x) {
		return Math.max(GROUND_X[0], Math.min(GROUND_X[1], x));
	}

	function crest(c, api) {
		c.push(api.pose('crest_up', rand(0.4, 0.9)), api.pose('perch', 0.1), api.pose('crest_down', rand(0.4, 0.9)),
			api.pose('perch', rand(0.2, 0.4)));
	}

	function lookAround(c, api) {
		c.push(api.pose('front', rand(0.5, 1.2)), api.pose('blink', 0.14), api.pose('front', rand(0.3, 0.8)),
			api.pose('look', rand(0.4, 0.9)), api.pose('perch', rand(0.2, 0.5)));
		if (chance(0.5)) crest(c, api);
	}

	// Small birds on the tray clear out when a jay lands.
	function scatter(api) {
		return api.call(function (jay) {
			api.critters().forEach(function (c) {
				if (c === jay || c.gone || c.leaving || c.def.fearless || c.def.code === 'blja') return;
				if (!c.spot || SPOTS[c.spot].group !== 'feeder') return;
				c.clear();
				api.leave(c);
			});
		});
	}

	// Stuff several seeds down the throat, then off to cache them.
	function stuff(c, api) {
		var seeds = Math.floor(rand(3, 7));
		for (var i = 0; i < seeds; i++) {
			c.push(api.pose('peck', 0.16), api.pose('gulp', rand(0.25, 0.4)), api.pose('perch', rand(0.15, 0.4)));
			if (chance(0.25)) c.push(api.pose('look', rand(0.3, 0.6)), api.pose('perch', 0.15));
		}
		c.push(api.pose('bulge', rand(0.8, 1.4)), api.call(function (b) { b.stuffed = true; }));
	}

	// The red-shouldered hawk call: everyone sitting in the yard freezes.
	function hawkCall(c, api) {
		c.push(api.pose('crest_up', 0.4));
		for (var i = 0; i < 2; i++) c.push(api.pose('call', 0.55), api.pose('crest_up', 0.25));
		c.push(api.call(function (jay) {
			api.critters().forEach(function (b) {
				if (b === jay || b.gone || b.leaving || b.def.fearless || b.battle || b.mob) return;
				var sitting = b.spot || b.y >= Y.GROUND - 0.5;
				if (!sitting) return;
				var frame = b.frame;
				b.clear();
				b.push(api.pose(frame, rand(2.5, 4)));
			});
		}), api.pose('call', 0.5), api.pose('crest_up', rand(1.5, 2.5)), api.pose('perch', 0.3));
	}

	function forage(c, api) {
		var x = c.x;
		var face = pick([-1, 1]);
		var rounds = Math.floor(rand(2, 5));
		for (var i = 0; i < rounds; i++) {
			var hops = Math.floor(rand(1, 4));
			for (var h = 0; h < hops; h++) {
				var dx = face * Math.floor(rand(6, 10));
				if (clampX(x + dx) !== x + dx) { face = -face; dx = -dx; }
				x += dx;
				c.push(api.hop(dx));
			}
			c.push(api.pose('perch', rand(0.2, 0.5)), api.pose('peck', 0.16), api.pose('perch', 0.2));
			if (chance(0.4)) c.push(api.pose('peck', 0.16), api.pose('gulp', 0.3), api.pose('perch', 0.2));
			if (chance(0.25)) lookAround(c, api);
			if (chance(0.3)) face = -face;
		}
	}

	function goTray(c, api) {
		var trays = Object.keys(SPOTS).filter(function (k) { return SPOTS[k].kind === 'tray'; });
		var free = trays.filter(function (k) { return !api.isTaken(k); });
		var spot = free.length ? pick(free) : pick(trays);
		if (api.isTaken(spot)) {
			// the jay wants that spot: whoever has it goes
			api.critters().forEach(function (b) {
				if (b.spot === spot && b !== c && !b.def.fearless) { b.clear(); api.claim(b, null); api.leave(b); }
			});
			if (api.isTaken(spot)) return false;
		}
		c.push(api.fly(spot), scatter(api), api.pose('perch', rand(0.2, 0.4)));
		c.onGround = false;
		return true;
	}

	function goBranch(c, api) {
		var spots = api.freeSpots(function (s) { return s.kind === 'branch' && !s.roof; });
		if (!spots.length) return false;
		c.push(api.fly(pick(spots)));
		c.onGround = false;
		return true;
	}

	function goGround(c, api) {
		c.push(api.fly(null, rand(GROUND_X[0], GROUND_X[1]), Y.GROUND), api.pose('perch', rand(0.3, 0.6)));
		c.onGround = true;
	}

	function decide(c, api) {
		var kind = c.spot ? SPOTS[c.spot].kind : (c.onGround ? 'ground' : null);
		if (c.stuffed) { c.onGround = false; api.leave(c); return; } // off to cache its haul

		if (!kind) {
			if (chance(0.55) && goTray(c, api)) return;
			if (chance(0.5) && goBranch(c, api)) return;
			goGround(c, api);
			return;
		}
		if (!c.busy) {
			c.busy = true;
			if (kind === 'tray') stuff(c, api);
			else if (kind === 'branch') {
				lookAround(c, api);
				if (!c.called && chance(0.15)) { c.called = true; hawkCall(c, api); }
			} else forage(c, api);
			return;
		}
		c.busy = false;
		c.visits--;
		if (c.visits <= 0) { c.onGround = false; api.leave(c); return; }
		var r = Math.random();
		if (kind !== 'tray' && r < 0.4 && goTray(c, api)) return;
		if (kind !== 'branch' && r < 0.7 && goBranch(c, api)) return;
		if (kind !== 'ground') { goGround(c, api); return; }
		forage(c, api);
	}

	WIB.addSpecies({
		code: 'blja',
		name: 'Blue Jay',
		url: 'https://www.inaturalist.org/taxa/8229-Cyanocitta-cristata',
		sheet: 'blja.png',
		w: 44, h: 30, // wide frames for the long tail
		frames: ['front', 'blink', 'crest_up', 'crest_down', 'perch', 'look', 'hop_crouch', 'hop_air', 'peck',
			'gulp', 'bulge', 'call', 'up', 'down', 'glide', 'land'],
		// standing frames are anchored between the feet
		anchor: {
			front: [22, 29], blink: [22, 29], crest_up: [23, 29], crest_down: [23, 29], perch: [23, 29],
			look: [23, 29], hop_crouch: [22, 29], hop_air: [22, 29], peck: [20, 29], gulp: [23, 29],
			bulge: [23, 29], call: [22, 29], up: [25, 24], down: [25, 24], glide: [25, 24], land: [27, 24]
		},
		kit: 'flier',
		flight: {
			// steady rowing flaps with short glides, then a flared landing
			frames: ['up', 'down'],
			tucked: 'glide',
			undulate: { period: 0.8, flap: 0.75, amp: 1 },
			glide: 'land',
			speed: 105,
			landFrame: function () { return 'perch'; }
		},
		layer: 1, // a big bird in front of the small fry
		// year-round, dawn to dusk
		when: { times: ['dawn', 'day', 'dusk'], weight: 0.8, max: 3 },
		init: function (c) {
			c.frame = 'up';
			c.busy = false;
			c.onGround = false;
			c.stuffed = false;
			c.called = false;
			c.visits = Math.floor(rand(2, 5));
		},
		onFlush: function (c) { c.onGround = false; },
		decide: decide,
		still: function (api, make) {
			var a = make();
			a.x = SPOTS.tray1.x; a.y = SPOTS.tray1.y; a.frame = 'bulge'; a.face = -1;
			return [a];
		}
	});
})();
