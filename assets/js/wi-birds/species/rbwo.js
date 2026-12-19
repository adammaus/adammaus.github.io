/*
 * WI Birds species: Red-bellied Woodpecker (RBWO), male or female.
 *
 * Year-round, a bit shy and never more than one at a time. Lands on the
 * oak trunk, hitches up the bark, taps and gives its rolling churr call.
 * Grabs a nut from the feeder tray, carries it to the trunk, wedges it in
 * the bark and hammers it open. Also clings to the suet cage, sits on the
 * branch, and once in a while leans back to show off the faint red belly
 * it's named for. Bounding flight like the Downy's. The male's crown is
 * red all the way to the bill; the female's crown is gray.
 */
(function () {
	'use strict';

	var WIB = window.WIBirds;
	if (!WIB || !WIB.addSpecies) return;
	var Y = WIB.yard;
	var SPOTS = Y.SPOTS;
	var rand = Y.rand, chance = Y.chance, pick = Y.pick;

	var BARK = ['#6b5a44', '#4f4232', '#8a7458'];
	var NUT_CHIPS = ['#b08048', '#825a30'];
	var SUET = ['#d9c27a', '#c9ad5c'];
	var CLIMB_TOP = 30; // highest point on the trunk it climbs to (yard y)
	var FLIGHT = ['up', 'down', 'bound'];

	// a 4x4 nut: dark outline, tan meat
	var NUT = [[1, 0, 'O'], [2, 0, 'O'], [0, 1, 'O'], [1, 1, 'n'], [2, 1, 'n'], [3, 1, 'O'],
		[0, 2, 'O'], [1, 2, 'n'], [2, 2, 'm'], [3, 2, 'O'], [1, 3, 'O'], [2, 3, 'O']];
	var NUT_COLORS = { O: '#1a181a', n: '#b08048', m: '#825a30' };

	function drawNut(ctx, x, y) {
		for (var i = 0; i < NUT.length; i++) {
			ctx.fillStyle = NUT_COLORS[NUT[i][2]];
			ctx.fillRect(x + NUT[i][0], y + NUT[i][1], 1, 1);
		}
	}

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

	function tapping(c, api) {
		var n = Math.floor(rand(2, 6));
		for (var i = 0; i < n; i++) {
			c.push(api.pose('cling_back', rand(0.2, 0.4)), api.pose('cling_tap', 0.1), chips(api, 1), api.pose('cling', rand(0.15, 0.35)));
		}
		if (chance(0.3)) c.push(api.pose('blink', 0.12), api.pose('cling', rand(0.3, 0.7)));
	}

	// the rolling "kwirr" call, bill open, head still
	function churr(c, api) {
		c.push(api.pose('cling', rand(0.2, 0.4)), api.pose('churr', rand(0.5, 0.8)), api.pose('cling', rand(0.3, 0.6)));
		if (chance(0.4)) c.push(api.pose('churr', rand(0.4, 0.6)), api.pose('cling', rand(0.3, 0.6)));
	}

	// leans back from the bark and the pink belly shows
	function showBelly(c, api) {
		c.push(api.pose('belly', rand(0.8, 1.4)), api.pose('cling', rand(0.3, 0.6)));
	}

	function onTrunk(c, api) {
		var y = c.y;
		var stops = Math.floor(rand(2, 4));
		for (var i = 0; i < stops; i++) {
			var dy = Math.min(rand(6, 14), y - CLIMB_TOP);
			if (dy >= 3) {
				c.push(api.climb(-dy, ['cling', 'hitch'], 3), api.pose('cling', rand(0.2, 0.5)));
				y -= dy;
			}
			var r = Math.random();
			if (r < 0.25) churr(c, api);
			else if (r < 0.35) showBelly(c, api);
			else tapping(c, api);
		}
	}

	// back at the trunk with a nut: wedge it in a crack and hammer it open
	function wedgeNut(c, api) {
		c.push(api.pose('cling_nut', rand(0.4, 0.7)), api.call(function (b) {
			b.nut = false;
			b.wedged = { x: b.x + 3 * b.face, y: b.y - 9 };
		}));
		var n = Math.floor(rand(6, 11));
		for (var i = 0; i < n; i++) {
			c.push(api.pose('cling_back', rand(0.12, 0.2)), api.pose('cling_tap', 0.09), chips(api, 1, NUT_CHIPS));
		}
		c.push(api.pose('cling', 0.3), api.call(function (b) { b.wedged = null; }), // eaten
			api.pose('blink', 0.12), api.pose('cling', rand(0.4, 0.8)));
		if (chance(0.3)) churr(c, api);
	}

	// at the tray: reach down for a nut, then fly it to the trunk
	function atTray(c, api) {
		c.push(api.pose('perch', rand(0.4, 0.8)), api.pose('reach', 0.35), api.pose('perch', 0.25), api.pose('reach', 0.35));
		if (!api.isTaken('trunk') && chance(0.75)) {
			c.push(api.call(function (b) { b.nut = true; }), api.pose('perch_nut', rand(0.5, 0.8)));
			c.carrying = true;
		} else {
			// a few bites right there instead
			var n = Math.floor(rand(2, 5));
			for (var i = 0; i < n; i++) c.push(api.pose('perch_peck', 0.12), api.pose('perch', rand(0.3, 0.6)));
		}
	}

	function atSuet(c, api) {
		c.push(api.call(function (b) { b.x = SPOTS[b.spot].x + 2 * b.face; }));
		var n = Math.floor(rand(4, 8));
		for (var i = 0; i < n; i++) {
			c.push(api.pose('cling', rand(0.2, 0.5)), api.pose('cling_back', 0.1), api.pose('cling_tap', 0.1), chips(api, 1, SUET));
		}
		if (chance(0.3)) c.push(api.pose('blink', 0.12));
		c.push(api.pose('cling', rand(0.3, 0.6)));
	}

	function onBranch(c, api) {
		c.face = chance(0.5) ? 1 : -1;
		c.push(api.pose('perch', rand(0.6, 1.4)));
		var n = Math.floor(rand(1, 3));
		for (var i = 0; i < n; i++) c.push(api.pose('perch_peck', 0.12), api.pose('perch', rand(0.4, 0.9)));
	}

	function suetSpots(api) {
		return api.freeSpots(function (s) { return s.kind === 'cling'; });
	}

	function traySpots(api, c) {
		if (api.groupBusy('feeder', c)) return [];
		return api.freeSpots(function (s) { return s.kind === 'tray'; });
	}

	function decide(c, api) {
		var kind = c.spot ? SPOTS[c.spot].kind : null;

		if (!kind) {
			// just arrived: usually the trunk, sometimes the tray or the suet
			if (!api.isTaken('trunk') && chance(0.55)) { c.push(api.fly('trunk')); return; }
			var first = traySpots(api, c).concat(suetSpots(api));
			if (first.length) { c.push(api.fly(pick(first))); return; }
			if (!api.isTaken('trunk')) { c.push(api.fly('trunk')); return; }
			api.leave(c);
			return;
		}

		if (!c.busy) {
			c.busy = true;
			if (kind === 'trunk' && c.nut) wedgeNut(c, api);
			else if (kind === 'trunk') onTrunk(c, api);
			else if (kind === 'tray') atTray(c, api);
			else if (kind === 'cling') atSuet(c, api);
			else onBranch(c, api);
			return;
		}

		c.busy = false;
		if (c.carrying) {
			c.carrying = false;
			if (!api.isTaken('trunk')) { c.push(api.fly('trunk')); return; }
			c.nut = false; // swallowed it on the spot
		}
		c.visits--;
		if (c.visits > 0) {
			var options = [];
			if (kind !== 'trunk' && !api.isTaken('trunk')) options.push('trunk');
			if (kind !== 'tray') options = options.concat(traySpots(api, c));
			if (kind !== 'cling') { var s = suetSpots(api); if (s.length) options.push(pick(s)); }
			var branches = api.freeSpots(function (s) { return s.kind === 'branch' && !s.roof; });
			if (kind !== 'branch' && branches.length && chance(0.4)) options.push(pick(branches));
			if (options.length) { c.push(api.fly(pick(options))); return; }
		}
		api.leave(c);
	}

	WIB.addSpecies({
		code: 'rbwo',
		name: 'Red-bellied Woodpecker',
		url: 'https://www.inaturalist.org/taxa/18205-Melanerpes-carolinus',
		sheet: 'rbwo.png',
		w: 32, h: 26, // wide frames for the long bill and tail
		sexes: ['m', 'f'], // atlas row 2 is the female (gray crown)
		frames: ['cling', 'blink', 'cling_back', 'cling_tap', 'hitch', 'churr', 'cling_nut', 'belly',
			'perch', 'perch_peck', 'reach', 'perch_nut', 'up', 'down', 'bound'],
		// clinging frames are anchored where the feet grip the bark
		anchor: {
			cling: [20, 14], blink: [20, 14], cling_back: [20, 14], cling_tap: [20, 14], hitch: [20, 14],
			churr: [20, 14], cling_nut: [20, 14], belly: [20, 15],
			perch: [18, 22], perch_peck: [18, 22], reach: [11, 21], perch_nut: [18, 22],
			up: [16, 15], down: [16, 15], bound: [16, 15]
		},
		kit: 'climber',
		flight: {
			frames: ['up', 'down'],
			tucked: 'bound',
			undulate: { period: 0.65, flap: 0.45, amp: 4 },
			glide: 'bound',
			speed: 110,
			landFrame: function (kind) {
				return kind === 'branch' || kind === 'tray' ? 'perch' : 'cling';
			}
		},
		// year-round, dawn to dusk, one at a time
		when: { times: ['dawn', 'day', 'dusk'], weight: 0.35, max: 1 },
		init: function (c) {
			c.frame = 'up';
			c.busy = false;
			c.visits = Math.floor(rand(2, 4));
		},
		onFlush: function (c) { c.wedged = null; },
		decide: decide,
		drawUnder: function (ctx, c) {
			if (c.wedged) drawNut(ctx, Math.round(c.wedged.x), Math.round(c.wedged.y));
		},
		drawExtra: function (ctx, c, box) {
			// the nut it carries in its bill
			if (c.nut && FLIGHT.indexOf(c.frame) >= 0) drawNut(ctx, c.face > 0 ? box.x + 29 : box.x - 1, box.y + 13);
		},
		still: function (api, make) {
			var a = make();
			a.x = SPOTS.cling.x + 2; a.y = SPOTS.cling.y; a.frame = 'cling'; a.face = 1;
			return [a];
		}
	});
})();
