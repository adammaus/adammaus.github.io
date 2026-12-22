/*
 * WI Birds species: the two nuthatches.
 *
 *   WBNU  White-breasted Nuthatch, adult male: year-round.
 *   RBNU  Red-breasted Nuthatch: a rarer winter visitor, smaller, with a
 *         tin-horn "hank hank" call.
 *
 * Both have the same moves. Lands on the oak trunk and walks down it head-first in little
 * hops, stopping to look around and probe the bark. Picks a seed off the
 * feeder tray, flies it to the trunk, wedges it into a crack in the bark and
 * hammers it open. Also clings to the suet cage and sits on the branch.
 * Bounding flight: a few flaps, then wings tucked.
 */
(function () {
	'use strict';

	var WIB = window.WIBirds;
	if (!WIB || !WIB.addSpecies) return;
	var Y = WIB.yard;
	var SPOTS = Y.SPOTS;
	var rand = Y.rand, chance = Y.chance, pick = Y.pick;

	var BARK = ['#6b5a44', '#4f4232', '#8a7458'];
	var SEED_CHIPS = ['#e8e0c8', '#3c3a38'];
	var SUET = ['#d9c27a', '#c9ad5c'];
	var WALK_BOTTOM = 112; // lowest point on the trunk it walks down to (yard y)
	var FLIGHT = ['up', 'down', 'glide', 'tuck'];

	// a sunflower seed: pale tip, dark hull
	function drawSeed(ctx, x, y) {
		ctx.fillStyle = '#e8e0c8';
		ctx.fillRect(x, y, 1, 1);
		ctx.fillStyle = '#3c3a38';
		ctx.fillRect(x + 1, y, 1, 1);
	}

	function chips(api, n, colors, dx, dy) {
		return api.call(function (c) {
			for (var i = 0; i < n; i++) {
				api.particle({
					x: c.x + c.face * (dx || 0) - c.face * rand(0, 2), y: c.y - (dy || rand(8, 11)),
					vx: -c.face * rand(8, 22), vy: rand(-18, -4),
					color: pick(colors || BARK), floor: Y.GROUND - 1, life: rand(0.5, 1)
				});
			}
		});
	}

	// turns head-down and walks down the trunk, looking around and probing
	function walkDown(c, api) {
		c.push(api.pose('cling', rand(0.2, 0.4)), api.call(function (b) { b.y += 2; }), api.pose('trunk', rand(0.4, 0.8)));
		var y = c.y + 2;
		var stops = Math.floor(rand(2, 5));
		for (var i = 0; i < stops; i++) {
			var dy = Math.min(rand(6, 12), WALK_BOTTOM - y);
			if (dy >= 3) {
				c.push(api.climb(dy, ['trunk', 'trunk_step'], 3), api.pose('trunk', rand(0.3, 0.7)));
				y += dy;
			}
			var r = Math.random();
			if (r < 0.35) {
				// probe a crack in the bark
				c.push(api.pose('trunk_probe', rand(0.25, 0.4)), chips(api, 1, BARK, -6, -5),
					api.pose('trunk', rand(0.3, 0.6)));
				if (chance(0.5)) c.push(api.pose('trunk_probe', rand(0.25, 0.4)), api.pose('trunk', rand(0.3, 0.6)));
			} else if (r < 0.6) {
				c.push(api.pose('trunk_blink', 0.12), api.pose('trunk', rand(0.5, 1)));
			} else {
				c.push(api.pose('trunk', rand(0.5, 1.2)));
			}
		}
	}

	// back at the trunk with a seed: wedge it in a crack and hammer it open
	function wedgeSeed(c, api) {
		c.push(api.pose('cling_seed', rand(0.4, 0.7)), api.pose('cling_hammer', 0.25), api.call(function (b) {
			b.seed = false;
			b.wedged = { x: b.x + b.def.wedge[0] * b.face, y: b.y + b.def.wedge[1] };
		}), api.pose('cling', rand(0.3, 0.5)));
		var n = Math.floor(rand(5, 10));
		for (var i = 0; i < n; i++) {
			c.push(api.pose('cling_back', rand(0.12, 0.22)), api.pose('cling_hammer', 0.09), chips(api, 1, SEED_CHIPS, 4, 9));
		}
		c.push(api.pose('cling', 0.3), api.call(function (b) { b.wedged = null; }), // eaten
			api.pose('cling', rand(0.4, 0.8)));
		if (chance(0.7)) walkDown(c, api);
	}

	// at the tray: pick through the seed, grab one, fly it to the trunk
	function atTray(c, api) {
		c.push(api.pose('perch', rand(0.4, 0.8)), api.pose('peck', 0.2), api.pose('perch', 0.3));
		if (chance(0.4)) c.push(api.pose('peck', 0.2), api.pose('perch', 0.3));
		c.push(api.call(function (b) { b.seed = true; }), api.pose('perch_seed', rand(0.4, 0.8)));
		c.carrying = true;
	}

	function atSuet(c, api) {
		c.push(api.call(function (b) { b.x = SPOTS[b.spot].x + 2 * b.face; }));
		var n = Math.floor(rand(4, 8));
		for (var i = 0; i < n; i++) {
			c.push(api.pose('cling', rand(0.2, 0.5)), api.pose('cling_back', 0.1), api.pose('cling_hammer', 0.1), chips(api, 1, SUET));
		}
		c.push(api.pose('cling', rand(0.3, 0.6)));
	}

	function onBranch(c, api) {
		c.face = chance(0.5) ? 1 : -1;
		c.push(api.pose('perch', rand(0.6, 1.4)));
		if (chance(0.5)) c.push(api.pose('perch_blink', 0.12), api.pose('perch', rand(0.4, 0.9)));
		if (!c.def.calls) {
			if (chance(0.6)) c.push(api.pose('front', rand(0.6, 1.3)), api.pose('front_blink', 0.12), api.pose('front', rand(0.3, 0.8)), api.pose('perch', 0.3));
		} else {
			var n = Math.floor(rand(2, 5));
			for (var i = 0; i < n; i++) c.push(api.pose('hank', 0.16), api.pose('perch', 0.14));
			c.push(api.pose('perch', rand(0.3, 0.6)), api.pose('front', rand(0.6, 1.3)), api.pose('blink', 0.12), api.pose('front', rand(0.3, 0.8)));
		}
	}

	// two short notes off the bill for each "hank"
	function drawHank(ctx, c, box) {
		var x = c.face > 0 ? box.x + c.def.w + 1 : box.x - 3;
		ctx.fillStyle = '#ffffff';
		ctx.fillRect(x, box.y + 17, 2, 1);
		ctx.fillRect(x, box.y + 20, 2, 1);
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
			// just arrived: the trunk or the tray, sometimes the suet
			if (!api.isTaken('trunk') && chance(0.45)) { c.push(api.fly('trunk')); return; }
			var first = traySpots(api, c);
			if (!first.length || chance(0.25)) first = first.concat(suetSpots(api));
			if (first.length) { c.push(api.fly(pick(first))); return; }
			if (!api.isTaken('trunk')) { c.push(api.fly('trunk')); return; }
			api.leave(c);
			return;
		}

		if (!c.busy) {
			c.busy = true;
			if (kind === 'trunk' && c.seed) wedgeSeed(c, api);
			else if (kind === 'trunk') walkDown(c, api);
			else if (kind === 'tray') atTray(c, api);
			else if (kind === 'cling') atSuet(c, api);
			else onBranch(c, api);
			return;
		}

		c.busy = false;
		if (c.carrying) {
			c.carrying = false;
			if (!api.isTaken('trunk')) { c.push(api.fly('trunk')); return; }
			api.leave(c); // off to cache it somewhere else
			return;
		}
		c.visits--;
		if (c.visits > 0) {
			var options = [];
			if (kind !== 'trunk' && !api.isTaken('trunk')) options.push('trunk');
			if (kind !== 'tray') options = options.concat(traySpots(api, c));
			if (kind !== 'cling') { var s = suetSpots(api); if (s.length) options.push(pick(s)); }
			var branches = api.freeSpots(function (s) { return s.kind === 'branch' && !s.roof; });
			if (kind !== 'branch' && branches.length && chance(0.3)) options.push(pick(branches));
			if (options.length) { c.push(api.fly(pick(options))); return; }
		}
		api.leave(c);
	}

	var DAYLIGHT = ['dawn', 'day', 'dusk'];

	// What both have in common; o fills in the rest. o.wedge is where the seed
	// sits in the bark, from the feet; o.bill the bill tip in flight frames.
	function add(o) {
		var def = {
			sheet: o.code + '.png',
			thumb: 'perch',
			kit: 'climber',
			flight: {
				frames: ['up', 'down'],
				tucked: o.tucked,
				undulate: { period: 0.6, flap: 0.45, amp: 3 },
				glide: 'glide',
				speed: 100,
				landFrame: function (kind) {
					return kind === 'trunk' || kind === 'cling' ? 'cling' : 'perch';
				}
			},
			init: function (c) {
				c.frame = 'up';
				c.busy = false;
				c.visits = Math.floor(rand(2, 4));
			},
			onFlush: function (c) { c.wedged = null; },
			decide: decide,
			drawUnder: function (ctx, c) {
				if (c.wedged) drawSeed(ctx, Math.round(c.wedged.x), Math.round(c.wedged.y));
			},
			drawExtra: function (ctx, c, box) {
				if (c.frame === 'hank') { drawHank(ctx, c, box); return; }
				// the seed it carries in its bill
				if (!c.seed || FLIGHT.indexOf(c.frame) < 0) return;
				var x = c.face > 0 ? box.x + o.bill[0] : box.x + o.w - 1 - o.bill[0], y = box.y + (c.frame === 'down' ? o.bill[2] : o.bill[1]);
				ctx.fillStyle = '#e8e0c8';
				ctx.fillRect(x, y, 1, 1);
				ctx.fillStyle = '#3c3a38';
				ctx.fillRect(x, y + 1, 1, 1);
			},
			still: function (api, make) {
				var a = make();
				a.x = SPOTS.trunk.x; a.y = SPOTS.trunk.y + o.stillDown; a.frame = 'trunk'; a.face = 1;
				return [a];
			}
		};
		Object.keys(o).forEach(function (k) { def[k] = o[k]; });
		WIB.addSpecies(def);
	}

	add({
		code: 'wbnu',
		name: 'White-breasted Nuthatch',
		url: 'https://www.inaturalist.org/taxa/14801-Sitta-carolinensis',
		w: 28, h: 28,
		frames: ['trunk', 'trunk_blink', 'trunk_step', 'trunk_probe',
			'cling', 'cling_back', 'cling_hammer', 'cling_seed',
			'perch', 'perch_blink', 'peck', 'perch_seed',
			'up', 'down', 'glide',
			'tuck', 'front', 'front_blink'],
		// trunk and cling frames are anchored where the feet grip the bark
		anchor: {
			trunk: [22, 16], trunk_blink: [22, 16], trunk_step: [22, 16], trunk_probe: [22, 16],
			cling: [22, 11], cling_back: [22, 11], cling_hammer: [22, 11], cling_seed: [22, 11],
			perch: [15, 28], perch_blink: [15, 28], peck: [15, 28], perch_seed: [15, 28],
			up: [14, 21], down: [14, 6], glide: [14, 21],
			tuck: [14, 21], front: [14, 28], front_blink: [14, 28]
		},
		tucked: 'tuck', wedge: [0, -11], bill: [27, 20, 5], stillDown: 22,
		when: { times: DAYLIGHT, weight: 0.6, max: 3 }
	});

	add({
		code: 'rbnu',
		name: 'Red-breasted Nuthatch',
		url: 'https://www.inaturalist.org/taxa/14823-Sitta-canadensis',
		w: 28, h: 28,
		sexes: ['male', 'female'],
		frames: ['trunk', 'trunk_blink', 'trunk_step', 'trunk_probe',
			'cling', 'cling_back', 'cling_hammer', 'cling_seed',
			'front', 'blink', 'perch', 'perch_blink', 'peck', 'perch_seed', 'hank',
			'up', 'down', 'glide', 'tuck'],
		anchor: {
			trunk: [22, 16], trunk_blink: [22, 16], trunk_step: [22, 16], trunk_probe: [22, 16],
			cling: [22, 11], cling_back: [22, 11], cling_hammer: [22, 11], cling_seed: [22, 11],
			front: [14, 28], blink: [14, 28], perch: [14, 28], perch_blink: [14, 28], peck: [14, 28], perch_seed: [14, 28], hank: [14, 28],
			up: [14, 21], down: [14, 8], glide: [14, 21], tuck: [14, 21]
		},
		tucked: 'tuck', wedge: [0, -11], bill: [27, 20, 7], stillDown: -30, calls: true,
		when: { seasons: ['winter'], times: DAYLIGHT, weight: 0.4, max: 3 }
	});
})();
