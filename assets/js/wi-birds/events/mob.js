/*
 * WI Birds event: chickadees mob the Great Horned Owl at dawn.
 *
 * The owl stays out a little late and settles on the low branch. The
 * chickadees find it and gather on both sides, scolding: their little
 * "dee" marks pile up as the alarm rises (real chickadees add more dees
 * for a bigger threat). They flick their wings, hop closer, and now and
 * then one dive-bombs over the owl's head. The owl dozes, then glares,
 * bobs and looks back and forth faster and faster, and finally gives up
 * and flies off to the left. One chickadee chases it out and comes back,
 * and every chickadee in the mob wears a tiny crown for a moment. The
 * other birds slip away when it starts and nobody new drops in until
 * it's over.
 *
 * This file only directs the scene. What each bird does in it lives in
 * its own species file (the owl's mobbed(), the chickadee's mob()).
 */
(function () {
	'use strict';

	var WIB = window.WIBirds;
	if (!WIB || !WIB.addEvent) return;
	var Y = WIB.yard;
	var rand = Y.rand, pick = Y.pick;

	// Where the chickadees perch around the owl on the low branch, as tree x
	// (the owl sits on branch2 at 226), and which way they face.
	var SEATS = [{ x: 170, face: 1 }, { x: 190, face: 1 }, { x: 254, face: -1 }, { x: 153, face: 1 }];
	var ARRIVALS = [0.8, 2.6, 4.2, 5.6]; // seconds after the owl settles
	var MOBBERS = SEATS.length;

	function alive(c) { return c && !c.gone; }

	function release(c) {
		if (!alive(c) || !c.mob) return;
		c.mob.done = true;
		c.clear();
	}

	// Brings in the mob, one by one: the ones already here first, then newcomers.
	function recruit(s, api) {
		while (s.seat < MOBBERS && s.t >= ARRIVALS[s.seat]) {
			var c = s.seat < s.recruits ? s.birds[s.seat] : api.spawn(api.species('bcch'));
			if (s.seat >= s.recruits) s.birds.push(c);
			var seat = SEATS[s.seat];
			c.mob = { ev: s, x: Y.OX + seat.x, face: seat.face, home: Y.OX + seat.x, wasSummoned: c.summoned };
			c.summoned = true;
			s.seat++;
		}
	}

	// One that has found its seat makes a pass at the owl.
	function dive(s, birds) {
		var perched = birds.filter(function (b) { return b.mob.settled && !b.mob.dive; });
		if (perched.length) pick(perched).mob.dive = { x: s.owl.x, y: s.owl.y };
		s.nextDive = s.t + rand(2, 3.5);
	}

	// The owl has had enough. The closest one sees it off; the rest stay put and
	// wear their crowns too.
	function seeOff(s, birds) {
		var owl = s.owl;
		s.left = true;
		s.leftAt = s.t;
		if (alive(owl)) {
			owl.mob.leave = true;
			owl.clear();
		}
		var settled = birds.filter(function (b) { return b.mob.settled; });
		var chaser = settled.sort(function (a, b) { return Math.abs(a.x - owl.x) - Math.abs(b.x - owl.x); })[0];
		settled.forEach(function (b) {
			if (b === chaser) b.mob.chase = true;
			else {
				b.mob.victory = true;
				b.mob.dive = null;
			}
			b.clear();
		});
	}

	WIB.addEvent({
		name: 'Chickadee mob',
		critter: 'bcch',
		scene: 0,
		when: { times: ['dawn'] },
		every: [500, 1400], // seconds of dawn between mobs
		start: function (api) {
			var s = { t: 0, ready: false, level: 1, birds: [], seat: 0, nextDive: 0, leaveAt: rand(15, 20), left: false, over: false };
			var owlDef = api.species('ghow'), bcchDef = api.species('bcch');
			if (!owlDef || !bcchDef) {
				s.over = true; // a sprite didn't load
				return s;
			}
			// the other birds want no part of it: they slip away, and nobody
			// new drops in until it's over
			api.critters().forEach(function (c) {
				if (c.def === owlDef || c.def === bcchDef || c.gone || c.leaving) return;
				c.clear();
				api.leave(c);
			});
			// an owl still around from the night stays for it; otherwise one comes in to roost late
			var owl = api.critters().filter(function (c) { return c.def === owlDef && !c.gone && !c.leaving; })[0];
			if (owl) owl.clear();
			else owl = api.spawn(owlDef);
			owl.summoned = true; // stays past its bedtime
			owl.mob = { ev: s };
			s.owl = owl;
			// chickadees already in the yard join in first
			api.critters().forEach(function (c) {
				if (c.def !== bcchDef || c.gone || c.leaving || s.birds.length >= MOBBERS) return;
				c.clear();
				api.claim(c, null);
				c.seed = false;
				s.birds.push(c);
			});
			s.recruits = s.birds.length;
			return s;
		},
		update: function (s, dt, api) {
			if (s.over) return true;
			api.calm(2); // keeps the yard to the owl and the mob while this runs
			var owl = s.owl;
			if (!s.ready) {
				if (!alive(owl)) return true;
				if (owl.mob && owl.mob.ready) s.ready = true;
				else return false;
			}
			s.t += dt;

			recruit(s, api);
			var birds = s.birds.filter(function (b) { return alive(b) && b.mob && !b.leaving; });
			s.level = s.t < 6 ? 2 : s.t < 11 ? 3 : 4; // the alarm rises the longer the owl stays
			if (!s.left) {
				if (s.seat >= MOBBERS && !birds.length) s.leaveAt = s.t; // a scare chased the mob off
				if (s.t >= 6 && s.t >= s.nextDive) dive(s, birds);
				if (s.t >= s.leaveAt) seeOff(s, birds);
				return false;
			}

			// the owl is gone: the rest settle down after a few seconds and go back to their day
			if (s.t >= s.leftAt + 8) birds.forEach(function (b) { if (!b.mob.chase) release(b); });
			if (s.t >= s.leftAt + 30) birds.forEach(release); // never hang on forever
			return !alive(owl) && !birds.length;
		}
	});
})();
