/*
 * WI Birds species: Downy Woodpecker (DOWO), male or female (no red nape).
 *
 * A year-round, less common visitor. Lands low on the oak trunk, hitches up
 * the bark in little jerks, taps for insects (bark chips fly) and now and
 * then drums a quick roll. Visits the suet cage, clinging to its side, and
 * sometimes sits on the branch for a moment. Flies in bounding swoops:
 * a few flaps, then wings tucked.
 */
(function () {
	'use strict';

	var WIB = window.WIBirds;
	if (!WIB || !WIB.addSpecies) return;
	var Y = WIB.yard;
	var SPOTS = Y.SPOTS;
	var rand = Y.rand, chance = Y.chance, pick = Y.pick;

	var BARK = ['#6b5a44', '#4f4232', '#8a7458'];
	var CLIMB_TOP = 30; // highest point on the trunk it climbs to (yard y)

	function chips(api, n, colors) {
		return api.call(function (c) {
			for (var i = 0; i < n; i++) {
				api.particle({
					x: c.x - c.face * rand(0, 2), y: c.y - rand(8, 11), vx: -c.face * rand(8, 22), vy: rand(-18, -4),
					color: pick(colors || BARK), floor: Y.GROUND - 1, life: rand(0.5, 1)
				});
			}
		});
	}

	// A few slow taps, looking for insects under the bark.
	function tapping(c, api) {
		var n = Math.floor(rand(3, 7));
		for (var i = 0; i < n; i++) {
			c.push(api.pose('cling_back', rand(0.15, 0.35)), api.pose('cling_tap', 0.1), chips(api, 1), api.pose('cling', rand(0.1, 0.3)));
		}
		if (chance(0.3)) c.push(api.pose('blink', 0.12), api.pose('cling', rand(0.3, 0.7)));
	}

	// A quick drum roll, more often in late winter and spring.
	function drum(c, api) {
		var n = Math.floor(rand(8, 14));
		for (var i = 0; i < n; i++) c.push(api.pose('cling_back', 0.04), api.pose('cling_tap', 0.04));
		c.push(api.pose('cling', rand(0.4, 0.9)));
	}

	function onTrunk(c, api) {
		var y = c.y;
		var stops = Math.floor(rand(2, 5));
		for (var i = 0; i < stops; i++) {
			var dy = Math.min(rand(6, 14), y - CLIMB_TOP); // don't climb into the crown
			if (dy >= 3) {
				c.push(api.climb(-dy, ['cling', 'hitch'], 3), api.pose('cling', rand(0.2, 0.5)));
				y -= dy;
			}
			if (chance(Y.season() === 'spring' || Y.season() === 'winter' ? 0.3 : 0.12)) drum(c, api);
			else tapping(c, api);
		}
	}

	function atSuet(c, api) {
		// its feet sit further back than a chickadee's: shuffle up to the cage
		c.push(api.call(function (b) { b.x = SPOTS[b.spot].x + 2 * b.face; }));
		var n = Math.floor(rand(4, 9));
		for (var i = 0; i < n; i++) {
			c.push(api.pose('cling', rand(0.2, 0.5)), api.pose('cling_back', 0.1), api.pose('cling_tap', 0.1),
				chips(api, 1, ['#d9c27a', '#c9ad5c']));
		}
		if (chance(0.3)) c.push(api.pose('blink', 0.12));
		c.push(api.pose('cling', rand(0.3, 0.6)));
	}

	// Fall and winter: hammering open a goldenrod gall in the garden for the
	// grub inside, with flecks of gall flying.
	function atGall(c, api) {
		c.push(api.call(function (b) { b.y -= 3; })); // bill level with the gall
		var n = Math.floor(rand(6, 12));
		for (var i = 0; i < n; i++) {
			c.push(api.pose('cling', rand(0.12, 0.35)), api.pose('cling_back', 0.08), api.pose('cling_tap', 0.08),
				chips(api, 1, ['#8c7048', '#ae9062']));
		}
		c.push(api.pose('cling', rand(0.4, 0.8)));
	}
	function gallSpots(api) {
		if (!Y.seedSeason()) return [];
		return api.freeSpots(function (s) { return s.kind === 'gall'; });
	}

	function suetSpots(api) {
		return api.freeSpots(function (s) { return s.kind === 'cling'; });
	}

	function onBranch(c, api) {
		c.face = chance(0.5) ? 1 : -1;
		c.push(api.pose('perch', rand(0.5, 1.2)));
		var n = Math.floor(rand(1, 4));
		for (var i = 0; i < n; i++) c.push(api.pose('perch_peck', 0.12), api.pose('perch', rand(0.3, 0.8)));
		c.push(api.pose('perch_blink', 0.12), api.pose('perch', rand(0.3, 0.6)));
		if (chance(0.5)) c.push(api.pose('front', rand(0.6, 1.2)), api.pose('front_blink', 0.12), api.pose('front', rand(0.3, 0.7)));
	}

	function decide(c, api) {
		var kind = c.spot ? SPOTS[c.spot].kind : null;

		if (!kind) {
			// just arrived: usually the trunk, else the suet (or a gall, in the garden)
			var galls = gallSpots(api);
			if (galls.length && chance(Y.view.scene === 1 ? 0.15 : 0.03)) { c.push(api.fly(pick(galls))); return; }
			if (!api.isTaken('trunk') && chance(0.7)) { c.push(api.fly('trunk')); return; }
			var suet = suetSpots(api);
			if (suet.length) { c.push(api.fly(pick(suet))); return; }
			if (!api.isTaken('trunk')) { c.push(api.fly('trunk')); return; }
			api.leave(c);
			return;
		}

		if (!c.busy) {
			c.busy = true;
			if (kind === 'trunk') onTrunk(c, api);
			else if (kind === 'cling') atSuet(c, api);
			else if (kind === 'gall') atGall(c, api);
			else onBranch(c, api);
			return;
		}

		// done here: somewhere else, or off it goes
		c.busy = false;
		c.visits--;
		if (c.visits > 0) {
			var options = [];
			if (kind !== 'trunk' && !api.isTaken('trunk')) options.push('trunk');
			if (kind !== 'cling') { var s2 = suetSpots(api); if (s2.length) options.push(pick(s2)); }
			var g2 = gallSpots(api);
			if (g2.length && chance(Y.view.scene === 1 ? 0.15 : 0.04)) options.push(pick(g2));
			var branches = api.freeSpots(function (s) { return s.kind === 'branch'; });
			if (kind !== 'branch' && branches.length && chance(0.4)) options.push(pick(branches));
			if (options.length) { c.push(api.fly(pick(options))); return; }
		}
		api.leave(c);
	}

	WIB.addSpecies({
		code: 'dowo',
		name: 'Downy Woodpecker',
		url: 'https://www.inaturalist.org/taxa/792988-Dryobates-pubescens',
		sheet: 'dowo.png',
		w: 28, h: 28,
		sexes: ['m', 'f'], // atlas row 2 is the female, same frames without the red nape
		frames: ['cling', 'blink', 'cling_back', 'cling_tap', 'hitch', 'perch', 'perch_peck', 'up', 'down', 'bound',
			'front', 'front_blink', 'perch_blink'],
		// clinging frames are anchored where the feet grip the bark
		anchor: {
			cling: [19, 13], blink: [19, 13], cling_back: [19, 13], cling_tap: [19, 13], hitch: [19, 13],
			perch: [14, 25], perch_peck: [14, 25],
			up: [13, 21], down: [13, 6], bound: [13, 21],
			front: [14, 24], front_blink: [14, 24], perch_blink: [14, 25]
		},
		kit: 'climber',
		flight: {
			// bounding flight: a few flaps, then wings tucked
			frames: ['up', 'down'],
			tucked: 'bound',
			undulate: { period: 0.6, flap: 0.45, amp: 4 },
			glide: 'bound',
			speed: 110,
			landFrame: function (kind) { return kind === 'branch' ? 'perch' : 'cling'; }
		},
		// year-round, dawn to dusk, and not too often
		when: { times: ['dawn', 'day', 'dusk'], weight: 0.4, max: 1 },
		init: function (c) {
			c.frame = 'up';
			c.busy = false;
			c.visits = Math.floor(rand(2, 4));
		},
		decide: decide,
		still: function (api, make) {
			var a = make();
			a.x = SPOTS.trunk.x; a.y = SPOTS.trunk.y - 10; a.frame = 'cling'; a.face = 1;
			return [a];
		}
	});
})();
