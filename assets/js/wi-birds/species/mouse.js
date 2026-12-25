/*
 * WI Birds critter: a deer mouse (Peromyscus).
 *
 * Out all year, but only at night. Peeks from behind the oak or scurries in
 * from the edge (or out of the garden's brush pile), in short dashes with long nervous pauses, and nibbles the
 * seed the birds spilled. Now and then it runs up the feeder pole, meets the
 * baffle, and slides back down. If the owl swoops nearby, it bolts, unless
 * it's the one the owl is after (see ghow.js): then it freezes.
 * Not a bird, so no banding code.
 */
(function () {
	'use strict';

	var WIB = window.WIBirds;
	if (!WIB || !WIB.addSpecies) return;
	var Y = WIB.yard;
	var rand = Y.rand, chance = Y.chance;

	var RUN = ['run_a', 'run_b', 'run_c'];
	var SEED_X = [Y.FEEDER_X - 26, Y.FEEDER_X + 28]; // spilled seed under the feeder
	var GARDEN_X = [Y.W + 188, Y.W + 340]; // around the food pile and in behind the garden bed
	var PILE_X = [Y.W + 188, Y.W + 250]; // just the pile, for a bold one (the owl's event picks it)
	var POLE = { left: Y.FEEDER_X - 2, right: Y.FEEDER_X + 2 }; // where the paws grip
	var FOOT = Y.GROUND - 8, BAFFLE = 112; // y at the bottom of the pole, and with its nose on the baffle
	var OAK_X = Y.OX + 242; // tucked behind the trunk's left edge

	function owlNear(c, api) {
		return api.critters().some(function (o) {
			return o.def.code === 'ghow' && !o.hidden && o.y > 70 && Math.abs(o.x - c.x) < 110;
		});
	}

	// Run to x (wherever it is by then) in dashes, freezing in between.
	function scurry(c, api, from, to) {
		var x = from;
		while (Math.abs(to - x) > 1) {
			var step = Math.max(-46, Math.min(46, to - x));
			if (Math.abs(step) === 46) step = Math.sign(step) * rand(24, 46);
			c.push(api.walk(step, 70, RUN, 0.06));
			x += step;
			if (Math.abs(to - x) > 1) c.push(api.pose(chance(0.6) ? 'freeze' : 'sniff', rand(0.25, 0.9)));
		}
	}

	function nibble(c, api) {
		c.push(api.pose('sniff', rand(0.3, 0.6)));
		var bites = Math.floor(rand(6, 14));
		for (var i = 0; i < bites; i++) c.push(api.pose('nibble_a', 0.12), api.pose('nibble_b', 0.12));
		c.push(api.pose('sit', rand(0.4, 1)), api.pose('blink', 0.12), api.pose('sit', rand(0.3, 0.8)));
	}

	// Slide down the pole, paws scrabbling, to the ground.
	function slide(rate) {
		var sy;
		return {
			start: function (c) { sy = c.y; },
			run: function (c, t) {
				c.frame = 'slip';
				c.y = Math.min(FOOT, sy + (rate || 52) * t * t);
				return c.y >= FOOT;
			}
		};
	}

	function goPole(c, api) {
		var side = c.x < Y.FEEDER_X ? -1 : 1;
		// one mouse per side of the pole
		if (api.critters().some(function (o) { return o !== c && o.pole === side; })) side = -side;
		c.pole = side;
		var x = side < 0 ? POLE.left : POLE.right;
		scurry(c, api, c.x, x + side * 5);
		c.push(api.faceTo(-side), api.pose('sniff', 0.6));
		c.push(api.call(function (b) { b.x = x; b.y = FOOT; }));
		var tries = Math.floor(rand(1, 4));
		for (var i = 0; i < tries; i++) {
			c.push(api.climb(BAFFLE - FOOT, ['climb_a', 'climb_b'], 2));
			// nose against the baffle: feel around for a way past
			c.push(api.pose('climb_a', 0.35), api.pose('climb_b', 0.25), api.pose('climb_a', 0.35), api.pose('slip', 0.3), slide());
			c.push(api.pose('climb_b', rand(0.3, 0.6)));
		}
		c.push(api.call(function (b) { b.x = x + side * 5; b.y = Y.GROUND; b.pole = 0; }));
		// as if that was the plan all along
		c.push(api.pose('sit', 0.7), api.pose('blink', 0.12), api.pose('sit', 0.6));
	}

	// Look out from behind the oak, think better of it, look again.
	function peek(c, api) {
		c.x = OAK_X;
		c.y = Y.GROUND;
		c.face = -1;
		c.push(api.pose('peek', rand(0.6, 1.2)), api.call(function (b) { b.hidden = true; }), api.wait(rand(0.4, 1)),
			api.call(function (b) { b.hidden = false; }), api.pose('peek', rand(0.5, 0.9)));
	}

	function decide(c, api) {
		c.prey = false;
		if (!c.landed) {
			c.landed = true;
			c.garden = !c.wantPole && Y.view.scene === 1;
			if (!c.garden && (c.wantPole || chance(0.5))) { peek(c, api); return; }
		}
		if (c.wantPole) {
			c.wantPole = false;
			goPole(c, api);
			return;
		}
		c.visits--;
		if (c.visits < 0) { api.leave(c); return; }
		if (!c.garden && chance(0.3)) { goPole(c, api); return; }
		var range = !c.garden ? SEED_X : c.bold ? PILE_X : GARDEN_X;
		var to = rand(range[0], range[1]);
		scurry(c, api, c.x, to);
		// seed to nibble at the food pile; nothing but a sit-down elsewhere in the garden
		if (c.garden && Math.abs(to - Y.W - Y.PILE_X) > 28) c.push(api.pose('sniff', rand(0.5, 1)), api.pose('sit', rand(0.5, 1.2)), api.pose('blink', 0.12), api.pose('sit', 0.5));
		else nibble(c, api);
		// an owl hoots, or a leaf moves: hold very still
		if (chance(0.4)) c.push(api.pose('freeze', rand(0.8, 2)));
	}

	WIB.addSpecies({
		code: 'mouse',
		bird: false,
		name: 'Deer Mouse',
		url: 'https://www.inaturalist.org/taxa/44349-Peromyscus',
		sheet: 'mouse.png',
		w: 24, h: 18,
		frames: ['sit', 'blink', 'nibble_a', 'nibble_b', 'sniff', 'run_a', 'run_b', 'run_c', 'freeze',
			'climb_a', 'climb_b', 'slip', 'peek'],
		thumb: 'sit',
		// between the feet on the ground; at the gripping paws on the pole
		anchor: {
			sit: [16, 18], blink: [16, 18], nibble_a: [16, 18], nibble_b: [16, 18], sniff: [16, 18],
			run_a: [16, 18], run_b: [16, 18], run_c: [16, 18], freeze: [16, 18], peek: [16, 18],
			climb_a: [16, 9], climb_b: [16, 9], slip: [16, 9]
		},
		kit: 'walker',
		gait: { speed: 70, frames: RUN, frameTime: 0.06 },
		when: { times: ['night'], weight: 1.5, max: 2 },
		init: function (c) {
			c.frame = 'run_a';
			c.landed = false;
			if (Y.view.scene === 1 && chance(0.5)) WIB.api.fromBrush(c);
			c.visits = Math.floor(rand(3, 7));
		},
		onFlush: function (c, api) { // off the pole first, in a hurry
			if (c.y < Y.GROUND) c.push(slide(400), api.call(function (b) { b.y = Y.GROUND; }));
			c.pole = 0;
		},
		decide: decide,
		still: function (api, make) {
			var a = make();
			a.x = Y.FEEDER_X + 18; a.y = Y.GROUND; a.frame = 'nibble_a'; a.face = -1;
			return [a];
		}
	});

	// Mice notice a swooping owl.
	WIB.addAmbience({
		update: function (dt, api) {
			if (!Y.isNight()) return;
			api.critters().forEach(function (c) {
				if (c.def.code === 'mouse' && !c.leaving && !c.prey && owlNear(c, api)) api.scare(c);
			});
		}
	});

	WIB.addEvent({
		name: 'Mouse vs. baffle',
		critter: 'mouse',
		scene: 0,
		when: { times: ['night'] },
		every: [180, 480],
		start: function (api) {
			var def = api.species('mouse');
			if (!def) return {};
			// send one that's already here, or call one in
			var here = api.critters().filter(function (m) { return m.def === def && !m.leaving && m.landed; });
			var c = here.filter(function (m) { return !m.garden; })[0];
			if (!c && api.countOf(def) < api.maxOf(def)) c = api.spawn(def);
			if (!c) c = here[0]; // both are in the garden: one makes the trip
			if (c) { c.wantPole = true; c.garden = false; }
			return {};
		},
		update: function () { return true; }
	});
})();
