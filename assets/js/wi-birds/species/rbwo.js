/*
 * WI Birds species: Red-bellied Woodpecker (RBWO), male or female.
 *
 * Year-round, a bit shy and never more than one at a time. Lands on the
 * oak trunk, hitches up the bark, taps and gives its rolling churr call.
 * Clings to the end of the feeder tray, reaches over the lip for a nut,
 * carries it to the trunk, wedges it in the bark and hammers it open. Also
 * clings to the suet cage, and once in a while leans back to show off the
 * faint red belly it's named for. It only ever clings, never sits on a
 * branch or the tray. Bounding flight like the Downy's. The male's crown is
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

	// an acorn, as in the cling_nut frame: dark cap, tan nut
	function drawNut(ctx, x, y) {
		ctx.fillStyle = '#785432';
		ctx.fillRect(x, y, 2, 1);
		ctx.fillStyle = '#b28248';
		ctx.fillRect(x, y + 1, 2, 2);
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
			b.wedged = { x: b.x + (b.face > 0 ? 1 : -2), y: b.y - 10 };
		}));
		var n = Math.floor(rand(6, 11));
		for (var i = 0; i < n; i++) {
			c.push(api.pose('cling_back', rand(0.12, 0.2)), api.pose('cling_tap', 0.09), chips(api, 1, NUT_CHIPS));
		}
		c.push(api.pose('cling', 0.3), api.call(function (b) { b.wedged = null; }), // eaten
			api.pose('blink', 0.12), api.pose('cling', rand(0.4, 0.8)));
		if (chance(0.3)) churr(c, api);
	}

	// clinging to the end of the tray: reach over the lip for a nut, then fly
	// it to the trunk
	function atTray(c, api) {
		c.push(api.pose('cling', rand(0.4, 0.8)), api.pose('cling_back', 0.2), api.pose('cling_tap', 0.3),
			api.pose('cling', 0.25), api.pose('cling_tap', 0.3));
		if (!api.isTaken('trunk') && chance(0.75)) {
			c.push(api.call(function (b) { b.nut = true; }), api.pose('cling_nut', rand(0.5, 0.8)));
			c.carrying = true;
		} else {
			// a few bites right there instead
			var n = Math.floor(rand(2, 5));
			for (var i = 0; i < n; i++) c.push(api.pose('cling_back', 0.12), api.pose('cling_tap', 0.12), api.pose('cling', rand(0.3, 0.6)));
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

	function suetSpots(api) {
		return api.freeSpots(function (s) { return s.kind === 'cling'; });
	}

	function traySpots(api, c) {
		if (api.groupBusy('feeder', c)) return [];
		return api.freeSpots(function (s) { return s.kind === 'trayCling'; });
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
			else if (kind === 'trayCling') atTray(c, api);
			else atSuet(c, api);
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
			if (kind !== 'trayCling') options = options.concat(traySpots(api, c));
			if (kind !== 'cling') { var s = suetSpots(api); if (s.length) options.push(pick(s)); }
			if (options.length) { c.push(api.fly(pick(options))); return; }
		}
		api.leave(c);
	}

	WIB.addSpecies({
		code: 'rbwo',
		name: 'Red-bellied Woodpecker',
		url: 'https://www.inaturalist.org/taxa/18205-Melanerpes-carolinus',
		sheet: 'rbwo.png',
		w: 32, h: 30, // wide frames for the long bill and tail
		thumb: 'cling',
		sexes: ['m', 'f'], // atlas row 2 is the female (gray crown)
		frames: ['cling', 'blink', 'cling_back', 'cling_tap', 'hitch', 'churr', 'cling_nut', 'belly',
			'perch', 'perch_peck', 'reach', 'perch_nut', 'up', 'down', 'bound',
			'front', 'front_blink', 'perch_blink'],
		// clinging frames are anchored where the feet grip the bark
		anchor: {
			cling: [20, 14], blink: [20, 14], cling_back: [20, 14], cling_tap: [20, 14], hitch: [20, 14],
			churr: [20, 14], cling_nut: [20, 14], belly: [20, 14],
			perch: [17, 26], perch_peck: [17, 26], reach: [15, 26], perch_nut: [17, 26],
			up: [15, 23], down: [15, 8], bound: [15, 23],
			front: [16, 26], front_blink: [16, 26], perch_blink: [17, 26]
		},
		kit: 'climber',
		flight: {
			frames: ['up', 'down'],
			tucked: 'bound',
			undulate: { period: 0.6, flap: 0.4, amp: 5 }, // deep bounds, a touch deeper than the Downy's
			glide: 'bound',
			speed: 110,
			landFrame: function () { return 'cling'; } // it only ever clings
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
			if (c.nut && FLIGHT.indexOf(c.frame) >= 0) drawNut(ctx, c.face > 0 ? box.x + 31 : box.x - 1, box.y + (c.frame === 'down' ? 7 : 22));
		},
		still: function (api, make) {
			var a = make();
			a.x = SPOTS.cling.x + 2; a.y = SPOTS.cling.y; a.frame = 'cling'; a.face = 1;
			return [a];
		}
	});
})();
