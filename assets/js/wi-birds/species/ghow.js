/*
 * WI Birds species: Great Horned Owl (GHOW).
 *
 * The yard's night bird, and the biggest sprite (40 px tall, 56x40 frames
 * so the spread wings fit). It glides in silently after dusk and sits in
 * the oak: slow blinks, a sleepy half-lidded look with the ear tufts down,
 * looks left and right, now and then turns its head all the way around,
 * bobs its head side to side to judge distance, and hoots with the white
 * throat puffing out (more often in the December to February courtship
 * season). It puffs up on cold nights. Sometimes it drops off the branch,
 * glides down to the snow, pounces talons first, mantles over its catch
 * for a moment with its wings draped like a cape, then flies back up or
 * off. Other times it swoops through without landing: talons out, a
 * snatch off the snow, and on it flies.
 *
 * At dawn the chickadees sometimes find it and mob it until it leaves
 * (events/mob.js directs that scene).
 *
 * Perched frames face the viewer; flight and ground frames face right and
 * are mirrored when it heads left. One owl at a time.
 */
(function () {
	'use strict';

	var WIB = window.WIBirds;
	if (!WIB || !WIB.addSpecies) return;
	var Y = WIB.yard;
	var SPOTS = Y.SPOTS;
	var rand = Y.rand, chance = Y.chance, pick = Y.pick;

	var HUNT_X = [Y.OX + 30, Y.OX + 200]; // open snow or grass it can drop onto
	var FLAPS = ['flap_up', 'flap_up', 'glide', 'flap_down', 'flap_down', 'glide']; // slow, deep wingbeats

	function courting() {
		var m = new Date().getMonth();
		return m === 11 || m === 0 || m === 1;
	}

	function rest(c, api) {
		var still = Y.isWinter() && chance(0.4) ? 'puff' : 'perch';
		c.push(api.faceTo(1), api.pose(still, rand(1.5, 3.5)));
		if (chance(0.7)) c.push(api.pose('blink', 0.22), api.pose(still, rand(1, 2.5)));
		if (chance(0.3)) c.push(api.pose('sleepy', rand(1.5, 3)), api.pose('blink', 0.22), api.pose(still, rand(0.6, 1.2)));
	}

	function lookAround(c, api) {
		var first = pick(['look_l', 'look_r']);
		c.push(api.pose(first, rand(0.8, 1.6)));
		if (chance(0.35)) {
			// the big turn: all the way around, then back
			c.push(api.pose('back', rand(1.2, 2.2)), api.pose(first === 'look_l' ? 'look_r' : 'look_l', rand(0.5, 1)));
		} else if (chance(0.6)) {
			c.push(api.pose(first === 'look_l' ? 'look_r' : 'look_l', rand(0.8, 1.4)));
		}
		c.push(api.pose('perch', rand(0.6, 1.2)));
	}

	// Sways its head side to side to judge how far away something is.
	function bob(c, api) {
		var n = Math.floor(rand(2, 4));
		for (var i = 0; i < n; i++) c.push(api.pose('bob_l', 0.22), api.pose('bob_r', 0.22));
		c.push(api.pose('perch', rand(0.6, 1.2)));
	}

	// hoo h'HOO hoo hoo: the throat puffs out on each note, with a bow on the long one.
	function hoot(c, api) {
		var notes = [0.3, 0.55, 0.3, 0.3];
		c.push(api.pose('perch', rand(0.3, 0.6)));
		for (var i = 0; i < notes.length; i++) {
			c.push(api.pose(i === 1 ? 'hoot_b' : 'hoot_a', notes[i]), api.pose('perch', 0.18));
		}
		c.push(api.pose('perch', rand(0.8, 1.6)));
	}

	function goBranch(c, api) {
		var spots = api.freeSpots(function (s) { return s.kind === 'branch' && !s.roof; }); // not the feeder roof
		if (!spots.length) return false;
		c.push(api.fly(pick(spots)), api.faceTo(1));
		return true;
	}

	// Drop off the branch, glide down to the snow, pounce talons first, then
	// mantle: hunch over the catch (or an empty patch) with the wings draped.
	function hunt(c, api) {
		var x = rand(HUNT_X[0], HUNT_X[1]);
		c.push(
			api.pose('bob_l', 0.22), api.pose('bob_r', 0.22), api.pose('bob_l', 0.22), api.pose('perch', 0.3),
			api.fly(null, x, Y.GROUND, { frames: ['glide'], glide: 'pounce', speed: 110, landFrame: function () { return 'pounce'; } }),
			api.pose('pounce', 0.25),
			api.pose('mantle', rand(0.5, 0.9)), // quick: the ground is no place to linger
			api.pose('pounce', 0.15)
		);
	}

	// A swoop without stopping: dive with the talons out, snatch something off
	// the snow in passing (a puff of snow flies up), and carry on flying.
	function snatch(x0, y0, gx, x1, y1, api) {
		var dur, kicked = false;
		function at(p) {
			// a smooth dip: down to the snow at the middle, back up after
			var x = x0 + (x1 - x0) * p;
			var lo = p < 0.5 ? y0 + (Y.GROUND - y0) * Math.sin(p * Math.PI) : y1 + (Y.GROUND - y1) * Math.sin(p * Math.PI);
			return { x: x, y: lo };
		}
		return {
			start: function (c) {
				api.claim(c, null);
				dur = Math.abs(x1 - x0) / 115;
				c.face = x1 > x0 ? 1 : -1;
			},
			run: function (c, t) {
				var p = Math.min(1, t / dur);
				var pt = at(p);
				c.x = pt.x;
				c.y = pt.y;
				// the path follows the talons; lift the body-anchored frames to match
				if (p < 0.32) c.frame = 'glide';
				else if (p < 0.56) c.frame = 'pounce'; // talons reaching for the snow
				else c.frame = FLAPS[Math.floor(t / 0.07) % FLAPS.length];
				c.hopY = c.frame === 'pounce' ? 0 : -16;
				if (!kicked && p >= 0.5) {
					kicked = true;
					for (var i = 0; i < 6; i++) {
						api.particle({
							x: c.x + c.face * rand(6, 14), y: Y.GROUND - 1, vx: rand(-15, 15), vy: rand(-30, -12),
							color: Y.isWinter() ? '#e9eef7' : '#8a9a6a', floor: Y.GROUND, life: rand(0.4, 0.7)
						});
					}
				}
				if (p >= 1) { c.hopY = 0; c.y -= 16; }
				return p >= 1;
			}
		};
	}

	function swoop(c, api) {
		// the oak is at the right edge, so it swoops out to the left over open snow
		var gx = rand(HUNT_X[0], Math.max(HUNT_X[0], c.x - 70));
		var x1 = gx - rand(70, 130), y1 = rand(10, 50);
		c.push(api.pose('bob_l', 0.22), api.pose('bob_r', 0.22), api.pose('perch', 0.3),
			snatch(c.x, c.y, gx, x1, y1, api));
	}

	// Mobbed by chickadees at dawn (events/mob.js): settle on the low branch,
	// doze, then glare and look back and forth faster as the scolding grows,
	// and finally give up and fly off to the left.
	function mobbed(c, api) {
		var m = c.mob;
		if (m.leave) {
			c.mob = null;
			c.leaving = true;
			c.push(api.pose('perch', 0.2),
				api.call(function (b) { b.y -= 16; b.frame = 'flap_up'; }), // from the talons to the body
				api.fly(null, -40, rand(-10, 15), { frames: FLAPS, speed: 85 }),
				api.call(api.gone));
			return;
		}
		if (!m.ready) {
			var seat = SPOTS.branch2;
			if (c.spot !== 'branch2' || Math.abs(c.x - seat.x) > 1 || Math.abs(c.y - seat.y) > 1) c.push(api.fly('branch2'));
			c.push(api.faceTo(1), api.pose('perch', 0.4), api.call(function () { m.ready = true; }));
			return;
		}
		var level = m.ev.level;
		if (level <= 2) {
			c.push(api.pose('sleepy', rand(1.2, 2.4)), api.pose('blink', 0.22), api.pose(pick(['look_l', 'look_r']), rand(0.7, 1.3)), api.pose('perch', 0.4));
		} else if (level === 3) {
			c.push(api.pose(pick(['look_l', 'look_r']), rand(0.5, 0.9)));
			for (var i = 0; i < 3; i++) c.push(api.pose('bob_l', 0.2), api.pose('bob_r', 0.2));
			c.push(api.pose('blink', 0.22), api.pose('perch', 0.3));
		} else {
			for (var j = 0; j < 3; j++) c.push(api.pose('look_l', 0.35), api.pose('look_r', 0.35));
			c.push(api.pose('perch', 0.25));
		}
	}

	function decide(c, api) {
		if (c.mob) {
			mobbed(c, api);
			return;
		}
		if (!c.landed) {
			c.landed = true;
			if (goBranch(c, api)) return;
			api.leave(c);
			return;
		}

		var onBranch = c.spot && SPOTS[c.spot].kind === 'branch';
		if (!onBranch) {
			// back from a hunt: up to the oak again, or off into the night
			c.visits--;
			if (c.visits > 0 && goBranch(c, api)) return;
			api.leave(c);
			return;
		}

		var r = Math.random();
		var hootOdds = courting() ? 0.35 : 0.15;
		if (r < hootOdds) hoot(c, api);
		else if (r < hootOdds + 0.25) lookAround(c, api);
		else if (r < hootOdds + 0.37) bob(c, api);
		else if (r < hootOdds + 0.42) hunt(c, api);
		else if (r < hootOdds + 0.50) swoop(c, api);
		else rest(c, api);
	}

	WIB.addSpecies({
		code: 'ghow',
		name: 'Great Horned Owl',
		url: 'https://www.inaturalist.org/taxa/20044-Bubo-virginianus',
		sheet: 'ghow.png',
		w: 56, h: 40, // the owl is 40 px tall; wide frames for the spread wings
		frames: ['perch', 'blink', 'sleepy', 'look_l', 'look_r', 'back', 'bob_l', 'bob_r', 'hoot_a', 'hoot_b', 'puff',
			'flap_up', 'flap_down', 'glide', 'pounce', 'mantle'],
		// perched frames stand on their talons; flight frames hang from the body;
		// pounce lands on its outstretched talons; mantle sits on the snow
		anchor: {
			perch: [28, 38], blink: [28, 38], sleepy: [28, 38], look_l: [28, 38], look_r: [28, 38], back: [28, 38],
			bob_l: [28, 38], bob_r: [28, 38], hoot_a: [28, 38], hoot_b: [28, 38], puff: [28, 38],
			flap_up: [30, 22], flap_down: [30, 20], glide: [30, 22], pounce: [42, 38], mantle: [28, 38]
		},
		kit: 'flier',
		fearless: true,
		flight: {
			frames: FLAPS,
			glide: 'pounce', // talons out for the landing
			speed: 75,
			landFrame: function (kind) { return kind === 'branch' ? 'perch' : 'pounce'; }
		},
		// after dark (and the last of dusk), one at a time
		when: { times: ['dusk', 'night'], weight: 1, max: 1 },
		init: function (c) {
			c.frame = 'glide';
			c.landed = false;
			c.visits = Math.floor(rand(2, 4));
		},
		decide: decide,
		still: function (api, make) {
			if (Y.timeOfDay() !== 'night') return [];
			var a = make();
			a.x = SPOTS.branch2.x; a.y = SPOTS.branch2.y; a.frame = Y.isWinter() ? 'puff' : 'perch'; a.face = 1;
			return [a];
		}
	});
})();
