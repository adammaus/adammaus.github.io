/*
 * WI Birds species: Cooper's Hawk (COHA), adult.
 *
 * Every so often by day the hawk itself drops in. It rockets in low with
 * its wings swept back, and every small bird bolts. It throws its feet
 * forward to land on an oak branch, then sits watching the empty feeder:
 * blinks, sweeps its head side to side like the owl, looks back over its
 * shoulder, turns to face us, puffs up on cold
 * days. Then it leans forward and rockets off, flap-flap-glide. Nothing
 * comes back to the feeder until it's gone for a while. The passing shadow
 * (events/hawk.js) still happens too.
 */
(function () {
	'use strict';

	var WIB = window.WIBirds;
	if (!WIB || !WIB.addSpecies) return;
	var Y = WIB.yard;
	var SPOTS = Y.SPOTS;
	var rand = Y.rand, chance = Y.chance, pick = Y.pick;

	var SEATS = ['branch0', 'branch1', 'branch2']; // the low oak branch, watching the feeder

	// scanning for prey: facing us, the head swings to one side, back to
	// center, then the other way (front_look mirrored), like the owl
	function sweep(c, api) {
		var face = c.face;
		var turns = Math.floor(rand(2, 4));
		c.push(api.pose('front', rand(0.4, 0.8)));
		for (var i = 0; i < turns; i++) {
			var dir = i % 2 ? -face : face;
			c.push(api.faceTo(dir), api.pose('front_look', rand(0.6, 1.2)), api.pose('front', rand(0.25, 0.5)));
		}
		c.push(api.faceTo(face), api.pose('perch', rand(0.3, 0.6)));
	}

	// sitting and watching, with the odd look around
	function watch(c, api) {
		var cold = Y.isWinter();
		var rounds = Math.floor(rand(3, 6));
		c.push(api.pose('perch', rand(0.8, 1.6)));
		for (var i = 0; i < rounds; i++) {
			var r = Math.random();
			if (r < 0.15) {
				c.push(api.pose('blink', 0.14), api.pose('perch', rand(0.8, 1.8)));
			} else if (r < 0.5) {
				sweep(c, api);
			} else if (r < 0.62) {
				c.push(api.pose('look_back', rand(0.7, 1.4)), api.pose('perch', rand(0.6, 1.2)));
			} else if (r < 0.8) {
				// turns to face us
				c.push(api.pose('front', rand(0.8, 1.6)), api.pose(pick(['front_look', 'front_blink']), rand(0.14, 0.9)),
					api.pose('front', rand(0.5, 1.2)), api.pose('perch', rand(0.4, 0.9)));
			} else if (cold) {
				c.push(api.pose('puff', rand(1.5, 3)), api.pose('perch', rand(0.5, 1)));
			} else {
				c.push(api.pose('perch', rand(1, 2)), api.pose('blink', 0.14), api.pose('perch', rand(0.5, 1)));
			}
		}
		// crouches, then launches
		c.push(api.pose('perch', rand(0.4, 0.8)), api.pose('lean', rand(0.4, 0.7)));
	}

	function decide(c, api) {
		if (!c.landed) {
			// a low, fast dash in: everyone else bolts
			c.landed = true;
			api.flush(rand(40, 60));
			var seats = SEATS.filter(function (k) { return !api.isTaken(k); });
			var seat = seats.length ? pick(seats) : pick(SEATS);
			c.push(api.fly(seat, 0, 0, { frames: ['dash'], glide: 'strike', speed: 190, landFrame: function () { return 'perch'; } }),
				api.faceTo(SPOTS[seat].x > Y.OX + 120 ? -1 : 1)); // face the feeder
			return;
		}
		if (!c.watched) {
			c.watched = true;
			api.calm(40);
			watch(c, api);
			return;
		}
		api.calm(rand(15, 25)); // the yard stays quiet a little longer
		api.leave(c);
	}

	WIB.addSpecies({
		code: 'coha',
		name: "Cooper's Hawk",
		url: 'https://www.inaturalist.org/taxa/5112-Accipiter-cooperii',
		sheet: 'coha.png',
		w: 56, h: 36,
		frames: ['perch', 'blink', 'look_back', 'lean', 'puff', 'front', 'front_blink', 'front_look',
			'flap_up', 'glide', 'flap_down', 'dash', 'strike'],
		// perched frames are anchored at the feet; flight frames at the body;
		// strike (feet thrown forward) is the landing flare, so it's anchored at the feet too
		anchor: {
			perch: [28, 29], blink: [28, 29], look_back: [28, 29], lean: [28, 29], puff: [28, 29],
			front: [28, 29], front_blink: [28, 29], front_look: [28, 29],
			flap_up: [30, 18], glide: [30, 18], flap_down: [30, 18], dash: [30, 18], strike: [40, 27]
		},
		kit: 'flier',
		fearless: true,
		layer: 1, // a big bird in front of the branch's small fry
		flight: {
			// leaving: flap-flap-glide
			frames: ['flap_up', 'flap_down'],
			tucked: 'glide',
			undulate: { period: 0.9, flap: 0.5, amp: 1.5 },
			speed: 150
		},
		// daytime only, rarely, one at a time
		when: { times: ['day'], weight: 0.12, max: 1 },
		init: function (c) {
			c.frame = 'dash';
			c.landed = false;
			c.watched = false;
		},
		decide: decide
	});
})();
