/*
 * WI Birds species: Yellow-bellied Sapsucker (YBSA), male or female (white throat).
 *
 * A spring and fall migrant. Clings to the oak and drills neat rows of
 * little wells in the bark, hole by hole, then laps up the sap that fills
 * them. The wells stay: a patch from spring is there all summer, when the
 * hummingbirds come and drink from it (rthu.js), and a second patch is
 * drilled in fall. Bounding flight like the other woodpeckers.
 */
(function () {
	'use strict';

	var WIB = window.WIBirds;
	if (!WIB || !WIB.addSpecies) return;
	var Y = WIB.yard;
	var SPOTS = Y.SPOTS;
	var rand = Y.rand, chance = Y.chance;

	var BARK = ['#6b5a44', '#4f4232', '#8a7458'];

	// ------------------------------------------------------------- the wells

	var ROWS = 3, HOLES = 4;
	var PATCH = { spring: SPOTS.sapWells.y - 4, fall: SPOTS.sapWells.y + 28 }; // yard y of the top row, either side of the knot hole
	var WELLS_X = SPOTS.sapWells.x;
	var SAP = [[0, 1, 0, 0], [0, 0, 0, 1], [1, 0, 0, 0]]; // wells brimming with sap, by row
	var dug = {}; // holes drilled so far in this visit to the page, by season

	// how many holes a patch has now
	function holes(patch) {
		var s = Y.season(), full = ROWS * HOLES;
		if (s === patch) return dug[patch] == null ? HOLES : dug[patch]; // one row to start with
		if (patch === 'fall') return s === 'winter' ? full : 0;
		return full;
	}

	WIB.addAmbience({
		under: function (ctx) {
			var dry = Y.isWinter();
			ctx.globalAlpha = Y.isNight() ? 0.55 : 1;
			Object.keys(PATCH).forEach(function (patch) {
				var n = holes(patch);
				for (var i = 0; i < n; i++) {
					var row = Math.floor(i / HOLES), col = i % HOLES;
					var x = WELLS_X + col * 2, y = PATCH[patch] + row * 3, wet = SAP[row][col] && !dry;
					ctx.fillStyle = '#281c16';
					ctx.fillRect(x, y, 1, 1);
					ctx.fillStyle = wet ? '#ecd6aa' : '#aa6034';
					ctx.fillRect(x, y + 1, 1, 1);
					if (wet && row < 2) ctx.fillRect(x, y + 2, 1, 1); // a drip
				}
			});
			ctx.globalAlpha = 1;
		}
	});

	// -------------------------------------------------------------- the bird

	function chip(api) {
		return api.call(function (c) {
			api.particle({
				x: c.x + 1, y: c.y - 7, vx: -c.face * rand(6, 16), vy: rand(-14, -2),
				color: BARK[Math.floor(rand(0, 3))], floor: Y.GROUND - 1, life: rand(0.4, 0.8)
			});
		});
	}

	// Hitch up or down the bark until the bill is level with a row, and shuffle to a hole.
	function toRow(c, api, y) {
		var dy = y - c.at;
		if (Math.abs(dy) >= 1) c.push(api.climb(dy, ['cling', 'hitch'], 3));
		c.at = y;
	}
	function toHole(col) {
		return { run: function (c) { c.x = SPOTS.trunk.x + 1 + Math.floor(col / 2); return true; } };
	}

	// Drill the next row, one hole after another.
	function drill(c, api, patch) {
		var from = holes(patch), row = Math.floor(from / HOLES);
		toRow(c, api, PATCH[patch] + row * 3 + 7);
		for (var i = from; i < (row + 1) * HOLES; i++) {
			c.push(toHole(i % HOLES));
			var taps = Math.floor(rand(3, 6));
			for (var j = 0; j < taps; j++) c.push(api.pose('cling_back', rand(0.1, 0.18)), api.pose('cling_tap', 0.08), chip(api));
			c.push(api.call(function () { dug[patch] = Math.min(ROWS * HOLES, holes(patch) + 1); }), api.pose('cling', rand(0.3, 0.7)));
		}
	}

	// Work along a row lapping up sap.
	function sip(c, api, patch) {
		var row = Math.floor(rand(0, Math.max(1, Math.floor(holes(patch) / HOLES))));
		toRow(c, api, PATCH[patch] + row * 3 + 7);
		for (var i = 0; i < HOLES; i++) {
			c.push(toHole(i));
			var laps = Math.floor(rand(2, 5));
			for (var j = 0; j < laps; j++) c.push(api.pose('cling_sip', rand(0.18, 0.3)), api.pose('cling', 0.12));
			if (chance(0.25)) c.push(api.pose('blink', 0.12), api.pose('cling', rand(0.4, 1)));
		}
	}

	function decide(c, api) {
		if (!c.landed) {
			if (api.isTaken('trunk')) {
				// someone else is on the trunk: wait on a branch, once
				var spots = api.freeSpots(function (s) { return s.kind === 'branch' && !s.roof; });
				if (c.waited || !spots.length) { api.leave(c); return; }
				c.waited = true;
				c.push(api.fly(spots[0]), api.pose('perch', rand(1.5, 3)), api.pose('perch_blink', 0.12), api.pose('perch', 0.5),
					api.pose('front', rand(1, 2)), api.pose('front_blink', 0.12), api.pose('front', rand(0.5, 1.5)));
				return;
			}
			c.landed = true;
			c.at = SPOTS.trunk.y;
			c.push(api.fly('trunk'), api.pose('cling', rand(0.4, 0.8)));
			return;
		}
		if (c.visits-- <= 0) { api.leave(c); return; }
		var patch = Y.season() === 'fall' ? 'fall' : 'spring';
		if (Y.season() === patch && holes(patch) < ROWS * HOLES && chance(0.6)) drill(c, api, patch);
		else sip(c, api, patch);
	}

	WIB.addSpecies({
		code: 'ybsa',
		name: 'Yellow-bellied Sapsucker',
		url: 'https://www.inaturalist.org/taxa/18463-Sphyrapicus-varius',
		sheet: 'ybsa.png',
		w: 32, h: 30,
		thumb: 'cling',
		sexes: ['m', 'f'],
		frames: ['cling', 'blink', 'cling_back', 'cling_tap', 'cling_sip', 'hitch', 'front', 'front_blink',
			'perch', 'perch_blink', 'up', 'down', 'glide', 'bound'],
		// clinging frames are anchored where the feet grip the bark
		anchor: {
			cling: [20, 14], blink: [20, 14], cling_back: [20, 14], cling_tap: [20, 14], cling_sip: [20, 14], hitch: [20, 14],
			front: [16, 26], front_blink: [16, 26], perch: [17, 26], perch_blink: [17, 26],
			up: [15, 25], down: [15, 15], glide: [15, 25], bound: [15, 25]
		},
		kit: 'climber',
		flight: {
			frames: ['up', 'down'],
			tucked: 'bound',
			undulate: { period: 0.6, flap: 0.42, amp: 4 },
			glide: 'glide',
			speed: 110,
			landFrame: function (kind) { return kind === 'branch' ? 'perch' : 'cling'; }
		},
		when: { seasons: ['spring', 'fall'], times: ['dawn', 'day', 'dusk'], weight: 0.4, max: 3 },
		init: function (c) {
			c.frame = 'up';
			c.landed = false;
			c.visits = Math.floor(rand(3, 6));
		},
		decide: decide,
		still: function (api, make) {
			var a = make(); // the trunk is spoken for
			a.x = SPOTS.upper1.x; a.y = SPOTS.upper1.y; a.frame = 'perch'; a.face = -1;
			return [a];
		}
	});
})();
